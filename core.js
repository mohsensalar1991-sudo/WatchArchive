// ================================================================
// WatchArchive — core.js
// ساختار فایل بر اساس بخش‌ها: هر بخش با سربرگ «// ===== N. عنوان =====» شروع می‌شود
// و در فهرست مطالب زیر آمده؛ تابع تازه فقط داخل بخش خودش نوشته می‌شود.
// ================================================================
//
// TOC
// 1. پیکربندی، دیتابیس و وضعیت سراسری (Config, DB & global state)
// 2. قالب تاریخ و ارقام (Date & digits)
// 3. شِمای تنظیمات (Settings schema)
// 4. وضعیت فیلترها (Filter state)
// 5. پنجره‌بندی DOM (DOM windowing)
// 6. ژانرها (Genres)
// 7. پیام‌ها و لاگ بروزرسانی (Messages & update log)
// 8. پنجره‌های پیام (Message boxes)
// 9. پنل خطا و سلامت سیستم (Error boundary & health)
// 10. قفل UI و منوی ایمپورت (UI lock & import choice)
// 11. ابزارهای کمکی: کشورها، امنیت و debounce (Utilities)
// 12. شروع برنامه و رویدادهای سراسری (Init & global events)
// 13. تنظیمات: بارگذاری و ذخیره (Settings: load & save)
// 14. مدیریت دیتابیس (Database management)
// 15. جستجو: نرمال‌سازی و امتیازدهی (Search & ranking)
// 16. فرم ورود: بررسی تکراری و پیشنهاد (Entry form: duplicate & suggestion)
// 17. دریافت اطلاعات OMDb/TMDB (Metadata: OMDb & TMDB)
// 18. فرم ثبت: ارسال و رویدادها (Entry form submit)
// 19. پنجره‌بندی لیست‌ها (List windowing)
// 20. بک‌آپ و ایمپورت (Backup & import)
// 21. بروزرسانی خودکار (Auto background update)
// 22. بروزرسانی بازیگر (Actor background update)
// 23. مرتب‌سازی، تب‌ها و فیلترها (Sorting, tabs & filters)
// 24. سطل آشغال، نگهداری لاگ و نسخه (Trash, log retention & version)
// 25. مرتب‌سازی کالکشن و بازیگر (Collection & actor sort)
// TOC

// ===== 1. پیکربندی، دیتابیس و وضعیت سراسری (Config, DB & global state) =====
// === تنظیمات دیتابیس و متغیرهای جهانی ===
const DB_NAME = 'MyMediaArchiveDB_V2';
const DB_VERSION = 4; // نسخه جدید — جدول settings اضافه شد
const APP_VERSION = '4.20.1';
const APP_BUILD_DATE = '2026-12-25'; // 🆕 v4.8.0: تاریخ ساخت (تولتیپ نسخه‌ی هدر + بخش «درباره»)

// لیست تم‌های رنگی
const APP_THEMES = {
    charcoal: { '--bg-main': '#181818', '--bg-panel': '#242424', '--bg-input': '#333333', '--primary': '#ff9f43', '--text-main': '#f5f6fa', '--text-muted': '#d9d9d9', '--border': '#404040', '--bg-hover': '#2f2f2f', '--success': '#4cd137', '--danger': '#e84118', '--primary-hover': '#ffb167', '--primary-muted': 'rgba(255, 159, 67, 0.14)', '--danger-muted': 'rgba(232, 65, 24, 0.14)', '--success-hover': '#66d854', '--success-muted': 'rgba(76, 209, 55, 0.14)', '--bg-card': '#1f1f1f', '--bg-card-hover': '#232323', '--text-dim': '#828282', '--border-strong': '#5f5f5f' },
    modern: { '--bg-main': '#1e1e2e', '--bg-panel': '#252538', '--bg-input': '#313244', '--primary': '#cba6f7', '--text-main': '#cdd6f4', '--text-muted': '#a6adc8', '--border': '#45475a', '--bg-hover': '#313244', '--success': '#a6e3a1', '--danger': '#f38ba8', '--primary-hover': '#dec7fa', '--primary-muted': 'rgba(203, 166, 247, 0.14)', '--danger-muted': 'rgba(243, 139, 168, 0.14)', '--success-hover': '#c0ebbd', '--success-muted': 'rgba(166, 227, 161, 0.14)', '--bg-card': '#222234', '--bg-card-hover': '#252538', '--text-dim': '#696d83', '--border-strong': '#585b70' },
    ocean: { '--bg-main': '#0f172a', '--bg-panel': '#1e293b', '--bg-input': '#334155', '--primary': '#38bdf8', '--text-main': '#f1f5f9', '--text-muted': '#94a3b8', '--border': '#334155', '--bg-hover': '#334155', '--success': '#34d399', '--danger': '#fb7185', '--primary-hover': '#5ac8f9', '--primary-muted': 'rgba(56, 189, 248, 0.14)', '--danger-muted': 'rgba(251, 113, 133, 0.14)', '--success-hover': '#51d9a8', '--success-muted': 'rgba(52, 211, 153, 0.14)', '--bg-card': '#172133', '--bg-card-hover': '#1d283a', '--text-dim': '#586478', '--border-strong': '#465569' },
    light: { '--bg-main': '#f3f4f6', '--bg-panel': '#ffffff', '--bg-input': '#e5e7eb', '--primary': '#4f46e5', '--text-main': '#111827', '--text-muted': '#6b7280', '--border': '#d1d5db', '--bg-hover': '#f9fafb', '--success': '#10b981', '--danger': '#ef4444', '--primary-hover': '#3127e1', '--primary-muted': 'rgba(79, 70, 229, 0.14)', '--danger-muted': 'rgba(239, 68, 68, 0.14)', '--success-hover': '#0d986a', '--success-muted': 'rgba(16, 185, 129, 0.14)', '--bg-card': '#fafafb', '--bg-card-hover': '#fefeff', '--text-dim': '#a8acb5', '--border-strong': '#bdc1c9' },
    nordic: { '--bg-main': '#2e3440', '--bg-panel': '#3b4252', '--bg-input': '#434c5e', '--primary': '#88c0d0', '--text-main': '#eceff4', '--text-muted': '#d8dee9', '--border': '#4c566a', '--bg-hover': '#434c5e', '--success': '#a3be8c', '--danger': '#bf616a', '--primary-hover': '#a2ceda', '--primary-muted': 'rgba(136, 192, 208, 0.14)', '--danger-muted': 'rgba(191, 97, 106, 0.14)', '--success-hover': '#b5cba3', '--success-muted': 'rgba(163, 190, 140, 0.14)', '--bg-card': '#353c4a', '--bg-card-hover': '#3a4151', '--text-dim': '#8c929d', '--border-strong': '#687183' },
    gruvbox: { '--bg-main': '#282828', '--bg-panel': '#3c3836', '--bg-input': '#504945', '--primary': '#d79921', '--text-main': '#ebdbb2', '--text-muted': '#a89984', '--border': '#665c54', '--bg-hover': '#504945', '--success': '#98971a', '--danger': '#cc241d', '--primary-hover': '#e1a83b', '--primary-muted': 'rgba(215, 153, 33, 0.14)', '--danger-muted': 'rgba(204, 36, 29, 0.14)', '--success-hover': '#b6b51f', '--success-muted': 'rgba(152, 151, 26, 0.14)', '--bg-card': '#333130', '--bg-card-hover': '#3b3735', '--text-dim': '#6e665b', '--border-strong': '#73685e' },
    coffee: { '--bg-main': '#2b221e', '--bg-panel': '#3e322c', '--bg-input': '#52433d', '--primary': '#d4a373', '--text-main': '#faedcd', '--text-muted': '#a68a64', '--border': '#6f5e53', '--bg-hover': '#52433d', '--success': '#8da399', '--danger': '#bc6c25', '--primary-hover': '#dcb58e', '--primary-muted': 'rgba(212, 163, 115, 0.14)', '--danger-muted': 'rgba(188, 108, 37, 0.14)', '--success-hover': '#a1b3ab', '--success-muted': 'rgba(141, 163, 153, 0.14)', '--bg-card': '#352b26', '--bg-card-hover': '#3d312b', '--text-dim': '#6f5b44', '--border-strong': '#7a6756' },
};

const DEFAULT_SETTINGS = {
    apiKey: '',
    tmdbApiKey: '',
    dataSource: 'omdb',
    hybridMode: false,
    batchSize: 40,
    autoUpdate: false,
    updateLimit: 20,
    topListLimit: 5,
    theme: 'modern',
    defaultTab: 'watched',
    showPosters: true,
    compactMode: false,
    // مقادیر جدید
    watchlistBestsThreshold: 8.0,
    watchlistBestsIncludeNewSeasons: false,
    // 🆕 v4.8.0
    dateCalendar: 'jalali',   // 'jalali' | 'gregorian' — فقط «نمایشِ» تاریخ‌ها
    digitStyle: 'fa',         // 'fa' | 'en' — ارقام تاریخ/ساعت و شمارنده‌های بزرگ آمار
    backupReminderDays: 7,    // 0 = یادآوری خاموش
    trashAutoPurgeDays: 30,   // 0 = هرگز (رفتار قبلی: ۳۰ روزِ ثابت و پنهان)
    logRetentionDays: 0,      // 0 = همه‌ی گزارش‌ها نگه داشته شود
    logReportDays: 7,         // بازه‌ی جدول گزارش بروزرسانی
    statsPanelOrder: [],      // خالی = ترتیب پیش‌فرض (STATS_PANELS در ui.js)
    statsPanelsHidden: [],
    watchQueue: [] // 🆕 v4.4.0: صف تماشا — آرایه‌ی شناسه‌ی آیتم‌ها، ترتیب آرایه = اولویت (اولی = بالاترین)
};

// === قفل تک‌تب (Single-tab lock) — v4.20.0 ===
// قفل پیش از هر خواندن/نوشتن Dexie یا localStorage گرفته می‌شود؛ تا وقتی نتیجهٔ
// قفل معلوم نشده، هیچ‌کدام از توابع راه‌اندازی به DB یا localStorage دست نمی‌زنند.
const SINGLE_TAB_LOCK_NAME = 'watcharchive-single-tab';
const SINGLE_TAB_BLOCKED_MESSAGE = 'آرشیو در تب دیگری باز است. آن تب را ببند تا اینجا فعال شود.';
let _singleTabLockState = 'pending'; // 'pending' | 'active' | 'blocked'
let _singleTabReadyPromise = null;
let _singleTabBlockedScreenShown = false;
let _singleTabBlockersBound = false;

async function acquireSingleTabLock() {
    if (typeof navigator === 'undefined' || !navigator.locks) return true;
    return new Promise(resolve => {
        navigator.locks.request(SINGLE_TAB_LOCK_NAME, { ifAvailable: true }, lock => {
            resolve(!!lock);
            if (lock) return new Promise(() => {}); // تا بسته‌شدن تب نگه داشته شود
        }).catch(() => resolve(true));
    });
}

function waitForLockThenReload() {
    if (typeof navigator === 'undefined' || !navigator.locks) {
        if (typeof location !== 'undefined' && typeof location.reload === 'function') location.reload();
        return;
    }
    navigator.locks.request(SINGLE_TAB_LOCK_NAME, () => {
        if (typeof location !== 'undefined' && typeof location.reload === 'function') location.reload();
    });
}

function _isSingleTabActive() { return _singleTabLockState === 'active'; }
function _isSingleTabBlocked() { return _singleTabLockState === 'blocked'; }

function _bindSingleTabEventBlockers() {
    if (_singleTabBlockersBound || typeof document === 'undefined' || !document.addEventListener) return;
    _singleTabBlockersBound = true;
    const blockedEvents = [
        'keydown', 'keypress', 'keyup', 'click', 'dblclick', 'mousedown', 'mouseup',
        'pointerdown', 'pointerup', 'touchstart', 'touchend', 'submit', 'input', 'change',
        'beforeinput', 'dragover', 'dragenter', 'dragleave', 'drop', 'dragstart', 'contextmenu'
    ];
    blockedEvents.forEach(type => {
        document.addEventListener(type, (e) => {
            if (!_isSingleTabBlocked()) return;
            if (e && typeof e.preventDefault === 'function') e.preventDefault();
            if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
            if (e && typeof e.stopImmediatePropagation === 'function') e.stopImmediatePropagation();
        }, true);
    });
}

function _showSingleTabBlockedScreen() {
    if (_singleTabBlockedScreenShown) return;
    const render = () => {
        if (!document.body || _singleTabBlockedScreenShown) return;
        _singleTabBlockedScreenShown = true;
        const screen = document.createElement('div');
        screen.id = 'singleTabBlockedScreen';
        screen.className = 'single-tab-screen';
        screen.setAttribute('role', 'dialog');
        screen.setAttribute('aria-modal', 'true');
        screen.setAttribute('aria-label', 'آرشیو در تب دیگری باز است');
        screen.innerHTML = '<div class="single-tab-card">'
            + '<span class="single-tab-icon"><i class="fas fa-window-restore"></i></span>'
            + '<div class="single-tab-title">WatchArchive</div>'
            + '<p class="single-tab-message">' + SINGLE_TAB_BLOCKED_MESSAGE + '</p>'
            + '</div>';
        document.body.appendChild(screen);
        document.body.classList.add('single-tab-locked');
        if (document.documentElement) document.documentElement.classList.add('single-tab-locked');
    };
    if (document.body) render();
    else if (document.addEventListener) document.addEventListener("DOMContentLoaded", render, { once: true });
    _bindSingleTabEventBlockers();
}

function _whenSingleTabReady() {
    if (!_singleTabReadyPromise) {
        if (typeof navigator === 'undefined' || !navigator.locks) {
            _singleTabLockState = 'active';
            _singleTabReadyPromise = Promise.resolve(true);
            return _singleTabReadyPromise;
        }
        _singleTabReadyPromise = acquireSingleTabLock().then(acquired => {
            _singleTabLockState = acquired ? 'active' : 'blocked';
            if (!acquired) {
                _showSingleTabBlockedScreen();
                waitForLockThenReload();
            }
            return acquired;
        }).catch(() => {
            _singleTabLockState = 'active';
            return true;
        });
    }
    return _singleTabReadyPromise;
}

window.WatchArchiveSingleTab = {
    lockName: SINGLE_TAB_LOCK_NAME,
    message: SINGLE_TAB_BLOCKED_MESSAGE,
    isActive: _isSingleTabActive,
    isBlocked: _isSingleTabBlocked,
    whenReady: _whenSingleTabReady,
    acquireSingleTabLock,
    waitForLockThenReload
};

_whenSingleTabReady();

// تعریف دیتابیس (زنجیره‌ای و ایمن)
const db = new Dexie(DB_NAME);
db.version(1).stores({
    media: '++id, title, year, imdbID, type, status, myRating, dateAdded, lastUpdated, runtime, director, actors, *collectionIds',
    collections: '++id, name, createdDate'
});
db.version(2).stores({
    media: '++id, title, year, imdbID, type, status, myRating, dateAdded, lastUpdated, runtime, director, actors, *collectionIds',
    collections: '++id, name, createdDate',
    actors: '++id, tmdbId, name, addedDate'
});
db.version(3).stores({
    media: '++id, title, year, imdbID, type, status, myRating, dateAdded, lastUpdated, runtime, director, actors, *collectionIds',
    collections: '++id, name, createdDate',
    actors: '++id, tmdbId, name, addedDate',
    updateLogs: '++id, mediaId, type, updateMethod, timestamp'
});
// 🔧 Fix#2: اضافه کردن جدول settings برای ذخیره تنظیمات در IndexedDB
// این جدول تنظیمات را در کنار دیتابیس ذخیره می‌کند — با بک‌آپ منتقل می‌شوند
// API ها (apiKey, tmdbApiKey) هرگز در این جدول ذخیره نمی‌شوند (مانیفیست اصل ۵ امنیت)
db.version(4).stores({
    media: '++id, title, year, imdbID, type, status, myRating, dateAdded, lastUpdated, runtime, director, actors, *collectionIds',
    collections: '++id, name, createdDate',
    actors: '++id, tmdbId, name, addedDate',
    updateLogs: '++id, mediaId, type, updateMethod, timestamp',
    settings: 'key' // کلید-مقدار ساده: settings.key = 'appSettings'
});


let mediaLibrary = []; 
let collectionsLibrary = [];
let actorsLibrary = []; // RAM کش برای ستاره‌های مورد علاقه
let updateLogsCache = []; // 🆕 کش RAM برای گزارش‌ها (حداکثر ۵۰۰ رکورد)
let appSettings = { ...DEFAULT_SETTINGS };

// ===== 2. قالب تاریخ و ارقام (Date & digits) =====
// ============================================================
// 🆕 v4.8.0: قالب تاریخ/ارقام — همه‌ی «نمایشِ» تاریخ و شمارنده‌ها از این دو تابع می‌گذره.
// (کلیدهای منطقی مثل todayStr با 'en-US' عمداً دست‌نخورده‌ان؛ اون‌ها نمایش نیستن.)
// ============================================================
function _dateLocale() {
    const cal = appSettings.dateCalendar === 'gregorian' ? 'gregory' : 'persian';
    const nu = appSettings.digitStyle === 'en' ? 'latn' : 'arabext';
    return `fa-IR-u-ca-${cal}-nu-${nu}`;
}
function fmtDate(value, opts) {
    const d = value instanceof Date ? value : new Date(value);
    if (isNaN(d.getTime())) return '';
    try { return new Intl.DateTimeFormat(_dateLocale(), opts).format(d); }
    catch (e) { return d.toLocaleDateString('fa-IR', opts); }
}
// opts: { useGrouping: false } ← برای مقادیری که جداکنندهٔ هزارگان نمی‌خواهند (مثل سال در جعبهٔ فیلتر — v4.17.3)
function fmtNum(n, opts = {}) {
    const v = Number(n);
    if (!isFinite(v)) return String(n);
    return v.toLocaleString(appSettings.digitStyle === 'en' ? 'en-US' : 'fa-IR', opts.useGrouping === false ? { useGrouping: false } : undefined);
}

// ===== 3. شِمای تنظیمات (Settings schema) =====
// ============================================================
// 🆕 v4.8.0: شِمای تنظیمات — اعتبارسنجیِ یک‌جا برای ورودیِ UI، ایمپورتِ فایل تنظیمات و بازنشانی.
// کلیدهای محرمانه/داده‌ای (apiKey, tmdbApiKey, watchQueue) عمداً بیرون از شِما هستن ← در خروجی/ورودیِ «فقط تنظیمات» نیستن.
// 🔧 v4.17.1 (باگ ۱۴): ولی صف تماشا (watchQueue) حالا در فایل بک‌آپ کامل (exportData) هست و در executeImport با نگاشت شناسه برمی‌گردد.
// تنظیم جدید = DEFAULT_SETTINGS + یک ردیف این‌جا + (برای «بازنشانی») SETTINGS_SECTIONS + پرکردن در loadSettings() + یک .sp-row.
// ============================================================
const SETTINGS_SCHEMA = {
    dataSource: { t: 'enum', v: ['omdb', 'tmdb'] },
    hybridMode: { t: 'bool' },
    batchSize: { t: 'int', min: 10, max: 100 },
    autoUpdate: { t: 'bool' },
    updateLimit: { t: 'int', min: 5, max: 200 },
    topListLimit: { t: 'int', min: 3, max: 20 },
    theme: { t: 'enum', v: () => Object.keys(APP_THEMES) },
    defaultTab: { t: 'enum', v: ['watched', 'watchlist', 'stats', 'collections'] },
    showPosters: { t: 'bool' },
    compactMode: { t: 'bool' },
    watchlistBestsThreshold: { t: 'float', min: 5, max: 9.5 },
    watchlistBestsIncludeNewSeasons: { t: 'bool' },
    dateCalendar: { t: 'enum', v: ['jalali', 'gregorian'] },
    digitStyle: { t: 'enum', v: ['fa', 'en'] },
    backupReminderDays: { t: 'enum', v: [0, 3, 7, 14, 30] },
    trashAutoPurgeDays: { t: 'enum', v: [0, 7, 14, 30, 60, 90] },
    logRetentionDays: { t: 'enum', v: [0, 30, 90, 180] },
    logReportDays: { t: 'enum', v: [7, 14, 30, 90] },
    statsPanelOrder: { t: 'idlist' },
    statsPanelsHidden: { t: 'idlist' }
};
// کلیدهای هر بخش برای «بازنشانی این بخش» (کلیدهای API هرگز داخل نیستن)
const SETTINGS_SECTIONS = {
    appearance: ['theme', 'showPosters', 'compactMode', 'dateCalendar', 'digitStyle'],
    behavior: ['defaultTab', 'batchSize'],
    stats: ['topListLimit', 'watchlistBestsThreshold', 'watchlistBestsIncludeNewSeasons', 'statsPanelOrder', 'statsPanelsHidden'],
    sources: ['dataSource', 'hybridMode'],
    updates: ['autoUpdate', 'updateLimit', 'logReportDays'],
    data: ['backupReminderDays', 'trashAutoPurgeDays', 'logRetentionDays']
};
function sanitizeSetting(key, raw) {
    const s = SETTINGS_SCHEMA[key];
    if (!s) return { ok: false };
    if (s.t === 'bool') return typeof raw === 'boolean' ? { ok: true, value: raw } : { ok: false };
    if (s.t === 'int' || s.t === 'float') {
        const n = s.t === 'int' ? parseInt(raw) : parseFloat(raw);
        return (isNaN(n) || n < s.min || n > s.max) ? { ok: false } : { ok: true, value: n };
    }
    if (s.t === 'enum') {
        const list = typeof s.v === 'function' ? s.v() : s.v;
        const hit = list.find(x => String(x) === String(raw));
        return hit === undefined ? { ok: false } : { ok: true, value: hit };
    }
    if (s.t === 'idlist') {
        return (Array.isArray(raw) && raw.length <= 50 && raw.every(x => typeof x === 'string' && x.length <= 40)) ? { ok: true, value: raw.slice() } : { ok: false };
    }
    return { ok: false };
}

// ===== 4. وضعیت فیلترها (Filter state) =====
let currentSortMethod = 'date_desc'; 
let currentGenreFilter = '';
let uiRatingFilter = 'all';
let currentCountryFilter = ''; // 🆕 v4.4.0: قبلاً از طریق متن جستجو (country:X) اعمال می‌شد؛ حالا فیلتر واقعی مثل ژانر
let currentYearFilter = ''; // 🆕 v4.6.1: فیلتر سالِ واقعی (از کلیک روی میله‌ی «روند سالانه» در آمار) — مثل کشور/ژانر بین دیده‌شده‌ها و فهرست‌تماشا مشترکه
// 🆕 v4.6.1: با parseInt دقیقاً مثل _computeStatsData (yearCounts) تا عدد کلیک‌شده در آمار با تعداد لیست یکی بمونه
// (سال سریال‌ها گاهی «2011–2019» ذخیره می‌شه؛ parseInt هر دو سمت رو یک‌جور می‌خونه)
function itemMatchesYearFilter(item, targetYear) {
    if (!targetYear) return true;
    return parseInt(item.year) === parseInt(targetYear);
}
let collectionsNavFilter = ''; // 🆕 v4.4.2: فیلتر نام لیست‌ها در سایدبار کالکشن‌ها

// 🆕 v4.4.0: helper مشترک برای تطبیق کشور — دقیقاً همون نرمال‌سازی‌ای که renderCountryFilterOptions
// برای ساخت گزینه‌های دراپ‌داون استفاده می‌کنه (مانیفیست اصل ۲۹ — به‌جای کپی این منطق توی هر
// تابع رندر، یک‌بار نوشته می‌شه و هم دیده‌شده‌ها هم فهرست‌تماشا ازش استفاده می‌کنن)
function itemMatchesCountryFilter(item, targetCountry) {
    if (!targetCountry) return true;
    if (!item.country || item.country === 'N/A') return false;
    const itemCountries = item.country.toLowerCase().split(',').map(c => c.trim());
    return itemCountries.some(c => {
        let norm = c;
        if (norm === 'united states' || norm === 'united states of america') norm = 'usa';
        if (norm === 'united kingdom') norm = 'uk';
        return norm === targetCountry.toLowerCase();
    });
}
let watchlistTypeFilter = 'all';
let isBulkMode = false;
let selectedItems = new Set();
let hasUnsavedChanges = false;

let filteredMovies = [];
let filteredSeries = [];
let filteredRewatch = [];
let filteredUnwatched = [];
// 🔧 Fix v1.9.3: filteredNewSeasons به اشتباه در دور قبل حذف شد.
// این آرایه در prepareAndRenderWatchlist مقداردهی و خوانده می‌شود (ui.js خطوط ۲۵۲، ۲۵۷، ۲۷۶).
// بدون این تعریف در non-strict mode یک implicit global خطرناک می‌سازد.
let filteredNewSeasons = [];
let filteredCollectionItems = [];
let indices = { movie: 0, series: 0, rewatch: 0, unwatched: 0, collection: 0 };

// ===== 5. پنجره‌بندی DOM (DOM windowing) =====
// ===============================
// 🆕 Fase 4: DOM Windowing برای لیست‌های بزرگ (تا ۱۰هزار آیتم)
// هیچ تغییری در mediaLibrary / filteredX / منطق فیلتر و مرتب‌سازی نمی‌دهد — فقط
// تعداد نودهای DOM هم‌زمان رندرشده را محدود می‌کند. جزئیات کامل بالای loadNextBatch.
// ===============================
const WINDOWING_ENABLED = true; // 🔴 برای بازگشت کامل و بی‌قید‌وشرط به رفتار قبل از فاز ۴ (بدون هیچ windowing)، فقط این را false کن.
const MAX_EXPANDED_BATCHES = 6; // حداکثر دسته‌ی کاملاً رندرشده هم‌زمان در هر لیست (پیش‌فرض ۶ × ۴۰ = ۲۴۰ کارت سقف DOM)
let _renderedBatches = { movie: [], series: [], rewatch: [], unwatched: [], collection: [] };
let _windowingObserver = null;

// ===== 6. ژانرها (Genres) =====

const genreMap = {
    "Action": "اکشن", "Adventure": "ماجراجویی", "Animation": "انیمیشن", "Biography": "بیوگرافی",
    "Comedy": "کمدی", "Crime": "جنایی", "Documentary": "مستند", "Drama": "درام",
    "Family": "خانوادگی", "Fantasy": "فانتزی", "Film-Noir": "فیلم نوآر", "History": "تاریخی",
    "Horror": "ترسناک", "Music": "موزیک", "Musical": "موزیکال", "Mystery": "رازآلود",
    "Romance": "عاشقانه", "Sci-Fi": "علمی-تخیلی", "Short": "کوتاه", "Sport": "ورزشی",
    "Thriller": "هیجان انگیز", "War": "جنگی", "Western": "وسترن", 
    "Reality-TV": "رئالیتی شو", "Talk-Show": "تاک شو", "News": "خبری", "Game-Show": "مسابقه",
    "Mockumentary": "مستندنمای طنز", "Time Travel": "سفر در زمان", "Sitcom": "کمدی موقعیت",
    "Neo-Noir": "نئو نوآر", "Supernatural": "ماوراء طبیعی", "Disaster": "فاجعه", "Political": "سیاسی",
    "True Story": "داستان واقعی", "Adult": "بزرگسال"
};

const allGenres = Object.keys(genreMap).sort((a, b) => {
    return genreMap[a].localeCompare(genreMap[b], 'fa');
});

// ===== 7. پیام‌ها و لاگ بروزرسانی (Messages & update log) =====
// === سیستم پیام‌رسانی یکپارچه (مطابق با مانیفیست ۱۵۱) ===
function showToast(message, options = {}) {
    const { type = 'info' } = options;

    // 🔴 هشدار و خطا: پنجره‌ی پیام بلاک‌کننده (باید دیده شود)
    if (type === 'error' || type === 'warning') {
        showOverlayMessage(message, type);
        return;
    }

    // 🟢 موفقیت / اطلاعات: toast سبک و گذرا — 🔧 v4.10.0: رنگ از کلاس (توکن‌ها)، آیکن در «تایل»، مدت نمایش متناسب با طول پیام
    const toast = document.createElement('div');
    toast.className = `toast-inline toast-inline--${type === 'success' ? 'success' : 'info'}`;
    toast.setAttribute('role', 'status');
    const icon = type === 'success' ? 'check-circle' : 'info-circle';
    toast.innerHTML = `<span class="toast-icon"><i class="fas fa-${icon}"></i></span><span class="toast-text">${_msgEscape(message)}</span>`;

    let container = document.getElementById('toastInlineContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toastInlineContainer';
        document.body.appendChild(container);
    }
    container.appendChild(toast);

    const duration = options.duration || Math.min(7000, 3000 + Math.max(0, String(message).length - 40) * 40);
    setTimeout(() => {
        toast.style.opacity = '0';
        setTimeout(() => toast.remove(), 500);
    }, duration);
}

// تابع ثبت رویداد آپدیت
async function logUpdate(mediaId, title, type, method, status, fieldsUpdated = []) {
    const logEntry = {
        mediaId, title, type, updateMethod: method,
        status, fieldsUpdated: fieldsUpdated.filter(Boolean).join('، '),
        timestamp: new Date().toISOString()
    };
        let id;
        try {
            id = await db.updateLogs.add(logEntry);
        } catch(e) {
            _reportWriteFailure(e, 'logUpdate', '');
            console.warn('Log cache write failed:', e);
            return false;
        }
        logEntry.id = id;
        updateLogsCache.unshift(logEntry);
        return true;
}

// بارگذاری اولیه لاگ‌ها از دیتابیس به RAM — «همیشه نگه‌دار» یعنی بدون سقف تعداد
async function loadUpdateLogs() {
    if (!(await _whenSingleTabReady())) return;
    updateLogsCache = await db.updateLogs.orderBy('timestamp').reverse().toArray();
}

// ===== 8. پنجره‌های پیام (Message boxes) =====
// ============================================================
// 🆕 v4.10.0: ساختِ مشترکِ همه‌ی پنجره‌های پیام (پیام/خطا، هشدار، تأیید، ورودی)
// کارتِ هم‌سبک بقیه‌ی سایت: «آیکن-تایل» + عنوان + متن + دکمه‌های گرد؛ رنگ‌ها فقط از توکن‌ها (کلاس‌های message-box--*).
// پشتیبانی کیبورد: Esc = لغو/بستن، Enter = ثبت (فقط در ورودی و پیام ساده)؛ در تأیید، فوکوس پیش‌فرض روی «لغو» است (امنِ‌تر).
// ============================================================
const _MSG_TONES = {
    danger:  { icon: 'exclamation-triangle', cls: 'danger' },
    error:   { icon: 'times-circle', cls: 'danger' },
    warning: { icon: 'exclamation-triangle', cls: 'warning' },
    success: { icon: 'check-circle', cls: 'success' },
    info:    { icon: 'info-circle', cls: 'info' },
    prompt:  { icon: 'keyboard', cls: 'info' }
};
function _msgEscape(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;').replace(/\n/g, '<br>');
}
function _msgBox({ tone, title, message, bodyExtra = '', buttons, stack = false, wide = false, repair = false }) {
    const t = _MSG_TONES[tone] || _MSG_TONES.info;
    const overlay = document.createElement('div');
    overlay.className = 'message-overlay';
    overlay.innerHTML = `
        <div class="message-box message-box--${t.cls}${wide ? ' message-box--wide' : ''}${repair ? ' message-box--repair' : ''}" role="dialog" aria-modal="true" aria-label="${_msgEscape(title)}">
            <div class="message-head">
                <span class="message-icon"><i class="fas fa-${t.icon}"></i></span>
                <div class="message-title">${_msgEscape(title)}</div>
            </div>
            <div class="message-body">${_msgEscape(message)}${bodyExtra}</div>
            <div class="message-actions${stack ? ' message-actions--stack' : ''}">
                ${buttons.map(b => `<button type="button" class="ui-btn ui-btn--${b.kind}" data-msg-btn="${b.id}">${_msgEscape(b.label)}</button>`).join('')}
            </div>
        </div>`;
    document.body.appendChild(overlay);
    return overlay;
}
function _msgWire(overlay, handlers, opts = {}) {
    overlay.querySelectorAll('[data-msg-btn]').forEach(btn => {
        btn.addEventListener('click', () => { const h = handlers[btn.dataset.msgBtn]; if (h) h(); });
    });
    overlay.tabIndex = -1;
    overlay.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && opts.esc && handlers[opts.esc]) { e.preventDefault(); handlers[opts.esc](); }
        else if (e.key === 'Enter' && opts.enter && handlers[opts.enter] && e.target.tagName !== 'BUTTON') { e.preventDefault(); handlers[opts.enter](); }
    });
    const focusBtn = opts.focus && overlay.querySelector(`[data-msg-btn="${opts.focus}"]`);
    if (opts.focusEl) opts.focusEl.focus();
    else if (focusBtn) focusBtn.focus();
    else overlay.focus();
}

// پیام بلاک‌کننده‌ی ساده (خطا / هشدار / اطلاعات / موفقیت)
function showOverlayMessage(message, type) {
    const tone = (type === 'error' || type === 'info' || type === 'success') ? type : 'warning';
    const title = tone === 'error' ? 'خطا' : (tone === 'info' ? 'وضعیت سیستم' : (tone === 'success' ? 'انجام شد' : 'هشدار'));
    const overlay = _msgBox({ tone, title, message, buttons: [{ id: 'ok', kind: 'primary', label: 'متوجه شدم' }] });
    _msgWire(overlay, { ok: () => overlay.remove() }, { esc: 'ok', enter: 'ok', focus: 'ok' });
}

// جایگزین alert(): Promise که با بستن پیام resolve می‌شود
function showCustomAlert(message, title = 'پیام سیستم') {
    return new Promise((resolve) => {
        const overlay = _msgBox({ tone: 'info', title, message, buttons: [{ id: 'ok', kind: 'primary', label: 'متوجه شدم' }] });
        const done = () => { overlay.remove(); resolve(); };
        _msgWire(overlay, { ok: done }, { esc: 'ok', enter: 'ok', focus: 'ok' });
    });
}

// جایگزین confirm(): Promise<boolean>. options.tone: 'danger' (پیش‌فرض) | 'warning' | 'info' — برای عملیات غیرمخرب tone:'info' بده
function showCustomConfirm(message, title = 'تایید عملیات', options = {}) {
    const { tone = 'danger', confirmLabel = 'بله، مطمئنم', cancelLabel = 'لغو' } = options;
    return new Promise((resolve) => {
        const overlay = _msgBox({ tone, title, message, buttons: [
            { id: 'yes', kind: 'primary', label: confirmLabel },
            { id: 'no', kind: 'ghost', label: cancelLabel }
        ] });
        const done = (v) => { overlay.remove(); resolve(v); };
        _msgWire(overlay, { yes: () => done(true), no: () => done(false) }, { esc: 'no', focus: 'no' });
    });
}

// جایگزین prompt(): Promise<string|null>
function showCustomPrompt(message, title = 'ورود اطلاعات') {
    return new Promise((resolve) => {
        const overlay = _msgBox({
            tone: 'prompt', title, message, bodyExtra: '<input type="text" class="prompt-input" autocomplete="off">',
            buttons: [{ id: 'ok', kind: 'primary', label: 'ثبت' }, { id: 'cancel', kind: 'ghost', label: 'انصراف' }]
        });
        const input = overlay.querySelector('.prompt-input');
        const done = (v) => { overlay.remove(); resolve(v); };
        _msgWire(overlay, { ok: () => done(input.value), cancel: () => done(null) }, { esc: 'cancel', enter: 'ok', focusEl: input });
    });
}

// ===== 9. پنل خطا و سلامت سیستم (Error boundary & health) =====
// ===============================
// Error Boundary Init Hook
// ===============================
// window.onerror و unhandledrejection در index.html (Error Boundary engine) تعریف شده‌اند
// و قبل از لود این فایل فعال هستند. اینجا فقط badge را sync می‌کنیم.
// این تابع بعد از DOMContentLoaded صدا زده می‌شود.
function _initErrorBoundary() {
    if (!_isSingleTabActive()) return;
    if (window.EB && typeof window.EB.init === 'function') {
        window.EB.init();
    }
}

// ===============================
// System Health Check (Readable & Manual Close)
// ===============================
// 🆕 v4.16.0: گزارش وضعیتِ ساخت‌یافته (ردیف‌های ok/warn/error/info در پنجره‌ی پیام) — مشترک بین «سلامت سیستم» و «تست اتصال API»
// rows: [{ st: 'ok'|'warn'|'error'|'info', name, detail }]؛ againFn (اختیاری) = دکمه‌ی «بررسی دوباره»
function _showStatusReport({ title, rows, againFn = null, againLabel = 'بررسی دوباره' }) {
    const errors = rows.filter(r => r.st === 'error').length, warns = rows.filter(r => r.st === 'warn').length;
    const tone = errors ? 'error' : (warns ? 'warning' : 'success');
    const summary = errors ? `${fmtNum(errors)} مورد مشکل دارد${warns ? ` و ${fmtNum(warns)} مورد نیاز به توجه دارد` : ''}.` : (warns ? `${fmtNum(warns)} مورد نیاز به توجه دارد.` : 'همه‌چیز سالم است.');
    const icon = { ok: 'check', warn: 'exclamation', error: 'times', info: 'info' };
    const list = `<div class="hc-list">${rows.map(r => `<div class="hc-row hc-row--${r.st}"><span class="hc-ico"><i class="fas fa-${icon[r.st]}"></i></span><div class="hc-text"><div class="hc-name">${escapeHtml(r.name)}</div><div class="hc-detail">${escapeHtml(r.detail)}</div></div></div>`).join('')}</div>`;
    const buttons = [{ id: 'ok', kind: 'primary', label: 'متوجه شدم' }];
    if (againFn) buttons.push({ id: 'again', kind: 'ghost', label: againLabel });
    const overlay = _msgBox({ tone, title, message: summary, bodyExtra: list, wide: true, buttons });
    _msgWire(overlay, { ok: () => overlay.remove(), again: () => { overlay.remove(); if (againFn) againFn(); } }, { esc: 'ok', enter: 'ok', focus: 'ok' });
}

// 🔧 v4.16.0: «سلامت سیستم» گزارشِ ساخت‌یافته است (نه متن خام با ایموجی). سرویس‌های واقعیِ برنامه (OMDb و TMDB) امتحان می‌شوند؛
// قبلاً فقط google.com چک می‌شد که با VPN خاموش بی‌ربط و گمراه‌کننده بود.
function _probeHost(url, timeoutMs = 6000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    return fetch(url, { mode: 'no-cors', cache: 'no-store', signal: ctrl.signal })
        .then(() => true, () => false)
        .finally(() => clearTimeout(timer));
}
window.runSystemHealthCheck = async () => {
    lockUI('در حال بررسی سلامت سیستم…');
    const rows = [];                                   // { st: ok|warn|error|info, name, detail }
    const add = (st, name, detail) => rows.push({ st, name, detail });

    add('ok', 'برنامه', 'هسته‌ی اصلی اجرا شده و فعال است.');
    const dbOk = !!(window.Dexie && typeof db !== 'undefined' && db);
    add(dbOk ? 'ok' : 'error', 'دیتابیس داخلی', dbOk ? 'Dexie به‌درستی بارگذاری شده است.' : 'دیتابیس داخلی در دسترس نیست.');

    const critical = [
        ['saveData', typeof saveData], ['refreshItemData', typeof refreshItemData], ['fetchOmdbData', typeof fetchOmdbData],
        ['fetchTmdbData', typeof fetchTmdbData], ['loadCollectionsList', typeof loadCollectionsList], ['openItemPreview', typeof openItemPreview]
    ];
    const missing = critical.filter(([, t]) => t !== 'function').map(([n]) => n);
    add(missing.length ? 'error' : 'ok', 'توابع حیاتی', missing.length ? `پیدا نشد: ${missing.join('، ')}` : `هر ${fmtNum(critical.length)} تابع حیاتی فعال‌اند.`);

    // هر سرویس یک ردیف: کلید + اتصال (بدترین وضعیتِ این دو)
    const needsTmdb = appSettings.dataSource === 'tmdb' || appSettings.hybridMode;
    const [omdbUp, tmdbUp] = await Promise.all([_probeHost('https://www.omdbapi.com/'), _probeHost('https://api.themoviedb.org/3/')]);
    const service = (name, hasKey, up, needed) => {
        const problems = [];
        if (!hasKey) problems.push('کلید وارد نشده (تنظیمات › منابع داده و کلیدها)');
        if (!up) problems.push(`در دسترس نیست — اینترنت یا VPN را بررسی کن${needed ? ' (بروزرسانی خودکار و حالت هیبرید به این سرویس نیاز دارند)' : ''}`);
        add(problems.length ? (needed ? 'error' : 'warn') : 'ok', name, problems.length ? `${problems.join(' · ')}.` : 'کلید وارد شده و سرویس در دسترس است.');
    };
    service('OMDb', !!appSettings.apiKey, omdbUp, appSettings.dataSource !== 'tmdb' && !appSettings.hybridMode);
    service('TMDB', !!appSettings.tmdbApiKey, tmdbUp, needsTmdb);
    add('info', 'منبع داده', `${appSettings.dataSource === 'tmdb' ? 'TMDB' : 'OMDb'} — حالت هیبرید ${appSettings.hybridMode ? 'روشن' : 'خاموش'}.`);

    unlockUI();
    _showStatusReport({ title: 'سلامت سیستم', rows, againFn: () => window.runSystemHealthCheck() });
};

// ===== 10. قفل UI و منوی ایمپورت (UI lock & import choice) =====

// ===============================
// UI Lock System (Safe & Simple)
// ===============================
function lockUI(message = 'لطفاً صبر کنید...') {
    let overlay = document.getElementById('uiLockOverlay');
    if (overlay) return;
    
    document.body.classList.add('ui-locked'); // قفل کردن صفحه

    overlay = document.createElement('div');
    overlay.id = 'uiLockOverlay';
    overlay.className = 'ui-lock-overlay'; // 🔧 v3.2.0: قبلاً ۸ خط style.* دستی؛ حالا کلاس واحد در style.css

    overlay.innerHTML = `
        <div class="ui-lock-card"><i class="fas fa-circle-notch fa-spin"></i>
            <span>${escapeHtml(message)}</span>
        </div>
    `;
    document.body.appendChild(overlay);
    openOverlay('uiLockOverlay'); // 🔧 v4.18.0: از موتور overlay (OVERLAY_CONFIG در ui.js)
}

function unlockUI() {
    const overlay = document.getElementById('uiLockOverlay');
    if (overlay) {
        closeOverlay('uiLockOverlay'); // 🔧 v4.18.0: از موتور overlay
        overlay.remove();
    }
    document.body.classList.remove('ui-locked'); // باز کردن صفحه
}

// نمایش منوی انتخاب نوع بازگردانی بک‌آپ (Manifesto 1.5.1)
function _formatRepairValue(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'object') {
        try { return JSON.stringify(value); } catch (e) { return String(value); }
    }
    return String(value);
}

function _buildImportRepairListHtml(repairs) {
    const list = Array.isArray(repairs) ? repairs : [];
    if (!list.length) return '';
    const rows = list.map(item => {
        const title = _msgEscape(String(item && item.title !== undefined && item.title !== null ? item.title : '—'));
        const field = _msgEscape(String(item && item.field !== undefined && item.field !== null ? item.field : '—'));
        const oldValue = _msgEscape(_formatRepairValue(item ? item.oldValue : null));
        const newValue = _msgEscape(_formatRepairValue(item ? item.newValue : null));
        return `<div class="repair-row"><div class="repair-title" dir="auto">${title}</div><div class="repair-detail"><span class="repair-field">${field}</span><span class="repair-old" dir="auto">${oldValue}</span><span class="repair-arrow">←</span><span class="repair-new" dir="auto">${newValue}</span></div></div>`;
    }).join('');
    return `<button type="button" class="ui-btn ui-btn--ghost ui-btn--sm repair-toggle" id="importRepairToggle" aria-expanded="false" aria-controls="importRepairList"><i class="fas fa-list"></i> مشاهدهٔ فهرست ترمیم‌ها (${fmtNum(list.length)} مورد)</button><div class="repair-list" id="importRepairList" hidden>${rows}</div>`;
}

function showImportChoiceOverlay(onReplace, onMerge, correctedCount = 0, repairs = []) {
    // 🔧 v4.10.0: با ساختار مشترک پنجره‌های پیام (_msgBox) ساخته می‌شود؛ قبلاً HTML و inline-styleِ جداگانه داشت
    const corrected = Number(correctedCount) || 0;
    const correctionNote = corrected > 0
        ? `<div class="message-note"><b>${fmtNum(corrected)} رکورد</b> دارای مقدار نامعتبر بود که هنگام خواندن فایل به‌طور خودکار اصلاح شد.</div>`
        : '';
    const repairListHtml = _buildImportRepairListHtml(repairs);
    const overlay = _msgBox({
        tone: 'info',
        title: 'انتخاب روش بازگردانی',
        message: 'فایل بک‌آپ با موفقیت خوانده شد. چطور می‌خواهید اطلاعات را اضافه کنید؟',
        bodyExtra: correctionNote + repairListHtml
                 + '<div class="message-note"><b>۱. جایگزینی کامل:</b> آرشیو فعلی شما کاملاً پاک شده و این فایل جایگزین می‌شود.</div>'
                 + '<div class="message-note"><b>۲. ادغام (Merge):</b> اطلاعات جدید به آرشیو فعلی شما اضافه می‌شود (بدون حذف موارد قبلی).</div>',
        buttons: [
            { id: 'replace', kind: 'danger', label: 'جایگزینی کامل (خطرناک)' },
            { id: 'merge', kind: 'success', label: 'ادغام با لیست فعلی (ایمن)' },
            { id: 'cancel', kind: 'ghost', label: 'انصراف' }
        ],
        stack: true,
        repair: !!repairListHtml
    });
    if (repairListHtml) {
        const toggle = overlay.querySelector('#importRepairToggle');
        const list = overlay.querySelector('#importRepairList');
        const box = overlay.querySelector('.message-box');
        if (toggle && list) {
            toggle.addEventListener('click', () => {
                const isHidden = list.hasAttribute('hidden');
                if (isHidden) list.removeAttribute('hidden');
                else list.setAttribute('hidden', '');
                toggle.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
                if (box) box.classList.toggle('repair-open', isHidden);
            });
        }
    }
    _msgWire(overlay, {
        replace: () => { overlay.remove(); onReplace(); },
        merge: () => { overlay.remove(); onMerge(); },
        cancel: () => overlay.remove()
    }, { esc: 'cancel', focus: 'cancel' });
}

// ===== 11. ابزارهای کمکی: کشورها، امنیت و debounce (Utilities) =====
// === تابع کمکی جدید: استانداردسازی نام کشورها ===
function normalizeCountries(countryStr) {
    if (!countryStr || countryStr === 'N/A') return 'N/A';
    // تبدیل به آرایه، حذف فاصله‌ها و یکسان‌سازی نام‌های رایج
    const list = countryStr.split(',').map(c => c.trim());
    const normalizedList = list.map(c => {
        if (c === 'United States' || c === 'United States of America' || c === 'USA') return 'USA';
        if (c === 'United Kingdom' || c === 'UK') return 'UK';
        return c;
    });
    // حذف تکراری‌ها و چسباندن دوباره
    return [...new Set(normalizedList)].join(', ');
}

// === توابع امنیتی ===
function escapeHtml(text) {
    // 🔧 Fix#8: اگر مقدار null یا undefined باشد، رشته خالی برگردانده می‌شود
    // قبلاً با if(!text) مقدار خام null/undefined برمی‌گشت که به عنوان "null" در HTML ظاهر می‌شد
    if (text === null || text === undefined) return '';
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

// 🆕 v4.12.0: حالت خالیِ یکپارچه (آیکن‌تایل + عنوان + راهنما) — به‌جای متن‌های پراکنده/inline-styled
// opts: { ok: آیکن سبز (حالت «همه‌چیز خوب»), small: فشرده, actionHtml: دکمه‌ی اختیاری }
function emptyStateHtml(icon, title, hint = '', opts = {}) {
    return `<div class="es${opts.ok ? ' es--ok' : ''}${opts.small ? ' es--sm' : ''}"><span class="es-icon"><i class="fas fa-${icon}"></i></span><div class="es-title">${escapeHtml(title)}</div>${hint ? `<div class="es-hint">${escapeHtml(hint)}</div>` : ''}${opts.actionHtml ? `<div class="es-actions">${opts.actionHtml}</div>` : ''}</div>`;
}

function sanitizeUrl(url) {
    if (url === null || url === undefined) return '';
    // حذف کاراکترهای کنترلی پیش از تشخیص پروتکل تا تلاش‌هایی مثل «java\tscript:» رد شوند.
    const cleanUrl = String(url).replace(/[\u0000-\u001F\u007F]/g, '').trim();
    if (!cleanUrl || cleanUrl === 'N/A') return '';
    // مسیرهای محلی پوستر (نسبی، بدون پروتکل) باید همچنان کار کنند.
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleanUrl) && !cleanUrl.startsWith('//')) {
        return cleanUrl;
    }
    try {
        const parsed = new URL(cleanUrl);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'file:') {
            return parsed.href;
        }
        return '';
    } catch (e) {
        return '';
    }
}

// 🔧 v4.17.4 (نکتهٔ ۱۰ ممیزی): شرط چهارگانهٔ Zero Display Rule برای امتیاز IMDb — یک منبع حقیقت
// برای کارت (buildImdbBadgeHtml) و رادارها؛ ۰ معتبر است و ''/N/A/null = «ندارد».
function hasImdbRating(item) {
    const r = item && item.imdbRating;
    return r !== null && r !== undefined && r !== '' && r !== 'N/A';
}
function imdbRatingText(item) {
    return hasImdbRating(item) ? String(item.imdbRating) : '---';
}

// === تابع کمکی سراسری: Debounce (مطابق مانیفیست اصل ۴) ===
// جلوگیری از اجرای مکرر یک تابع در بازه زمانی مشخص
function debounce(fn, delay = 300) {
    let timer;
    return function(...args) {
        clearTimeout(timer);
        timer = setTimeout(() => fn.apply(this, args), delay);
    };
}

// === کمکی‌های نوشتن ایمن: کپی قبل از نوشتن، جایگزینی RAM فقط بعد از موفقیت DB ===
function _cloneMediaRecord(item) {
    const copy = { ...(item || {}) };
    copy.genres = Array.isArray(copy.genres) ? copy.genres.slice() : [];
    copy.collectionIds = Array.isArray(copy.collectionIds) ? copy.collectionIds.slice() : [];
    return copy;
}

function _cloneCollectionRecord(col) {
    return { ...(col || {}) };
}

function _cloneActorRecord(actor) {
    const copy = { ...(actor || {}) };
    copy.filmography = Array.isArray(copy.filmography)
        ? copy.filmography.map(film => (film && typeof film === 'object' && !Array.isArray(film)) ? { ...film } : film)
        : [];
    return copy;
}

function _replaceMediaInRam(updated) {
    const index = mediaLibrary.findIndex(m => m.id === updated.id);
    if (index === -1) return false;
    mediaLibrary[index] = updated;
    return true;
}

function _replaceActorInRam(updated) {
    const index = actorsLibrary.findIndex(a => a.id === updated.id);
    if (index === -1) return false;
    actorsLibrary[index] = updated;
    return true;
}

function _replaceCollectionInRam(updated) {
    const index = collectionsLibrary.findIndex(c => c.id === updated.id);
    if (index === -1) return false;
    collectionsLibrary[index] = updated;
    return true;
}

function _reportWriteFailure(error, context, message = '') {
    console.error(`[${context}]`, error);
    if (window.EB) window.EB.capture(error, context);
    if (message) showToast(message, { type: 'error' });
}

async function _persistMediaPut(updated, context, errorMessage = '') {
    try {
        await db.media.put(updated);
        _replaceMediaInRam(updated);
        return true;
    } catch (e) {
        _reportWriteFailure(e, context, errorMessage);
        return false;
    }
}

async function _persistActorPut(updated, context, errorMessage = '') {
    try {
        await db.actors.put(updated);
        _replaceActorInRam(updated);
        return true;
    } catch (e) {
        _reportWriteFailure(e, context, errorMessage);
        return false;
    }
}

// ===== 12. شروع برنامه و رویدادهای سراسری (Init & global events) =====
// === شروع برنامه ===
document.addEventListener('DOMContentLoaded', async () => {
    // قفل تک‌تب باید پیش از هر خواندن/نوشتن DB یا localStorage گرفته شود.
    if (!(await _whenSingleTabReady())) return;
    loadSettings(); // ابتدا از localStorage (سریع — برای جلوگیری از flash)
    syncAppVersionToHeader();

    await loadData();
    await loadCollectionsData();
    await loadActorsData();
    await loadUpdateLogs();
    await cleanupTrash();
    await pruneUpdateLogs(); // 🆕 v4.8.0: نگهداری گزارش‌ها طبق تنظیمات

    // 🔧 Fix#2: بارگذاری تنظیمات از Dexie — بعد از loadData که db آماده است
    // اگر localStorage خالی باشد (مثلاً بعد از ریست مرورگر) از Dexie بازیابی می‌شود
    const localHasSettings = !!localStorage.getItem('mediaArchiveSettings');
    if (!localHasSettings) {
        const restoredFromDB = await loadSettingsFromDB();
        if (restoredFromDB) {
            loadSettings(); // UI را با تنظیمات بازیابی‌شده آپدیت کن
            showToast('✅ تنظیمات از پایگاه داده بازیابی شد.\nلطفاً کلیدهای API را مجدداً وارد کنید.', { type: 'info' });
        }
    }

    checkBackupReminder();
	
	renderCountryFilterOptions();
    // 🔧 Fix#1: await اضافه شد — بدون آن، runSilentHealer همزمان با setupTabs اجرا می‌شد
    // و toast پیام در زمانی که UI آماده نبود نشان داده می‌شد (Race Condition).
    await runSilentHealer();
    
    setupTabs();
    setupGlobalEventListeners(); 
    
    setupFormListeners();
    renderGenreCheckboxes(document.getElementById('genreCheckboxes'));
    renderGenreFilterOptions();
    
    // 🛡️ sync badge Error Boundary پس از آماده شدن DOM
    _initErrorBoundary();
    
    const defTab = appSettings.defaultTab || 'watched';
    const btn = document.getElementById(`tabBtn-${defTab}`);
    if(btn) btn.click();
    else document.getElementById('tabBtn-watched').click();

    // 🔧 Fix v1.9.3: renderUpdateLogCard پس از setupTabs فراخوانی می‌شود
    // تا container تب settings در DOM وجود داشته باشد و null برنگردد (باگ‌شناسی #۷)
    window.renderUpdateLogCard();
    
    setupScrollToTopButton();
    setupActorStripScroll(); // 🆕 v4.6.1: اسکرول افقیِ نوار فیلموگرافی با ماوس
    setupSettingsPanel(); // 🆕 v4.7.0: ناوبری/جستجو/نمایش کلید در پنل تنظیمات
    setupInfiniteScroll(); 
    loadCollectionsList(); 
    renderThemeSelector();
    
    if (appSettings.autoUpdate) {
    runBackgroundUpdate();
    runActorBackgroundUpdate(); // 🆕 فعال‌سازی آپدیت روزانه بازیگران
	}
	
    document.getElementById('fetchBtn').addEventListener('click', fetchMetadata);
    
    document.addEventListener('click', (e) => {
        if (!e.target.closest('.inputs-container')) {
            const titleSugg = document.getElementById('titleSuggestions');
            if (titleSugg) titleSugg.style.display = 'none';
        }
        if (!e.target.closest('#noteInputContainer')) {
            const noteSugg = document.getElementById('noteSuggestions');
            if (noteSugg) noteSugg.style.display = 'none';
        }
        // بستن dropdown های یادداشت مودال
        if (!e.target.closest('#editNoteContainer')) {
            const es = document.getElementById('editNoteSugg');
            if (es) es.style.display = 'none';
        }
        if (!e.target.closest('#mwNoteContainer')) {
            const ms = document.getElementById('mwNoteSugg');
            if (ms) ms.style.display = 'none';
        }
        if (!e.target.closest('.global-search-wrapper')) {
            const qrDropdown = document.getElementById('quickSearchResults');
            if (qrDropdown) qrDropdown.style.display = 'none';
        }
        if (!e.target.closest('.actors-add-form') && !e.target.closest('#actorSearchResults')) {
            const actorDropdown = document.getElementById('actorSearchResults');
            if (actorDropdown) actorDropdown.style.display = 'none';
        }
    });
    
    window.addEventListener('beforeunload', (e) => {
        if (hasUnsavedChanges) {
            e.preventDefault();
            e.returnValue = '';
        }
    });
});

// === سیستم مرکزی مدیریت رویدادها (Event Delegation) ===
function setupGlobalEventListeners() {
    document.body.addEventListener('click', (e) => {
        const target = e.target.closest('[data-action]');
        if (!target) return;

        const action = target.dataset.action;
        const id = parseInt(target.dataset.id); 
        const value = target.dataset.value;

        switch (action) {
            // 🔧 Fix (چک‌لیست رگرسیون — ممنوعیت inline onclick روی عناصر دینامیک):
            // مربوط به لینک IMDb داخل کارت فیلم بازیگر (ui.js → renderActorCard).
            // چون این <a> خودش data-action دارد، closest('[data-action]') دقیقاً همینجا
            // متوقف می‌شود و هرگز به data-action="preview-item" والدش نمی‌رسد — یعنی خودِ
            // وجود این case از باز شدن ناخواسته‌ی آیتم هنگام کلیک روی آیکون IMDb جلوگیری
            // می‌کند. stopPropagation هم برای اطمینان بیشتر (مثلاً اگر لیسنر دیگری هم
            // به‌صورت مستقل روی عناصر بالادستی ثبت شده باشد) نگه داشته شده است.
            case 'noop': e.stopPropagation(); break;
			            // هندل کردن کلیک روی پیشنهاد یادداشت
            case 'suggestion-note-fill': 
                document.getElementById('notes').value = target.dataset.value;
                document.getElementById('noteSuggestions').style.display = 'none';
                document.getElementById('notes').focus();
                break;
            // پر کردن یادداشت در مودال‌ها (ویرایش و تماشا کردم)
            case 'modal-note-fill': {
                const targetTextarea = document.getElementById(target.dataset.target);
                const dropBox = document.getElementById(target.dataset.dropdown);
                if (targetTextarea) targetTextarea.value = target.dataset.value;
                if (dropBox) dropBox.style.display = 'none';
                if (targetTextarea) targetTextarea.focus();
                break;
            }
            case 'delete': deleteItem(id); break;
            case 'edit': openEditModal(id); break;
            case 'refresh-data': refreshItemData(id); break;
            case 'add-to-collection': openCollectionModal(id); break;
            case 'remove-from-collection': removeFromCurrentCollection(id); break;
            case 'mark-watched': markAsWatched(id); break;
            case 'toggle-rewatch': toggleReWatch(id); break;
            // 🆕 v4.4.0: صف تماشا
            case 'toggle-watch-queue': toggleWatchQueue(id); break;
            case 'queue-move-up': moveQueueItem(id, 'up'); break;
            case 'queue-move-down': moveQueueItem(id, 'down'); break;
            case 'queue-pin-top': pinQueueToTop(id); break;
            // 🔧 Fix#13/14/15: case‌های جدید جایگزین inline onclick
            case 'refresh-actor': refreshActorData(id); break;
            case 'delete-actor': deleteActor(id); break;
            case 'restore-trash': restoreFromTrash(id); break;
            case 'delete-forever': deleteForever(id); break;
            case 'preview-item': openItemPreview(id); break; // 🔧 v4.0.0: بود jumpToItem مستقیم؛ حالا اول پیش‌نمایش باز می‌شه
            case 'exit-focus-view': exitFocusView(); break; // 🆕 v4.1.0
            case 'exit-watchlist-focus-view': exitWatchlistFocusView(); break; // 🆕 v4.2.0
            
            case 'view-image': 
                let finalUrl = target.dataset.url; // پیش‌فرض: لینک اینترنتی
                
                // هوشمندی: اگر عکس کوچک با موفقیت لود شده (لوکال)، آدرس همان را بردار
                if (target.tagName === 'IMG' && target.src) {
                    // حالت اول: کلیک روی خود عکس (مثل رادار)
                    finalUrl = target.src;
                } else {
                    // حالت دوم: کلیک روی قاب عکس (مثل لیست اصلی)
                    const innerImg = target.querySelector('img');
                    if (innerImg && innerImg.src) {
                        finalUrl = innerImg.src;
                    }
                }
                
                openImageModal(finalUrl, target.dataset.title); 
                break;

            case 'filter-genre': filterByGenreClick(value); break;
            case 'filter-person': filterByPerson(value); break;
            case 'stats-filter': statsDrillDown(target.dataset.filter, value); break;
            case 'open-setting': openSettingFocus(target.dataset.setting); break; // 🆕 v4.8.0: میان‌بُر از آمار به یک تنظیم // 🆕 v4.6.1: کلیک روی آمار ← فیلتر دیده‌شده‌ها
            case 'fix-health-issue': fixHealthIssue(id, target); break;
            case 'season-continue': moveToWatchlistForNewSeason(id, target); break;
            case 'season-ignore': ignoreSeriesUpdate(id, target); break;
            case 'collection-nav': selectCollection(id, target.dataset.name, target); break;
            case 'collection-add-item': addItemToCollection(id); break;
            case 'suggestion-fill': fillFormFromSuggestion(id); break;
            case 'clear-filters': clearAllFilters(); break;
        }
    });

    document.body.addEventListener('change', (e) => {
        const target = e.target;
        if (target.dataset.action === 'bulk-select') {
            handleBulkSelect(parseInt(target.dataset.id), target);
        }
    });
}

// ===== 13. تنظیمات: بارگذاری و ذخیره (Settings: load & save) =====


function _applyAppearanceClasses() {
    // 🆕 v4.16.2: یک منبع حقیقت برای کلاس‌های ظاهری body (هم بارگذاری، هم ذخیره)
    document.body.classList.toggle('no-posters', appSettings.showPosters === false);
    document.body.classList.toggle('compact-mode', appSettings.compactMode === true);
}

function loadSettings() {
    if (!_isSingleTabActive()) return;
    const saved = localStorage.getItem('mediaArchiveSettings');
    if (saved) {
        // 🔧 Fix v1.9.3: JSON.parse بدون try-catch — اگر localStorage خراب باشد
        // کل DOMContentLoaded crash می‌کند و برنامه اصلاً start نمی‌شود.
        try {
            appSettings = { ...DEFAULT_SETTINGS, ...JSON.parse(saved) };
        } catch (e) { if (window.EB) window.EB.capture(e, 'loadSettings');
            console.warn('[loadSettings] Corrupt settings in localStorage — falling back to defaults.', e);
            appSettings = { ...DEFAULT_SETTINGS };
            localStorage.removeItem('mediaArchiveSettings');
        }
    }
    applyTheme(appSettings.theme);
    _applyAppearanceClasses(); // 🆕 v4.16.2: کلاس‌های ظاهری باید موقع بارگذاری هم اعمال شوند (نه فقط هنگام تغییر سوییچ)
    
    // تنظیم مقادیر در UI
    document.getElementById('settingWatchlistThreshold').value = appSettings.watchlistBestsThreshold || 8.0;
    document.getElementById('settingIncludeNewSeasons').checked = appSettings.watchlistBestsIncludeNewSeasons === true;
    
    // بقیه تنظیمات قبلی...
    document.getElementById('settingApiKey').value = appSettings.apiKey || '';
    document.getElementById('settingTmdbApiKey').value = appSettings.tmdbApiKey || '';
    document.getElementById('settingDataSource').value = appSettings.dataSource || 'omdb';
    document.getElementById('settingHybridMode').checked = appSettings.hybridMode === true;
    document.getElementById('settingBatchSize').value = appSettings.batchSize;
    document.getElementById('settingAutoUpdate').checked = appSettings.autoUpdate;
    document.getElementById('settingUpdateLimit').value = appSettings.updateLimit;
    document.getElementById('settingTopListLimit').value = appSettings.topListLimit || 5;
    document.getElementById('settingDefaultTab').value = appSettings.defaultTab || 'watched';
    document.getElementById('settingShowPosters').checked = appSettings.showPosters !== false; 
    document.getElementById('settingCompactMode').checked = appSettings.compactMode === true;

    // 🆕 v4.8.0: تنظیماتِ جدید (null-safe؛ عدد صفر مقدار معتبره، پس ?? نه ||)
    const _setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = String(v); };
    _setVal('settingDateCalendar', appSettings.dateCalendar ?? 'jalali');
    _setVal('settingDigitStyle', appSettings.digitStyle ?? 'fa');
    _setVal('settingBackupDays', appSettings.backupReminderDays ?? 7);
    _setVal('settingTrashDays', appSettings.trashAutoPurgeDays ?? 30);
    _setVal('settingLogRetention', appSettings.logRetentionDays ?? 0);
    _setVal('settingLogReportDays', appSettings.logReportDays ?? 7);
}

window.saveDisplaySettings = async () => {
    const size = parseInt(document.getElementById('settingBatchSize').value);
    const limit = parseInt(document.getElementById('settingTopListLimit').value);
    const threshold = parseFloat(document.getElementById('settingWatchlistThreshold').value);
    const includeNS = document.getElementById('settingIncludeNewSeasons').checked;

    if (isNaN(size) || isNaN(limit) || isNaN(threshold)) {
        showToast(
            'برخی مقادیر عددی به‌درستی وارد نشده‌اند.\nلطفاً همه فیلدها را بررسی کنید.',
            { type: 'warning' }
        );
        return false;
    }

    if (size < 10 || size > 100 || limit < 3 || limit > 20) {
        showToast(
            'مقادیر خارج از بازه مجاز هستند.\n' +
            'Batch Size باید بین ۱۰ تا ۱۰۰ و محدودیت لیست بین ۳ تا ۲۰ باشد.',
            { type: 'warning' }
        );
        return false;
    }

    const next = _cloneSettings(appSettings);
    next.batchSize = size;
    next.topListLimit = limit;
    next.watchlistBestsThreshold = threshold;
    next.watchlistBestsIncludeNewSeasons = includeNS;

    const saved = await _saveSettingsCandidate(next, 'saveDisplaySettings', 'خطا در ذخیرهٔ تنظیمات نمایشی.');
    if (!saved) return false;
    refreshCurrentTab();

    showToast(
        'تنظیمات نمایشی با موفقیت ذخیره شد.\nتغییرات بلافاصله اعمال شدند.',
        { type: 'success' }
    );
    return true;
};

async function _saveSettingsCandidate(candidate, context = 'saveSettingsToStorage', errorMessage = '') {
    const previous = appSettings;
    const previousRaw = localStorage.getItem('mediaArchiveSettings');
    try {
        localStorage.setItem('mediaArchiveSettings', JSON.stringify(candidate));
        // 🔧 Fix#2: ذخیره تنظیمات غیر-API در Dexie (منتقل می‌شوند با بک‌آپ)
        // API ها (apiKey, tmdbApiKey) از امنیت حذف می‌شوند — هرگز در دیتابیس ذخیره نمی‌شوند
        const { apiKey, tmdbApiKey, ...safeSettings } = candidate;
        await db.settings.put({ key: 'appSettings', value: safeSettings, savedAt: new Date().toISOString() });
        appSettings = candidate;
        return true;
    } catch (e) {
        appSettings = previous;
        try {
            if (previousRaw === null) localStorage.removeItem('mediaArchiveSettings');
            else localStorage.setItem('mediaArchiveSettings', previousRaw);
        } catch (_) {}
        _reportWriteFailure(e, context, errorMessage || 'خطا در ذخیرهٔ تنظیمات.');
        return false;
    }
}

async function saveSettingsToStorage() {
    return await _saveSettingsCandidate(_cloneSettings(appSettings), 'saveSettingsToStorage', 'خطا در ذخیرهٔ تنظیمات.');
}

function _cloneSettings(settings) {
    const copy = { ...(settings || DEFAULT_SETTINGS) };
    if (Array.isArray(copy.watchQueue)) copy.watchQueue = copy.watchQueue.slice();
    if (Array.isArray(copy.statsPanelOrder)) copy.statsPanelOrder = copy.statsPanelOrder.slice();
    if (Array.isArray(copy.statsPanelsHidden)) copy.statsPanelsHidden = copy.statsPanelsHidden.slice();
    return copy;
}

// ذخیره تنظیمات از Dexie (برای بازیابی بعد از ریست مرورگر)
async function loadSettingsFromDB() {
    if (!(await _whenSingleTabReady())) return false;
    try {
        const row = await db.settings.get('appSettings');
        if (!row || !row.value) return false;
        // merge: تنظیمات Dexie روی DEFAULT ها اعمال می‌شود
        // اما localStorage (که API ها دارد) اولویت بالاتری دارد
        const localRaw = localStorage.getItem('mediaArchiveSettings');
        const localSettings = localRaw ? JSON.parse(localRaw) : {};
        // تنظیمات Dexie پایه، تنظیمات localStorage روی آن override می‌کند
        appSettings = { ...DEFAULT_SETTINGS, ...row.value, ...localSettings };
        await saveSettingsToStorage(); // sync مجدد برای یکپارچگی
        console.log('[Settings] Restored from Dexie DB.');
        return true;
    } catch(e) { if (window.EB) window.EB.capture(e, 'loadSettingsFromDB');
        console.warn('[Settings] Dexie load failed:', e);
        return false;
    }
}

function applyTheme(themeName) {
    const theme = APP_THEMES[themeName] || APP_THEMES.modern;
    const root = document.documentElement;
    for (const [key, value] of Object.entries(theme)) {
        root.style.setProperty(key, value);
    }
    
    document.querySelectorAll('.theme-option').forEach(el => {
        el.classList.remove('active');
        if(el.dataset.theme === themeName) el.classList.add('active');
    });
}

function renderThemeSelector() {
    const container = document.getElementById('themeSelectorContainer');
    container.innerHTML = '';
    
    Object.keys(APP_THEMES).forEach(key => {
        const theme = APP_THEMES[key];
        const div = document.createElement('div');
        div.className = 'theme-option';
        div.dataset.theme = key;
        div.style.backgroundColor = theme['--bg-panel'];
        div.style.borderColor = theme['--border'];
        
        const dot = document.createElement('div');
        dot.style.width = '12px'; dot.style.height = '12px'; 
        dot.style.borderRadius = '50%'; dot.style.backgroundColor = theme['--primary'];
        dot.style.position = 'absolute'; dot.style.bottom = '5px'; dot.style.right = '5px';
        
        div.appendChild(dot);
        div.title = key;
        // 🔧 Fix#15: از addEventListener استفاده می‌شود به جای div.onclick (مانیفیست اصل ۱۹)
        div.addEventListener('click', async () => {
            const next = _cloneSettings(appSettings);
            next.theme = key;
            const saved = await _saveSettingsCandidate(next, 'applyTheme', 'خطا در ذخیرهٔ تم.');
            if (!saved) return;
            applyTheme(key);
        });
        container.appendChild(div);
    });
    applyTheme(appSettings.theme);
}

window.saveAppearanceSettings = async () => {
    const showPosters = document.getElementById('settingShowPosters').checked;
    const compactMode = document.getElementById('settingCompactMode').checked;
    
    const next = _cloneSettings(appSettings);
    next.showPosters = showPosters;
    next.compactMode = compactMode;

    const saved = await _saveSettingsCandidate(next, 'saveAppearanceSettings', 'خطا در ذخیرهٔ تنظیمات ظاهری.');
    if (!saved) return false;

    _applyAppearanceClasses(); // 🆕 v4.16.2: یک منبع حقیقت برای کلاس‌های ظاهری (هم بارگذاری، هم ذخیره)
    return true;
};

window.saveBehaviorSettings = async () => {
    // 🔧 v4.17.4 (نکتهٔ ۲ ممیزی): قبلاً saveDisplaySettings را صدا می‌زد — اعتبارسنجی فیلدهای نمایشی
    // و toast «تنظیمات نمایشی ذخیره شد» می‌آمد (و اگر فیلد نمایشی نامعتبر بود، این ذخیره هم بی‌صدا رد می‌شد).
    const next = _cloneSettings(appSettings);
    next.defaultTab = document.getElementById('settingDefaultTab').value;
    const saved = await _saveSettingsCandidate(next, 'saveBehaviorSettings', 'خطا در ذخیرهٔ تنظیمات رفتاری.');
    if (!saved) return false;
    showToast('تنظیمات رفتاری ذخیره شد.', { type: 'success' });
    return true;
};

window.saveApiKeys = async () => {
    const omdbKey = document.getElementById('settingApiKey').value.trim();
    const tmdbKey = document.getElementById('settingTmdbApiKey').value.trim();
    const hybridMode = document.getElementById('settingHybridMode').checked;

    const next = _cloneSettings(appSettings);
    next.apiKey = omdbKey;
    next.tmdbApiKey = tmdbKey;
    next.hybridMode = hybridMode;

    const saved = await _saveSettingsCandidate(next, 'saveApiKeys', 'خطا در ذخیرهٔ کلیدهای API.');
    if (!saved) return false;

    let message = 'کلیدهای API با موفقیت ذخیره شدند.';
    let type = 'success';

    if (hybridMode && (!omdbKey || !tmdbKey)) {
        message += '\nاما حالت هیبرید کامل فعال نیست، چون یکی از کلیدها وارد نشده است.';
        type = 'warning';
    }

    showToast(message, { type });
    return true;
};

window.saveDataSource = async () => {
    const source = document.getElementById('settingDataSource').value;
    const next = _cloneSettings(appSettings);
    next.dataSource = source;
    const saved = await _saveSettingsCandidate(next, 'saveDataSource', 'خطا در ذخیرهٔ منبع داده.');
    if (!saved) return false;

    showToast(
        `منبع دریافت اطلاعات به «${source === 'omdb' ? 'OMDb' : 'TMDB'}» تغییر یافت.\n` +
        'از این پس دریافت اطلاعات جدید بر اساس این منبع انجام می‌شود.',
        { type: 'info' }
    );
    return true;
};

window.testApiConnection = async () => {
    const omdbKey = document.getElementById('settingApiKey').value.trim();
    const tmdbKey = document.getElementById('settingTmdbApiKey').value.trim();
    lockUI('در حال تست اتصال به سرویس‌ها…');
    const rows = [];

    // مرحله ۱: OMDb
    if (!omdbKey) rows.push({ st: 'warn', name: 'OMDb', detail: 'کلید وارد نشده است.' });
    else {
        try {
            const res = await fetch(`https://www.omdbapi.com/?t=Inception&apikey=${omdbKey}`);
            const data = await res.json();
            rows.push(data.Response === 'True'
                ? { st: 'ok', name: 'OMDb', detail: 'اتصال برقرار است و کلید معتبر است.' }
                : { st: 'error', name: 'OMDb', detail: `پاسخ سرویس: ${data.Error}` });
        } catch {
            rows.push({ st: 'error', name: 'OMDb', detail: 'خطای شبکه — اینترنت یا VPN را بررسی کن.' });
        }
    }

    // مرحله ۲: TMDB
    if (!tmdbKey) rows.push({ st: 'warn', name: 'TMDB', detail: 'کلید وارد نشده است.' });
    else {
        try {
            const res = await fetch(`https://api.themoviedb.org/3/configuration?api_key=${tmdbKey}`);
            rows.push(res.ok
                ? { st: 'ok', name: 'TMDB', detail: 'اتصال برقرار است و کلید معتبر است.' }
                : { st: 'error', name: 'TMDB', detail: res.status === 401 ? 'کلید نامعتبر است.' : `سرور پاسخ خطا داد (HTTP ${res.status}).` });
        } catch {
            rows.push({ st: 'error', name: 'TMDB', detail: 'خطای شبکه — اگر VPN خاموش است روشنش کن.' });
        }
    }

    unlockUI();
    _showStatusReport({ title: 'تست اتصال به سرویس‌ها', rows, againFn: () => window.testApiConnection(), againLabel: 'تست دوباره' });
};

window.saveUpdateSettings = async () => {
    const limit = parseInt(document.getElementById('settingUpdateLimit').value);

    if (isNaN(limit)) {
        showToast(
            'مقدار محدودیت آپدیت عددی نیست.\nلطفاً یک عدد معتبر وارد کنید.',
            { type: 'warning' }
        );
        return false;
    }

    // 🔧 بازه مجاز را به ۵ تا ۲۰۰ افزایش دادیم — قبلاً ۵۰ سقف بود که واقعی نبود
    if (limit < 5 || limit > 200) {
        showToast(
            'مقدار محدودیت آپدیت خارج از بازه مجاز است.\n' +
            'عدد باید بین ۵ تا ۲۰۰ باشد.',
            { type: 'warning' }
        );
        return false;
    }

    const next = _cloneSettings(appSettings);
    next.autoUpdate = document.getElementById('settingAutoUpdate').checked;
    next.updateLimit = limit;
    const saved = await _saveSettingsCandidate(next, 'saveUpdateSettings', 'خطا در ذخیرهٔ تنظیمات بروزرسانی.');
    if (!saved) return false;

    showToast(
        'تنظیمات به‌روزرسانی پس‌زمینه ذخیره شد.\nدر صورت فعال بودن، تغییرات از این پس اعمال می‌شوند.',
        { type: 'success' }
    );
    return true;
};

// ابزار تشخیصی: نمایش وضعیت کنونی سقف روزانه در کنسول
window.getBgUpdateStatus = () => {
    const count = parseInt(localStorage.getItem('dailyUpdateCount') || '0');
    const limit = parseInt(appSettings.updateLimit) || 20;
    const date  = localStorage.getItem('lastUpdateDate') || 'نامشخص';
    console.table({ date, used: count, limit, remaining: Math.max(0, limit - count), guardRunning: _bgUpdateRunning });
    return { date, used: count, limit, remaining: Math.max(0, limit - count) };
};

// ابزار تشخیصی: ریست کردن شمارنده روزانه (برای تست یا موارد اضطراری)
window.resetDailyUpdateCount = () => {
    localStorage.setItem('dailyUpdateCount', '0');
    localStorage.setItem('lastUpdateDate', new Date().toLocaleDateString('en-US'));
    console.log('[BGUpdate] Daily count reset to 0.');
    showToast('شمارنده آپدیت روزانه ریست شد.', { type: 'info' });
};

function updateHealthStats() {
    const activeLib = mediaLibrary.filter(m => !m.isTrashed);
    const count = activeLib.length;
    document.getElementById('healthItemCount').textContent = fmtNum(count);
    
    // 🔧 Fix#12: سایز فقط از آیتم‌های فعال محاسبه می‌شود (نه trash)
    // قبلاً کل mediaLibrary (شامل trashed) محاسبه می‌شد — عدد و سایز ناهماهنگ بودند.
    const jsonString = JSON.stringify(activeLib);
    const bytes = new Blob([jsonString]).size;
    const kb = (bytes / 1024).toFixed(1);
    document.getElementById('healthDbSize').textContent = kb + ' KB';
    if (typeof refreshSettingsLive === 'function') refreshSettingsLive(); // 🆕 v4.8.0: وضعیت زنده‌ی پشتیبان/سطل آشغال/درباره
}

// ===== 14. مدیریت دیتابیس (Database management) =====
// === مدیریت دیتابیس ===
async function loadData() {
    if (!(await _whenSingleTabReady())) return;
    mediaLibrary = await db.media.toArray();
    sortLibrary(); 
}

async function loadCollectionsData() {
    if (!(await _whenSingleTabReady())) return;
    collectionsLibrary = await db.collections.toArray();
}

async function loadActorsData() {
    if (!(await _whenSingleTabReady())) return;
    actorsLibrary = await db.actors.toArray();
    // 🔧 Fix: Normalize gender برای بازیگران قدیمی که gender ندارند
    // TMDB: 1=زن، 2=مرد، 0=نامشخص — اما اگر gender string باشد مستقیم استفاده می‌شود
    actorsLibrary.forEach(a => {
        if (typeof a.gender === 'number') {
            // مقدار عددی مستقیم از TMDB — تبدیل به string
            a.gender = a.gender === 2 ? 'male' : (a.gender === 1 ? 'female' : 'unknown');
        } else if (!a.gender) {
            a.gender = 'unknown';
        }
    });
}

async function deleteCollectionWithMediaRefs(collectionId, errorMessage = '') {
    if (collectionId === undefined || collectionId === null) return { ok: false };
    const updatedMedia = mediaLibrary
        .filter(i => Array.isArray(i.collectionIds) && i.collectionIds.includes(collectionId))
        .map(item => {
            const copy = _cloneMediaRecord(item);
            copy.collectionIds = copy.collectionIds.filter(id => id !== collectionId);
            return copy;
        });
    try {
        await db.transaction('rw', db.collections, db.media, async () => {
            await db.collections.delete(collectionId);
            if (updatedMedia.length) await db.media.bulkPut(updatedMedia);
        });
    } catch (e) {
        _reportWriteFailure(e, 'deleteCollectionWithMediaRefs', errorMessage);
        return { ok: false, error: e };
    }
    collectionsLibrary = collectionsLibrary.filter(c => c.id !== collectionId);
    updatedMedia.forEach(_replaceMediaInRam);
    return { ok: true, updatedMedia };
}

async function _clearAllDataCore(mode = 'archive') {
    const factoryReset = mode === 'factory';
    const nextSettings = factoryReset ? _cloneSettings(DEFAULT_SETTINGS) : _cloneSettings(appSettings);
    if (!factoryReset) nextSettings.watchQueue = [];

    const localKeys = factoryReset
        ? ['mediaArchiveSettings', 'lastBackupDate', 'lastUpdateDate', 'dailyUpdateCount', 'lastActorUpdateDate', 'bgAbortNoticeDay', 'archiveErrorBoundaryLogs']
        : ['mediaArchiveSettings'];
    const previousLocal = {};
    localKeys.forEach(k => { try { previousLocal[k] = localStorage.getItem(k); } catch (_) { previousLocal[k] = null; } });
    const restoreLocal = () => {
        localKeys.forEach(k => {
            try {
                if (previousLocal[k] === null) localStorage.removeItem(k);
                else localStorage.setItem(k, previousLocal[k]);
            } catch (_) {}
        });
    };

    try {
        if (factoryReset) {
            localKeys.forEach(k => localStorage.removeItem(k));
        } else {
            localStorage.setItem('mediaArchiveSettings', JSON.stringify(nextSettings));
        }
        await db.transaction('rw', db.media, db.collections, db.actors, db.updateLogs, db.settings, async () => {
            await db.media.clear();
            await db.collections.clear();
            await db.actors.clear();
            await db.updateLogs.clear();
            if (factoryReset) {
                await db.settings.clear();
            } else {
                const { apiKey, tmdbApiKey, ...safeSettings } = nextSettings;
                await db.settings.put({ key: 'appSettings', value: safeSettings, savedAt: new Date().toISOString() });
            }
        });
    } catch (e) {
        restoreLocal();
        _reportWriteFailure(e, 'clearAllData', 'خطا در پاک کردن دیتابیس.\nهیچ تغییری در حافظه اعمال نشد.');
        return false;
    }

    mediaLibrary = [];
    collectionsLibrary = [];
    actorsLibrary = [];
    updateLogsCache = [];
    appSettings = nextSettings;
    hasUnsavedChanges = false;
    if (typeof currentCollectionId !== 'undefined') currentCollectionId = null;
    if (factoryReset && window.EB && typeof window.EB.clearLogs === 'function') {
        try { window.EB.clearLogs(); } catch (_) {}
    }
    return true;
}

async function saveData(newItem = null, isEdit = false, skipRefresh = false) {
    if (!newItem) {
        // 🔧 Fix#2: این شاخه نباید هرگز اجرا شود.
        // saveData باید همیشه با newItem فراخوانی گردد.
        // فراخوانی loadData() اینجا باعث full DB scan و فریز مرورگر می‌شد (مانیفیست اصل ۲۵).
        console.error('[saveData] called without newItem — this is a bug. Aborting to prevent full DB reload.');
        return false;
    }

    try {
        // ✅ روی کپی کار می‌کنیم: اگر DB خطا بدهد، RAM دست‌نخورده می‌ماند.
        const itemToSave = _cloneMediaRecord(newItem);
        itemToSave.lastUpdated = new Date().toISOString();

        if (isEdit) {
            await db.media.put(itemToSave);
            if (mediaLibrary.some(m => m.id === itemToSave.id)) _replaceMediaInRam(itemToSave);
        } else {
            const newId = await db.media.add(itemToSave);
            itemToSave.id = newId;
            mediaLibrary.push(itemToSave);
            newItem.id = newId;
        }

        hasUnsavedChanges = true;
        sortLibrary();
        renderCountryFilterOptions();

        if (!skipRefresh) {
            if (isEdit) {
                const existingCard = document.getElementById(`media-card-${itemToSave.id}`);
                const activeTab = document.querySelector('.tab-button.active')?.getAttribute('data-tab');

                if (existingCard) {
                    const wasWatchlist = existingCard.classList.contains('rewatch-item') || existingCard.classList.contains('unwatched-item');
                    const isNowWatchlist = (itemToSave.status === 'watchlist');

                    if (wasWatchlist !== isNowWatchlist || activeTab === 'watchlist') {
                        refreshCurrentTab();
                        return true;
                    }

                    let needsReorder = false;
                    if (currentSortMethod.includes('rating') || (currentSortMethod.includes('year') && currentSortMethod !== 'date_added')) {
                        needsReorder = true;
                    }

                    if (needsReorder) {
                        refreshCurrentTab();
                    } else {
                        // 🔧 v4.16.6 (باگ ۶): در تب کالکشن، کارت بازسازی‌شده باید دکمهٔ «خارج کردن» را حفظ کند (isCollectionItem)
                        const newCard = _safeRenderItemCard(itemToSave, wasWatchlist, activeTab === 'collections');
                        existingCard.replaceWith(newCard);
                    }
                    return true;
                }
            }
            refreshCurrentTab();
        }
        return true;
    } catch (e) {
        _reportWriteFailure(e, 'saveData',
            'خطا در ذخیره‌سازی داده‌ها.\n' +
            'ممکن است فضای مرورگر پر باشد یا عملیات به‌درستی انجام نشده باشد.\n' +
            'لطفاً دوباره تلاش کنید.');
        return false;
    }
}

function refreshCurrentTab() {
    const activeTab = document.querySelector('.tab-button.active').getAttribute('data-tab');
    const searchTerm = document.getElementById('masterSearchInput').value || '';

    if (activeTab === 'watched') {
        prepareAndRenderWatched(searchTerm);
    } else if (activeTab === 'watchlist') {
        prepareAndRenderWatchlist(searchTerm);
    } else if (activeTab === 'stats') {
        renderStats();
    } else if (activeTab === 'collections') {
        renderCurrentCollectionItems();
    } else if (activeTab === 'settings') {
        updateHealthStats();
    } else if (activeTab === 'actors') {
        renderActorsTab();
    } else if (activeTab === 'trash') {
        renderTrash(); // 🔧 v4.16.6 (باگ ۹): تب سطل آشغال هم پوشش داده شود (مثلاً بعد از ایمپورت)
    }
}

// ===============================
// Safe Delete (With Trash)
// ===============================
window.deleteItem = async (id) => {
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return false;

    const isConfirmed = await showCustomConfirm(
        `آیا مطمئن هستید که می‌خواهید «${item.title}» را حذف کنید؟\n\n` +
        (() => {
            const retentionDays = _trashRetentionDays();
            return retentionDays > 0
                ? `این آیتم به سطل آشغال منتقل می‌شود و تا ${fmtNum(retentionDays)} روز قابل بازگردانی است.`
                : 'این آیتم به سطل آشغال منتقل می‌شود و تا وقتی خودت «حذف قطعی» نکنی قابل بازگردانی است.';
        })(),
        'انتقال به سطل آشغال'
    );
    
    if (isConfirmed) {
        return await moveItemToTrash(item);
    }
    return false;
};

// ===============================
// Move to Trash (Safe DB-first update)
// ===============================
async function moveItemToTrash(item) {
    if (!item) return false;
    const updated = _cloneMediaRecord(item);
    updated.isTrashed = true;
    updated.deletedAt = Date.now();

    const ok = await _persistMediaPut(updated, 'moveItemToTrash',
        'خطا در انتقال آیتم به سطل آشغال.\nلطفاً دوباره تلاش کنید.');
    if (!ok) return false;

    showToast(`«${updated.title}» به سطل آشغال منتقل شد.`, { type: 'info' });
    refreshCurrentTab();
    return true;
}

// ===== 15. جستجو: نرمال‌سازی و امتیازدهی (Search & ranking) =====
function normalizeString(str) {
    if (!str) return "";
    let s = String(str);
    try { s = s.normalize('NFD'); } catch (e) { /* مرورگرهای قدیمی بدون normalize */ }
    return s
        .toLowerCase()
        .replace(/[\u0300-\u036f]/g, '')      // لهجه‌های لاتین (é → e و ...)
        .replace(/[\u064B-\u065F\u0670]/g, '') // اعراب عربی/فارسی
        .replace(/\u0640/g, '')               // کشیدگی (ـ)
        .replace(/[\u064A\u0649]/g, '\u06CC') // ي/ى → ی
        .replace(/\u0643/g, '\u06A9')         // ك → ک
        .replace(/\u0629/g, '\u0647')         // ة → ه
        .replace(/[^\p{L}\p{N}]/gu, '');      // فقط حروف و ارقامِ همهٔ زبان‌ها
}

// 🆕 v4.4.2: امتیازدهی به تطابق جستجو — قبلاً یک substring ساده روی عنوان+کارگردان+بازیگران+
// یادداشت بود، بدون هیچ اولویتی؛ یعنی جستجوی «IT» می‌تونست صدها نتیجه بده (هرچیزی که یه بازیگر/
// کارگردانش این حروف رو داشت، مثل Brittany Snow یا Jason Reitman) و خودِ فیلم IT رو زیرش گم کنه.
// این تابع تطابق دقیق‌تر/جلوترِ عنوان رو امتیاز بیشتری می‌ده تا موقع مرتب‌سازی بالاتر بیاد.
// صفر یعنی اصلاً تطابقی نبوده.
function getSearchMatchScore(item, normTerm) {
    if (!normTerm) return 0;
    const normTitle = normalizeString(item.title);
    if (normTitle === normTerm) return 100;           // تطابق کامل عنوان — «IT» == «IT»
    if (normTitle.startsWith(normTerm)) return 80;     // عنوان با همین شروع می‌شه
    if (normTitle.includes(normTerm)) return 60;       // عنوان جایی این رو داره
    if (item.director && normalizeString(item.director).includes(normTerm)) return 25;
    if (item.actors && normalizeString(item.actors).includes(normTerm)) return 20;
    if (item.notes && normalizeString(item.notes).includes(normTerm)) return 10;
    return 0;
}

// همین تابع، ولی به‌جای فیلتر ساده، لیست رو امتیازدهی و بر همون اساس مرتب می‌کنه —
// استفاده‌ی مشترک در هر سه نقطه‌ی جستجو (دیده‌شده‌ها، فهرست‌تماشا، دراپ‌داون بررسی سریع)
function filterAndRankBySearch(items, rawTerm) {
    const normTerm = normalizeString(rawTerm);
    return items
        .map(item => ({ item, score: getSearchMatchScore(item, normTerm) }))
        .filter(x => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map(x => x.item);
}


// ===== 16. فرم ورود: بررسی تکراری و پیشنهاد (Entry form: duplicate & suggestion) =====
function _parseImdbLinkInput(raw) {
    const value = String(raw || '').trim();
    if (!value || value === 'N/A') return { link: value, imdbID: '' };
    const match = value.match(/tt\d+/i);
    if (!match) return { link: value, imdbID: '' };
    const code = match[0].toLowerCase();
    const link = /^tt\d+$/i.test(value) ? `https://www.imdb.com/title/${code}/` : value;
    return { link, imdbID: code };
}
window.checkDuplicateSimple = async () => {
    const rawTitle = document.getElementById('title').value.trim();
    const imdbVal = document.getElementById('imdbLink').value.trim();
    const ttMatch = imdbVal.match(/tt\d+/);
    const currentTT = ttMatch ? ttMatch[0] : document.getElementById('imdbIdHidden').value;
    const cleanTitle = normalizeString(rawTitle);

    if (currentTT) {
        const foundById = mediaLibrary.find(m => m.imdbID === currentTT && !m.isTrashed);
        if (foundById) {
            showToast(
    `این اثر قبلاً در آرشیو ثبت شده است:\n` +
    `«${foundById.title}»\n\n` +
    `در صورت ثبت مجدد، یک آیتم تکراری ایجاد خواهد شد.`,
    { type: 'warning' }
	);
            return;
        }
    }

    const yearVal = document.getElementById('year').value;
    if (rawTitle && yearVal) {
        const foundByTitle = mediaLibrary.find(item => 
            normalizeString(item.title) === cleanTitle && item.year == yearVal && !item.isTrashed
        );
        if (foundByTitle) {
            showToast(
				`فیلمی با همین عنوان و سال ساخت قبلاً ثبت شده است:\n` +
				`«${foundByTitle.title}» (${yearVal})`,
				{ type: 'warning' }
			);

        }
    }
};

// استفاده از سیستم Debounce سراسری برای جلوگیری از قفل شدن مرورگر در زمان تایپ سریع
window.handleTitleLiveCheck = debounce((val) => {
    const suggestionsBox = document.getElementById('titleSuggestions');
    const titleInput = document.getElementById('title').value;
    const yearInput = document.getElementById('year').value;
    
    if (!titleInput || titleInput.length < 2) {
        suggestionsBox.style.display = 'none';
        return;
    }

    const normTitle = normalizeString(titleInput);
    const matches = mediaLibrary.filter(m => {
        if (m.isTrashed) return false;
        const mTitle = normalizeString(m.title);
        if (yearInput && m.year != yearInput) return false;
        return mTitle.includes(normTitle);
    }).slice(0, 5);

    if (matches.length > 0) {
        suggestionsBox.innerHTML = matches.map(m => {
            const t = escapeHtml(m.title);
            const y = escapeHtml(String(m.year));
            const s = m.status === 'watched' ? 'دیده شده' : 'لیست تماشا';
            // 🔧 v4.16.9 (باگ ۱۰ — گزینهٔ الف): متن روشن که با کلیک، آیتم موجود برای بررسی در مودال ویرایش باز می‌شود
            return `<div class="suggestion-item" data-action="suggestion-fill" data-id="${escapeHtml(String(m.id))}">
                        <span>${t} (${y})</span>
                        <span class="suggestion-match">${s} — برای بررسی باز شود</span>
                    </div>`;
        }).join('');
        suggestionsBox.style.display = 'block';
    } else {
        suggestionsBox.style.display = 'none';
    }
}, 250);

// 🔧 Fix#6: تابع handleNoteSuggestions از core.js به ui.js منتقل شد.
// دلیل: این تابع به cachedPopularNotes و getPopularNotes() وابسته است که هر دو
// در ui.js تعریف شده‌اند. نگه داشتن آن اینجا نقض مانیفیست اصل ۲۲ بود.
// تعریف canonical: window.handleNoteSuggestions در ui.js (پس از getPopularNotes)


// 🔧 v4.16.9 (باگ ۱۰ — گزینهٔ الف): با کلیک روی پیشنهاد «قبلاً ثبت شده»، آیتم موجود در مودال ویرایش باز می‌شود (برای بررسی تکراری) — اسم تابع برای سازگاری با dispatcher (خط ۷۳۲) عوض نشده
window.fillFormFromSuggestion = (id) => {
    document.getElementById('titleSuggestions').style.display = 'none';
    openEditModal(id);
};

// === تابع کمکی تشخیص هوشمند سال از عنوان ===
function extractTitleAndYear(rawTitle) {
    let title = rawTitle.trim();
    let year = null;
    
    // این الگو سال را در انتهای رشته تشخیص می‌دهد (مثلا Avatar 2009 یا Inception (2010))
    const yearRegex = /(?:[\s\-(\[]+)(18[8-9]\d|19\d{2}|20[0-4]\d)(?:[\)\]]*)$/;
    const match = title.match(yearRegex);

    if (match) {
        const potentialYear = match[1];
        const potentialTitle = title.replace(yearRegex, '').trim();
        
        // جلوگیری از خراب شدن فیلم‌هایی که اسمشان فقط یک سال است (مثل 1917 یا 2012)
        if (potentialTitle.length > 0) {
            year = potentialYear;
            title = potentialTitle;
        }
    }
    return { title, year };
}

// ===== 17. دریافت اطلاعات OMDb/TMDB (Metadata: OMDb & TMDB) =====
// === تابع اصلی دریافت اطلاعات (Dual-Source: OMDb & TMDB) ===
async function fetchMetadata() {
    const dataSource = appSettings.dataSource || 'omdb';

    if (dataSource === 'tmdb') {
        await fetchTmdbData();
    } else {
        await fetchOmdbData();
    }
}

// === دریافت اطلاعات از OMDb (Toast توضیح‌دار + تشخیص هوشمند سال) ===
async function fetchOmdbData() {
    if (!appSettings.apiKey) {
        showToast('کلید OMDb تنظیم نشده است.\nلطفاً به تب تنظیمات بروید و کلید API را وارد کنید.', { type: 'warning' });
        return;
    }

    const titleInput = document.getElementById('title');
    const imdbInput = document.getElementById('imdbLink');
    const yearInput = document.getElementById('year');

    let rawQuery = titleInput.value.trim();
    let searchType = 't';
    let extractedYear = '';

    const ttMatchTitle = rawQuery.match(/tt\d+/);
    if (ttMatchTitle) {
        rawQuery = ttMatchTitle[0];
        searchType = 'i';
    } else {
        const imdbVal = imdbInput.value.trim();
        const ttMatchLink = imdbVal.match(/tt\d+/);
        if (ttMatchLink) {
            rawQuery = ttMatchLink[0];
            searchType = 'i';
        } else {
            // استخراج هوشمند سال از عنوان (مثل Avatar 2009)
            const extracted = extractTitleAndYear(rawQuery);
            rawQuery = extracted.title;
            extractedYear = extracted.year;
            titleInput.value = rawQuery; // آپدیت باکس عنوان (حذف سال از کادر)
        }
    }

    if (!rawQuery) {
        showToast('عنوان فیلم یا کد IMDb وارد نشده است.\nلطفاً عنوان یا کد tt را وارد کنید.', { type: 'warning' });
        return;
    }

    // اگر سال استخراج شد و باکس سال خالی بود، پرش کن
    let yearParam = yearInput.value.trim();
    if (extractedYear && !yearParam) {
        yearParam = extractedYear;
        yearInput.value = yearParam; 
    }

    lockUI('در حال دریافت اطلاعات از OMDb...');

    try {
        let url = `https://www.omdbapi.com/?${searchType}=${encodeURIComponent(rawQuery)}&apikey=${appSettings.apiKey}`;
        // ارسال پارامتر سال فقط در جستجوی متنی برای دقت 100 درصدی
        if (searchType === 't' && yearParam) {
            url += `&y=${yearParam}`;
        }

        const response = await fetch(url);
        const data = await response.json();

        if (data.Response === 'True') {
            populateFormWithData(data, 'omdb');
            checkDuplicateSimple();
            showToast(`اطلاعات «${data.Title}» با موفقیت از OMDb دریافت شد.\nمی‌توانید اطلاعات را بررسی و ذخیره کنید.`, { type: 'success' });
        } else {
            showToast(`نتیجه‌ای از OMDb دریافت نشد.\nپیام سرویس: ${data.Error}`, { type: 'error' });
        }
    } catch (error) {
        console.error(error);
        if (window.EB) window.EB.capture(error, 'fetchOmdbData');
        showToast('خطا در ارتباط با سرویس OMDb.\nاتصال اینترنت یا اعتبار کلید API را بررسی کنید.', { type: 'error' });
    } finally {
        unlockUI();
    }
}

// === دریافت اطلاعات از TMDB (Toast توضیح‌دار + Hybrid شفاف + تشخیص هوشمند سال) ===
function _tmdbHttpErrorMessage(res, action = 'درخواست TMDB') {
    const status = Number(res && res.status) || 0;
    if (status === 401 || status === 403) return `کلید TMDB معتبر نیست یا دسترسی رد شد (HTTP ${status}).`;
    if (status === 429) return `سهمیهٔ درخواست‌های TMDB پر شده است (HTTP ${status}). کمی بعد دوباره تلاش کنید.`;
    if (status >= 500) return `سرور TMDB موقتاً در دسترس نیست (HTTP ${status}). لطفاً بعداً دوباره تلاش کنید.`;
    return status ? `${action} ناموفق بود (HTTP ${status}).` : `${action} ناموفق بود.`;
}
function _assertTmdbResponseOk(res, action = 'درخواست TMDB') {
    if (!res || !res.ok) {
        const err = new Error(_tmdbHttpErrorMessage(res, action));
        err.tmdbStatus = Number(res && res.status) || 0;
        throw err;
    }
    return res;
}
async function fetchTmdbData() {
    if (!appSettings.tmdbApiKey) {
        showToast('کلید TMDB تنظیم نشده است.\nبرای استفاده از TMDB، کلید API را در تنظیمات وارد کنید.', { type: 'warning' });
        return;
    }

    const titleInput = document.getElementById('title');
    const yearInput = document.getElementById('year');
    const tmdbKey = appSettings.tmdbApiKey;

    let rawQuery = titleInput.value.trim();
    let extractedYear = '';

    const ttMatch = rawQuery.match(/tt\d+/);
    let tmdbId = null;
    let mediaType = null;
    let yearParam = yearInput.value.trim();

    if (!ttMatch) {
        // استخراج هوشمند سال از عنوان
        const extracted = extractTitleAndYear(rawQuery);
        rawQuery = extracted.title;
        extractedYear = extracted.year;
        titleInput.value = rawQuery; // پاکسازی باکس عنوان

        if (extractedYear && !yearParam) {
            yearParam = extractedYear;
            yearInput.value = yearParam; // پر کردن خودکار باکس سال
        }
    }

    if (!rawQuery) {
        showToast('عنوان فیلم یا سریال وارد نشده است.\nلطفاً ابتدا عنوان را وارد کنید.', { type: 'warning' });
        return;
    }

    lockUI('در حال جستجو و دریافت اطلاعات از TMDB...');

    try {
        // مرحله ۱: یافتن آیتم
        if (ttMatch) {
            const findRes = _assertTmdbResponseOk(
                await fetch(`https://api.themoviedb.org/3/find/${ttMatch[0]}?api_key=${tmdbKey}&external_source=imdb_id`),
                'جستجوی کد IMDb در TMDB'
            );
            const findData = await findRes.json();

            if (findData.movie_results?.length) {
                tmdbId = findData.movie_results[0].id;
                mediaType = 'movie';
            } else if (findData.tv_results?.length) {
                tmdbId = findData.tv_results[0].id;
                mediaType = 'tv';
            } else {
                showToast('هیچ نتیجه‌ای با این کد IMDb در TMDB پیدا نشد.', { type: 'error' });
                return;
            }
        } else {
            const searchRes = _assertTmdbResponseOk(
                await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${tmdbKey}&query=${encodeURIComponent(rawQuery)}`),
                'جستجوی عنوان در TMDB'
            );
            const searchData = await searchRes.json();

            if (searchData.results) {
                const mediaResults = searchData.results.filter(r => r.media_type === 'movie' || r.media_type === 'tv');
                let valid = null;

                // اگر سال را داریم، نتایج را فیلتر می‌کنیم تا دقیق‌ترین نسخه پیدا شود
                if (yearParam) {
                    valid = mediaResults.find(r => {
                        const rDate = r.release_date || r.first_air_date || '';
                        return rDate.startsWith(yearParam);
                    });
                }

                // اگر با سال منطبق نبود (یا سال وارد نکرده بودید)، همان نتیجه اول را برمی‌داریم
                if (!valid && mediaResults.length > 0) {
                    valid = mediaResults[0];
                }

                if (!valid) {
                    showToast('نتیجه‌ای از TMDB برای این عنوان پیدا نشد.\nلطفاً املای عنوان را بررسی کنید.', { type: 'error' });
                    return;
                }

                tmdbId = valid.id;
                mediaType = valid.media_type;
            } else {
                showToast('نتیجه‌ای از TMDB برای این عنوان پیدا نشد.', { type: 'error' });
                return;
            }
        }

        // مرحله ۲: دریافت جزئیات
        const detailRes = _assertTmdbResponseOk(
            await fetch(`https://api.themoviedb.org/3/${mediaType}/${tmdbId}?api_key=${tmdbKey}&append_to_response=credits,external_ids`),
            'دریافت جزئیات از TMDB'
        );
        const detailData = await detailRes.json();

        // مرحله ۳: Hybrid Rating
        if (appSettings.hybridMode) {
            if (!appSettings.apiKey) {
                showToast('حالت هیبرید فعال است اما کلید OMDb وارد نشده است.\nامتیاز IMDb قابل دریافت نیست.', { type: 'warning' });
            } else if (detailData.external_ids?.imdb_id) {
                try {
                    showToast('در حال دریافت امتیاز IMDb از OMDb...', { type: 'info' });
                    const omdbRes = await fetch(`https://www.omdbapi.com/?i=${detailData.external_ids.imdb_id}&apikey=${appSettings.apiKey}`);
                    const omdbData = await omdbRes.json();
                    if (omdbData.Response === 'True' && omdbData.imdbRating && omdbData.imdbRating !== 'N/A') {
                        detailData.vote_average = parseFloat(omdbData.imdbRating);
                        showToast('امتیاز IMDb با موفقیت دریافت و جایگزین شد.', { type: 'success' });
                    } else {
                        showToast('امتیاز IMDb در OMDb موجود نیست. امتیاز TMDB استفاده شد.', { type: 'warning' });
                    }
                } catch {
                    showToast('خطا در ارتباط با OMDb. امتیاز TMDB استفاده شد.', { type: 'warning' });
                }
            }
        }

        // مرحله ۴: پر کردن فرم
        populateFormWithData(detailData, 'tmdb', mediaType);
        checkDuplicateSimple();

        showToast(`اطلاعات «${detailData.title || detailData.name}» با موفقیت از TMDB دریافت شد.`, { type: 'success' });

    } catch (error) {
        console.error(error);
        if (window.EB) window.EB.capture(error, 'fetchTmdbData');
        const detail = error && error.tmdbStatus ? error.message : 'اتصال اینترنت یا VPN و کلید API را بررسی کنید.';
        showToast(`خطا در ارتباط با TMDB:\n${detail}`, { type: 'error' });
    } finally {
        unlockUI();
    }
}

// === تابع کمکی پر کردن فرم (نرمال‌سازی داده‌ها) - نسخه اصلاح شده 1.4.10 ===
function populateFormWithData(data, source, mediaType = null) {
    if (source === 'omdb') {
        document.getElementById('title').value = data.Title; 
        document.getElementById('year').value = parseInt(data.Year) || '';
        document.getElementById('imdbLink').value = `https://www.imdb.com/title/${data.imdbID}/`;
        document.getElementById('imdbRatingHidden').value = data.imdbRating; 
        document.getElementById('runtimeHidden').value = parseInt(data.Runtime) || 0;
        document.getElementById('directorHidden').value = data.Director;
        document.getElementById('actorsHidden').value = data.Actors;
        
        const fullSizePoster = (data.Poster && data.Poster !== 'N/A') ? data.Poster.replace(/_S[XY]\d+.*\./, '.') : '';
        document.getElementById('posterHidden').value = fullSizePoster;
        document.getElementById('totalSeasonsHidden').value = data.totalSeasons || 0;
        document.getElementById('totalEpisodesHidden').value = 0; 
        document.getElementById('countryHidden').value = normalizeCountries(data.Country);
        document.getElementById('imdbIdHidden').value = data.imdbID;

        if (data.Type === 'series') document.getElementById('typeSeries').checked = true;
        else document.getElementById('typeMovie').checked = true;
        
        // 🔧 Fix (Robustness): در برخی پاسخ‌های OMDb فیلد Genre ممکن است اصلاً وجود نداشته باشد
        // (undefined)؛ فراخوانی مستقیم .split روی آن باعث TypeError و شکست کل پر کردن فرم می‌شود.
        mapGenres((data.Genre && data.Genre !== 'N/A') ? data.Genre.split(', ') : []);
    } 
    else if (source === 'tmdb') {
        const title = data.title || data.name; 
        const releaseDate = data.release_date || data.first_air_date || '';
        const year = releaseDate ? parseInt(releaseDate.substring(0, 4)) : '';
        const imdbId = data.external_ids ? data.external_ids.imdb_id : '';
        const runtime = data.runtime || (data.episode_run_time ? data.episode_run_time[0] : 0) || 0;
        
        let director = 'N/A';
        if (data.created_by && data.created_by.length > 0) {
            director = data.created_by.map(c => c.name).join(', ');
        } else if (data.credits && data.credits.crew) {
            const dirObj = data.credits.crew.find(c => c.job === 'Director');
            if (dirObj) director = dirObj.name;
        }

        let actors = 'N/A';
        if (data.credits && data.credits.cast) {
            actors = data.credits.cast.slice(0, 10).map(c => c.name).join(', ');
        }

        const poster = data.poster_path ? `https://image.tmdb.org/t/p/w780${data.poster_path}` : '';
        
        const totalSeasons = data.number_of_seasons || 0;
        const totalEpisodes = data.number_of_episodes || 0;

        let countryRaw = 'N/A';
        if (data.production_countries && data.production_countries.length > 0) {
            countryRaw = data.production_countries.map(c => c.name).join(', ');
        } else if (data.origin_country && data.origin_country.length > 0) {
            countryRaw = data.origin_country.join(', ');
        }
        document.getElementById('countryHidden').value = normalizeCountries(countryRaw);

        document.getElementById('title').value = title;
        document.getElementById('year').value = year;
        if (imdbId) document.getElementById('imdbLink').value = `https://www.imdb.com/title/${imdbId}/`;
        
        document.getElementById('imdbRatingHidden').value = (data.vote_average !== undefined && data.vote_average !== null) ? data.vote_average : ''; 
        document.getElementById('runtimeHidden').value = runtime;
        document.getElementById('directorHidden').value = director;
        document.getElementById('actorsHidden').value = actors;
        document.getElementById('posterHidden').value = poster;
        document.getElementById('totalSeasonsHidden').value = totalSeasons;
        document.getElementById('totalEpisodesHidden').value = totalEpisodes;
        document.getElementById('imdbIdHidden').value = imdbId; 

        if (mediaType === 'tv') document.getElementById('typeSeries').checked = true;
        else document.getElementById('typeMovie').checked = true;

        if (data.genres) {
            mapGenres(data.genres.map(g => g.name)); 
        }
    }

    document.querySelector('input[name="type"]:checked').dispatchEvent(new Event('change'));
}

function mapGenres(apiGenres) {
    const checkboxes = document.querySelectorAll('#genreCheckboxes input[type="checkbox"]');
    checkboxes.forEach(cb => cb.checked = false); 
    apiGenres.forEach(genreName => {
        if (genreMap[genreName]) {
            const target = document.querySelector(`#genreCheckboxes input[value="${genreName}"]`);
            if (target) target.checked = true;
        } else {
             // 🔧 Fix#9: optional chaining — جلوگیری از TypeError اگر checkbox وجود نداشت
             const sciFiInput = document.querySelector('input[value="Sci-Fi"]');
             if (sciFiInput && genreName === 'Science Fiction') sciFiInput.checked = true;
        }
    });
}

// ===== 18. فرم ثبت: ارسال و رویدادها (Entry form submit) =====
const form = document.getElementById('entryForm');
form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (window.WatchArchiveSingleTab && !window.WatchArchiveSingleTab.isActive()) return;
    const type = document.querySelector('input[name="type"]:checked').value;
    const status = document.querySelector('input[name="status"]:checked').value;
    const title = document.getElementById('title').value.trim();
    const year = document.getElementById('year').value;
    const notes = document.getElementById('notes').value.trim();
    const imdbLinkRaw = document.getElementById('imdbLink').value.trim();
    const parsedImdbLink = _parseImdbLinkInput(imdbLinkRaw);
    const imdbLink = parsedImdbLink.link;
    const imdbID = document.getElementById('imdbIdHidden').value || parsedImdbLink.imdbID;
    
    const imdbRating = document.getElementById('imdbRatingHidden').value;
    const runtime = document.getElementById('runtimeHidden').value;
    const director = document.getElementById('directorHidden').value;
    const actors = document.getElementById('actorsHidden').value;
    const poster = document.getElementById('posterHidden').value;

    const selectedGenres = Array.from(document.querySelectorAll('#genreCheckboxes input[name="genres"]:checked')).map(cb => cb.value);
    const rating = (status === 'watched') ? document.getElementById('rating').value : null;
    const watchedTo = (type === 'series' && status === 'watched') ? document.getElementById('watched_to').value : null;

    let isDuplicate = false;
    if (imdbID) {
        if (mediaLibrary.some(m => m.imdbID === imdbID && !m.isTrashed)) isDuplicate = true;
    }
    if (!isDuplicate && title && year) {
        if (mediaLibrary.some(m => normalizeString(m.title) === normalizeString(title) && m.year == year && !m.isTrashed)) isDuplicate = true;
    }

    if (isDuplicate) {
        const confirmAdd = await showCustomConfirm(
            `این اثر قبلاً در آرشیو ثبت شده است:\n\n«${title} (${year})»\n\nاگر ادامه دهید، یک مورد تکراری ایجاد می‌شود.\nآیا مایل هستید ادامه دهید؟`,
            'اخطار: آیتم تکراری'
        );

        if (!confirmAdd) {
            showToast('عملیات ثبت لغو شد.\nهیچ تغییری در آرشیو ایجاد نشد.', { type: 'info' });
            return;
        }
    }

    const apiTotalSeasons = document.getElementById('totalSeasonsHidden').value;
    const newItem = {
        totalEpisodes: parseInt(document.getElementById('totalEpisodesHidden').value) || 0,
        apiTotalSeasons: parseInt(apiTotalSeasons) || 0,
        country: document.getElementById('countryHidden').value || 'N/A',
        dateAdded: new Date().toISOString(),
        lastUpdated: new Date().toISOString(),
        type, status, title, year,
        myRating: rating !== '' && rating !== null ? parseFloat(rating) : null,
        notes, genres: selectedGenres,
        imdbLink, watchedTo,
        reWatch: false,
        imdbRating: (imdbRating !== '' && imdbRating !== null && imdbRating !== undefined) ? imdbRating : null,
        posterUrl: poster || null,
        runtime: parseInt(runtime) || 0,
        director: director || null,
        actors: actors || null,
        imdbID: imdbID || null,
        collectionIds: [] 
    };

    const saved = await saveData(newItem);
    if (!saved) return;

    showToast(`«${title}» با موفقیت به آرشیو اضافه شد.\nوضعیت: ${status === 'watched' ? 'تماشا شده' : 'لیست تماشا'}`, { type: 'success' });

    form.reset();
    ['imdbRatingHidden', 'runtimeHidden', 'directorHidden', 'actorsHidden', 'posterHidden', 'imdbIdHidden', 'totalSeasonsHidden'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('titleSuggestions').style.display = 'none'; 
    const noteSugg = document.getElementById('noteSuggestions');
    if (noteSugg) noteSugg.style.display = 'none';
    
    document.querySelector('input[name="type"][value="movie"]').checked = true;
    document.querySelector('input[name="status"][value="watched"]').checked = true;
    document.getElementById('title').focus();
    setupFormListeners();
});

// ===== 19. پنجره‌بندی لیست‌ها (List windowing) =====
function setupInfiniteScroll() {
    const listIds = ['movieList', 'seriesList', 'rewatchList', 'unwatchedList', 'collectionItemsList'];
    
    // یک متغیر برای جلوگیری از اجرای همزمان (Debounce)
    let isFetching = false;

    // ۱. هندل کردن اسکرول داخلی ستون‌ها
    listIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('scroll', () => {
                if (isFetching) return;
                if (Math.ceil(el.scrollTop + el.clientHeight) >= el.scrollHeight - 300) {
                    isFetching = true;
                    triggerLoadForId(id);
                    setTimeout(() => { isFetching = false; }, 200); // 200ms مکث برای جلوگیری از لود رگباری
                }
            });
        }
    });

    // ۲. هندل کردن اسکرول کل صفحه (موبایل)
    window.addEventListener('scroll', () => {
        if (isFetching) return;
        if ((window.innerHeight + window.scrollY) >= document.body.offsetHeight - 300) {
            
            const activeTab = document.querySelector('.tab-button.active')?.getAttribute('data-tab');
            isFetching = true;

            if (activeTab === 'watched') {
                triggerLoadForId('movieList');
                triggerLoadForId('seriesList');
            } 
            else if (activeTab === 'watchlist') {
                const newSeasonContainer = document.getElementById('newSeasonQueueList');
                if (newSeasonContainer && newSeasonContainer.style.display === 'none') {
                    triggerLoadForId('rewatchList');
                    triggerLoadForId('unwatchedList');
                }
            }
            else if (activeTab === 'collections') {
                triggerLoadForId('collectionItemsList');
            }

            setTimeout(() => { isFetching = false; }, 200);
        }
    });
}

// تابع کمکی برای تشخیص نوع لیست از روی ID
function triggerLoadForId(id) {
    let type = '';
    if(id === 'movieList') type = 'movie';
    else if(id === 'seriesList') type = 'series';
    else if(id === 'rewatchList') type = 'rewatch';
    else if(id === 'unwatchedList') type = 'unwatched';
    else if(id === 'collectionItemsList') type = 'collection';
    
    if(type) loadNextBatch(type);
}

// 🆕 Fase 4: پاکسازی کامل ردیابی windowing برای یک نوع لیست.
// باید دقیقاً همان لحظه‌ای صدا زده شود که DOM آن لیست پاک می‌شود (indices.X = 0)،
// وگرنه observer به المان‌های حذف‌شده‌ی قدیمی گره خورده می‌ماند (نشتی حافظه).
function _clearBatchTracking(type) {
    if (_windowingObserver) {
        (_renderedBatches[type] || []).forEach(b => {
            if (b.wrapperEl) _windowingObserver.unobserve(b.wrapperEl);
        });
    }
    _renderedBatches[type] = [];
}

// 🆕 Fase 4: جمع کردن یک دسته — کارت‌های سنگین (پوستر، دکمه‌ها) با یک اسپیسر هم‌ارتفاع
// جایگزین می‌شوند تا موقعیت اسکرول و ارتفاع کل لیست دقیقاً همان بماند، ولی نودهای DOM سبک شوند.
function collapseBatch(batchMeta) {
    if (!batchMeta.expanded || !batchMeta.wrapperEl || !batchMeta.wrapperEl.isConnected) return;
    const h = batchMeta.wrapperEl.offsetHeight;
    if (h > 0) batchMeta.wrapperEl.style.height = h + 'px';
    batchMeta.wrapperEl.style.overflow = 'hidden';
    batchMeta.wrapperEl.innerHTML = '';
    batchMeta.wrapperEl.classList.add('batch-collapsed');
    batchMeta.expanded = false;
}

// 🆕 Fase 4: بازسازی یک دسته‌ی جمع‌شده وقتی کاربر با اسکرول (به بالا یا پایین) دوباره
// بهش نزدیک می‌شود. دقیقاً همان منطق ساخت کارت loadNextBatch را تکرار می‌کند تا هیچ
// رفتاری (isWatchlist / isCollectionItem / انتخاب‌شده‌بودن چک‌باکس bulk) فرق نکند —
// چک‌باکس bulk خودش از selectedItems (RAM) خوانده می‌شود، پس نیازی به ذخیره‌ی جدا نیست.
function expandBatch(batchMeta) {
    if (batchMeta.expanded || !batchMeta.wrapperEl || !batchMeta.wrapperEl.isConnected) return;
    const items = batchMeta.sourceData.slice(batchMeta.startIdx, batchMeta.endIdx);
    const fragment = document.createDocumentFragment();
    items.forEach(item => {
        let isWatchlist = (batchMeta.type === 'rewatch' || batchMeta.type === 'unwatched');
        let isCollectionItem = false;
        if (batchMeta.type === 'collection') {
            isWatchlist = (item.status === 'watchlist');
            isCollectionItem = true;
        }
        fragment.appendChild(_safeRenderItemCard(item, isWatchlist, isCollectionItem));
    });
    batchMeta.wrapperEl.innerHTML = '';
    batchMeta.wrapperEl.appendChild(fragment);
    batchMeta.wrapperEl.style.height = '';
    batchMeta.wrapperEl.style.overflow = '';
    batchMeta.wrapperEl.classList.remove('batch-collapsed');
    batchMeta.expanded = true;
}

// 🆕 Fase 4: یک IntersectionObserver مشترک با rootMargin بزرگ (~۱۲۰۰px). وقتی یک
// batch-frame (باز یا جمع‌شده) از این فاصله‌ی امن دور یا نزدیک می‌شود واکنش نشان می‌دهد:
// دور شدن → جمع می‌شود (اگر باز بود) | نزدیک شدن → بازسازی می‌شود (اگر جمع بود).
// همین یک observer هر دو جهت اسکرول (به پایین و به بالا) را پوشش می‌دهد.
function _getWindowingObserver() {
    if (_windowingObserver) return _windowingObserver;
    _windowingObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            const el = entry.target;
            const type = el.dataset.batchType;
            if (!type || !_renderedBatches[type]) return;
            const meta = _renderedBatches[type].find(b => b.wrapperEl === el);
            if (!meta) return;
            if (entry.isIntersecting && !meta.expanded) {
                expandBatch(meta);
            } else if (!entry.isIntersecting && meta.expanded) {
                collapseBatch(meta);
            }
        });
    }, { rootMargin: '1200px 0px 1200px 0px' });
    return _windowingObserver;
}

function _safeRenderItemCard(item, isWatchlist, isCollectionItem) {
    try {
        return renderItemCard(item, isWatchlist, isCollectionItem);
    } catch (err) { if (window.EB) window.EB.capture(err, '_safeRenderItemCard');
        console.error(`renderItemCard failed for item ${item && item.id}:`, err);
        const fallback = document.createElement('div');
        fallback.id = `media-card-${item ? item.id : ''}`;
        fallback.className = 'item-card';
        fallback.style.cssText = 'padding:var(--space-4); color:var(--danger); border:1px solid var(--danger);';
        fallback.textContent = `⚠️ خطا در نمایش «${(item && item.title) || 'این آیتم'}» — جزئیات در پنل خطا (دکمه‌ی بالای صفحه).`;
        return fallback;
    }
}

function loadNextBatch(type) {
    let sourceData, containerId;
    
    // تعیین منبع داده بر اساس نوع لیست
    if(type === 'movie') { sourceData = filteredMovies; containerId = 'movieList'; }
    else if(type === 'series') { sourceData = filteredSeries; containerId = 'seriesList'; }
    else if(type === 'rewatch') { sourceData = filteredRewatch; containerId = 'rewatchList'; }
    else if(type === 'unwatched') { sourceData = filteredUnwatched; containerId = 'unwatchedList'; }
    else if(type === 'collection') { sourceData = filteredCollectionItems; containerId = 'collectionItemsList'; }
    else return; // اگر نوع ناشناخته بود، کاری نکن

    const currentIndex = indices[type];
    if(currentIndex >= sourceData.length) return;

    const batchSize = parseInt(appSettings.batchSize) || 40;

    const nextBatch = sourceData.slice(currentIndex, currentIndex + batchSize);
    const container = document.getElementById(containerId);

    // استفاده از DocumentFragment برای افزایش سرعت لود و جلوگیری از پرش صفحه
    const fragment = document.createDocumentFragment();

    nextBatch.forEach(item => {
        let isWatchlist = (type === 'rewatch' || type === 'unwatched');
        let isCollectionItem = false;
        if (type === 'collection') {
            isWatchlist = (item.status === 'watchlist');
            isCollectionItem = true; // تشخیص اینکه داخل تب کالکشن هستیم
        }
        // ساخت کارت با تابع اصلاح‌شده (که عکس‌ها را درست لود می‌کند)
        fragment.appendChild(_safeRenderItemCard(item, isWatchlist, isCollectionItem));
    });

    if (!WINDOWING_ENABLED) {
        // رفتار اصلی، بدون هیچ windowing — همان چیزی که قبل از فاز ۴ بود
        container.appendChild(fragment);
        indices[type] += batchSize;
        return;
    }

    // 🆕 Fase 4: هر بچ داخل یک wrapper قرار می‌گیرد تا بعداً بشود جمع (collapse) یا
    // بازسازی (expand) کرد. یک <div> ساده بدون استایل خاص، پس هیچ اثر بصری‌ای ندارد
    // و چون هیچ‌جای CSS/JS از فرزند-مستقیم‌بودن کارت‌ها استفاده نمی‌کند (بررسی شد)، امن است.
    const wrapper = document.createElement('div');
    wrapper.className = 'batch-frame';
    wrapper.dataset.batchType = type;
    wrapper.appendChild(fragment);
    container.appendChild(wrapper);
    indices[type] += batchSize;

    const batchMeta = {
        type, startIdx: currentIndex, endIdx: currentIndex + nextBatch.length,
        sourceData, wrapperEl: wrapper, expanded: true
    };
    _renderedBatches[type].push(batchMeta);
    _getWindowingObserver().observe(wrapper);

    // سقف هم‌زمان: اگر بیش از MAX_EXPANDED_BATCHES دسته‌ی باز داریم، قدیمی‌ترین‌ها را جمع کن.
    // این چک synchronous و بلافاصله بعد از هر لود اجرا می‌شود — نقطه‌ی حیاتی‌اش حلقه‌ی
    // while در jumpToItem است (ممکن است loadNextBatch را ده‌ها بار پشت‌سرهم صدا بزند)؛
    // چون IntersectionObserver خودش async است، بدون این چک synchronous، یک jump عمیق
    // می‌توانست پیش از رسیدن نوبت observer هزاران کارت هم‌زمان در DOM بسازد.
    const expandedList = _renderedBatches[type].filter(b => b.expanded);
    if (expandedList.length > MAX_EXPANDED_BATCHES) {
        expandedList.slice(0, expandedList.length - MAX_EXPANDED_BATCHES).forEach(collapseBatch);
    }
}



// ===== 20. بک‌آپ و ایمپورت (Backup & import) =====
// === توابع مدیریت داده: بک‌آپ، ایمپورت، آپدیت پس‌زمینه، مرتب‌سازی ===
window.exportData = async () => {
    const allData = Array.isArray(mediaLibrary) ? mediaLibrary : [];
    const collections = Array.isArray(collectionsLibrary) ? collectionsLibrary : [];
    const actorsData = Array.isArray(actorsLibrary) ? actorsLibrary : [];

    const exportObj = {
        appVersion: APP_VERSION,
        version: DB_VERSION,
        date: new Date().toISOString(),
        // === Checksum برای تضمین یکپارچگی فایل بک‌آپ ===
        checksum: {
            mediaCount: allData.length,
            collectionsCount: collections.length,
            actorsCount: actorsData.length
        },
        media: allData,
        collections: collections,
        actors: actorsData,
        // 🔧 v4.17.1 (باگ ۱۴): صف تماشا هم در بک‌آپ کامل نوشته می‌شود (آرایهٔ شناسه به ترتیب اولویت).
        // هنگام ایمپورت، executeImport همین شناسه‌های قدیم را به شناسه‌های جدید Dexie نگاشت می‌کند.
        watchQueue: Array.isArray(appSettings.watchQueue) ? appSettings.watchQueue.slice() : []
    };

    const dataStr = JSON.stringify(exportObj, null, 2);
    const blob = new Blob([dataStr], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = `MyArchive_Backup_${new Date().toISOString().slice(0,10)}.json`;
    link.click();

    // 🔧 Fix v1.9.3: revokeObjectURL اضافه شد — بدون این، Object URL تا پایان عمر
    // document در حافظه باقی می‌ماند. هر بک‌آپ یک memory leak ایجاد می‌کرد.
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    hasUnsavedChanges = false;
    localStorage.setItem('lastBackupDate', new Date().toISOString());
    if (typeof refreshSettingsLive === 'function') refreshSettingsLive(); // 🆕 v4.8.0
    dismissBackupAlert();
};

// === اعتبارسنجی و نرمال‌سازی بک‌آپ (D-01/D-09): پیش از هر clear ===
function _isPlainObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function _backupInvalid(section, index, message) {
    throw new Error(`فرمت فایل صحیح نیست: ${section}[${index}] — ${message}`);
}

const _BACKUP_DEFAULT_TITLE = '«بدون عنوان»';
const _BACKUP_DEFAULT_NAME = '«بدون نام»';
let _backupRecordRepaired = false;
let _backupRepairContext = null;
function _backupRepairValue(value) {
    if (value === undefined) return null;
    if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return value;
    try { return JSON.stringify(value); } catch (e) { return String(value); }
}
function _markBackupRepair(field, oldValue, newValue) {
    _backupRecordRepaired = true;
    if (_backupRepairContext && field) {
        _backupRepairContext.entries.push({
            field: field,
            oldValue: _backupRepairValue(oldValue),
            newValue: _backupRepairValue(newValue)
        });
    }
}

function _normalizeBackupText(value, section, index, field, { required = false, trim = false, fallback = '' } = {}) {
    let text = '';
    if (typeof value === 'string') text = value;
    else if (typeof value === 'number' && Number.isFinite(value)) text = String(value);
    else if (typeof value === 'boolean') text = String(value);
    else if (value !== undefined && value !== null) _markBackupRepair(field, value, '');
    if (trim) text = text.trim();
    if (required && !text.trim()) {
        const next = fallback || _BACKUP_DEFAULT_TITLE;
        _markBackupRepair(field, value, next);
        return next;
    }
    return text;
}

function _normalizeBackupId(value, section, index, field, { required = false } = {}) {
    if (value === undefined || value === null || value === '') return null;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim()) return value.trim();
    _markBackupRepair(field, value, null);
    return null;
}

function _normalizeBackupIdList(value, section, index, field) {
    if (value === undefined || value === null || value === '') return [];
    if (!Array.isArray(value)) {
        _markBackupRepair(field, value, []);
        return [];
    }
    const seen = new Set();
    const result = [];
    value.forEach(entry => {
        let normalized;
        if (typeof entry === 'number' && Number.isFinite(entry)) normalized = entry;
        else if (typeof entry === 'string' && entry.trim()) normalized = entry.trim();
        else { _markBackupRepair(field, entry, null); return; }
        const key = `${typeof normalized}:${normalized}`;
        if (!seen.has(key)) { seen.add(key); result.push(normalized); }
    });
    return result;
}

function _normalizeBackupInteger(value, section, index, field, { fallback = 0, min = -Infinity } = {}) {
    if (value === undefined || value === null) return fallback;
    if (typeof value === 'string' && value.trim() === '') return fallback;
    let n;
    if (typeof value === 'number') n = Number.isFinite(value) ? Math.trunc(value) : NaN;
    else if (typeof value === 'string') n = parseInt(value.trim(), 10);
    else n = NaN;
    if (!Number.isFinite(n)) { _markBackupRepair(field, value, fallback); return fallback; }
    if (n < min) { _markBackupRepair(field, value, fallback); return fallback; }
    if (typeof value === 'number' && !Number.isInteger(value)) _markBackupRepair(field, value, n);
    return n;
}

function _normalizeBackupOptionalInteger(value, section, index, field) {
    if (value === undefined || value === null || value === '' ||
        (typeof value === 'string' && value.trim() === '')) return null;
    return _normalizeBackupInteger(value, section, index, field, { fallback: 0 });
}

function _normalizeBackupRating(value, section, index, field) {
    if (value === undefined || value === null || value === '' || value === 'N/A') return null;
    let n;
    if (typeof value === 'number') n = value;
    else if (typeof value === 'string') {
        const text = value.trim();
        if (!text || /^n\/a$/i.test(text)) return null;
        n = parseFloat(text);
    } else {
        _markBackupRepair(field, value, null);
        return null;
    }
    if (!Number.isFinite(n)) { _markBackupRepair(field, value, null); return null; }
    return (n < 0 || n > 10) ? null : n;
}

function _normalizeBackupBool(value, section, index, field, fallback = false) {
    if (value === undefined || value === null) return fallback;
    if (typeof value === 'boolean') return value;
    if (value === 0 || value === 1) return value === 1;
    if (typeof value === 'string') {
        const text = value.trim().toLowerCase();
        if (text === 'true') return true;
        if (text === 'false') return false;
    }
    _markBackupRepair(field, value, fallback);
    return fallback;
}

function _normalizeBackupDate(value, section, index, field) {
    if (value === undefined || value === null || value === '') return undefined;
    const d = new Date(value);
    if (isNaN(d.getTime())) { _markBackupRepair(field, value, null); return undefined; }
    return d.toISOString();
}

function _normalizeBackupDeletedAt(value, section, index) {
    if (value === undefined || value === null || value === '') return undefined;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    const d = new Date(value);
    if (isNaN(d.getTime())) { _markBackupRepair('deletedAt', value, null); return undefined; }
    return d.getTime();
}

function _normalizeBackupGenres(value, section, index) {
    if (value === undefined || value === null || value === '') return [];
    let list;
    if (typeof value === 'string') list = value.split(',');
    else if (Array.isArray(value)) list = value;
    else { _markBackupRepair('genres', value, []); return []; }
    const result = [];
    list.forEach(genre => {
        if (typeof genre === 'string' || typeof genre === 'number') {
            const text = String(genre).trim();
            if (text) result.push(text);
        } else {
            _markBackupRepair('genres', genre, null);
        }
    });
    return result;
}

function _normalizeBackupMediaType(value) {
    if (value === undefined || value === null || value === '') return 'movie';
    const lower = String(value).trim().toLowerCase();
    let mapped = 'movie';
    if (lower === 'series' || lower === 'tv') mapped = 'series';
    if (value !== mapped) _markBackupRepair('type', value, mapped);
    return mapped;
}

function _normalizeBackupStatus(value) {
    if (value === undefined || value === null || value === '') return 'watched';
    const lower = String(value).trim().toLowerCase();
    let mapped = 'watchlist';
    if (lower === 'watched') mapped = 'watched';
    if (value !== mapped) _markBackupRepair('status', value, mapped);
    return mapped;
}

function _normalizeBackupFilmMediaType(value, fieldPrefix = '') {
    if (value === undefined || value === null || value === '') return 'movie';
    const lower = String(value).trim().toLowerCase();
    let mapped = 'movie';
    if (lower === 'tv' || lower === 'series') mapped = 'tv';
    if (value !== mapped) _markBackupRepair(fieldPrefix + 'mediaType', value, mapped);
    return mapped;
}

function _normalizeBackupActorTmdbId(value, fieldPrefix = '') {
    if (value === undefined || value === null || value === '') {
        _markBackupRepair(fieldPrefix + 'tmdbId', value, 0);
        return 0;
    }
    let n;
    if (typeof value === 'number') n = Number.isFinite(value) ? Math.trunc(value) : NaN;
    else if (typeof value === 'string') n = Number(value.trim());
    else n = NaN;
    if (!Number.isFinite(n)) { _markBackupRepair(fieldPrefix + 'tmdbId', value, 0); return 0; }
    if (typeof value === 'number' && !Number.isInteger(value)) _markBackupRepair(fieldPrefix + 'tmdbId', value, n);
    return n;
}

function _normalizeBackupMedia(item, index) {
    if (!_isPlainObject(item)) _backupInvalid('media', index, 'رکورد باید آبجکت باشد');
    const out = { ...item };
    out.title = _normalizeBackupText(item.title, 'media', index, 'title', { required: true, trim: true, fallback: _BACKUP_DEFAULT_TITLE });
    if (item.id !== undefined && item.id !== null) {
        const id = _normalizeBackupId(item.id, 'media', index, 'id');
        if (id !== null) out.id = id; else delete out.id;
    }

    out.type = _normalizeBackupMediaType(item.type);
    out.status = _normalizeBackupStatus(item.status);

    out.year = _normalizeBackupInteger(item.year, 'media', index, 'year', { fallback: 0 });
    out.runtime = _normalizeBackupInteger(item.runtime, 'media', index, 'runtime', { fallback: 0, min: 0 });
    out.apiTotalSeasons = _normalizeBackupInteger(item.apiTotalSeasons, 'media', index, 'apiTotalSeasons', { fallback: 0, min: 0 });
    out.totalEpisodes = _normalizeBackupInteger(item.totalEpisodes, 'media', index, 'totalEpisodes', { fallback: 0, min: 0 });
    out.myRating = _normalizeBackupRating(item.myRating, 'media', index, 'myRating');
    out.imdbRating = _normalizeBackupRating(item.imdbRating, 'media', index, 'imdbRating');
    out.genres = _normalizeBackupGenres(item.genres, 'media', index);
    out.collectionIds = _normalizeBackupIdList(item.collectionIds, 'media', index, 'collectionIds');
    out.isTrashed = _normalizeBackupBool(item.isTrashed, 'media', index, 'isTrashed', false);
    out.isNewSeasonQueue = _normalizeBackupBool(item.isNewSeasonQueue, 'media', index, 'isNewSeasonQueue', false);
    out.reWatch = _normalizeBackupBool(item.reWatch, 'media', index, 'reWatch', false);
    out.ignoreUpdates = _normalizeBackupBool(item.ignoreUpdates, 'media', index, 'ignoreUpdates', false);

    ['notes', 'director', 'actors', 'country', 'imdbID', 'imdbLink', 'posterUrl'].forEach(field => {
        out[field] = _normalizeBackupText(item[field], 'media', index, field);
    });
    if (item.watchedTo === undefined || item.watchedTo === null || item.watchedTo === '') out.watchedTo = null;
    else out.watchedTo = _normalizeBackupText(item.watchedTo, 'media', index, 'watchedTo', { trim: true }) || null;

    const deletedAt = _normalizeBackupDeletedAt(item.deletedAt, 'media', index);
    if (deletedAt !== undefined) out.deletedAt = deletedAt; else delete out.deletedAt;
    ['dateAdded', 'lastUpdated', 'lastUpdateFailedAt'].forEach(field => {
        const normalized = _normalizeBackupDate(item[field], 'media', index, field);
        if (normalized !== undefined) out[field] = normalized; else delete out[field];
    });
    if (item.updateFailCount !== undefined && item.updateFailCount !== null) {
        out.updateFailCount = _normalizeBackupInteger(item.updateFailCount, 'media', index, 'updateFailCount', { fallback: 0, min: 0 });
    }
    return out;
}

function _normalizeBackupCollection(col, index) {
    if (!_isPlainObject(col)) _backupInvalid('collections', index, 'رکورد باید آبجکت باشد');
    const out = { ...col };
    out.name = _normalizeBackupText(col.name, 'collections', index, 'name', { required: true, trim: true, fallback: _BACKUP_DEFAULT_NAME });
    if (col.id !== undefined && col.id !== null) {
        const id = _normalizeBackupId(col.id, 'collections', index, 'id');
        if (id !== null) out.id = id; else delete out.id;
    }
    const createdDate = _normalizeBackupDate(col.createdDate, 'collections', index, 'createdDate');
    if (createdDate !== undefined) out.createdDate = createdDate; else delete out.createdDate;
    return out;
}

function _normalizeBackupFilm(film, index, fieldPrefix = '') {
    if (!_isPlainObject(film)) _backupInvalid('actors.filmography', index, 'آیتم باید آبجکت باشد');
    const out = { ...film };
    out.title = _normalizeBackupText(film.title, 'actors.filmography', index, fieldPrefix + 'title', { required: true, trim: true, fallback: _BACKUP_DEFAULT_TITLE });
    out.originalTitle = _normalizeBackupText(film.originalTitle, 'actors.filmography', index, fieldPrefix + 'originalTitle');
    out.mediaType = _normalizeBackupFilmMediaType(film.mediaType, fieldPrefix);
    const tmdbId = _normalizeBackupOptionalInteger(film.tmdbId, 'actors.filmography', index, fieldPrefix + 'tmdbId');
    out.tmdbId = tmdbId;
    out.year = _normalizeBackupOptionalInteger(film.year, 'actors.filmography', index, fieldPrefix + 'year');
    out.character = _normalizeBackupText(film.character, 'actors.filmography', index, fieldPrefix + 'character');
    const voteAverage = film.voteAverage === undefined || film.voteAverage === null || film.voteAverage === '' ? 0 : film.voteAverage;
    out.voteAverage = _normalizeBackupRating(voteAverage, 'actors.filmography', index, fieldPrefix + 'voteAverage') ?? 0;
    out.voteCount = _normalizeBackupInteger(film.voteCount, 'actors.filmography', index, fieldPrefix + 'voteCount', { fallback: 0, min: 0 });
    out.posterPath = _normalizeBackupText(film.posterPath, 'actors.filmography', index, fieldPrefix + 'posterPath');
    out.imdbId = _normalizeBackupText(film.imdbId, 'actors.filmography', index, fieldPrefix + 'imdbId') || null;
    return out;
}

function _normalizeBackupActor(actor, index) {
    if (!_isPlainObject(actor)) _backupInvalid('actors', index, 'رکورد باید آبجکت باشد');
    const out = { ...actor };
    out.name = _normalizeBackupText(actor.name, 'actors', index, 'name', { required: true, trim: true, fallback: _BACKUP_DEFAULT_NAME });
    out.tmdbId = _normalizeBackupActorTmdbId(actor.tmdbId);
    if (actor.id !== undefined && actor.id !== null) {
        const id = _normalizeBackupId(actor.id, 'actors', index, 'id');
        if (id !== null) out.id = id; else delete out.id;
    }

    const rawGender = actor.gender;
    if (rawGender === 1 || rawGender === '1') out.gender = 'female';
    else if (rawGender === 2 || rawGender === '2') out.gender = 'male';
    else if (rawGender === 'female' || rawGender === 'male' || rawGender === 'unknown') out.gender = rawGender;
    else out.gender = 'unknown';

    ['photoUrl', 'biography', 'birthday', 'placeOfBirth', 'imdbId'].forEach(field => {
        out[field] = _normalizeBackupText(actor[field], 'actors', index, field);
    });
    if (actor.filmography === undefined || actor.filmography === null) out.filmography = [];
    else if (!Array.isArray(actor.filmography)) _backupInvalid('actors', index, 'فیلد «filmography» باید آرایه باشد');
    else out.filmography = actor.filmography.map((film, i) => _normalizeBackupFilm(film, i, `filmography[${i}].`));

    ['addedDate', 'lastRefreshed', 'lastRefreshFailedAt'].forEach(field => {
        const normalized = _normalizeBackupDate(actor[field], 'actors', index, field);
        if (normalized !== undefined) out[field] = normalized; else delete out[field];
    });
    if (actor.refreshFailCount !== undefined && actor.refreshFailCount !== null) {
        out.refreshFailCount = _normalizeBackupInteger(actor.refreshFailCount, 'actors', index, 'refreshFailCount', { fallback: 0, min: 0 });
    }
    return out;
}

function _validateImportChecksum(checksum, media, collections, actors) {
    if (checksum === undefined || checksum === null) return;
    if (!_isPlainObject(checksum)) throw new Error('فرمت فایل صحیح نیست: بخش checksum باید آبجکت باشد');
    const checks = [
        ['mediaCount', media.length, 'media'],
        ['collectionsCount', collections.length, 'collections'],
        ['actorsCount', actors.length, 'actors']
    ];
    checks.forEach(([key, actual, label]) => {
        if (checksum[key] === undefined) return; // بک‌آپ‌های قدیمی‌تر ممکن است همهٔ شمارنده‌ها را نداشته باشند
        const expected = Number(checksum[key]);
        if (!Number.isInteger(expected)) throw new Error(`فایل ناقص یا دستکاری‌شده است: شمارندهٔ «${key}» نامعتبر است`);
        if (expected !== actual) {
            throw new Error(`فایل ناقص یا دستکاری‌شده است. تعداد مورد انتظار در «${label}»: ${expected}، تعداد موجود: ${actual}`);
        }
    });
}

function _prepareImportPayload(data) {
    if (!_isPlainObject(data)) throw new Error('فرمت فایل صحیح نیست');
    if (data.media === undefined) throw new Error('فرمت فایل صحیح نیست: بخش «media» وجود ندارد');
    const rawCollections = data.collections === undefined ? [] : data.collections;
    const rawMedia = data.media;
    const rawActors = data.actors === undefined ? [] : data.actors;
    if (!Array.isArray(rawCollections)) throw new Error('فرمت فایل صحیح نیست: بخش «collections» باید آرایه باشد');
    if (!Array.isArray(rawMedia)) throw new Error('فرمت فایل صحیح نیست: بخش «media» باید آرایه باشد');
    if (!Array.isArray(rawActors)) throw new Error('فرمت فایل صحیح نیست: بخش «actors» باید آرایه باشد');

    let correctedCount = 0;
    const repairs = [];
    const normalizeRecords = (list, normalizer, recordKind) => list.map((record, i) => {
        _backupRecordRepaired = false;
        const ctx = { entries: [] };
        _backupRepairContext = ctx;
        let normalized;
        try {
            normalized = normalizer(record, i);
        } finally {
            _backupRepairContext = null;
        }
        if (_backupRecordRepaired) correctedCount++;
        if (ctx.entries.length) {
            const label = recordKind === 'media' ? normalized.title : normalized.name;
            ctx.entries.forEach(entry => {
                repairs.push({
                    record: recordKind,
                    index: i,
                    title: label,
                    field: entry.field,
                    oldValue: entry.oldValue,
                    newValue: entry.newValue
                });
            });
        }
        return normalized;
    });
    const collections = normalizeRecords(rawCollections, _normalizeBackupCollection, 'collections');
    const media = normalizeRecords(rawMedia, _normalizeBackupMedia, 'media');
    const actors = normalizeRecords(rawActors, _normalizeBackupActor, 'actors');
    _backupRecordRepaired = false;
    _backupRepairContext = null;
    const watchQueue = _normalizeBackupIdList(data.watchQueue, 'backup', 0, 'watchQueue');
    _validateImportChecksum(data.checksum, media, collections, actors);

    return {
        ...data,
        media,
        collections,
        actors,
        watchQueue,
        correctedCount,
        repairs
    };
}

window.importData = (input) => {
    const file = input.files[0];
    if (!file) return;
    // 🔧 v4.17.4 (نکتهٔ ۳ ممیزی): ریست input.value تا انتخاب دوبارهٔ همان فایل هم رویداد change بدهد
    // (همان الگوی spSettingsImportFile در ui.js — بعد از نگه‌داشتن ارجاعِ file، پاک‌کردن value امن است)
    input.value = '';
    const reader = new FileReader();
    
    reader.onload = async (e) => {
        try {
            const data = JSON.parse(e.target.result);
            // ✅ اعتبارسنجی کامل (هر سه checksum و همهٔ رکوردها) پیش از نمایش منوی جایگزینی/ادغام
            const payload = _prepareImportPayload(data);
            const correctedCount = payload.correctedCount || 0;
            const repairs = Array.isArray(payload.repairs) ? payload.repairs : [];

            // نمایش منوی انتخاب به جای confirm پیش‌فرض
            showImportChoiceOverlay(
                async () => { await executeImport(payload, true, correctedCount); }, // حالت جایگزینی
                async () => { await executeImport(payload, false, correctedCount); }, // حالت ادغام
                correctedCount,
                repairs
            );
            
        } catch (err) { 
            if (window.EB) window.EB.capture(err, 'importData:fileRead');
            showToast('خطا در خواندن فایل: ' + err.message, { type: 'error' }); 
        }
    };
    reader.readAsText(file);
};

async function executeImport(data, shouldReplace, knownCorrectedCount) {
    // ✅ اعتبارسنجی/نرمال‌سازی کامل پیش از باز کردن overlay و پیش از هر clear
    let payload;
    try {
        payload = _prepareImportPayload(data);
    } catch (err) {
        if (window.EB) window.EB.capture(err, 'executeImport:validate');
        showToast('خطا در عملیات: ' + err.message, { type: 'error' });
        return false;
    }
    const correctedCount = Number.isInteger(knownCorrectedCount) ? knownCorrectedCount : (payload.correctedCount || 0);

    openOverlay('loadingOverlay'); // 🔧 v4.18.0: از موتور overlay (قبلاً style.display مستقیم)
    try {

        // 🔧 v4.17.0 (باگ ۱۲+۱۳): تشخیص تکراری با Map در O(1) (به‌جای some + normalizeString در هر مقایسه)
        // و جمع‌کردن آیتم‌های تازه در آرایه‌های موقت — RAM فقط بعد از موفقیت تراکنش (اتمیک؛ بند ۲۶ منشور)
        // 🔧 v4.17.1 (باگ ۱۴): این Map ها حالا شناسهٔ آیتم موجود را هم نگه می‌دارند تا صف تماشا به آن نگاشت شود
        const existingImdbIds = new Map();   // imdbID → شناسهٔ فعلی آیتم
        const existingTitleYears = new Map(); // «عنوان|سال» → شناسهٔ فعلی آیتم
        const colByName = new Map();
        const seenActorTmdbIds = new Set();
        if (!shouldReplace) {
            mediaLibrary.forEach(m => {
                if (m.imdbID && !existingImdbIds.has(m.imdbID)) existingImdbIds.set(m.imdbID, m.id);
                const existingKey = normalizeString(m.title) + '|' + String(m.year || '').trim();
                if (!existingTitleYears.has(existingKey)) existingTitleYears.set(existingKey, m.id);
            });
            collectionsLibrary.forEach(c => { if (!colByName.has(c.name)) colByName.set(c.name, c.id); });
            actorsLibrary.forEach(a => seenActorTmdbIds.add(a.tmdbId));
        }

        const newCollections = [], newMedia = [], newActors = [];
        const collectionIdMap = {};
        // 🔧 v4.17.1 (باگ ۱۴): نگاشت شناسهٔ قدیم → جدید آیتم‌ها (برای صف تماشا)
        const mediaIdMap = {};

        await db.transaction('rw', db.media, db.collections, db.actors, async () => {
            // ✅ پاک‌سازی داخل همان تراکنش تا با هر خطا، کل دیتابیس rollback شود
            if (shouldReplace) {
                await db.media.clear();
                await db.collections.clear();
                await db.actors.clear();
            }

            // --- ۱. بازگردانی کالکشن‌ها (قبل از فیلم‌ها) ---
            // نگاشت IDهای قدیمی به جدید برای جلوگیری از یتیم شدن فیلم‌ها
            if (payload.collections && Array.isArray(payload.collections)) {
                for (const col of payload.collections) {
                    // بررسی تکراری بودن بر اساس نام (Map — O(1))
                    const existingId = colByName.get(col.name);

                    if (existingId !== undefined) {
                        // اگر لیست با همین نام وجود داشت، نگاشت کنیم تا فیلم‌ها به این ID لینک شوند
                        collectionIdMap[col.id] = existingId;
                    } else {
                        // اگر جدید بود، اضافه کن
                        const oldColId = col.id; // 🔧 Fix#1: ذخیره ID قدیم قبل از حذف
                        const colToAdd = { ...col };
                        delete colToAdd.id;
                        const newId = await db.collections.add(colToAdd);
                        collectionIdMap[oldColId] = newId; // نگاشت صحیح ID قدیم به جدید
                        colByName.set(col.name, newId);
                        newCollections.push({ ...colToAdd, id: newId });
                    }
                }
            }

            // --- ۲. بازگردانی فیلم‌ها ---
            if (payload.media && Array.isArray(payload.media)) {
                for (const item of payload.media) {
                    // کلید عنوان/سال: سال خالی/۰/null یکسان حساب می‌شود (یکدست‌تر از == قدیمی)
                    const titleYearKey = normalizeString(item.title) + '|' + String(item.year || '').trim();
                    // 🔧 v4.17.1 (باگ ۱۴): به‌جای فقط «هست/نیست»، شناسهٔ آیتم موجود هم برگردانده می‌شود
                    // (تکراری → شناسهٔ فعلی همان آیتم روی دستگاه؛ تازه → undefined)
                    let existingId;
                    if (item.imdbID && existingImdbIds.has(item.imdbID)) existingId = existingImdbIds.get(item.imdbID);
                    else if (existingTitleYears.has(titleYearKey)) existingId = existingTitleYears.get(titleYearKey);

                    if (existingId === undefined) {
                        const mediaToAdd = { ...item };
                        // اصلاح لینک‌های کالکشن‌ها با استفاده از نگاشت
                        if (mediaToAdd.collectionIds && Array.isArray(mediaToAdd.collectionIds)) {
                            mediaToAdd.collectionIds = mediaToAdd.collectionIds.map(oldId => collectionIdMap[oldId]).filter(Boolean);
                        }

                        const oldMediaId = mediaToAdd.id; // 🔧 v4.17.1: شناسهٔ قدیم قبل از delete برای نگاشت صف تماشا
                        delete mediaToAdd.id;
                        const newId = await db.media.add(mediaToAdd);
                        mediaToAdd.id = newId;
                        newMedia.push(mediaToAdd);
                        if (oldMediaId !== undefined) mediaIdMap[oldMediaId] = newId;
                        if (mediaToAdd.imdbID) existingImdbIds.set(mediaToAdd.imdbID, newId);
                        existingTitleYears.set(titleYearKey, newId);
                    } else if (item.id !== undefined) {
                        mediaIdMap[item.id] = existingId; // تکراری — شناسهٔ قدیمش به آیتم موجود نگاشت می‌شود
                    }
                }
            }

            // --- ۳. بازگردانی بازیگران ---
            if (payload.actors && Array.isArray(payload.actors)) {
                for (const actor of payload.actors) {
                    if (!seenActorTmdbIds.has(actor.tmdbId)) {
                        const actorToAdd = { ...actor };
                        delete actorToAdd.id;
                        const newId = await db.actors.add(actorToAdd);
                        actorToAdd.id = newId;
                        newActors.push(actorToAdd);
                        seenActorTmdbIds.add(actor.tmdbId);
                    }
                }
            }
        });

        // ✅ فقط بعد از موفقیت تراکنش: RAM (اگر تراکنش خطا بدهد و rollback شود، RAM دست‌نخورده می‌ماند)
        if (shouldReplace) {
            mediaLibrary = newMedia;
            collectionsLibrary = newCollections;
            actorsLibrary = newActors;
            currentCollectionId = null;
        } else {
            if (newCollections.length) collectionsLibrary.push(...newCollections);
            if (newMedia.length) mediaLibrary.push(...newMedia);
            if (newActors.length) actorsLibrary.push(...newActors);
        }

        // 🔧 v4.17.1 (باگ ۱۴): صف تماشا — شناسه‌های قدیم بک‌آپ به شناسه‌های فعلی نگاشت می‌شوند
        // (چون در ایمپورت هر آیتم id تازه از Dexie می‌گیرد). «جایگزینی»: صف نگاشت‌شده جای صف فعلی
        // (بک‌آپ قدیمی بدون watchQueue → صف خالی، چون کتابخانه‌ی قبلی پاک شده)؛ «ادغام»: صف فعلی
        // می‌ماند و تازه‌های صفِ بک‌آپ (بدون تکرار) به انتهایش اضافه می‌شوند. فقط شناسه‌هایی که در
        // بک‌آپ به آیتمی اشاره می‌کردند و در نگاشت پیدا شدند می‌مانند؛ تکراری حذف می‌شود.
        const importedQueue = [];
        const seenQueueIds = new Set();
        if (Array.isArray(payload.watchQueue)) {
            payload.watchQueue.forEach(oldId => {
                const newId = mediaIdMap[oldId];
                if (newId !== undefined && !seenQueueIds.has(newId)) {
                    seenQueueIds.add(newId);
                    importedQueue.push(newId);
                }
            });
        }
        let queueSaved = true;
        if (shouldReplace) {
            const next = _cloneSettings(appSettings);
            next.watchQueue = importedQueue;
            queueSaved = await _saveSettingsCandidate(next, 'executeImport:watchQueue', 'خطا در ذخیرهٔ صف تماشای بازگردانی‌شده.');
        } else if (importedQueue.length) {
            const currentQueue = Array.isArray(appSettings.watchQueue) ? appSettings.watchQueue.slice() : [];
            importedQueue.forEach(id => { if (!currentQueue.includes(id)) currentQueue.push(id); });
            const next = _cloneSettings(appSettings);
            next.watchQueue = currentQueue;
            queueSaved = await _saveSettingsCandidate(next, 'executeImport:watchQueue', 'خطا در ذخیرهٔ صف تماشای بازگردانی‌شده.');
        }

        // 🔧 Fix v1.9.3: loadData و loadActorsData فقط در حالت Replace ضروری است.
        // در Merge، RAM بعد از موفقیت تراکنش پر شده — full DB scan اضافی است.
        // loadCollectionsData در هر دو حالت لازم است تا sidebar کالکشن‌ها آپدیت شود.
        if (shouldReplace) {
            await loadData();
            await loadActorsData();
        } else {
            sortLibrary(); // مرتب‌سازی کافی است
        }
        await loadCollectionsData();
        loadCollectionsList();
        // 🔧 Fix#3: renderActorsTab() مستقیم حذف شد (مانیفیست اصل ۲۷ — Cross-Tab Filter Desync)
        // refreshCurrentTab() در ادامه اگر تب فعال actors باشد، خودش آن را رندر می‌کند.
        // وجود هر دو باعث double-render سنگین در آرشیوهای با بازیگران زیاد می‌شد.
        refreshCurrentTab();
        if (queueSaved) {
            const baseMessage = 'اطلاعات (شامل فیلم‌ها، لیست‌ها و ستاره‌ها) با موفقیت بازگردانی شد.';
            const message = correctedCount > 0
                ? `${baseMessage}\n${fmtNum(correctedCount)} رکورد دارای مقدار نامعتبر بود که هنگام خواندن فایل به‌طور خودکار اصلاح شد.`
                : baseMessage;
            showToast(message, { type: 'success' });
        } else if (correctedCount > 0) {
            showToast(`${fmtNum(correctedCount)} رکورد دارای مقدار نامعتبر بود که هنگام خواندن فایل به‌طور خودکار اصلاح شد.`, { type: 'info' });
        }
        return queueSaved;
        } catch (err) {
            if (window.EB) window.EB.capture(err, 'executeImport');
            showToast('خطا در عملیات: ' + err.message, { type: 'error' });
            return false;
        } finally {
            closeOverlay('loadingOverlay'); // 🔧 v4.18.0: از موتور overlay (قبلاً style.display مستقیم)
        }
}

// ============================================================
// ===== 21. بروزرسانی خودکار (Auto background update) =====
// 🔧 Fix#4: تابع کمکی — جستجوی TMDB با عنوان+سال (Fallback Search)
// مانیفیست اصل ۴: اگر آیتم imdbID ندارد، باید از Fallback Search استفاده شود.
// این تابع tmdbId و typePath آیتم را برمی‌گرداند یا null اگر پیدا نشود.
// ============================================================
async function _tmdbFallbackSearch(item) {
    if (!appSettings.tmdbApiKey || !item.title) return null;

    const typePath = item.type === 'movie' ? 'movie' : 'tv';
    const mediaTypeFilter = item.type === 'movie' ? 'movie' : 'tv';

    // 🔧 Fix (Diagnostics): قبلاً هر مشکلی — چه شکست واقعیِ «این عنوان روی TMDB نیست»،
    // چه یک خطای HTTP گذرا (مثلاً Rate Limit 429 یا خطای موقت سرور)، چه یک NetworkError
    // واقعی — همگی یکسان به null تبدیل و در runBackgroundUpdate با پیام یکسان
    // «شناسه پیدا نشد / retry in 30 days» ثبت می‌شدند. همین باعث می‌شد لاگی مثل
    // «Could not resolve tmdbId for Twin Peaks» (که یک عنوان کاملاً شناخته‌شده است)
    // گمراه‌کننده باشد — به‌احتمال زیاد آنجا یک خطای HTTP موقت رخ داده بوده، نه اینکه
    // TMDB واقعاً نتیجه‌ای نداشته. الان: فقط حالت «جستجو با موفقیت انجام شد ولی
    // نتیجه‌ی مرتبطی نداشت» همچنان null برمی‌گرداند (رفتار ۷ روز استراحتِ آیتمی برای
    // این حالت درست است). خطاهای HTTP/شبکه دیگر بلعیده نمی‌شوند و به فراخواننده
    // (runBackgroundUpdate) پرتاب می‌شوند تا با پیام دقیق لاگ شوند و — چون در این حالت
    // item.lastUpdated ست نمی‌شود — در اجرای بعدی (به‌جای انتظار ۳۰ روزه) دوباره امتحان شوند.
    const searchRes = await _bgFetch('TMDB', 
        `https://api.themoviedb.org/3/search/multi?api_key=${appSettings.tmdbApiKey}&query=${encodeURIComponent(item.title)}`
    );
    if (!searchRes.ok) {
        throw new Error(`TMDB fallback search failed: HTTP ${searchRes.status}`);
    }
    const searchData = await searchRes.json();

    if (!searchData.results || searchData.results.length === 0) return null;

    // فیلتر: فقط نوع صحیح (movie یا tv)
    const mediaResults = searchData.results.filter(r => r.media_type === mediaTypeFilter);
    if (mediaResults.length === 0) return null;

    let matched = null;

    // اول: تطبیق دقیق عنوان + سال (با تلرانس ۱ سال — مطابق مانیفیست اصل ۲۰)
    if (item.year) {
        matched = mediaResults.find(r => {
            const rDate = r.release_date || r.first_air_date || '';
            const rYear = rDate ? parseInt(rDate.substring(0, 4)) : null;
            return rYear !== null && Math.abs(rYear - parseInt(item.year)) <= 1;
        });
    }

    // دوم: اگر با سال پیدا نشد، اولین نتیجه همان نوع را می‌گیریم
    if (!matched) matched = mediaResults[0];
    if (!matched) return null;

    return { tmdbId: matched.id, typePath };
}

// ============================================================
// 🔧 Fix#4: تابع کمکی مشترک — اعمال داده‌های TMDB روی آیتم
// این منطق در هر دو مسیر (با imdbID و بدون imdbID) مشترک است.
// updatedFields را به‌روز می‌کند و آیتم را mutate می‌کند.
// ============================================================
async function _applyTmdbDetails(item, tmdbId, typePath, updatedFields) {
    const detailRes = await _bgFetch('TMDB', 
        `https://api.themoviedb.org/3/${typePath}/${tmdbId}?api_key=${appSettings.tmdbApiKey}&append_to_response=external_ids`
    );
    if (!detailRes.ok) throw new Error(`TMDB detail fetch failed: ${detailRes.status}`);
    const detailData = await detailRes.json();

    // 🛡️ Atomic Update Pattern: جمع‌آوری همه تغییرات در یک آبجکت موقت
    // اگر هر مرحله خطا دهد، هیچ تغییری روی item اصلی اعمال نمی‌شود
    // این از آلودگی حافظه RAM در صورت خطای نیمه‌کاره جلوگیری می‌کند
    const updates = {};

    // ✅ ذخیره imdbID از external_ids (مانیفیست اصل ۲۳ — Fix#3)
    if (detailData.external_ids?.imdb_id && !item.imdbID) {
        updates.imdbID = detailData.external_ids.imdb_id;
        updatedFields.push('imdbID');
    }
    // ✅ ذخیره tmdbId در آیتم برای تطبیق دقیق‌تر بازیگران (مانیفیست اصل ۲۰)
    if (!item.tmdbId) {
        updates.tmdbId = tmdbId;
        updatedFields.push('tmdbId');
    }
    const oldPoster = item.posterUrl;
    if (detailData.poster_path) {
        const newPosterUrl = `https://image.tmdb.org/t/p/w780${detailData.poster_path}`;
        if (newPosterUrl !== oldPoster) updatedFields.push('پوستر');
        updates.posterUrl = newPosterUrl;
    }
    const oldRating = item.imdbRating;
    updates.runtime = detailData.runtime
        || (detailData.episode_run_time ? detailData.episode_run_time[0] : 0)
        || item.runtime;
    // 🔧 Fix#6: استفاده از parseInt
    if (detailData.number_of_seasons) updates.apiTotalSeasons = parseInt(detailData.number_of_seasons) || 0;
    if (detailData.number_of_episodes) updates.totalEpisodes = parseInt(detailData.number_of_episodes) || 0;
    let countryRaw = '';
    if (detailData.production_countries && detailData.production_countries.length > 0) {
        countryRaw = detailData.production_countries.map(c => c.name).join(', ');
    } else if (detailData.origin_country && detailData.origin_country.length > 0) {
        countryRaw = detailData.origin_country.join(', ');
    }
    if (countryRaw) updates.country = normalizeCountries(countryRaw);
    // امتیاز: اگر Hybrid Mode فعال است، از OMDb بگیر؛ وگرنه از TMDB
    let finalRating = detailData.vote_average;
    if (appSettings.hybridMode && appSettings.apiKey && (updates.imdbID || item.imdbID)) {
        try {
            const targetImdbID = updates.imdbID || item.imdbID;
            const omdbRes = await fetch(`https://www.omdbapi.com/?i=${targetImdbID}&apikey=${appSettings.apiKey}`);
            const omdbData = await omdbRes.json();
            if (omdbData.Response === 'True' && omdbData.imdbRating !== 'N/A') {
                finalRating = omdbData.imdbRating;
            }
        } catch (e) { if (window.EB) window.EB.capture(e, '_applyTmdbDetails'); console.warn('[_applyTmdbDetails] Hybrid OMDb fetch failed.', e); }
    }
    if (parseFloat(finalRating) !== parseFloat(oldRating)) updatedFields.push('امتیاز');
    updates.imdbRating = finalRating;

    // ✅ اعمال همه تغییرات به صورت اتمیک در انتها
    // اگر تا اینجا رسیده باشیم، یعنی همه API callها موفق بوده‌اند
    // فقط حالا تغییرات روی item اصلی اعمال می‌شوند
    Object.assign(item, updates);
}

// 🛡️ Guard flag — از اجرای موازی دو instance از runBackgroundUpdate جلوگیری می‌کند
// ============================================================
// 🆕 v4.9.0: طبقه‌بندی شکست‌های بروزرسانی خودکار
//   network : اتصال قطع است (VPN/اینترنت/DNS) — مشکل از آیتم نیست
//   service : سرویس پاسخ خطا داد (سقف درخواست، کلید نامعتبر، ۴۰۱/۴۰۳/۴۲۹/۵xx) — باز هم مشکل از آیتم نیست
//   item    : API در دسترس بود ولی همین آیتم قابل‌بروزرسانی نبود (مثلاً «Incorrect IMDb ID»)
// network/service: سهمیه‌ی روزانه‌ی همان تلاش برمی‌گردد، آیتم/بازیگر دست‌نخورده می‌ماند (هرگز «به‌روز‌شده» فرض نمی‌شود و جایش در صف
//   حفظ می‌شود تا اولین اجرای بعدی که اتصال برقرار بود از همین‌ها شروع کند) و بعد از ۲ شکستِ پشت‌سرهم اجرا متوقف می‌شود (سهمیه نسوزد).
// item: ۷ روز استراحت (lastUpdateFailedAt) تا یک آیتمِ همیشه‌خراب راه بقیه را نبندد؛ lastUpdated دست‌نخورده می‌ماند.
// ============================================================
const _UPDATE_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
let _bgLastHost = 'سرور';
function _bgFetch(host, url) { _bgLastHost = host; return fetch(url); }
function _classifyUpdateError(e) {
    const msg = String((e && e.message) || e || '');
    if (!navigator.onLine || /NetworkError|Failed to fetch|Load failed|Network request failed|ERR_INTERNET|ERR_NAME_NOT_RESOLVED|ERR_CONNECTION/i.test(msg)) return 'network';
    if (/request limit reached|invalid api key|(?:HTTP\s*|failed:?\s*|status\s*)(?:401|403|429|5\d\d)\b/i.test(msg)) return 'service';
    return 'item';
}
function _updateFailReason(kind, e) {
    if (kind === 'network') return `خطای شبکه — ${_bgLastHost} در دسترس نیست (VPN یا اینترنت را بررسی کن)`;
    if (kind === 'service') return `پاسخ خطا از ${_bgLastHost}: ${String((e && e.message) || e).slice(0, 60)}`;
    return String((e && e.message) || 'خطا').slice(0, 60);
}
function _isCoolingDown(entity, field) {
    return !!(entity[field] && (Date.now() - new Date(entity[field]).getTime()) < _UPDATE_COOLDOWN_MS);
}

let _bgUpdateRunning = false;

async function runBackgroundUpdate() {
    if (!(await _whenSingleTabReady())) return true;
    // ── Guard: اگر نمونه دیگری در حال اجراست، خروج فوری ──
    if (_bgUpdateRunning) {
        console.log('[BGUpdate] Already running — skipped to prevent parallel execution.');
        return true;
    }

    if (!appSettings.autoUpdate) return true;

    // 🔧 Fix#3: بررسی سخت‌گیرانه کلیدهای API قبل از هر چیز
    // اگر هیچ کلید معتبری نباشد، صرفاً خروج کن — بدون ارسال هیچ ریکوئستی
    const hasOmdbKey  = !!(appSettings.apiKey && appSettings.apiKey.trim());
    const hasTmdbKey  = !!(appSettings.tmdbApiKey && appSettings.tmdbApiKey.trim());
    const useOmdb     = appSettings.dataSource === 'omdb' && !appSettings.hybridMode;
    const useTmdb     = hasTmdbKey; // TMDB یا Hybrid

    if (useOmdb && !hasOmdbKey) {
        console.log('[BGUpdate] OMDb mode but no apiKey set — skipping.');
        return true;
    }
    if (!useOmdb && !hasTmdbKey) {
        console.log('[BGUpdate] TMDB mode but no tmdbApiKey set — skipping.');
        return true;
    }
    if (!hasOmdbKey && !hasTmdbKey) {
        console.log('[BGUpdate] No API keys configured — skipping.');
        return true;
    }

    _bgUpdateRunning = true;
    let persistenceFailed = false;

    try {
        const limit = parseInt(appSettings.updateLimit) || 20;
        const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();

        // ── سقف روزانه: خواندن atomic از localStorage در لحظه شروع ──
        const todayStr = new Date().toLocaleDateString('en-US');
        if (localStorage.getItem('lastUpdateDate') !== todayStr) {
            localStorage.setItem('lastUpdateDate', todayStr);
            localStorage.setItem('dailyUpdateCount', '0');
        }
        let dailyCount = parseInt(localStorage.getItem('dailyUpdateCount') || '0');

        if (dailyCount >= limit) {
            console.log(`[BGUpdate] Daily limit reached (${dailyCount}/${limit}) — skipping.`);
            return true;
        }
        const remainingAllowed = limit - dailyCount;

        // ── فیلتر آیتم‌های واجد شرایط ──
        let staleItems = mediaLibrary.filter(m => {
            if (m.ignoreUpdates) return false;
            if (m.isTrashed) return false;
            if (_isCoolingDown(m, 'lastUpdateFailedAt')) return false; // 🆕 v4.9.0: آیتمِ خودش-خراب ۷ روز استراحت
            // در حالت OMDb-only: آیتم حتماً باید imdbID داشته باشد
            if (useOmdb && !m.imdbID) return false;
            // در حالت TMDB: باید حداقل یک شناسه یا عنوان داشته باشد
            if (!useOmdb && !m.imdbID && !m.tmdbId && !m.title) return false;
            if (!m.lastUpdated) return true;
            return m.lastUpdated < thirtyDaysAgo;
        });

        staleItems.sort((a, b) => {
            const dateA = a.lastUpdated ? new Date(a.lastUpdated).getTime() : 0;
            const dateB = b.lastUpdated ? new Date(b.lastUpdated).getTime() : 0;
            return dateA - dateB;
        });

        const candidates = staleItems.slice(0, remainingAllowed);
        if (candidates.length === 0) {
            console.log('[BGUpdate] No stale items to update.');
            return true;
        }

        console.log(`🔄 Background Update: ${candidates.length} items (daily: ${dailyCount}/${limit})`);

        let netStreak = 0, abortReason = ''; // 🆕 v4.9.0: شکست‌های پشت‌سرهمِ شبکه/سرویس

        for (const candidate of candidates) {
            const item = _cloneMediaRecord(candidate);

            // ── بررسی مجدد سقف در هر iteration ──
            dailyCount = parseInt(localStorage.getItem('dailyUpdateCount') || '0');
            if (dailyCount >= limit) {
                console.log(`[BGUpdate] Daily limit hit mid-loop (${dailyCount}/${limit}) — stopping.`);
                break;
            }

            // ── ثبت ریکوئست atomic قبل از هر await ──
            dailyCount++;
            localStorage.setItem('dailyUpdateCount', String(dailyCount));

            try {
                let updatedFields = [];
                const oldRating = item.imdbRating;

            // ══ مسیر ۱: OMDb ══
            if (useOmdb && hasOmdbKey && item.imdbID) {
                const res = await _bgFetch('OMDb', `https://www.omdbapi.com/?i=${item.imdbID}&apikey=${appSettings.apiKey.trim()}`);
                const data = await res.json();
                if (data.Response === 'True') {
                    // 🔧 Fix (مانیفیست اصل #۱۳ — Atomic RAM Mutation Pattern):
                    // همه‌ی تغییرات ابتدا در یک آبجکت موقت جمع‌آوری می‌شوند و فقط در پایان،
                    // یکجا و اتمیک روی item اعمال می‌گردند. اگر بین این مسیر خطایی رخ دهد
                    // (مثلاً داخل normalizeCountries یا String.replace)، آبجکت item در RAM
                    // دست‌نخورده باقی می‌ماند و در وضعیت نیمه‌آپدیت گیر نمی‌کند.
                    const updates = {};

                    // 🔧 Fix (OMDb N/A Overwrite Guard): امتیاز فقط وقتی آپدیت می‌شود که
                    // OMDb مقدار عددی معتبر برگردانده باشد؛ در غیر این صورت امتیاز معتبر قبلی
                    // با رشته‌ی "N/A" بازنویسی و خراب نمی‌شود.
                    if (data.imdbRating && data.imdbRating !== 'N/A') {
                        if (data.imdbRating !== oldRating) updatedFields.push('امتیاز');
                        updates.imdbRating = data.imdbRating;
                    }
                    if (data.Poster && data.Poster !== 'N/A' && data.Poster !== item.posterUrl) updatedFields.push('پوستر');

                    updates.runtime = parseInt(data.Runtime) || item.runtime || 0;
                    if (data.totalSeasons && data.totalSeasons !== 'N/A') updates.apiTotalSeasons = parseInt(data.totalSeasons) || 0;
                    if (data.Country) updates.country = normalizeCountries(data.Country);
                    if (data.Poster && data.Poster !== 'N/A') updates.posterUrl = data.Poster.replace(/_S[XY]\d+.*\./, '.');

                    // ── اعمال اتمیک تمام تغییرات ──
                    Object.assign(item, updates);
                } else {
                    // 🔧 Fix: وقتی OMDb پاسخ False می‌دهد، خطا پرتاب می‌کنیم
                    // این کار باعث می‌شود بلوک catch اجرا شود و لاگ 'failed' ثبت شود
                    // همچنین lastUpdated ست نمی‌شود و بعد از استراحت ۷ روزه‌ی آیتمی دوباره امتحان می‌شود
                    console.warn(`[BGUpdate] OMDb returned False for "${item.title}":`, data.Error);
                    throw new Error(`OMDb: ${data.Error || 'Not found'}`);
                }
            // ══ مسیر ۲: TMDB (یا Hybrid) ══
            } else if (useTmdb) {
                    let tmdbId = null;
                    let typePath = item.type === 'movie' ? 'movie' : 'tv';

                    if (item.tmdbId) {
                        tmdbId = item.tmdbId;
                    } else if (item.imdbID) {
                        const findRes = await _bgFetch('TMDB', 
                            `https://api.themoviedb.org/3/find/${item.imdbID}?api_key=${appSettings.tmdbApiKey.trim()}&external_source=imdb_id`
                        );
                        // 🔧 v4.9.0: خطای HTTP (۴۰۱/۴۲۹/۵xx) دیگر «شناسه پیدا نشد» حساب نمی‌شود (آن مسیر lastUpdated را ست می‌کرد = به‌روز‌شده فرض می‌شد)
                        if (!findRes.ok) throw new Error(`TMDB find failed: HTTP ${findRes.status}`);
                        if (findRes.ok) {
                            const findData = await findRes.json();
                            if (findData.movie_results?.length > 0) { tmdbId = findData.movie_results[0].id; typePath = 'movie'; }
                            else if (findData.tv_results?.length > 0) { tmdbId = findData.tv_results[0].id; typePath = 'tv'; }
                        }
                    } else {
                        console.log(`[BGUpdate] No ID for "${item.title}" — trying Fallback Search…`);
                        const fallbackResult = await _tmdbFallbackSearch(item);
                        if (fallbackResult) { tmdbId = fallbackResult.tmdbId; typePath = fallbackResult.typePath; }
                    }

                    if (tmdbId) {
                        // 🔧 v4.16.4 (باگ ۳): دیگر tmdbId مستقیم روی item نوشته نمی‌شود —
                        // _applyTmdbDetails آن را همراه بقیهٔ تغییرات با updates و Object.assign اعمال می‌کند (اتمیک؛ بند ۲۶ منشور)
                        await _applyTmdbDetails(item, tmdbId, typePath, updatedFields);
                    } else {
                        // 🔧 v4.18.11: «شناسه پیدا نشد» هم مثل خطای مخصوص همین آیتم ۷ روز استراحت می‌کند؛
                        // lastUpdated دست‌نخورده می‌ماند (نه ۳۰ روز مبتنی بر lastUpdated)
                        console.warn(`[BGUpdate] Could not resolve tmdbId for "${item.title}" — will retry after 7-day cooldown.`);
                        try {
                            // اعمال اتمیک روی RAM فقط بعد از موفقیت db.media.put (بند ۲۶ منشور)
                            const failureItem = _cloneMediaRecord(candidate);
                            failureItem.lastUpdateFailedAt = new Date().toISOString();
                            failureItem.updateFailCount = (candidate.updateFailCount || 0) + 1;
                            await db.media.put(failureItem);
                            _replaceMediaInRam(failureItem);
                        } catch(_) { persistenceFailed = true; }
                        // 🔧 v4.16.4 (باگ ۱۶): در لاگ بروزرسانی 'failed' ثبت می‌شود ولی در پنل خطا (EB.capture) نه
                        try { await logUpdate(candidate.id, candidate.title, candidate.type, 'auto', 'failed', ['شناسه پیدا نشد']); } catch(_) {}
                        netStreak = 0; // پاسخ آمد ← اتصال سالم است
                        await new Promise(r => setTimeout(r, 1000));
                        continue;
                    }
                } else {
                    // حالتی که نه OMDb نه TMDB کار نمی‌کند — باید هرگز اینجا نرسیم
                    console.warn(`[BGUpdate] No valid API path for "${item.title}" — skipping.`);
                    await new Promise(r => setTimeout(r, 500));
                    continue;
                }

                // ✅ موفقیت: ابتدا DB، سپس جایگزینی RAM
                delete item.lastUpdateFailedAt; delete item.updateFailCount; netStreak = 0;
                item.lastUpdated = new Date().toISOString();
                try {
                    await db.media.put(item);
                } catch (putErr) {
                    persistenceFailed = true;
                    throw putErr;
                }
                _replaceMediaInRam(item);
                await logUpdate(item.id, item.title, item.type, 'auto', 'success',
                    updatedFields.length ? updatedFields : ['بروزرسانی کلی']);

            } catch (e) {
                const kind = _classifyUpdateError(e);
                if (window.EB) window.EB.capture(e, `runBackgroundUpdate:${candidate.id}`);
                if (kind === 'network' || kind === 'service') {
                    // 🔧 v4.9.0: مشکل از آیتم نیست ← سهمیه‌ی این تلاش برمی‌گردد، آیتم دست‌نخورده می‌ماند (به‌روز‌شده فرض نمی‌شود،
                    // جایش در صف حفظ می‌شود و دفعه‌ی بعد اول از همین‌ها شروع می‌شود) و ردیف قرمزِ تکراری ثبت نمی‌شود.
                    console.warn(`⏸️ Update paused at "${candidate.title}" (${kind}):`, e);
                    dailyCount = Math.max(0, dailyCount - 1);
                    localStorage.setItem('dailyUpdateCount', String(dailyCount));
                    netStreak++;
                    if (netStreak >= 2) { abortReason = _updateFailReason(kind, e); break; }
                } else {
                    netStreak = 0;
                    console.error(`❌ Update failed for item #${candidate.id}`, e);
                    // آیتمی که خودش قابل‌بروزرسانی نیست: ۷ روز استراحت تا راه بقیه را نبندد (lastUpdated دست‌نخورده)
                    try {
                        // اعمال اتمیک روی RAM فقط بعد از موفقیت db.media.put (بند ۲۶ منشور)
                        const failureItem = _cloneMediaRecord(candidate);
                        failureItem.lastUpdateFailedAt = new Date().toISOString();
                        failureItem.updateFailCount = (candidate.updateFailCount || 0) + 1;
                        await db.media.put(failureItem);
                        _replaceMediaInRam(failureItem);
                    } catch(_) { persistenceFailed = true; }
                    try { await logUpdate(candidate.id, candidate.title, candidate.type, 'auto', 'failed', [_updateFailReason(kind, e)]); } catch(_) {}
                }
            }

            // ⏱️ وقفه مودبانه ۱ ثانیه (مانیفیست اصل ۵)
            await new Promise(r => setTimeout(r, 1000));
        }

        // 🆕 v4.9.0: اجرا به‌خاطر قطعیِ اتصال/سرویس متوقف شد — یک ردیف توضیح‌دار (نه ۲۰ ردیف قرمز) + پیام یک‌بار در روز
        if (abortReason) {
            console.warn('[BGUpdate] Aborted:', abortReason);
            try { await logUpdate(null, 'بروزرسانی خودکار متوقف شد', 'system', 'auto', 'failed', [abortReason]); } catch(_) {}
            if (localStorage.getItem('bgAbortNoticeDay') !== todayStr) {
                localStorage.setItem('bgAbortNoticeDay', todayStr);
                showToast(`⏸️ بروزرسانی خودکار انجام نشد — ${abortReason}\nهیچ آیتمی «به‌روز‌شده» ثبت نشد؛ دفعه‌ی بعد از همین‌جا ادامه می‌دهد.`, { type: 'info' }); // info = toast سبک (warning یک پنجره‌ی بلاک‌کننده است و هر روز موقع باز کردن برنامه مزاحم می‌شد)
            }
        }

        console.log(`✅ BGUpdate done. Today: ${localStorage.getItem('dailyUpdateCount')}/${limit}`);

    } finally {
        _bgUpdateRunning = false;
    }
    return !persistenceFailed;
}

let _bgActorUpdateRunning = false;

// ===== 22. بروزرسانی بازیگر (Actor background update) =====
// ============================================================
// 🔧 v4.17.2 (باگ ۱۷): درخواست‌های TMDB بازیگر پشت‌سرهم با وقفهٔ مودبانه (بند ۵ منشور — Promise.all ممنوع)
// هر سه مسیر از همین تابع مشترک استفاده می‌کنند: runActorBackgroundUpdate (core.js)،
// confirmAddActor و refreshActorData (ui.js). ترتیب: اول جزئیات (در آپدیت خودکار strict)، بعد
// وقفه، بعد فیلموگرافی — اگر جزئیاتِ strict خطا بدهد، درخواست دوم اصلاً شلیک نمی‌شود.
// (fetchActorDetails/fetchActorFilmography در ui.js تعریف شده‌اند و این‌جا فقط صدا زده می‌شوند — مثل قبل.)
// ============================================================
const ACTOR_POLITE_DELAY_MS = 1000;
async function fetchActorFullData(tmdbId, { strict = false, delayMs = ACTOR_POLITE_DELAY_MS } = {}) {
    const details = await fetchActorDetails(tmdbId, { strict });
    if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
    const filmography = await fetchActorFilmography(tmdbId);
    return { details, filmography };
}

async function runActorBackgroundUpdate() {
if (!(await _whenSingleTabReady())) return true;
if (_bgActorUpdateRunning) {
console.log('[ActorUpdate] Already running — skipped.');
return true;
}
if (!appSettings.autoUpdate || !appSettings.tmdbApiKey?.trim() || actorsLibrary.length === 0) return true;

// 🔧 سقف روزانه برای آپدیت بازیگران — فقط ۱ بازیگر در روز
const todayStr = new Date().toLocaleDateString('en-US');
const lastActorUpdateDate = localStorage.getItem('lastActorUpdateDate');
if (lastActorUpdateDate === todayStr) {
    console.log('[ActorUpdate] Already updated an actor today — skipping.');
    return true;
}

// 🛡️ Atomic Lock: ثبت قفل روزانه قبل از هر await
// این کار از Race Condition بین تب‌های مرورگر جلوگیری می‌کند
_bgActorUpdateRunning = true;
localStorage.setItem('lastActorUpdateDate', todayStr);

const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
const staleActors = actorsLibrary
    .filter(a => (!a.lastRefreshed || a.lastRefreshed < thirtyDaysAgo) && !_isCoolingDown(a, 'lastRefreshFailedAt')) // 🆕 v4.9.0
    .sort((a, b) => new Date(a.lastRefreshed || 0) - new Date(b.lastRefreshed || 0));

if (staleActors.length === 0) {
    _bgActorUpdateRunning = false;
    return true;
}

const target = staleActors[0];
console.log(`🎭 Daily Actor Update: ${target.name}`);

// ⏳ وقفه ۲ ثانیه‌ای — صبر برای آماده شدن UI
await new Promise(r => setTimeout(r, 2000));

try {
    // 🔧 v4.17.2 (باگ ۱۷): پشت‌سرهم با وقفهٔ ۱ ثانیه (بند ۵ منشور) — قبلاً Promise.all هر دو را هم‌زمان می‌فرستاد
    const { details, filmography } = await fetchActorFullData(target.tmdbId, { strict: true }); // 🆕 v4.9.0: خطا نبلعد (وگرنه عکس/بیوگرافی با مقدار خالی بازنویسی می‌شد)
    // 🔧 Fix (مانیفیست اصل #۱۳ — Atomic RAM Mutation Pattern):
    // به‌جای تغییر تدریجیِ فیلد به فیلدِ target، همه‌ی مقادیر جدید در یک آبجکت
    // موقت جمع‌آوری و با Object.assign یکجا اعمال می‌شوند؛ در نتیجه اگر خطایی
    // بین‌راه رخ دهد، بازیگر در RAM در وضعیت نیمه‌آپدیت‌شده گیر نمی‌کند.
    const updates = {
        filmography:   filmography,
        photoUrl:      details.photoUrl,
        gender:        details.gender,
        biography:     details.biography,
        birthday:      details.birthday,
        placeOfBirth:  details.placeOfBirth,
        imdbId:        details.imdbId,
        lastRefreshed: new Date().toISOString()
    };
    const updated = _cloneActorRecord(target);
    Object.assign(updated, updates);
    delete updated.lastRefreshFailedAt; delete updated.refreshFailCount;
    await db.actors.put(updated);
    _replaceActorInRam(updated);
    await logUpdate(updated.id, updated.name, 'actor', 'auto', 'success', ['فیلموگرافی و پروفایل']);
    showToast(`✅ بازیگر «${updated.name}» به‌صورت خودکار بروزرسانی شد.`, { type: 'success' });
    return true;
} catch (e) {
    const kind = _classifyUpdateError(e);
    console.error('❌ Actor update failed:', e);
    if (window.EB) window.EB.capture(e, `runActorBackgroundUpdate:${target.id}`);
    const reason = _updateFailReason(kind, e);
    if (kind === 'network' || kind === 'service') {
        // 🔧 v4.9.0: مشکل از بازیگر نیست ← «سهمیه‌ی امروز» برگردانده می‌شود تا اولین اجرای بعدی (حتی امروز، بعد از وصل شدن VPN) دوباره از همین بازیگر شروع کند
        localStorage.removeItem('lastActorUpdateDate');
    } else {
        // بازیگری که خودش قابل‌بروزرسانی نیست ۷ روز استراحت می‌کند تا راه بقیه را نبندد (روزی فقط یک بازیگر!)
        try {
            const failedActor = _cloneActorRecord(target);
            failedActor.lastRefreshFailedAt = new Date().toISOString();
            failedActor.refreshFailCount = (target.refreshFailCount || 0) + 1;
            await db.actors.put(failedActor);
            _replaceActorInRam(failedActor);
        } catch(_) {}
    }
    try { await logUpdate(target.id, target.name, 'actor', 'auto', 'failed', [reason]); } catch(_) {}
    return false;
} finally {
    _bgActorUpdateRunning = false;
}
}

// ===== 23. مرتب‌سازی، تب‌ها و فیلترها (Sorting, tabs & filters) =====
function sortLibrary() {
    mediaLibrary.sort((a, b) => {
        const ratingA = a.myRating !== null && a.myRating !== undefined && a.myRating !== '' ? a.myRating : -1; 
        const ratingB = b.myRating !== null && b.myRating !== undefined && b.myRating !== '' ? b.myRating : -1;
        const imdbA = parseFloat(a.imdbRating) || 0; 
        const imdbB = parseFloat(b.imdbRating) || 0;
        const titleA = (a.title || "").toLowerCase();
        const titleB = (b.title || "").toLowerCase();
        const dateAddA = new Date(a.dateAdded || 0);
        const dateAddB = new Date(b.dateAdded || 0);
        const dateUpdA = new Date(a.lastUpdated || 0);
        const dateUpdB = new Date(b.lastUpdated || 0);
        const yearA = parseInt(a.year) || 0;
        const yearB = parseInt(b.year) || 0;
        const runtimeA = parseInt(a.runtime) || 0; 
        const runtimeB = parseInt(b.runtime) || 0;

        switch (currentSortMethod) {
            case 'date_desc': return dateAddB - dateAddA;
            case 'date_asc': return dateAddA - dateAddB;
            case 'last_updated': return dateUpdB - dateUpdA; 
            case 'rating_desc': return ratingB - ratingA;
            case 'rating_asc': return ratingA - ratingB;
            case 'imdb_desc': return imdbB - imdbA;
            case 'imdb_asc': return imdbA - imdbB; // مورد جدید اضافه شد
            case 'year_desc': return yearB - yearA;
            case 'year_asc': return yearA - yearB;
            case 'runtime_desc': return runtimeB - runtimeA;
            case 'runtime_asc': return runtimeA - runtimeB;
            case 'title': return titleA.localeCompare(titleB, 'fa');
            case 'title_desc': return titleB.localeCompare(titleA, 'fa');
            default: return 0;
        }
    });
}

function setupTabs() {
    const tabButtons = document.querySelectorAll('.tab-button');

    tabButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            // === اصلاح باگ Bulk Action ===
            if (typeof isBulkMode !== 'undefined' && isBulkMode) {
                toggleBulkMode();
            }

            const btn = e.currentTarget;

            // فعال/غیرفعال کردن دکمه‌ها
            document.querySelectorAll('.tab-button').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            // فعال/غیرفعال کردن محتواها
            document.querySelectorAll('.tab-content').forEach(content =>
                content.classList.remove('active')
            );

			const targetId = btn.getAttribute('data-tab');
			const targetContent = document.getElementById(targetId);

			// 🟢 رفع باگ دکمه شناور: کنترل هوشمند نمایش دکمه انتخاب گروهی فقط در تب‌های مجاز
			const fabBulk = document.querySelector('.fab-bulk');
			if (fabBulk) {
				if (targetId === 'watched' || targetId === 'watchlist') {
					fabBulk.style.display = 'flex';
				} else {
					fabBulk.style.display = 'none';
				}
			}

			if (targetContent) {
				targetContent.classList.add('active');

				// 🗑️ اگر تب سطل آشغال است
				if (targetId === 'trash') {
					renderTrash();
				} else if (targetId === 'actors') {
					renderActorsTab();
				} else {
                    // 🔧 v3.6.1: قبلاً اینجا try/catch بود که خطا رو کاملاً بی‌صدا فقط توی
                    // کنسول مرورگر لاگ می‌کرد (که محسن هرگز بازش نمی‌کنه) — یعنی اگه یک
                    // خطای واقعی توی prepareAndRenderWatched (یا رندر هر تب دیگه) می‌افتاد،
                    // کاربر هیچ نشونه‌ای نمی‌دید، فقط می‌دید که چیزی «کار نکرد». حالا خطا به
                    // همون window.onerror سراسری که از قبل توی index.html هست می‌رسه — که هم
                    // toast نشون می‌ده، هم با پیام و شماره‌خط دقیق توی پنل خطا ثبتش می‌کنه.
                    refreshCurrentTab();
                }
            }
        });
    });
}


function renderGenreCheckboxes(container, selectedGenres = []) {
    container.innerHTML = '';
    allGenres.forEach(genre => {
        const id = `${container.id}-${genre.replace(/\s/g, '_')}`;
        const safeId = escapeHtml(id);
        const safeGenre = escapeHtml(genre);
        const safeLabel = escapeHtml(genreMap[genre] || genre);
        const isChecked = selectedGenres.includes(genre);
        const html = `<div><input type="checkbox" id="${safeId}" name="genres" value="${safeGenre}" ${isChecked ? 'checked' : ''}><label for="${safeId}">${safeLabel}</label></div>`;
        container.insertAdjacentHTML('beforeend', html);
    });
}

function renderGenreFilterOptions() {
    // 🔧 v4.4.0: حالا هر دو نسخه‌ی این دراپ‌داون (دیده‌شده‌ها + فهرست‌تماشا) از یک منبع پر می‌شن
    ['genreFilterSelect', 'watchlistGenreFilterSelect'].forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;
        // 🔧 Fix#7: پاکسازی قبل از افزودن — جلوگیری از تجمع option‌ها در صورت فراخوانی مجدد
        select.innerHTML = '<option value="">همه ژانرها</option>';
        allGenres.forEach(genre => {
            const option = document.createElement('option');
            option.value = genre;
            option.textContent = genreMap[genre];
            select.appendChild(option);
        });
    });
}
function renderCountryFilterOptions() {
    const countriesSet = new Set();
    
    mediaLibrary.forEach(item => {
        // 🔧 Fix#8: حذف آیتم‌های trash از لیست کشورها (مانیفیست اصل ۱۰ — Trash Scope Leak)
        if(item.isTrashed || !item.country || item.country === 'N/A') return;
        // کشورها معمولاً به صورت "USA, UK" هستند. جدا می‌کنیم.
        const list = item.country.split(',').map(c => c.trim());
        list.forEach(c => {
            // یکسان سازی نام‌ها
            let name = c;
            if(name === 'United States' || name === 'United States of America') name = 'USA';
            if(name === 'United Kingdom') name = 'UK';
            countriesSet.add(name);
        });
    });

    // تبدیل به آرایه و مرتب‌سازی الفبایی
    const sortedCountries = Array.from(countriesSet).sort();

    // 🔧 v4.4.0: حالا هر دو نسخه‌ی این دراپ‌داون (دیده‌شده‌ها + فهرست‌تماشا) از یک منبع پر می‌شن
    ['countryFilterSelect', 'watchlistCountryFilterSelect'].forEach(id => {
        const select = document.getElementById(id);
        if (!select) return;
        select.innerHTML = '<option value="">همه کشورها</option>';
        sortedCountries.forEach(c => {
            const option = document.createElement('option');
            option.value = c;
            option.textContent = c;
            select.appendChild(option);
        });
    });
}


function setupFormListeners() {
    const updateInputsVisibility = () => {
        const type = document.querySelector('input[name="type"]:checked').value;
        const status = document.querySelector('input[name="status"]:checked').value;
        document.getElementById('ratingField').style.display = (status === 'watched') ? '' : 'none';
        const watchedToField = document.getElementById('watchedToField');
        watchedToField.style.display = (type === 'series' && status === 'watched') ? '' : 'none';
    };
    // 🔧 v4.16.7 (باگ ۷): لیسنرها فقط یک بار ثبت شوند (بند ۲ منشور) —
    // صدا زدن دوباره بعد از هر ثبت فرم (برای visibility بعد از reset) دیگر لیسنر تکراری اضافه نمی‌کند
    if (!document.body.dataset.formListenersBound) {
        document.querySelectorAll('input[name="type"], input[name="status"]').forEach(radio => radio.addEventListener('change', updateInputsVisibility));
        document.body.dataset.formListenersBound = '1';
    }
    updateInputsVisibility();
}

// === جستجوی اصلی با Debounce یکپارچه (مطابق مانیفیست اصل ۴) ===
// متغیر searchTimeout حذف شد — اکنون از تابع debounce() سراسری استفاده می‌شود
const _debouncedSearch = debounce((term) => {
    const activeTab = document.querySelector('.tab-button.active').getAttribute('data-tab');
    const dropdown = document.getElementById('quickSearchResults');

    if (activeTab === 'watched') {
        prepareAndRenderWatched(term);

        const movieCount = parseInt(document.getElementById('movieCount').textContent || 0);
        const seriesCount = parseInt(document.getElementById('seriesCount').textContent || 0);

        if (term.length > 1 && movieCount === 0 && seriesCount === 0) {
            performQuickCheck(term, true);
        } else {
            // 🔧 v3.5.0: اسکرول خودکارِ حین تایپ حذف شد — قبلاً با هر توقف تایپ (هر ~۳۰۰ms)
            // که term.length>2 بود، صفحه به‌زور اسکرول می‌شد؛ یعنی وسط تایپ یک کلمه‌ی
            // بلند، صفحه چندبار می‌پرید. حالا فقط دراپ‌داون بسته می‌شه، نتیجه‌ها سرجاشون
            // (بالای صفحه، همون‌جایی که کاربر داره تایپ می‌کنه) دیده می‌شن.
            dropdown.style.display = 'none';
        }
    }
    else if (activeTab === 'watchlist') {
        // 🔧 v3.4.0: قبلاً اینجا prepareAndRenderWatchlist() هیچ‌وقت با searchTerm صدا زده
        // نمی‌شد — یعنی تایپ توی نوار جستجوی سراسری، خودِ فهرست‌تماشا رو فیلتر نمی‌کرد،
        // فقط dropdown چک تکراری رو باز می‌کرد. حالا دقیقاً مثل شاخه‌ی «دیده‌شده‌ها» رفتار می‌کنه.
        prepareAndRenderWatchlist(term);

        const nsCount = parseInt(document.getElementById('newSeasonQueueCount').textContent || 0);
        const rewatchCount = parseInt(document.getElementById('rewatchCount').textContent || 0);
        const unwatchedCount = parseInt(document.getElementById('unwatchedCount').textContent || 0);

        if (term.length > 1 && nsCount === 0 && rewatchCount === 0 && unwatchedCount === 0) {
            performQuickCheck(term, true);
        } else {
            dropdown.style.display = 'none'; // 🔧 v3.5.0: همون دلیل بالا — اسکرول خودکار حین تایپ حذف شد
        }
    }
    else {
        performQuickCheck(term, true);
    }
}, 300);

window.handleMasterSearch = (term) => {
    const clearBtn = document.getElementById('clearSearchBtn');
    if (term.length > 0) clearBtn.style.display = 'block';
    else clearBtn.style.display = 'none';
    _debouncedSearch(term);
};

window.clearGlobalSearch = () => {
    const input = document.getElementById('masterSearchInput');
    input.value = ''; 
    
    const dropdown = document.getElementById('quickSearchResults');
    if(dropdown) {
        dropdown.innerHTML = '';
        dropdown.style.display = 'none';
    }

    handleMasterSearch(''); 
    input.focus(); 
};

window.setWatchlistFilter = (filter, btn) => {
    watchlistTypeFilter = filter;
    document.querySelectorAll('.watchlist-type-filter .filter-pill').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    prepareAndRenderWatchlist(document.getElementById('masterSearchInput').value);
};

// 🆕 v4.4.0: هر دو نسخه‌ی هر دراپ‌داون (دیده‌شده‌ها + فهرست‌تماشا) روی یک متغیر سراسری مشترکن؛
// این تابع بعد از هر تغییر فیلتر صدا زده می‌شه تا مقدار نمایشیِ هر دو سینک بمونن —
// مثلاً اگه از تب دیده‌شده‌ها ژانر رو عوض کنی، دراپ‌داون ژانرِ فهرست‌تماشا هم به‌روز می‌شه.
function syncFilterUI() {
    ['sortSelect', 'watchlistSortSelect'].forEach(id => { const el = document.getElementById(id); if (el) el.value = currentSortMethod; });
    ['genreFilterSelect', 'watchlistGenreFilterSelect'].forEach(id => { const el = document.getElementById(id); if (el) el.value = currentGenreFilter; });
    ['countryFilterSelect', 'watchlistCountryFilterSelect'].forEach(id => { const el = document.getElementById(id); if (el) el.value = currentCountryFilter; });
    ['ratingFilterSelect', 'watchlistRatingFilterSelect'].forEach(id => { const el = document.getElementById(id); if (el) el.value = uiRatingFilter; });
}

// 🔧 v4.4.0: قبلاً هاردکد prepareAndRenderWatched صدا می‌زد — یعنی کلیک روی تگ ژانرِ یک آیتمِ
// فهرست‌تماشا هم به‌زور می‌پرید تب دیده‌شده‌ها. حالا از refreshCurrentTab() استفاده می‌کنه
// (مانیفیست اصل ۲۷) تا هر تبی که الان بازه همونجا فیلتر بشه.
window.filterByGenre = (genre) => {
    currentGenreFilter = genre;
    syncFilterUI();
    refreshCurrentTab();
};

window.changeSort = (method) => { currentSortMethod = method; sortLibrary(); syncFilterUI(); refreshCurrentTab(); };

// ===== 24. سطل آشغال، نگهداری لاگ و نسخه (Trash, log retention & version) =====
// 🔧 v4.8.0: مهلتِ حذف خودکار سطل آشغال قابل‌تنظیم شد (تنظیمات › داده‌ها و نگهداری). قبلاً ۳۰ روزِ ثابت و پنهان بود؛ پیش‌فرض همون ۳۰ مونده. 0 = هرگز.
// آیتمِ بدون deletedAt (حذف‌شده در نسخه‌های قدیمی) هرگز خودکار پاک نمی‌شه.
function _trashRetentionDays() {
    const d = parseInt(appSettings.trashAutoPurgeDays);
    return isNaN(d) ? 30 : d;
}
function _trashRetentionMs() {
    return _trashRetentionDays() * 24 * 60 * 60 * 1000;
}
function countTrashOlderThan(days) {
    const cutoff = Date.now() - days * 24 * 60 * 60 * 1000;
    return mediaLibrary.filter(i => i.isTrashed && i.deletedAt && i.deletedAt < cutoff).length;
}
async function cleanupTrash() {
    if (!(await _whenSingleTabReady())) return 0;
    const keep = _trashRetentionMs();
    if (keep === 0) return 0;
    const now = Date.now();

    const itemsToDelete = mediaLibrary.filter(item => 
        item.isTrashed && item.deletedAt && (now - item.deletedAt > keep)
    );

    // 🟢 حذف گروهی (Bulk) — RAM فقط بعد از موفقیت DB تغییر می‌کند
    if (itemsToDelete.length > 0) {
        const idsToDelete = itemsToDelete.map(i => i.id);
        try {
            await db.media.bulkDelete(idsToDelete);
        } catch (e) {
            _reportWriteFailure(e, 'cleanupTrash', 'خطا در پاک‌سازی خودکار سطل آشغال.');
            return false;
        }
        const idsSet = new Set(idsToDelete);
        mediaLibrary = mediaLibrary.filter(i => !idsSet.has(i.id));
        console.log(`Trash Cleanup: ${itemsToDelete.length} items removed forever.`);
    }
    return itemsToDelete.length;
}

// 🆕 v4.8.0: نگهداری گزارش‌های بروزرسانی (logRetentionDays) — گزارش‌های قدیمی‌تر پاک می‌شن. 0 = همه نگه داشته می‌شه.
async function pruneUpdateLogs() {
    if (!(await _whenSingleTabReady())) return 0;
    const days = parseInt(appSettings.logRetentionDays) || 0;
    if (!days) return 0;
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    try {
        const n = await db.updateLogs.where('timestamp').below(cutoff).delete();
        updateLogsCache = updateLogsCache.filter(l => l.timestamp >= cutoff);
        return n;
    } catch (e) {
        _reportWriteFailure(e, 'pruneUpdateLogs', 'خطا در پاک‌سازی گزارش‌های قدیمی.');
        return false;
    }
}

// === تنظیم نسخه اپ در هدر (داینامیک از APP_VERSION) ===
function syncAppVersionToHeader() {
    const versionEl = document.getElementById('headerVersion');
    if (versionEl && typeof APP_VERSION !== 'undefined') {
        versionEl.textContent = `v${APP_VERSION}`;
        // افزودن tooltip برای نمایش تاریخ بیلد (اختیاری)
        versionEl.title = `نسخه ${APP_VERSION} — ساخت: ${fmtDate(APP_BUILD_DATE)}`;
    }
}

// متغیر سراسری برای ذخیره حالت مرتب‌سازی تب کالکشن
// ===== 25. مرتب‌سازی کالکشن و بازیگر (Collection & actor sort) =====
window.collectionSortMode = 'default';

// وقتی کاربر از منوی آبشاری گزینه جدیدی انتخاب می‌کند
window.applyCollectionSort = () => {
    const select = document.getElementById('collectionSortSelect');
    if (select) {
        window.collectionSortMode = select.value;
        // طبق مانیفست: استفاده از تابع هوشمند برای رفرش تب فعلی بدون ریلود صفحه
        if (typeof refreshCurrentTab === 'function') {
            refreshCurrentTab();
        } else if (typeof renderCurrentCollectionItems === 'function') {
            renderCurrentCollectionItems();
        }
    }
};

// موتور اصلی مرتب‌سازی فیلم‌های یک کالکشن (اعمال در حافظه RAM)
window.sortArrayForCollection = (arr) => {
    const mode = window.collectionSortMode || 'default';
    if (mode === 'default') return arr; // بدون تغییر ترتیب

    // ایجاد یک کپی (Shallow Copy) تا آرایه اصلی رم دستخوش تغییر مرجع نشود
    return [...arr].sort((a, b) => {
        if (mode === 'rating_desc') {
            // قانون مانیفست: جلوگیری از NaN شدن با || 0
            const rA = parseFloat(a.imdbRating) || 0;
            const rB = parseFloat(b.imdbRating) || 0;
            return rB - rA;
        }
        if (mode === 'year_desc') {
            const yA = parseInt(a.year) || 0;
            const yB = parseInt(b.year) || 0;
            return yB - yA;
        }
        if (mode === 'title_asc') {
            const tA = (a.title || '').toString();
            const tB = (b.title || '').toString();
            return tA.localeCompare(tB, 'en', { sensitivity: 'base' });
        }
        return 0;
    });
};

// متغیر سراسری برای ذخیره حالت مرتب‌سازی تب بازیگران
window.actorSortMode = 'alpha_asc';

// وقتی کاربر از منوی آبشاری گزینه جدیدی انتخاب می‌کند
window.applyActorSort = () => {
    const select = document.getElementById('actorSortSelect');
    if (select) {
        window.actorSortMode = select.value;
        // فراخوانی رندر تب بازیگران برای اعمال تغییرات
        if (typeof renderActorsTab === 'function') {
            renderActorsTab();
        }
    }
};