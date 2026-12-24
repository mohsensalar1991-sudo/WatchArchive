# APP_VERSION = 4.19.5-dev.5
# ================================================================
# WatchArchive — poster_app.py
# ساختار فایل بر اساس بخش‌ها: هر بخش با سربرگ «# ===== N. عنوان =====» شروع می‌شود
# و در فهرست مطالب زیر آمده؛ بخش تازه فقط داخل بخش خودش نوشته می‌شود.
# ================================================================
#
# TOC
# 1. سربرگ، ورودی‌ها و کتابخانه‌های اختیاری (Header, imports & optional libraries)
# 2. کلاس اصلی: آغاز و بستن پنجره (App class: init & close)
# 3. ساخت ویجت‌ها (Widgets)
# 4. همگام‌سازی و به‌روزرسانی UI (UI sync & updates)
# 5. انتخاب فایل و راهنما (File picker & help)
# 6. آدرس بهینه و بهینه‌سازی تصویر (Optimized URL & image optimizer)
# 7. اعتبارسنجی تصویر و شروع دانلود (Image validation & start)
# 8. پردازش دانلود: پاک‌سازی، فیلم‌ها، بازیگران، بهینه‌سازی، گزارش (Download process)
# 9. بازنشانی UI (Reset UI)
# 10. اجرای برنامه (Entry point)
# TOC

# ===== 1. سربرگ، ورودی‌ها و کتابخانه‌های اختیاری (Header, imports & optional libraries) =====
import os
import sys
import io
import json
import queue
import threading
import re
import hashlib
import tempfile
import time
import tkinter as tk
from tkinter import ttk, filedialog

APP_VERSION = "4.19.5-dev.5"
APP_BUILD_DATE = "2026-12-23"

UI_THEME = {
    "bg": "#101218",
    "panel": "#171b23",
    "card": "#1e232d",
    "input": "#252b37",
    "border": "#343c4a",
    "text": "#eef2f7",
    "muted": "#98a2b3",
    "accent": "#ff9f43",
    "accent_hover": "#ffb266",
    "accent_disabled": "#5e4b35",
    "success": "#3ddc97",
    "danger": "#ff5c6c",
    "info": "#6cb6ff",
    "warn": "#f7c948",
}

# بررسی نصب بودن requests
try:
    import requests
    REQUESTS_INSTALLED = True
except ImportError:
    REQUESTS_INSTALLED = False

# بررسی نصب بودن Pillow (لازم برای مرحله بهینه‌سازی/فشرده‌سازی پوسترها)
try:
    from PIL import Image
    PIL_INSTALLED = True
    try:
        RESAMPLE_FILTER = Image.Resampling.LANCZOS  # Pillow >= 9.1
    except AttributeError:
        RESAMPLE_FILTER = Image.LANCZOS  # سازگاری با نسخه‌های قدیمی‌تر Pillow
except ImportError:
    PIL_INSTALLED = False
    RESAMPLE_FILTER = None

# بررسی نصب بودن tkinterdnd2 (اختیاری — فقط برای Drag & Drop فایل روی پنجره)
try:
    from tkinterdnd2 import TkinterDnD, DND_FILES
    DND_INSTALLED = True
except ImportError:
    TkinterDnD = None
    DND_FILES = None
    DND_INSTALLED = False

# ===== 2. کلاس اصلی: آغاز و بستن پنجره (App class: init & close) =====
def _resource_path(filename):
    # 🔧 v4.19.3: مسیر فایل‌های همراه (مثل آیکن) در حالت اسکریپت یا exe ساخته‌شده با PyInstaller
    base = getattr(sys, "_MEIPASS", os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(base, filename)

def _app_base_dir():
    # 🔧 v4.19.4: در exe تک‌فایلی، پوشهٔ خروجی باید پوشهٔ خود exe باشد نه پوشهٔ موقت _MEIPASS
    # (پوشهٔ موقت بعد از بستن برنامه پاک می‌شود و پوسترهای دانلودشده از بین می‌رفتند).
    if getattr(sys, "frozen", False):
        return os.path.dirname(os.path.abspath(sys.executable))
    return os.path.dirname(os.path.abspath(__file__))

def _safe_filename_component(value, fallback="file"):
    # نام‌های معتبر فعلی (tt123، شناسه عددی، md5 و ...) دست‌نخورده می‌مانند.
    text = "" if value is None else str(value).strip()
    if re.fullmatch(r"[A-Za-z0-9_-]+", text):
        return text
    cleaned = re.sub(r"[^A-Za-z0-9_-]+", "_", text).strip("_")
    return cleaned or fallback

def _safe_output_path(directory, filename):
    base = os.path.realpath(os.path.abspath(directory))
    candidate = os.path.realpath(os.path.join(base, filename))
    try:
        common = os.path.commonpath([base, candidate])
    except ValueError as exc:
        raise ValueError("مسیر خروجی خارج از پوشهٔ مجاز است") from exc
    if os.path.normcase(common) != os.path.normcase(base):
        raise ValueError("مسیر خروجی خارج از پوشهٔ مجاز است")
    return candidate

def _atomic_write_bytes(file_path, data):
    directory = os.path.dirname(os.path.abspath(file_path))
    fd, tmp_path = tempfile.mkstemp(prefix=".watcharchive_", suffix=".tmp", dir=directory)
    os.close(fd)
    try:
        with open(tmp_path, "wb") as handle:
            handle.write(data)
            handle.flush()
            os.fsync(handle.fileno())
        os.replace(tmp_path, file_path)
    except Exception:
        try:
            os.remove(tmp_path)
        except OSError:
            pass
        raise

def _movie_poster_filename(item):
    imdb_id = item.get('imdbID')
    if imdb_id:
        return f"{_safe_filename_component(imdb_id, 'movie')}.jpg"
    return f"local_{_safe_filename_component(item.get('id'), 'movie')}.jpg"

def _actor_profile_filename(actor):
    tmdb_id = actor.get('tmdbId')
    if tmdb_id:
        return f"{_safe_filename_component(tmdb_id, 'actor')}.jpg"
    return f"local_actor_{_safe_filename_component(actor.get('id'), 'actor')}.jpg"

def _actor_film_filename(film):
    film_tmdb = film.get('tmdbId')
    if film_tmdb:
        return f"{_safe_filename_component(film_tmdb, 'film')}.jpg"
    title_hash = hashlib.md5(str(film.get('title') or '').encode('utf-8')).hexdigest()[:10]
    return f"film_{title_hash}.jpg"

class PosterDownloaderApp:
    def __init__(self, root):
        self.root = root
        self._closing = False
        self._ui_queue = queue.Queue()

        self.root.title(f"WatchArchive — مدیریت پوسترها v{APP_VERSION}")
        self.root.configure(bg=UI_THEME["bg"])
        self._set_window_icon()
        self.root.minsize(920, 640)
        self._center_window(1120, 760)

        self.style = ttk.Style(self.root)
        try:
            self.style.theme_use("clam")
        except tk.TclError:
            pass
        self._configure_styles()

        self.file_path = tk.StringVar()
        self.is_downloading = False

        # تنظیمات دانلود
        self.download_movies = tk.BooleanVar(value=True)
        self.download_actors = tk.BooleanVar(value=True)
        self.download_actor_photos = tk.BooleanVar(value=True)
        self.download_actor_films = tk.BooleanVar(value=True)
        self.clean_orphans = tk.BooleanVar(value=False)
        self.optimize_posters = tk.BooleanVar(value=False)

        self.dnd_ready = False
        if DND_INSTALLED and hasattr(self.root, "drop_target_register"):
            try:
                self.root.drop_target_register(DND_FILES)
                self.root.dnd_bind("<<Drop>>", self._on_drop_files)
                self.dnd_ready = True
            except Exception:
                self.dnd_ready = False

        self.create_widgets()
        self._sync_actor_children()

        if not REQUESTS_INSTALLED:
            self._show_message_dialog("خطای مهم", "کتابخانهٔ لازم نصب نیست:\nrequests", tone="error")
            self.btn_start.config(state="disabled")

        if not PIL_INSTALLED:
            self.chk_optimize.config(state="disabled")
            self.optimize_posters.set(False)
            self._show_message_dialog(
                "قابلیت غیرفعال",
                "کتابخانهٔ تصویر نصب نیست، به همین دلیل قابلیت «فشرده‌سازی پوسترهای حجیم» غیرفعال شد.\n"
                "برای فعال‌سازی این دستور را در ترمینال اجرا کن:\npip install Pillow",
                tone="warning",
            )

        self._start_ui_pump()
        self.log("برنامه آماده است. یک فایل پشتیبان انتخاب کن.", "muted")
        self.root.protocol("WM_DELETE_WINDOW", self.on_closing)

    def _set_window_icon(self):
        # 🔧 v4.19.3: آیکن اختصاصی پنجره از PNG کنار برنامه (در exe کنار فایل بسته‌بندی می‌شود)
        icon_path = _resource_path("poster_app.png")
        if not os.path.isfile(icon_path):
            return
        try:
            self._window_icon = tk.PhotoImage(file=icon_path)
            self.root.iconphoto(True, self._window_icon)
        except Exception:
            pass

    def _center_window(self, width, height):
        self.root.update_idletasks()
        screen_w = self.root.winfo_screenwidth()
        screen_h = self.root.winfo_screenheight()
        x = max(0, (screen_w - width) // 2)
        y = max(0, (screen_h - height) // 3)
        self.root.geometry(f"{width}x{height}+{x}+{y}")

    def _configure_styles(self):
        t = UI_THEME
        self.style.configure("TFrame", background=t["bg"])
        self.style.configure("Card.TFrame", background=t["panel"])
        self.style.configure("Card.TCheckbutton", background=t["panel"], foreground=t["text"],
                             font=("Segoe UI", 9), focuscolor=t["panel"])
        self.style.map("Card.TCheckbutton",
                       background=[("active", t["card"])],
                       foreground=[("disabled", t["muted"]), ("active", t["text"])])
        self.style.configure("Child.TCheckbutton", background=t["panel"], foreground=t["muted"],
                             font=("Segoe UI", 9), focuscolor=t["panel"])
        self.style.map("Child.TCheckbutton",
                       background=[("active", t["card"])],
                       foreground=[("disabled", "#667080"), ("active", t["text"])])
        self.style.configure("Option.TCheckbutton", background=t["panel"], focuscolor=t["panel"],
                             indicatorsize=20, indicatorbackground=t["input"],
                             indicatorforeground=t["accent"])
        self.style.configure("Primary.TButton", background=t["accent"], foreground="#15171c",
                             bordercolor=t["accent"], lightcolor=t["accent"], darkcolor=t["accent"],
                             padding=(16, 11), borderwidth=0, focusthickness=0, font=("Segoe UI", 10, "bold"))
        self.style.map("Primary.TButton",
                       background=[("disabled", t["accent_disabled"]), ("pressed", "#e8892e"), ("active", t["accent_hover"])],
                       foreground=[("disabled", "#a79c8c")])
        self.style.configure("Secondary.TButton", background=t["input"], foreground=t["text"],
                             bordercolor=t["border"], lightcolor=t["input"], darkcolor=t["input"],
                             padding=(14, 9), borderwidth=1, focusthickness=0, font=("Segoe UI", 9))
        self.style.map("Secondary.TButton",
                       background=[("pressed", t["border"]), ("active", t["card"])],
                       foreground=[("disabled", t["muted"])])
        self.style.configure("Ghost.TButton", background=t["panel"], foreground=t["muted"],
                             bordercolor=t["panel"], lightcolor=t["panel"], darkcolor=t["panel"],
                             padding=(12, 7), borderwidth=0, focusthickness=0, font=("Segoe UI", 9))
        self.style.map("Ghost.TButton",
                       background=[("pressed", t["border"]), ("active", t["card"])],
                       foreground=[("disabled", "#667080"), ("active", t["text"])])
        self.style.configure("Accent.Horizontal.TProgressbar", troughcolor=t["input"], background=t["accent"],
                             lightcolor=t["accent"], darkcolor=t["accent"], bordercolor=t["input"], thickness=12)
        self.style.configure("Dark.Vertical.TScrollbar", background=t["border"], troughcolor="#0c0f14",
                             arrowcolor=t["muted"], bordercolor="#0c0f14", lightcolor=t["border"], darkcolor=t["border"])

    def on_closing(self):
        if self.is_downloading:
            if not self._show_message_dialog(
                "خروج",
                "عملیات دانلود در حال انجام است. آیا مطمئنید که می‌خواهید برنامه را ببندید؟",
                tone="warning",
                confirm_text="بله، ببند",
                cancel_text="لغو",
            ):
                return
        self._closing = True
        self.root.destroy()

# ===== 3. ساخت ویجت‌ها (Widgets) =====
    def create_widgets(self):
        t = UI_THEME
        bg, panel, card, inp, border = t["bg"], t["panel"], t["card"], t["input"], t["border"]
        fg, muted, accent = t["text"], t["muted"], t["accent"]

        header = tk.Frame(self.root, bg=bg)
        header.pack(fill="x")
        header_inner = tk.Frame(header, bg=bg)
        header_inner.pack(fill="x", padx=24, pady=18)

        title_block = tk.Frame(header_inner, bg=bg)
        title_block.pack(side="right")
        tk.Label(title_block, text="WatchArchive", bg=bg, fg=fg,
                 font=("Segoe UI", 18, "bold")).pack(anchor="e")
        tk.Label(title_block, text="مدیریت هوشمند پوسترهای آرشیو", bg=bg, fg=muted,
                 font=("Segoe UI", 9)).pack(anchor="e", pady=(2, 0))

        tk.Label(header_inner, text=f"v{APP_VERSION}", bg=card, fg=accent,
                 font=("Segoe UI", 9, "bold"), padx=12, pady=6,
                 highlightbackground=border, highlightthickness=1).pack(side="left")

        tk.Frame(self.root, bg=border, height=1).pack(fill="x")

        body = tk.Frame(self.root, bg=bg)
        body.pack(fill="both", expand=True, padx=20, pady=16)

        # --- پنل کناری (راست) ---
        sidebar = tk.Frame(body, bg=panel, width=360, highlightbackground=border, highlightthickness=1)
        sidebar.pack(side="right", fill="y", padx=(16, 0))
        sidebar.pack_propagate(False)
        side = tk.Frame(sidebar, bg=panel)
        side.pack(fill="both", expand=True, padx=18, pady=18)

        tk.Label(side, text="فایل بک‌آپ", bg=panel, fg=fg,
                 font=("Segoe UI", 11, "bold"), anchor="e").pack(fill="x")
        tk.Label(side, text="فایل پشتیبان خروجی برنامه", bg=panel, fg=muted,
                 font=("Segoe UI", 8), anchor="e").pack(fill="x", pady=(2, 0))

        self.file_entry = tk.Entry(side, textvariable=self.file_path, state="readonly",
                                   readonlybackground=inp, fg=fg, font=("Segoe UI", 9),
                                   relief="flat", highlightthickness=1, highlightbackground=border,
                                   highlightcolor=accent, justify="right")
        self.file_entry.pack(fill="x", ipady=8, pady=(10, 8))
        self.btn_browse = ttk.Button(side, text="انتخاب فایل...", style="Secondary.TButton",
                                     command=self.browse_file)
        self.btn_browse.pack(fill="x")

        tk.Frame(side, bg=border, height=1).pack(fill="x", pady=18)

        tk.Label(side, text="بخش‌های مورد نظر", bg=panel, fg=fg,
                 font=("Segoe UI", 11, "bold"), anchor="e").pack(fill="x", pady=(0, 8))

        self.chk_movies = self._add_option_row(side, "پوستر فیلم‌ها و سریال‌های اصلی", self.download_movies)
        self.chk_actors = self._add_option_row(side, "دیتای بازیگران", self.download_actors,
                                                 command=self._sync_actor_children)
        self.chk_actor_photos = self._add_option_row(side, "عکس پروفایل بازیگران", self.download_actor_photos, indent=26)
        self.chk_actor_films = self._add_option_row(side, "پوستر فیلموگرافی", self.download_actor_films, indent=26)
        self.chk_clean = self._add_option_row(side, "حذف پوسترهای یتیم", self.clean_orphans)
        self.chk_optimize = self._add_option_row(side, "فشرده‌سازی پوسترهای حجیم", self.optimize_posters)

        if self.dnd_ready:
            dnd_hint = "فایل را می‌توانی روی پنجره رها کنی.\n"
        else:
            dnd_hint = "برای رهاکردن فایل روی پنجره (اختیاری):\n"
        tk.Label(side, text="پوسترها و تصاویر بازیگران در دو پوشهٔ جدا ذخیره می‌شوند.\n"
                            "فشرده‌سازی: عرض بیش از ۱۰۰۰ پیکسل یا حجم بیش از ۱ مگابایت.\n"
                            + dnd_hint + ("" if self.dnd_ready else "pip install tkinterdnd2"),
                 bg=panel, fg=muted, font=("Segoe UI", 8), justify="right",
                 anchor="e", wraplength=300).pack(fill="x", pady=(12, 0))

        tk.Frame(side, bg=panel).pack(fill="both", expand=True)

        self.btn_start = ttk.Button(side, text="شروع دانلود", style="Primary.TButton",
                                    command=self.start_download_thread, state="disabled")
        self.btn_start.pack(fill="x", pady=(0, 8))
        self.btn_help = ttk.Button(side, text="راهنما", style="Secondary.TButton", command=self.show_help)
        self.btn_help.pack(fill="x")

        # --- ناحیه اصلی (چپ) ---
        main = tk.Frame(body, bg=bg)
        main.pack(side="left", fill="both", expand=True)

        progress_card = tk.Frame(main, bg=panel, highlightbackground=border, highlightthickness=1)
        progress_card.pack(fill="x", pady=(0, 12))
        progress_inner = tk.Frame(progress_card, bg=panel)
        progress_inner.pack(fill="x", padx=20, pady=16)

        head_row = tk.Frame(progress_inner, bg=panel)
        head_row.pack(fill="x")
        tk.Label(head_row, text="وضعیت عملیات", bg=panel, fg=fg,
                 font=("Segoe UI", 11, "bold"), anchor="e").pack(side="right")
        self.lbl_percent = tk.Label(head_row, text="0%", bg=panel, fg=accent,
                                    font=("Segoe UI", 13, "bold"), anchor="w")
        self.lbl_percent.pack(side="left")

        self.progress_var = tk.DoubleVar(value=0)
        self.progress_bar = ttk.Progressbar(progress_inner, variable=self.progress_var, maximum=100,
                                            style="Accent.Horizontal.TProgressbar")
        self.progress_bar.pack(fill="x", pady=(14, 10))

        self.lbl_status = tk.Label(progress_inner, text="منتظر انتخاب فایل...", bg=panel, fg=muted,
                                   font=("Segoe UI", 10), anchor="e", justify="right")
        self.lbl_status.pack(fill="x")

        log_card = tk.Frame(main, bg=panel, highlightbackground=border, highlightthickness=1)
        log_card.pack(fill="both", expand=True)
        log_head = tk.Frame(log_card, bg=panel)
        log_head.pack(fill="x", padx=18, pady=(14, 10))
        tk.Label(log_head, text="گزارش زنده", bg=panel, fg=fg,
                 font=("Segoe UI", 11, "bold"), anchor="e").pack(side="right")
        log_tools = tk.Frame(log_head, bg=panel)
        log_tools.pack(side="left")
        ttk.Button(log_tools, text="ذخیره", style="Ghost.TButton",
                   command=self._save_log).pack(side="left", padx=(6, 0))
        ttk.Button(log_tools, text="پاک کردن", style="Ghost.TButton",
                   command=self._clear_log).pack(side="left")

        log_body = tk.Frame(log_card, bg=panel)
        log_body.pack(fill="both", expand=True, padx=12, pady=(0, 12))
        self.log_text = tk.Text(log_body, state="disabled", bg="#0c0f14", fg=fg,
                                insertbackground=fg, font=("Segoe UI", 11), relief="flat",
                                wrap="word", padx=14, pady=12, highlightthickness=1,
                                highlightbackground=border, highlightcolor=accent,
                                selectbackground="#334155")
        self.log_scroll = ttk.Scrollbar(log_body, orient="vertical", command=self.log_text.yview,
                                        style="Dark.Vertical.TScrollbar")
        self.log_text.configure(yscrollcommand=self.log_scroll.set)
        self.log_scroll.pack(side="left", fill="y")
        self.log_text.pack(side="left", fill="both", expand=True)

        self.log_text.tag_configure("rtl", justify="right", spacing1=6, spacing3=6, rmargin=10)
        self.log_text.tag_configure("log-text", foreground=fg)
        self.log_text.tag_configure("log-info", foreground=t["info"])
        self.log_text.tag_configure("log-success", foreground=t["success"])
        self.log_text.tag_configure("log-warn", foreground=t["warn"])
        self.log_text.tag_configure("log-error", foreground=t["danger"])
        self.log_text.tag_configure("log-muted", foreground=muted)

    def _add_option_row(self, parent, text, var, command=None, indent=0):
        # 🔧 v4.19.0: ردیف گزینه‌ها راست‌چین (چک‌باکس راست، متن چپِ آن) + فونت خواناتر
        t = UI_THEME
        row = tk.Frame(parent, bg=t["panel"])
        row.pack(fill="x", pady=5, padx=(0, indent))
        chk = ttk.Checkbutton(row, variable=var, command=command, style="Option.TCheckbutton")
        chk.pack(side="right", padx=(8, 0))
        lbl = tk.Label(row, text=text, bg=t["panel"], fg=t["text"], font=("Segoe UI", 10),
                       anchor="e", justify="right", cursor="hand2")
        lbl.pack(side="right", fill="x", expand=True)
        lbl.bind("<Button-1>", lambda _e, c=chk: c.invoke() if str(c.cget("state")) != "disabled" else None)
        return chk

# ===== 4. همگام‌سازی و به‌روزرسانی UI (UI sync & updates) =====
    def _sync_actor_children(self):
        # 🔧 v4.17.3 (نکته ۱): وقتی «دانلود دیتای بازیگر» خاموش است، چک‌باکس‌های فرزند
        # (عکس پروفایل/پوستر فیلموگرافی) غیرفعال می‌شوند تا کاربر گمان نکند دانلود می‌شوند —
        # قبلاً روشن می‌ماندند ولی حلقهٔ بازیگران اصلاً اجرا نمی‌شد و هیچ پیامی هم داده نمی‌شد.
        state = "normal" if self.download_actors.get() else "disabled"
        self.chk_actor_photos.config(state=state)
        self.chk_actor_films.config(state=state)

    def _enqueue_ui(self, kind, *payload):
        # 🔧 v4.19.0: تنها پل thread→UI؛ هیچ ویجت Tk از Thread پس‌زمینه دست نمی‌خورد.
        self._ui_queue.put((kind, payload))

    def _start_ui_pump(self):
        self.root.after(40, self._drain_ui_queue)

    def _append_log_entries(self, entries):
        if not entries:
            return
        self.log_text.config(state="normal")
        for message, tag in entries:
            self.log_text.insert("end", message, (tag, "rtl"))
        self.log_text.see("end")
        self.log_text.config(state="disabled")

    def _drain_ui_queue(self):
        # 🔧 v4.19.0: یک تایمر ۴۰ms همهٔ رویدادهای UI را دسته‌ای اعمال می‌کند —
        # جای صدها root.after(0) جدا برای هر لاگ/پیشرفت/وضعیت.
        if self._closing:
            return
        logs = []
        try:
            for _ in range(200):
                try:
                    kind, payload = self._ui_queue.get_nowait()
                except queue.Empty:
                    break
                if kind == "log":
                    logs.append(payload[0])
                    continue
                if logs:
                    self._append_log_entries(logs)
                    logs = []
                if kind == "progress":
                    value = float(payload[0])
                    self.progress_var.set(value)
                    self.lbl_percent.config(text=f"{value:.0f}%")
                elif kind == "status":
                    text, kwargs = payload
                    self.lbl_status.config(text=text, **kwargs)
                elif kind == "confirm":
                    title, message, tone, confirm_text, cancel_text, response, done = payload
                    try:
                        response["ok"] = self._show_message_dialog(
                            title, message, tone=tone,
                            confirm_text=confirm_text, cancel_text=cancel_text,
                        )
                    except Exception:
                        response["ok"] = False
                    finally:
                        done.set()
                elif kind == "reset":
                    status_text, tone = payload
                    colors = {
                        "success": UI_THEME["success"],
                        "error": UI_THEME["danger"],
                        "warning": UI_THEME["warn"],
                        "info": UI_THEME["info"],
                    }
                    self.btn_start.config(state="normal")
                    self.btn_browse.config(state="normal")
                    self.lbl_status.config(text=status_text, foreground=colors.get(tone, UI_THEME["success"]))
                elif kind == "finish":
                    self._show_finish_dialog(payload[0])
        finally:
            if logs:
                self._append_log_entries(logs)
        if not self._closing:
            try:
                self.root.after(40, self._drain_ui_queue)
            except tk.TclError:
                pass

    def log(self, message, color="black"):
        # 🔧 v4.19.0: لاگ‌ها در صف قرار می‌گیرند و در Main Thread دسته‌ای درج می‌شوند
        # (به‌جای root.after(0) جدا برای هر خط).
        c = str(color).lower()
        tag = "log-text"
        if c in ("red", "error", "danger"):
            tag = "log-error"
        elif c in ("green", "success"):
            tag = "log-success"
        elif c in ("orange", "yellow", "warn", "warning"):
            tag = "log-warn"
        elif c in ("blue", "info", "cyan"):
            tag = "log-info"
        elif c in ("gray", "grey", "muted"):
            tag = "log-muted"
        self._enqueue_ui("log", (str(message) + "\n", tag))

    def _clear_log(self):
        self.log_text.config(state="normal")
        self.log_text.delete("1.0", "end")
        self.log_text.config(state="disabled")

    def _save_log(self):
        content = self.log_text.get("1.0", "end-1c").strip()
        if not content:
            self._show_message_dialog("گزارش خالی", "هنوز گزارشی برای ذخیره وجود ندارد.", tone="info")
            return
        filename = filedialog.asksaveasfilename(
            title="ذخیره گزارش",
            defaultextension=".txt",
            initialfile=f"watcharchive-posters-log-{time.strftime('%Y%m%d-%H%M%S')}.txt",
            filetypes=(("فایل متنی", "*.txt"), ("همهٔ فایل‌ها", "*.*")),
        )
        if not filename:
            return
        try:
            with open(filename, "w", encoding="utf-8") as f:
                f.write(content + "\n")
            self._set_status("گزارش ذخیره شد", force=True, foreground=UI_THEME["success"])
        except OSError as e:
            self._show_message_dialog("خطا", f"ذخیره گزارش انجام نشد:\n{e}", tone="error")

    def _ui_update_due(self, attr, min_interval=0.1):
        # 🔧 v4.17.4 (نکتهٔ ۵ ممیزی): throttle آپدیت‌های UI — در آرشیوهای بزرگ برای هر آیتم یک
        # callback بعدی after(0) ساخته نمی‌شود (حداکثر هر ۱۰۰ms)؛ صف رویداد Tk شلوغ نمی‌شود.
        now = time.monotonic()
        if now - getattr(self, attr, 0.0) < min_interval:
            return False
        setattr(self, attr, now)
        return True

    def _set_progress(self, value, force=False):
        # 🔧 v4.17.4: throttle — و force=True برای آپدیت نهایی ۱۰۰ (ممکن است در فاصلهٔ throttle بیفتد)
        # 🔧 v4.19.0: مقدار از صف UI روی Main Thread اعمال می‌شود.
        if not force and not self._ui_update_due('_last_progress_ts'):
            return
        self._enqueue_ui("progress", max(0.0, min(100.0, float(value))))

    def _set_status(self, text, force=False, **kwargs):
        # 🔧 v4.17.4 (نکتهٔ ۵): throttle — هر ۱۰۰ms (نه برای هر آیتم)
        # 🔧 v4.18.11: force=True برای نمایش قطعیِ آخرین وضعیت پیشرفت (مثلاً پایان عملیات)
        # 🔧 v4.19.0: مقدار از صف UI روی Main Thread اعمال می‌شود.
        if not force and not self._ui_update_due('_last_status_ts'):
            return
        self._enqueue_ui("status", text, kwargs)

    def _show_message_dialog(self, title, message, tone="info", confirm_text="باشه", cancel_text=None):
        # 🔧 v4.19.0: دیالوگ سفارشی راست‌چین و هم‌تم؛ جای messagebox بومی چپ‌چین.
        # فقط از Main Thread صدا زده می‌شود (هشدارها/خطاها/تأیید خروج/پایان).
        t = UI_THEME
        tone_colors = {"info": t["info"], "warning": t["warn"], "error": t["danger"], "success": t["success"]}
        tone_color = tone_colors.get(tone, t["info"])
        win = tk.Toplevel(self.root)
        win.title(title)
        win.configure(bg=t["bg"])
        win.transient(self.root)
        win.resizable(False, False)

        card = tk.Frame(win, bg=t["panel"], highlightbackground=t["border"], highlightthickness=1)
        card.pack(fill="both", expand=True, padx=16, pady=16)
        tk.Frame(card, bg=tone_color, width=4).pack(side="right", fill="y")

        button_row = tk.Frame(card, bg=t["panel"])
        button_row.pack(side="bottom", fill="x", padx=18, pady=(0, 16))
        content = tk.Frame(card, bg=t["panel"])
        content.pack(side="top", fill="both", expand=True, padx=18, pady=(18, 8))

        tk.Label(content, text=title, bg=t["panel"], fg=t["text"], font=("Segoe UI", 12, "bold"),
                 anchor="e", justify="right").pack(fill="x")
        tk.Label(content, text=message, bg=t["panel"], fg=t["text"], font=("Segoe UI", 10),
                 anchor="e", justify="right", wraplength=400).pack(fill="x", pady=(10, 0))

        result = {"ok": False}
        def close(value):
            if not win.winfo_exists():
                return
            result["ok"] = value
            win.destroy()

        btn_confirm = ttk.Button(button_row, text=confirm_text, style="Primary.TButton",
                                 command=lambda: close(True))
        btn_confirm.pack(side="right")
        if cancel_text is not None:
            btn_cancel = ttk.Button(button_row, text=cancel_text, style="Secondary.TButton",
                                    command=lambda: close(False))
            btn_cancel.pack(side="left")
            focus_button = btn_cancel
        else:
            focus_button = btn_confirm

        win.protocol("WM_DELETE_WINDOW", lambda: close(cancel_text is None))
        win.bind("<Escape>", lambda _e: close(cancel_text is None))
        win.bind("<Return>", lambda _e: focus_button.invoke())
        win.update_idletasks()
        width = 500
        height = max(190, win.winfo_reqheight())
        root_w, root_h = self.root.winfo_width(), self.root.winfo_height()
        if root_w <= 1 or root_h <= 1:
            x = max(0, (self.root.winfo_screenwidth() - width) // 2)
            y = max(0, (self.root.winfo_screenheight() - height) // 3)
        else:
            x = self.root.winfo_rootx() + max(0, (root_w - width) // 2)
            y = self.root.winfo_rooty() + max(0, (root_h - height) // 3)
        win.geometry(f"{width}x{height}+{x}+{y}")
        try:
            win.wait_visibility()
            win.grab_set()
        except tk.TclError:
            pass
        focus_button.focus_set()
        win.wait_window()
        return result["ok"]

# ===== 5. انتخاب فایل و راهنما (File picker & help) =====
    def browse_file(self):
        filename = filedialog.askopenfilename(title="انتخاب فایل پشتیبان",
                                               filetypes=(("فایل پشتیبان", "*.json"), ("همهٔ فایل‌ها", "*.*")))
        if filename:
            self.file_path.set(filename)
            if REQUESTS_INSTALLED:
                self.btn_start.config(state="normal")
                self.lbl_status.config(text="آماده برای دانلود", foreground=UI_THEME["info"])
            self.log("فایل انتخاب شد:", "info")
            self.log(filename, "info")
            self.log("-" * 50, "muted")

    def _on_drop_files(self, event):
        # 🔧 v4.19.1: در حین دانلود هیچ تغییری ندهد و فقط فایل با پسوند json را بپذیرد
        if self.is_downloading:
            return getattr(event, "action", None)
        try:
            paths = self.root.tk.splitlist(event.data)
        except Exception:
            paths = [str(event.data)]
        filename = ""
        for path in paths:
            candidate = str(path).strip("{}")
            if candidate.lower().endswith(".json"):
                filename = candidate
                break
        if not filename:
            self._show_message_dialog(
                "فایل نامعتبر",
                "فقط فایل پشتیبان با این پسوند پذیرفته می‌شود:\njson",
                tone="warning",
            )
            return getattr(event, "action", None)
        if filename.startswith("file://"):
            filename = filename[7:]
        self.file_path.set(filename)
        if REQUESTS_INSTALLED:
            self.btn_start.config(state="normal")
            self.lbl_status.config(text="آماده برای دانلود", foreground=UI_THEME["info"])
        self.log("فایل انتخاب شد (رهاکردن روی پنجره):", "info")
        self.log(filename, "info")
        self.log("-" * 50, "muted")
        return getattr(event, "action", None)

    def show_help(self):
        # 🔧 v4.19.0: پنجرهٔ راهنمای سفارشی، راست‌چین و هم‌تم با برنامه (جای messagebox چپ‌چین)
        t = UI_THEME
        win = tk.Toplevel(self.root)
        win.title("راهنما")
        win.configure(bg=t["bg"])
        win.transient(self.root)
        self.root.update_idletasks()
        win.geometry(f"720x640+{max(0, self.root.winfo_rootx() + 80)}+{max(0, self.root.winfo_rooty() + 40)}")
        win.minsize(520, 420)

        card = tk.Frame(win, bg=t["panel"], highlightbackground=t["border"], highlightthickness=1)
        card.pack(fill="both", expand=True, padx=20, pady=20)
        tk.Label(card, text="راهنمای استفاده", bg=t["panel"], fg=t["text"],
                 font=("Segoe UI", 14, "bold"), anchor="e").pack(fill="x", padx=18, pady=(16, 8))
        tk.Frame(card, bg=t["border"], height=1).pack(fill="x", padx=18)

        body = tk.Frame(card, bg=t["panel"])
        body.pack(fill="both", expand=True, padx=12, pady=12)
        help_text = tk.Text(body, bg="#0c0f14", fg=t["text"], font=("Segoe UI", 11),
                            relief="flat", wrap="word", padx=14, pady=12, highlightthickness=1,
                            highlightbackground=t["border"], highlightcolor=t["accent"],
                            selectbackground="#334155")
        scroll = ttk.Scrollbar(body, orient="vertical", command=help_text.yview,
                                style="Dark.Vertical.TScrollbar")
        help_text.configure(yscrollcommand=scroll.set)
        scroll.pack(side="left", fill="y")
        help_text.pack(side="left", fill="both", expand=True)

        help_text.tag_configure("rtl", justify="right", spacing1=5, spacing3=5, rmargin=10)
        help_text.tag_configure("head", font=("Segoe UI", 12, "bold"), foreground=t["accent"])
        help_text.tag_configure("path", foreground=t["info"])

        help_text.insert("end", "گام‌های استفاده\n", ("rtl", "head"))
        help_text.insert("end", "۱. یک فایل پشتیبان انتخاب کن.\n", "rtl")
        help_text.insert("end", "۲. بخش‌های موردنظر را تیک بزن.\n", "rtl")
        help_text.insert("end", "۳. دکمهٔ شروع دانلود را بزن.\n", "rtl")
        help_text.insert("end", "۴. اگر بستهٔ رهاکردن فایل نصب باشد، فایل را می‌توانی روی پنجره رها کنی.\n\n", "rtl")
        help_text.insert("end", "پوشه‌های خروجی\n", ("rtl", "head"))
        help_text.insert("end", "پوستر فیلم‌ها و سریال‌ها:\n", "rtl")
        help_text.insert("end", "data/posters\n", ("rtl", "path"))
        help_text.insert("end", "عکس پروفایل بازیگران:\n", "rtl")
        help_text.insert("end", "data/actor-posters/profiles\n", ("rtl", "path"))
        help_text.insert("end", "پوستر فیلموگرافی:\n", "rtl")
        help_text.insert("end", "data/actor-posters/movie-posters\n\n", ("rtl", "path"))
        help_text.insert("end", "فشرده‌سازی پوسترهای حجیم\n", ("rtl", "head"))
        help_text.insert("end", "تمام پوسترهای سه پوشهٔ بالا اسکن می‌شوند، نه فقط موارد تازه.\n", "rtl")
        help_text.insert("end", "اگر عرض تصویر بیشتر از ۱۰۰۰ پیکسل باشد، به ۱۰۰۰ پیکسل کاهش پیدا می‌کند.\n", "rtl")
        help_text.insert("end", "اگر حجم فایل بیشتر از ۱ مگابایت باشد، کیفیت تصویر تا ۶۰ درصد کم می‌شود.\n", "rtl")
        help_text.insert("end", "پوسترهای مناسب دست‌نخورده می‌مانند.\n\n", "rtl")
        help_text.insert("end", "نیازها\n", ("rtl", "head"))
        help_text.insert("end", "برای دانلود و ذخیرهٔ تصاویر:\n", "rtl")
        help_text.insert("end", "requests\n", ("rtl", "path"))
        help_text.insert("end", "برای فشرده‌سازی پوسترها:\n", "rtl")
        help_text.insert("end", "Pillow\n", ("rtl", "path"))
        help_text.insert("end", "برای رهاکردن فایل روی پنجره (اختیاری):\n", "rtl")
        help_text.insert("end", "tkinterdnd2\n", ("rtl", "path"))
        help_text.insert("end", "دستور نصب:\n", "rtl")
        help_text.insert("end", "pip install requests Pillow tkinterdnd2\n", ("rtl", "path"))
        help_text.config(state="disabled")
        help_text.see("1.0")

        btn_close = ttk.Button(card, text="بستن", style="Secondary.TButton", command=win.destroy)
        btn_close.pack(anchor="e", padx=18, pady=(0, 16))
        win.bind("<Escape>", lambda _e: win.destroy())
        win.update_idletasks()
        try:
            win.wait_visibility()
            win.grab_set()
        except tk.TclError:
            pass
        win.focus_set()

# ===== 6. آدرس بهینه و بهینه‌سازی تصویر (Optimized URL & image optimizer) =====
    def get_optimized_url(self, url, url_type="movie"):
        if not url: return None
        
        if "image.tmdb.org" in url:
            if url_type == "actor_photo":
                new_url = re.sub(r'/w\d+/', '/w185/', url)
                new_url = new_url.replace('/original/', '/w185/')
                return new_url
            elif url_type == "actor_film":
                new_url = re.sub(r'/w\d+/', '/w154/', url)
                new_url = new_url.replace('/original/', '/w154/')
                return new_url
            else:
                new_url = re.sub(r'/w\d+/', '/w780/', url)
                new_url = new_url.replace('/original/', '/w780/')
                return new_url

        if "media-amazon.com" in url or "imdb.com" in url:
            return re.sub(r'(_V1_).*?(\.jpg|\.png|\.jpeg)', r'\1\2', url)
        return url

    def optimize_poster_file(self, file_path, max_width=1000, max_size_bytes=1024 * 1024,
                              start_quality=90, min_quality=60, quality_step=5):
        """
        یک فایل پوستر را در صورت نیاز کوچک/فشرده می‌کند:
          - اگر عرض تصویر بیشتر از max_width باشد، با حفظ نسبت ابعاد کوچک می‌شود.
          - اگر حجم فایل (قبل یا بعد از تغییر عرض) بیشتر از max_size_bytes باشد، با کاهش
            تدریجی کیفیت JPEG (پله‌های quality_step واحدی، حداکثر تا min_quality) حجم را
            تا حد امکان پایین می‌آورد، بدون افت محسوس کیفیت بصری.
          - فایل‌های PNG با همان فرمت PNG (و حفظ شفافیت) ذخیره می‌شوند.
          - نوشتن روی فایل به‌صورت اتمیک است.
        خروجی: تاپل (status, حجم_قبل, حجم_بعد) — status یکی از 'changed' / 'skipped' / 'error'.
        """
        try:
            original_size = os.path.getsize(file_path)
            is_png = os.path.splitext(file_path)[1].lower() == ".png"
            with Image.open(file_path) as im:
                if is_png:
                    img = im.copy()
                else:
                    img = im.convert("RGB") if im.mode in ("RGBA", "P", "LA") else im.copy()

            needs_resize = img.width > max_width
            if needs_resize:
                ratio = max_width / float(img.width)
                new_dims = (max_width, max(1, int(img.height * ratio)))
                img = img.resize(new_dims, RESAMPLE_FILTER)

            # اگر نه نیاز به تغییر عرض بود و نه حجم از حد مجاز بیشتر، دست‌نخورده رها کن
            if not needs_resize and original_size <= max_size_bytes:
                return 'skipped', original_size, original_size

            if is_png:
                buf = io.BytesIO()
                img.save(buf, format="PNG", optimize=True, compress_level=9)
                best_buffer = buf
            else:
                quality = start_quality
                best_buffer = None
                while quality >= min_quality:
                    buf = io.BytesIO()
                    img.save(buf, format="JPEG", quality=quality, optimize=True)
                    best_buffer = buf
                    if buf.tell() <= max_size_bytes:
                        break
                    quality -= quality_step

            _atomic_write_bytes(file_path, best_buffer.getvalue())

            new_size = os.path.getsize(file_path)
            return 'changed', original_size, new_size
        except Exception:
            return 'error', 0, 0

# ===== 7. اعتبارسنجی تصویر و شروع دانلود (Image validation & start) =====
    @staticmethod
    def _is_valid_image_file(file_path):
        # 🔧 v4.17.3 (نکته ۳): فایل ۰بایتی/خراب (مثلاً از قطع اتصال قبلی) نباید برای همیشه skip شود —
        # قبلاً فقط os.path.exists چک می‌شد و فایل ۰بایتی هرگز دوباره دانلود نمی‌شد.
        try:
            return os.path.exists(file_path) and os.path.getsize(file_path) > 0
        except OSError:
            return False

    @staticmethod
    def _is_image_response(res):
        # 🔧 v4.17.3 (نکته ۴): اگر CDN به‌جای تصویر HTML برگرداند، نباید فایل .jpg خراب ذخیره شود —
        # فقط Content-Type غیرتصویری (text/html، application/json و...) رد می‌شود؛ هدر خالی (سرور ساده) مثل قبل قبول است.
        ctype = (res.headers.get('Content-Type') or '').lower()
        return (not ctype) or ctype.startswith('image/')

    def _run_download(self, opts):
        # 🔧 v4.19.0: محافظ خطاهای غیرمنتظره — اگر download_process بیرون از try خطا بدهد،
        # thread نمی‌میرد و دکمه‌ها/وضعیت در حالت قفل نمی‌مانند.
        try:
            self.download_process(opts)
        except Exception as e:
            self.log("خطای غیرمنتظره در پردازش:", "red")
            self.log(str(e), "red")
            self.reset_ui("عملیات ناموفق بود", "error")

    def start_download_thread(self):
        if self.is_downloading: return
        if not self.file_path.get():
            self._show_message_dialog("توجه", "لطفا ابتدا یک فایل انتخاب کنید.", tone="warning")
            return
        # 🔧 v4.17.3 (نکته ۲): همهٔ مقادیر Tk یک‌بار در Main Thread خوانده و به Thread پس‌زمینه پاس می‌شوند
        # (خواندن BooleanVar/StringVar از Thread غیراصلی دسترسی به Tk از Thread دیگر است — بند ۲۷)
        opts = {
            'json_path': self.file_path.get(),
            'download_movies': self.download_movies.get(),
            'download_actors': self.download_actors.get(),
            'download_actor_photos': self.download_actor_photos.get(),
            'download_actor_films': self.download_actor_films.get(),
            'clean_orphans': self.clean_orphans.get(),
            'optimize_posters': self.optimize_posters.get(),
        }
        if not (opts['download_movies'] or opts['download_actors'] or opts['clean_orphans'] or opts['optimize_posters']):
            self._show_message_dialog("توجه", "لطفاً حداقل یک گزینه (دانلود، پاکسازی یا بهینه‌سازی) را انتخاب کنید.", tone="warning")
            return

        self.is_downloading = True
        self.progress_var.set(0)
        self.lbl_percent.config(text="0%")
        self.lbl_status.config(text="در حال آماده‌سازی...", foreground=UI_THEME["muted"])
        self.btn_start.config(state="disabled")
        self.btn_browse.config(state="disabled")
        threading.Thread(target=self._run_download, args=(opts,), daemon=True).start()

# ===== 8. پردازش دانلود: پاک‌سازی، فیلم‌ها، بازیگران، بهینه‌سازی، گزارش (Download process) =====
    @staticmethod
    def _load_backup_file(json_path):
        with open(json_path, 'r', encoding='utf-8') as f:
            data = json.load(f)
        if not isinstance(data, dict) or not isinstance(data.get('media'), list):
            raise ValueError("ساختار فایل پشتیبان نامعتبر است")
        if 'actors' in data and not isinstance(data['actors'], list):
            raise ValueError("ساختار فایل پشتیبان نامعتبر است")
        has_actors = 'actors' in data
        return data, list(data['media']), list(data.get('actors', [])), has_actors

    @staticmethod
    def _list_orphan_files(directory, expected_names):
        if not os.path.exists(directory):
            return []
        try:
            names = os.listdir(directory)
        except OSError:
            return []
        return [
            os.path.join(directory, name)
            for name in names
            if name.lower().endswith(('.jpg', '.png', '.jpeg')) and name not in expected_names
        ]

    def _confirm_from_worker(self, title, message, tone="warning", confirm_text="بله", cancel_text="لغو"):
        # 🔧 v4.19.1: تأیید از Thread پس‌زمینه؛ دیالوگ فقط روی Main Thread باز می‌شود.
        if threading.current_thread() is threading.main_thread():
            return self._show_message_dialog(title, message, tone=tone,
                                            confirm_text=confirm_text, cancel_text=cancel_text)
        response = {"ok": False}
        done = threading.Event()
        self._enqueue_ui("confirm", title, message, tone, confirm_text, cancel_text, response, done)
        done.wait()
        return response["ok"]

    def download_process(self, opts):
        # ✅ v4.19.1: اعتبارسنجی ساختار فایل قبل از هر کار (پوشه، لاگ، حذف یا دانلود)
        try:
            _data, media_list, actors_list, has_actors = self._load_backup_file(opts['json_path'])
        except Exception as e:
            self.log("خطا در خواندن فایل پشتیبان:", "red")
            self.log(str(e), "red")
            self.reset_ui("عملیات ناموفق بود", "error")
            return

        script_dir = _app_base_dir()
        
        # 📂 مسیرهای جدید ساختاریافته
        movies_dir = os.path.join(script_dir, 'data', 'posters')
        actor_profiles_dir = os.path.join(script_dir, 'data', 'actor-posters', 'profiles')
        actor_films_dir = os.path.join(script_dir, 'data', 'actor-posters', 'movie-posters')
        
        if opts['download_movies'] and not os.path.exists(movies_dir): os.makedirs(movies_dir)
        if opts['download_actors']:
            if not os.path.exists(actor_profiles_dir): os.makedirs(actor_profiles_dir)
            if not os.path.exists(actor_films_dir): os.makedirs(actor_films_dir)
        
        self.log("🚀 شروع پردازش هوشمند...")
        self.log("-" * 50)
        
        total_movies = len(media_list) if opts['download_movies'] else 0
        total_actors = len(actors_list) if opts['download_actors'] else 0
        
        self.log(f"📊 خلاصه آرشیو:\n   • فیلم/سریال: {total_movies}\n   • بازیگران: {total_actors}\n" + "-" * 50)

        stats = {'md':0, 'ms':0, 'me':0, 'ad':0, 'as':0, 'ae':0, 'afd':0, 'afs':0, 'afe':0, 'deleted': 0,
                 'opt_done': 0, 'opt_skip': 0, 'opt_err': 0, 'opt_saved': 0}

        # === 🧹 بخش پاک‌سازی پوسترهای یتیم ===
        if opts['clean_orphans']:
            self.log("\n🗑️ در حال اسکن و پاکسازی پوسترهای یتیم...")
            movie_orphans = []
            profile_orphans = []
            actor_film_orphans = []

            # اگر media خالی است، پوستر فیلم‌ها حذف نشوند
            if media_list:
                expected_movies = {"Without-Poster.jpg", "without-poster.jpg"}
                for item in media_list:
                    expected_movies.add(_movie_poster_filename(item))
                movie_orphans = self._list_orphan_files(movies_dir, expected_movies)

            # اگر بخش actors وجود ندارد، پوسترهای بازیگران حذف نشوند
            if has_actors:
                expected_profiles = set()
                expected_actor_films = set()
                for actor in actors_list:
                    expected_profiles.add(_actor_profile_filename(actor))

                    for film in actor.get('filmography', []):
                        expected_actor_films.add(_actor_film_filename(film))
                profile_orphans = self._list_orphan_files(actor_profiles_dir, expected_profiles)
                actor_film_orphans = self._list_orphan_files(actor_films_dir, expected_actor_films)

            total_orphans = len(movie_orphans) + len(profile_orphans) + len(actor_film_orphans)
            if total_orphans == 0:
                self.log("فایل یتیمی برای حذف پیدا نشد.")
            else:
                confirm_message = (
                    f"تعداد پوسترهای یتیم: {total_orphans}\n"
                    f"پوستر فیلم‌ها و سریال‌ها: {len(movie_orphans)}\n"
                    f"عکس پروفایل بازیگران: {len(profile_orphans)}\n"
                    f"پوستر فیلموگرافی: {len(actor_film_orphans)}\n\n"
                    "آیا حذف شوند؟"
                )
                if self._confirm_from_worker("تأیید حذف پوسترهای یتیم", confirm_message,
                                              tone="warning", confirm_text="بله، حذف کن"):
                    deleted = 0
                    for files in (movie_orphans, profile_orphans, actor_film_orphans):
                        for path in files:
                            try:
                                os.remove(path)
                                deleted += 1
                            except OSError:
                                pass
                    stats['deleted'] += deleted
                    self.log(f"🧹 نتیجه: {deleted} فایل اضافی حذف شد.")
                else:
                    self.log("پاکسازی پوسترهای یتیم لغو شد.")
            self.log("-" * 50)

        # 🔧 ایجاد Session فقط وقتی دانلودی لازم است (حذف/بهینه‌سازی نیازی به شبکه ندارند)
        session = None
        need_movie_download = opts['download_movies'] and media_list
        need_actor_download = (
            opts['download_actors'] and actors_list
            and (opts['download_actor_photos'] or opts['download_actor_films'])
        )
        if need_movie_download or need_actor_download:
            session = requests.Session()
            from requests.adapters import HTTPAdapter
            from urllib3.util.retry import Retry
            retries = Retry(total=3, backoff_factor=1, status_forcelist=[500, 502, 503, 504])
            session.mount('http://', HTTPAdapter(max_retries=retries))
            session.mount('https://', HTTPAdapter(max_retries=retries))

        total_items = total_movies + total_actors
        current_item = 0

        # === ۱. دانلود پوستر فیلم‌های اصلی ===
        if opts['download_movies'] and media_list:
            self.log("\n🎬 دانلود پوستر فیلم‌ها...")
            for i, item in enumerate(media_list):
                current_item += 1
                self._set_progress((current_item / max(total_items, 1)) * 100)
                self._set_status(f"پردازش فیلم: {i+1}/{total_movies}")

                raw_url = item.get('posterUrl')
                title = item.get('title', 'Unknown')
                if not raw_url or raw_url == 'N/A': stats['ms'] += 1; continue

                try:
                    opt_url = self.get_optimized_url(raw_url, "movie")
                    file_path = _safe_output_path(movies_dir, _movie_poster_filename(item))
                    if self._is_valid_image_file(file_path): stats['ms'] += 1; continue
                    res = session.get(opt_url, timeout=15)
                    if res.status_code == 200 and self._is_image_response(res):
                        _atomic_write_bytes(file_path, res.content)
                        stats['md'] += 1; self.log(f"✅ {title}")
                    else:
                        stats['me'] += 1
                except Exception as e: stats['me'] += 1

        # === ۲. دانلود بخش بازیگران ===
        if opts['download_actors'] and actors_list:
            self.log("\n⭐ دانلود پوسترهای بازیگران...")
            for i, actor in enumerate(actors_list):
                current_item += 1
                self._set_progress((current_item / max(total_items, 1)) * 100)
                self._set_status(f"پردازش بازیگر: {i+1}/{total_actors}")

                actor_name = actor.get('name', 'Unknown')
                photo_url = actor.get('photoUrl')

                # 👤 عکس پروفایل → profiles/
                if opts['download_actor_photos'] and photo_url and photo_url != 'N/A':
                    try:
                        opt_url = self.get_optimized_url(photo_url, "actor_photo")
                        file_path = _safe_output_path(actor_profiles_dir, _actor_profile_filename(actor))

                        if self._is_valid_image_file(file_path): stats['as'] += 1
                        else:
                            res = session.get(opt_url, timeout=15)
                            if res.status_code == 200 and self._is_image_response(res):
                                _atomic_write_bytes(file_path, res.content)
                                stats['ad'] += 1
                                self.log("پروفایل ذخیره شد:", "success")
                                self.log(actor_name, "success")
                            else: stats['ae'] += 1
                    except Exception as e: stats['ae'] += 1
                else:
                    stats['as'] += 1

                # 🎞️ پوستر فیلموگرافی → movie-posters/
                if opts['download_actor_films']:
                    filmography = actor.get('filmography', [])
                    if filmography:
                        for film in filmography:
                            film_poster = film.get('posterPath')
                            if not film_poster or film_poster == 'N/A': stats['afs'] += 1; continue

                            try:
                                opt_url = self.get_optimized_url(film_poster, "actor_film")
                                file_path = _safe_output_path(actor_films_dir, _actor_film_filename(film))
                                if self._is_valid_image_file(file_path): stats['afs'] += 1; continue
                                res = session.get(opt_url, timeout=15)
                                if res.status_code == 200 and self._is_image_response(res):
                                    _atomic_write_bytes(file_path, res.content)
                                    stats['afd'] += 1
                                else: stats['afe'] += 1
                            except Exception: stats['afe'] += 1

        # === ۳. بهینه‌سازی حجم پوسترها (عرض > 1000px یا حجم > 1MB) ===
        if opts['optimize_posters']:
            if not PIL_INSTALLED:
                self.log("\nکتابخانهٔ تصویر نصب نیست؛ مرحلهٔ بهینه‌سازی رد شد.")
            else:
                self.log("\n📉 بهینه‌سازی پوسترها (اسکن کامل پوشه‌ها، نه فقط موارد جدید)...")

                target_dirs = [d for d in (movies_dir, actor_profiles_dir, actor_films_dir) if os.path.exists(d)]
                all_poster_files = []
                for d in target_dirs:
                    for fname in os.listdir(d):
                        if fname.lower().endswith(('.jpg', '.jpeg', '.png')):
                            all_poster_files.append(os.path.join(d, fname))

                total_opt = len(all_poster_files)
                for idx, fpath in enumerate(all_poster_files):
                    self._set_status(f"بهینه‌سازی پوستر: {idx + 1}/{total_opt}")
                    self._set_progress(((idx + 1) / max(total_opt, 1)) * 100)

                    status, before, after = self.optimize_poster_file(fpath)
                    if status == 'changed':
                        stats['opt_done'] += 1
                        stats['opt_saved'] += max(0, before - after)
                        self.log(f"📉 {os.path.basename(fpath)}: {before/1024/1024:.2f}MB → {after/1024/1024:.2f}MB")
                    elif status == 'skipped':
                        stats['opt_skip'] += 1
                    else:
                        stats['opt_err'] += 1
                        self.log("خطا در بهینه‌سازی:", "red")
                        self.log(os.path.basename(fpath), "red")

                self.log(f"📉 نتیجه: {stats['opt_done']} فایل بهینه شد | {stats['opt_skip']} نیازی نبود | {stats['opt_err']} خطا")
                self.log(f"💾 فضای آزاد شده: {stats['opt_saved'] / 1024 / 1024:.1f} مگابایت")

        # === گزارش نهایی ===
        self._set_progress(100, force=True)
        self._set_status("عملیات پایان یافت", force=True, foreground="green")
        self.log("\n" + "=" * 50 + "\n✅ پایان عملیات\n" + "=" * 50)
        if opts['download_movies']: self.log(f"🎬 فیلم‌ها: ✅{stats['md']} | ⏭️{stats['ms']} | ❌{stats['me']}")
        if opts['download_actors']:
            if opts['download_actor_photos']: self.log(f"👤 پروفایل‌ها: ✅{stats['ad']} | ⏭️{stats['as']} | ❌{stats['ae']}")
            if opts['download_actor_films']: self.log(f"🎞️ فیلموگرافی: ✅{stats['afd']} | ⏭️{stats['afs']} | ❌{stats['afe']}")
        if opts['clean_orphans']: self.log(f"🧹 پاکسازی: {stats['deleted']} فایل یتیم حذف شد.")
        if opts['optimize_posters'] and PIL_INSTALLED:
            self.log(f"📉 بهینه‌سازی: ✅{stats['opt_done']} | ⏭️{stats['opt_skip']} | ❌{stats['opt_err']} | 💾{stats['opt_saved']/1024/1024:.1f} مگابایت آزاد شد")
        
        total_ok = stats['md'] + stats['ad'] + stats['afd']
        total_err = stats['me'] + stats['ae'] + stats['afe']
        self.log(f"\n📊 مجموع: ✅{total_ok} | ❌{total_err}")
        msg = f"عملیات تمام شد.\n✅ جدید: {total_ok}\n❌ خطا: {total_err}"
        if opts['clean_orphans']: msg += f"\n🧹 حذف شده: {stats['deleted']}"
        if opts['optimize_posters'] and PIL_INSTALLED:
            msg += f"\n📉 بهینه شده: {stats['opt_done']} (آزاد شده: {stats['opt_saved']/1024/1024:.1f} مگابایت)"
        # 🔧 v4.19.0: پایان و پیام از صف UI روی Main Thread اجرا می‌شوند
        # (اول reset، بعد پنجرهٔ پایان — بدون هیچ Tk از Thread پس‌زمینه).
        self.reset_ui()
        self._enqueue_ui("finish", msg)

    def _show_finish_dialog(self, msg):
        self._show_message_dialog("پایان", msg, tone="success")

# ===== 9. بازنشانی UI (Reset UI) =====
    def reset_ui(self, status_text="عملیات پایان یافت", tone="success"):
        self.is_downloading = False
        # 🔧 v4.19.0: reset از داخل download_process (Thread پس‌زمینه) هم صدا زده می‌شود؛
        # is_downloading متغیر سادهٔ پایتونی است و مستقیم ست می‌شود، ولی تغییر ویجت‌ها
        # به صف UI سپرده می‌شود تا روی Main Thread انجام شود.
        # 🔧 v4.19.1: وضعیت/رنگ success دیگر در رویداد reset ثابت نیست؛ خطاها قرمز می‌مانند.
        self._enqueue_ui("reset", status_text, tone)

# ===== 10. اجرای برنامه (Entry point) =====
if __name__ == "__main__":
    try:
        import ctypes
        ctypes.windll.shcore.SetProcessDpiAwareness(1)
    except Exception:
        pass
    if DND_INSTALLED:
        try:
            root = TkinterDnD.Tk()
        except Exception:
            root = tk.Tk()
    else:
        root = tk.Tk()
    app = PosterDownloaderApp(root)
    root.mainloop()