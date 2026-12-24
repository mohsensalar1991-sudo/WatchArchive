#!/usr/bin/env python3
# Behavioral tests for poster_app.py (no display / no real Tk required).
import json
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
