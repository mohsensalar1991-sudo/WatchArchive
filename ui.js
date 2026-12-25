// APP_VERSION = 4.20.1 //

// ================================================================
// WatchArchive — ui.js
// ساختار فایل بر اساس بخش‌ها: هر بخش با سربرگ «// ===== N. عنوان =====» شروع می‌شود
// و در فهرست مطالب زیر آمده؛ تابع تازه فقط داخل بخش خودش نوشته می‌شود.
// ================================================================
//
// TOC
// 1. ابزارهای ساخت کارت (Card builders)
// 2. جعبهٔ فیلتر و تب دیده‌شده‌ها (Filter status & watched)
// 3. لیست تماشا (Watchlist)
// 4. کالکشن‌ها (Collections)
// 5. آمار و گزارش (Stats)
// 6. یادآوری بک‌آپ (Backup reminder)
// 7. ثبت تماشا و ویرایش (Mark watched & edit)
// 8. موتور overlay و پیش‌نمایش آیتم (Overlay engine & item preview)
// 9. اسکرول و ناوبری صفحه (Scroll & navigation)
// 10. پنل تنظیمات (Settings)
// 11. بازگشت به بالا، پاک‌سازی و بروزرسانی آیتم (Scroll-to-top & data tools)
// 12. مودال تصویر و کلید Escape (Image modal & Escape)
// 13. جستجو، فیلترها و خروجی CSV (Search, filters & CSV)
// 14. فصل‌های جدید و تب‌های لیست تماشا (New seasons & watchlist tabs)
// 15. پاک‌سازی فیلترها، انتخاب گروهی و رندوم (Reset filters, bulk & random)
// 16. دکتر دیتابیس و شفای خاموش (Database Doctor)
// 17. فیلتر کشور و امتیاز، پرش از آمار (Country/rating & drill-down)
// 18. برترین‌های لیست تماشا (Watchlist bests)
// 19. صف تماشا (Watch queue)
// 20. سطل آشغال (Trash)
// 21. پیشنهاد هوشمند یادداشت‌ها (Smart notes)
// 22. بازیگران (Actors)
// 23. پنل Error Boundary (Error boundary panel)
// TOC

// ===== 1. ابزارهای ساخت کارت (Card builders) =====

// ===============================
// 🆕 Shared Card-Building Helpers (Phase 2 — یکپارچه‌سازی منطق تکراری)
// این چهار تابع، منطق مشترکِ پوستر / نشان IMDb / امتیاز شخصی / تگ‌های ژانر رو که
// قبلاً به‌طور کامل و مستقل هم در renderItemCard هم در renderTrash تکرار شده بود
// یکی می‌کنن. هر پارامتر اختیاری، دقیقاً همون تفاوت بصری‌ای که قبلاً بین این دو
// تابع وجود داشت حفظ می‌کنه (رفتار قبلی هیچ‌کدوم عوض نشده، فقط کد یکی شده) —
// به‌جز دو مورد که صریحاً پایین‌تر مستند شده‌ن.
//
// عمداً renderActorCard از این توابع استفاده نمی‌کنه: عکس پروفایل بازیگر
// (پوشه/نام‌فایل/بدون قابلیت زوم) و پوستر فیلموگرافی (fallback مخصوص حالت
// بدون tmdbId، طبق مانیفیست بند ۸ در Data Integrity) منطق واقعاً متفاوتی
// دارن، نه یه تکرار ساده — یکی‌کردنشون باعث می‌شد این تفاوت‌های عمدی گم بشن.
// ===============================

function _localPosterPath(item) {
    const localFileName = item.imdbID ? `${item.imdbID}.jpg` : `local_${item.id}.jpg`;
    return `data/posters/${localFileName}`;
}

/**
 * ساخت HTML پوستر با استراتژی Hybrid Pathing (لوکال → ریموت → fallback خاکستری)
 * مطابق مانیفیست اصل ۶.
 * @param {object} item - آیتم رسانه‌ای (title, id, imdbID, posterUrl)
 * @param {object} [opts]
 * @param {boolean} [opts.alwaysRender=false] - true = حتی بدون posterUrl هم عکس fallback نشون داده می‌شه (رفتار قبلی Trash). false = بدون posterUrl هیچ عنصری رندر نمی‌شه (رفتار قبلی کارت اصلی).
 * @param {boolean} [opts.clickable=true] - وقتی posterUrl واقعی داریم و این true باشه، پوستر با data-action="view-image" قابل کلیک/زوم می‌شه.
 * @param {string} [opts.wrapperClass='item-poster'] - کلاس CSS دیو بیرونی
 * @returns {string} HTML پوستر یا رشته خالی
 */
function buildPosterHtml(item, opts = {}) {
    const { alwaysRender = false, clickable = true, wrapperClass = 'item-poster' } = opts;
    const fallbackImage = 'data/posters/Without-Poster.jpg';

    const rawHasUrl = item.posterUrl && item.posterUrl !== 'N/A';
    const safeRemote = rawHasUrl ? escapeHtml(sanitizeUrl(item.posterUrl)) : '';
    const hasRemote = !!safeRemote; // اگه بعد از sanitize خالی شد، مثل نداشتن posterUrl در نظر گرفته می‌شه (رفتار قبلی هر دو تابع)

    if (!hasRemote && !alwaysRender) return '';

    const safeTitle = escapeHtml(item.title);
    const localPath = escapeHtml(_localPosterPath(item));

    // فقط وقتی posterUrl واقعی داریم قابل کلیک/زوم می‌شه؛ حالت alwaysRender بدون
    // posterUrl فقط یه placeholder ساکنه (چیزی برای زوم کردن روش وجود نداره)
    const isClickable = clickable && hasRemote;
    const clickAttrs = isClickable ? ` data-action="view-image" data-url="${safeRemote}" data-title="${safeTitle}"` : '';
    const pointerStyle = isClickable ? ' style="pointer-events:none;"' : '';

    return `<div class="${wrapperClass}"${clickAttrs}>
                <img src="${localPath}" 
                     ${safeRemote ? `data-remote="${safeRemote}"` : ''}
                     alt="${safeTitle}" 
                     loading="lazy" 
                     onerror="if(this.getAttribute('data-remote')){ this.src=this.getAttribute('data-remote'); this.removeAttribute('data-remote'); } else { this.src='${fallbackImage}'; this.onerror=null; }"${pointerStyle}>
              </div>`;
}

/**
 * ساخت HTML نشان امتیاز IMDb با شرط سخت‌گیرانه چهارگانه (مانیفیست اصل ۳ — Zero Display Rule).
 * 🔧 توجه: نسخه‌ی قبلی renderTrash روی href فقط sanitizeUrl می‌زد نه escapeHtml؛ نسخه‌ی
 * renderItemCard هر دو رو داشت. اینجا طبق Security Protocol بند ۵ مانیفیست، نسخه‌ی
 * امن‌تر (sanitize + escape) برای هر دو محل استفاده می‌شه.
 * @param {object} item
 * @param {object} [opts]
 * @param {string} [opts.fontSize] - اگه ست بشه، سایز فونت این نشان رو override می‌کنه
 */
function buildImdbBadgeHtml(item, opts = {}) {
    const { fontSize = '' } = opts;
    // 🔧 v4.17.4 (نکتهٔ ۱۰ ممیزی): شرط چهارگانه از هلپر مشترک core.js (همان شرط رادارها هم از آن استفاده می‌کند)
    if (!hasImdbRating(item)) return '';
    const link = escapeHtml(sanitizeUrl(item.imdbLink));
    const ratingText = escapeHtml(imdbRatingText(item));
    const styleAttr = fontSize ? ` style="font-size:${fontSize};"` : '';
    // 🔧 v4.17.3 (باگ ۱۵): اگر imdbLink خالی/N/A باشد (مثلاً آیتم TMDB بدون external_ids.imdb_id)،
    // به‌جای <a href=""> (کلیک → تب خالی/آدرس خود برنامه) یک <span> بدون لینک برمی‌گردانیم —
    // نشان دیده می‌شود ولی کلیک‌پذیر نیست (همان کلاس، همان ظاهر).
    if (!link) return `<span class="imdb-badge-link"${styleAttr}><i class="fab fa-imdb"></i> ${ratingText}</span>`;
    return `<a href="${link}" target="_blank" rel="noopener noreferrer" class="imdb-badge-link"${styleAttr}><i class="fab fa-imdb"></i> ${ratingText}</a>`;
}

/**
 * ساخت HTML امتیاز شخصی کاربر — همون شرط سه‌گانه‌ی Zero Display Rule (مانیفیست اصل ۳)
 * که برای myRating هم دقیقاً مثل imdbRating لازمه (عدد صفر معتبره).
 * 🔧 v4.13.0: رنگ و وزن از کلاس‌های .my-rating / .my-rating--none (نه inline-style و رنگ سخت‌کد).
 * @param {object} item
 * @param {object} [opts]
 * @param {string} [opts.className=''] - کلاس اضافه (مثلاً اندازه‌ی کوچک‌تر: my-rating--sm)
 */
function buildMyRatingHtml(item, opts = {}) {
    const { className = '' } = opts;
    const hasRating = item.myRating !== null && item.myRating !== undefined && item.myRating !== '';
    if (hasRating) {
        return `<span class="my-rating${className ? ' ' + className : ''}"><i class="fas fa-star"></i> امتیاز من: ${escapeHtml(String(item.myRating))}</span>`;
    }
    return `<span class="my-rating my-rating--none${className ? ' ' + className : ''}">بدون امتیاز</span>`;
}

/**
 * ساخت HTML تگ‌های ژانر.
 * @param {array} genres
 * @param {object} [opts]
 * @param {boolean} [opts.clickable=true] - true = هر تگ data-action="filter-genre" می‌گیره (فیلتر کل صفحه با کلیک)
 * @param {number|null} [opts.limit=null] - اگه عدد بدی، فقط N تای اول نمایش داده می‌شه
 * @param {string} [opts.fontSize] - اختیاری، override سایز فونت
 */
function buildGenreTagsHtml(genres, opts = {}) {
    const { clickable = true, limit = null, fontSize = '' } = opts;
    let list = genres || [];
    if (limit !== null) list = list.slice(0, limit);
    return list.map(engGenre => {
        const persianName = genreMap[engGenre] || engGenre;
        const styleBits = [];
        if (clickable) styleBits.push('cursor:pointer;');
        if (fontSize) styleBits.push(`font-size:${fontSize};`);
        const styleAttr = styleBits.length ? ` style="${styleBits.join(' ')}"` : '';
        const actionAttr = clickable ? ` data-action="filter-genre" data-value="${escapeHtml(engGenre)}"` : '';
        return `<span class="genre-tag"${styleAttr}${actionAttr}>${escapeHtml(persianName)}</span>`;
    }).join('');
}

function renderItemCard(item, isWatchlist, isCollectionItem = false) {
    // تعیین کلاس استایل بر اساس نوع آیتم
    const className = isWatchlist ? (item.reWatch ? 'rewatch-item' : 'unwatched-item') : (item.type === 'movie' ? 'movie-item' : 'series-item');
    
    // آماده‌سازی داده‌های متنی
    const safeTitle = escapeHtml(item.title);
    const safeYear = escapeHtml(String(item.year));
    const titleHtml = `<div class="item-title-row">
                         <span class="item-year-text">(${safeYear})</span>
						 <span class="title-text">${safeTitle}</span> 
                       </div>`;
    
    // نشان IMDb (تابع مشترک با renderTrash — Phase 2، مانیفیست اصل ۳ حفظ شده)
    const imdbBadge = buildImdbBadgeHtml(item);

    // تگ‌های ژانر (تابع مشترک با renderTrash — Phase 2)
    const genresHtml = buildGenreTagsHtml(item.genres, { clickable: true });

    // اطلاعات کارگردان و بازیگران
    let creditsHtml = '';
    if (item.director && item.director !== 'N/A') creditsHtml += `کارگردان: <span class="credit-names">${generateLinkedNames(item.director)}</span>`;
    if (item.actors && item.actors !== 'N/A') {
        const mainActorsArray = item.actors.split(',').slice(0, 3).join(','); 
        if (creditsHtml) creditsHtml += ' <span class="credit-sep">|</span> ';
        creditsHtml += `بازیگران: <span class="credit-names">${generateLinkedNames(mainActorsArray)}</span>`;
    }

    // دکمه‌های عملیاتی — 🔧 v4.13.0: دکمه‌ی آیکنیِ یکدست (.act) به‌جای .btn-sm + رنگ inline؛ «تماشا کردم» دکمه‌ی گردِ .ui-btn
    const safeItemId = escapeHtml(String(item.id));
    const act = (cls, action, title, icon, extra = '') => `<button type="button" class="act ${cls}${extra ? ' ' + extra : ''}" data-action="${action}" data-id="${safeItemId}" title="${title}" aria-label="${title}"><i class="fas fa-${icon}"></i></button>`;
    let actionsHtml = isCollectionItem
        ? act('act--danger', 'remove-from-collection', 'خارج کردن از لیست', 'minus-circle')   // داخل تب کالکشن: خارج کردن (Minus)
        : act('act--danger', 'delete', 'حذف', 'trash');                                      // سایر تب‌ها: انتقال به سطل آشغال

    const commonActions = [
        act('act--primary', 'refresh-data', 'بروزرسانی', 'cloud-download-alt'),
        act('act--success', 'add-to-collection', 'لیست', 'plus'),
        act('act--primary', 'edit', 'ویرایش', 'edit')
    ].join('');

    if (isWatchlist) {
        // 🆕 v4.4.0: دکمه‌ی افزودن/حذف از صف تماشا — فقط رو آیتم‌های هنوز-ندیده
        const inQueue = appSettings.watchQueue && appSettings.watchQueue.includes(item.id);
        actionsHtml = `
            <button type="button" class="ui-btn ui-btn--success ui-btn--sm" data-action="mark-watched" data-id="${safeItemId}"><i class="fas fa-check"></i> تماشا کردم</button>
            ${act('act--primary act--queue', 'toggle-watch-queue', inQueue ? 'حذف از صف تماشا' : 'افزودن به صف تماشا', 'bookmark', inQueue ? 'is-active' : '')}
            ${commonActions} ${actionsHtml}
        `;
    } else {
        actionsHtml = `${commonActions} ${act('act--rewatch', 'toggle-rewatch', 'تماشای دوباره', 'sync-alt', item.reWatch ? 'is-active' : '')} ${actionsHtml}`;
    }

    // امتیاز من (تابع مشترک با renderTrash — Phase 2، مانیفیست اصل ۳ حفظ شده)
    const myRatingText = buildMyRatingHtml(item);

    let statusText = '';
    if (item.type === 'series') {
        const wToStr = String(item.watchedTo || '').trim();
        const extractedNum = wToStr.match(/\d+/) ? wToStr.match(/\d+/)[0] : wToStr;
        const seasonInfo = item.watchedTo ? `تا فصل ${escapeHtml(extractedNum)} دیده‌شده` : 'شروع نشده';
        statusText = `<span class="status-series"><i class="fas fa-tv"></i> ${seasonInfo}</span>`;
    } else {
        const runtimeInfo = item.runtime ? `${escapeHtml(String(item.runtime))} دقیقه` : 'زمان نامشخص';
        statusText = `<span class="status-movie"><i class="fas fa-clock"></i> ${runtimeInfo}</span>`;
    }

    const metaRowHtml = `
        <div class="item-meta-row">
            ${myRatingText}
            <span class="meta-sep"></span>
            ${statusText}
        </div>`;

    // پوستر (تابع مشترک با renderTrash — Phase 2، مانیفیست اصل ۶ حفظ شده)
    const posterHtml = buildPosterHtml(item, { alwaysRender: false, clickable: true, wrapperClass: 'item-poster' });
    
    let nsTagHtml = '';
    if (item.isNewSeasonQueue) nsTagHtml = `<div class="ns-card-tag"><i class="fas fa-fire"></i> فصل جدید</div>`;

    let bulkCheckboxHtml = '';
    if (isBulkMode) {
        const isChecked = selectedItems.has(item.id) ? 'checked' : '';
        bulkCheckboxHtml = `<input type="checkbox" class="bulk-checkbox" data-action="bulk-select" data-id="${safeItemId}" ${isChecked}>`;
    }

    // ساخت نهایی کارت
    const card = document.createElement('div');
    card.id = `media-card-${item.id}`; 
    card.className = `item-card ${className} ${posterHtml ? 'has-poster' : ''}`;
    const safeNotes = item.notes ? escapeHtml(item.notes) : '';

    card.innerHTML = `
        ${nsTagHtml}
        <div class="card-top-section">
            ${bulkCheckboxHtml} 
            ${posterHtml}
            <div class="item-info-col">
                <div class="item-header">
                    <div class="title-and-meta">
                        ${titleHtml}
                        ${metaRowHtml}
                    </div>
                    ${imdbBadge}
                </div>
                ${creditsHtml ? `<div class="item-credits">${creditsHtml}</div>` : ''}
                ${safeNotes ? `<div class="item-notes" title="${safeNotes}"><span class="item-notes-label"><i class="fas fa-comment-dots"></i> نظر من</span><span class="item-notes-text">${safeNotes}</span></div>` : ''}
            </div>
        </div>
        <div class="item-footer">
            <div class="item-genres">${genresHtml}</div>
            <div class="card-actions">${actionsHtml}</div>
        </div>`;
    return card;
}

// 🆕 v4.4.1: جعبه‌ی «فیلتر فعال / حذف همه» — مشترک بین دیده‌شده‌ها و فهرست‌تماشا.
// هر دو صفحه از همون متغیرهای سراسری (ژانر/کشور/امتیاز) استفاده می‌کنن، پس منطق تشخیصِ
// «فیلتری فعاله یا نه» هم باید یکی باشه — قبلاً currentCountryFilter رو یادش می‌رفت چک کنه.
// ===== 2. جعبهٔ فیلتر و تب دیده‌شده‌ها (Filter status & watched) =====
function updateFilterStatusBox(boxId, toolbarSelector, searchTerm, includeTypeFilter) {
    let filterStatusBox = document.getElementById(boxId);
    if (!filterStatusBox) {
        const toolbar = document.querySelector(toolbarSelector);
        if (toolbar) {
            filterStatusBox = document.createElement('div');
            filterStatusBox.id = boxId;
            filterStatusBox.className = 'filter-status';
            toolbar.appendChild(filterStatusBox);
        }
    }
    if (!filterStatusBox) return;

    const hasTypeFilter = includeTypeFilter && watchlistTypeFilter !== 'all';
    const hasFilter = currentGenreFilter || currentCountryFilter || currentYearFilter || (uiRatingFilter !== 'all') || (searchTerm && searchTerm.length > 0) || hasTypeFilter;

    if (hasFilter) {
        // 🔧 Fix (XSS — مانیفیست اصل ۶): این پیام مستقیماً وارد innerHTML می‌شود؛
        // searchTerm متن خامِ تایپ‌شده توسط کاربر است و بدون escapeHtml می‌توانست
        // مسیر تزریق HTML/اسکریپت باشد. همه‌ی مقادیر دینامیک اینجا escape می‌شوند.
        let msg = 'فیلتر فعال: ';
        if (searchTerm) msg += `جستجو "${escapeHtml(searchTerm)}" `;
        if (currentGenreFilter) msg += `| ژانر: ${escapeHtml(genreMap[currentGenreFilter] || currentGenreFilter)} `;
        if (currentCountryFilter) msg += `| کشور: ${escapeHtml(currentCountryFilter)} `;
        if (currentYearFilter) msg += `| سال: ${escapeHtml(fmtNum(currentYearFilter, { useGrouping: false }))} `; // 🆕 v4.6.1 — 🔧 v4.17.3: ارقام از fmtNum (بدون جداکنندهٔ هزارگان برای سال)
        if (uiRatingFilter !== 'all') {
            // 🔧 Fix#12: شرط صحیح 'unrated' است نه '0' — قبلاً پیام "بدون امتیاز" هرگز نشان داده نمی‌شد
            if (uiRatingFilter === 'unrated') msg += `| بدون امتیاز `;
            else msg += `| امتیاز: ${escapeHtml(fmtNum(uiRatingFilter))} `; // 🔧 v4.17.3: ارقام از fmtNum
        }
        if (hasTypeFilter) msg += `| نوع: ${watchlistTypeFilter === 'movie' ? 'فقط فیلم' : 'فقط سریال'} `;
        filterStatusBox.innerHTML = `<span><i class="fas fa-filter"></i> ${msg}</span><button type="button" class="filter-status-btn" data-action="clear-filters"><i class="fas fa-times"></i> حذف</button>`;
        filterStatusBox.style.display = 'flex';
    } else {
        filterStatusBox.style.display = 'none';
    }
}

function prepareAndRenderWatched(searchTerm = '', focusItemId = null) {
    // 1. نمایش وضعیت فیلتر (کد استاندارد UI)
    // 🔧 v4.4.1: قبلاً اینجا مستقیم hasFilter/filterStatusBox حساب می‌شد، ولی currentCountryFilter
    // رو یادش رفته بود چک کنه (باگی که محسن پیدا کرد) — و معادلی برای فهرست‌تماشا هم اصلاً نداشت.
    // حالا یک تابع مشترک (updateFilterStatusBox) هر دو مورد رو با هم درست می‌کنه.
    updateFilterStatusBox('activeFilterStatus', '#watched .library-toolbar', searchTerm, false);

	let candidates = mediaLibrary.filter(item => item.status === 'watched' && !item.isTrashed);

    // 🆕 v4.1.0: وقتی یک آیتم خاص هدفه (از دکمه‌ی «نمایش در لیست کامل»ِ مودال
    // پیش‌نمایش)، از هر فیلتر دیگه‌ای (جستجو، ژانر، امتیاز) رد می‌شیم — تضمین می‌کنه
    // این آیتم همیشه نشون داده بشه، صرف‌نظر از هر فیلتر باقی‌مونده‌ی دیگه.
    if (focusItemId !== null) {
        candidates = candidates.filter(i => i.id === focusItemId);
    } else {
    if (searchTerm) {
        const term = searchTerm.toLowerCase().trim();
        if (term.startsWith('year:')) { const y = parseInt(term.split(':')[1]); if(!isNaN(y)) candidates = candidates.filter(i => i.year == y); } 
        else if (term.startsWith('rate:>')) { const r = parseFloat(term.split('>')[1]); if(!isNaN(r)) candidates = candidates.filter(i => (i.myRating || 0) >= r); }
        else if (term.startsWith('rate:<')) { const r = parseFloat(term.split('<')[1]); if(!isNaN(r)) candidates = candidates.filter(i => i.myRating !== null && i.myRating !== undefined && i.myRating <= r); }
        else if (term.startsWith('dir:')) { const d = normalizeString(term.slice(4)); candidates = candidates.filter(i => i.director && normalizeString(i.director).includes(d)); }
        else {
            // 🔧 v4.4.2: قبلاً فقط .filter بود، بدون هیچ اولویتی بین «عنوان دقیقاً همینه» و
            // «یه بازیگرش این چند حرف رو داره» — الان با امتیاز مرتب می‌شه (بند ۹۰ منشور).
            candidates = filterAndRankBySearch(candidates, searchTerm);
        }
    }

    if (currentGenreFilter) candidates = candidates.filter(item => item.genres.includes(currentGenreFilter));
    if (currentCountryFilter) candidates = candidates.filter(item => itemMatchesCountryFilter(item, currentCountryFilter));
    if (currentYearFilter) candidates = candidates.filter(item => itemMatchesYearFilter(item, currentYearFilter)); // 🆕 v4.6.1
    if (uiRatingFilter !== 'all') { 
        candidates = candidates.filter(item => { 
            if (uiRatingFilter === 'unrated') return item.myRating === null || item.myRating === undefined || item.myRating === ''; 
            // اگر کاربر امتیاز ۰ را انتخاب کرده بود
            if (item.myRating === null || item.myRating === undefined || item.myRating === '') return false;
            return Math.round(item.myRating) === parseInt(uiRatingFilter); 
        }); 
    }
    }

    // جدا کردن فیلم و سریال
    filteredMovies = candidates.filter(i => i.type === 'movie');
    filteredSeries = candidates.filter(i => i.type === 'series');

    // بروزرسانی شمارنده‌ها
    document.getElementById('movieCount').textContent = filteredMovies.length;
    document.getElementById('seriesCount').textContent = filteredSeries.length;
    
    // 3. پاک‌سازی کامل لیست‌های HTML (حیاتی برای جلوگیری از تکرار)
    document.getElementById('movieList').innerHTML = '';
    document.getElementById('seriesList').innerHTML = '';

    // 🆕 v4.1.0: حالت «نتیجه‌ی مستقیم» — وقتی واقعاً جستجوی متنی یا نمایش متمرکز روی
    // یک آیتم فعاله، به‌جای سیستم windowing (که برای هزاران آیتمِ حالت مرور طراحی شده)،
    // نتیجه‌ها که همیشه معدودن مستقیم و کامل رندر می‌شن — بدون batch، بدون
    // IntersectionObserver، بدون هیچ‌کدوم از مسابقه‌های async که قبلاً گرفتارشون بودیم.
    const isDirectResultsMode = !!searchTerm || focusItemId !== null;
    _updateWatchedResultsBanner(isDirectResultsMode, filteredMovies.length + filteredSeries.length, searchTerm, focusItemId, candidates[0]);

    if (isDirectResultsMode) {
        const movieFrag = document.createDocumentFragment();
        filteredMovies.forEach(item => movieFrag.appendChild(_safeRenderItemCard(item, false)));
        document.getElementById('movieList').appendChild(movieFrag);

        const seriesFrag = document.createDocumentFragment();
        filteredSeries.forEach(item => seriesFrag.appendChild(_safeRenderItemCard(item, false)));
        document.getElementById('seriesList').appendChild(seriesFrag);

        // ایندکس‌ها رو به انتهای آرایه می‌بریم (چون همه رو همین الان رندر کردیم)، تا اگه
        // به هر دلیلی جایی loadNextBatch صدا زده بشه، بی‌خطر و بدون تکرار early-return کنه.
        indices.movie = filteredMovies.length;
        indices.series = filteredSeries.length;
        _clearBatchTracking('movie');
        _clearBatchTracking('series');
    } else {
        // 4. ریست کردن ایندکس‌ها (حیاتی برای شروع از صفر)
        indices.movie = 0;
        indices.series = 0;
        // 🆕 Fase 4: ردیابی windowing هم باید هم‌زمان با DOM قدیمی پاک شود
        _clearBatchTracking('movie');
        _clearBatchTracking('series');

        // 5. لود کردن فقط یک بچ (مثلاً 40 تایی)
        loadNextBatch('movie');
        loadNextBatch('series');
    }
}

// 🆕 v4.1.0: بنر بالای تب دیده‌شده‌ها — نشون می‌ده جستجو چند نتیجه داشته، یا این‌که
// در حالت نمایش‌متمرکزِ یک آیتم خاص هستیم. قبل از این تغییر، هیچ نشونه‌ی روشنی برای
// «آیا چیزی پیدا شد یا نه» جز اسکرول‌کردن و چشمی‌چک‌کردن وجود نداشت.
function _updateWatchedResultsBanner(isActive, totalCount, searchTerm, focusItemId, focusItem) {
    const banner = document.getElementById('watchedResultsBanner');
    if (!banner) return;
    if (!isActive) {
        banner.style.display = 'none';
        return;
    }
    banner.style.display = 'flex';
    if (focusItemId !== null) {
        const title = focusItem ? escapeHtml(focusItem.title) : '';
        banner.innerHTML = `<span><i class="fas fa-crosshairs"></i> نمایش متمرکز: <strong>${title}</strong></span><button type="button" data-action="exit-focus-view" class="ui-btn ui-btn--ghost ui-btn--sm"><i class="fas fa-times"></i> نمایش کل آرشیو</button>`;
    } else if (totalCount === 0) {
        banner.innerHTML = `<span class="no-results"><i class="fas fa-search"></i> هیچ نتیجه‌ای برای «${escapeHtml(searchTerm)}» توی آرشیو دیده‌شده‌ها پیدا نشد.</span>`;
    } else {
        banner.innerHTML = `<span><i class="fas fa-search"></i> ${fmtNum(totalCount)} نتیجه برای «${escapeHtml(searchTerm)}»</span>`;
    }
}

window.exitFocusView = () => {
    const input = document.getElementById('masterSearchInput');
    if (input) input.value = '';
    prepareAndRenderWatched('');
};


// ===== 3. لیست تماشا (Watchlist) =====
function prepareAndRenderWatchlist(searchTerm = '', focusItemId = null) {
    checkAndRenderNewSeasons(); // بررسی رادار

    // 🆕 v4.4.1: جعبه‌ی «فیلتر فعال / حذف همه» — قبلاً این صفحه اصلاً نداشتش (فقط دیده‌شده‌ها
    // داشت، و چون هردو یک id مشترک رو می‌جستن، این‌جا هیچ‌وقت درست ظاهر نمی‌شد). includeTypeFilter
    // را true می‌دیم چون این صفحه یک فیلتر بیشتر (نوع: همه/فیلم/سریال) هم داره که دیده‌شده‌ها نداره.
    updateFilterStatusBox('watchlistActiveFilterStatus', '#watchlistFilterRow2', searchTerm, true);

    let candidates = mediaLibrary.filter(item => (item.status === 'watchlist' || item.reWatch || item.isNewSeasonQueue) && !item.isTrashed);

    // 🆕 v4.2.0: مثل دیده‌شده‌ها (بند ۴۰ منشور)، وقتی focusItemId ست شده باشه، همه‌ی
    // فیلترهای دیگه (جستجو، نوع) بای‌پس می‌شن — تضمین می‌کنه این یک آیتم همیشه پیدا بشه.
    if (focusItemId !== null) {
        candidates = candidates.filter(i => i.id === focusItemId);
    } else {
    // 🆕 v3.4.0: فیلتر متنی — قبلاً این تابع اصلاً پارامتر searchTerm نمی‌گرفت، حتی
    // وقتی صداکننده‌هایی مثل setWatchlistFilter از قبل این مقدار رو پاس می‌دادن.
    // همون الگوی normalizeString که در دیده‌شده‌ها هست، اینجا هم اعمال می‌شه.
    if (searchTerm) {
        // 🔧 v4.4.2: همون رفع باگ دیده‌شده‌ها — رتبه‌بندی به‌جای فیلتر ساده (بند ۹۰ منشور)
        candidates = filterAndRankBySearch(candidates, searchTerm);
    }

    // ۲. اعمال فیلتر نوع (فقط فیلم/سریال)
    if (watchlistTypeFilter !== 'all') {
        candidates = candidates.filter(item => item.type === watchlistTypeFilter);
    }

    // 🆕 v4.4.0: یکپارچه‌سازی نوار فیلتر — همون ژانر/امتیاز/کشوری که توی دیده‌شده‌ها هست، اینجا هم.
    // عمداً سینتکس پیشرفته‌ی جستجو (year:, rate:>, dir:) اینجا اضافه نشده — اکثرش برای
    // آیتم‌های هنوز-ندیده بی‌معنیه (منشور بند ۳۴). امتیاز من هم فقط روی رواتچ/فصل‌جدید معنا داره
    // چون آیتم تازه‌ی ندیده هنوز امتیاز شخصی نداره.
    if (currentGenreFilter) candidates = candidates.filter(item => item.genres.includes(currentGenreFilter));
    if (currentCountryFilter) candidates = candidates.filter(item => itemMatchesCountryFilter(item, currentCountryFilter));
    if (currentYearFilter) candidates = candidates.filter(item => itemMatchesYearFilter(item, currentYearFilter)); // 🆕 v4.6.1
    if (uiRatingFilter !== 'all') {
        candidates = candidates.filter(item => {
            if (uiRatingFilter === 'unrated') return item.myRating === null || item.myRating === undefined || item.myRating === '';
            if (item.myRating === null || item.myRating === undefined || item.myRating === '') return false;
            return Math.round(item.myRating) === parseInt(uiRatingFilter);
        });
    }
    }

    // 🆕 v4.2.0: در حالت جستجو/نمایش‌متمرکز، ردیف «بهترین‌ها» حواس‌پرت‌کننده‌ست — مخفی می‌شه.
    // 🆕 v4.4.0: صف تماشا هم همین قاعده رو داره.
    const isDirectResultsMode = !!searchTerm || focusItemId !== null;
    if (isDirectResultsMode) {
        document.getElementById('watchlistBestsContainer').style.display = 'none';
        document.getElementById('watchQueueContainer').style.display = 'none';
    } else {
        renderWatchlistBests(candidates);
        renderWatchQueue();
    }

    // ۳. دسته‌بندی برای ستون‌ها
    filteredNewSeasons = candidates.filter(i => i.isNewSeasonQueue);
    filteredRewatch = candidates.filter(i => i.reWatch && !i.isNewSeasonQueue);
    filteredUnwatched = candidates.filter(i => i.status === 'watchlist' && !i.reWatch && !i.isNewSeasonQueue);

    // ۴. بروزرسانی شمارنده‌ها
    document.getElementById('newSeasonQueueCount').textContent = filteredNewSeasons.length;
    document.getElementById('rewatchCount').textContent = filteredRewatch.length;
    document.getElementById('unwatchedCount').textContent = filteredUnwatched.length;

    // ۵. پاکسازی لیست‌ها قبل از لود جدید
    document.getElementById('newSeasonQueueList').innerHTML = '';
    document.getElementById('rewatchList').innerHTML = '';
    document.getElementById('unwatchedList').innerHTML = '';

    _updateWatchlistResultsBanner(isDirectResultsMode, filteredRewatch.length + filteredUnwatched.length + filteredNewSeasons.length, searchTerm, focusItemId, candidates[0]);

    if (isDirectResultsMode) {
        // 🆕 v4.2.0: مستقیم و کامل، بدون windowing — همون الگوی دقیق دیده‌شده‌ها (بند ۴۰)
        const rwFrag = document.createDocumentFragment();
        filteredRewatch.forEach(item => rwFrag.appendChild(_safeRenderItemCard(item, true)));
        document.getElementById('rewatchList').appendChild(rwFrag);

        const uwFrag = document.createDocumentFragment();
        filteredUnwatched.forEach(item => uwFrag.appendChild(_safeRenderItemCard(item, true)));
        document.getElementById('unwatchedList').appendChild(uwFrag);

        indices.rewatch = filteredRewatch.length;
        indices.unwatched = filteredUnwatched.length;
        _clearBatchTracking('rewatch');
        _clearBatchTracking('unwatched');
    } else {
        indices.rewatch = 0;
        indices.unwatched = 0;
        // 🆕 Fase 4: ردیابی windowing هم باید هم‌زمان با DOM قدیمی پاک شود
        _clearBatchTracking('rewatch');
        _clearBatchTracking('unwatched');

        // لود کردن سری اول (مثلاً ۴۰ تای اول)
        loadNextBatch('rewatch');
        loadNextBatch('unwatched');
    }

    // بخش "فصل‌های جدید" چون معمولاً تعدادش کم است، همیشه کامل لود می‌شود (اما با کارت استاندارد)
    const nsContainer = document.getElementById('newSeasonQueueList');
    const nsFragment = document.createDocumentFragment();
    filteredNewSeasons.forEach(item => {
         nsFragment.appendChild(_safeRenderItemCard(item, true)); // 🔧 v3.5.1: قبلاً یک آیتم خراب کل بخش رادار رو خالی می‌کرد
    });
    nsContainer.appendChild(nsFragment);
}

// 🆕 v4.2.0: بنر نتیجه‌ی فهرست‌تماشا — دقیقاً هم‌الگو با _updateWatchedResultsBanner (بند ۴۰)
function _updateWatchlistResultsBanner(isActive, totalCount, searchTerm, focusItemId, focusItem) {
    const banner = document.getElementById('watchlistResultsBanner');
    if (!banner) return;
    if (!isActive) {
        banner.style.display = 'none';
        return;
    }
    banner.style.display = 'flex';
    if (focusItemId !== null) {
        const title = focusItem ? escapeHtml(focusItem.title) : '';
        banner.innerHTML = `<span><i class="fas fa-crosshairs"></i> نمایش متمرکز: <strong>${title}</strong></span><button type="button" data-action="exit-watchlist-focus-view" class="ui-btn ui-btn--ghost ui-btn--sm"><i class="fas fa-times"></i> نمایش کل فهرست</button>`;
    } else if (totalCount === 0) {
        banner.innerHTML = `<span class="no-results"><i class="fas fa-search"></i> هیچ نتیجه‌ای برای «${escapeHtml(searchTerm)}» توی فهرست تماشا پیدا نشد.</span>`;
    } else {
        banner.innerHTML = `<span><i class="fas fa-search"></i> ${fmtNum(totalCount)} نتیجه برای «${escapeHtml(searchTerm)}»</span>`;
    }
}

window.exitWatchlistFocusView = () => {
    const input = document.getElementById('masterSearchInput');
    if (input) input.value = '';
    prepareAndRenderWatchlist('');
};

// ===== 4. کالکشن‌ها (Collections) =====
let currentCollectionId = null;

async function createNewCollection() {
    const name = await showCustomPrompt('لطفاً نام لیست جدید را وارد کنید:', 'ساخت لیست جدید');

    if (!name || !name.trim()) {
        showToast('ایجاد لیست جدید لغو شد.\nنامی برای لیست وارد نشد.', { type: 'info' });
        return false;
    }

    const newCollection = {
        name: name.trim(),
        createdDate: new Date().toISOString()
    };

    try {
        const id = await db.collections.add(newCollection);
        collectionsLibrary.push({ id, ...newCollection });
        loadCollectionsList();
        showToast(`لیست جدید «${newCollection.name}» با موفقیت ایجاد شد.`, { type: 'success' });
        return true;
    } catch (e) {
        _reportWriteFailure(e, 'createNewCollection', 'خطا در ایجاد لیست جدید.\nلطفاً دوباره تلاش کنید.');
        return false;
    }
}

function loadCollectionsList() {
  const collectionsList = document.getElementById('collectionsList');
  const collectionModalList = document.getElementById('collectionModalList');

  collectionsList.innerHTML = '';
  collectionModalList.innerHTML = '';

  // مرتب‌سازی الفبایی هوشمند برای نمایش بهتر (بدون دستکاری دیتابیس اصلی رم)
  const sortedCollections = [...(collectionsLibrary || [])].sort((a, b) => {
    return a.name.localeCompare(b.name, 'fa', { sensitivity: 'base' });
  });

  // 🆕 v4.4.2: فیلتر نام لیست‌ها (سایدبار) — فقط روی نمایش سایدبار اثر داره، نه روی
  // مودالِ «افزودن به لیست» (اونجا باید همیشه همه‌ی لیست‌ها در دسترس باشن).
  const navFilter = normalizeString(collectionsNavFilter || '');
  let shownInNav = 0;

  sortedCollections.forEach(col => {

    const safeName = escapeHtml(col.name);

    // ✅ شمارش آیتم‌ها از RAM (با رعایت سطل زباله)
    const count = mediaLibrary.filter(it => it.collectionIds && it.collectionIds.includes(col.id) && !it.isTrashed).length;

    // ✅ آیتم سایدبار با کلاس درست
    if (!navFilter || normalizeString(col.name).includes(navFilter)) {
      const nav = document.createElement('div');
      nav.className = 'collection-item-nav';
      nav.dataset.id = String(col.id);
      nav.innerHTML = `<span>${safeName}</span><span class="badge">${count}</span>`;
      nav.addEventListener('click', () => selectCollection(col.id, col.name, nav));
      collectionsList.appendChild(nav);
      shownInNav++;
    }

    // ✅ لیست داخل مودال افزودن به کالکشن
    const option = document.createElement('div');
    option.className = 'collection-option';
    // 🔧 Fix: استفاده از createElement + addEventListener به جای innerHTML با inline onclick (مانیفیست اصل ۱۹)
    const optionSpan = document.createElement('span');
    optionSpan.textContent = col.name;
    const optionBtn = document.createElement('button');
    optionBtn.className = 'ui-btn ui-btn--primary ui-btn--sm';
    optionBtn.textContent = 'افزودن';
    optionBtn.addEventListener('click', () => addItemToCollection(col.id));
    option.appendChild(optionSpan);
    option.appendChild(optionBtn);
    collectionModalList.appendChild(option);
  });

  if (sortedCollections.length === 0) {
    collectionsList.innerHTML = emptyStateHtml('layer-group', 'هنوز کالکشنی نداری', 'با «ساخت لیست جدید» اولین کالکشنت را بساز.', { small: true });
  } else if (navFilter && shownInNav === 0) {
    collectionsList.innerHTML = emptyStateHtml('search', 'لیستی با این نام پیدا نشد', '', { small: true });
  }

  // اگر قبلاً کالکشن انتخاب شده، دوباره هایلایتش کن
  if (currentCollectionId) {
    const el = collectionsList.querySelector(`.collection-item-nav[data-id="${currentCollectionId}"]`);
    const col = (collectionsLibrary || []).find(c => c.id === currentCollectionId);
    if (col && el) selectCollection(currentCollectionId, col.name, el);
  }
}

// 🆕 v4.4.2: جستجوی بین نام لیست‌ها در سایدبار کالکشن‌ها
window.filterCollectionsNav = (val) => {
    collectionsNavFilter = val || '';
    loadCollectionsList();
};

function selectCollection(id, name, element) {
  currentCollectionId = id;

  // اگر name پاس داده نشد، از RAM پیدا کن (مقاوم‌سازی)
  if (!name) {
    const col = (collectionsLibrary || []).find(c => c.id === id);
    name = col ? col.name : '';
  }

  // 🔧 v4.4.3: عنوان حالا در صورت بلندبودن با «...» کوتاه می‌شه (CSS)، پس نام کامل رو
  // توی tooltip هم می‌ذاریم تا از دست نره.
  const titleEl = document.getElementById('activeCollectionTitle');
  titleEl.textContent = name || 'بدون نام';
  titleEl.title = name || 'بدون نام';
  document.getElementById('activeCollectionHeader').style.display = 'flex';

  document.querySelectorAll('.collection-item-nav').forEach(el => el.classList.remove('active'));
  if (!element) {
    element = document.querySelector(`.collection-item-nav[data-id="${id}"]`);
  }
  if (element) element.classList.add('active');

  // 🆕 v4.3.0: با عوض‌شدن لیست، جستجوی لیست قبلی نباید باقی بمونه
  const filterInput = document.getElementById('collectionFilterInput');
  if (filterInput) filterInput.value = '';

  renderCurrentCollectionItems();
}

function renderCurrentCollectionItems(searchTerm = '') {
    if (!currentCollectionId) return;
    
    // ۱. استخراج اولیه فیلم‌های این کالکشن (با رعایت فیلتر سطل زباله)
    let rawItems = mediaLibrary.filter(item => 
        item.collectionIds && item.collectionIds.includes(currentCollectionId) && !item.isTrashed
    );

    // 🆕 v4.3.0: فیلتر متنی — با همون الگوی normalizeString بقیه‌ی جستجوهای اپ
    if (searchTerm) {
        // 🔧 v4.4.2: همون رفع باگ (بند ۹۰ منشور) — این‌جا هم اعمال شد برای یکپارچگی،
        // هرچند محسن این‌یکی رو مشخصاً تست نکرده بود.
        rawItems = filterAndRankBySearch(rawItems, searchTerm);
    }

    // ۲. اعمال موتور مرتب‌سازی بر اساس انتخاب کاربر
    if (typeof window.sortArrayForCollection === 'function') {
        filteredCollectionItems = window.sortArrayForCollection(rawItems);
    } else {
        filteredCollectionItems = rawItems;
    }

    document.getElementById('activeCollectionCount').textContent = filteredCollectionItems.length;
    document.getElementById('collectionItemsList').innerHTML = '';
    indices.collection = 0;
    // 🆕 Fase 4: ردیابی windowing هم باید هم‌زمان با DOM قدیمی پاک شود
    _clearBatchTracking('collection');

    // 🆕 v4.3.0: بنر نتیجه + رندر مستقیم (بدون windowing) وقتی جستجو فعاله — همون الگوی
    // دیده‌شده‌ها/فهرست‌تماشا/بازیگران.
    const banner = document.getElementById('collectionResultsBanner');
    if (banner) {
        if (!searchTerm) {
            banner.style.display = 'none';
        } else {
            banner.style.display = 'flex';
            banner.innerHTML = filteredCollectionItems.length === 0
                ? `<span class="no-results"><i class="fas fa-search"></i> هیچ نتیجه‌ای برای «${escapeHtml(searchTerm)}» توی این لیست پیدا نشد.</span>`
                : `<span><i class="fas fa-search"></i> ${filteredCollectionItems.length} نتیجه برای «${escapeHtml(searchTerm)}»</span>`;
        }
    }

    if (searchTerm) {
        const frag = document.createDocumentFragment();
        filteredCollectionItems.forEach(item => frag.appendChild(_safeRenderItemCard(item, item.status === 'watchlist', true)));
        document.getElementById('collectionItemsList').appendChild(frag);
        indices.collection = filteredCollectionItems.length;
        _clearBatchTracking('collection');
    } else {
        // ۳. رندر کردن لیست مرتب‌شده
        loadNextBatch('collection');
    }
}

let _debouncedCollectionFilter = null;
window.applyCollectionFilter = () => {
    if (!_debouncedCollectionFilter) {
        _debouncedCollectionFilter = debounce(() => {
            renderCurrentCollectionItems(document.getElementById('collectionFilterInput')?.value || '');
        }, 300);
    }
    _debouncedCollectionFilter();
};

async function deleteCurrentCollection() {
    if (!currentCollectionId) return false;
    const collectionId = currentCollectionId;

    const isConfirmed = await showCustomConfirm(
        'آیا از حذف این لیست اطمینان دارید؟\n\n' +
        '❗ فیلم‌ها حذف نمی‌شوند، فقط خود لیست پاک خواهد شد.',
        'حذف لیست'
    );

    if (!isConfirmed) {
        showToast('حذف لیست لغو شد.\nهیچ تغییری اعمال نشد.', { type: 'info' });
        return false;
    }

    // تراکنش حذف کالکشن + به‌روزرسانی همهٔ ارجاع‌ها؛ RAM فقط داخل helper و بعد از موفقیت عوض می‌شود.
    const result = await deleteCollectionWithMediaRefs(collectionId, 'خطا در حذف لیست.\nلطفاً دوباره تلاش کنید.');
    if (!result.ok) return false;

    currentCollectionId = null;
    document.getElementById('activeCollectionHeader').style.display = 'none';
    document.getElementById('collectionItemsList').innerHTML =
        emptyStateHtml('layer-group', 'یک کالکشن را انتخاب کن', 'یا با «ساخت لیست جدید» یک کالکشن تازه بساز.');

    loadCollectionsList();
    refreshCurrentTab();

    showToast(
        'لیست انتخاب‌شده با موفقیت حذف شد.\n' +
        'هیچ فیلمی از آرشیو پاک نشده است.',
        { type: 'success' }
    );
    return true;
}

// ویرایش نام کالکشن فعلی
window.editCurrentCollectionName = async () => {
    if (!currentCollectionId) return false;
    const col = collectionsLibrary.find(c => c.id === currentCollectionId);
    if (!col) return false;

    // استفاده از Prompt اختصاصی سیستم بر اساس مانیفست
    const newName = await showCustomPrompt('لطفاً نام جدید لیست را وارد کنید:', 'ویرایش نام لیست');
    
    if (newName !== null && newName.trim() !== '' && newName.trim() !== col.name) {
        const safeName = newName.trim();
        const updated = _cloneCollectionRecord(col);
        updated.name = safeName;
        
        try {
            await db.collections.put(updated);
            _replaceCollectionInRam(updated);
            showToast(`نام لیست به «${safeName}» تغییر یافت.`, { type: 'success' });
            
            // به‌روزرسانی رابط کاربری بدون رفرش کل صفحه
            const titleElRenamed = document.getElementById('activeCollectionTitle');
            titleElRenamed.textContent = safeName;
            titleElRenamed.title = safeName; // 🔧 v4.4.3: tooltip هم باید هم‌زمان عوض بشه
            loadCollectionsList();
            return true;
        } catch (e) {
            _reportWriteFailure(e, 'editCurrentCollectionName', 'خطا در تغییر نام لیست.');
            return false;
        }
    }
    return false;
};

// خارج کردن فیلم از کالکشن فعلی (بدون انتقال به سطل زباله)
window.removeFromCurrentCollection = async (id) => {
    if (!currentCollectionId) return false;
    
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return false;

    // استفاده از Confirm اختصاصی و پیام هشدار صریح
    const isConfirmed = await showCustomConfirm(
        `آیا مطمئن هستید که می‌خواهید «${item.title}» را از این لیست خارج کنید؟\n(نگران نباشید، فیلم از آرشیو کلی شما پاک نمی‌شود)`,
        'خارج کردن از لیست'
    );
    
    if (isConfirmed) {
        const updated = _cloneMediaRecord(item);
        updated.collectionIds = updated.collectionIds.filter(colId => colId !== currentCollectionId);
        const ok = await _persistMediaPut(updated, 'removeFromCurrentCollection', 'خطا در خارج کردن آیتم از لیست.');
        if (!ok) return false;

        showToast(`«${updated.title}» از لیست خارج شد.`, { type: 'info' });
        renderCurrentCollectionItems();
        loadCollectionsList();
        return true;
    }
    return false;
};


let itemToAddId = null;
window.openCollectionModal = (id) => {
    itemToAddId = id;
    openOverlay('collectionModal');
};
window.closeCollectionModal = () => {
    closeOverlay('collectionModal');
};

async function addItemToCollection(collectionId) {
    const item = mediaLibrary.find(i => i.id === itemToAddId);

    if (!item) {
        showToast(
            'آیتم انتخاب‌شده یافت نشد.\n' +
            'ممکن است هم‌زمان تغییری در لیست ایجاد شده باشد.',
            { type: 'error' }
        );
        closeCollectionModal();
        return false;
    }

    const currentIds = Array.isArray(item.collectionIds) ? item.collectionIds : [];
    if (currentIds.includes(collectionId)) {
        showToast(
            'این آیتم قبلاً در این لیست وجود دارد.',
            { type: 'warning' }
        );
        closeCollectionModal();
        return false;
    }

    const updated = _cloneMediaRecord(item);
    updated.collectionIds.push(collectionId);
    const ok = await _persistMediaPut(
        updated,
        'addItemToCollection',
        'خطا در افزودن آیتم به لیست.\n' +
        'لطفاً دوباره تلاش کنید.'
    );
    if (!ok) return false;

    showToast('آیتم با موفقیت به لیست انتخاب‌شده اضافه شد.', { type: 'success' });
    closeCollectionModal();
    return true;
}


// ===== 5. آمار و گزارش (Stats) =====
// ===============================================================
// 🆕 v4.5.0: داشبورد آماری بازطراحی‌شده
// طبق پیش‌نمایش تأییدشده. همه‌ی بخش‌ها از یک مجموعه‌ی مشترک کلاس (sd-*) ساخته می‌شن
// تا صفحه یکپارچه بمونه — مشکل اصلیِ نسخه‌ی قبلی این بود که هر آمار با استایل
// متفاوتی اضافه شده بود.
//
// ➕ برای افزودن یک آمار جدید در آینده:
//    ۱. محاسبه‌ش رو به _computeStatsData() اضافه کن (همه‌ی محاسبات یکجا جمعن)
//    ۲. یک تابع کوچک _sdSection... بنویس که HTML برمی‌گردونه
//    ۳. توی renderStats() به آرایه‌ی sections اضافه‌ش کن
//    نیازی به CSS تازه نیست؛ .sd-panel/.sd-row/.sd-stat-line آماده‌ان.
// ===============================================================

// ------- کمکی‌های کوچکِ ساخت HTML (تا بخش‌ها تکراری نشن) -------
function _sdBarRow(label, count, max, opts = {}) {
    const pct = max > 0 ? Math.max(2, (count / max) * 100) : 0;
    const color = opts.color || 'var(--primary)';
    const narrow = opts.narrow ? ' narrow' : '';
    const suffix = opts.suffix || '';
    // 🆕 v4.6.1: opts.filter = { kind, value } ← ردیف قابل‌کلیک می‌شه (data-action="stats-filter"، بند ۱۹)
    const f = opts.filter;
    const link = f ? ` data-action="stats-filter" data-filter="${escapeHtml(String(f.kind))}" data-value="${escapeHtml(String(f.value))}"` : '';
    return `<div class="sd-row${f ? ' sd-clickable' : ''}"${link}>
        <span class="sd-row-label${narrow}" title="${escapeHtml(String(label))}">${escapeHtml(String(label))}</span>
        <div class="sd-track"><div class="sd-fill" style="width:${pct}%; background:${color};"></div></div>
        <span class="sd-row-count">${fmtNum(count)}${suffix}</span>
    </div>`;
}

function _sdStatLine(label, value) {
    return `<div class="sd-stat-line"><span>${escapeHtml(String(label))}</span><b>${escapeHtml(String(value))}</b></div>`;
}

function _sdPanel(title, hint, bodyHtml, actionHtml = '') {
    // 🆕 v4.8.0: actionHtml (دکمه‌ی میان‌بُر به تنظیمات) کنار hint؛ بدون آن، ساختار قبلی دست‌نخورده است
    const hintHtml = hint ? `<span class="sd-section-hint">${escapeHtml(hint)}</span>` : '';
    const tail = actionHtml ? `<span class="sd-head-end">${hintHtml}${actionHtml}</span>` : hintHtml;
    return `<div class="sd-panel">
        <div class="sd-section-head">
            <span class="sd-section-title">${title}</span>
            ${tail}
        </div>
        ${bodyHtml}
    </div>`;
}
const _SD_TOPLIST_GEAR = '<button type="button" class="sd-gear sd-gear--icon" data-action="open-setting" data-setting="settingTopListLimit" title="تغییر تعداد ردیف‌ها در تنظیمات"><i class="fas fa-cog"></i></button>';

// ------- محاسبه‌ی همه‌ی داده‌های آماری در یک نقطه -------
function _computeStatsData() {
    const all = mediaLibrary.filter(i => !i.isTrashed);
    const watched = all.filter(i => i.status === 'watched');
    const watchlist = all.filter(i => i.status === 'watchlist');
    const movies = watched.filter(i => i.type === 'movie');
    const series = watched.filter(i => i.type === 'series');

    let totalMinutesMovie = 0, totalMinutesSeries = 0;
    let myTotalRating = 0, myRatingCount = 0;
    let imdbTotalRating = 0, imdbRatingCount = 0;
    const decades = {}, genreCounts = {}, countryCounts = {}, yearCounts = {};
    const ratingDist = { unrated: 0 };
    for (let r = 1; r <= 10; r++) ratingDist[r] = 0;
    let minYear = 3000, maxYear = 0;
    const allDirectors = new Set(), allActors = new Set();

    watched.forEach(i => {
        const duration = i.runtime || 0;

        // 🔧 منطق دست‌نخورده‌ی محاسبه‌ی دقایق سریال (از نسخه‌ی قبلی، بدون تغییر رفتار)
        if (i.type === 'series') {
            let watchedEpisodeCount = 0;
            if (i.totalEpisodes && i.totalEpisodes > 0) {
                const avgEpPerSeason = (i.apiTotalSeasons > 0) ? (i.totalEpisodes / i.apiTotalSeasons) : i.totalEpisodes;
                if (i.watchedTo) {
                    const match = String(i.watchedTo).match(/\d+/);
                    const seenSeasons = match ? parseInt(match[0]) : 1;
                    if (seenSeasons >= i.apiTotalSeasons) watchedEpisodeCount = i.totalEpisodes;
                    else watchedEpisodeCount = Math.floor(seenSeasons * avgEpPerSeason);
                } else {
                    watchedEpisodeCount = i.totalEpisodes;
                }
            } else {
                let seasonNum = 1;
                if (i.watchedTo) {
                    const match = String(i.watchedTo).match(/\d+/);
                    if (match) seasonNum = parseInt(match[0]);
                }
                watchedEpisodeCount = seasonNum * 10;
            }
            totalMinutesSeries += (duration * watchedEpisodeCount);
        } else {
            totalMinutesMovie += duration;
        }

        if (i.myRating !== null && i.myRating !== undefined && i.myRating !== '') {
            const r = parseFloat(i.myRating);
            myTotalRating += r; myRatingCount++;
            const bucket = Math.round(r);
            if (ratingDist[bucket] !== undefined) ratingDist[bucket]++;
        } else {
            ratingDist.unrated++;
        }

        // 🔧 شرط چهارگانه (مانیفیست اصل ۳): if(i.imdbRating) صفر را falsy می‌بیند
        if (i.imdbRating !== null && i.imdbRating !== undefined && i.imdbRating !== '' && i.imdbRating !== 'N/A') {
            imdbTotalRating += parseFloat(i.imdbRating); imdbRatingCount++;
        }

        if (i.year) {
            const yr = parseInt(i.year);
            if (!isNaN(yr)) {
                if (yr < minYear) minYear = yr;
                if (yr > maxYear) maxYear = yr;
                decades[Math.floor(yr / 10) * 10] = (decades[Math.floor(yr / 10) * 10] || 0) + 1;
                yearCounts[yr] = (yearCounts[yr] || 0) + 1;
            }
        }

        if (i.director && i.director !== 'N/A') i.director.split(',').forEach(d => allDirectors.add(d.trim()));
        if (i.actors && i.actors !== 'N/A') i.actors.split(',').forEach(a => allActors.add(a.trim()));

        (i.genres || []).forEach(g => {
            const persian = genreMap[g] || g;
            genreCounts[persian] = (genreCounts[persian] || 0) + 1;
        });

        if (i.country && i.country !== 'N/A') {
            i.country.split(',').forEach(c => {
                let name = c.trim();
                if (name === 'United States' || name === 'United States of America') name = 'USA';
                if (name === 'United Kingdom') name = 'UK';
                if (name) countryCounts[name] = (countryCounts[name] || 0) + 1;
            });
        }
    });

    // --- 🆕 شکاف‌های آرشیو ---
    let emptyYears = 0, largestGapStart = null, largestGapLen = 0;
    let runStart = null, runLen = 0;
    if (minYear !== 3000 && maxYear !== 0) {
        for (let y = minYear; y <= maxYear; y++) {
            if (!yearCounts[y]) {
                emptyYears++;
                if (runStart === null) { runStart = y; runLen = 1; } else { runLen++; }
                if (runLen > largestGapLen) { largestGapLen = runLen; largestGapStart = runStart; }
            } else {
                runStart = null; runLen = 0;
            }
        }
    }
    // کامل‌ترین دهه = دهه‌ای که بیشترین نسبتِ سال‌های پرشده رو داره
    let bestDecade = null, bestDecadePct = -1;
    Object.keys(decades).forEach(decStr => {
        const dec = parseInt(decStr);
        let filled = 0, total = 0;
        for (let y = dec; y < dec + 10; y++) {
            if (y < minYear || y > maxYear) continue;
            total++;
            if (yearCounts[y]) filled++;
        }
        if (total > 0) {
            const pct = (filled / total) * 100;
            if (pct > bestDecadePct) { bestDecadePct = pct; bestDecade = dec; }
        }
    });

    // --- 🆕 آمار تماشای دوباره ---
    const rewatchItems = all.filter(i => i.reWatch);
    let rewatchRatingSum = 0, rewatchRatedCount = 0;
    rewatchItems.forEach(i => {
        if (i.myRating !== null && i.myRating !== undefined && i.myRating !== '') {
            rewatchRatingSum += parseFloat(i.myRating); rewatchRatedCount++;
        }
    });

    // --- 🆕 سرعت افزودن (بر اساس dateAdded) ---
    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const thisYear = now.getFullYear();
    let addedLast30 = 0, addedThisYear = 0, addedLastYear = 0;
    all.forEach(i => {
        if (!i.dateAdded) return;
        const d = new Date(i.dateAdded);
        if (isNaN(d.getTime())) return;
        if (d >= thirtyDaysAgo) addedLast30++;
        if (d.getFullYear() === thisYear) addedThisYear++;
        else if (d.getFullYear() === thisYear - 1) addedLastYear++;
    });

    let favDecade = '---', maxDecadeCount = 0;
    for (const [dec, count] of Object.entries(decades)) {
        if (count > maxDecadeCount) { maxDecadeCount = count; favDecade = dec + 's'; }
    }

    const myAvgNum = myRatingCount ? (myTotalRating / myRatingCount) : 0;
    const imdbAvgNum = imdbRatingCount ? (imdbTotalRating / imdbRatingCount) : 0;

    return {
        all, watched, watchlist, movies, series,
        hoursMovie: Math.floor(totalMinutesMovie / 60),
        hoursSeries: Math.floor(totalMinutesSeries / 60),
        hoursTotal: Math.floor(totalMinutesMovie / 60) + Math.floor(totalMinutesSeries / 60),
        myAvgNum, imdbAvgNum,
        myAvg: myRatingCount ? myAvgNum.toFixed(1) : '---',
        imdbAvg: imdbRatingCount ? imdbAvgNum.toFixed(1) : '---',
        minYear, maxYear, favDecade, decades, yearCounts,
        allDirectors, allActors, genreCounts, countryCounts, ratingDist,
        emptyYears, largestGapStart, largestGapLen, bestDecade, bestDecadePct,
        rewatchCount: rewatchItems.length,
        rewatchAvg: rewatchRatedCount ? (rewatchRatingSum / rewatchRatedCount).toFixed(1) : '---',
        queueCount: (appSettings.watchQueue || []).length,
        addedLast30, addedThisYear, addedLastYear
    };
}

// ------- بخش‌های صفحه -------
function _sdHeroRow(d) {
    return `<div class="sd-hero-row">
        <div class="sd-hero-card primary">
            <div class="sd-hero-num">${fmtNum(d.hoursTotal)}</div>
            <div class="sd-hero-sub">ساعت تماشا — فیلم ${d.hoursMovie}<span class="sd-unit">h</span> | سریال ${d.hoursSeries}<span class="sd-unit">h</span></div>
        </div>
        <div class="sd-hero-card primary">
            <div class="sd-hero-num">${fmtNum(d.watched.length)}</div>
            <div class="sd-hero-sub">کل آثار دیده‌شده</div>
        </div>
        <div class="sd-hero-card">
            <div class="sd-hero-num">${fmtNum(d.movies.length)}</div>
            <div class="sd-hero-sub"><i class="fas fa-film" style="color:var(--movie-color);"></i> فیلم دیده‌شده</div>
        </div>
        <div class="sd-hero-card">
            <div class="sd-hero-num">${fmtNum(d.series.length)}</div>
            <div class="sd-hero-sub"><i class="fas fa-tv" style="color:var(--series-color);"></i> سریال دیده‌شده</div>
        </div>
        <div class="sd-hero-card">
            <div class="sd-hero-num">${fmtNum(d.watchlist.length)}</div>
            <div class="sd-hero-sub"><i class="fas fa-bookmark" style="color:var(--watchlist-color);"></i> در لیست تماشا${d.queueCount ? ` (${d.queueCount} در صف)` : ''}</div>
        </div>
    </div>`;
}

function _sdInsight(d) {
    const spanText = (d.minYear !== 3000 && d.maxYear !== 0) ? `${d.minYear} تا ${d.maxYear}` : '---';
    const strictLine = (d.myAvgNum && d.imdbAvgNum)
        ? (d.myAvgNum < d.imdbAvgNum
            ? `شما نسبت به منتقدان <b>سخت‌گیرتر</b> هستید — میانگین امتیاز شما ${d.myAvg} در برابر میانگین ${d.imdbAvg} آثار.`
            : `شما نسبت به منتقدان <b>دست‌ودل‌بازتر</b> هستید — میانگین امتیاز شما ${d.myAvg} در برابر میانگین ${d.imdbAvg} آثار.`)
        : 'هنوز امتیاز کافی برای مقایسه با منتقدان ثبت نشده.';
    return `<div class="sd-section"><div class="sd-insight">
        <div class="sd-insight-line">${strictLine}</div>
        <div class="sd-insight-line">دهه‌ی مورد علاقه‌تان <b>${escapeHtml(d.favDecade)}</b> است؛ آرشیو شما بازه‌ی <b>${escapeHtml(spanText)}</b> را پوشش می‌دهد.</div>
        <div class="sd-insight-line">تنوع آرشیو: <b>${fmtNum(d.allDirectors.size)}</b> کارگردان و <b>${fmtNum(d.allActors.size)}</b> بازیگر متفاوت.</div>
    </div></div>`;
}

function _sdComposition(d) {
    const restWatchlist = Math.max(0, d.watchlist.length - d.queueCount);
    const total = d.movies.length + d.series.length + d.queueCount + restWatchlist;
    if (total === 0) return '';
    const pct = n => (n / total) * 100;
    const seg = (n, bg, fg, label) => n > 0
        ? `<div class="sd-comp-seg" style="width:${pct(n)}%; background:${bg}; color:${fg};" title="${label}: ${n}">${pct(n) > 7 ? label + ' ' + n : ''}</div>` : '';
    return `<div class="sd-section">
        <div class="sd-section-head"><span class="sd-section-title"><i class="fas fa-layer-group"></i> ترکیب کلی آرشیو</span><span class="sd-section-hint">${fmtNum(total)} اثر</span></div>
        <div class="sd-panel">
            <div class="sd-comp-bar">
                ${seg(d.movies.length, 'var(--movie-color)', '#fff', 'فیلم')}
                ${seg(d.series.length, 'var(--series-color)', '#fff', 'سریال')}
                ${seg(d.queueCount, 'var(--primary)', '#fff', 'صف')}
                ${seg(restWatchlist, 'var(--bg-input)', 'var(--text-muted)', 'لیست تماشا')}
            </div>
            <div class="sd-legend">
                <span><i class="sd-dot" style="background:var(--movie-color)"></i>فیلم دیده‌شده (${d.movies.length})</span>
                <span><i class="sd-dot" style="background:var(--series-color)"></i>سریال دیده‌شده (${d.series.length})</span>
                <span><i class="sd-dot" style="background:var(--primary)"></i>صف تماشا (${d.queueCount})</span>
                <span><i class="sd-dot" style="background:var(--bg-input)"></i>بقیه‌ی لیست تماشا (${restWatchlist})</span>
            </div>
        </div>
    </div>`;
}

function _sdRatingAndGenres(d) {
    // توزیع امتیاز
    const maxRating = Math.max(1, ...Object.keys(d.ratingDist).filter(k => k !== 'unrated').map(k => d.ratingDist[k]));
    let ratingRows = '';
    for (let r = 10; r >= 1; r--) ratingRows += _sdBarRow(r, d.ratingDist[r], maxRating, { narrow: true, filter: d.ratingDist[r] > 0 ? { kind: 'rating', value: r } : null }); // 🆕 v4.6.1
    if (d.ratingDist.unrated > 0) {
        ratingRows += `<div class="sd-stat-line sd-clickable" style="margin-top:8px;" data-action="stats-filter" data-filter="rating" data-value="unrated"><span>بدون امتیاز</span><b>${d.ratingDist.unrated}</b></div>`; // 🆕 v4.6.1: قابل‌کلیک
    }

    // 🔧 v4.5.1: ابر ژانر — قبلاً همه تقریباً یک‌اندازه به‌نظر می‌رسیدن (بازه‌ی سایز خیلی
    // باریک بود: ۰.۷۸ تا ۱.۳۳). حالا سه تغییر: (۱) بازه‌ی سایز خیلی بازتر (۰.۷۲ تا ۲.۱rem)،
    // (۲) به‌جای نسبتِ خطی، از توان ۱.۶ استفاده می‌شه — یعنی رتبه‌های میانی/پایین سریع‌تر
    // کوچیک می‌شن و فقط چندتای اول واقعاً بزرگ می‌مونن (تضادِ بصریِ بیشتر)، (۳) وزنِ فونت و
    // شفافیت هم به رتبه وابسته‌ست، نه فقط سایز — سه بعدِ بصریِ هم‌جهت به‌جای یکی.
    const topGenres = Object.entries(d.genreCounts).sort((a, b) => b[1] - a[1]).slice(0, 20);
    const maxGenre = topGenres.length ? topGenres[0][1] : 1;
    const GENRE_MIN = 0.72, GENRE_MAX = 2.1;
    const genreHtml = topGenres.length
        ? `<div class="sd-cloud">${topGenres.map(([name, cnt], idx) => {
            const ratio = cnt / maxGenre;
            const size = GENRE_MIN + Math.pow(ratio, 1.6) * (GENRE_MAX - GENRE_MIN);
            const weight = idx < 3 ? 700 : (ratio > 0.4 ? 600 : 500);
            const opacity = (0.6 + ratio * 0.4).toFixed(2);
            const topClass = idx < 3 ? ' sd-chip-top' : '';
            // 🆕 v4.6.1: فیلتر ژانر با کلید انگلیسی کار می‌کنه (genreMap یک‌به‌یکه: ۳۶ کلید بدون ترجمه‌ی تکراری)
            const engKey = Object.keys(genreMap).find(k => genreMap[k] === name) || name;
            return `<span class="sd-chip sd-clickable${topClass}" style="font-size:${size.toFixed(2)}rem; font-weight:${weight}; opacity:${opacity};" data-action="stats-filter" data-filter="genre" data-value="${escapeHtml(engKey)}" title="${escapeHtml(name)}: ${cnt} اثر">${escapeHtml(name)}</span>`;
          }).join('')}</div>`
        : '<div class="sd-empty">هنوز ژانری ثبت نشده.</div>';

    return `<div class="sd-section sd-grid-2">
        ${_sdPanel('<i class="fas fa-star"></i> توزیع امتیازهای شما', '۱ تا ۱۰', ratingRows)}
        ${_sdPanel('<i class="fas fa-tags"></i> ژانرهای محبوب شما', 'اندازه = فراوانی', genreHtml)}
    </div>`;
}

function _sdCountries(d) {
    // 🔧 v4.5.2 (رفع باگ): نسخه‌ی قبلی با .slice(0,15) داده رو هم می‌بُرید، نه فقط ارتفاعِ
    // نمایش رو — یعنی چیزی برای اسکرول‌کردن باقی نمی‌موند. محسن درست گفت «کشورها اسکرول
    // نداره». الان همه‌ی کشورها رندر می‌شن؛ فقط max-height (پایین‌تر) باعث می‌شه حدود ۱۵ تا
    // بدون اسکرول دیده بشه و بقیه با اسکرولِ باریک در دسترس باشن.
    const all = Object.entries(d.countryCounts).sort((a, b) => b[1] - a[1]);
    if (!all.length) return '';
    const max = all[0][1];
    const rows = all.map(([name, cnt]) => {
        const pct = Math.max(2, (cnt / max) * 100);
        return `<div class="sd-row sd-country-row sd-clickable" data-name="${escapeHtml(name)}" data-count="${cnt}" data-action="stats-filter" data-filter="country" data-value="${escapeHtml(name)}">
            <span class="sd-row-label" title="${escapeHtml(name)}">${escapeHtml(name)}</span>
            <div class="sd-track"><div class="sd-fill" style="width:${pct}%; background:var(--movie-color);"></div></div>
            <span class="sd-row-count">${cnt}</span>
        </div>`;
    }).join('');
    const body = `<div class="sd-country-tooltip" id="sdCountryTooltip">&nbsp;</div><div class="sd-country-scroll" id="sdCountryScroll">${rows}</div>`;
    return _sdPanel('<i class="fas fa-globe-americas"></i> جغرافیای آرشیو', `${all.length} کشور`, body);
}

function _sdGapsPanel(d) {
    const gapText = (d.largestGapStart && d.largestGapLen > 0)
        ? (d.largestGapLen === 1 ? String(d.largestGapStart) : `${d.largestGapStart} تا ${d.largestGapStart + d.largestGapLen - 1}`)
        : 'شکافی نیست';
    const decadeText = d.bestDecade !== null ? `${d.bestDecade}s (${Math.round(d.bestDecadePct)}٪)` : '---';
    return _sdPanel('<i class="fas fa-search-minus"></i> شکاف‌های آرشیو', 'بین قدیمی‌ترین و جدیدترین اثر',
        _sdStatLine('سال‌های کاملاً خالی', `${d.emptyYears} سال`) +
        _sdStatLine('بزرگ‌ترین بازه‌ی خالی', gapText) +
        _sdStatLine('کامل‌ترین دهه', decadeText)
    );
}

function _sdRewatchPanel(d) {
    return _sdPanel('<i class="fas fa-sync-alt"></i> تماشای دوباره', '',
        _sdStatLine('آثار در فهرست تماشای دوباره', d.rewatchCount) +
        _sdStatLine('میانگین امتیاز این آثار', d.rewatchAvg) +
        _sdStatLine('سهم از کل آرشیو', d.watched.length ? `${((d.rewatchCount / d.watched.length) * 100).toFixed(1)}٪` : '---')
    );
}

function _sdPacePanel(d) {
    const trend = d.addedLastYear > 0
        ? `${d.addedThisYear >= d.addedLastYear ? '↑' : '↓'} ${Math.abs(Math.round(((d.addedThisYear - d.addedLastYear) / d.addedLastYear) * 100))}٪`
        : '---';
    return _sdPanel('<i class="fas fa-bolt"></i> سرعت افزودن', 'بر اساس تاریخ ثبت در سیستم',
        _sdStatLine('۳۰ روز اخیر', `${d.addedLast30} اثر`) +
        _sdStatLine('امسال', `${d.addedThisYear} اثر`) +
        _sdStatLine('نسبت به سال گذشته', trend)
    );
}

function _sdTimeline(d) {
    if (d.minYear === 3000 || d.maxYear === 0) return '';
    const years = [];
    for (let y = d.minYear; y <= d.maxYear; y++) years.push(y);
    const max = Math.max(1, ...years.map(y => d.yearCounts[y] || 0));

    const bars = years.map(y => {
        const v = d.yearCounts[y] || 0;
        const h = v === 0 ? 3 : Math.max(4, (v / max) * 100);
        const link = v > 0 ? ` data-action="stats-filter" data-filter="year" data-value="${y}"` : ''; // 🆕 v4.6.1: فقط سال‌های دارای اثر کلیک‌پذیرن
        return `<div class="sd-tl-bar${v === 0 ? ' gap' : ' sd-clickable'}" style="height:${h}%;" data-year="${y}" data-count="${v}"${link}></div>`;
    }).join('');

    // برچسب محور: فقط چند نقطه، نه هر سال — همون تعادلی که محسن خواست
    const labelCount = 8;
    const step = Math.max(1, Math.floor(years.length / (labelCount - 1)));
    const axisYears = [];
    for (let i = 0; i < years.length; i += step) axisYears.push(years[i]);
    if (axisYears[axisYears.length - 1] !== years[years.length - 1]) axisYears.push(years[years.length - 1]);

    return `<div class="sd-section">
        <div class="sd-section-head"><span class="sd-section-title"><i class="fas fa-chart-bar"></i> روند سالانه (بر اساس سال ساخت اثر)</span><span class="sd-section-hint">هر میله = یک سال — موس را نگه دارید</span></div>
        <div class="sd-panel">
            <div class="sd-tl-tooltip" id="sdTimelineTooltip">روی یک میله نگه دارید</div>
            <div class="sd-tl-chart" id="sdTimelineChart">${bars}</div>
            <div class="sd-tl-axis">${axisYears.map(y => `<span>${y}</span>`).join('')}</div>
            <div class="sd-legend" style="margin-top:10px;">
                <span><i class="sd-dot" style="background:var(--movie-color)"></i>سال‌هایی که اثری ثبت کرده‌اید</span>
                <span><i class="sd-dot" style="background:var(--bg-input)"></i>سال‌های خالی</span>
            </div>
        </div>
    </div>`;
}

function _sdTopLists(d) {
    const limit = appSettings.topListLimit || 5;
    const directors = {}, actors = {};
    d.watched.forEach(item => {
        if (item.director && item.director !== 'N/A') {
            item.director.split(',').map(s => s.trim()).forEach(dir => {
                if (!directors[dir]) directors[dir] = { count: 0, sumRating: 0, ratedCount: 0 };
                directors[dir].count++;
                if (item.myRating !== null && item.myRating !== undefined && item.myRating !== '') {
                    directors[dir].sumRating += parseFloat(item.myRating); directors[dir].ratedCount++;
                }
            });
        }
        if (item.actors && item.actors !== 'N/A') {
            item.actors.split(',').map(s => s.trim()).forEach(a => { actors[a] = (actors[a] || 0) + 1; });
        }
    });

    const topActors = Object.entries(actors).sort((a, b) => b[1] - a[1]).slice(0, limit);
    const maxActor = topActors.length ? topActors[0][1] : 1;
    // 🆕 v4.5.1: اسم‌ها حالا قابل‌کلیکن — از همون data-action="filter-person" موجود استفاده
    // می‌کنن (که قبلاً فقط رو کارت‌ها بود، همون‌ی که به دیده‌شده‌ها می‌پره و آثارش رو نشون
    // می‌ده) ولی با کلاس sd-top-name-clickable، نه .person-link — چون محسن گفت فونت سفید
    // بمونه و لینک آبی نشه، فقط قابل‌کلیک باشه.
    const actorRows = topActors.length ? topActors.map(([name, cnt], idx) => `
        <div class="sd-top-row">
            <span class="sd-rank">${idx + 1}</span>
            <span class="sd-top-name sd-top-name-clickable" data-action="filter-person" data-value="${escapeHtml(name)}" title="مشاهده‌ی آثار ${escapeHtml(name)}">${escapeHtml(name)}</span>
            <div class="sd-track" style="max-width:70px;"><div class="sd-fill" style="width:${(cnt / maxActor) * 100}%; background:var(--series-color);"></div></div>
            <span class="sd-top-count">${cnt} اثر</span>
        </div>`).join('') : '<div class="sd-empty">داده‌ای نیست.</div>';

    // کارگردانان: فقط آن‌هایی که حداقل ۲ اثر امتیازدار دارند (میانگینِ یک اثر گمراه‌کننده است)
    const topDirectors = Object.entries(directors)
        .filter(([, v]) => v.ratedCount >= 2)
        .map(([name, v]) => ({ name, avg: v.sumRating / v.ratedCount, count: v.count }))
        .sort((a, b) => b.avg - a.avg)
        .slice(0, limit);
    const dirRows = topDirectors.length ? topDirectors.map((dir, idx) => `
        <div class="sd-top-row">
            <span class="sd-rank">${idx + 1}</span>
            <span class="sd-top-name sd-top-name-clickable" data-action="filter-person" data-value="${escapeHtml(dir.name)}" title="مشاهده‌ی آثار ${escapeHtml(dir.name)}">${escapeHtml(dir.name)}</span>
            <div class="sd-track" style="max-width:70px;"><div class="sd-fill" style="width:${(dir.avg / 10) * 100}%; background:var(--watchlist-color);"></div></div>
            <span class="sd-top-count">${dir.avg.toFixed(1)} ★</span>
        </div>`).join('') : '<div class="sd-empty">برای این آمار، حداقل دو اثر امتیازدار از یک کارگردان لازم است.</div>';

    return `<div class="sd-section sd-grid-2">
        ${_sdPanel('<i class="fas fa-users"></i> بازیگران پرتکرار', `${limit} نفر برتر`, actorRows, _SD_TOPLIST_GEAR)}
        ${_sdPanel('<i class="fas fa-video"></i> کارگردانان محبوب شما', 'بر اساس میانگین امتیاز شما', dirRows, _SD_TOPLIST_GEAR)}
    </div>`;
}

// 🆕 v4.8.0: رجیستری پنل‌های صفحه‌ی آمار — هم renderStats و هم «تنظیمات › پنل‌های صفحه‌ی آمار» از همین‌جا می‌خونن.
// بخش جدید = یک ردیف اینجا (id یکتا + title + build(d)) ← خودکار در تنظیمات (نمایش/ترتیب) ظاهر می‌شه.
const STATS_PANELS = [
    { id: 'hero', title: 'کارت‌های خلاصه (تعداد، ساعت‌ها)', build: d => _sdHeroRow(d) },
    { id: 'insight', title: 'تحلیل‌های متنی', build: d => _sdInsight(d) },
    { id: 'composition', title: 'ترکیب کلی آرشیو', build: d => _sdComposition(d) },
    { id: 'ratinggenre', title: 'توزیع امتیازها و ژانرها', build: d => _sdRatingAndGenres(d) },
    { id: 'insights3', title: 'شکاف‌ها، تماشای دوباره و سرعت افزودن', build: d => `<div class="sd-section sd-grid-3">${_sdGapsPanel(d)}${_sdRewatchPanel(d)}${_sdPacePanel(d)}</div>` },
    { id: 'timeline', title: 'روند سالانه', build: d => _sdTimeline(d) },
    { id: 'countries', title: 'جغرافیای آرشیو', build: d => `<div class="sd-section">${_sdCountries(d)}</div>` },
    { id: 'toplists', title: 'بازیگران و کارگردانان برتر', build: d => _sdTopLists(d) }
];
function getStatsPanelPlan() {
    const known = STATS_PANELS.map(p => p.id);
    const saved = Array.isArray(appSettings.statsPanelOrder) ? appSettings.statsPanelOrder : [];
    const order = [...saved.filter(id => known.includes(id)), ...known.filter(id => !saved.includes(id))];
    const hidden = new Set(Array.isArray(appSettings.statsPanelsHidden) ? appSettings.statsPanelsHidden : []);
    return order.map(id => ({ ...STATS_PANELS.find(p => p.id === id), visible: !hidden.has(id) }));
}

function renderStats() {
    const d = _computeStatsData();
    const statsTab = document.getElementById('stats');
    if (!statsTab) return;

    // ➕ برای افزودن بخش جدید: یک تابع بنویس که HTML برگردونه و یک ردیف به STATS_PANELS اضافه کن (در تنظیمات هم خودکار ظاهر می‌شه)
    const plan = getStatsPanelPlan().filter(p => p.visible);
    const sections = [
        `<div class="sd-page-head"><h2><i class="fas fa-chart-line" style="color:var(--primary);"></i> آمار و گزارش</h2><button type="button" class="sd-gear" data-action="open-setting" data-setting="spStatsPanels" title="انتخاب و ترتیب پنل‌های این صفحه"><i class="fas fa-sliders-h"></i> شخصی‌سازی</button></div>`,
        ...(plan.length ? plan.map(p => p.build(d)) : ['<div class="sd-empty">همه‌ی پنل‌ها پنهان هستند. از «تنظیمات › آمار و برترین‌ها» دوباره روشنشان کن.</div>'])
    ];

    statsTab.innerHTML = `<div class="sd-wrap">${sections.join('')}</div>`;

    // تعامل نمودار سالانه — با addEventListener، نه onmouseover اینلاین (مانیفیست اصل ۱۸/۱۹)
    const tlChart = document.getElementById('sdTimelineChart');
    const tooltip = document.getElementById('sdTimelineTooltip');
    if (tlChart && tooltip) {
        const defaultText = 'روی یک میله نگه دارید';
        tlChart.addEventListener('mouseover', (e) => {
            const bar = e.target.closest('.sd-tl-bar');
            if (!bar) return;
            const yr = bar.dataset.year, cnt = parseInt(bar.dataset.count);
            tooltip.textContent = cnt === 0 ? `${yr}: هنوز اثری ثبت نشده` : `${yr}: ${cnt} اثر`;
        });
        tlChart.addEventListener('mouseleave', () => { tooltip.textContent = defaultText; });
    }

    // 🆕 v4.5.1: همون الگوی تولتیپِ نمودار سالانه، برای لیست کشورها — چون وقتی عدد کمه،
    // پیدا کردن انتهای نوارِ کوتاه سخته.
    const countryScroll = document.getElementById('sdCountryScroll');
    const countryTooltip = document.getElementById('sdCountryTooltip');
    if (countryScroll && countryTooltip) {
        countryScroll.addEventListener('mouseover', (e) => {
            const row = e.target.closest('.sd-country-row');
            if (!row) return;
            // 🔧 v4.6.0: نام لاتین (USA) داخل متن فارسیِ RTL توسط bidi جابه‌جا می‌شد و عدد سمت راستِ نام می‌افتاد.
            // حالا هر بخش یک عنصر جداست با ترتیب منطقی (نام ← تعداد ← «اثر») و نام در <bdi> ایزوله می‌شود.
            const nameEl = document.createElement('bdi');
            nameEl.className = 'sd-tt-name';
            nameEl.textContent = row.dataset.name;
            const countEl = document.createElement('b');
            countEl.className = 'sd-tt-count';
            countEl.textContent = row.dataset.count;
            const unitEl = document.createElement('span');
            unitEl.className = 'sd-tt-unit';
            unitEl.textContent = 'اثر';
            countryTooltip.replaceChildren(nameEl, countEl, unitEl);
            countryTooltip.classList.add('visible');
        });
        countryScroll.addEventListener('mouseleave', () => { countryTooltip.classList.remove('visible'); });
    }
}


// ===== 6. یادآوری بک‌آپ (Backup reminder) =====
function checkBackupReminder() {
    const backupEl = document.getElementById('backupReminder');
    if (!backupEl) return;
    // 🔧 v4.8.0: فاصله‌ی یادآوری از تنظیمات؛ 0 = خاموش؛ هشدار هم می‌تواند خاموش شود (نه فقط روشن)
    const parsed = parseInt(appSettings.backupReminderDays);
    const limit = isNaN(parsed) ? 7 : parsed;
    if (limit === 0) { backupEl.style.display = 'none'; return; }
    const lastBackup = localStorage.getItem('lastBackupDate');
    let due, days = 0;
    if (lastBackup) {
        days = (new Date() - new Date(lastBackup)) / (1000 * 60 * 60 * 24);
        due = days > limit;
    } else {
        // 🔧 Fix v1.9.3: کاربری که هرگز بک‌آپ نگرفته هم باید reminder ببیند (فقط اگر آرشیو خالی نباشد)
        due = !!(mediaLibrary && mediaLibrary.filter(m => !m.isTrashed).length > 0);
    }
    // 🔧 v4.10.0: متن دیگر «۷ روز»ِ ثابت نیست؛ طبق وضعیت واقعی و تنظیم فعلی نوشته می‌شود
    const textEl = document.getElementById('backupReminderText');
    if (textEl && due) {
        textEl.textContent = lastBackup
            ? `${fmtNum(Math.floor(days))} روز از آخرین بک‌آپ گذشته است (یادآوری: هر ${fmtNum(limit)} روز).`
            : 'هنوز هیچ بک‌آپی نگرفته‌ای؛ آرشیوت فقط روی همین مرورگر ذخیره شده است.';
    }
    backupEl.style.display = due ? 'flex' : 'none';
}

window.dismissBackupAlert = () => {
    document.getElementById('backupReminder').style.display = 'none';
};


// ===== 7. ثبت تماشا و ویرایش (Mark watched & edit) =====
let itemToMarkId = null;

window.markAsWatched = (id) => {
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return;

    itemToMarkId = id;
    document.getElementById('mw-id').value = id;
    document.getElementById('mw-title').textContent = `${item.title} (${item.year})`;
    
    document.getElementById('mw-rating').value = (item.myRating !== null && item.myRating !== undefined) ? item.myRating : '';
    document.getElementById('mw-notes').value = item.notes || '';
    document.getElementById('mw-watched-to').value = item.watchedTo || '';

    // Handle Series Section Visibility
    const seriesSection = document.getElementById('mw-series-section');
    if (item.type === 'series') {
        seriesSection.style.display = 'flex';
        // 🔧 v4.16.8: placeholder همیشه از روی همین آیتم ست شود (قبلاً برای آیتم دارای watchedTo، متن آیتم قبلی باقی می‌ماند)
        const wToInput = document.getElementById('mw-watched-to');
        wToInput.placeholder = (!item.watchedTo && item.apiTotalSeasons > 0)
            ? `کل ${item.apiTotalSeasons} فصل دیده‌شده؟ (خالی بگذارید)`
            : 'مثلاً: فصل ۲';
    } else {
        seriesSection.style.display = 'none';
    }

    openOverlay('markWatchedModal');
    document.getElementById('mw-rating').focus();
};

window.closeMarkWatchedModal = () => {
    closeOverlay('markWatchedModal');
    itemToMarkId = null;
};

window.submitMarkWatched = async () => {
    if (!itemToMarkId) return false;
    const item = mediaLibrary.find(i => i.id === itemToMarkId);
    if (!item) return false;

    const ratingVal = document.getElementById('mw-rating').value;
    const notesVal = document.getElementById('mw-notes').value;
    const watchedToVal = document.getElementById('mw-watched-to').value;

    const updated = _cloneMediaRecord(item);
    updated.status = 'watched';
    updated.reWatch = false;
    updated.ignoreUpdates = false;
    updated.isNewSeasonQueue = false;
    updated.myRating = ratingVal !== '' ? parseFloat(ratingVal) : null;

    // 🔧 v4.16.8 (باگ ۸): یادداشت همیشه ست می‌شود تا پاک‌کردنش در «ثبت تماشا» کار کند (مثل مودال ویرایش)
    updated.notes = notesVal.trim();
    
    // Logic for Series Progress
    if (updated.type === 'series') {
        if (watchedToVal.trim()) {
            updated.watchedTo = watchedToVal.trim();
        } else if (updated.apiTotalSeasons > 0) {
            // If user left it blank, assume they watched everything available
            updated.watchedTo = String(updated.apiTotalSeasons);
        }
    }

    // 🔧 Fix#7: skipRefresh=true تا از double-render جلوگیری شود.
    // saveData(item, true) بدون skipRefresh داخلاً refreshCurrentTab() صدا می‌زند (تب watchlist را رندر می‌کند)
    // سپس بلافاصله .click() روی تب watched هم رندر دیگری تریگر می‌کند — دو رندر برای یک عملیات ساده.
    // با skipRefresh=true فقط یک رندر اتفاق می‌افتد: از طریق .click() در ادامه.
    const saved = await saveData(updated, true, true);
    if (!saved) return false;

    closeMarkWatchedModal();
    showToast(`"${updated.title}" به لیست دیده‌شده‌ها منتقل شد`);
    
    // Switch to Watched Tab to see the result (این تنها رندر است)
    document.querySelector('.tab-button[data-tab="watched"]').click();
    return true;
};

window.toggleReWatch = async (id) => {
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return false;
    const updated = _cloneMediaRecord(item);
    updated.reWatch = !updated.reWatch;
    return await saveData(updated, true);
};

window.openEditModal = (id) => {
    const item = mediaLibrary.find(i => i.id === id);
    if(!item) return;
    document.getElementById('modalTitle').textContent = item.title;
    document.getElementById('editId').value = id;
    document.getElementById('editRating').value = (item.myRating !== null && item.myRating !== undefined) ? item.myRating : '';
    document.getElementById('editImdbLink').value = item.imdbLink || '';
    document.getElementById('editNotes').value = item.notes || '';
    document.getElementById('editWatchedTo').value = item.watchedTo || '';
    
    const wToContainer = document.getElementById('modalWatchedToContainer');
    wToContainer.style.display = (item.type === 'series') ? 'flex' : 'none';
    
    renderGenreCheckboxes(document.getElementById('modalGenreCheckboxes'), item.genres);
    openOverlay('editModal');
};

window.closeModal = () => closeOverlay('editModal');

document.getElementById('editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (window.WatchArchiveSingleTab && !window.WatchArchiveSingleTab.isActive()) return;
    const id = parseInt(document.getElementById('editId').value);
    const item = mediaLibrary.find(i => i.id === id);
    if(item) {
        const editRatVal = document.getElementById('editRating').value;
        const updated = _cloneMediaRecord(item);
        updated.myRating = editRatVal !== '' ? parseFloat(editRatVal) : null;
        updated.notes = document.getElementById('editNotes').value.trim();
        const parsedImdbLink = _parseImdbLinkInput(document.getElementById('editImdbLink').value);
        updated.imdbLink = parsedImdbLink.link;
        if (parsedImdbLink.imdbID) updated.imdbID = parsedImdbLink.imdbID;
        updated.watchedTo = document.getElementById('editWatchedTo').value.trim();
        updated.genres = Array.from(document.querySelectorAll('#modalGenreCheckboxes input[name="genres"]:checked')).map(cb => cb.value);
        const saved = await saveData(updated, true);
        if (!saved) return;
        closeModal();
        showToast('ویرایش شد');
    }
});

// ===== 8. موتور overlay و پیش‌نمایش آیتم (Overlay engine & item preview) =====
// === موتور یکپارچه‌ی Overlay/مودال (v3.2.0) ===
// جایگزین ۶ پیاده‌سازی مجزا (هرکدوم صرفاً style.display دستی، هرکدوم با روش
// متفاوتی برای «کلیک بیرون = بسته‌شدن») با یک هسته‌ی مشترک. توابع عمومیِ قبلی
// (openEditModal، closeModal، openRandomPicker، ...) با همون اسم و امضا موندن —
// فقط داخلشون از این هسته استفاده می‌کنن، پس index.html و core.js نیازی به تغییر ندارن.
const OVERLAY_CONFIG = {
    editModal:        { display: 'block', closeOnBackdrop: true },
    markWatchedModal: { display: 'block', closeOnBackdrop: true },
    collectionModal:  { display: 'block', closeOnBackdrop: true },
    randomModal:      { display: 'block', closeOnBackdrop: true }, // 🔧 قبلاً تنها موردی بود که با کلیک بیرون بسته نمی‌شد
    imageModal:       { display: 'block', closeOnBackdrop: true },
    ebPanel:          { display: 'flex',  closeOnBackdrop: true },
    itemPreviewModal: { display: 'block', closeOnBackdrop: true }, // 🆕 v4.0.0
    // 🔧 v4.18.0 (تکمیل یکپارچه‌سازی): این دو overlay هم به موتور آمدند — با کلیک بیرون بسته نمی‌شوند
    // و در لیست Escape (closeTopOverlay) نیستند (لودینگ/قفل UI باید تا پایان عملیات بمانند).
    loadingOverlay:    { display: 'flex',  closeOnBackdrop: false },
    uiLockOverlay:     { display: 'flex',  closeOnBackdrop: false },
};

function openOverlay(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = (OVERLAY_CONFIG[id] && OVERLAY_CONFIG[id].display) || 'block';
}

// 🆕 v4.0.0: مودال پیش‌نمایش سریع — جایگزین جدید برای همه‌ی نقاط ورودیِ «برو به این
// آیتم» (dropdown چک سریع، فیلموگرافی بازیگر، رادار). به‌جای تعویض تب + اسکرول داخل
// فهرست windowed (که منبع چندین باگِ قبلی بود)، این مودال مستقیماً و بدون هیچ وابستگی
// به windowing، خلاصه‌ی آیتم رو نشون می‌ده. از همون توابع کمکیِ مشترکِ renderItemCard
// استفاده می‌کنه، پس ظاهرش با بقیه‌ی اپ کاملاً یکدسته.
window.openItemPreview = (id) => {
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return;

    const resultBox = document.getElementById('quickSearchResults');
    if (resultBox) resultBox.style.display = 'none';

    const safeTitle = escapeHtml(item.title);
    const safeYear = escapeHtml(String(item.year));
    const posterHtml = buildPosterHtml(item, { alwaysRender: true, clickable: true, wrapperClass: 'item-poster' });
    const imdbBadge = buildImdbBadgeHtml(item);
    const myRatingText = buildMyRatingHtml(item);
    const genresHtml = buildGenreTagsHtml(item.genres, { clickable: false });
    const safeNotes = item.notes ? escapeHtml(item.notes) : '';

    let creditsHtml = '';
    if (item.director && item.director !== 'N/A') creditsHtml += `کارگردان: <span style="color:var(--text-main);">${generateLinkedNames(item.director)}</span>`;
    if (item.actors && item.actors !== 'N/A') {
        if (creditsHtml) creditsHtml += '<br>';
        creditsHtml += `بازیگران: <span style="color:var(--text-main);">${generateLinkedNames(item.actors)}</span>`;
    }

    let statusBadge = '';
    if (item.isNewSeasonQueue) {
        statusBadge = `<span class="preview-status-badge new-season"><i class="fas fa-fire"></i> فصل جدید</span>`;
    } else if (item.status === 'watched') {
        statusBadge = `<span class="preview-status-badge watched"><i class="fas fa-check-circle"></i> دیده‌شده</span>`;
    } else {
        statusBadge = `<span class="preview-status-badge watchlist"><i class="fas fa-bookmark"></i> فهرست تماشا</span>`;
    }

    document.getElementById('previewModalBody').innerHTML = `
        <div class="preview-top">
            ${posterHtml}
            <div class="preview-info">
                <div class="item-title-row preview-title-row">
                    <span class="item-year-text">(${safeYear})</span>
                    <span class="title-text">${safeTitle}</span>
                </div>
                <div class="preview-badges">${statusBadge} ${imdbBadge} ${myRatingText}</div>
                ${creditsHtml ? `<div class="preview-credits">${creditsHtml}</div>` : ''}
                <div class="item-genres">${genresHtml}</div>
            </div>
        </div>
        ${safeNotes ? `<div class="item-notes preview-notes"><span class="item-notes-label"><i class="fas fa-comment-dots"></i> نظر من</span><span class="item-notes-text">${safeNotes}</span></div>` : '<div class="preview-no-notes">یادداشتی برای این مورد ثبت نشده.</div>'}
    `;

    window._previewItemId = id;
    openOverlay('itemPreviewModal');
};

window.closeItemPreview = () => closeOverlay('itemPreviewModal');

window.previewEditItem = () => {
    const id = window._previewItemId;
    closeItemPreview();
    if (id !== undefined) openEditModal(id);
};

window.previewGoToFullList = () => {
    const id = window._previewItemId;
    closeItemPreview();
    if (id === undefined) return;
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return;

    clearAllFilters();
    document.getElementById('masterSearchInput').value = '';

    if (item.status === 'watched') {
        // 🔧 v4.1.0: بدون هیچ windowing/اسکرول/مسابقه‌ی async. تب رو عوض می‌کنیم، بعد
        // بلافاصله (synchronous) با حالت نمایش‌متمرکز دوباره رندر می‌کنیم.
        document.getElementById('tabBtn-watched').click();
        prepareAndRenderWatched('', id);
    } else {
        // 🔧 v4.2.0: همون الگو حالا برای فهرست‌تماشا هم — دیگه از jumpToItem رد نمی‌شه.
        document.getElementById('tabBtn-watchlist').click();
        // مطمئن می‌شیم زیرتب درست (فصل‌های جدید/لیست تماشا) فعاله، وگرنه حتی با رندر
        // درست، آیتم پشت یه بخش مخفی می‌مونه.
        const wantNewSeasons = !!item.isNewSeasonQueue;
        const targetBtn = document.querySelector(
            wantNewSeasons ? '.inner-tab-btn[onclick*="newSeasons"]' : '.inner-tab-btn[onclick*="regular"]'
        );
        if (targetBtn) switchWatchlistTab(wantNewSeasons ? 'newSeasons' : 'regular', targetBtn);
        prepareAndRenderWatchlist('', id);
    }
};

function closeOverlay(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.style.display = 'none';
}

// 🔧 v4.17.4 (نکتهٔ ۱۲ ممیزی): Escape بالاترین overlay باز را می‌بندد (قبلاً فقط imageModal بسته می‌شد).
// ترتیب بر اساس z-indexهای style.css: ebPanel (--z-panel) ← imageModal (--z-image-viewer) ← بقیه (--z-modal).
// اگر پنجرهٔ پیام/تأیید باز باشد (message-overlay)، خودش Esc را دارد (_msgWire) — لایهٔ زیرین دست نمی‌خورد.
function closeTopOverlay() {
    if (document.querySelector('.message-overlay')) return false;
    const order = ['ebPanel', 'imageModal', 'itemPreviewModal', 'randomModal', 'collectionModal', 'markWatchedModal', 'editModal'];
    for (const id of order) {
        const el = document.getElementById(id);
        const shown = (OVERLAY_CONFIG[id] && OVERLAY_CONFIG[id].display) || 'block';
        if (el && el.style.display === shown) {
            closeOverlay(id);
            return true;
        }
    }
    return false;
}

document.addEventListener('click', (e) => {
    if (window.WatchArchiveSingleTab && !window.WatchArchiveSingleTab.isActive()) return;
    for (const overlayId in OVERLAY_CONFIG) {
        if (OVERLAY_CONFIG[overlayId].closeOnBackdrop && e.target.id === overlayId) {
            closeOverlay(overlayId);
        }
    }

    // 🔧 Fix v1.9.3: event delegation برای دکمه‌های افزودن فیلم در کارت بازیگران
    // به جای inline onclick که کاراکترهای خاص JS را خراب می‌کرد (مانیفیست اصل ۱۹ و باگ‌شناسی #۳۸)
    const addFilmBtn = e.target.closest('.js-add-film-btn');
    if (addFilmBtn) {
        e.stopPropagation();
        const title    = addFilmBtn.dataset.filmTitle;
        const year     = parseInt(addFilmBtn.dataset.filmYear) || 0;
        const imdbId   = addFilmBtn.dataset.filmImdbid || '';
        const mType    = addFilmBtn.dataset.filmType   || 'movie';
        addFilmFromActorCard(title, year, imdbId, mType);
    }
});

// ===== 9. اسکرول و ناوبری صفحه (Scroll & navigation) =====
window.scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
// 🆕 v4.6.1: اسکرول افقیِ نوار فیلموگرافی بازیگر با ماوس — چرخ ماوس (عمودی ← افقی) + کشیدن (drag).
// delegation روی #actors (یک‌بار، بند ۲ منشور) چون کارت‌ها دینامیک رندر می‌شن.
function setupActorStripScroll() {
    const root = document.getElementById('actors');
    if (!root) return;
    const stripOf = (t) => (t && t.closest) ? t.closest('.actor-films-grid') : null;

    root.addEventListener('wheel', (e) => {
        const el = stripOf(e.target);
        if (!el || e.ctrlKey || el.scrollWidth <= el.clientWidth) return;
        if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;            // اسکرول افقیِ طبیعی (تاچ‌پد/ماوس افقی) رو دست نمی‌زنیم
        const unit = e.deltaMode === 1 ? 40 : (e.deltaMode === 2 ? el.clientWidth : 1); // فایرفاکس معمولاً «خطی» می‌فرسته
        const delta = e.deltaY * unit;
        const atStart = el.scrollLeft <= 0;
        const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1;
        if ((delta < 0 && atStart) || (delta > 0 && atEnd)) return;     // به لبه رسید: بذار خودِ صفحه اسکرول بشه
        e.preventDefault();
        el.scrollLeft += delta;
    }, { passive: false });

    let dragEl = null, startX = 0, startLeft = 0, moved = false;
    root.addEventListener('mousedown', (e) => {
        moved = false;
        if (e.button !== 0) return;
        const el = stripOf(e.target);
        if (!el || el.scrollWidth <= el.clientWidth) return;
        if (e.target.closest('a, button')) return;                       // لینک IMDB و دکمه‌ی + سر جاشون کار کنن
        dragEl = el; startX = e.clientX; startLeft = el.scrollLeft;
        e.preventDefault();                                              // جلوگیری از drag پیش‌فرض تصویر / انتخاب متن
    });
    window.addEventListener('mousemove', (e) => {
        if (!dragEl) return;
        const dx = e.clientX - startX;
        if (!moved && Math.abs(dx) > 5) { moved = true; dragEl.classList.add('is-dragging'); }
        if (moved) dragEl.scrollLeft = startLeft - dx;
    });
    const endDrag = () => { if (dragEl) { dragEl.classList.remove('is-dragging'); dragEl = null; } };
    window.addEventListener('mouseup', endDrag);
    window.addEventListener('blur', endDrag);
    // اگه واقعاً کشیده شد، کلیکی که مرورگر بعد از mouseup می‌سازه نباید پیش‌نمایش آیتم رو باز کنه (capture: قبل از delegation بدنه)
    root.addEventListener('click', (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
}

// ===== 10. پنل تنظیمات (Settings) =====
// ============================================================
// 🆕 v4.8.0: پنل تنظیمات — منطق
//   ناوبری + scroll-spy، جستجو، ذخیره‌ی فوری (saveSetting)، بازنشانی بخش، خروجی/ورودی تنظیمات،
//   پنل‌های صفحه‌ی آمار (نمایش/ترتیب)، نمایش زنده‌ی وضعیت (پشتیبان/سطل آشغال/درباره)، پرش از صفحه‌ی آمار.
// فقط یک‌بار در init (setupSettingsPanel) و با delegation.
// ============================================================
const SETTING_EFFECTS = {
    dateCalendar: () => _afterFormatChange(),
    digitStyle: () => _afterFormatChange(),
    backupReminderDays: () => { checkBackupReminder(); refreshSettingsLive(); },
    trashAutoPurgeDays: async () => {
        const n = await cleanupTrash();
        if (n > 0) { showToast(`${fmtNum(n)} آیتم قدیمیِ سطل آشغال برای همیشه حذف شد.`, { type: 'info' }); refreshCurrentTab(); }
        refreshSettingsLive();
    },
    logRetentionDays: async () => {
        const n = await pruneUpdateLogs();
        window.renderUpdateLogCard();
        if (n > 0) showToast(`${fmtNum(n)} گزارش قدیمی پاک شد.`, { type: 'info' });
        refreshSettingsLive();
    },
    logReportDays: () => window.renderUpdateLogCard()
};

function _afterFormatChange() {
    updateDatePreview();
    syncAppVersionToHeader();
    window.renderUpdateLogCard();
    refreshCurrentTab(); // تب فعلی (تنظیمات) ← updateHealthStats ← refreshSettingsLive
}

function _fmtBytes(n) {
    const kb = (Number(n) || 0) / 1024;
    if (kb < 1024) return `${fmtNum(Math.round(kb * 10) / 10)} KB`;
    const mb = kb / 1024;
    return mb < 1024 ? `${fmtNum(Math.round(mb * 10) / 10)} MB` : `${fmtNum(Math.round(mb / 1024 * 10) / 10)} GB`;
}

// ذخیره‌ی فوریِ هر تنظیمِ ساده (select/سوییچ) با اعتبارسنجی شِما؛ اثرات جانبیِ هر کلید در SETTING_EFFECTS
window.saveSetting = async (key, raw) => {
    const r = sanitizeSetting(key, raw);
    if (!r.ok) { showToast('مقدار انتخاب‌شده معتبر نیست.', { type: 'warning' }); return false; }
    // کوتاه‌کردن مهلت سطل آشغال خطرناکه: اگه آیتمی همین حالا مشمول حذف دائمی می‌شه، اول تأیید بگیر
    if (key === 'trashAutoPurgeDays' && r.value > 0) {
        const n = countTrashOlderThan(r.value);
        if (n > 0) {
            const ok = await showCustomConfirm(`${fmtNum(n)} آیتم در سطل آشغال قدیمی‌تر از ${fmtNum(r.value)} روز است و با این تغییر برای همیشه حذف می‌شود.\n\nادامه می‌دهی؟`, 'حذف خودکار سطل آشغال');
            if (!ok) { const el = document.getElementById('settingTrashDays'); if (el) el.value = String(appSettings.trashAutoPurgeDays); return false; }
        }
    }
    const next = _cloneSettings(appSettings);
    next[key] = r.value;
    const saved = await _saveSettingsCandidate(next, `saveSetting:${key}`, 'خطا در ذخیرهٔ تنظیم.');
    if (!saved) return false;
    if (SETTING_EFFECTS[key]) await SETTING_EFFECTS[key](r.value);
    showToast('تنظیم ذخیره شد.', { type: 'success' });
    return true;
};

function updateDatePreview() {
    const el = document.getElementById('spDatePreview');
    if (!el) return;
    el.textContent = `${fmtDate(Date.now(), { year: 'numeric', month: 'long', day: 'numeric' })}  —  ${fmtNum(1234567)}`;
}

// وضعیت زنده‌ی بخش‌های «داده‌ها» و «درباره» — از updateHealthStats (هر بار تب تنظیمات باز می‌شه) و بعد از بک‌آپ صدا زده می‌شه
async function refreshSettingsLive() {
    if (!document.getElementById('settings')) return;
    const txt = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
    const active = mediaLibrary.filter(m => !m.isTrashed).length;
    const trashed = mediaLibrary.length - active;

    const lastRaw = localStorage.getItem('lastBackupDate');
    const days = lastRaw ? Math.floor((Date.now() - new Date(lastRaw).getTime()) / 86400000) : null;
    const parsed = parseInt(appSettings.backupReminderDays);
    const limit = isNaN(parsed) ? 7 : parsed;
    let label, cls;
    if (days === null || isNaN(days)) { label = 'هنوز بک‌آپی گرفته نشده'; cls = active > 0 ? 'bad' : 'ok'; }
    else { label = days <= 0 ? 'امروز' : `${fmtNum(days)} روز پیش`; cls = (limit > 0 && days > limit) ? 'warn' : 'ok'; }
    const chip = document.getElementById('spBackupStatus');
    if (chip) { chip.textContent = label; chip.className = `sp-status sp-status--${cls}`; }
    txt('spKpiBackup', (days === null || isNaN(days)) ? '—' : (days <= 0 ? 'امروز' : `${fmtNum(days)} روز`));
    txt('spKpiTrash', fmtNum(trashed));
    txt('spTrashHint', trashed > 0 ? `الان ${fmtNum(trashed)} آیتم در سطل آشغال است.` : 'سطل آشغال خالی است.');

    txt('spAboutVersion', `v${APP_VERSION}`);
    txt('spAboutBuild', fmtDate(APP_BUILD_DATE));
    txt('spAboutDb', typeof db !== 'undefined' ? fmtNum(db.verno) : '—');
    txt('spAboutItems', fmtNum(active));
    txt('spAboutTrash', fmtNum(trashed));
    txt('spAboutLogs', fmtNum(updateLogsCache.length));
    try {
        if (navigator.storage && navigator.storage.estimate) {
            const { usage, quota } = await navigator.storage.estimate();
            const stEl = document.getElementById('spAboutStorage'); // هر عدد+واحد در یک span ltr تا bidi «KB» را جابه‌جا نکند
            if (stEl) stEl.innerHTML = `<span dir="ltr">${_fmtBytes(usage)}</span> از <span dir="ltr">${_fmtBytes(quota)}</span>`;
        } else txt('spAboutStorage', 'نامشخص');
    } catch (e) { txt('spAboutStorage', 'نامشخص'); }
}

// --- پنل‌های صفحه‌ی آمار: نمایش + ترتیب (رجیستری: STATS_PANELS) ---
function renderStatsPanelsSetting() {
    const list = document.getElementById('spStatsPanelsList');
    if (!list) return;
    const plan = getStatsPanelPlan();
    list.innerHTML = plan.map((p, i) => `<div class="sp-order-item${p.visible ? '' : ' is-off'}">
        <span class="sp-order-num">${fmtNum(i + 1)}</span>
        <span class="sp-order-title">${escapeHtml(p.title)}</span>
        <button type="button" class="sp-order-btn" data-sp-action="panel-up" data-panel="${escapeHtml(p.id)}" title="بالاتر" ${i === 0 ? 'disabled' : ''}><i class="fas fa-arrow-up"></i></button>
        <button type="button" class="sp-order-btn" data-sp-action="panel-down" data-panel="${escapeHtml(p.id)}" title="پایین‌تر" ${i === plan.length - 1 ? 'disabled' : ''}><i class="fas fa-arrow-down"></i></button>
        <label class="switch"><input type="checkbox" data-panel-toggle="${escapeHtml(p.id)}" ${p.visible ? 'checked' : ''}><span class="slider round"></span></label>
    </div>`).join('');
}
async function moveStatsPanel(id, dir) {
    const order = getStatsPanelPlan().map(p => p.id);
    const i = order.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return false;
    [order[i], order[j]] = [order[j], order[i]];
    const next = _cloneSettings(appSettings);
    next.statsPanelOrder = order;
    const saved = await _saveSettingsCandidate(next, 'moveStatsPanel', 'خطا در ذخیرهٔ ترتیب پنل‌ها.');
    if (!saved) return false;
    renderStatsPanelsSetting();
    return true;
}
async function toggleStatsPanel(id, visible) {
    const hidden = new Set(Array.isArray(appSettings.statsPanelsHidden) ? appSettings.statsPanelsHidden : []);
    if (visible) hidden.delete(id); else hidden.add(id);
    const next = _cloneSettings(appSettings);
    next.statsPanelsHidden = [...hidden];
    const saved = await _saveSettingsCandidate(next, 'toggleStatsPanel', 'خطا در ذخیرهٔ نمایش پنل‌ها.');
    if (!saved) return false;
    renderStatsPanelsSetting();
    return true;
}

// بعد از بازنشانی/ایمپورت: UI + تم + کلاس‌های body + اثرات، همه با هم
function _applySettingsEverywhere() {
    loadSettings(); // UI و applyTheme و کلاس‌های ظاهری body (_applyAppearanceClasses) از appSettings (که همین الان ذخیره شد)
    spClearDirty('spApiCard');
    renderThemeSelector();
    renderStatsPanelsSetting();
    updateDatePreview();
    syncAppVersionToHeader();
    checkBackupReminder();
    window.renderUpdateLogCard();
    refreshSettingsLive();
    refreshCurrentTab();
}

async function resetSettingsSection(section) {
    const keys = SETTINGS_SECTIONS[section];
    if (!keys) return false;
    const heading = document.querySelector(`#sp-${section} .sp-section-head h3`);
    const ok = await showCustomConfirm(`همه‌ی تنظیمات «${heading ? heading.textContent : 'این بخش'}» به مقدار پیش‌فرض برمی‌گردد.\n(کلیدهای API و آثار آرشیو دست نمی‌خورند.)`, 'بازنشانی بخش', { tone: 'warning', confirmLabel: 'بازنشانی' });
    if (!ok) return false;
    const next = _cloneSettings(appSettings);
    keys.forEach(k => { next[k] = Array.isArray(DEFAULT_SETTINGS[k]) ? [...DEFAULT_SETTINGS[k]] : DEFAULT_SETTINGS[k]; });
    const saved = await _saveSettingsCandidate(next, `resetSettingsSection:${section}`, 'خطا در بازنشانی تنظیمات.');
    if (!saved) return false;
    _applySettingsEverywhere();
    showToast('تنظیمات این بخش به پیش‌فرض برگشت.', { type: 'success' });
    return true;
}

// --- خروجی/ورودی «فقط تنظیمات» (بدون کلیدهای API و بدون آثار/صف تماشا) ---
function exportSettingsOnly() {
    const { apiKey, tmdbApiKey, watchQueue, ...rest } = appSettings;
    const payload = { type: 'media-archive-settings', appVersion: APP_VERSION, exportedAt: new Date().toISOString(), settings: rest };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `archive-settings-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast('فایل تنظیمات (بدون کلیدهای API) دانلود شد.', { type: 'success' });
}
async function importSettingsFile(file) {
    if (!file) return;
    if (file.size > 256 * 1024) { showToast('فایل خیلی بزرگ است؛ این فایلِ تنظیمات نیست.', { type: 'warning' }); return; }
    let data;
    try { data = JSON.parse(await file.text()); }
    catch (e) { showToast('فایل JSON معتبر نیست.', { type: 'error' }); return; }
    if (!data || data.type !== 'media-archive-settings' || typeof data.settings !== 'object' || data.settings === null) {
        showToast('این فایل، فایلِ تنظیماتِ این برنامه نیست.\n(بک‌آپ کامل را از «بازگردانی» وارد کن.)', { type: 'warning' });
        return;
    }
    const clean = {}, rejected = [];
    Object.entries(data.settings).forEach(([k, v]) => {
        if (!(k in SETTINGS_SCHEMA)) return;
        const r = sanitizeSetting(k, v);
        if (r.ok) clean[k] = r.value; else rejected.push(k);
    });
    const n = Object.keys(clean).length;
    if (!n) { showToast('هیچ تنظیم معتبری در فایل پیدا نشد.', { type: 'warning' }); return; }
    let msg = `${fmtNum(n)} تنظیم از فایل جایگزین تنظیمات فعلی می‌شود.`;
    if (rejected.length) msg += `\n(${fmtNum(rejected.length)} مقدار نامعتبر نادیده گرفته شد.)`;
    if ('trashAutoPurgeDays' in clean) msg += `\nمهلت حذف خودکار سطل آشغال: ${clean.trashAutoPurgeDays ? fmtNum(clean.trashAutoPurgeDays) + ' روز' : 'هرگز'}`;
    msg += '\nکلیدهای API و آثار آرشیو دست نمی‌خورند.';
    const ok = await showCustomConfirm(msg, 'ورود تنظیمات', { tone: 'info', confirmLabel: 'بله، وارد کن' });
    if (!ok) return false;
    const next = { ..._cloneSettings(appSettings), ...clean };
    const saved = await _saveSettingsCandidate(next, 'importSettingsFile', 'خطا در ذخیرهٔ تنظیمات واردشده.');
    if (!saved) return false;
    _applySettingsEverywhere();
    showToast(`${fmtNum(n)} تنظیم وارد شد.`, { type: 'success' });
    return true;
}

async function copyDiagnostics() {
    const active = mediaLibrary.filter(m => !m.isTrashed).length;
    const text = [
        'Media Archive — اطلاعات تشخیصی',
        `نسخه‌ی برنامه: v${APP_VERSION} (ساخت ${APP_BUILD_DATE})`,
        `نسخه‌ی ساختار دیتابیس: ${db.verno}`,
        `آثار فعال: ${active} | سطل آشغال: ${mediaLibrary.length - active} | گزارش‌های بروزرسانی: ${updateLogsCache.length}`,
        `تم: ${appSettings.theme} | منبع داده: ${appSettings.dataSource} | بروزرسانی خودکار: ${appSettings.autoUpdate ? 'روشن' : 'خاموش'}`,
        `قالب تاریخ: ${appSettings.dateCalendar}/${appSettings.digitStyle}`,
        `مرورگر: ${navigator.userAgent}`
    ].join('\n');
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e2) { /* بی‌صدا */ }
        ta.remove();
    }
    showToast('اطلاعات تشخیصی کپی شد (بدون کلیدهای API).', { type: 'success' });
}

// پرش از صفحه‌ای دیگر (مثلاً آمار) به یک تنظیم مشخص: تب تنظیمات ← اسکرول ← هایلایت ← فوکوس
window.openSettingFocus = (targetId) => {
    const tab = document.getElementById('tabBtn-settings');
    if (tab) tab.click();
    if (typeof window.spResetSearch === 'function') window.spResetSearch();
    requestAnimationFrame(() => {
        const el = document.getElementById(targetId);
        if (!el) return;
        const row = el.closest('.sp-row, .sp-block') || el;
        row.scrollIntoView({ behavior: 'smooth', block: 'center' });
        row.classList.add('sp-flash');
        setTimeout(() => row.classList.remove('sp-flash'), 2400);
        if (el !== row && typeof el.focus === 'function') el.focus({ preventScroll: true });
    });
};

window.renderUpdateLogCard = (days) => {
    // 🔧 v4.8.0: بازه از تنظیمات (logReportDays) و داخل <details> تاشو؛ شمارنده روی summary
    days = days || parseInt(appSettings.logReportDays) || 7;
    const container = document.getElementById('updateLogContainer');
    if (!container) return;
    const countEl = document.getElementById('spLogCount');
    
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
    const logs = updateLogsCache.filter(l => l.timestamp >= cutoff);
    if (countEl) countEl.textContent = logs.length ? `${fmtNum(logs.length)} عملیات در ${fmtNum(days)} روز گذشته` : `بدون گزارش در ${fmtNum(days)} روز گذشته`;
    
    if (logs.length === 0) {
        container.innerHTML = `<div class="sp-log-empty">هیچ گزارشی در ${fmtNum(days)} روز گذشته ثبت نشده است.</div>`;
        return;
    }

    container.innerHTML = `
        <div class="sp-log-scroll">
            <table class="sp-log-table">
                <tr><th>تاریخ</th><th>نوع</th><th>عنوان</th><th>توضیح</th><th>وضعیت</th></tr>
                ${logs.map(l => {
                    const date = fmtDate(l.timestamp, {month:'short', day:'numeric', hour:'2-digit', minute:'2-digit'});
                    const tag = l.updateMethod === 'auto'
                        ? '<span class="sp-tag sp-tag--auto">خودکار</span>'
                        : '<span class="sp-tag sp-tag--manual">دستی</span>';
                    const ok = l.status === 'success';
                    return `<tr><td>${date}</td><td>${tag}</td><td class="sp-log-title" title="${escapeHtml(l.title)}">${escapeHtml(l.title)}</td><td class="sp-log-note" title="${escapeHtml(l.fieldsUpdated || '')}">${escapeHtml(l.fieldsUpdated || '')}</td><td class="${ok ? 'sp-log-ok' : 'sp-log-fail'}"><i class="fas ${ok ? 'fa-check-circle' : 'fa-times-circle'}"></i></td></tr>`;
                }).join('')}
            </table>
        </div>
    `;
};

// نرمال‌سازی کلمه‌به‌کلمه برای جستجوی تنظیمات: نیم‌فاصله هم جداکننده است تا «بک‌آپ» و «بک آپ» یکی باشند؛ مرز کلمه‌ها حفظ می‌شود
function _spNorm(s) {
    return String(s || '').toLowerCase().replace(/[\u200c\u200f]/g, ' ').split(/\s+/).map(normalizeString).filter(Boolean).join(' ');
}

function setupSettingsPanel() {
    const root = document.getElementById('settings');
    const nav = document.getElementById('spNav');
    const search = document.getElementById('spSearch');
    if (!root || !nav || !search) return;
    const links = [...nav.querySelectorAll('.sp-nav-link')];
    const sections = [...root.querySelectorAll('.sp-section')];
    const groups = [...root.querySelectorAll('.sp-group')];
    const empty = document.getElementById('spEmpty');
    const clearBtn = document.getElementById('spSearchClear');

    // ناوبری: کلیک ← اسکرول نرم به بخش
    nav.addEventListener('click', (e) => {
        const b = e.target.closest('.sp-nav-link');
        const sec = b && document.getElementById(b.dataset.spTarget);
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    // scroll-spy: آخرین بخشی که به بالای صفحه رسیده ← لینک فعال (پایین صفحه: آخرین بخش)
    const setActive = (id) => links.forEach(l => l.classList.toggle('active', l.dataset.spTarget === id));
    let ticking = false;
    const spy = () => {
        ticking = false;
        if (!root.classList.contains('active')) return;
        const visible = sections.filter(s => !s.hidden);
        if (!visible.length) return;
        let cur = visible[0];
        const line = Math.max(140, window.innerHeight * 0.35); // بخش وقتی «فعال» می‌شه که به ~۳۵٪ بالای صفحه برسه (برای پرش‌های openSettingFocus هم درست کار کنه)
        visible.forEach(s => { if (s.getBoundingClientRect().top <= line) cur = s; });
        if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) cur = visible[visible.length - 1];
        setActive(cur.id);
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(spy); } }, { passive: true });
    setActive(sections[0].id);

    // جستجو: هر .sp-row و .sp-block (متن + data-sp-keys) ← گروه/بخشِ بدون نتیجه پنهان می‌شه.
    // 🔧 نرمال‌سازی «کلمه‌به‌کلمه» (_spNorm): normalizeString همه‌ی فاصله‌ها را حذف می‌کند و «انتخاب کن» با جستجوی «بک» تطبیق می‌خورد.
    const runSearch = () => {
        const q = _spNorm(search.value);
        root.classList.toggle('is-searching', !!q);
        root.querySelectorAll('.sp-row, .sp-block').forEach(el => {
            el.hidden = !!q && !_spNorm(el.textContent + ' ' + (el.dataset.spKeys || '')).includes(q);
        });
        groups.forEach(g => { g.hidden = !!q && !g.querySelector('.sp-row:not([hidden]), .sp-block:not([hidden])'); });
        let any = false;
        sections.forEach(s => {
            s.hidden = !!q && !s.querySelector('.sp-group:not([hidden])');
            if (!s.hidden) any = true;
            const l = links.find(x => x.dataset.spTarget === s.id);
            if (l) l.classList.toggle('is-dim', s.hidden);
        });
        empty.hidden = !q || any;
        if (clearBtn) clearBtn.hidden = !search.value;
        spy();
    };
    const debouncedSearch = debounce(runSearch, 120);
    search.addEventListener('input', () => { if (clearBtn) clearBtn.hidden = !search.value; debouncedSearch(); }); // ✕ فوراً (بدون انتظار debounce) ظاهر می‌شه
    if (clearBtn) clearBtn.addEventListener('click', () => { search.value = ''; runSearch(); search.focus(); });
    search.addEventListener('keydown', (e) => { if (e.key === 'Escape') { search.value = ''; runSearch(); } });
    window.spResetSearch = () => { if (search.value) { search.value = ''; runSearch(); } };

    // کلیک‌ها (delegation): نمایش/پنهان‌کردن کلید + دکمه‌های data-sp-action
    const ACTIONS = {
        'reset-section': (b) => resetSettingsSection(b.dataset.spSection),
        'export-settings': () => exportSettingsOnly(),
        'import-settings': () => { const f = document.getElementById('spSettingsImportFile'); if (f) f.click(); },
        'copy-diagnostics': () => copyDiagnostics(),
        'open-stats': () => { const t = document.getElementById('tabBtn-stats'); if (t) t.click(); },
        'panel-up': (b) => moveStatsPanel(b.dataset.panel, -1),
        'panel-down': (b) => moveStatsPanel(b.dataset.panel, 1)
    };
    root.addEventListener('click', (e) => {
        const eye = e.target.closest('[data-sp-reveal]');
        const inp = eye && document.getElementById(eye.dataset.spReveal);
        if (inp) {
            const show = inp.type === 'password';
            inp.type = show ? 'text' : 'password';
            eye.querySelector('i').className = show ? 'fas fa-eye-slash' : 'fas fa-eye';
            return;
        }
        const btn = e.target.closest('[data-sp-action]');
        if (btn && ACTIONS[btn.dataset.spAction]) ACTIONS[btn.dataset.spAction](btn);
    });
    root.addEventListener('change', (e) => {
        const t = e.target;
        if (t.matches && t.matches('[data-panel-toggle]')) toggleStatsPanel(t.dataset.panelToggle, t.checked);
        else if (t.id === 'spSettingsImportFile') { importSettingsFile(t.files && t.files[0]); t.value = ''; }
    });

    // کلیدهای API تنها بخشِ «ذخیره‌ی صریح» هستن: با هر تغییر نشانگر «ذخیره‌نشده» روشن می‌شه (loadSettings رویداد نمی‌فرسته ← اشتباهی روشن نمی‌شه)
    const apiCard = document.getElementById('spApiCard');
    if (apiCard) ['settingApiKey', 'settingTmdbApiKey', 'settingHybridMode'].forEach(id => {
        const el = document.getElementById(id);
        if (el) ['input', 'change'].forEach(ev => el.addEventListener(ev, () => apiCard.classList.add('is-dirty')));
    });

    renderStatsPanelsSetting();
    updateDatePreview();
    refreshSettingsLive();
}
window.spClearDirty = (id) => { const c = document.getElementById(id); if (c) c.classList.remove('is-dirty'); };

// ===== 11. بازگشت به بالا، پاک‌سازی و بروزرسانی آیتم (Scroll-to-top & data tools) =====
function setupScrollToTopButton() {
    // 🔧 v4.6.0: به‌جای display:none/block، کلاس .visible (برای انیمیشن) + حلقه‌ی پیشرفتِ اسکرول (--scroll-p)
    const btn = document.getElementById('backToTopBtn');
    if (!btn) return;
    let ticking = false;
    const update = () => {
        const doc = document.documentElement;
        const max = doc.scrollHeight - doc.clientHeight;
        btn.style.setProperty('--scroll-p', max > 0 ? Math.min(100, Math.round((doc.scrollTop / max) * 100)) : 0);
        btn.classList.toggle('visible', doc.scrollTop > 300);
        ticking = false;
    };
    window.addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
}

function _chooseClearDataMode() {
    return new Promise((resolve) => {
        const overlay = _msgBox({
            tone: 'danger',
            title: 'حذف داده‌ها',
            message: 'کدام نوع پاک‌سازی را انجام دهم؟',
            bodyExtra: '<div class="message-note"><b>۱. پاک کردن داده‌های آرشیو:</b> فیلم‌ها، سریال‌ها، لیست‌ها، بازیگران، گزارش‌ها و صف تماشا پاک می‌شوند؛ تنظیمات و کلیدهای API می‌مانند.</div>'
                     + '<div class="message-note"><b>۲. ریست فکتوری کامل:</b> همهٔ موارد بالا به‌علاوهٔ تنظیمات، کلیدهای API، تاریخ بک‌آپ و لاگ‌های خطا پاک می‌شوند.</div>',
            buttons: [
                { id: 'archive', kind: 'danger', label: 'فقط داده‌های آرشیو' },
                { id: 'factory', kind: 'danger', label: 'ریست فکتوری کامل' },
                { id: 'cancel', kind: 'ghost', label: 'انصراف' }
            ],
            stack: true
        });
        const done = (value) => { overlay.remove(); resolve(value); };
        _msgWire(overlay, {
            archive: () => done('archive'),
            factory: () => done('factory'),
            cancel: () => done(null)
        }, { esc: 'cancel', focus: 'cancel' });
    });
}

window.clearAllData = async () => {
    const mode = await _chooseClearDataMode();
    if (!mode) return false;
    const isFactory = mode === 'factory';
    const confirmMsg = await showCustomPrompt(
        isFactory
            ? "هشدار ریست فکتوری: همهٔ آثار، لیست‌ها، بازیگران، گزارش‌ها، تنظیمات، کلیدهای API، تاریخ بک‌آپ و لاگ‌های خطا پاک خواهند شد!\nبرای تایید، عبارت DELETE را با حروف بزرگ تایپ کنید:"
            : "هشدار: همهٔ آثار، لیست‌ها، بازیگران، گزارش‌ها و صف تماشا پاک خواهند شد! (تنظیمات و کلیدهای API می‌مانند)\nبرای تایید، عبارت DELETE را با حروف بزرگ تایپ کنید:",
        isFactory ? 'ریست فکتوری کامل' : 'پاک کردن داده‌های آرشیو'
    );
    if (confirmMsg === "DELETE") {
        const ok = await _clearAllDataCore(mode);
        if (!ok) return false;
        _applySettingsEverywhere();
        showToast(
            isFactory
                ? 'ریست فکتوری کامل انجام شد؛ تنظیمات و کلیدهای API هم پاک شدند.'
                : 'داده‌های آرشیو پاک شد؛ تنظیمات و کلیدهای API دست‌نخورده ماندند.',
            { type: 'info' }
        );
        return true;
    } else if (confirmMsg !== null) {
        await showCustomAlert('عبارت وارد شده اشتباه است. عملیات لغو شد.', 'خطا در تایید');
    }
    return false;
};

window.refreshItemData = async (id) => {
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return;
    
    // 🟢 استفاده از پاپ‌آپ اختصاصی و ایمن شما به جای confirm مرورگر
    const isConfirmed = await showCustomConfirm(`آیا می‌خواهید اطلاعات و پوستر «${item.title}» مجدداً از اینترنت دریافت و بروزرسانی شود؟`, 'بروزرسانی اطلاعات');
    if (!isConfirmed) return;

    const source = appSettings.dataSource || 'omdb';
    
    openOverlay('loadingOverlay'); // 🔧 v4.18.0: از موتور overlay (قبلاً style.display مستقیم)
    try {
        // 🔧 Fix (مانیفیست اصل #۱۳ — Atomic RAM Mutation Pattern):
        // در سراسر این تابع، به‌جای نوشتن مستقیم و تدریجی روی item، همه‌ی مقادیر
        // جدید ابتدا در آبجکت موقت updates جمع‌آوری می‌شوند و فقط پس از موفقیت کامل
        // عملیات، یکجا با Object.assign اعمال می‌شوند. در نتیجه اگر در وسط کار
        // (مثلاً هنگام fetch کردن credits یا external_ids) خطایی رخ دهد، آیتم در RAM
        // در وضعیت نیمه‌آپدیت‌شده گیر نمی‌کند.
        const updates = {};

        if (source === 'tmdb') {
            if (!appSettings.tmdbApiKey) throw new Error("کلید TMDB تنظیم نشده است");
            
            const searchType = item.type === 'movie' ? 'movie' : 'tv';
            let tmdbId = null;
            
            if (item.imdbID) {
                const findRes = await fetch(`https://api.themoviedb.org/3/find/${item.imdbID}?api_key=${appSettings.tmdbApiKey}&external_source=imdb_id`);
                // 🔧 v4.16.5 (باگ ۵): خطای HTTP (۴۰۱/۴۲۹/۵xx) دیگر «یافت نشد» حساب نمی‌شود
                _assertTmdbResponseOk(findRes, 'جستجوی IMDb در TMDB');
                const findData = await findRes.json();
                
                if (findData.movie_results && findData.movie_results.length > 0) tmdbId = findData.movie_results[0].id;
                else if (findData.tv_results && findData.tv_results.length > 0) tmdbId = findData.tv_results[0].id;
            } else {
                // اگر شناسه نداشتیم، بر اساس نام و سال می‌گردیم (هوشمندی دکتر آرشیو)
                const searchRes = await fetch(`https://api.themoviedb.org/3/search/${searchType}?api_key=${appSettings.tmdbApiKey}&query=${encodeURIComponent(item.title)}&year=${item.year}`);
                // 🔧 v4.16.5 (باگ ۵): خطای HTTP (۴۰۱/۴۲۹/۵xx) دیگر «یافت نشد» حساب نمی‌شود
                _assertTmdbResponseOk(searchRes, 'جستجوی عنوان در TMDB');
                const searchData = await searchRes.json();
                if (searchData.results && searchData.results.length > 0) {
                    tmdbId = searchData.results[0].id;
                }
            }
            
            if (!tmdbId) throw new Error("در TMDB یافت نشد");

            // 🔧 Fix v1.9.3 + Rule #13: tmdbId یافت‌شده در یک متغیر محلی نگه داشته می‌شود
            // (نه دیگر به‌صورت مستقیم روی item._refreshTmdbId) تا بعد از دریافت کامل
            // external_ids، از طریق updates.tmdbId به‌صورت اتمیک اعمال شود (مانیفیست اصل ۴ و ۱۳)
            const refreshTmdbId = tmdbId;

            const detailRes = await fetch(`https://api.themoviedb.org/3/${searchType}/${tmdbId}?api_key=${appSettings.tmdbApiKey}&append_to_response=credits,external_ids`);
            // 🔧 v4.16.5 (باگ ۵): خطای HTTP (۴۰۱/۴۲۹/۵xx) دیگر «یافت نشد» حساب نمی‌شود
            _assertTmdbResponseOk(detailRes, 'دریافت جزئیات از TMDB');
            const data = await detailRes.json();
            
            if (appSettings.hybridMode && appSettings.apiKey) {
                const targetImdbID = data.external_ids?.imdb_id || item.imdbID;
                if (targetImdbID) {
                    try {
                        const omdbRes = await fetch(`https://www.omdbapi.com/?i=${targetImdbID}&apikey=${appSettings.apiKey}`);
                        const omdbData = await omdbRes.json();
                        if(omdbData.Response === 'True' && omdbData.imdbRating && omdbData.imdbRating !== 'N/A') {
                            data.vote_average = omdbData.imdbRating;
                        }
                    } catch(e) { if (window.EB) window.EB.capture(e, 'refreshItemData'); 
                        console.log('Hybrid rating update failed.');
                    }
                }
            }

            // 🔧 Fix (Falsy-Zero Guard): نمره‌ی صفرِ واقعی (مثلاً عنوانی که هنوز رأیی
            // نگرفته) نباید به‌خاطر رفتار falsy بودن 0 در جاوااسکریپت، با || نادیده گرفته
            // شده و به نمره‌ی قدیمی برگردد.
            updates.imdbRating = (data.vote_average !== undefined && data.vote_average !== null && data.vote_average !== '')
                ? data.vote_average
                : item.imdbRating;
            updates.runtime = data.runtime || (data.episode_run_time ? data.episode_run_time[0] : 0) || item.runtime;
            
            updates.posterUrl = data.poster_path ? `https://image.tmdb.org/t/p/w780${data.poster_path}` : item.posterUrl;

            // 🟢 رفع باگ دکتر آرشیو: ذخیره شناسه IMDb و لینک آن از دیتای TMDB
            if (data.external_ids && data.external_ids.imdb_id) {
                updates.imdbID = data.external_ids.imdb_id;
                updates.imdbLink = `https://www.imdb.com/title/${data.external_ids.imdb_id}/`;
            }
            // 🔧 Fix v1.9.6 + Rule #13: انتقال امن شناسه‌ی موقت به فیلد دائمی از طریق updates
            if (refreshTmdbId && !item.tmdbId) {
                updates.tmdbId = refreshTmdbId;
            }
            
            if (data.number_of_seasons) updates.apiTotalSeasons = parseInt(data.number_of_seasons) || 0; // 🔧 v4.16.5 (باگ ۵): تعداد کل فصل‌ها هم مثل _applyTmdbDetails
            if (data.number_of_episodes) updates.totalEpisodes = parseInt(data.number_of_episodes) || 0;

            if (data.credits && data.credits.crew) {
                const dir = data.credits.crew.find(c => c.job === 'Director');
                if(dir) updates.director = dir.name;
            }
            if (data.credits && data.credits.cast) {
                 updates.actors = data.credits.cast.slice(0, 10).map(c => c.name).join(', ');
            }
            
            let countryRaw = '';
            if (data.production_countries && data.production_countries.length > 0) countryRaw = data.production_countries.map(c => c.name).join(', ');
            else if (data.origin_country && data.origin_country.length > 0) countryRaw = data.origin_country.join(', ');
            if (countryRaw) updates.country = normalizeCountries(countryRaw);

        } else {
            // منطق OMDb
            // 🔧 v4.16.5 (باگ ۵): عنوان باید encode شود و سال هم فرستاده شود؛ خطای HTTP هم بررسی شود
            let queryPart = item.imdbID ? `i=${item.imdbID}` : `t=${encodeURIComponent(item.title)}`;
            if (!item.imdbID && item.year) queryPart += `&y=${encodeURIComponent(item.year)}`;
            const response = await fetch(`https://www.omdbapi.com/?${queryPart}&apikey=${appSettings.apiKey}`);
            if (!response.ok) throw new Error(`OMDb failed: HTTP ${response.status}`);
            const data = await response.json();

            if (data.Response === "True") {
                // 🔧 Fix (N/A Overwrite Guard): امتیاز فقط وقتی جایگزین می‌شود که OMDb مقدار
                // معتبر (غیر "N/A") برگردانده باشد؛ در غیر این صورت امتیاز معتبر قبلی حفظ می‌شود.
                if (data.imdbRating && data.imdbRating !== 'N/A') {
                    updates.imdbRating = data.imdbRating;
                }
                // 🔧 v4.16.5 (باگ ۵): runtime/director/actors هم نباید با N/A/نامعتبر مقدار درست قبلی را پاک کنند
                if (data.Runtime && data.Runtime !== 'N/A') {
                    const rt = parseInt(data.Runtime);
                    if (!isNaN(rt)) updates.runtime = rt;
                }
                if (data.Director && data.Director !== 'N/A') updates.director = data.Director;
                if (data.Actors && data.Actors !== 'N/A') updates.actors = data.Actors;
                
                if(data.Poster && data.Poster !== 'N/A') {
                    updates.posterUrl = data.Poster.replace(/_S[XY]\d+.*\./, '.');
                }

                if(data.imdbID) updates.imdbID = data.imdbID;
                if(data.Country) updates.country = normalizeCountries(data.Country);
            } else {
                throw new Error(data.Error);
            }
        }
        // ── اعمال روی کپی؛ RAM فقط بعد از موفقیت ذخیره در Dexie عوض می‌شود ──
        const updated = _cloneMediaRecord(item);
        Object.assign(updated, updates);
        updated.lastUpdated = new Date().toISOString();
        const saved = await saveData(updated, true);
        if (!saved) {
            await logUpdate(item.id, item.title, item.type, 'manual', 'failed', ['ذخیره در دیتابیس ناموفق']);
            return false;
        }
        showToast('اطلاعات با موفقیت بروزرسانی شد', { type: 'success' }); 
        await logUpdate(updated.id, updated.title, updated.type, 'manual', 'success', ['بروزرسانی دستی کامل']);
        return true;

        } catch (error) {
            if (window.EB) window.EB.capture(error, `refreshItemData:${item?.id ?? id}`);
            await logUpdate(id, item?.title || 'نامشخص', item?.type || 'unknown', 'manual', 'failed', []);
            showToast('خطا در بروزرسانی: ' + error.message, { type: 'error' });
            return false;
        } finally {
            // 🔧 توجه: از این پس نیازی به پاکسازی item._refreshTmdbId نیست، چون این مقدار
            // دیگر هرگز مستقیماً روی item نوشته نمی‌شود (به متغیر محلی refreshTmdbId
            // تبدیل شد — نگاه کنید به Fix مربوط به مانیفیست اصل #۱۳ در بالا).
            closeOverlay('loadingOverlay'); // 🔧 v4.18.0: از موتور overlay (قبلاً style.display مستقیم)
        }
};

// ===== 12. مودال تصویر و کلید Escape (Image modal & Escape) =====
window.openImageModal = (url, title) => {
  const cleanUrl = sanitizeUrl(url);
  if (!cleanUrl) return;

  const modalImg = document.getElementById('fullImage');
  const captionText = document.getElementById('fullImageCaption');

  openOverlay('imageModal');
  modalImg.src = cleanUrl;
  captionText.textContent = title ? String(title) : '';
};

window.closeImageModal = () => {
    closeOverlay('imageModal');
};

document.addEventListener('keydown', function(event) {
    if (window.WatchArchiveSingleTab && !window.WatchArchiveSingleTab.isActive()) return;
    if (event.key === "Escape" && !event.defaultPrevented) {
        closeTopOverlay();
    }
});

// ===== 13. جستجو، فیلترها و خروجی CSV (Search, filters & CSV) =====
function generateLinkedNames(str) {
    if (!str || str === 'N/A') return str;
    return str.split(',').map(name => {
        const cleanName = name.trim();
        return `<span class="person-link" data-action="filter-person" data-value="${escapeHtml(cleanName)}">${escapeHtml(cleanName)}</span>`;
    }).join('، ');
}

window.filterByPerson = (name, event) => {
    if(event) event.stopPropagation();
    
    const input = document.getElementById('masterSearchInput');
    input.value = name;
    
    const clearBtn = document.getElementById('clearSearchBtn');
    if(clearBtn) clearBtn.style.display = 'block';
    
    document.querySelector('.tab-button[data-tab="watched"]').click();
    
    showToast(`نمایش آثار: ${name}`);
    window.scrollToTop();
};

// افزودن پارامتر forceShow
window.performQuickCheck = (query, forceShow = false) => {
    const resultBox = document.getElementById('quickSearchResults');
    if (!query || query.length < 2) {
        resultBox.style.display = 'none';
        return;
    }

    // 🔧 v4.4.2: قبلاً .filter ساده بود (بند ۹۰ منشور) — امتحان محسن با «IT» نشون داد که
    // بین صدها بازیگر/کارگردان که این حروف رو دارن، خودِ فیلمی که عنوانش دقیقاً همینه گم می‌شه.
    const matches = filterAndRankBySearch(mediaLibrary.filter(m => !m.isTrashed), query);

    if (matches.length === 0) {
        if (forceShow) {
            resultBox.innerHTML = emptyStateHtml('search', 'موردی یافت نشد.', '', { small: true });
            resultBox.style.display = 'block';
        } else {
            resultBox.style.display = 'none';
        }
    } else {
        // 🆕 v4.4.2: چون حالا مرتب‌شده‌ست، نگه‌داشتن فقط ۱۲ تای اول کافیه — بهترین‌ها همینا هستن
        resultBox.innerHTML = matches.slice(0, 12).map(m => {
            const statusText = m.status === 'watched' ? 'دیده‌اید' : 'در لیست تماشا';
            
            // === اصلاح باگ نمایش عکس در جستجو ===
            let imgTag = '';
            if(m.posterUrl && m.posterUrl !== 'N/A') {
                const localPath = escapeHtml(_localPosterPath(m));
                // 🔧 Fix v1.9.3: sanitizeUrl + escapeHtml روی data-remote (مانیفیست اصل ۶ و ۵ امنیتی)
                const safeRemoteQR = (m.posterUrl && m.posterUrl !== 'N/A') ? escapeHtml(sanitizeUrl(m.posterUrl)) : '';
                imgTag = `<img src="${localPath}" ${safeRemoteQR ? `data-remote="${safeRemoteQR}"` : ''}
                               class="qr-poster" 
                               onerror="if(this.getAttribute('data-remote')) { this.src=this.getAttribute('data-remote'); this.removeAttribute('data-remote'); } else { this.src='data/posters/Without-Poster.jpg'; this.onerror=null; }">`;
            } else {
                imgTag = `<div class="qr-poster qr-poster--empty"></div>`;
            }

            return `
                <div class="quick-result-item" data-action="preview-item" data-id="${escapeHtml(String(m.id))}">
                    ${imgTag}
                    <div class="qr-info">
                        <h4>${escapeHtml(m.title)} <span class="qr-year">(${escapeHtml(String(m.year))})</span></h4>
                        <div class="qr-status ${m.status === 'watched' ? 'qr-status--watched' : 'qr-status--wl'}">
                            <i class="fas ${m.status === 'watched' ? 'fa-check-circle' : 'fa-clock'}"></i> ${statusText} 
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        resultBox.style.display = 'block';
    }
    
};

window.filterByGenreClick = (engGenre, event) => {
    if(event) event.stopPropagation();
    currentGenreFilter = engGenre;
    syncFilterUI();

    // 🔧 v4.4.0: قبلاً همیشه به‌زور می‌پرید تب دیده‌شده‌ها — یعنی کلیک روی تگ ژانرِ
    // یک آیتمِ فهرست‌تماشا هم شما رو از اونجا می‌برد بیرون. دیده‌شده‌ها و فهرست‌تماشا
    // هر دو currentGenreFilter رو می‌فهمن (مانیفیست اصل ۲۷)، پس همونجا می‌مونیم.
    // کالکشن‌ها/بازیگران فیلتر ژانر مخصوص به خودشون رو ندارن، برای همینه که فقط
    // برای اون‌ها همچنان می‌پریم دیده‌شده‌ها — که حداقل یه نتیجه‌ی قابل‌پیش‌بینی نشون بده.
    const activeTab = document.querySelector('.tab-button.active')?.getAttribute('data-tab');
    if (activeTab === 'watched' || activeTab === 'watchlist') {
        refreshCurrentTab();
    } else {
        document.querySelector('.tab-button[data-tab="watched"]').click();
    }

    const persianName = genreMap[engGenre] || engGenre;
    showToast(`فیلتر شد بر اساس ژانر: ${persianName}`);
    window.scrollToTop();
};

window.exportCSV = async () => {
    const allData = Array.isArray(mediaLibrary) ? mediaLibrary.filter(m => !m.isTrashed) : [];

    let csvContent = "data:text/csv;charset=utf-8,\uFEFF";
    csvContent += "Title,Year,Type,Status,My Rating,IMDb Rating,Genres,Date Added\n";

    allData.forEach(item => {
        const title = (item.title || '').replace(/"/g, '""');
        const genres = Array.isArray(item.genres) ? item.genres.join(' - ') : '';

        const row = [
            `"${title}"`,
            item.year || '',
            item.type === 'movie' ? 'فیلم' : 'سریال',
            item.status === 'watched' ? 'دیده شده' : 'لیست تماشا',
            item.myRating ?? '',
            item.imdbRating ?? '',
            `"${String(genres).replace(/"/g, '""')}"`,
            item.dateAdded ? fmtDate(item.dateAdded) : ''
        ].join(",");

        csvContent += row + "\n";
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `MyArchive_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
};

// ===== 14. فصل‌های جدید و تب‌های لیست تماشا (New seasons & watchlist tabs) =====
function checkAndRenderNewSeasons() {
    const container = document.getElementById('newSeasonAlertContainer');
    const list = document.getElementById('newSeasonList');
    
    const candidates = mediaLibrary.filter(item => {
        if (item.isTrashed || item.type !== 'series' || item.status !== 'watched' || item.ignoreUpdates) return false;
        let mySeason = 1;
        if (item.watchedTo) {
            const match = String(item.watchedTo).match(/\d+/);
            if (match) mySeason = parseInt(match[0]);
        }
        return item.apiTotalSeasons > mySeason;
    });

    if (candidates.length === 0) {
        container.style.display = 'none';
        return;
    }

    list.innerHTML = '';
    candidates.forEach(item => {
        let mySeason = 1;
        if (item.watchedTo) {
            const match = String(item.watchedTo).match(/\d+/);
            if (match) mySeason = parseInt(match[0]);
        }

        // === 🔴 شروع تغییرات آفلاین رادار 🔴 ===
        let posterElement = '';
        if (item.posterUrl && item.posterUrl !== 'N/A') {
            // 🔧 Fix#9: escape صحیح URL — از sanitizeUrl+escapeHtml استفاده می‌شود
            // قبلاً فقط single-quote جایگزین می‌شد؛ double-quote و سایر کاراکترها می‌توانستند HTML را خراب کنند.
            // 🔧 Fix#6: data-remote هم با بررسی N/A ایمن‌سازی شد
            const safeRemoteUrl = sanitizeUrl(item.posterUrl);
            const safeUrlForAttr = escapeHtml(safeRemoteUrl);
            
            // ساخت آدرس لوکال
            const localPath = escapeHtml(_localPosterPath(item));

            posterElement = `<img src="${localPath}" 
                                  data-remote="${safeUrlForAttr}"
                                  class="ns-poster-img" 
                                  data-action="view-image" 
                                  data-url="${safeUrlForAttr}" 
                                  data-title="${escapeHtml(item.title)}" 
                                  onerror="if(this.getAttribute('data-remote')) { this.src=this.getAttribute('data-remote'); this.removeAttribute('data-remote'); } else { this.src='data/posters/Without-Poster.jpg'; this.onerror=null; }">`;
        } else {
            posterElement = `<div class="ns-poster-img ns-poster-img--empty"><i class="fas fa-tv"></i></div>`;
        }
        // === 🔴 پایان تغییرات 🔴 ===

        // 🔧 Fix#5b: بررسی سخت‌گیرانه امتیاز در کارت رادار (مانیفیست اصل ۳)
        const myRatingHtml = (item.myRating !== null && item.myRating !== undefined && item.myRating !== '') ? 
            `<div class="ns-my-rating" title="امتیاز شما"><i class="fas fa-star"></i> ${escapeHtml(String(item.myRating))}</div>` : '';

        const noteHtml = item.notes ? `
            <div class="ns-note-wrapper">
                <i class="fas fa-comment-dots ns-note-icon"></i>
                <div class="ns-tooltip">
                    <div class="ns-tip-head">نظر شما:</div>
                    ${escapeHtml(item.notes)}
                </div>
            </div>` : '';

        const episodesLink = item.imdbID ? `https://www.imdb.com/title/${encodeURIComponent(String(item.imdbID))}/episodes` : '#';

        const div = document.createElement('div');
        div.className = 'new-season-card';
        div.id = `radar-card-${item.id}`;
        const safeSeasonTotal = escapeHtml(String(item.apiTotalSeasons));
        const safeRadarId = escapeHtml(String(item.id));
        div.innerHTML = `
            ${posterElement}
            <div class="ns-content">
                <div class="ns-title" title="${escapeHtml(item.title)}">
                    ${escapeHtml(item.title)}
                    <a href="${escapeHtml(episodesLink)}" target="_blank" rel="noopener" class="ns-link" title="لیست اپیزودها"><i class="fas fa-external-link-alt"></i></a>
                </div>
                <div class="ns-meta-row">
                    ${myRatingHtml}
                    ${noteHtml}
                </div>
                <div class="ns-badge-container">
                    <span>فصل ${mySeason}</span>
                    <i class="fas fa-arrow-left ns-arrow"></i>
                    <span class="highlight-season">فصل ${safeSeasonTotal}</span>
                </div>
                <div class="ns-actions">
                    <button type="button" class="ui-btn ui-btn--danger ui-btn--sm ns-main" data-action="season-continue" data-id="${safeRadarId}">
                        <i class="fas fa-play"></i> ادامه تماشا
                    </button>
                    <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm ns-ignore" data-action="season-ignore" data-id="${safeRadarId}" title="نادیده گرفتن" aria-label="نادیده گرفتن">
                        <i class="fas fa-times"></i>
                    </button>
                </div>
            </div>
        `;
        list.appendChild(div);
    });

    // 🔧 Fix#15: جایگزینی onwheel property با addEventListener (مانیفیست اصل ۱۸)
    // از dataset برای جلوگیری از تجمع listener استفاده می‌شود
    if (!list.dataset.wheelBound) {
        list.addEventListener('wheel', (evt) => {
            evt.preventDefault();
            list.scrollLeft += evt.deltaY;
        }, { passive: false });
        list.dataset.wheelBound = 'true';
    }

    container.style.display = 'block';
}

window.moveToWatchlistForNewSeason = async (id, btnElement) => {
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return false;

    const updated = _cloneMediaRecord(item);
    updated.status = 'watchlist';
    updated.ignoreUpdates = false;
    updated.isNewSeasonQueue = true;

    const saved = await saveData(updated, true, true);
    if (!saved) return false;

    showToast(`"${updated.title}" به صف ادامه سریال‌ها اضافه شد`);
    refreshCurrentTab();
    return true;
};

window.ignoreSeriesUpdate = async (id, btnElement) => {
    const isConfirmed = await showCustomConfirm('آیا مطمئن هستید که دیگر نمی‌خواهید برای این سریال هشدار فصل جدید دریافت کنید؟', 'نادیده گرفتن سریال');
    if (!isConfirmed) return false;

    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return false;

    const updated = _cloneMediaRecord(item);
    updated.ignoreUpdates = true;
    const saved = await saveData(updated, true, true);
    if (!saved) return false;

    refreshCurrentTab();
    return true;
};

window.switchWatchlistTab = (tabName, btn) => {
    document.querySelectorAll('.inner-tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    const nsList = document.getElementById('newSeasonQueueList');
    const regList = document.getElementById('unwatchedList');
    if (tabName === 'newSeasons') {
        nsList.style.display = 'block';
        regList.style.display = 'none';
    } else {
        nsList.style.display = 'none';
        regList.style.display = 'block';
    }
};

// ===== 15. پاک‌سازی فیلترها، انتخاب گروهی و رندوم (Reset filters, bulk & random) =====
// 🆕 v4.6.1: بدنه‌ی پاک‌سازیِ فیلترها (بدون رندر/toast) — هم clearAllFilters هم statsDrillDown ازش استفاده می‌کنن
function _resetAllFilterState() {
    currentGenreFilter = '';
    currentYearFilter = ''; // 🆕 v4.6.1
    uiRatingFilter = 'all'; 
    currentCountryFilter = ''; // 🆕 v4.4.0
    watchlistTypeFilter = 'all'; // 🆕 v4.4.1: قبلاً این‌جا ریست نمی‌شد
    
    // 🆕 v4.4.1: پیل‌های «همه/فقط فیلم/فقط سریال» رو هم به حالت «همه» برمی‌گردونیم
    const typePills = document.querySelectorAll('.watchlist-type-filter .filter-pill');
    typePills.forEach((b, i) => b.classList.toggle('active', i === 0));
    
    // ریست کردن فیلترهای تب بازیگران (فقط فیلتر نام)
    actorNameFilter = '';
    
    const actorInput = document.getElementById('actorFilterInput');
    if (actorInput) actorInput.value = '';
    // --- پایان اصلاح ---
    
    // 🆕 v4.4.2: فیلتر نام لیست‌ها در سایدبار کالکشن‌ها هم — همون الگوی actorNameFilter بالا
    collectionsNavFilter = '';
    const colNavInput = document.getElementById('collectionsNavFilterInput');
    if (colNavInput) colNavInput.value = '';
    
    const searchInput = document.getElementById('masterSearchInput');
    if(searchInput) searchInput.value = '';
    
    const clearBtn = document.getElementById('clearSearchBtn');
    if(clearBtn) clearBtn.style.display = 'none';
    
    // پاک کردن کامل منوی نتایج جستجو
    const dropdown = document.getElementById('quickSearchResults');
    if(dropdown) { dropdown.style.display = 'none'; dropdown.innerHTML = ''; }
    
    // 🔧 v4.4.0: به‌جای ریست دستیِ هر select، از همون helper مشترک استفاده می‌کنیم —
    // خودش هر دو نسخه‌ی (دیده‌شده‌ها/فهرست‌تماشا) هر دراپ‌داون رو ریست می‌کنه.
    syncFilterUI();
    
}

window.clearAllFilters = () => {
    _resetAllFilterState();
    refreshCurrentTab();
    // 🔧 Fix#19: حذف فراخوانی اضافی renderActorsTab — مانیفیست اصل ۲۷ (Cross-Tab Filter Desync)
    // refreshCurrentTab() بالا اگر تب فعال actors باشد، خودش renderActorsTab() را صدا می‌زند.
    // فراخوانی مستقیم اینجا باعث می‌شد تب غیرفعال actors هم رندر شود (رندر اضافی).
    
    showToast('همه فیلترها حذف شدند');
};

window.toggleBulkMode = () => {
    isBulkMode = !isBulkMode;
    selectedItems.clear();
    const fab = document.querySelector('.fab-bulk');
    if(fab) fab.classList.toggle('active-mode', isBulkMode);
    updateBulkUI();
    refreshCurrentTab();
};

window.handleBulkSelect = (id, checkbox) => {
    if (checkbox.checked) selectedItems.add(id);
    else selectedItems.delete(id);
    updateBulkUI();
};

function updateBulkUI() {
    const bar = document.getElementById('bulkActionBar');
    const countSpan = document.getElementById('selectedCount');
    countSpan.textContent = selectedItems.size;
    
    if (isBulkMode) bar.classList.add('active');
    else bar.classList.remove('active');
}

window.bulkDelete = async () => {
    if (selectedItems.size === 0) return false;
    const isConfirmed = await showCustomConfirm(`آیا مطمئنید که می‌خواهید ${selectedItems.size} آیتم انتخاب شده را حذف کنید؟`, 'حذف گروهی');
    if (!isConfirmed) return false;

    const now = Date.now();
    const updatedMedia = [];
    selectedItems.forEach(id => {
        const item = mediaLibrary.find(i => i.id === id);
        if (!item) return;
        const copy = _cloneMediaRecord(item);
        copy.isTrashed = true;
        copy.deletedAt = now;
        updatedMedia.push(copy);
    });
    if (updatedMedia.length === 0) return false;

    try {
        await db.media.bulkPut(updatedMedia);
    } catch (e) {
        _reportWriteFailure(e, 'bulkDelete', 'خطا در حذف گروهی.\nهیچ موردی تغییر نکرد.');
        return false;
    }
    updatedMedia.forEach(_replaceMediaInRam);
    toggleBulkMode();
    refreshCurrentTab();
    showToast('آیتم‌های انتخاب شده به سطل آشغال منتقل شدند.', { type: 'info' });
    return true;
};

window.bulkAddToCollection = async () => {
    if (selectedItems.size === 0) return false;
    const collections = Array.isArray(collectionsLibrary) ? collectionsLibrary : [];
    if (collections.length === 0) {
        await showCustomAlert('هیچ لیستی وجود ندارد. ابتدا در تب "کالکشن‌ها" یک لیست بسازید.', 'لیستی یافت نشد');
        return false;
    }

    let msg = "شماره لیست مورد نظر را وارد کنید:\n";
    collections.forEach((col, index) => {
        msg += `${index + 1}. ${col.name}\n`;
    });

    const choice = await showCustomPrompt(msg, 'افزودن گروهی به لیست');
    if (choice === null) return false;

    const selectedIndex = parseInt(choice) - 1;

    if (!isNaN(selectedIndex) && collections[selectedIndex]) {
        const targetColId = collections[selectedIndex].id;
        const updatedMedia = [];
        selectedItems.forEach(id => {
            const item = mediaLibrary.find(i => i.id === id);
            if (!item) return;
            const copy = _cloneMediaRecord(item);
            if (!copy.collectionIds.includes(targetColId)) {
                copy.collectionIds.push(targetColId);
                updatedMedia.push(copy);
            }
        });

        if (updatedMedia.length) {
            try {
                await db.media.bulkPut(updatedMedia);
            } catch (e) {
                _reportWriteFailure(e, 'bulkAddToCollection', 'خطا در افزودن گروهی به لیست.\nهیچ موردی تغییر نکرد.');
                return false;
            }
            updatedMedia.forEach(_replaceMediaInRam);
        }

        showToast(`${updatedMedia.length} آیتم به لیست "${collections[selectedIndex].name}" اضافه شد.`, { type: 'success' });
        toggleBulkMode();
        loadCollectionsList();
        refreshCurrentTab();
        return true;
    } else {
        await showCustomAlert('شماره وارد شده نامعتبر بود.', 'خطا در انتخاب');
        return false;
    }
};

window.openRandomPicker = () => {
    openOverlay('randomModal');
    pickRandomMovie();
};
window.closeRandomModal = () => closeOverlay('randomModal');

window.pickRandomMovie = () => {
    const content = document.getElementById('randomResultContent');
    content.innerHTML = '<i class="fas fa-spinner fa-spin fa-3x" style="color:var(--primary);"></i>';
    
    setTimeout(() => {
        let pool = mediaLibrary.filter(m => m.status === 'watchlist' && !m.isTrashed);
        if (pool.length === 0) pool = mediaLibrary.filter(m => !m.isTrashed); 
        
        if (pool.length === 0) {
            content.innerHTML = 'آرشیوتان خالی است!';
            return;
        }

        const randomItem = pool[Math.floor(Math.random() * pool.length)];

        // 🔧 v4.6.0: کارت کاملِ پیشنهاد — پوستر قابل‌کلیک (بزرگ‌نمایی)، چیپ‌های نوع/سال/مدت/امتیاز،
        // ژانرها، کارگردان/بازیگران/کشور، یادداشت، و دکمه‌ی «جزئیات کامل». مقدار 0 معتبر است (بند ۲.۲ مانیفست).
        const val = (v) => (v === undefined || v === null || v === 'N/A' || String(v).trim() === '') ? '' : String(v);
        let poster = '<div class="rp-poster rp-poster-empty"><i class="fas fa-film"></i></div>';
        if (val(randomItem.posterUrl)) {
            const localPath = escapeHtml(_localPosterPath(randomItem));
            // sanitizeUrl + escapeHtml روی data-remote (مانیفیست اصل ۶ و ۵ امنیتی)
            const safeRemoteRand = escapeHtml(sanitizeUrl(randomItem.posterUrl));
            poster = `<button type="button" class="rp-poster-btn" id="rpZoomBtn" title="نمایش بزرگ‌تر پوستر">
                <img src="${localPath}" ${safeRemoteRand ? `data-remote="${safeRemoteRand}"` : ''} class="rp-poster" alt=""
                     onerror="if(this.getAttribute('data-remote')) { this.src=this.getAttribute('data-remote'); this.removeAttribute('data-remote'); } else { this.src='data/posters/Without-Poster.jpg'; this.onerror=null; }">
                <span class="rp-zoom-hint"><i class="fas fa-search-plus"></i></span>
            </button>`;
        }

        const chips = [`<span class="rp-chip rp-chip-type">${randomItem.type === 'series' ? 'سریال' : 'فیلم'}</span>`];
        if (val(randomItem.year)) chips.push(`<span class="rp-chip">${escapeHtml(val(randomItem.year))}</span>`);
        if (val(randomItem.runtime)) chips.push(`<span class="rp-chip"><i class="far fa-clock"></i> ${escapeHtml(val(randomItem.runtime))}</span>`);
        if (val(randomItem.imdbRating)) chips.push(`<span class="rp-chip rp-chip-imdb"><i class="fas fa-star"></i> ${escapeHtml(val(randomItem.imdbRating))}</span>`);
        if (val(randomItem.myRating)) chips.push(`<span class="rp-chip rp-chip-mine"><i class="fas fa-heart"></i> ${escapeHtml(val(randomItem.myRating))}</span>`);

        const genres = (randomItem.genres || []).filter(Boolean).map(g => `<span class="rp-genre">${escapeHtml(g)}</span>`).join('');
        const facts = [['کارگردان', randomItem.director], ['بازیگران', randomItem.actors], ['کشور', randomItem.country]]
            .filter(([, v]) => val(v))
            .map(([k, v]) => `<div class="rp-fact"><dt>${k}</dt><dd>${escapeHtml(val(v))}</dd></div>`).join('');

        content.innerHTML = `<div class="rp-card">
            <div class="rp-poster-col">${poster}</div>
            <div class="rp-info">
                <h4 class="rp-name" dir="auto">${escapeHtml(randomItem.title)}</h4>
                <div class="rp-chips">${chips.join('')}</div>
                ${genres ? `<div class="rp-genres">${genres}</div>` : ''}
                ${facts ? `<dl class="rp-facts">${facts}</dl>` : ''}
                ${val(randomItem.notes) ? `<p class="rp-note">${escapeHtml(val(randomItem.notes))}</p>` : ''}
                <button type="button" class="ui-btn ui-btn--ghost ui-btn--sm rp-details-btn" id="rpDetailsBtn"><i class="fas fa-info-circle"></i> جزئیات کامل</button>
            </div>
        </div>`;

        const zoomBtn = document.getElementById('rpZoomBtn');
        if (zoomBtn) zoomBtn.addEventListener('click', () => {
            const img = zoomBtn.querySelector('img');
            window.openImageModal(img.currentSrc || img.src, randomItem.title);
        });
        const detailsBtn = document.getElementById('rpDetailsBtn');
        if (detailsBtn) detailsBtn.addEventListener('click', () => { closeRandomModal(); window.openItemPreview(randomItem.id); });
    }, 600); 
};

// ===== 16. دکتر دیتابیس و شفای خاموش (Database Doctor) =====
// === ارتقای دکتر دیتابیس جامع و شفای خاموش (Database Doctor) ===
async function runSilentHealer() {
    const fixedItems = [];
    
    // استخراج لیست IDهای معتبر کالکشن‌ها برای پیدا کردن تگ‌های یتیم
    const validCollectionIds = (typeof collectionsLibrary !== 'undefined' ? collectionsLibrary : []).map(c => c.id);

    mediaLibrary.forEach(original => {
        const item = _cloneMediaRecord(original);
        let changed = false;

        // 1. اصلاح سال و زمان (جلوگیری از فاجعه ذخیره NaN در دیتابیس)
        if (typeof item.year === 'string' || isNaN(item.year)) {
            item.year = parseInt(item.year) || 0;
            changed = true;
        }
        if (typeof item.runtime === 'string' || isNaN(item.runtime)) {
            item.runtime = parseInt(item.runtime) || 0;
            changed = true;
        }

        // 2. اصلاح امتیازات غیرمنطقی
        if (typeof item.myRating === 'string' && item.myRating !== '') {
            let parsed = parseFloat(item.myRating);
            if (isNaN(parsed) || parsed < 0 || parsed > 10) parsed = null;
            item.myRating = parsed;
            changed = true;
        } else if (item.myRating !== null && (isNaN(item.myRating) || item.myRating < 0 || item.myRating > 10)) {
            item.myRating = null;
            changed = true;
        }

        // 3. پاکسازی آرایه ژانرهای کثیف
        if (!Array.isArray(item.genres)) {
            item.genres = [];
            changed = true;
        } else {
            const cleanGenres = item.genres.filter(g => g && typeof g === 'string' && g.trim() !== '');
            if (cleanGenres.length !== item.genres.length) {
                item.genres = cleanGenres;
                changed = true;
            }
        }

        // 4. جراحی اصلی: حذف تگ‌های یتیم کالکشن‌ها
        if (Array.isArray(item.collectionIds)) {
            const validTags = item.collectionIds.filter(id => validCollectionIds.includes(id));
            if (validTags.length !== item.collectionIds.length) {
                item.collectionIds = validTags;
                changed = true;
            }
        } else {
            item.collectionIds = [];
            changed = true;
        }

        // 5. اصلاح مقادیر سریال‌ها
        if (item.type === 'series') {
            // 🔧 Fix: جلوگیری از تخریب داده‌ها (Data Loss). 
            // تبدیل امن رشته‌های عددی (مثل "8" دریافتی از OMDb) به عدد به جای صفر کردن بی‌مورد آن‌ها.
            const parsedSeasons = parseInt(item.apiTotalSeasons);
            if (isNaN(parsedSeasons)) { 
                item.apiTotalSeasons = 0; 
                changed = true; 
            } else if (item.apiTotalSeasons !== parsedSeasons) { 
                item.apiTotalSeasons = parsedSeasons; 
                changed = true; 
            }

            const parsedEpisodes = parseInt(item.totalEpisodes);
            if (isNaN(parsedEpisodes)) { 
                item.totalEpisodes = 0; 
                changed = true; 
            } else if (item.totalEpisodes !== parsedEpisodes) { 
                item.totalEpisodes = parsedEpisodes; 
                changed = true; 
            }
        }

        if (changed) fixedItems.push(item);
    });

    if (fixedItems.length > 0) {
        try {
            await db.media.bulkPut(fixedItems);
        } catch (e) {
            _reportWriteFailure(e, 'runSilentHealer', 'خطا در پاک‌سازی خودکار داده‌های ناسازگار.');
            return false;
        }
        // همگام سازی فقط بعد از موفقیت DB
        fixedItems.forEach(_replaceMediaInRam);
        console.log(`Database Doctor: Fixed ${fixedItems.length} corrupted items.`);
        showToast(`دکتر آرشیو: ${fixedItems.length} داده کثیف و تگ یتیم در پس‌زمینه پاکسازی شد.`, { type: 'success' });
        return true; // 🔧 Fix#13: مانیفیست Regression#7 — UI فقط روی true واکنش نشان دهد
    }
    return false; // 🔧 Fix#13: بازگشت false وقتی هیچ تغییری نبوده
}

window.runDrArchive = async () => {
    const container = document.getElementById('drArchiveResults');
    container.innerHTML = '<i class="fas fa-spinner fa-spin"></i> در حال اسکن کلینیکی...';
    container.style.display = 'block';
    
    const issues = [];
    const seenMap = new Map();
    
    const healthyLibrary = mediaLibrary.filter(item => !item.isTrashed);

    healthyLibrary.forEach(item => {
        // چک کردن متادیتا
        if (!item.posterUrl || item.posterUrl === 'N/A') {
            issues.push({ id: item.id, title: item.title, type: 'no_poster', msg: 'فاقد پوستر', action: 'refresh' });
        }
        if (!item.imdbID) {
            issues.push({ id: item.id, title: item.title, type: 'no_id', msg: 'فاقد شناسه IMDb', action: 'refresh' });
        }
        if (item.type === 'movie' && (!item.director || item.director === 'N/A')) {
             issues.push({ id: item.id, title: item.title, type: 'incomplete', msg: 'اطلاعات ناقص (کارگردان)', action: 'refresh' });
        }
        else if (item.type === 'series' && (!item.year || item.year === 0)) {
             issues.push({ id: item.id, title: item.title, type: 'incomplete', msg: 'اطلاعات ناقص (سال)', action: 'refresh' });
        }
        
        // چک کردن تکراری‌ها
        const key = `${normalizeString(item.title)}|${item.year}`;
        if (seenMap.has(key)) {
             issues.push({ id: item.id, title: item.title, type: 'duplicate', msg: 'آیتم تکراری (Duplicate)', action: 'delete' });
        } else {
             seenMap.set(key, true);
        }
    });

    if (issues.length === 0) {
        container.innerHTML = emptyStateHtml('check-circle', 'تبریک! دیتابیس شما کاملاً سالم و یکپارچه است.', '', { ok: true, small: true });
    } else {
        container.innerHTML = '';
        issues.slice(0, 50).forEach(issue => {
            const div = document.createElement('div');
            div.className = 'health-issue-item';
            
            // تخصیص دکمه درست بر اساس نوع مشکل
            const safeIssueId = escapeHtml(String(issue.id));
            const btnHtml = issue.action === 'refresh' 
                ? `<button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" data-action="fix-health-issue" data-id="${safeIssueId}"><i class="fas fa-sync"></i> دریافت مجدد</button>`
                : `<button type="button" class="ui-btn ui-btn--danger-outline ui-btn--sm" data-action="delete" data-id="${safeIssueId}"><i class="fas fa-trash"></i> حذف تکراری</button>`;

            div.innerHTML = `
                <span class="health-issue-text">${escapeHtml(issue.title)} <span class="issue-tag">${issue.msg}</span></span>
                ${btnHtml}
            `;
            container.appendChild(div);
        });
        if(issues.length > 50) container.insertAdjacentHTML('beforeend', `<div class="health-more">... و ${issues.length - 50} مورد دیگر</div>`);
    }
};

window.fixHealthIssue = async (id, btnElement) => {
    const originalText = btnElement.innerHTML;
    btnElement.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
    btnElement.disabled = true;

    // تابع رفرش فراخوانی می‌شود
    const success = await refreshItemData(id);

    if (success) {
        const row = btnElement.closest('.health-issue-item');
        if (row) {
            row.style.transition = 'all 0.5s';
            row.style.opacity = '0';
            row.style.transform = 'translateX(20px)';
            setTimeout(() => row.remove(), 500);
        }
    } else {
        btnElement.innerHTML = originalText;
        btnElement.disabled = false;
    }
};


// ===== 17. فیلتر کشور و امتیاز، پرش از آمار (Country/rating & drill-down) =====
// 🗑️ v4.3.1: window.jumpToItem (که اینجا بود) در ممیزی کد مرده حذف شد — از v4.2.0
// (بند ۴۱ منشور) هیچ نقطه‌ای در کل کدبیس دیگه صداش نمی‌زد؛ هر ۴ نقطه‌ی قدیمیِ
// «جامپ» در v4.0.0 به openItemPreview تغییر کردن (بند ۳۹)، و previewGoToFullList
// (تنها فراخوانی‌کننده‌ی باقی‌مونده) در v4.1.0/v4.2.0 برای هر دو وضعیت watched/watchlist
// به رندر مستقیم بدون-windowing منتقل شد. تابع کامل (~۱۱۰ خط، شامل کمکی‌های محلی
// highlightCard/__reobserveAllBatches) بدون تغییر رفتاری حذف شد. جزئیات در منشور بند ۸۵.

// 🔧 v4.4.0: قبلاً متن country:X رو توی نوار جستجوی مشترک می‌نوشت و به‌زور tabBtn-watched
// رو کلیک می‌کرد — یعنی نه روی فهرست‌تماشا کار می‌کرد نه با تایپِ هم‌زمان اسم فیلم جمع می‌شد
// (چون هر دو از یه نوار متن استفاده می‌کردن). حالا دقیقاً مثل ژانر یک متغیر سراسری واقعیه —
// هم روی هر دو تب کار می‌کنه، هم با جستجوی متنی ترکیب می‌شه، هم دیگه تب رو عوض نمی‌کنه.
window.filterByCountryUI = (val) => {
    currentCountryFilter = val;
    syncFilterUI();
    refreshCurrentTab();
};

window.filterByRatingUI = (val) => {
    uiRatingFilter = val;
    syncFilterUI();
    refreshCurrentTab();
};

// 🆕 v4.6.1: کلیک روی آمار ← فیلتر صفحه‌ی «دیده‌شده‌ها».
// تصمیم‌های محسن: (۱) همه‌ی فیلترهای قبلی پاک می‌شن و فقط همین یکی اعمال می‌شه؛ (۲) امتیاز = دقیقاً همون عدد صحیح؛ (۳) دهه‌ها کلیک‌پذیر نیستن.
// چرا همیشه «دیده‌شده‌ها»: _computeStatsData فقط آیتم‌های watched و غیرحذف‌شده رو می‌شمره و prepareAndRenderWatched هم
// دقیقاً همین پایه رو داره؛ پس عددِ کلیک‌شده با مجموع (فیلم + سریال) لیست یکی می‌مونه — toast تعدادش رو نشون می‌ده.
window.statsDrillDown = (kind, value) => {
    if (value === undefined || value === null || value === '') return;
    const v = (kind === 'year') ? parseInt(value) : value;
    if (kind === 'year' && isNaN(v)) return;
    if (!['country', 'year', 'rating', 'genre'].includes(kind)) return;

    _resetAllFilterState();
    let label;
    if (kind === 'country') { currentCountryFilter = v; label = `کشور: ${v}`; }
    else if (kind === 'year') { currentYearFilter = v; label = `سال: ${v}`; }
    else if (kind === 'rating') { uiRatingFilter = String(v); label = v === 'unrated' ? 'بدون امتیاز' : `امتیاز: ${v}`; }
    else { currentGenreFilter = v; label = `ژانر: ${genreMap[v] || v}`; }

    syncFilterUI();
    const tabBtn = document.querySelector('.tab-button[data-tab="watched"]');
    if (tabBtn) tabBtn.click(); // setupTabs خودش رندر می‌کنه — دوباره رندر نکن (بند ۵۰)
    showToast(`${label} — ${filteredMovies.length + filteredSeries.length} اثر`);
    window.scrollToTop();
};

// ===== 18. برترین‌های لیست تماشا (Watchlist bests) =====
// تابع اختصاصی رندر الماس‌های لیست تماشا (امتیاز بالای 8)
function renderWatchlistBests(watchlistItems) {
    const container = document.getElementById('watchlistBestsContainer');
    const list = document.getElementById('watchlistBestsList');
    
    const threshold = appSettings.watchlistBestsThreshold || 8.0;
    const includeNewSeasons = appSettings.watchlistBestsIncludeNewSeasons;

    const bests = watchlistItems.filter(item => {
        const rating = parseFloat(item.imdbRating);
        const hasMinRating = !isNaN(rating) && rating >= threshold;
        
        let isValidType = false;
        if (includeNewSeasons) {
            isValidType = (item.status === 'watchlist' || item.isNewSeasonQueue);
        } else {
            isValidType = (item.status === 'watchlist' && !item.isNewSeasonQueue && !item.reWatch);
        }

        return hasMinRating && isValidType;
    }).sort((a, b) => parseFloat(b.imdbRating) - parseFloat(a.imdbRating));

    if (bests.length === 0) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';
    document.getElementById('watchlistBestsHeaderText').textContent = `برترین‌های لیست تماشا (امتیاز بالای ${fmtNum(threshold)})`;
    
    list.innerHTML = '';

    bests.slice(0, 100).forEach(item => {
        const localPath = escapeHtml(_localPosterPath(item));

        const div = document.createElement('div');
        div.className = 'new-season-card';
        // 🔧 Fix v1.9.3: sanitizeUrl + escapeHtml روی data-remote (مانیفیست اصل ۶ و ۵ امنیتی)
        // قبلاً فقط null/N/A بررسی می‌شد بدون هیچ sanitization.
        const rawRemoteUrl = (item.posterUrl && item.posterUrl !== 'N/A') ? item.posterUrl : '';
        const safeRemoteUrl = rawRemoteUrl ? escapeHtml(sanitizeUrl(rawRemoteUrl)) : '';
        div.innerHTML = `
            <img src="${localPath}" 
                 ${safeRemoteUrl ? `data-remote="${safeRemoteUrl}"` : ''}
                 class="ns-poster-img" 
                 onerror="if(this.getAttribute('data-remote')){ this.src=this.getAttribute('data-remote'); this.removeAttribute('data-remote'); } else { this.src='data/posters/Without-Poster.jpg'; this.onerror=null; }">
            <div class="ns-content">
                <div class="ns-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</div>
                <div class="ns-badge-container ns-badge--imdb">
                    <i class="fas fa-star"></i> IMDb: ${escapeHtml(imdbRatingText(item))}
                </div>
                <div class="ns-actions">
                    <!-- 🔧 Fix#14: جایگزینی inline onclick با data-action delegation (مانیفیست اصل ۱۹) -->
                    <button type="button" class="ui-btn ui-btn--warn ui-btn--sm" data-action="preview-item" data-id="${escapeHtml(String(item.id))}">
                        <i class="fas fa-eye"></i> مشاهده در لیست
                    </button>
                </div>
            </div>
        `;
        list.appendChild(div);
    });

    // 🔧 Fix#15: جایگزینی onwheel property با addEventListener (مانیفیست اصل ۱۸)
    if (!list.dataset.wheelBound) {
        list.addEventListener('wheel', (evt) => {
            evt.preventDefault();
            list.scrollLeft += evt.deltaY;
        }, { passive: false });
        list.dataset.wheelBound = 'true';
    }
}

// ===== 19. صف تماشا (Watch queue) =====
// ===============================
// 🆕 v4.4.0: صف تماشا (Watch Queue)
// لیست کوچیک و دستی، مستقل از «برترین‌ها» — آیتم‌هاش از لیست اصلی حذف نمی‌شن،
// فقط اینجا هم یه‌بار دیگه (با ترتیب اولویت دلخواه) نشون داده می‌شن.
// ترتیب توی appSettings.watchQueue نگه داشته می‌شه (آرایه‌ی شناسه، اولین عضو = بالاترین اولویت)
// که با بک‌آپ/ریستور موجود منتقل می‌شه، بدون نیاز به تغییر جدول media.
// 🔧 v4.17.1 (باگ ۱۴): فایل بک‌آپ کامل (exportData) هم watchQueue رو داره و executeImport شناسه‌های قدیم رو نگاشت می‌کنه.
// ===============================
function renderWatchQueue() {
    const container = document.getElementById('watchQueueContainer');
    const list = document.getElementById('watchQueueList');
    const headerText = document.getElementById('watchQueueHeaderText');
    if (!container || !list || !headerText) return;

    // 🔧 v4.4.0: عمداً از mediaLibrary مستقیم می‌خونه، نه از پارامتر watchlistItems —
    // اون پارامتر از قبل فیلترشده‌ست (نوع/ژانر/کشور/امتیاز)، و صف تماشا نباید با تغییر اون
    // فیلترها (که برای یه هدف موقتِ دیگه‌ان) آیتم گم کنه؛ صف باید همیشه کامل دیده بشه.
    // این پاک‌سازی فقط اعتبار رو چک می‌کنه (حذف‌شده/دیگه watchlist نیست) — فیلتر نوع پایین‌تره.
    const validIds = new Set(mediaLibrary.filter(i => i.status === 'watchlist' && !i.isTrashed).map(i => i.id));
    const cleaned = appSettings.watchQueue.filter(id => validIds.has(id));
    if (cleaned.length !== appSettings.watchQueue.length) {
        const next = _cloneSettings(appSettings);
        next.watchQueue = cleaned;
        _saveSettingsCandidate(next, 'renderWatchQueue', 'خطا در ذخیرهٔ پاک‌سازی صف تماشا.');
    }

    // 🆕 v4.4.2: برخلاف پاک‌سازیِ بالا، نمایش صف از فیلتر نوع (همه/فقط‌فیلم/فقط‌سریال) پیروی
    // می‌کنه — به درخواست محسن، تا وقتی «فقط سریال» رو می‌زنه صف هم فقط سریال‌هاش رو نشون بده.
    // ژانر/کشور/امتیاز عمداً همچنان بی‌اثرن (بند ۸۸ منشور) — فقط نوع، چون یک دسته‌بندی
    // بنیادی‌تره (فیلم ۲ساعته در برابر سریال) نه یک فیلتر جستجوی موقت.
    const itemsInOrder = appSettings.watchQueue
        .map(id => mediaLibrary.find(i => i.id === id))
        .filter(Boolean)
        .filter(item => watchlistTypeFilter === 'all' || item.type === watchlistTypeFilter);

    if (itemsInOrder.length === 0) {
        container.style.display = 'none';
        return;
    }

    container.style.display = 'block';
    headerText.textContent = ` صف تماشا (${fmtNum(itemsInOrder.length)})`;
    list.innerHTML = '';

    itemsInOrder.forEach((item, index) => {
        const localPath = escapeHtml(_localPosterPath(item));
        // 🔧 همون sanitize/escape ای که renderWatchlistBests استفاده می‌کنه (مانیفیست اصل ۵ و ۶)
        const rawRemoteUrl = (item.posterUrl && item.posterUrl !== 'N/A') ? item.posterUrl : '';
        const safeRemoteUrl = rawRemoteUrl ? escapeHtml(sanitizeUrl(rawRemoteUrl)) : '';
        const safeQueueId = escapeHtml(String(item.id));

        const div = document.createElement('div');
        div.className = 'new-season-card';
        div.innerHTML = `
            <img src="${localPath}" 
                 ${safeRemoteUrl ? `data-remote="${safeRemoteUrl}"` : ''}
                 class="ns-poster-img" 
                 onerror="if(this.getAttribute('data-remote')){ this.src=this.getAttribute('data-remote'); this.removeAttribute('data-remote'); } else { this.src='data/posters/Without-Poster.jpg'; this.onerror=null; }">
            <div class="ns-content">
                <div class="ns-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</div>
                <!-- 🔧 v4.4.1: بنا به درخواست محسن، بج IMDb و دکمه‌های ترتیب (⏫▲▼) حالا
                     یک ردیفن، بالای دکمه‌ی «مشاهده» — قبلاً دکمه‌های ترتیب زیر «مشاهده» بودن
                     و از نظر ظاهری نامرتب به‌نظر می‌رسیدن. -->
                <div class="ns-row">
                    <div class="ns-badge-container ns-badge--imdb">
                        <i class="fas fa-star"></i> IMDb: ${escapeHtml(imdbRatingText(item))}
                    </div>
                    <div class="queue-actions">
                        <button type="button" class="act act--sm" data-action="queue-pin-top" data-id="${safeQueueId}" title="پین به بالا" aria-label="پین به بالا" ${index === 0 ? 'disabled' : ''}><i class="fas fa-angle-double-up"></i></button>
                        <button type="button" class="act act--sm" data-action="queue-move-up" data-id="${safeQueueId}" title="یکی بالا" aria-label="یکی بالا" ${index === 0 ? 'disabled' : ''}><i class="fas fa-angle-up"></i></button>
                        <button type="button" class="act act--sm" data-action="queue-move-down" data-id="${safeQueueId}" title="یکی پایین" aria-label="یکی پایین" ${index === itemsInOrder.length - 1 ? 'disabled' : ''}><i class="fas fa-angle-down"></i></button>
                    </div>
                </div>
                <div class="ns-actions">
                    <button type="button" class="ui-btn ui-btn--warn ui-btn--sm" data-action="preview-item" data-id="${safeQueueId}">
                        <i class="fas fa-eye"></i> مشاهده
                    </button>
                </div>
            </div>
        `;
        list.appendChild(div);
    });

    if (!list.dataset.wheelBound) {
        list.addEventListener('wheel', (evt) => {
            evt.preventDefault();
            list.scrollLeft += evt.deltaY;
        }, { passive: false });
        list.dataset.wheelBound = 'true';
    }
}

window.toggleWatchQueue = async (id) => {
    const next = _cloneSettings(appSettings);
    const idx = next.watchQueue.indexOf(id);
    let message;
    if (idx === -1) {
        next.watchQueue.push(id); // اضافه به انتهای صف — پین‌کردن دستیه، نه خودکار
        message = 'به صف تماشا اضافه شد';
    } else {
        next.watchQueue.splice(idx, 1);
        message = 'از صف تماشا حذف شد';
    }
    const saved = await _saveSettingsCandidate(next, 'toggleWatchQueue', 'خطا در ذخیرهٔ صف تماشا.');
    if (!saved) return false;
    showToast(message);
    refreshCurrentTab();
    return true;
};

window.moveQueueItem = async (id, direction) => {
    // 🔧 v4.4.2: اگه فیلتر نوع فعال باشه، همسایه‌ی خام توی آرایه‌ی کامل ممکنه از نوع دیگه
    // (نامرئی توی نمای فعلی) باشه — جابه‌جایی باهاش هیچ تغییر قابل‌مشاهده‌ای نداره. به‌جاش
    // همسایه رو بین آیتم‌های *نمایش‌داده‌شده* پیدا می‌کنیم، بعد موقعیت واقعی همون دو تا رو
    // توی آرایه‌ی اصلی جابه‌جا می‌کنیم.
    const queue = appSettings.watchQueue;
    const visibleQueue = queue.filter(qid => {
        const it = mediaLibrary.find(i => i.id === qid);
        return it && (watchlistTypeFilter === 'all' || it.type === watchlistTypeFilter);
    });
    const visibleIdx = visibleQueue.indexOf(id);
    if (visibleIdx === -1) return false;
    const neighborVisibleIdx = direction === 'up' ? visibleIdx - 1 : visibleIdx + 1;
    if (neighborVisibleIdx < 0 || neighborVisibleIdx >= visibleQueue.length) return false;
    const neighborId = visibleQueue[neighborVisibleIdx];

    const realIdxA = queue.indexOf(id);
    const realIdxB = queue.indexOf(neighborId);
    const next = _cloneSettings(appSettings);
    [next.watchQueue[realIdxA], next.watchQueue[realIdxB]] = [next.watchQueue[realIdxB], next.watchQueue[realIdxA]];
    const saved = await _saveSettingsCandidate(next, 'moveQueueItem', 'خطا در ذخیرهٔ ترتیب صف تماشا.');
    if (!saved) return false;
    refreshCurrentTab();
    return true;
};

window.pinQueueToTop = async (id) => {
    const idx = appSettings.watchQueue.indexOf(id);
    if (idx <= 0) return false; // از قبل بالاست یا اصلاً توی صف نیست
    const next = _cloneSettings(appSettings);
    next.watchQueue.splice(idx, 1);
    next.watchQueue.unshift(id);
    const saved = await _saveSettingsCandidate(next, 'pinQueueToTop', 'خطا در ذخیرهٔ صف تماشا.');
    if (!saved) return false;
    refreshCurrentTab();
    return true;
};

// ===== 20. سطل آشغال (Trash) =====
// ===============================
// Render Trash Items (Enhanced v1.7.0)
// ===============================
function renderTrash() {
    const container = document.getElementById('trashList');
    if (!container) return;

    // 🆕 v4.9.0: delegation (یک‌بار) برای «نمایش کامل/کمتر» نظر
    if (!container._trBound) {
        container._trBound = true;
        container.addEventListener('click', (e) => {
            const t = e.target.closest('[data-tr-action="toggle-note"]');
            if (!t) return;
            const open = t.closest('.tr-notes').classList.toggle('expanded');
            t.textContent = open ? 'نمایش کمتر' : 'نمایش کامل';
        });
    }

    // تازه‌ترین حذف‌شده اول؛ بدون تاریخ حذف آخر
    const trashed = mediaLibrary.filter(item => item.isTrashed === true)
        .sort((a, b) => (b.deletedAt || 0) - (a.deletedAt || 0));
    const retParsed = parseInt(appSettings.trashAutoPurgeDays);
    const retention = isNaN(retParsed) ? 30 : retParsed; // 0 = حذف خودکار خاموش

    const countEl = document.getElementById('trashCount');
    if (countEl) countEl.textContent = `${fmtNum(trashed.length)} آیتم`;
    const noteEl = document.getElementById('trashRetentionNote');
    if (noteEl) noteEl.textContent = retention > 0
        ? `آیتم‌ها ${fmtNum(retention)} روز در سطل آشغال می‌مانند و بعد برای همیشه حذف می‌شوند.`
        : 'حذف خودکار خاموش است: آیتم‌ها تا وقتی خودت «حذف قطعی» نکنی در سطل آشغال می‌مانند.';

    if (trashed.length === 0) {
        container.innerHTML = emptyStateHtml('trash-restore', 'سطل آشغال فعلاً خالی است', 'آیتم‌هایی که حذف کنی تا پیش از حذف قطعی اینجا می‌مانند و می‌توانی بازشان گردانی.');
        return;
    }
    container.innerHTML = trashed.map(item => _trashCardHtml(item, retention)).join('');
}

// 🆕 v4.9.0: کارتِ جمع‌وجور سطل آشغال — پوستر قابل‌بزرگ‌نمایی، نظر من، زمان حذف و «چند روز تا حذف قطعی»
function _trashCardHtml(item, retention) {
    // پوستر (تابع مشترک؛ clickable:true ← view-image مثل بقیه‌ی تب‌ها)
    const posterHtml = buildPosterHtml(item, { alwaysRender: true, clickable: true, wrapperClass: 'tr-poster' });
    const imdbBadgeHtml = buildImdbBadgeHtml(item, { fontSize: '0.78rem' });
    const genresHtml = buildGenreTagsHtml(item.genres, { clickable: false, limit: 3, fontSize: '0.75rem' });
    const myRatingHtml = buildMyRatingHtml(item, { className: 'my-rating--sm' });
    const typeChip = item.type === 'movie'
        ? '<span class="tr-type tr-type--movie"><i class="fas fa-film"></i> فیلم</span>'
        : '<span class="tr-type tr-type--series"><i class="fas fa-tv"></i> سریال</span>';

    // نظر من (notes): سه خط، با «نمایش کامل» اگر بلند باشد
    const note = String(item.notes || '').trim();
    const isLong = note.length > 150 || note.split('\n').length > 3;
    const noteHtml = note ? `<div class="tr-notes${isLong ? ' is-long' : ''}">
            <div class="tr-notes-label"><i class="fas fa-comment-dots"></i> نظر من</div>
            <div class="tr-notes-text">${escapeHtml(note)}</div>
            ${isLong ? '<button type="button" class="tr-notes-toggle" data-tr-action="toggle-note">نمایش کامل</button>' : ''}
        </div>` : '';

    // زمان حذف + مهلت باقی‌مانده (طبق تنظیمات؛ آیتمِ بدون deletedAt هرگز خودکار پاک نمی‌شود)
    let whenHtml;
    if (item.deletedAt) {
        const daysAgo = Math.floor((Date.now() - item.deletedAt) / 86400000);
        const ago = daysAgo <= 0 ? 'امروز حذف شد' : `${fmtNum(daysAgo)} روز پیش حذف شد`;
        let left = '';
        if (retention > 0) {
            const daysLeft = Math.max(0, retention - daysAgo);
            const cls = daysLeft <= 3 ? ' is-urgent' : (daysLeft <= 7 ? ' is-soon' : '');
            left = `<span class="tr-left${cls}"><i class="fas fa-hourglass-half"></i> ${daysLeft === 0 ? 'در اولین باز شدن برنامه حذف قطعی می‌شود' : `${fmtNum(daysLeft)} روز تا حذف قطعی`}</span>`;
        }
        const exact = escapeHtml(fmtDate(item.deletedAt, { year: 'numeric', month: 'long', day: 'numeric' }));
        whenHtml = `<div class="tr-when"><span title="${exact}"><i class="fas fa-trash-alt"></i> ${ago}</span>${left}</div>`;
    } else {
        whenHtml = '<div class="tr-when"><span><i class="fas fa-info-circle"></i> تاریخ حذف ثبت نشده؛ حذف خودکار روی این آیتم اعمال نمی‌شود</span></div>';
    }

    return `<article class="tr-card">
        <div class="tr-card-top">
            ${posterHtml}
            <div class="tr-body">
                <div class="tr-title-row">
                    <h3 class="tr-title" title="${escapeHtml(item.title)}">${escapeHtml(item.title)}</h3>
                    ${item.year ? `<span class="tr-year">${escapeHtml(String(item.year))}</span>` : ''}
                </div>
                <div class="tr-meta">${typeChip}${imdbBadgeHtml}${myRatingHtml}</div>
                <div class="tr-genres">${genresHtml}</div>
                ${noteHtml}
            </div>
        </div>
        ${whenHtml}
        <div class="tr-actions">
            <!-- 🔧 Fix#15: data-action delegation (مانیفیست اصل ۱۹) -->
            <button type="button" class="ui-btn ui-btn--ghost" data-action="restore-trash" data-id="${escapeHtml(String(item.id))}" title="بازگردانی به آرشیو"><i class="fas fa-undo"></i> بازگردانی</button>
            <button type="button" class="ui-btn ui-btn--danger-outline" data-action="delete-forever" data-id="${escapeHtml(String(item.id))}" title="حذف دائمی غیرقابل بازگشت"><i class="fas fa-fire"></i> حذف قطعی</button>
        </div>
    </article>`;
}

// ===============================
// Restore From Trash (Instant UI Update)
// ===============================
async function restoreFromTrash(id) {
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return false;

    const updated = _cloneMediaRecord(item);
    updated.isTrashed = false;
    delete updated.deletedAt;

    const ok = await _persistMediaPut(updated, 'restoreFromTrash', 'خطا در بازگردانی آیتم از سطل آشغال.');
    if (!ok) return false;

    showToast(`«${updated.title}» به آرشیو بازگشت.`, { type: 'success' });
    renderTrash();
    refreshCurrentTab();
    return true;
}

// ===============================
// Delete Forever (Safe DB-first update)
// ===============================
async function deleteForever(id) {
    const item = mediaLibrary.find(i => i.id === id);
    if (!item) return false;

    const isConfirmed = await showCustomConfirm(
        `آیا مطمئن هستید که می‌خواهید «${item.title}» را برای همیشه حذف کنید؟\n\n` +
        'این عملیات غیرقابل بازگشت است.',
        'حذف دائمی'
    );

    if (isConfirmed) {
        try {
            await db.media.delete(id);
        } catch (e) {
            _reportWriteFailure(e, 'deleteForever', 'خطا در حذف دائمی آیتم.');
            return false;
        }
        mediaLibrary = mediaLibrary.filter(i => i.id !== id);
        showToast('آیتم برای همیشه حذف شد.', { type: 'info' });
        renderTrash();
        return true;
    }
    return false;
}

// ===== 21. پیشنهاد هوشمند یادداشت‌ها (Smart notes) =====
// === سیستم پیشنهاد هوشمند یادداشت‌ها ===
let cachedPopularNotes = [];

function getPopularNotes() {
    const noteCounts = {};
    // خواندن مستقیم از RAM بدون فشار به دیتابیس
    mediaLibrary.forEach(item => {
        if (item.notes && item.notes.trim() && !item.isTrashed) {
            const n = item.notes.trim();
            noteCounts[n] = (noteCounts[n] || 0) + 1;
        }
    });
    
    // مرتب‌سازی بر اساس تعداد استفاده (بیشترین به کمترین)
    return Object.entries(noteCounts)
        .sort((a, b) => b[1] - a[1]) 
        .map(entry => entry[0]);
}

// 🔧 Fix: تبدیل به Lazy-Init Wrapper برای جلوگیری از ReferenceError
// مشکل: debounce در core.js تعریف شده اما browser ممکن است ui.js را
// قبل از اجرای core.js parse کند — top-level debounce() فوری اجرا می‌شود
// راه‌حل: اولین فراخوانی تابع را debounce می‌کنیم نه هنگام تعریف (Lazy pattern)
let _handleNoteSuggestionsDebounced = null;
window.handleNoteSuggestions = function(e) {
    if (!_handleNoteSuggestionsDebounced) {
        _handleNoteSuggestionsDebounced = debounce((ev) => {
            if (ev.type === 'focus') {
                cachedPopularNotes = getPopularNotes();
            }
            const inputVal = ev.target.value.trim().toLowerCase();
            const suggestionsBox = document.getElementById('noteSuggestions');
            if (!suggestionsBox) return;
            let matches = [];
            if (!inputVal) {
                matches = cachedPopularNotes.slice(0, 5);
            } else {
                matches = cachedPopularNotes.filter(n => n.toLowerCase().includes(inputVal)).slice(0, 5);
            }
            if (matches.length > 0) {
                suggestionsBox.innerHTML = matches.map(n => {
                    return `<div class="suggestion-item" data-action="suggestion-note-fill" data-value="${escapeHtml(n)}">
                                <span style="pointer-events:none;"><i class="fas fa-history" style="color:var(--text-muted); margin-left:5px;"></i> ${escapeHtml(n)}</span>
                            </div>`;
                }).join('');
                suggestionsBox.style.display = 'block';
            } else {
                suggestionsBox.style.display = 'none';
            }
        }, 200);
    }
    _handleNoteSuggestionsDebounced(e);
};

// ===  پیشنهاد یادداشت در مودال‌های ویرایش و "تماشا کردم" ===
// 🔧 Fix: همان Lazy-Init pattern برای handleModalNoteSuggestions
let _handleModalNoteSuggestionsDebounced = null;
window.handleModalNoteSuggestions = function(e, dropdownId) {
    if (!_handleModalNoteSuggestionsDebounced) {
        _handleModalNoteSuggestionsDebounced = debounce((ev, dId) => {
            if (ev.type === 'focus') {
                cachedPopularNotes = getPopularNotes();
            }
            const inputVal = ev.target.value.trim().toLowerCase();
            const suggestionsBox = document.getElementById(dId);
            if (!suggestionsBox) return;
            let matches = [];
            if (!inputVal) {
                matches = cachedPopularNotes.slice(0, 5);
            } else {
                matches = cachedPopularNotes.filter(n => n.toLowerCase().includes(inputVal)).slice(0, 5);
            }
            if (matches.length > 0) {
                const targetId = ev.target.id;
                suggestionsBox.innerHTML = matches.map(n => {
                    return `<div class="suggestion-item" data-action="modal-note-fill" data-target="${escapeHtml(targetId)}" data-dropdown="${escapeHtml(dId)}" data-value="${escapeHtml(n)}">
                                <span style="pointer-events:none;"><i class="fas fa-history" style="color:var(--text-muted); margin-left:5px;"></i> ${escapeHtml(n)}</span>
                            </div>`;
                }).join('');
                suggestionsBox.style.display = 'block';
            } else {
                suggestionsBox.style.display = 'none';
            }
        }, 200);
    }
    _handleModalNoteSuggestionsDebounced(e, dropdownId);
};

// ===== 22. بازیگران (Actors) =====
// ===============================
// ⭐ سیستم ستاره‌های مورد علاقه (Actors System v1.7.0)
// مطابق با مانیفیست: RAM-First + Dexie ذخیره‌سازی + Polite API
// ===============================

// جستجو و افزودن بازیگر از طریق TMDB
window.searchAndAddActor = async () => {
    if (!appSettings.tmdbApiKey) {
        showToast('برای استفاده از این بخش، کلید TMDB را در تنظیمات وارد کنید.', { type: 'warning' });
        return;
    }

    const input = document.getElementById('actorSearchInput');
    const rawVal = input.value.trim();
    if (!rawVal) {
        showToast('لطفاً نام بازیگر یا لینک IMDB را وارد کنید.', { type: 'warning' });
        return;
    }

    const resultsBox = document.getElementById('actorSearchResults');
    resultsBox.style.display = 'none';
    resultsBox.innerHTML = '';

    // استخراج ID از لینک IMDB بازیگر (مثل /name/nm0000093/)
    const nmMatch = rawVal.match(/nm\d+/);

    lockUI('در حال جستجوی بازیگر در TMDB...');
    try {
        let candidates = [];

        if (nmMatch) {
            // جستجو از طریق IMDB ID بازیگر در TMDB
            const res = await fetch(`https://api.themoviedb.org/3/find/${nmMatch[0]}?api_key=${appSettings.tmdbApiKey}&external_source=imdb_id`);
            _assertTmdbResponseOk(res, 'جستجوی IMDb بازیگر در TMDB');
            const data = await res.json();
            if (data.person_results && data.person_results.length > 0) {
                candidates = data.person_results;
            }
        } else {
            // جستجو بر اساس نام
            const res = await fetch(`https://api.themoviedb.org/3/search/person?api_key=${appSettings.tmdbApiKey}&query=${encodeURIComponent(rawVal)}&page=1`);
            _assertTmdbResponseOk(res, 'جستجوی بازیگر در TMDB');
            const data = await res.json();
            candidates = (data.results || []).slice(0, 5);
        }

        if (candidates.length === 0) {
            showToast('بازیگری با این مشخصات پیدا نشد. نام انگلیسی را بررسی کنید.', { type: 'warning' });
            return;
        }

        // نمایش نتایج برای انتخاب کاربر
        renderActorSearchResults(candidates);

    } catch (err) {
        console.error('Actor search error:', err);
        if (window.EB) window.EB.capture(err, 'searchAndAddActor');
        const detail = err && err.tmdbStatus ? err.message : 'اتصال اینترنت یا VPN را بررسی کنید.';
        showToast(`خطا در جستجوی بازیگر در TMDB:\n${detail}`, { type: 'error' });
    } finally {
        unlockUI();
    }
};

function renderActorSearchResults(candidates) {
    const resultsBox = document.getElementById('actorSearchResults');
    resultsBox.innerHTML = '';

    candidates.forEach(person => {
        const photoUrl = person.profile_path
            ? `https://image.tmdb.org/t/p/w92${person.profile_path}`
            : 'data/posters/Without-Poster.jpg';
        const safePhotoUrl = escapeHtml(sanitizeUrl(photoUrl));

        const knownFor = (person.known_for || [])
            .map(k => k.title || k.name || '')
            .filter(Boolean)
            .slice(0, 2)
            .join('، ');

        const div = document.createElement('div');
        div.className = 'actor-search-result-item';
        div.innerHTML = `
            <img src="${safePhotoUrl}" alt="${escapeHtml(person.name)}" 
                 onerror="this.src='data/posters/Without-Poster.jpg'; this.onerror=null;">
            <div class="actor-search-result-info">
                <div class="actor-search-result-name">${escapeHtml(person.name)}</div>
                ${knownFor ? `<div class="actor-search-result-known">معروف به: ${escapeHtml(knownFor)}</div>` : ''}
            </div>
            <button class="ui-btn ui-btn--primary ui-btn--sm actor-confirm-btn" data-actor-id="${escapeHtml(String(person.id))}" data-actor-name="${escapeHtml(person.name)}">
                <i class="fas fa-plus"></i> افزودن
            </button>
        `;
        // 🔧 Fix#10: به جای inline onclick با رشته escape‌شده، از addEventListener استفاده می‌شود (مانیفیست اصل ۱۹)
        // inline onclick با نام‌های حاوی کاراکترهای خاص می‌توانست JS را خراب کند.
        div.querySelector('.actor-confirm-btn').addEventListener('click', () => {
            confirmAddActor(person.id, person.name);
        });
        resultsBox.appendChild(div);
    });

    resultsBox.style.display = 'block';
}

// تأیید افزودن بازیگر و واکشی فیلموگرافی
window.confirmAddActor = async (tmdbId, name) => {
    // بررسی تکراری نبودن
    if (actorsLibrary.some(a => a.tmdbId === tmdbId)) {
        showToast(`«${name}» از قبل در لیست ستاره‌های شما است.`, { type: 'info' });
        document.getElementById('actorSearchResults').style.display = 'none';
        return false;
    }

    lockUI('در حال دریافت فیلموگرافی...');
    try {
        // 🔧 v4.17.2 (باگ ۱۷): پشت‌سرهم با وقفهٔ ۱ ثانیه (بند ۵ منشور) — قبلاً Promise.all هر دو را هم‌زمان می‌فرستاد
        const { details, filmography } = await fetchActorFullData(tmdbId);

        const newActor = {
            tmdbId,
            name,
            photoUrl: details.photoUrl,
            gender: details.gender,          // 'male' | 'female' | 'unknown'
            biography: details.biography,
            birthday: details.birthday,
            placeOfBirth: details.placeOfBirth,
            imdbId: details.imdbId,
            filmography,
            addedDate: new Date().toISOString(),
            lastRefreshed: new Date().toISOString()
        };

        // ذخیره در Dexie (دائمی)
        const newId = await db.actors.add(newActor);
        newActor.id = newId;

        // اضافه به RAM
        actorsLibrary.push(newActor);

        document.getElementById('actorSearchResults').style.display = 'none';
        document.getElementById('actorSearchInput').value = '';

        showToast(`«${name}» به ستاره‌های مورد علاقه اضافه شد.`, { type: 'success' });
        renderActorsTab();
        return true;

    } catch (err) {
        _reportWriteFailure(err, 'confirmAddActor', 'خطا در افزودن بازیگر. دوباره تلاش کنید.');
        return false;
    } finally {
        unlockUI();
    }
};

// واکشی جزئیات بازیگر (عکس + جنسیت) — یک درخواست برای هر دو
async function fetchActorDetails(tmdbId, { strict = false } = {}) {
    // 🔧 v4.9.0: strict (بروزرسانی خودکار) خطا را نمی‌بلعد؛ قبلاً یک شکستِ گذرا عکس/بیوگرافی بازیگر را با مقدار خالی بازنویسی می‌کرد
    try {
        const res = await _bgFetch('TMDB', `https://api.themoviedb.org/3/person/${tmdbId}?api_key=${appSettings.tmdbApiKey}`);
        if (!res.ok) throw new Error(`TMDB person failed: HTTP ${res.status}`);
        const data = await res.json();
        return {
            photoUrl: data.profile_path ? `https://image.tmdb.org/t/p/w185${data.profile_path}` : '',
            // TMDB: 1=زن، 2=مرد، 0=نامشخص
            gender: data.gender === 1 ? 'female' : (data.gender === 2 ? 'male' : 'unknown'),
            biography: data.biography || '',
            birthday: data.birthday || '',
            placeOfBirth: data.place_of_birth || '',
            imdbId: data.imdb_id || ''
        };
    } catch (e) {
        if (strict) throw e;
        if (window.EB) window.EB.capture(e, 'fetchActorDetails'); // 🆕 v4.9.0: حالت غیر strict خطا را می‌بلعد؛ دست‌کم ثبتش کن
        return { photoUrl: '', gender: 'unknown', biography: '', birthday: '', placeOfBirth: '', imdbId: '' };
    }
}

// واکشی فیلموگرافی بازیگر — فقط نقش‌های بازیگری (Acting)، فقط فیلم و سریال
async function fetchActorFilmography(tmdbId) {
    const res = await _bgFetch('TMDB', `https://api.themoviedb.org/3/person/${tmdbId}/combined_credits?api_key=${appSettings.tmdbApiKey}`);
    // 🔧 v4.9.0: پاسخ خطا (۴۰۱/۴۲۹/۵xx) دیگر «فیلموگرافیِ خالی» حساب نمی‌شود (قبلاً فیلموگرافی موجود را پاک می‌کرد)
    if (!res.ok) throw new Error(`TMDB filmography failed: HTTP ${res.status}`);
    const data = await res.json();

    const cast = data.cast || [];

    // فیلتر: فقط فیلم و سریال (نه episode جداگانه)، فقط نقش اصلی (Acting)
    const filtered = cast.filter(c => {
        if (c.media_type !== 'movie' && c.media_type !== 'tv') return false;
        // حذف گویندگی، رئالیتی شو با character خالی
        if (!c.character || c.character.trim() === '') return false;
        // حذف Self appearances در مستندات
        if (c.character.toLowerCase().includes('self') || c.character.toLowerCase().includes('himself') || c.character.toLowerCase().includes('herself')) return false;
        return true;
    });

    // حذف تکراری بر اساس tmdbId+mediaType (یک سریال ممکن است چند فصل داشته باشد)
    const seen = new Set();
    const deduped = filtered.filter(c => {
        const key = `${c.media_type}-${c.id}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
    });

    // مرتب‌سازی: ابتدا محبوب‌ترین (vote_count بالاتر)
    deduped.sort((a, b) => (b.vote_count || 0) - (a.vote_count || 0));

    // نرمال‌سازی داده برای ذخیره — بدون محدودیت تعداد (کل فیلموگرافی)
    return deduped.map(c => ({
        tmdbId: c.id,
        mediaType: c.media_type,
        title: c.title || c.name || '',
        originalTitle: c.original_title || c.original_name || '',
        year: c.release_date
            ? parseInt(c.release_date.slice(0, 4))
            : (c.first_air_date ? parseInt(c.first_air_date.slice(0, 4)) : null),
        character: c.character || '',
        voteAverage: c.vote_average || 0,
        voteCount: c.vote_count || 0,
        posterPath: c.poster_path ? `https://image.tmdb.org/t/p/w154${c.poster_path}` : '',
        // 🔧 Fix#18: فیلد imdb_id در combined_credits وجود ندارد (فقط در external_ids endpoint).
        // تطبیق با آرشیو از این پس با tmdbId انجام می‌شود (دقیق‌تر از مقایسه نام).
        imdbId: null
    }));
}

// وضعیت فیلتر بازیگران در RAM — فقط فیلتر نام (فیلتر جنسیت حذف شد)
let actorNameFilter = '';

// جستجوی بازیگران با Debounce یکپارچه — Lazy-Init pattern
// (debounce در core.js تعریف شده، ui.js top-level اجرا می‌شود قبل از آن)
let _debouncedActorFilter = null;

window.applyActorFilters = () => {
    if (!_debouncedActorFilter) {
        _debouncedActorFilter = debounce(() => {
            actorNameFilter = normalizeString(document.getElementById('actorFilterInput')?.value || ''); // 🔧 v3.4.0: بود .toLowerCase() ساده، حالا هم‌آهنگ با بقیه‌ی جستجوها
            renderActorsTab();
        }, 300);
    }
    _debouncedActorFilter();
};

// رندر تب بازیگران — با ردیف‌بندی جنسیتی دو ستونه (زن راست، مرد چپ)
// بازیگران بدون gender مشخص در ستون مرد قرار می‌گیرند تا gender‌شان در پس‌زمینه دریافت شود
// 🆕 v4.18.10: ایندکس تطبیق فیلموگرافی با کتابخانه — یک‌بار در هر رندر ساخته می‌شود
// (قبلاً برای هر کارت جدا mediaLibrary.filter می‌شد و normalizeString داخل هر مقایسه اجرا می‌شد).
// ترتیب کتابخانه حفظ می‌شود تا نتیجه دقیقاً مثل find قبلی باشد (اولین آیتمِ مطابق در ترتیب آرایه).
function _buildLibraryMatchIndex() {
    const entries = [];
    mediaLibrary.forEach(m => {
        if (m.isTrashed) return;
        entries.push({ item: m, normTitle: normalizeString(m.title) });
    });
    return entries;
}

function _findLibraryMatch(film, index, normTitle) {
    for (const e of index) {
        const m = e.item;
        if (film.tmdbId && m.tmdbId && m.tmdbId === film.tmdbId) return m;
        if (m.imdbID && film.imdbId && m.imdbID === film.imdbId) return m;
        if (e.normTitle === normTitle && (!film.year || !m.year || Math.abs(parseInt(m.year) - film.year) <= 1)) return m;
    }
    return null;
}

function renderActorsTab() {
    const emptyState  = document.getElementById('actorsEmptyState');
    const filterBar   = document.getElementById('actorsFilterBar');
    const maleRow     = document.getElementById('actorsMaleRow');
    const femaleRow   = document.getElementById('actorsFemaleRow');
    const maleGrid    = document.getElementById('actorsMaleGrid');
    const femaleGrid  = document.getElementById('actorsFemaleGrid');
    const maleCount   = document.getElementById('actorsMaleCount');
    const femaleCount = document.getElementById('actorsFemaleCount');
    const filterCount = document.getElementById('actorFilterCount');

    if (!emptyState) return;

    if (actorsLibrary.length === 0) {
        emptyState.style.display = 'flex';
        if (filterBar)  filterBar.style.display  = 'none';
        if (maleRow)    maleRow.style.display     = 'none';
        if (femaleRow)  femaleRow.style.display   = 'none';
        return;
    }

    emptyState.style.display = 'none';
    if (filterBar) filterBar.style.display = 'flex';

    // اعمال فیلتر نام
    let filtered = actorsLibrary;
    if (actorNameFilter) {
        filtered = filtered.filter(a => normalizeString(a.name).includes(actorNameFilter));
    }

    // --- موتور مرتب‌سازی درون حافظه‌ای ---
    const sortMode = window.actorSortMode || 'alpha_asc';
    const libIndex = _buildLibraryMatchIndex(); // 🆕 v4.18.10: یک‌بار برای مرتب‌سازی و همهٔ کارت‌ها
    let actorStats = {};
    if (sortMode === 'local_watched_desc' || sortMode === 'local_watchlist_desc') {
        filtered.forEach(actor => {
            let watchedCount = 0, watchlistCount = 0;
            (actor.filmography || []).forEach(film => {
                const found = _findLibraryMatch(film, libIndex, normalizeString(film.title));
                if (found) {
                    if (found.status === 'watched') watchedCount++;
                    else watchlistCount++;
                }
            });
            actorStats[actor.id] = { watched: watchedCount, watchlist: watchlistCount };
        });
    }

    filtered = [...filtered].sort((a, b) => {
        if (sortMode === 'alpha_asc')
            return (a.name || '').localeCompare(b.name || '', 'en', { sensitivity: 'base' });
        if (sortMode === 'date_added_desc') {
            return (b.addedDate ? new Date(b.addedDate).getTime() : 0) -
                   (a.addedDate ? new Date(a.addedDate).getTime() : 0);
        }
        if (sortMode === 'total_filmography_desc') {
            const diff = (b.filmography || []).length - (a.filmography || []).length;
            return diff !== 0 ? diff : (a.name || '').localeCompare(b.name || '', 'en', { sensitivity: 'base' });
        }
        if (sortMode === 'local_watched_desc') {
            const diff = (actorStats[b.id]?.watched || 0) - (actorStats[a.id]?.watched || 0);
            return diff !== 0 ? diff : (a.name || '').localeCompare(b.name || '', 'en', { sensitivity: 'base' });
        }
        if (sortMode === 'local_watchlist_desc') {
            const diff = (actorStats[b.id]?.watchlist || 0) - (actorStats[a.id]?.watchlist || 0);
            return diff !== 0 ? diff : (a.name || '').localeCompare(b.name || '', 'en', { sensitivity: 'base' });
        }
        return 0;
    });

    if (filterCount) filterCount.textContent = `${fmtNum(filtered.length)} بازیگر`;

    // 🆕 v4.3.0: همون بنر نتیجه‌ی دیده‌شده‌ها/فهرست‌تماشا (بندهای ۴۰-۴۱ منشور) — این‌جا
    // چون بازیگران از قبل مستقیم (بدون windowing) رندر می‌شن، فقط پیام‌رسانیِ یکدست
    // اضافه شده، نه تغییر مکانیزم رندر.
    const actorsBanner = document.getElementById('actorsResultsBanner');
    if (actorsBanner) {
        if (!actorNameFilter) {
            actorsBanner.style.display = 'none';
        } else {
            actorsBanner.style.display = 'flex';
            actorsBanner.innerHTML = filtered.length === 0
                ? `<span class="no-results"><i class="fas fa-search"></i> هیچ بازیگری برای «${escapeHtml(document.getElementById('actorFilterInput')?.value || '')}» پیدا نشد.</span>`
                : `<span><i class="fas fa-search"></i> ${fmtNum(filtered.length)} نتیجه برای «${escapeHtml(document.getElementById('actorFilterInput')?.value || '')}»</span>`;
        }
    }

    // تقسیم‌بندی: female → ستون راست | همه بقیه (male + unknown) → ستون چپ
    // بازیگران بدون gender (unknown) موقتاً در ستون مرد نمایش داده می‌شوند
    // و سیستم gender‌شان را در پس‌زمینه دریافت می‌کند
    const females = filtered.filter(a => a.gender === 'female');
    const males   = filtered.filter(a => a.gender !== 'female'); // مرد + نامشخص

    const renderCol = (actors, grid, row, countEl) => {
        if (!row || !grid) return;
        if (actors.length === 0) {
            row.style.display = 'none';
            return;
        }
        row.style.display = 'block';
        if (countEl) countEl.textContent = fmtNum(actors.length);
        grid.innerHTML = '';
        const frag = document.createDocumentFragment();
        actors.forEach(actor => frag.appendChild(renderActorCard(actor, libIndex)));
        grid.appendChild(frag);
    };

    renderCol(females, femaleGrid, femaleRow, femaleCount);
    renderCol(males,   maleGrid,   maleRow,   maleCount);

    // اگر بازیگرانی با gender نامشخص وجود دارند، در پس‌زمینه gender‌شان را دریافت کن
    const needsGender = filtered.filter(a => !a.gender || a.gender === 'unknown');
    if (needsGender.length > 0) {
        _silentGenderFixer(needsGender);
    }
}

// تابع پس‌زمینه‌ای برای دریافت gender بازیگران بدون جنسیت مشخص
// فقط یک بار در طول session اجرا می‌شود و بعد از دریافت، UI را refresh می‌کند
let _genderFixerRunning = false;
async function _silentGenderFixer(actorsWithoutGender) {
    if (_genderFixerRunning) return;
    if (!appSettings.tmdbApiKey?.trim()) return;
    if (!actorsWithoutGender || actorsWithoutGender.length === 0) return;

    _genderFixerRunning = true;
    let anyFixed = false;

    try {
        for (const actor of actorsWithoutGender) {
            if (!actor.tmdbId) continue;
            try {
                const res = await fetch(
                    `https://api.themoviedb.org/3/person/${actor.tmdbId}?api_key=${appSettings.tmdbApiKey.trim()}`
                );
                if (!res.ok) continue;
                const data = await res.json();
                // TMDB: 1=زن، 2=مرد، 0=نامشخص
                const fetchedGender = data.gender === 1 ? 'female' :
                                      data.gender === 2 ? 'male'   : 'unknown';

                if (fetchedGender !== 'unknown' && fetchedGender !== actor.gender) {
                    const updated = _cloneActorRecord(actor);
                    updated.gender = fetchedGender;
                    try {
                        await db.actors.put(updated);
                    } catch (e) {
                        continue;
                    }
                    _replaceActorInRam(updated);
                    anyFixed = true;
                    console.log(`[GenderFixer] ${actor.name}: gender set to ${fetchedGender}`);
                }
            } catch (e) {
                // بی‌صدا — اگر یک بازیگر خطا خورد، بقیه ادامه می‌یابند
            }
            // وقفه کوتاه ۵۰۰ms برای جلوگیری از overload
            await new Promise(r => setTimeout(r, 500));
        }
    } finally {
        _genderFixerRunning = false;
    }

    // اگر هر gender‌ای تغییر کرد، تب بازیگران را refresh کن تا جابجایی درست نمایش داده شود
    if (anyFixed) {
        const activeTab = document.querySelector('.tab-button.active')?.getAttribute('data-tab');
        if (activeTab === 'actors') renderActorsTab();
    }
}

// ساخت کارت بازیگر — نسخه بازطراحی‌شده
function renderActorCard(actor, libIndex) {
    const card = document.createElement('div');
    card.className = 'actor-card';
    card.id = `actor-card-${actor.id}`;

    // === اصلاح باگ ۳: استفاده از سیستم تصویر آفلاین در پوشه جدید ===
    // 🔧 Fix v1.9.5: استفاده از escapeHtml روی data-remote برای مطابقت با اصل ۶ مانیفیست
    const remotePhotoUrl = (actor.photoUrl && actor.photoUrl !== 'N/A') ? escapeHtml(sanitizeUrl(actor.photoUrl)) : '';
    const localActorFileName = actor.tmdbId ? `${actor.tmdbId}.jpg` : `local_actor_${actor.id}.jpg`;
    const localActorPath = escapeHtml(`data/actor-posters/profiles/${localActorFileName}`);
    const fallbackImage = 'data/posters/Without-Poster.jpg';
    
    const photoHtml = `<img class="actor-photo"
         src="${localActorPath}"
         loading="lazy" decoding="async"
         ${remotePhotoUrl ? `data-remote="${remotePhotoUrl}"` : ''}
         onerror="if(this.getAttribute('data-remote')){ this.src=this.getAttribute('data-remote'); this.removeAttribute('data-remote'); } else { this.src='${fallbackImage}'; this.onerror=null; }"
         alt="${escapeHtml(actor.name)}">`;

    const filmography = actor.filmography || [];

    // تطبیق فیلموگرافی با آرشیو — Trash Scope Prevention مطابق مانیفیست اصل ۱۰
    // 🔧 v4.18.10: ایندکس مشترک از renderActorsTab — دیگر برای هر کارت ساخته نمی‌شود (سرعت با ۵۰+ بازیگر)
    const matchIndex = libIndex || _buildLibraryMatchIndex();

    const matchedFilms = filmography.map(film => {
        const normTitle = normalizeString(film.title);
        // 🔧 Fix#18b: اولویت با tmdbId، بعد imdbId، بعد نام+سال (با تلرانس ۱ سال) — ترتیب در _findLibraryMatch
        const found = _findLibraryMatch(film, matchIndex, normTitle);
        const status = found ? (found.status === 'watched' ? 'watched' : 'watchlist') : 'not-in-library';
        return { ...film, libraryStatus: status, libraryItem: found || null };
    });

    const watchedCount   = matchedFilms.filter(f => f.libraryStatus === 'watched').length;
    const watchlistCount = matchedFilms.filter(f => f.libraryStatus === 'watchlist').length;
    const totalCount     = filmography.length;

	// تابع کمکی برای مرتب‌سازی جدیدترین به قدیمی‌ترین درون هر گروه
	const sortByYearDesc = (films) => [...films].sort((a, b) => (b.year || 0) - (a.year || 0));

	// اولویت‌بندی گروه‌ها + مرتب‌سازی زمانی درون هر گروه
	const sortedFilms = [
		...sortByYearDesc(matchedFilms.filter(f => f.libraryStatus === 'watched')),
		...sortByYearDesc(matchedFilms.filter(f => f.libraryStatus === 'watchlist')),
		...sortByYearDesc(matchedFilms.filter(f => f.libraryStatus === 'not-in-library'))
	];

    const filmsHtml = sortedFilms.map(film => {
        let statusClass = '';
        let statusPin = '';
        let clickPart   = '';
        let clickClass  = '';
        let addBtnHtml  = '';

        if (film.libraryStatus === 'watched') {
            statusClass = 'actor-film-watched';
            statusPin = `<span class="actor-film-pin pin-watched" title="تماشا شده"><i class="fas fa-check"></i></span>`;
            // 🔧 Fix: جایگزینی inline onclick با data-action delegation (مانیفیست اصل ۱۹)
            if (film.libraryItem) { clickPart = `data-action="preview-item" data-id="${escapeHtml(String(film.libraryItem.id))}"`; clickClass = ' actor-film-item--clickable'; }
        } else if (film.libraryStatus === 'watchlist') {
            statusClass = 'actor-film-watchlist';
            statusPin = `<span class="actor-film-pin pin-watchlist" title="در لیست تماشا"><i class="fas fa-bookmark"></i></span>`;
            // 🔧 Fix: جایگزینی inline onclick با data-action delegation (مانیفیست اصل ۱۹)
            if (film.libraryItem) { clickPart = `data-action="preview-item" data-id="${escapeHtml(String(film.libraryItem.id))}"`; clickClass = ' actor-film-item--clickable'; }
        } else {
            statusClass = 'actor-film-new';
            // 🆕 v4.6.1: برچسب «ندیده‌ام» حذف شد — کم‌رنگیِ کارت (actor-film-new) کافیه و برای صدها اثر شلوغی می‌ساخت
            // 🔧 Fix v1.9.3: به جای inline onclick، از data-attributes استفاده می‌کنیم
            // تا کاراکترهای خاص در عنوان فیلم JS را خراب نکنند (مانیفیست اصل ۱۹ و باگ‌شناسی #۳۸)
            addBtnHtml = `<button class="actor-film-add-btn js-add-film-btn"
                data-film-title="${escapeHtml(film.title)}"
                data-film-year="${escapeHtml(String(film.year || 0))}"
                data-film-imdbid="${escapeHtml(film.imdbId || '')}"
                data-film-type="${escapeHtml(film.mediaType || 'movie')}"
                title="افزودن به لیست تماشا"><i class="fas fa-plus"></i></button>`;
        }

        const typeIcon = film.mediaType === 'movie'
            ? `<i class="fas fa-film actor-film-type-icon actor-film-type-icon--movie" title="فیلم"></i>`
            : `<i class="fas fa-tv actor-film-type-icon actor-film-type-icon--series" title="سریال"></i>`;

        const imdbScore = Number(film.voteAverage) > 0
            ? `<span class="actor-film-imdb"><i class="fab fa-imdb"></i> ${escapeHtml(Number(film.voteAverage).toFixed(1))}</span>`
            : '';

        // لینک IMDB بدون درخواست اضافه — imdbId از combined_credits
        // 🔧 Fix (چک‌لیست رگرسیون — ممنوعیت inline onclick روی عناصر دینامیک):
        // این لینک داخل یک قالب رندرشونده برای هر فیلم/بازیگر ساخته می‌شود، پس onclick
        // درون‌خطی اینجا دقیقاً همان الگوی ممنوعه‌ی مانیفیست است. data-action="noop" جایگزین
        // آن شده و توسط delegation مرکزی در setupGlobalEventListeners مدیریت می‌شود؛ چون
        // closest('[data-action]') ابتدا خودِ این <a> را پیدا می‌کند، کلیک روی آن هرگز به
        // data-action="preview-item" والدش نمی‌رسد (نیازی به stopPropagation دستی هم نیست،
        // ولی برای ایمنی بیشتر در همان case مرکزی هم اعمال می‌شود).
        const imdbLinkHtml = film.imdbId
            ? `<a href="${escapeHtml(`https://www.imdb.com/title/${film.imdbId}/`)}" target="_blank" rel="noopener noreferrer"
                  class="actor-film-imdb-link" title="مشاهده در IMDB" data-action="noop" draggable="false">
                  <i class="fab fa-imdb"></i>
               </a>`
            : '';

        const charText = film.character ? escapeHtml(film.character) : ''; // 🆕 v4.6.1: بدون بریدن در ۴۰ کاراکتر — CSS دو خط نشان می‌دهد و title کامل را

        // === اصلاح باگ ۳ برای پوسترهای فیلموگرافی بازیگر (پوشه مجزا) ===
        // 🔧 Fix v1.9.5: اعمال escapeHtml برای جلوگیری از XSS روی data-remote (مانیفیست اصل ۶)
        const rawRemoteFilmPoster = (film.posterPath && film.posterPath !== 'N/A') ? sanitizeUrl(film.posterPath) : '';
        const remoteFilmPoster = rawRemoteFilmPoster ? escapeHtml(rawRemoteFilmPoster) : '';
        // 🔧 Fix (ناهماهنگی JS ↔ poster_app.py): وقتی film.tmdbId موجود نیست، poster_app.py
        // نام فایل را با هش MD5 عنوان می‌سازد (film_{hash}.jpg)، درحالی‌که این خط قبلاً
        // نام «local_film_undefined.jpg» می‌ساخت که هرگز با فایل واقعی روی دیسک یکی نمی‌شد
        // (چون film اینجا هیچ‌وقت فیلد id ندارد). به‌جای حدس زدن نامی که تضمینی برای تطابق
        // ندارد، در این حالت اصلاً تلاش برای پوستر لوکال نمی‌کنیم و مستقیم سراغ URL ریموت
        // می‌رویم؛ منطق «Universal Fallback Image» (اصل ۶ مانیفست) همچنان از data-remote
        // استفاده می‌کند، فقط بدون یک درخواست ۴۰۴ اضافه و بی‌فایده به مسیر لوکال.
        const localFilmPath = escapeHtml(film.tmdbId
            ? `data/actor-posters/movie-posters/${film.tmdbId}.jpg`
            : (rawRemoteFilmPoster || fallbackImage));

        const filmPosterHtml = `<img class="actor-film-poster"
                 src="${localFilmPath}"
                 ${(film.tmdbId && remoteFilmPoster) ? `data-remote="${remoteFilmPoster}"` : ''}
                 onerror="if(this.getAttribute('data-remote')){ this.src=this.getAttribute('data-remote'); this.removeAttribute('data-remote'); } else { this.src='${fallbackImage}'; this.onerror=null; }"
                 alt="${escapeHtml(film.title)}" loading="lazy" decoding="async" draggable="false">`;

        return `<div class="actor-film-item ${statusClass}${clickClass}" ${clickPart}>
            <div class="actor-film-poster-wrap">
                ${filmPosterHtml}
                ${statusPin}
                <div class="actor-film-overlay-icons">
                    ${imdbLinkHtml}
                    ${addBtnHtml}
                </div>
            </div>
            <div class="actor-film-info">
                <div class="actor-film-title" title="${escapeHtml(film.title)}">${escapeHtml(film.title)}</div>
                <div class="actor-film-meta">
                    ${typeIcon}
                    <span class="actor-film-year">${escapeHtml(String(film.year || '---'))}</span>
                    ${imdbScore}
                </div>
                ${charText ? `<div class="actor-film-character" title="نقش: ${escapeHtml(film.character)}"><i class="fas fa-mask actor-film-mask"></i>${charText}</div>` : ''}
            </div>
        </div>`;
    }).join('');

    // لینک IMDB پروفایل بازیگر — 🆕 v4.6.1: قبلاً نوار زردِ تمام‌عرض بود؛ حالا چیپِ کوچک زیر نام
    const imdbProfileLink = actor.imdbId
        ? `<a href="${escapeHtml(`https://www.imdb.com/name/${actor.imdbId}/`)}" target="_blank" rel="noopener noreferrer"
              class="imdb-badge-link" title="صفحه IMDB بازیگر" draggable="false">
              <i class="fab fa-imdb"></i> IMDB
           </a>`
        : '';

    // 🆕 v4.6.1: سهم دیده‌شده/لیست‌تماشا از کل فیلموگرافی — totalCount صفر باشد NaN نمی‌شود؛ مقدار کوچکِ غیرصفر حداقل ۱٪ دیده می‌شود
    const pct = (n) => (totalCount > 0 && n > 0) ? Math.max(1, Math.round((n / totalCount) * 100)) : 0;
    const watchedPct   = pct(watchedCount);
    const watchlistPct = pct(watchlistCount);

    card.innerHTML = `
        <div class="actor-card-header">
            ${photoHtml}
            <div class="actor-card-meta">
                <div class="actor-card-top">
                    <div class="actor-title-block">
                        <div class="actor-name" title="${escapeHtml(actor.name)}">${escapeHtml(actor.name)}</div>
                        ${imdbProfileLink}
                    </div>
                    <div class="actor-card-actions">
                        <!-- 🔧 Fix#13: جایگزینی inline onclick با data-action delegation (مانیفیست اصل ۱۹ و باگ‌شناسی #۳۸) -->
                        <button type="button" class="act actor-action-btn"
                                data-action="refresh-actor"
                                data-id="${escapeHtml(String(actor.id))}"
                                title="بروزرسانی فیلموگرافی" aria-label="بروزرسانی فیلموگرافی"><i class="fas fa-sync-alt"></i></button>
                        <button type="button" class="act act--danger actor-action-btn"
                                data-action="delete-actor"
                                data-id="${escapeHtml(String(actor.id))}"
                                title="حذف از لیست" aria-label="حذف از لیست"><i class="fas fa-times"></i></button>
                    </div>
                </div>
                <div class="actor-stats-grid">
                    <div class="actor-stat chip-watched" title="تماشا شده"><b>${watchedCount}</b><span>دیده‌شده</span></div>
                    <div class="actor-stat chip-watchlist" title="در لیست تماشا"><b>${watchlistCount}</b><span>لیست تماشا</span></div>
                    <div class="actor-stat chip-total" title="کل فیلموگرافی"><b>${totalCount}</b><span>کل آثار</span></div>
                </div>
                <div class="actor-progress" title="${watchedPct}٪ دیده‌شده · ${watchlistPct}٪ در لیست تماشا">
                    <div class="actor-progress-bar"><i class="seg-watched" style="width:${watchedPct}%"></i><i class="seg-watchlist" style="width:${watchlistPct}%"></i></div>
                    <span class="actor-progress-text">${watchedPct}٪ دیده‌شده</span>
                </div>
            </div>
        </div>
        <div class="actor-films-grid">${filmsHtml}</div>
    `;

    return card;
}

// افزودن فیلم/سریال از کارت بازیگر به لیست تماشا
window.addFilmFromActorCard = async (title, year, imdbId, mediaType) => {
    if (!title) return false;

    // Trash Scope Prevention — بررسی تکراری فقط در آیتم‌های فعال
    const activeLibrary = mediaLibrary.filter(m => !m.isTrashed);
    const normQ = normalizeString(title);
    const alreadyExists = activeLibrary.find(m => {
        if (imdbId && m.imdbID === imdbId) return true;
        return normalizeString(m.title) === normQ && (!year || !m.year || Math.abs(parseInt(m.year) - year) <= 1);
    });

    if (alreadyExists) {
        showToast(`«${title}» از قبل در آرشیو شما وجود دارد.`, { type: 'info' });
        return false;
    }

    const newItem = {
        title,
        year: year || '',
        type: mediaType === 'tv' ? 'series' : 'movie',
        status: 'watchlist',
        imdbID: imdbId || '',
        imdbLink: imdbId ? `https://www.imdb.com/title/${imdbId}/` : '',
        genres: [],
        myRating: null,
        imdbRating: null,
        posterUrl: '',
        director: '',
        actors: '',
        notes: '',
        runtime: 0,
        country: '',
        collectionIds: [], // 🔧 Fix#11: فیلد حیاتی برای نمایه Dexie — قبلاً فراموش شده بود
        dateAdded: new Date().toISOString(),
        isTrashed: false
    };

    // skipRefresh=true چون خودمان renderActorsTab را صدا می‌زنیم
    const saved = await saveData(newItem, false, true);
    if (!saved) return false;
    showToast(`«${title}» به لیست تماشا اضافه شد.`, { type: 'success' });
    // رندر مجدد تا وضعیت در کارت‌های بازیگر آپدیت شود
    renderActorsTab();
    return true;
};

// رفرش دستی فیلموگرافی یک بازیگر (با Polite Delay مطابق مانیفیست اصل ۵)
window.refreshActorData = async (actorId) => {
    const actor = actorsLibrary.find(a => a.id === actorId);
    if (!actor) return false;

    if (!appSettings.tmdbApiKey) {
        showToast('کلید TMDB در تنظیمات وارد نشده است.', { type: 'warning' });
        return false;
    }

    lockUI(`در حال بروزرسانی اطلاعات «${actor.name}»...`);
    try {
        // Polite Delay مطابق مانیفست اصل ۵ (قبل از اولین درخواست)
        await new Promise(r => setTimeout(r, 1000));

        // 🔧 v4.17.2 (باگ ۱۷): پشت‌سرهم با وقفهٔ ۱ ثانیه (بند ۵ منشور) — قبلاً Promise.all هر دو را هم‌زمان می‌فرستاد
        const { details, filmography } = await fetchActorFullData(actor.tmdbId);

        // 🔧 Fix (مانیفیست اصل #۱۳ — Atomic RAM Mutation Pattern):
        // همه‌ی مقادیر جدید ابتدا در کپی جمع‌آوری و فقط بعد از موفقیت Dexie در RAM جایگزین می‌شوند.
        const updated = _cloneActorRecord(actor);
        Object.assign(updated, {
            filmography:    filmography,
            photoUrl:       details.photoUrl,
            gender:         details.gender,
            biography:      details.biography,
            birthday:       details.birthday,
            placeOfBirth:   details.placeOfBirth,
            imdbId:         details.imdbId,
            lastRefreshed:  new Date().toISOString()
        });

        // ذخیره در Dexie، سپس RAM
        await db.actors.put(updated);
        _replaceActorInRam(updated);

        showToast(`فیلموگرافی «${updated.name}» بروز شد.`, { type: 'success' });
        renderActorsTab();
        return true;

    } catch (err) {
        _reportWriteFailure(err, `refreshActorData:${actorId}`, 'خطا در بروزرسانی. دوباره تلاش کنید.');
        return false;
    } finally {
        unlockUI();
    }
};

// حذف بازیگر از لیست
window.deleteActor = async (actorId) => {
    const actor = actorsLibrary.find(a => a.id === actorId);
    if (!actor) return false;

    const confirmed = await showCustomConfirm(
        `آیا می‌خواهید «${actor.name}» را از لیست ستاره‌های مورد علاقه حذف کنید؟`,
        'حذف بازیگر'
    );

    if (!confirmed) return false;

    try {
        await db.actors.delete(actorId);
    } catch (e) {
        _reportWriteFailure(e, 'deleteActor', 'خطا در حذف بازیگر از لیست.');
        return false;
    }
    actorsLibrary = actorsLibrary.filter(a => a.id !== actorId);

    showToast(`«${actor.name}» از لیست حذف شد.`, { type: 'info' });
    renderActorsTab();
    return true;
};

// ===== 23. پنل Error Boundary (Error boundary panel) =====
// ============================================================
// 🛡️ ERROR BOUNDARY PANEL — UI Logic
// تمام منطق نمایش پنل، فیلتر و کپی اینجاست.
// window.EB (engine) در index.html قبل از همه چیز لود شده.
// ============================================================

let _ebCurrentFilter = 'all'; // فیلتر فعال

// ── باز کردن پنل ─────────────────────────────────────────
window.openErrorBoundaryPanel = function() {
    openOverlay('ebPanel');
    _ebBindList();
    ebRender();
};

// ── بستن پنل ──────────────────────────────────────────────
window.closeErrorBoundaryPanel = function() {
    closeOverlay('ebPanel');
};

// ── اعمال فیلتر ──────────────────────────────────────────
window.ebApplyFilter = function(filter, btn) {
    _ebCurrentFilter = filter;
    document.querySelectorAll('.eb-filter-btn').forEach(b => b.classList.toggle('active', b === btn || (!btn && b.dataset.ebfilter === filter)));
    ebRender();
};

// 🆕 v4.9.0: نوع نمایشیِ هر خطا (خطای شبکه با isNetwork یا kind=network) و برچسب تب‌ها
const _EB_KINDS = {
    runtime: { label: 'Runtime', icon: 'fa-bug', cls: 'bad' },
    promise: { label: 'Promise', icon: 'fa-hourglass-half', cls: 'warn' },
    manual:  { label: 'دستی', icon: 'fa-hand-paper', cls: 'info' },
    network: { label: 'شبکه', icon: 'fa-wifi', cls: 'net' },
    console: { label: 'کنسول', icon: 'fa-terminal', cls: 'con' }, // 🆕 v4.10.0: console.error
    unknown: { label: 'نامشخص', icon: 'fa-question', cls: 'info' }
};
const _EB_TABS = { watched: 'آرشیو تماشا شده', watchlist: 'لیست تماشا', collections: 'کالکشن‌ها', actors: 'ستاره‌های مورد علاقه', stats: 'آمار و گزارش', settings: 'تنظیمات', trash: 'سطل آشغال' };
const _ebIsNet = (l) => !!l.isNetwork || l.kind === 'network';
const _ebKindOf = (l) => _ebIsNet(l) ? 'network' : (_EB_KINDS[l.kind] ? l.kind : 'unknown');
let _ebEntries = []; // ورودی‌های فعلیِ لیست (بعد از فیلتر/گروه‌بندی) برای دکمه‌ی «کپی این خطا»

// delegation روی لیست (یک‌بار): باز/بسته‌کردن کارت، کپی یک خطا، بازنشانی فیلترها
function _ebBindList() {
    const list = document.getElementById('eb-log-list');
    if (!list || list._ebBound) return;
    list._ebBound = true;
    list.addEventListener('click', (e) => {
        const act = e.target.closest('[data-eb-action]');
        if (!act) return;
        const card = act.closest('.eb-card');
        const a = act.dataset.ebAction;
        if (a === 'toggle' && card) card.classList.toggle('expanded');
        else if (a === 'copy-one' && card) _ebCopyEntry(parseInt(card.dataset.i));
        else if (a === 'reset-filters') {
            const s = document.getElementById('eb-search'); if (s) s.value = '';
            ebApplyFilter('all', document.querySelector('.eb-filter-btn[data-ebfilter="all"]'));
        }
    });
}

async function _ebCopyEntry(i) {
    const e = _ebEntries[i];
    if (!e) return;
    const text = JSON.stringify({
        occurrences: e.count, firstSeen: e.first.ts, lastSeen: e.last.ts,
        appVersion: typeof APP_VERSION !== 'undefined' ? APP_VERSION : 'unknown', log: e.last
    }, null, 2);
    try { await navigator.clipboard.writeText(text); }
    catch (err) {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); } catch (e2) { /* بی‌صدا */ }
        ta.remove();
    }
    showToast('این خطا کپی شد.', { type: 'success' });
}

// ── رندر اصلی لیست لاگ‌ها ────────────────────────────────
window.ebRender = function() {
    if (!window.EB) return;
    const all = window.EB.getLogs();

    // شمارنده‌ها (مستقل از فیلتر)
    const counts = { all: all.length, runtime: 0, promise: 0, manual: 0, network: 0, console: 0, unknown: 0 };
    all.forEach(l => { counts[_ebKindOf(l)]++; });
    const realCount = all.length - counts.network;
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('eb-panel-count', fmtNum(all.length));
    setTxt('eb-real-count', fmtNum(realCount));
    setTxt('eb-net-count', fmtNum(counts.network));
    document.querySelectorAll('.eb-filter-btn').forEach(b => {
        const el = b.querySelector('.eb-fcount');
        if (el) el.textContent = fmtNum(counts[b.dataset.ebfilter] || 0);
    });
    const hint = document.getElementById('eb-hint');
    if (hint) hint.hidden = !(counts.network > 0 && realCount === 0);

    // فیلترها: نوع + مخفی‌کردن شبکه + جستجو
    const q = (document.getElementById('eb-search')?.value || '').trim().toLowerCase();
    const hideNet = !!document.getElementById('eb-hide-network')?.checked;
    const group = document.getElementById('eb-group')?.checked !== false;
    const logs = all.filter(l => {
        const k = _ebKindOf(l);
        if (_ebCurrentFilter !== 'all' && k !== _ebCurrentFilter) return false;
        if (hideNet && k === 'network') return false;
        if (q && !`${l.message || ''} ${l.source || ''} ${_EB_TABS[l.tab] || ''}`.toLowerCase().includes(q)) return false;
        return true;
    });

    // گروه‌بندیِ خطاهای تکراری (همان نوع + پیام + منبع + خط) — جدیدترین اول
    if (group) {
        const map = new Map();
        logs.forEach(l => {
            const key = [_ebKindOf(l), l.message, l.source, l.lineno].join('|');
            const g = map.get(key);
            if (g) { g.count++; if (l.ts > g.last.ts) g.last = l; if (l.ts < g.first.ts) g.first = l; }
            else map.set(key, { count: 1, first: l, last: l });
        });
        _ebEntries = [...map.values()].sort((a, b) => (a.last.ts < b.last.ts ? 1 : -1));
    } else {
        _ebEntries = [...logs].reverse().map(l => ({ count: 1, first: l, last: l }));
    }

    setTxt('eb-footer-info', `کل: ${fmtNum(all.length)} · خطای واقعی: ${fmtNum(realCount)} · شبکه: ${fmtNum(counts.network)} · نمایش: ${fmtNum(_ebEntries.length)}${group && _ebEntries.length !== logs.length ? ' (گروه‌بندی‌شده)' : ''}`);

    const list = document.getElementById('eb-log-list');
    if (!list) return;
    if (_ebEntries.length === 0) {
        list.innerHTML = all.length === 0
            ? emptyStateHtml('check-circle', 'هیچ خطایی ثبت نشده است', 'هر خطای زمان اجرا، شبکه یا بروزرسانی که رخ بدهد اینجا نشان داده می‌شود.', { ok: true })
            : emptyStateHtml('filter', 'موردی با این فیلتر پیدا نشد', '', { actionHtml: '<button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" data-eb-action="reset-filters">نمایش همه</button>' });
        return;
    }

    const shortFmt = { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' };
    list.innerHTML = _ebEntries.map((e, i) => {
        const log = e.last;
        const meta = _EB_KINDS[_ebKindOf(log)];
        const when = e.count > 1
            ? `${fmtDate(e.first.ts, shortFmt)} تا ${fmtDate(e.last.ts, shortFmt)}`
            : fmtDate(log.ts, { ...shortFmt, second: '2-digit' });
        const source = log.source ? log.source.replace(/.*\//, '').split('?')[0].slice(0, 40) : '';
        const tabName = _EB_TABS[log.tab] || '';
        return `<article class="eb-card eb-card--${meta.cls}" data-i="${i}">
            <div class="eb-card-main" data-eb-action="toggle">
                <span class="eb-kind"><i class="fas ${meta.icon}"></i> ${meta.label}</span>
                <div class="eb-msg" dir="auto">${escapeHtml(log.message || '(بدون پیام)')}</div>
                ${e.count > 1 ? `<span class="eb-times" title="تعداد تکرار">×${fmtNum(e.count)}</span>` : ''}
                <i class="fas fa-chevron-down eb-chev"></i>
            </div>
            <div class="eb-meta">
                <span><i class="fas fa-clock"></i> ${when}</span>
                ${tabName ? `<span><i class="fas fa-columns"></i> ${escapeHtml(tabName)}</span>` : ''}
                ${source ? `<span><i class="fas fa-file-code"></i> ${escapeHtml(source)}${log.lineno ? ':' + log.lineno : ''}</span>` : ''}
                ${log.online === false ? '<span class="eb-off"><i class="fas fa-ban"></i> آفلاین</span>' : ''}
                ${log.appVersion ? `<span><i class="fas fa-tag"></i> v${escapeHtml(String(log.appVersion))}</span>` : ''}
            </div>
            <div class="eb-detail">
                ${log.stack ? `<pre class="eb-stack">${escapeHtml(log.stack)}</pre>` : '<div class="eb-nostack">این مورد stack ندارد (ثبت دستی یا خطای شبکه).</div>'}
                <div class="eb-card-actions"><button type="button" class="ui-btn ui-btn--ghost ui-btn--sm" data-eb-action="copy-one"><i class="fas fa-copy"></i> کپی این خطا</button></div>
            </div>
        </article>`;
    }).join('');
};

// ── کپی JSON برای Claude ──────────────────────────────────
window.ebCopyForClaude = function() {
    if (!window.EB) return;

    const logs = window.EB.getLogs();
    const hideNetwork = document.getElementById('eb-hide-network')?.checked;
    const toExport = hideNetwork ? logs.filter(l => !l.isNetwork) : logs;

    const payload = {
        exportedAt    : new Date().toISOString(),
        appVersion    : typeof APP_VERSION !== 'undefined' ? APP_VERSION : 'unknown',
        totalLogs     : logs.length,
        exportedLogs  : toExport.length,
        userAgent     : navigator.userAgent,
        logs          : toExport
    };

    const jsonStr = JSON.stringify(payload, null, 2);

    navigator.clipboard.writeText(jsonStr).then(() => {
        // flash موفقیت
        const flash = document.createElement('div');
        flash.className = 'eb-copy-flash';
        flash.innerHTML = '<i class="fas fa-check-circle"></i> ' + toExport.length + ' خطا در clipboard کپی شد — پیست کنید برای Claude';
        document.body.appendChild(flash);
        setTimeout(() => flash.remove(), 3000);
    }).catch(() => {
        // fallback — باز کردن textarea
        const ta = document.createElement('textarea');
        ta.value = jsonStr;
        ta.style.cssText = 'position:fixed;top:10px;left:10px;width:80%;height:80%;z-index:99999;font-family:monospace;font-size:0.8rem;';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        setTimeout(() => ta.remove(), 5000);
        showToast('متن در textarea نشان داده شد — Ctrl+A, Ctrl+C', { type: 'info' });
    });
};

// ── پاک کردن همه لاگ‌ها ──────────────────────────────────
window.ebClearAll = async function() {
    if (!window.EB) return;
    const confirmed = await showCustomConfirm(
        'آیا مطمئن هستید که می‌خواهید تمام لاگ‌های خطا را پاک کنید؟\nاین عملیات قابل بازگشت نیست.',
        'پاک کردن لاگ‌ها'
    );
    if (!confirmed) return;
    window.EB.clearLogs();
    ebRender();
    showToast('تمام لاگ‌های خطا پاک شدند.', { type: 'success' });
};