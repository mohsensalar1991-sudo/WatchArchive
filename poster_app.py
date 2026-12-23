# APP_VERSION = 4.18.10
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
import io
import json
import threading
import re
import hashlib
import time
import tkinter as tk
from tkinter import ttk, filedialog, messagebox, scrolledtext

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

# ===== 2. کلاس اصلی: آغاز و بستن پنجره (App class: init & close) =====
class PosterDownloaderApp:
    def __init__(self, root):
        self.root = root
        self.root.title("مدیریت دانلود پوسترهای آرشیو (نسخه 2.1 - Structured)")
        self.root.geometry("750x650")
        
        style = ttk.Style()
        style.theme_use('clam')
        
        self.file_path = tk.StringVar()
        self.is_downloading = False
        
        # تنظیمات دانلود
        self.download_movies = tk.BooleanVar(value=True)
        self.download_actors = tk.BooleanVar(value=True)
        self.download_actor_photos = tk.BooleanVar(value=True)
        self.download_actor_films = tk.BooleanVar(value=True)
        self.clean_orphans = tk.BooleanVar(value=False)
        self.optimize_posters = tk.BooleanVar(value=False)

        self.create_widgets()
        
        if not REQUESTS_INSTALLED:
            messagebox.showerror("خطای مهم", "کتابخانه 'requests' نصب نیست!")
            self.btn_start.config(state="disabled")

        if not PIL_INSTALLED:
            self.chk_optimize.config(state="disabled")
            self.optimize_posters.set(False)
            messagebox.showwarning(
                "قابلیت غیرفعال",
                "کتابخانه 'Pillow' نصب نیست، به همین دلیل قابلیت «فشرده‌سازی پوسترهای حجیم» غیرفعال شد.\n"
                "برای فعال‌سازی، این دستور را در ترمینال اجرا کنید:\n\npip install Pillow"
            )
            
        self.root.protocol("WM_DELETE_WINDOW", self.on_closing)

    def on_closing(self):
        if self.is_downloading:
            if messagebox.askokcancel("خروج", "عملیات دانلود در حال انجام است. آیا مطمئنید که می‌خواهید برنامه را ببندید؟"):
                self.root.destroy()
                os._exit(0)
        else:
            self.root.destroy()

# ===== 3. ساخت ویجت‌ها (Widgets) =====
    def create_widgets(self):
        header_lbl = tk.Label(self.root, text="📥 دانلودر هوشمند پوستر (فیلم‌ها + بازیگران)", font=("Segoe UI", 12, "bold"), bg="#f0f0f0")
        header_lbl.pack(fill="x", pady=5)

        # === گام اول: فشرده و راست‌چین (RTL) ===
        # labelanchor="ne" عنوانِ کادر را به گوشه بالا-راست منتقل می‌کند
        top_frame = ttk.LabelFrame(self.root, text="گام اول: انتخاب فایل بک‌آپ", padding=5, labelanchor="ne")
        top_frame.pack(fill="x", padx=10, pady=2)

        # دکمه‌ها و فیلدها از راست به چپ چیده می‌شوند (side="right")
        btn_browse = ttk.Button(top_frame, text="انتخاب فایل... 📂", command=self.browse_file)
        btn_browse.pack(side="right", padx=(10, 0))

        # فیلد مسیر فایل (متن راست‌چین)
        entry = ttk.Entry(top_frame, textvariable=self.file_path, state="readonly", justify="right")
        entry.pack(side="right", fill="x", expand=True, padx=5)

        # === گام دوم: سه ستون کنار هم (فوق فشرده) ===
        settings_frame = ttk.LabelFrame(self.root, text="گام دوم: تنظیمات عملیات", padding=5, labelanchor="ne")
        settings_frame.pack(fill="x", padx=10, pady=5)

        # یک کانتینر افقی برای قرار دادن ۳ ستون در کنار هم
        cols_container = ttk.Frame(settings_frame)
        cols_container.pack(fill="x", pady=2)

        # ستون ۱ (راست‌ترین) - فیلم‌ها
        movie_frame = ttk.LabelFrame(cols_container, text="🎬 فیلم‌ها", padding=5, labelanchor="ne")
        movie_frame.pack(side="right", fill="both", expand=True, padx=2)
        chk_movies = ttk.Checkbutton(movie_frame, text="پوستر فیلم‌های اصلی", variable=self.download_movies)
        chk_movies.pack(anchor="e", pady=2)

        # ستون ۲ (وسط) - بهینه‌سازی دیسک
        clean_frame = ttk.LabelFrame(cols_container, text="🧹 بهینه‌سازی", padding=5, labelanchor="ne")
        clean_frame.pack(side="right", fill="both", expand=True, padx=2)
        chk_clean = ttk.Checkbutton(clean_frame, text="حذف پوسترهای یتیم", variable=self.clean_orphans)
        chk_clean.pack(anchor="e", pady=2)
        self.chk_optimize = ttk.Checkbutton(clean_frame, text="فشرده‌سازی پوسترهای حجیم", variable=self.optimize_posters)
        self.chk_optimize.pack(anchor="e", pady=2)

        # ستون ۳ (چپ‌ترین) - بازیگران
        actor_frame = ttk.LabelFrame(cols_container, text="⭐ بازیگران", padding=5, labelanchor="ne")
        actor_frame.pack(side="right", fill="both", expand=True, padx=2)
        # 🔧 v4.17.3 (نکته ۱): چک‌باکس‌های فرزند با والد همگام می‌شوند (والد خاموش → غیرفعال/خاکستری)
        self.chk_actors = ttk.Checkbutton(actor_frame, text="دانلود دیتای بازیگر", variable=self.download_actors, command=self._sync_actor_children)
        self.chk_actors.pack(anchor="e", pady=2)
        self.chk_actor_photos = ttk.Checkbutton(actor_frame, text="عکس پروفایل (Profiles)", variable=self.download_actor_photos)
        self.chk_actor_photos.pack(anchor="e", padx=(0, 15), pady=2)
        self.chk_actor_films = ttk.Checkbutton(actor_frame, text="پوستر فیلموگرافی", variable=self.download_actor_films)
        self.chk_actor_films.pack(anchor="e", padx=(0, 15), pady=2)

        # متن راهنمای زیر ستون‌ها (راست‌چین)
        info_text = ttk.Label(settings_frame, 
                             text="💡 عکس‌ها و پوسترهای بازیگران به دو پوشه مجزا منتقل می‌شوند تا تداخل ID رخ ندهد.\n"
                                  "💡 فشرده‌سازی: عرض بیش از 1000px کوچک، و حجم بیش از 1MB فشرده می‌شود (با حفظ کیفیت).",
                             font=("Segoe UI", 8), foreground="#666", justify="right")
        info_text.pack(anchor="e", pady=(5, 0))

        # === دکمه‌های عملیاتی ===
        btn_frame = ttk.Frame(self.root)
        btn_frame.pack(fill="x", padx=10, pady=5)

        self.btn_start = ttk.Button(btn_frame, text="شروع دانلود بهینه 🚀", command=self.start_download_thread, state="disabled")
        self.btn_start.pack(side="right", padx=(5, 0))

        btn_help = ttk.Button(btn_frame, text="راهنما ❓", command=self.show_help)
        btn_help.pack(side="right")

        # === نوار پیشرفت و گزارش عملیات (که حالا فضای خیلی بزرگی دارد) ===
        self.progress_var = tk.DoubleVar()
        self.progress_bar = ttk.Progressbar(self.root, variable=self.progress_var, maximum=100)
        self.progress_bar.pack(fill="x", padx=10, pady=2)

        log_frame = ttk.LabelFrame(self.root, text="📊 گزارش عملیات", padding=5, labelanchor="ne")
        log_frame.pack(fill="both", expand=True, padx=10, pady=(0, 5))

        self.log_text = scrolledtext.ScrolledText(log_frame, height=15, state="disabled", font=("Consolas", 9))
        self.log_text.pack(fill="both", expand=True)
        # 🔧 Fix: پیکربندی تگ اختصاصی برای راست‌چین کردن متون
        self.log_text.tag_configure("rtl", justify="right")

        self.lbl_status = ttk.Label(self.root, text="منتظر انتخاب فایل...", font=("Segoe UI", 9), justify="right")
        self.lbl_status.pack(anchor="e", padx=15, pady=2)

# ===== 4. همگام‌سازی و به‌روزرسانی UI (UI sync & updates) =====
    def _sync_actor_children(self):
        # 🔧 v4.17.3 (نکته ۱): وقتی «دانلود دیتای بازیگر» خاموش است، چک‌باکس‌های فرزند
        # (عکس پروفایل/پوستر فیلموگرافی) غیرفعال می‌شوند تا کاربر گمان نکند دانلود می‌شوند —
        # قبلاً روشن می‌ماندند ولی حلقهٔ بازیگران اصلاً اجرا نمی‌شد و هیچ پیامی هم داده نمی‌شد.
        state = "normal" if self.download_actors.get() else "disabled"
        self.chk_actor_photos.config(state=state)
        self.chk_actor_films.config(state=state)

    def log(self, message, color="black"):
        # 🔧 Fix (Thread-Safety Bug — معادل «DOM Race Condition» در دنیای Tkinter):
        # این متد هم از Main Thread (کلیک دکمه‌ها) و هم از داخل Thread پس‌زمینه‌ی
        # دانلود (download_process, که با threading.Thread اجرا می‌شود) صدا زده می‌شود.
        # ویجت‌های Tkinter خارج از Threadِ اصلیِ mainloop تضمینِ thread-safe بودن ندارند؛
        # دستکاری مستقیم آن‌ها از یک Thread دیگر می‌تواند باعث فریز یا کرش تصادفی شود،
        # خصوصاً زیر بار سنگین (صدها لاگ پشت‌سرهم روی آرشیوهای بزرگ). با
        # self.root.after(0, ...) اجرای واقعی همیشه در Main Thread زمان‌بندی می‌شود —
        # چه فراخوانی از Main Thread باشد چه از یک Thread دیگر.
        def _do_log():
            self.log_text.config(state="normal")
            # 🔧 Fix: اعمال تگ "rtl" به متن ارسالی تا گزارش‌ها دقیقاً در سمت راست تراز شوند
            self.log_text.insert("end", message + "\n", "rtl")
            self.log_text.see("end")
            self.log_text.config(state="disabled")
        self.root.after(0, _do_log)

    def _ui_update_due(self, attr, min_interval=0.1):
        # 🔧 v4.17.4 (نکتهٔ ۵ ممیزی): throttle آپدیت‌های UI — در آرشیوهای بزرگ برای هر آیتم یک
        # callback بعدی after(0) ساخته نمی‌شود (حداکثر هر ۱۰۰ms)؛ صف رویداد Tk شلوغ نمی‌شود.
        now = time.monotonic()
        if now - getattr(self, attr, 0.0) < min_interval:
            return False
        setattr(self, attr, now)
        return True

    def _set_progress(self, value, force=False):
        # 🔧 Fix (Thread-Safety Bug): DoubleVar.set() هم مثل بقیه‌ی اشیای Tkinter باید
        # روی Main Thread اجرا شود، نه از داخل Thread پس‌زمینه‌ی دانلود.
        # 🔧 v4.17.4: throttle — و force=True برای آپدیت نهایی ۱۰۰ (ممکن است در فاصلهٔ throttle بیفتد)
        if not force and not self._ui_update_due('_last_progress_ts'):
            return
        self.root.after(0, lambda: self.progress_var.set(value))

    def _set_status(self, text, force=False, **kwargs):
        # 🔧 Fix (Thread-Safety Bug): همان دلیل _set_progress — Label.config باید روی
        # Main Thread اجرا شود.
        # 🔧 v4.17.4 (نکتهٔ ۵): throttle — هر ۱۰۰ms (نه برای هر آیتم)
        # 🔧 v4.18.11: force=True برای نمایش قطعیِ آخرین وضعیت پیشرفت (مثلاً پایان عملیات)
        if not force and not self._ui_update_due('_last_status_ts'):
            return
        self.root.after(0, lambda: self.lbl_status.config(text=text, **kwargs))

# ===== 5. انتخاب فایل و راهنما (File picker & help) =====
    def browse_file(self):
        filename = filedialog.askopenfilename(title="انتخاب فایل JSON", filetypes=(("JSON Files", "*.json"), ("All Files", "*.*")))
        if filename:
            self.file_path.set(filename)
            if REQUESTS_INSTALLED:
                self.btn_start.config(state="normal")
                self.lbl_status.config(text="آماده برای دانلود", foreground="blue")
            self.log(f"📂 فایل انتخاب شد:\n{filename}")
            self.log("-" * 50)

    def show_help(self):
        msg = ("✅ راهنمای استفاده:\n\n"
               "1. فایل بک‌آپ JSON آرشیو را انتخاب کنید.\n"
               "2. تیک بخش‌های مورد نظر را بزنید.\n"
               "3. شروع دانلود را بزنید.\n\n"
               "📁 ساختار جدید پوشه‌ها:\n"
               "• data/posters/                → پوستر فیلم‌های آرشیو\n"
               "• data/actor-posters/profiles/ → عکس پروفایل بازیگران\n"
               "• data/actor-posters/movie-posters/ → پوستر فیلم‌های فیلموگرافی\n\n"
               "📉 فشرده‌سازی پوسترهای حجیم:\n"
               "این گزینه تمام پوسترهای موجود در هر سه پوشه بالا را اسکن می‌کند\n"
               "(نه فقط موارد تازه دانلودشده) و برای هر پوستر:\n"
               "  • اگر عرض تصویر بیشتر از 1000 پیکسل باشد، آن را به 1000px کاهش می‌دهد.\n"
               "  • اگر حجم فایل بیشتر از 1 مگابایت باشد، با کاهش تدریجی کیفیت JPEG\n"
               "    (حداکثر تا کیفیت 60٪) حجم را تا حد امکان به حدود 1MB می‌رساند.\n"
               "  • پوسترهایی که از قبل مناسب باشند دست‌نخورده باقی می‌مانند.\n"
               "نیازمند کتابخانه Pillow است (pip install Pillow).")
        messagebox.showinfo("راهنما", msg)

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
        خروجی: تاپل (status, حجم_قبل, حجم_بعد) — status یکی از 'changed' / 'skipped' / 'error'.
        """
        try:
            original_size = os.path.getsize(file_path)
            with Image.open(file_path) as im:
                img = im.convert("RGB") if im.mode in ("RGBA", "P", "LA") else im.copy()

            needs_resize = img.width > max_width
            if needs_resize:
                ratio = max_width / float(img.width)
                new_dims = (max_width, max(1, int(img.height * ratio)))
                img = img.resize(new_dims, RESAMPLE_FILTER)

            # اگر نه نیاز به تغییر عرض بود و نه حجم از حد مجاز بیشتر، دست‌نخورده رها کن
            if not needs_resize and original_size <= max_size_bytes:
                return 'skipped', original_size, original_size

            quality = start_quality
            best_buffer = None
            while quality >= min_quality:
                buf = io.BytesIO()
                img.save(buf, format="JPEG", quality=quality, optimize=True)
                best_buffer = buf
                if buf.tell() <= max_size_bytes:
                    break
                quality -= quality_step

            with open(file_path, 'wb') as f:
                f.write(best_buffer.getvalue())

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

    def start_download_thread(self):
        if self.is_downloading: return
        if not self.file_path.get():
            messagebox.showwarning("توجه", "لطفا ابتدا یک فایل انتخاب کنید.")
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
            messagebox.showwarning("توجه", "لطفاً حداقل یک گزینه (دانلود، پاکسازی یا بهینه‌سازی) را انتخاب کنید.")
            return

        self.is_downloading = True
        self.btn_start.config(state="disabled")
        threading.Thread(target=self.download_process, args=(opts,)).start()

# ===== 8. پردازش دانلود: پاک‌سازی، فیلم‌ها، بازیگران، بهینه‌سازی، گزارش (Download process) =====
    def download_process(self, opts):
        json_path = opts['json_path']
        script_dir = os.path.dirname(os.path.abspath(__file__))
        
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
        
        # 🔧 ایجاد Session هوشمند با قابلیت 3 بار Retry برای رفع خطاهای لحظه‌ای اینترنت
        session = requests.Session()
        from requests.adapters import HTTPAdapter
        from urllib3.util.retry import Retry
        retries = Retry(total=3, backoff_factor=1, status_forcelist=[500, 502, 503, 504])
        session.mount('http://', HTTPAdapter(max_retries=retries))
        session.mount('https://', HTTPAdapter(max_retries=retries))
        
        try:
            with open(json_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
                media_list = data.get('media', [])
                actors_list = data.get('actors', [])
        except Exception as e:
            self.log(f"❌ خطا در فایل JSON: {e}", "red")
            self.reset_ui()
            return

        total_movies = len(media_list) if opts['download_movies'] else 0
        total_actors = len(actors_list) if opts['download_actors'] else 0
        
        self.log(f"📊 خلاصه آرشیو:\n   • فیلم/سریال: {total_movies}\n   • بازیگران: {total_actors}\n" + "-" * 50)

        stats = {'md':0, 'ms':0, 'me':0, 'ad':0, 'as':0, 'ae':0, 'afd':0, 'afs':0, 'afe':0, 'deleted': 0,
                 'opt_done': 0, 'opt_skip': 0, 'opt_err': 0, 'opt_saved': 0}

        # === 🧹 بخش پاکسازی پوسترهای یتیم ===
        if opts['clean_orphans']:
            self.log("\n🗑️ در حال اسکن و پاکسازی پوسترهای یتیم...")
            expected_movies = {"Without-Poster.jpg", "without-poster.jpg"}
            expected_profiles = set()
            expected_actor_films = set()

            for item in media_list:
                imdb_id = item.get('imdbID')
                internal_id = item.get('id')
                filename = f"{imdb_id}.jpg" if imdb_id else f"local_{internal_id}.jpg"
                expected_movies.add(filename)
                
            for actor in actors_list:
                tmdb_id = actor.get('tmdbId')
                actor_id = actor.get('id')
                prof_filename = f"{tmdb_id}.jpg" if tmdb_id else f"local_actor_{actor_id}.jpg"
                expected_profiles.add(prof_filename)

                for film in actor.get('filmography', []):
                    film_tmdb = film.get('tmdbId')
                    if film_tmdb:
                        film_filename = f"{film_tmdb}.jpg"
                    else:
                        title_hash = hashlib.md5(film.get('title', '').encode('utf-8')).hexdigest()[:10]
                        film_filename = f"film_{title_hash}.jpg"
                    expected_actor_films.add(film_filename)

            def clean_directory(directory, expected_set):
                del_count = 0
                if os.path.exists(directory):
                    for f in os.listdir(directory):
                        if f.lower().endswith(('.jpg', '.png', '.jpeg')) and f not in expected_set:
                            try:
                                os.remove(os.path.join(directory, f))
                                del_count += 1
                            except: pass
                return del_count

            stats['deleted'] += clean_directory(movies_dir, expected_movies)
            stats['deleted'] += clean_directory(actor_profiles_dir, expected_profiles)
            stats['deleted'] += clean_directory(actor_films_dir, expected_actor_films)
            
            self.log(f"🧹 نتیجه: {stats['deleted']} فایل اضافی حذف شد.")
            self.log("-" * 50)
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
                imdb_id = item.get('imdbID')
                internal_id = item.get('id')
                title = item.get('title', 'Unknown')
                if not raw_url or raw_url == 'N/A': stats['ms'] += 1; continue

                opt_url = self.get_optimized_url(raw_url, "movie")
                filename = f"{imdb_id}.jpg" if imdb_id else f"local_{internal_id}.jpg"
                file_path = os.path.join(movies_dir, filename)
                if self._is_valid_image_file(file_path): stats['ms'] += 1; continue

                try:
                    res = session.get(opt_url, timeout=15)
                    if res.status_code == 200 and self._is_image_response(res):
                        with open(file_path, 'wb') as f: f.write(res.content)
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
                tmdb_id = actor.get('tmdbId')
                actor_id = actor.get('id')
                photo_url = actor.get('photoUrl')

                # 👤 عکس پروفایل → profiles/
                if opts['download_actor_photos'] and photo_url and photo_url != 'N/A':
                    opt_url = self.get_optimized_url(photo_url, "actor_photo")
                    filename = f"{tmdb_id}.jpg" if tmdb_id else f"local_actor_{actor_id}.jpg"
                    file_path = os.path.join(actor_profiles_dir, filename)
                    
                    if self._is_valid_image_file(file_path): stats['as'] += 1
                    else:
                        try:
                            res = session.get(opt_url, timeout=15)
                            if res.status_code == 200 and self._is_image_response(res):
                                with open(file_path, 'wb') as f: f.write(res.content)
                                stats['ad'] += 1; self.log(f"✅ پروفایل: {actor_name}")
                            else: stats['ae'] += 1
                        except Exception as e: stats['ae'] += 1
                else:
                    stats['as'] += 1

                # 🎞️ پوستر فیلموگرافی → movie-posters/
                if opts['download_actor_films']:
                    filmography = actor.get('filmography', [])
                    if filmography:
                        for film in filmography:
                            film_tmdb = film.get('tmdbId')
                            film_poster = film.get('posterPath')
                            if not film_poster or film_poster == 'N/A': stats['afs'] += 1; continue

                            opt_url = self.get_optimized_url(film_poster, "actor_film")
                            if film_tmdb:
                                filename = f"{film_tmdb}.jpg"
                            else:
                                title_hash = hashlib.md5(film.get('title', '').encode('utf-8')).hexdigest()[:10]
                                filename = f"film_{title_hash}.jpg"
                            file_path = os.path.join(actor_films_dir, filename)
                            if self._is_valid_image_file(file_path): stats['afs'] += 1; continue

                            try:
                                res = session.get(opt_url, timeout=15)
                                if res.status_code == 200 and self._is_image_response(res):
                                    with open(file_path, 'wb') as f: f.write(res.content)
                                    stats['afd'] += 1
                                else: stats['afe'] += 1
                            except Exception: stats['afe'] += 1

        # === ۳. بهینه‌سازی حجم پوسترها (عرض > 1000px یا حجم > 1MB) ===
        if opts['optimize_posters']:
            if not PIL_INSTALLED:
                self.log("\n⚠️ کتابخانه Pillow نصب نیست؛ مرحله بهینه‌سازی رد شد.")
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
                        self.log(f"❌ خطا در بهینه‌سازی: {os.path.basename(fpath)}")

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
            self.log(f"📉 بهینه‌سازی: ✅{stats['opt_done']} | ⏭️{stats['opt_skip']} | ❌{stats['opt_err']} | 💾{stats['opt_saved']/1024/1024:.1f}MB آزاد شد")
        
        total_ok = stats['md'] + stats['ad'] + stats['afd']
        total_err = stats['me'] + stats['ae'] + stats['afe']
        self.log(f"\n📊 مجموع: ✅{total_ok} | ❌{total_err}")
        msg = f"عملیات تمام شد.\n✅ جدید: {total_ok}\n❌ خطا: {total_err}"
        if opts['clean_orphans']: msg += f"\n🧹 حذف شده: {stats['deleted']}"
        if opts['optimize_posters'] and PIL_INSTALLED:
            msg += f"\n📉 بهینه شده: {stats['opt_done']} (آزاد شده: {stats['opt_saved']/1024/1024:.1f}MB)"
        # 🔧 Fix (Thread-Safety Bug): messagebox هم یک پنجره‌ی Tkinter می‌سازد و باید
        # از Main Thread فراخوانی شود، نه از داخل Thread پس‌زمینه‌ی دانلود.
        self.root.after(0, lambda: messagebox.showinfo("پایان", msg))
        self.reset_ui()

# ===== 9. بازنشانی UI (Reset UI) =====
    def reset_ui(self):
        self.is_downloading = False
        # 🔧 Fix (Thread-Safety Bug): reset_ui از داخل download_process (Thread پس‌زمینه)
        # هم روی مسیر خطای JSON و هم در پایان موفق فراخوانی می‌شود؛ آپدیت ویجت‌ها باید
        # روی Main Thread زمان‌بندی شود. is_downloading یک متغیر ساده‌ی پایتونی است،
        # نه ویجت Tkinter، پس همچنان می‌تواند مستقیم روی Thread پس‌زمینه ست شود.
        def _do_reset():
            self.btn_start.config(state="normal")
            self.lbl_status.config(text="عملیات پایان یافت", foreground="green")
        self.root.after(0, _do_reset)

# ===== 10. اجرای برنامه (Entry point) =====
if __name__ == "__main__":
    root = tk.Tk()
    app = PosterDownloaderApp(root)
    root.mainloop()