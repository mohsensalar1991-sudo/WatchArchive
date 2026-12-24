#!/usr/bin/env python3
# Behavioral tests for poster_app.py (no display / no real Tk required).
import json
import hashlib
import os
import queue
import sys
import tempfile
import threading
import time
import types
import unittest
from types import SimpleNamespace

# --- Stub tkinter so poster_app can be imported on headless CI ---
tk_mod = types.ModuleType("tkinter")
class _TclError(Exception):
    pass
tk_mod.TclError = _TclError
for _name in ("Tk", "Toplevel", "Frame", "Label", "Entry", "Text", "Checkbutton",
              "BooleanVar", "StringVar", "DoubleVar"):
    setattr(tk_mod, _name, object)
ttk_mod = types.ModuleType("tkinter.ttk")
for _name in ("Style", "Frame", "Label", "Button", "Checkbutton", "Progressbar", "Scrollbar"):
    setattr(ttk_mod, _name, object)
fd_mod = types.ModuleType("tkinter.filedialog")
fd_mod.askopenfilename = lambda *a, **k: ""
fd_mod.asksaveasfilename = lambda *a, **k: ""
tk_mod.ttk = ttk_mod
tk_mod.filedialog = fd_mod
sys.modules["tkinter"] = tk_mod
sys.modules["tkinter.ttk"] = ttk_mod
sys.modules["tkinter.filedialog"] = fd_mod

# --- Stub requests/urllib3 retry for poster_app import & cleanup-only paths ---
req_mod = types.ModuleType("requests")
class _FakeHTTPAdapter:
    def __init__(self, *a, **k):
        pass
class _FakeSession:
    def __init__(self):
        self.mounted = []
    def mount(self, *a):
        self.mounted.append(a)
    def get(self, *a, **k):
        raise RuntimeError("network not used in behavior tests")
req_mod.Session = _FakeSession
adapters_mod = types.ModuleType("requests.adapters")
adapters_mod.HTTPAdapter = _FakeHTTPAdapter
req_mod.adapters = adapters_mod
sys.modules["requests"] = req_mod
sys.modules["requests.adapters"] = adapters_mod

urllib3_mod = types.ModuleType("urllib3")
urllib3_util = types.ModuleType("urllib3.util")
retry_mod = types.ModuleType("urllib3.util.retry")
class _FakeRetry:
    def __init__(self, *a, **k):
        pass
retry_mod.Retry = _FakeRetry
urllib3_util.retry = retry_mod
urllib3_mod.util = urllib3_util
sys.modules["urllib3"] = urllib3_mod
sys.modules["urllib3.util"] = urllib3_util
sys.modules["urllib3.util.retry"] = retry_mod

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if ROOT_DIR not in sys.path:
    sys.path.insert(0, ROOT_DIR)
import poster_app  # noqa: E402


class FakeVar:
    def __init__(self, value=""):
        self.value = value
    def set(self, value):
        self.value = value
    def get(self):
        return self.value


class FakeWidget:
    def __init__(self):
        self.calls = []
    def config(self, **kw):
        self.calls.append(kw)


class FakeRoot:
    def __init__(self):
        self.tk = SimpleNamespace(splitlist=lambda data: [str(data).strip("{}")])
    def after(self, *a, **k):
        pass


def make_opts(json_path, **overrides):
    opts = {
        "json_path": json_path,
        "download_movies": False,
        "download_actors": False,
        "download_actor_photos": False,
        "download_actor_films": False,
        "clean_orphans": False,
        "optimize_posters": False,
    }
    opts.update(overrides)
    return opts


def make_app():
    app = object.__new__(poster_app.PosterDownloaderApp)
    app.logs = []
    app.resets = []
    app.progresses = []
    app.statuses = []
    app.finishes = []
    app.log = lambda message, color="black": app.logs.append((message, color))
    app._set_progress = lambda value, force=False: app.progresses.append((value, force))
    app._set_status = lambda text, force=False, **kwargs: app.statuses.append((text, kwargs, force))
    app.reset_ui = lambda status_text="عملیات پایان یافت", tone="success": app.resets.append((status_text, tone))
    app._enqueue_ui = lambda kind, *payload: app.finishes.append((kind, payload))
    app._confirm_from_worker = lambda *a, **k: True
    return app


class PosterAppBehaviorTests(unittest.TestCase):
    def setUp(self):
        self._orig_file = poster_app.__file__
        self._tmp = tempfile.TemporaryDirectory()
        self.td = self._tmp.name
        poster_app.__file__ = os.path.join(self.td, "poster_app.py")

    def tearDown(self):
        poster_app.__file__ = self._orig_file
        self._tmp.cleanup()

    def _write_backup(self, payload):
        path = os.path.join(self.td, "backup.json")
        with open(path, "w", encoding="utf-8") as f:
            json.dump(payload, f)
        return path

    def _touch(self, *parts):
        path = os.path.join(self.td, *parts)
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, "wb") as f:
            f.write(b"x")
        return path

    def test_invalid_backup_starts_no_operation_and_sets_red_error(self):
        for raw in ("[]", "null", '{"media": {}}', '{"media": [], "actors": {}}'):
            path = os.path.join(self.td, "bad.json")
            with open(path, "w", encoding="utf-8") as f:
                f.write(raw)
            app = make_app()
            app._run_download(make_opts(path, download_movies=True, download_actors=True, clean_orphans=True))
            self.assertFalse(os.path.exists(os.path.join(self.td, "data")))
            self.assertEqual(app.resets, [("عملیات ناموفق بود", "error")])
            self.assertEqual(app.progresses, [])
            self.assertEqual(app.finishes, [])
            self.assertFalse(any("شروع پردازش" in msg for msg, _ in app.logs))

    def test_orphan_cleanup_skips_empty_media_and_missing_actors(self):
        movie_old = self._touch("data", "posters", "old_movie.jpg")
        profile_old = self._touch("data", "actor-posters", "profiles", "old_profile.jpg")
        film_old = self._touch("data", "actor-posters", "movie-posters", "old_film.jpg")
        path = self._write_backup({"media": []})
        calls = []
        app = make_app()
        app._confirm_from_worker = lambda *a, **k: calls.append((a, k)) or True
        app.download_process(make_opts(path, clean_orphans=True))
        self.assertTrue(os.path.exists(movie_old))
        self.assertTrue(os.path.exists(profile_old))
        self.assertTrue(os.path.exists(film_old))
        self.assertEqual(calls, [])

        expected_movie = self._touch("data", "posters", "tt1.jpg")
        old_movie2 = self._touch("data", "posters", "extra_movie.jpg")
        path2 = self._write_backup({"media": [{"imdbID": "tt1", "title": "A"}]})
        app2 = make_app()
        app2._confirm_from_worker = lambda *a, **k: calls.append((a, k)) or True
        app2.download_process(make_opts(path2, clean_orphans=True))
        self.assertFalse(os.path.exists(old_movie2))
        self.assertTrue(os.path.exists(expected_movie))
        self.assertTrue(os.path.exists(profile_old))
        self.assertTrue(os.path.exists(film_old))

    def test_orphan_cleanup_confirms_count_before_delete_and_cancel_keeps_files(self):
        expected_movie = self._touch("data", "posters", "tt1.jpg")
        extra_movie = self._touch("data", "posters", "extra_movie.jpg")
        expected_profile = self._touch("data", "actor-posters", "profiles", "1.jpg")
        extra_profile = self._touch("data", "actor-posters", "profiles", "extra_profile.jpg")
        extra_film = self._touch("data", "actor-posters", "movie-posters", "extra_film.jpg")
        path = self._write_backup({
            "media": [{"imdbID": "tt1", "title": "A"}],
            "actors": [{"tmdbId": 1, "name": "Actor A", "filmography": []}],
        })
        seen = {"exists_at_confirm": False, "title": None, "message": None}
        def confirm(title, message, tone="warning", confirm_text="بله", cancel_text="لغو"):
            seen["title"] = title
            seen["message"] = message
            seen["exists_at_confirm"] = all(os.path.exists(p) for p in (extra_movie, extra_profile, extra_film))
            return True
        app = make_app()
        app._confirm_from_worker = confirm
        app.download_process(make_opts(path, clean_orphans=True))
        self.assertEqual(seen["title"], "تأیید حذف پوسترهای یتیم")
        self.assertIn("تعداد پوسترهای یتیم: 3", seen["message"])
        self.assertIn("پوستر فیلم‌ها و سریال‌ها: 1", seen["message"])
        self.assertIn("عکس پروفایل بازیگران: 1", seen["message"])
        self.assertIn("پوستر فیلموگرافی: 1", seen["message"])
        self.assertTrue(seen["exists_at_confirm"])
        self.assertFalse(os.path.exists(extra_movie))
        self.assertFalse(os.path.exists(extra_profile))
        self.assertFalse(os.path.exists(extra_film))
        self.assertTrue(os.path.exists(expected_movie) and os.path.exists(expected_profile))

        extra2 = self._touch("data", "posters", "keep_me.jpg")
        app2 = make_app()
        app2._confirm_from_worker = lambda *a, **k: False
        app2.download_process(make_opts(path, clean_orphans=True))
        self.assertTrue(os.path.exists(extra2))

    def test_confirm_dialog_runs_on_main_thread(self):
        app = object.__new__(poster_app.PosterDownloaderApp)
        app._ui_queue = queue.Queue()
        app._closing = False
        app.root = FakeRoot()
        seen = {}
        def fake_dialog(title, message, tone="info", confirm_text="باشه", cancel_text=None):
            seen["thread_id"] = threading.get_ident()
            seen["title"] = title
            return True
        app._show_message_dialog = fake_dialog
        app._enqueue_ui = lambda kind, *payload: app._ui_queue.put((kind, payload))
        result = {}
        worker = threading.Thread(target=lambda: result.setdefault("ok", app._confirm_from_worker("ت", "م")))
        worker.start()
        for _ in range(200):
            if not app._ui_queue.empty():
                break
            time.sleep(0.01)
        app._drain_ui_queue()
        worker.join(timeout=2)
        self.assertFalse(worker.is_alive())
        self.assertEqual(seen.get("thread_id"), threading.get_ident())
        self.assertTrue(result.get("ok"))

    def test_reset_event_respects_tone_and_unexpected_error_stays_red(self):
        app = object.__new__(poster_app.PosterDownloaderApp)
        app._ui_queue = queue.Queue()
        app.is_downloading = True
        app.reset_ui("عملیات ناموفق بود", "error")
        kind, payload = app._ui_queue.get_nowait()
        self.assertEqual(kind, "reset")
        self.assertEqual(payload, ("عملیات ناموفق بود", "error"))
        self.assertFalse(app.is_downloading)

        app._closing = False
        app.root = FakeRoot()
        app.btn_start = FakeWidget()
        app.btn_browse = FakeWidget()
        app.lbl_status = FakeWidget()
        app._ui_queue.put(("reset", ("عملیات ناموفق بود", "error")))
        app._drain_ui_queue()
        self.assertEqual(app.lbl_status.calls[-1]["text"], "عملیات ناموفق بود")
        self.assertEqual(app.lbl_status.calls[-1]["foreground"], poster_app.UI_THEME["danger"])

        app2 = make_app()
        app2.download_process = lambda opts: (_ for _ in ()).throw(RuntimeError("boom"))
        app2._run_download({})
        self.assertEqual(app2.resets, [("عملیات ناموفق بود", "error")])

    def test_drop_rejects_non_json_and_ignores_while_downloading(self):
        app = object.__new__(poster_app.PosterDownloaderApp)
        app.is_downloading = False
        app.file_path = FakeVar("old.json")
        app.btn_start = FakeWidget()
        app.lbl_status = FakeWidget()
        app.root = FakeRoot()
        app.logs = []
        app.log = lambda message, color="black": app.logs.append((message, color))
        app.dialogs = []
        app._show_message_dialog = lambda *a, **k: app.dialogs.append((a, k))

        event = SimpleNamespace(data="{/tmp/new.json}", action="copy")
        result = app._on_drop_files(event)
        self.assertEqual(result, "copy")
        self.assertEqual(app.file_path.get(), "/tmp/new.json")
        self.assertTrue(app.btn_start.calls)

        app.is_downloading = True
        app.file_path.set("locked.json")
        app.logs.clear()
        app._on_drop_files(SimpleNamespace(data="/tmp/other.json", action="copy"))
        self.assertEqual(app.file_path.get(), "locked.json")
        self.assertEqual(app.logs, [])

        app.is_downloading = False
        app.file_path.set("still.json")
        app.dialogs.clear()
        app._on_drop_files(SimpleNamespace(data="/tmp/notes.txt", action="copy"))
        self.assertEqual(app.file_path.get(), "still.json")
        self.assertTrue(app.dialogs)
        self.assertEqual(app.dialogs[-1][0][0], "فایل نامعتبر")

    def test_safe_filename_components_preserve_valid_names(self):
        self.assertEqual(poster_app._movie_poster_filename({"imdbID": "tt1234567"}), "tt1234567.jpg")
        self.assertEqual(poster_app._movie_poster_filename({"id": 42}), "local_42.jpg")
        self.assertEqual(poster_app._actor_profile_filename({"tmdbId": 12345}), "12345.jpg")
        self.assertEqual(poster_app._actor_profile_filename({"id": 7}), "local_actor_7.jpg")
        self.assertEqual(poster_app._actor_film_filename({"tmdbId": 98}), "98.jpg")
        expected_hash = hashlib.md5("Some Film".encode("utf-8")).hexdigest()[:10]
        self.assertEqual(poster_app._actor_film_filename({"title": "Some Film"}), f"film_{expected_hash}.jpg")

        evil_movie = poster_app._movie_poster_filename({"imdbID": "../../escape"})
        self.assertEqual(evil_movie, "escape.jpg")
        evil_win = poster_app._movie_poster_filename({"imdbID": "..\\..\\win\\path"})
        self.assertEqual(evil_win, "win_path.jpg")
        for name in (evil_movie, evil_win):
            self.assertNotIn("..", name)
            self.assertNotIn("/", name)
            self.assertNotIn("\\", name)
        with self.assertRaises(ValueError):
            poster_app._safe_output_path(self.td, "../outside.jpg")

    def test_download_writes_only_inside_output_dirs_with_sanitized_names(self):
        class FakeResponse:
            status_code = 200
            headers = {"Content-Type": "image/jpeg"}
            content = b"IMG-DATA"

        class FakeSession:
            def mount(self, *args, **kwargs):
                pass
            def get(self, *args, **kwargs):
                return FakeResponse()

        old_session = poster_app.requests.Session
        poster_app.requests.Session = FakeSession
        try:
            path = self._write_backup({
                "media": [
                    {"imdbID": "tt123", "posterUrl": "https://example.com/a.jpg", "title": "Valid"},
                    {"imdbID": "../../escape_movie", "posterUrl": "https://example.com/b.jpg", "title": "Evil"},
                ],
                "actors": [
                    {
                        "tmdbId": "../../escape_actor",
                        "name": "Evil Actor",
                        "photoUrl": "https://example.com/p.jpg",
                        "filmography": [
                            {"tmdbId": "../../escape_film", "posterPath": "https://example.com/f.jpg", "title": "Evil Film"},
                            {"tmdbId": 77, "posterPath": "https://example.com/g.jpg", "title": "Valid Film"},
                        ],
                    }
                ],
            })
            app = make_app()
            app.download_process(make_opts(
                path, download_movies=True, download_actors=True,
                download_actor_photos=True, download_actor_films=True,
            ))
        finally:
            poster_app.requests.Session = old_session

        expected_files = [
            os.path.join(self.td, "data", "posters", "tt123.jpg"),
            os.path.join(self.td, "data", "posters", "escape_movie.jpg"),
            os.path.join(self.td, "data", "actor-posters", "profiles", "escape_actor.jpg"),
            os.path.join(self.td, "data", "actor-posters", "movie-posters", "escape_film.jpg"),
            os.path.join(self.td, "data", "actor-posters", "movie-posters", "77.jpg"),
        ]
        for file_path in expected_files:
            self.assertTrue(os.path.isfile(file_path), file_path)
            with open(file_path, "rb") as handle:
                self.assertEqual(handle.read(), b"IMG-DATA")
        self.assertFalse(os.path.exists(os.path.join(self.td, "data", "escape_movie.jpg")))
        self.assertFalse(os.path.exists(os.path.join(self.td, "escape_movie.jpg")))
        self.assertFalse(os.path.exists(os.path.join(self.td, "data", "escape_actor.jpg")))
        self.assertFalse(os.path.exists(os.path.join(self.td, "data", "escape_film.jpg")))

    def test_atomic_write_keeps_original_on_failure_and_cleans_temp(self):
        target = os.path.join(self.td, "poster.jpg")
        with open(target, "wb") as handle:
            handle.write(b"old-bytes")
        original_replace = poster_app.os.replace
        def failing_replace(src, dst):
            raise OSError("replace failed")
        poster_app.os.replace = failing_replace
        try:
            with self.assertRaises(OSError):
                poster_app._atomic_write_bytes(target, b"new-bytes")
        finally:
            poster_app.os.replace = original_replace
        with open(target, "rb") as handle:
            self.assertEqual(handle.read(), b"old-bytes")
        self.assertEqual([n for n in os.listdir(self.td) if n.startswith(".watcharchive_")], [])
        poster_app._atomic_write_bytes(target, b"new-bytes")
        with open(target, "rb") as handle:
            self.assertEqual(handle.read(), b"new-bytes")
        self.assertEqual([n for n in os.listdir(self.td) if n.startswith(".watcharchive_")], [])

    def test_optimize_png_writes_png_and_keeps_mode(self):
        saved = {}

        class FakeImage:
            def __init__(self, width=2000, height=3000, mode="RGBA"):
                self.width = width
                self.height = height
                self.mode = mode
            def __enter__(self):
                return self
            def __exit__(self, *exc):
                return False
            def copy(self):
                return FakeImage(self.width, self.height, self.mode)
            def convert(self, mode):
                self.mode = mode
                return self
            def resize(self, dims, filt):
                self.width, self.height = dims
                return self
            def save(self, buf, format=None, **kwargs):
                saved["format"] = format
                saved["kwargs"] = kwargs
                saved["mode"] = self.mode
                buf.write(b"PNG-DATA")

        class FakeImageModule:
            @staticmethod
            def open(path):
                return FakeImage()

        had_image = hasattr(poster_app, "Image")
        old_image = getattr(poster_app, "Image", None)
        old_pil = poster_app.PIL_INSTALLED
        poster_app.Image = FakeImageModule
        poster_app.PIL_INSTALLED = True
        try:
            path = os.path.join(self.td, "poster.png")
            with open(path, "wb") as handle:
                handle.write(b"original-png-bytes")
            app = object.__new__(poster_app.PosterDownloaderApp)
            status, before, after = app.optimize_poster_file(path)
            self.assertEqual(status, "changed")
            self.assertEqual(saved.get("format"), "PNG")
            self.assertEqual(saved.get("mode"), "RGBA")
            self.assertEqual(before, len(b"original-png-bytes"))
            self.assertEqual(after, len(b"PNG-DATA"))
            with open(path, "rb") as handle:
                self.assertEqual(handle.read(), b"PNG-DATA")
            self.assertEqual([n for n in os.listdir(self.td) if n.startswith(".watcharchive_")], [])
        finally:
            poster_app.PIL_INSTALLED = old_pil
            if had_image:
                poster_app.Image = old_image
            else:
                delattr(poster_app, "Image")

    @unittest.skipUnless(poster_app.PIL_INSTALLED, "Pillow not installed")
    def test_optimize_png_real_pillow_keeps_png_signature(self):
        from PIL import Image as RealImage
        path = os.path.join(self.td, "real-poster.png")
        RealImage.new("RGBA", (1200, 900), (255, 0, 0, 128)).save(path)
        app = object.__new__(poster_app.PosterDownloaderApp)
        status, before, after = app.optimize_poster_file(path)
        self.assertEqual(status, "changed")
        with open(path, "rb") as handle:
            self.assertEqual(handle.read(8), b"\x89PNG\r\n\x1a\n")


class ExePackagingBehaviorTests(unittest.TestCase):
    def test_resource_path_uses_meipass_when_frozen(self):
        old = getattr(sys, "_MEIPASS", None)
        try:
            sys._MEIPASS = "/tmp/_mei123"
            self.assertEqual(
                poster_app._resource_path("poster_app.png"),
                os.path.join("/tmp/_mei123", "poster_app.png"),
            )
        finally:
            if old is None:
                del sys._MEIPASS
            else:
                sys._MEIPASS = old
        path = poster_app._resource_path("poster_app.png")
        self.assertEqual(os.path.dirname(path), os.path.dirname(os.path.abspath(poster_app.__file__)))

    def test_set_window_icon_ignores_missing_file(self):
        app = object.__new__(poster_app.PosterDownloaderApp)
        app.root = SimpleNamespace(
            iconphoto=lambda *a, **k: (_ for _ in ()).throw(AssertionError("نباید صدا زده شود"))
        )
        app._set_window_icon()
        self.assertFalse(hasattr(app, "_window_icon"))

    def test_app_base_dir_uses_exe_folder_when_frozen(self):
        had_frozen = hasattr(sys, "frozen")
        old_frozen = getattr(sys, "frozen", None)
        old_executable = sys.executable
        exe_path = os.path.join(os.sep, "tmp", "AppFolder", "WatchArchive-PosterApp.exe")
        try:
            sys.frozen = True
            sys.executable = exe_path
            self.assertEqual(
                poster_app._app_base_dir(),
                os.path.dirname(os.path.abspath(exe_path)),
            )
        finally:
            if had_frozen:
                sys.frozen = old_frozen
            else:
                del sys.frozen
            sys.executable = old_executable
        self.assertEqual(
            poster_app._app_base_dir(),
            os.path.dirname(os.path.abspath(poster_app.__file__)),
        )


if __name__ == "__main__":
    unittest.main(verbosity=2)
