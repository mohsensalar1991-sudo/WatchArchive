#!/usr/bin/env node
// ================================================================
// WatchArchive — tests/run-tests.mjs
// ساختار فایل بر اساس بخش‌ها: هر بخش با سربرگ «// ===== N. عنوان =====» شروع می‌شود
// و در فهرست مطالب زیر آمده؛ تست تازه فقط داخل بخش خودش نوشته می‌شود.
// ================================================================
//
// TOC
// 1. سربرگ و ورودی‌ها (Header & imports)
// 2. استاب DOM (DOM stub)
// 3. استاب Dexie (Dexie stub)
// 4. ساخت context و لود core.js (Context & core.js load)
// 5. کمکی‌های تست (Test helpers)
// 6. تست‌های ایمپورت و صف تماشا (Import & watch queue tests)
// 7. تست‌های v4.17.2 — بازیگر (Actor tests)
// 8. تست‌های v4.17.3 — نشان IMDb، ارقام، نسخه، poster_app (v4.17.3 tests)
// 9. تست‌های v4.17.4 — ریست ایمپورت، تنظیمات، امتیاز، throttle، Escape (v4.17.4 tests)
// 10. تست‌های v4.17.5 — دکمهٔ × مودال تصویر (v4.17.5 test)
// 11. تست‌های v4.17.6 — ترتیب دکمهٔ بمب در هدر (v4.17.6 test)
// 12. تست‌های v4.18.0 — تکمیل یکپارچه‌سازی (v4.18.0 tests)
// 13. تست‌های v4.18.1 — مرتب‌سازی style.css (v4.18.1 test)
// 14. تست‌های v4.18.2 — مرتب‌سازی ui.js (v4.18.2 tests)
// 15. تست‌های v4.18.3 — جای بلوک‌های ui.js (v4.18.3 test)
// 16. تست‌های v4.18.4 — مرتب‌سازی core.js (v4.18.4 tests)
// 17. تست‌های v4.18.5 — جای بلوک‌های core.js (v4.18.5 test)
// 18. تست‌های v4.18.6 — مرتب‌سازی index.html (v4.18.6 tests)
// 19. تست‌های v4.18.7 — مرتب‌سازی poster_app.py (v4.18.7 tests)
// 20. تست‌های v4.18.9 — حذف کد مرده hexToRgba (Dead code removal)
// 21. تست‌های v4.18.10 — سرعت تب بازیگران (Actors tab performance)
// 22. تست‌های بروزرسانی پس‌زمینه (Background update tests)
// 23. اجرای تست‌ها و خلاصه (Run & summary)
// TOC

// ===== 1. سربرگ و ورودی‌ها (Header & imports) =====
// ============================================================
// tests/run-tests.mjs — هارنس تست Node برای WatchArchive
//
// core.js واقعی را با استاب‌های DOM / Dexie / localStorage در یک vm اجرا می‌کند
// (بدون مرورگر — فقط منطق). UI واقعی و Dexie واقعی همان چک‌لیست رگرسیون دستی
// روی Windows است.
//
// هدف این فایل (نسخهٔ قبل از v4.17.0): نشان دادن قطعی دو باگ ایمپورت:
//   • باگ ۱۲: تشخیص تکراری در ایمپورت O(n²) با normalizeString در هر مقایسه
//   • باگ ۱۳: push شدن آرایه‌های RAM داخل db.transaction (ناهمگامی در صورت rollback)
// روی کد فعلی این تست‌ها باید FAIL شوند؛ بعد از v4.17.0 باید PASS شوند.
// و برای v4.17.1 (باگ ۱۴): صف تماشا در بک‌آپ باید با نگاشت شناسهٔ آیتم‌ها برگردد
// (جایگزینی: نگاشت کامل؛ ادغام: تکراری→موجود، تازه→جدید، بدون تکرار).
// و برای v4.17.2 (باگ ۱۷): درخواست‌های TMDB بازیگر باید پشت‌سرهم با وقفهٔ ~۱ ثانیه باشند
// (نه Promise.all موازی — بند ۵ منشور)؛ هر سه مسیر از fetchActorFullData مشترک استفاده می‌کنند.
// و برای v4.17.3: باگ ۱۵ (نشان IMDb بدون لینک خالی)، ارقام جامانده با fmtNum، کامنت نسخهٔ فایل‌ها،
// و سه نکتهٔ poster_app.py (چک‌باکس‌های فرزند، خواندن Tk var در Main Thread، حجم/Content-Type).
// و برای v4.17.4: ریست input.value در importData، ذخیرهٔ مستقل saveBehaviorSettings،
// هلپر مشترک امتیاز IMDb (Zero Display Rule) برای رادارها، throttle پیشرفت در poster_app.py،
// و Escape برای بستن بالاترین overlay باز (closeTopOverlay).
// و برای v4.17.5/v4.17.6: دکمهٔ × مودال تصویر (onclick مثل بقیهٔ مودال‌ها) و ترتیب دکمه‌های هدر
// (بمب «پاک کردن کل دیتابیس» آخرِ سمت چپ، با divider، جدا از بک‌آپ/بازیابی).
// ============================================================

import { readFileSync } from 'node:fs';
import { fileURLToPath, URL as NodeURL } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const coreSrc = readFileSync(path.join(rootDir, 'core.js'), 'utf8');

// ===== 2. استاب DOM (DOM stub) =====
// ── DOM استاب ──────────────────────────────────────────────
function makeEl() {
  const attrs = {};
  return {
    style: {},
    dataset: {},
    innerHTML: '',
    textContent: '',
    value: '',
    checked: false,
    hidden: false,
    children: [],
    classList: {
      _set: new Set(),
      add(...c) { c.forEach(x => this._set.add(x)); },
      remove(...c) { c.forEach(x => this._set.delete(x)); },
      toggle(c, force) {
        const on = force === undefined ? !this._set.has(c) : !!force;
        if (on) this._set.add(c); else this._set.delete(c);
        return on;
      },
      contains(c) { return this._set.has(c); }
    },
    addEventListener() {},
    removeEventListener() {},
    appendChild(child) { this.children.push(child); return child; },
    insertAdjacentHTML() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getAttribute(n) { return attrs[n] ?? null; },
    setAttribute(n, v) { attrs[n] = String(v); },
    focus() {},
    click() {},
    remove() {},
    replaceWith() {}
  };
}

function makeDocument() {
  const els = new Map();
  const listeners = new Map();
  return {
    getElementById(id) {
      if (!els.has(id)) els.set(id, makeEl());
      return els.get(id);
    },
    querySelector(sel) {
      if (String(sel).includes('.tab-button.active')) {
        const e = makeEl();
        e.getAttribute = (n) => (n === 'data-tab' ? 'watched' : null);
        return e;
      }
      return makeEl();
    },
    querySelectorAll() { return []; },
    createElement() { return makeEl(); },
    createDocumentFragment() { return makeEl(); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    _dispatch(type, event = {}) {
      (listeners.get(type) || []).slice().forEach(fn => fn(event));
    },
    _listeners: listeners,
    body: makeEl(),
    documentElement: makeEl()
  };
}

// ===== 3. استاب Dexie (Dexie stub) =====
// ── Dexie استاب (در حافظه، با rollback تراکنش) ──────────────
function createFakeDexie() {
  const tables = { media: [], collections: [], actors: [], updateLogs: [], settings: [] };
  const seq = { media: 0, collections: 0, actors: 0, updateLogs: 0 };
  const control = {
    failMediaAddAt: Infinity,
    mediaAddCalls: 0,
    failMediaPut: false,
    failMediaBulkPut: false,
    failMediaClear: false
  };

  const makeTable = (name) => ({
    toArray: async () => tables[name].map(x => ({ ...x })),
    add: async (obj) => {
      if (name === 'media') {
        control.mediaAddCalls++;
        if (control.mediaAddCalls === control.failMediaAddAt) throw new Error('simulated media.add failure');
      }
      if (name === 'settings') {
        tables.settings.push({ ...obj });
        return obj.key;
      }
      const id = ++seq[name];
      tables[name].push({ ...obj, id });
      return id;
    },
    put: async (obj) => {
      if (name === 'media' && control.failMediaPut) throw new Error('simulated media.put failure');
      const keyField = name === 'settings' ? 'key' : 'id';
      const i = tables[name].findIndex(x => x[keyField] === obj[keyField]);
      if (i >= 0) tables[name][i] = { ...obj }; else tables[name].push({ ...obj });
      return obj[keyField];
    },
    delete: async (id) => {
      const i = tables[name].findIndex(x => (name === 'settings' ? x.key === id : x.id === id));
      if (i >= 0) tables[name].splice(i, 1);
    },
    clear: async () => {
      if (name === 'media' && control.failMediaClear) throw new Error('simulated media.clear failure');
      tables[name] = [];
    },
    bulkDelete: async (ids) => {
      const set = new Set(ids);
      tables[name] = tables[name].filter(x => !set.has(x.id));
    },
    bulkPut: async (arr) => {
      if (name === 'media' && control.failMediaBulkPut) throw new Error('simulated media.bulkPut failure');
      for (const obj of arr) {
        const i = tables[name].findIndex(x => x.id === obj.id);
        if (i >= 0) tables[name][i] = { ...obj }; else tables[name].push({ ...obj });
      }
    },
    orderBy: () => {
      const reversed = () => tables[name].slice().reverse();
      return {
        reverse: () => ({
          limit: (n) => ({ toArray: async () => reversed().slice(0, n) }),
          toArray: async () => reversed()
        })
      };
    },
    where: () => ({ below: () => ({ delete: async () => 0 }) }),
    get: async () => undefined
  });

  const db = {
    version: () => db,
    stores: () => db,
    media: makeTable('media'),
    collections: makeTable('collections'),
    actors: makeTable('actors'),
    updateLogs: makeTable('updateLogs'),
    settings: makeTable('settings'),
    transaction: async (...args) => {
      const fn = args[args.length - 1];
      const snapshot = {};
      for (const k of Object.keys(tables)) snapshot[k] = tables[k].map(x => ({ ...x }));
      try {
        await fn();
      } catch (e) {
        for (const k of Object.keys(tables)) tables[k] = snapshot[k];
        throw e;
      }
    }
  };

  return { db, tables, control };
}

// ===== 4. ساخت context و لود core.js (Context & core.js load) =====
// ── ساخت context و لود core.js ─────────────────────────────
const fake = createFakeDexie();
const storageMap = new Map();
const TestURL = class extends NodeURL {};
TestURL.createObjectURL = () => 'blob:test';
TestURL.revokeObjectURL = () => {};
const sandbox = {
  console,
  setTimeout, clearTimeout, setInterval, clearInterval,
  Promise, JSON, Math, Date, Intl,
  document: makeDocument(),
  localStorage: {
    getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
    setItem: (k, v) => storageMap.set(k, String(v)),
    removeItem: (k) => storageMap.delete(k)
  },
  navigator: { onLine: true, userAgent: 'watcharchive-test-harness' },
  Dexie: function FakeDexie() { return fake.db; },
  fetch: async () => { throw new Error('fetch is not stubbed in tests'); },
  URL: TestURL,
  Blob: class FakeBlob { constructor() {} },
  alert: () => {}, confirm: () => true, prompt: () => null,
  addEventListener: () => {},
  location: { reload: () => {}, hash: '', pathname: '/', origin: 'http://localhost' }
};
sandbox.window = sandbox;

const ctx = vm.createContext(sandbox);
vm.runInContext(coreSrc, ctx, { filename: 'core.js' });

const run = (code) => vm.runInContext(code, ctx);

if (typeof sandbox.executeImport !== 'function') {
  console.error('executeImport در core.js پیدا نشد — هارنس نمی‌تواند ادامه دهد.');
  process.exit(1);
}

// استاب‌های UI بعد از لود core.js — تست فقط منطق executeImport را می‌سنجد
run(`
  globalThis.showToast = () => {};
  globalThis.loadData = async () => {};
  globalThis.loadActorsData = async () => {};
  globalThis.loadCollectionsData = async () => {};
  globalThis.loadCollectionsList = () => {};
  globalThis.sortLibrary = () => {};
  globalThis.refreshCurrentTab = () => {};
  // 🔧 v4.18.0: executeImport حالا loadingOverlay را از موتور overlay (ui.js) باز/بسته می‌کند —
  // ui.js در هارنس لود نمی‌شود، پس openOverlay/closeOverlay مثل بقیهٔ استاب‌ها لازم‌اند.
  globalThis.openOverlay = () => {};
  globalThis.closeOverlay = () => {};
`);

// ── کمکی‌ها ───────────────────────────────────────────────
// ===== 5. کمکی‌های تست (Test helpers) =====
function resetState() {
  run('mediaLibrary = []; collectionsLibrary = []; actorsLibrary = []; updateLogsCache = []; currentCollectionId = null; appSettings.watchQueue = [];');
  fake.tables.media = [];
  fake.tables.collections = [];
  fake.tables.actors = [];
  fake.tables.updateLogs = [];
  fake.tables.settings = [];
  storageMap.delete('mediaArchiveSettings');
  storageMap.delete('lastActorUpdateDate');
  fake.control.failMediaAddAt = Infinity;
  fake.control.mediaAddCalls = 0;
  fake.control.failMediaPut = false;
  fake.control.failMediaBulkPut = false;
  fake.control.failMediaClear = false;
}

function state() {
  return JSON.parse(run(`JSON.stringify({
    mediaLen: mediaLibrary.length,
    colLen: collectionsLibrary.length,
    actorLen: actorsLibrary.length,
    colId: collectionsLibrary[0] ? collectionsLibrary[0].id : null,
    firstColIds: mediaLibrary[0] && Array.isArray(mediaLibrary[0].collectionIds) ? mediaLibrary[0].collectionIds : null,
    lastColIds: mediaLibrary.length && Array.isArray(mediaLibrary[mediaLibrary.length - 1].collectionIds) ? mediaLibrary[mediaLibrary.length - 1].collectionIds : null
  })`));
}

function queueState() {
  return JSON.parse(run(`JSON.stringify({
    queue: appSettings.watchQueue,
    ids: mediaLibrary.map(m => ({ id: m.id, imdbID: m.imdbID }))
  })`));
}

function storedQueue() {
  const raw = storageMap.get('mediaArchiveSettings');
  return raw ? JSON.parse(raw).watchQueue : null;
}

function makeMedia(i, extra = {}) {
  return {
    title: `Movie ${i}`, year: 2000 + (i % 20), type: i % 2 ? 'movie' : 'series',
    status: 'watched', imdbID: `tt${100000 + i}`, imdbLink: '', genres: [], myRating: null,
    imdbRating: null, posterUrl: '', director: '', actors: '', notes: '', runtime: 0, country: '',
    collectionIds: [], dateAdded: new Date().toISOString(), isTrashed: false, ...extra
  };
}

function makeActor(id, tmdbId) {
  return {
    tmdbId, name: `Actor ${id}`, photoUrl: '', gender: 'male', biography: '', birthday: '',
    placeOfBirth: '', imdbId: '', filmography: [],
    addedDate: new Date().toISOString(), lastRefreshed: new Date().toISOString()
  };
}

// ===== 6. تست‌های ایمپورت و صف تماشا (Import & watch queue tests) =====
// ── تست‌ها ─────────────────────────────────────────────────
async function testNormalizeCallsLinear() {
  resetState();
  const N = 800;
  const data = { collections: [], actors: [], media: Array.from({ length: N }, (_, i) => makeMedia(i)) };

  run(`
    globalThis.__normCount = 0;
    globalThis.__origNormalize = normalizeString;
    normalizeString = function (s) { globalThis.__normCount++; return globalThis.__origNormalize(s); };
  `);
  try {
    await sandbox.executeImport(data, false);
  } finally {
    run('normalizeString = globalThis.__origNormalize;');
  }
  const calls = run('globalThis.__normCount');
  const st = state();
  if (st.mediaLen !== N) throw new Error(`باید ${N} آیتم اضافه شود — الان ${st.mediaLen}`);
  if (calls > N * 5) {
    throw new Error(`normalizeString برای ${N} آیتم ${calls} بار صدا زده شد (O(n²) — حد انتظار ≤ ${N * 5}؛ باگ ۱۲)`);
  }
}

async function testTransactionFailureKeepsRamUnchanged() {
  resetState();
  fake.control.failMediaAddAt = 3;
  const data = { collections: [], actors: [], media: Array.from({ length: 5 }, (_, i) => makeMedia(1000 + i)) };
  await sandbox.executeImport(data, false);

  if (fake.tables.media.length !== 0) {
    throw new Error(`DB باید بعد از خطای تراکنش rollback شود — الان ${fake.tables.media.length} در DB`);
  }
  const st = state();
  if (st.mediaLen !== 0) {
    throw new Error(`RAM بعد از خطای تراکنش باید دست‌نخورده بماند — الان ${st.mediaLen} آیتم در RAM (باگ ۱۳)`);
  }
}

async function _seedExistingArchiveForReplace() {
  resetState();
  await sandbox.executeImport({
    collections: [{ id: 10, name: 'Existing List', createdDate: '2026-01-01T00:00:00.000Z' }],
    actors: [makeActor(1, 55)],
    media: [{ ...makeMedia(1), id: 5, status: 'watchlist', collectionIds: [10] }],
    watchQueue: [5]
  }, false);
}

async function testReplaceValidationFailureKeepsEverything() {
  await _seedExistingArchiveForReplace();
  const beforeState = state();
  const beforeQueue = queueState();
  const beforeTables = JSON.parse(JSON.stringify(fake.tables));

  // آیتم null یا غیرآبجکت در میانهٔ فایل جایگزینی — نباید هیچ داده‌ای حذف شود
  const invalidFiles = [
    { collections: [], actors: [], media: [makeMedia(2), null] },
    { collections: [], actors: [], media: [makeMedia(3), 'not-an-object'] }
  ];
  for (const invalid of invalidFiles) {
    await sandbox.executeImport(invalid, true);
    const afterTables = JSON.parse(JSON.stringify(fake.tables));
    for (const name of ['media', 'collections', 'actors']) {
      if (JSON.stringify(afterTables[name]) !== JSON.stringify(beforeTables[name])) {
        throw new Error(`ایمپورت ناموفق (اعتبارسنجی) نباید جدول ${name} را حذف/تغییر دهد — قبل=${beforeTables[name].length} بعد=${afterTables[name].length} (v4.18.11)`);
      }
    }
    if (JSON.stringify(state()) !== JSON.stringify(beforeState)) {
      throw new Error(`ایمپورت ناموفق (اعتبارسنجی) نباید RAM را تغییر دهد — ${JSON.stringify(state())} در برابر ${JSON.stringify(beforeState)} (v4.18.11)`);
    }
    if (JSON.stringify(queueState().queue) !== JSON.stringify(beforeQueue.queue)) {
      throw new Error(`ایمپورت ناموفق (اعتبارسنجی) نباید صف تماشا را تغییر دهد — ${JSON.stringify(queueState().queue)} (v4.18.11)`);
    }
  }
}

async function testReplaceTransactionFailureRollsBackEverything() {
  await _seedExistingArchiveForReplace();
  const beforeState = state();
  const beforeQueue = queueState();
  const beforeTables = JSON.parse(JSON.stringify(fake.tables));

  fake.control.mediaAddCalls = 0;
  fake.control.failMediaAddAt = 2;
  await sandbox.executeImport({
    collections: [{ id: 20, name: 'New List', createdDate: '2026-01-02T00:00:00.000Z' }],
    actors: [makeActor(2, 77)],
    media: [makeMedia(10), makeMedia(11), makeMedia(12)]
  }, true);

  const afterTables = JSON.parse(JSON.stringify(fake.tables));
  for (const name of ['media', 'collections', 'actors']) {
    if (JSON.stringify(afterTables[name]) !== JSON.stringify(beforeTables[name])) {
      throw new Error(`خطای تراکنش در جایگزینی باید clear و افزودن‌ها را rollback کند — جدول ${name} قبل=${beforeTables[name].length} بعد=${afterTables[name].length} (v4.18.11)`);
    }
  }
  if (JSON.stringify(state()) !== JSON.stringify(beforeState)) {
    throw new Error(`خطای تراکنش در جایگزینی نباید RAM را تغییر دهد — ${JSON.stringify(state())} در برابر ${JSON.stringify(beforeState)} (v4.18.11)`);
  }
  if (JSON.stringify(queueState().queue) !== JSON.stringify(beforeQueue.queue)) {
    throw new Error(`خطای تراکنش در جایگزینی نباید صف تماشا را تغییر دهد — ${JSON.stringify(queueState().queue)} (v4.18.11)`);
  }
}

async function testReplaceDoesNotDedupeAgainstPreviousData() {
  await _seedExistingArchiveForReplace();
  const data = {
    collections: [{ id: 10, name: 'Existing List', createdDate: '2026-01-01T00:00:00.000Z' }],
    actors: [makeActor(1, 55)],
    media: [{ ...makeMedia(1), id: 5, status: 'watchlist', collectionIds: [10] }],
    watchQueue: [5]
  };
  await sandbox.executeImport(data, true);

  const st = state();
  if (st.mediaLen !== 1 || st.colLen !== 1 || st.actorLen !== 1) {
    throw new Error(`جایگزینی نباید با داده‌ی قبلی تکراری‌گیری کند — media=${st.mediaLen} col=${st.colLen} actor=${st.actorLen} (v4.18.11)`);
  }
  if (fake.tables.media.length !== 1 || fake.tables.collections.length !== 1 || fake.tables.actors.length !== 1) {
    throw new Error(`جایگزینی باید داده‌ی قبلی را پاک و داده‌ی فایل را اضافه کند — media=${fake.tables.media.length} col=${fake.tables.collections.length} actor=${fake.tables.actors.length} (v4.18.11)`);
  }
  const qs = queueState();
  if (qs.queue.length !== 1 || qs.queue[0] !== qs.ids[0].id) {
    throw new Error(`صف تماشا در جایگزینی باید به شناسهٔ تازه نگاشت شود — ${JSON.stringify(qs)} (v4.18.11)`);
  }
}

async function testDuplicateDetection() {
  resetState();
  const data = {
    collections: [],
    actors: [],
    media: [
      makeMedia(1),
      makeMedia(1), // imdbID تکراری
      { ...makeMedia(2), imdbID: '', title: 'Beta', year: 2020 },
      { ...makeMedia(3), imdbID: '', title: 'Beta', year: '2020' }, // عنوان+سال تکراری (عدد و رشته)
      makeMedia(4)
    ]
  };
  await sandbox.executeImport(data, false);
  let st = state();
  if (st.mediaLen !== 3) throw new Error(`باید ۳ آیتم اضافه شود (۲ تکراری) — الان ${st.mediaLen}`);

  const mergeData = { collections: [], actors: [], media: [makeMedia(1), makeMedia(4), makeMedia(5)] };
  await sandbox.executeImport(mergeData, false);
  st = state();
  if (st.mediaLen !== 4) throw new Error(`در Merge فقط یک آیتم تازه باید اضافه شود — الان ${st.mediaLen}`);
}

async function testCollectionMapping() {
  resetState();
  const data = {
    collections: [{ id: 10, name: 'List One', createdDate: '2026-01-01T00:00:00.000Z' }],
    media: [{ ...makeMedia(1), collectionIds: [10] }],
    actors: []
  };
  await sandbox.executeImport(data, false);
  let st = state();
  if (st.mediaLen !== 1 || st.colLen !== 1) throw new Error(`کالکشن/آیتم اضافه نشد — media=${st.mediaLen} col=${st.colLen}`);
  if (!st.firstColIds || st.firstColIds.length !== 1 || st.firstColIds[0] !== st.colId) {
    throw new Error(`collectionIds باید به ID جدید کالکشن نگاشت شود — ${JSON.stringify(st.firstColIds)} در برابر ${st.colId}`);
  }

  const data2 = {
    collections: [{ id: 20, name: 'List One', createdDate: '2026-01-01T00:00:00.000Z' }],
    media: [{ ...makeMedia(2), collectionIds: [20] }],
    actors: []
  };
  await sandbox.executeImport(data2, false);
  st = state();
  if (st.colLen !== 1) throw new Error(`کالکشن هم‌نام نباید تازه ساخته شود — الان ${st.colLen} کالکشن`);
  if (st.mediaLen !== 2) throw new Error(`آیتم دوم باید به کالکشن موجود نگاشت شود — media=${st.mediaLen}`);
  if (!st.lastColIds || st.lastColIds.length !== 1 || st.lastColIds[0] !== st.colId) {
    throw new Error(`آیتم دوم باید به ID کالکشن موجود نگاشت شود — ${JSON.stringify(st.lastColIds)} در برابر ${st.colId}`);
  }
}

async function testActorDedupe() {
  resetState();
  const data = { collections: [], media: [], actors: [makeActor(1, 55), makeActor(2, 55), makeActor(3, 77)] };
  await sandbox.executeImport(data, false);
  const st = state();
  if (st.actorLen !== 2) throw new Error(`باید ۲ بازیگر اضافه شود (tmdbId تکراری یکی) — الان ${st.actorLen}`);
}

async function testMergeSuccessAddsAll() {
  resetState();
  const N = 12;
  const data = { collections: [], actors: [], media: Array.from({ length: N }, (_, i) => makeMedia(2000 + i)) };
  await sandbox.executeImport(data, false);
  const st = state();
  if (st.mediaLen !== N) throw new Error(`RAM باید ${N} آیتم داشته باشد — الان ${st.mediaLen}`);
  if (fake.tables.media.length !== N) throw new Error(`DB باید ${N} آیتم داشته باشد — الان ${fake.tables.media.length}`);
}

async function testWatchQueueReplaceRemap() {
  resetState();
  run(`appSettings.watchQueue = [999];`);
  const data = {
    collections: [],
    actors: [],
    media: [
      { ...makeMedia(1), id: 5, status: 'watchlist' },
      { ...makeMedia(2), id: 7, status: 'watchlist' }
    ],
    watchQueue: [7, 5, 5, 123] // 123 در بک‌آپ نیست؛ 5 تکراری
  };
  await sandbox.executeImport(data, true);
  let qs = queueState();
  if (qs.ids.length !== 2) throw new Error(`جایگزینی: باید ۲ آیتم ساخته شود — الان ${qs.ids.length}`);
  const id1 = qs.ids.find(x => x.imdbID === 'tt100001').id;
  const id2 = qs.ids.find(x => x.imdbID === 'tt100002').id;
  const expected = [id2, id1];
  if (JSON.stringify(qs.queue) !== JSON.stringify(expected)) {
    throw new Error(`جایگزینی: صف باید به شناسه‌های جدید نگاشت شود (ترتیب حفظ، تکراری/ناموجود حذف) — ${JSON.stringify(qs.queue)} در برابر ${JSON.stringify(expected)} (باگ ۱۴)`);
  }
  const stored = storedQueue();
  if (!stored || JSON.stringify(stored) !== JSON.stringify(expected)) {
    throw new Error(`جایگزینی: صف نگاشت‌شده باید در localStorage ذخیره شود — ${JSON.stringify(stored)} (باگ ۱۴)`);
  }

  // بک‌آپ قدیمی (بدون watchQueue) با جایگزینی → کتابخانه عوض می‌شود، پس صف باید خالی شود
  const oldBackup = { collections: [], actors: [], media: [{ ...makeMedia(3), id: 9, status: 'watchlist' }] };
  await sandbox.executeImport(oldBackup, true);
  qs = queueState();
  if (qs.ids.length !== 1) throw new Error(`جایگزینی بک‌آپ قدیمی: باید ۱ آیتم ساخته شود — الان ${qs.ids.length}`);
  if (!Array.isArray(qs.queue) || qs.queue.length !== 0) {
    throw new Error(`جایگزینی بک‌آپ قدیمی (بدون watchQueue): صف باید خالی شود — الان ${JSON.stringify(qs.queue)} (باگ ۱۴)`);
  }
}

async function testWatchQueueMergeRemap() {
  resetState();
  // آیتم موجود روی دستگاه (tt100001) با شناسهٔ فعلی A
  await sandbox.executeImport({ collections: [], actors: [], media: [{ ...makeMedia(1), status: 'watchlist' }] }, false);
  let qs = queueState();
  const a = qs.ids.find(x => x.imdbID === 'tt100001').id;
  run(`appSettings.watchQueue = [${a}];`);

  // بک‌آپ: آیتم تکراری (tt100001 با شناسهٔ قدیم 99) + آیتم تازه (tt100002 با شناسهٔ قدیم 100)
  const data = {
    collections: [],
    actors: [],
    media: [
      { ...makeMedia(1), id: 99, status: 'watchlist' },
      { ...makeMedia(2), id: 100, status: 'watchlist' }
    ],
    watchQueue: [99, 100, 100, 42]
  };
  await sandbox.executeImport(data, false);
  qs = queueState();
  if (qs.ids.length !== 2) throw new Error(`ادغام: باید ۲ آیتم باشد (موجود + تازه) — الان ${qs.ids.length}`);
  const b = qs.ids.find(x => x.imdbID === 'tt100002').id;
  const expected = [a, b];
  if (JSON.stringify(qs.queue) !== JSON.stringify(expected)) {
    throw new Error(`ادغام: صف فعلی باید بماند و تازه‌های صف (99→موجود، 100→جدید، بدون تکرار) به انتهایش اضافه شوند — ${JSON.stringify(qs.queue)} در برابر ${JSON.stringify(expected)} (باگ ۱۴)`);
  }
  const stored = storedQueue();
  if (!stored || JSON.stringify(stored) !== JSON.stringify(expected)) {
    throw new Error(`ادغام: صف ادغام‌شده باید در localStorage ذخیره شود — ${JSON.stringify(stored)} (باگ ۱۴)`);
  }
}

async function testWatchQueueOldBackupMergeUntouched() {
  resetState();
  await sandbox.executeImport({ collections: [], actors: [], media: [{ ...makeMedia(1), status: 'watchlist' }] }, false);
  let qs = queueState();
  const a = qs.ids.find(x => x.imdbID === 'tt100001').id;
  run(`appSettings.watchQueue = [${a}];`);

  // بک‌آپ قدیمی — اصلاً فیلد watchQueue ندارد
  await sandbox.executeImport({ collections: [], actors: [], media: [{ ...makeMedia(2), status: 'watchlist' }] }, false);
  qs = queueState();
  if (qs.ids.length !== 2) throw new Error(`ادغام بک‌آپ قدیمی: باید ۲ آیتم باشد — الان ${qs.ids.length}`);
  if (JSON.stringify(qs.queue) !== JSON.stringify([a])) {
    throw new Error(`ادغام بک‌آپ قدیمی (بدون watchQueue): صف فعلی نباید دست بخورد — الان ${JSON.stringify(qs.queue)} (باگ ۱۴)`);
  }
}

async function testSingleTabLockBehavior() {
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const ebMatch = html.match(/<!-- ===== 2\.[\s\S]*?<script>([\s\S]*?)<\/script>/);
  if (!ebMatch) throw new Error('اسکریپت inline موتور Error Boundary پیدا نشد');

  // ۱) اسکریپت inline در index.html و EB.capture پیش از init نباید localStorage را لمس کنند.
  const ebOps = [];
  const ebDoc = makeDocument();
  const ebCtx = vm.createContext({
    console: { log() {}, warn() {}, error() {}, table() {} },
    document: ebDoc,
    localStorage: {
      getItem: (k) => { ebOps.push(['get', k]); return null; },
      setItem: (k) => { ebOps.push(['set', k]); },
      removeItem: (k) => { ebOps.push(['remove', k]); }
    },
    navigator: { onLine: true },
    location: { hash: '', pathname: '/' },
    setTimeout, clearTimeout, JSON, Date, Math, WeakSet, Error, String
  });
  ebCtx.window = ebCtx;
  ebCtx.window.addEventListener = () => {};
  vm.runInContext(ebMatch[1], ebCtx, { filename: 'index-inline-eb.js' });
  if (ebOps.length !== 0) {
    throw new Error(`اسکریپت inline موتور خطا نباید پیش از قفل به localStorage دست بزند — ${JSON.stringify(ebOps)}`);
  }
  vm.runInContext("window.EB.capture(new Error('pre-lock'), 'test')", ebCtx);
  if (ebOps.length !== 0) {
    throw new Error(`EB.capture پیش از init نباید localStorage را لمس کند — ${JSON.stringify(ebOps)}`);
  }
  vm.runInContext('window.EB.init()', ebCtx);
  if (!ebOps.some(op => op[0] === 'set' && op[1] === 'archiveErrorBoundaryLogs')) {
    throw new Error('EB.init پس از فعال شدن تب باید لاگ‌های معلق را در localStorage ذخیره کند');
  }

  const createLocksMock = () => {
    let held = false;
    const queued = [];
    const makeLock = () => ({ name: 'watcharchive-single-tab', mode: 'exclusive' });
    return {
      hold() { held = true; },
      release() {
        const next = queued.shift();
        if (next) next();
        else held = false;
      },
      locks: {
        request(name, optionsOrCb, maybeCb) {
          const options = (typeof optionsOrCb === 'object' && optionsOrCb !== null) ? optionsOrCb : null;
          const cb = typeof optionsOrCb === 'function' ? optionsOrCb : maybeCb;
          if (options && options.ifAvailable) {
            if (held) return Promise.resolve().then(() => cb(null));
            held = true;
            return Promise.resolve().then(() => cb(makeLock()));
          }
          if (!held) {
            held = true;
            return Promise.resolve().then(() => cb(makeLock()));
          }
          return new Promise((resolve, reject) => {
            queued.push(() => {
              Promise.resolve().then(() => cb(makeLock())).then(resolve, reject);
            });
          });
        }
      }
    };
  };

  const createTab = (locks, storageLog) => {
    const doc = makeDocument();
    const dbCalls = [];
    const table = (name) => ({
      toArray: async () => { dbCalls.push(name + '.toArray'); return []; },
      get: async () => { dbCalls.push(name + '.get'); return undefined; },
      add: async () => { dbCalls.push(name + '.add'); return 1; },
      put: async () => { dbCalls.push(name + '.put'); },
      delete: async () => { dbCalls.push(name + '.delete'); },
      clear: async () => { dbCalls.push(name + '.clear'); },
      bulkDelete: async () => { dbCalls.push(name + '.bulkDelete'); },
      bulkPut: async () => { dbCalls.push(name + '.bulkPut'); },
      where: () => ({ below: () => ({ delete: async () => { dbCalls.push(name + '.deleteWhere'); return 0; } }) }),
      orderBy: () => ({ reverse: () => ({ toArray: async () => { dbCalls.push(name + '.toArray'); return []; } }) })
    });
    const fakeDb = {
      version() { return fakeDb; },
      stores() { return fakeDb; },
      media: table('media'), collections: table('collections'), actors: table('actors'),
      updateLogs: table('updateLogs'), settings: table('settings'),
      transaction: async (...args) => { dbCalls.push('transaction'); return args[args.length - 1](); }
    };
    const data = new Map();
    const storage = {
      getItem: (k) => { storageLog.push(['get', k]); return data.has(k) ? data.get(k) : null; },
      setItem: (k, v) => { storageLog.push(['set', k]); data.set(k, String(v)); },
      removeItem: (k) => { storageLog.push(['remove', k]); data.delete(k); }
    };
    let reloads = 0, alerts = 0, confirms = 0;
    const tab = {
      console: { log() {}, warn() {}, error() {}, table() {} },
      setTimeout, clearTimeout, setInterval, clearInterval, Promise, JSON, Math, Date, Intl,
      document: doc,
      localStorage: storage,
      navigator: { onLine: true, userAgent: 'test', locks: locks.locks || locks },
      Dexie: function FakeDexie() { return fakeDb; },
      fetch: async () => { throw new Error('fetch not expected'); },
      URL: TestURL,
      Blob: class FakeBlob { constructor() {} },
      alert: () => { alerts++; }, confirm: () => { confirms++; return true; }, prompt: () => null,
      addEventListener: () => {},
      location: { reload: () => { reloads++; }, hash: '', pathname: '/' }
    };
    tab.window = tab;
    const context = vm.createContext(tab);
    vm.runInContext(coreSrc, context, { filename: 'core.js' });
    return {
      tab, context, doc, dbCalls, storageLog,
      get reloads() { return reloads; },
      get alerts() { return alerts; },
      get confirms() { return confirms; }
    };
  };

  // ۲) تب دوم (قفل در اختیار تب اول): صفحهٔ مسدودکننده، صفر نوشتن/خواندن DB و localStorage.
  const locks = createLocksMock();
  locks.hold();
  const storageLog = [];
  const second = createTab(locks, storageLog);
  await new Promise(r => setTimeout(r, 0));
  if (!second.tab.WatchArchiveSingleTab || !second.tab.WatchArchiveSingleTab.isBlocked()) {
    throw new Error('تب دوم باید پس از رد شدن قفل در حالت blocked باشد');
  }
  const screen = second.doc.body.children.find(c => c.id === 'singleTabBlockedScreen');
  if (!screen) throw new Error('صفحهٔ تمام‌عرض تب دوم نمایش داده نشد');
  if (!screen.innerHTML.includes('آرشیو در تب دیگری باز است. آن تب را ببند تا اینجا فعال شود.')) {
    throw new Error(`متن صفحهٔ تب دوم نادرست است — ${screen.innerHTML}`);
  }
  if (/<button/i.test(screen.innerHTML)) throw new Error('صفحهٔ تب دوم نباید دکمهٔ دور زدن قفل داشته باشد');
  if (second.alerts !== 0 || second.confirms !== 0) throw new Error('تب دوم نباید alert/confirm نشان دهد');

  second.doc._dispatch('DOMContentLoaded', {});
  await new Promise(r => setTimeout(r, 0));
  if (second.dbCalls.length !== 0) {
    throw new Error(`تب دوم نباید به DB دست بزند — ${JSON.stringify(second.dbCalls)}`);
  }
  if (storageLog.length !== 0) {
    throw new Error(`تب دوم نباید در localStorage چیزی بخواند/بنویسد — ${JSON.stringify(storageLog)}`);
  }

  const keyEvent = {
    key: 'Escape', prevented: false, stopped: false,
    preventDefault() { this.prevented = true; },
    stopPropagation() { this.stopped = true; },
    stopImmediatePropagation() { this.stopped = true; }
  };
  second.doc._dispatch('keydown', keyEvent);
  if (!keyEvent.prevented || !keyEvent.stopped) throw new Error('میان‌برهای کیبورد در تب دوم باید مسدود شوند');
  for (const type of ['click', 'drop', 'submit']) {
    const event = {
      prevented: false, stopped: false,
      preventDefault() { this.prevented = true; },
      stopPropagation() { this.stopped = true; },
      stopImmediatePropagation() { this.stopped = true; }
    };
    second.doc._dispatch(type, event);
    if (!event.prevented || !event.stopped) throw new Error(`رویداد ${type} در تب دوم باید مسدود شود`);
  }

  locks.release();
  await new Promise(r => setTimeout(r, 0));
  if (second.reloads !== 1) throw new Error(`پس از آزاد شدن قفل، تب دوم باید reload شود — reloads=${second.reloads}`);

  // ۳) تب اصلی با قفل آزاد: بدون پیام مسدودی.
  const freeLocks = createLocksMock();
  const activeStorageLog = [];
  const active = createTab(freeLocks, activeStorageLog);
  await new Promise(r => setTimeout(r, 0));
  if (!active.tab.WatchArchiveSingleTab || !active.tab.WatchArchiveSingleTab.isActive()) {
    throw new Error('تب اصلی باید قفل را بگیرد و active باشد');
  }
  if (active.doc.body.children.some(c => c.id === 'singleTabBlockedScreen')) {
    throw new Error('رفرش تب اصلی بدون تب منتظر نباید پیام مسدودی نشان دهد');
  }
  if (active.storageLog.length !== 0 || active.dbCalls.length !== 0) {
    throw new Error('پیش از DOMContentLoaded در تب اصلی نباید DB/localStorage لمس شود');
  }

  const ui = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  const css = readFileSync(path.join(rootDir, 'style.css'), 'utf8');
  if (!ui.includes('WatchArchiveSingleTab') || !ui.includes('document.addEventListener(\'keydown\'')) {
    throw new Error('ui.js: هندلرهای سراسری باید وضعیت قفل تک‌تب را بررسی کنند');
  }
  for (const needle of ['.single-tab-screen', 'position: fixed; inset: 0', 'height: 100vh']) {
    if (!css.includes(needle)) throw new Error(`style.css: استایل صفحهٔ تک‌تب ناقص است — ${needle}`);
  }
}

async function testImportRepairReportAndCancel() {
  resetState();
  const data = {
    media: [
      { title: '<script>alert("x")</script>', status: '<img src=x onerror=alert(1)>', year: 'N/A' },
      { title: 'Clean', type: 'movie', status: 'watched', year: 2020 }
    ],
    collections: [], actors: []
  };
  const prepared = JSON.parse(run(`JSON.stringify(_prepareImportPayload(${JSON.stringify(data)}))`));
  if (prepared.correctedCount !== 1) throw new Error(`یک رکورد باید اصلاح شود — ${prepared.correctedCount}`);
  if (!Array.isArray(prepared.repairs) || prepared.repairs.length < 2) {
    throw new Error('فهرست جزئیات ترمیم باید شامل فیلدهای ترمیم‌شده باشد');
  }
  const yearEntry = prepared.repairs.find(r => r.field === 'year');
  if (!yearEntry || yearEntry.title !== '<script>alert("x")</script>' || yearEntry.oldValue !== 'N/A' || yearEntry.newValue !== 0) {
    throw new Error(`جزئیات ترمیم سال درست نیست — ${JSON.stringify(yearEntry)}`);
  }
  const statusEntry = prepared.repairs.find(r => r.field === 'status');
  if (!statusEntry || statusEntry.oldValue !== '<img src=x onerror=alert(1)>' || statusEntry.newValue !== 'watchlist') {
    throw new Error(`جزئیات ترمیم وضعیت درست نیست — ${JSON.stringify(statusEntry)}`);
  }

  const listHtml = String(run(`_buildImportRepairListHtml(${JSON.stringify(prepared.repairs)})`));
  if (listHtml.includes('<script>') || listHtml.includes('<img ')) {
    throw new Error('متن‌های فهرست ترمیم باید HTML-escape شوند');
  }
  for (const needle of ['importRepairToggle', 'importRepairList', 'hidden', 'مشاهدهٔ فهرست ترمیم‌ها', '&lt;script&gt;', '&lt;img src=x onerror=alert(1)&gt;', '<div class="repair-title" dir="auto">', '<span class="repair-old" dir="auto">', '<span class="repair-new" dir="auto">']) {
    if (!listHtml.includes(needle)) throw new Error(`فهرست ترمیم ناقص است — «${needle}» پیدا نشد`);
  }
  const css = readFileSync(path.join(rootDir, 'style.css'), 'utf8');
  if (!/\.repair-list\s*\{[^}]*max-height:\s*\d+px/.test(css) || !/\.repair-list\s*\{[^}]*overflow-y:\s*auto/.test(css)) {
    throw new Error('فهرست طولانی ترمیم باید اسکرول‌پذیر باشد (max-height + overflow-y:auto)');
  }
  for (const needle of ['.message-box--repair', 'max-height: calc(100vh - 16px)', '.message-box--repair.repair-open .message-body', '.message-box--repair.repair-open .repair-list', '.message-box--repair .message-actions--stack { flex-direction: row; }']) {
    if (!css.includes(needle)) throw new Error(`چیدمان پنجرهٔ ترمیم ناقص است — ${needle}`);
  }

  // نمایش واقعی overlay: متن‌ها escape شده و فهرست پنهان تا با دکمه باز شود.
  resetState();
  run('document.body.children = [];');
  sandbox.showImportChoiceOverlay(() => {}, () => {}, prepared.correctedCount, prepared.repairs);
  const children = sandbox.document.body.children;
  const overlayEl = children[children.length - 1];
  if (!overlayEl || !overlayEl.innerHTML.includes('importRepairList') || !overlayEl.innerHTML.includes('hidden')) {
    throw new Error('پنجرهٔ انتخاب باید دکمه/فهرست ترمیم را نشان دهد');
  }
  if (!overlayEl.innerHTML.includes('message-box--repair')) {
    throw new Error('پنجرهٔ انتخاب با فهرست ترمیم باید کلاس چیدمان message-box--repair داشته باشد');
  }
  if (overlayEl.innerHTML.includes('<script>') || overlayEl.innerHTML.includes('<img src=x')) {
    throw new Error('مقادیر پویا در پنجرهٔ انتخاب باید escape شوند');
  }

  // importData: پیش از انتخاب کاربر هیچ نوشتنی در DB/localStorage رخ نمی‌دهد و جزئیات در EB ذخیره نمی‌شود.
  resetState();
  const jsonText = JSON.stringify(data);
  const beforeTables = JSON.stringify(fake.tables);
  const beforeStorage = JSON.stringify([...storageMap.entries()]);
  const origChoice = sandbox.showImportChoiceOverlay;
  let overlayArgs = null;
  sandbox.showImportChoiceOverlay = (onReplace, onMerge, count, repairs) => { overlayArgs = { count, repairs }; };
  run(`
    globalThis.__ebCalls = [];
    globalThis.__origEB = window.EB;
    window.EB = { capture: (e, c) => globalThis.__ebCalls.push([String(c || ''), String((e && e.message) || e)]) };
    globalThis.FileReader = class { readAsText() { if (this.onload) this.onload({ target: { result: ${JSON.stringify(jsonText)} } }); } };
  `);
  try {
    sandbox.importData({ files: [{}], value: 'x' });
    if (!overlayArgs) throw new Error('importData باید پنجرهٔ انتخاب را نشان دهد');
    if (overlayArgs.count !== prepared.correctedCount) throw new Error('تعداد اصلاح‌شده‌ها باید به پنجرهٔ انتخاب پاس شود');
    if (!Array.isArray(overlayArgs.repairs) || overlayArgs.repairs.length !== prepared.repairs.length) {
      throw new Error('فهرست جزئیات ترمیم باید به پنجرهٔ انتخاب پاس شود');
    }
    if (JSON.stringify(fake.tables) !== beforeTables || JSON.stringify([...storageMap.entries()]) !== beforeStorage) {
      throw new Error('پیش از انتخاب کاربر نباید DB یا localStorage تغییر کند');
    }
    const ebCalls = JSON.parse(run('JSON.stringify(globalThis.__ebCalls)'));
    if (ebCalls.length !== 0) throw new Error(`گزارش ترمیم نباید در لاگ خطا ذخیره شود — ${JSON.stringify(ebCalls)}`);
  } finally {
    sandbox.showImportChoiceOverlay = origChoice;
    run('delete globalThis.FileReader; window.EB = globalThis.__origEB; delete globalThis.__origEB; delete globalThis.__ebCalls;');
  }

  // انصراف: نه onReplace/onMerge صدا زده می‌شود و نه DB/localStorage تغییر می‌کند.
  resetState();
  const origMsgBox = sandbox._msgBox;
  const handlers = {};
  const makeBtn = (id) => ({ dataset: { msgBtn: id }, addEventListener(ev, fn) { if (ev === 'click') handlers[id] = fn; } });
  let removed = 0;
  const fakeOverlay = {
    querySelectorAll() { return [makeBtn('replace'), makeBtn('merge'), makeBtn('cancel')]; },
    querySelector() { return null; },
    addEventListener() {},
    focus() {},
    remove() { removed++; }
  };
  sandbox._msgBox = () => fakeOverlay;
  let replaceCalls = 0, mergeCalls = 0;
  try {
    const beforeTables2 = JSON.stringify(fake.tables);
    const beforeStorage2 = JSON.stringify([...storageMap.entries()]);
    sandbox.showImportChoiceOverlay(() => { replaceCalls++; }, () => { mergeCalls++; }, prepared.correctedCount, prepared.repairs);
    if (!handlers.cancel) throw new Error('دکمهٔ انصراف باید به handler وصل شود');
    handlers.cancel();
    if (replaceCalls !== 0 || mergeCalls !== 0 || removed !== 1) {
      throw new Error('انصراف نباید جایگزینی/ادغام را اجرا کند و باید overlay را ببندد');
    }
    if (JSON.stringify(fake.tables) !== beforeTables2 || JSON.stringify([...storageMap.entries()]) !== beforeStorage2) {
      throw new Error('انصراف نباید هیچ تغییری در DB یا localStorage ایجاد کند');
    }
  } finally {
    sandbox._msgBox = origMsgBox;
  }
}

// ===== 7. تست‌های v4.17.2 — بازیگر (Actor tests) =====
// ── تست‌ها (v4.17.2 — باگ ۱۷) ──────────────────────────────

async function testActorBackgroundUpdateSequential() {
  resetState();
  run(`
    appSettings.autoUpdate = true;
    appSettings.tmdbApiKey = 'test-key';
    actorsLibrary = [{ id: 1, tmdbId: 55, name: 'Actor A', filmography: [], lastRefreshed: '2000-01-01T00:00:00.000Z' }];
    globalThis.__actorEvents = [];
    globalThis.__stubWait = (ms) => new Promise(r => setTimeout(r, ms));
    globalThis.fetchActorDetails = async (tmdbId, opts) => {
      globalThis.__actorEvents.push({ ev: 'details-start', t: Date.now(), tmdbId, strict: !!(opts && opts.strict) });
      await globalThis.__stubWait(20);
      globalThis.__actorEvents.push({ ev: 'details-end', t: Date.now() });
      return { photoUrl: 'p.jpg', gender: 'male', biography: 'bio', birthday: '1970-01-01', placeOfBirth: 'X', imdbId: 'nm1' };
    };
    globalThis.fetchActorFilmography = async (tmdbId) => {
      globalThis.__actorEvents.push({ ev: 'film-start', t: Date.now(), tmdbId });
      await globalThis.__stubWait(20);
      globalThis.__actorEvents.push({ ev: 'film-end', t: Date.now() });
      return [{ tmdbId: 9, mediaType: 'movie', title: 'M', character: 'C' }];
    };
  `);
  try {
    const result = await sandbox.runActorBackgroundUpdate();
    if (result !== true) throw new Error(`آپدیت خودکار بازیگر باید true برگرداند — ${result}`);
    const evs = JSON.parse(run('JSON.stringify(globalThis.__actorEvents)'));
    const names = evs.map(e => e.ev).join(',');
    if (names !== 'details-start,details-end,film-start,film-end') {
      throw new Error(`آپدیت خودکار بازیگر: درخواست‌ها باید پشت‌سرهم باشند (جزئیات → فیلموگرافی) — ترتیب: ${names} (باگ ۱۷)`);
    }
    const gap = evs[2].t - evs[1].t;
    if (gap < 500) {
      throw new Error(`آپدیت خودکار بازیگر: بین دو درخواست باید وقفهٔ ~۱ ثانیه باشد — فاصله ${gap}ms (باگ ۱۷)`);
    }
    if (evs[0].strict !== true) throw new Error(`آپدیت خودکار بازیگر: جزئیات باید strict باشد (خطا نبلعد) — strict=${evs[0].strict}`);
    const act = JSON.parse(run('JSON.stringify({ filmo: actorsLibrary[0].filmography ? actorsLibrary[0].filmography.length : -1, photo: actorsLibrary[0].photoUrl })'));
    if (act.filmo !== 1) throw new Error(`آپدیت خودکار بازیگر: فیلموگرافی باید ذخیره شود — ${act.filmo}`);
    if (act.photo !== 'p.jpg') throw new Error(`آپدیت خودکار بازیگر: جزئیات باید ذخیره شود — photo=${act.photo}`);
  } finally {
    run(`appSettings.autoUpdate = false; appSettings.tmdbApiKey = '';
      delete globalThis.fetchActorDetails; delete globalThis.fetchActorFilmography;
      delete globalThis.__actorEvents; delete globalThis.__stubWait;`);
    storageMap.delete('lastActorUpdateDate');
  }
}

async function testFetchActorFullDataHelper() {
  resetState();
  run(`
    globalThis.__actorEvents = [];
    globalThis.__stubWait = (ms) => new Promise(r => setTimeout(r, ms));
    globalThis.__detailsFail = false;
    globalThis.fetchActorDetails = async (tmdbId, opts) => {
      globalThis.__actorEvents.push({ ev: 'details-start', t: Date.now(), strict: !!(opts && opts.strict) });
      await globalThis.__stubWait(5);
      globalThis.__actorEvents.push({ ev: 'details-end', t: Date.now() });
      if (globalThis.__detailsFail) {
        if (opts && opts.strict) throw new Error('details boom');
        return { photoUrl: '', gender: 'unknown', biography: '', birthday: '', placeOfBirth: '', imdbId: '' };
      }
      return { photoUrl: 'p2.jpg', gender: 'female', biography: '', birthday: '', placeOfBirth: '', imdbId: '' };
    };
    globalThis.fetchActorFilmography = async (tmdbId) => {
      globalThis.__actorEvents.push({ ev: 'film-start', t: Date.now() });
      await globalThis.__stubWait(5);
      globalThis.__actorEvents.push({ ev: 'film-end', t: Date.now() });
      return [];
    };
  `);
  try {
    if (typeof sandbox.fetchActorFullData !== 'function') {
      throw new Error('تابع مشترک fetchActorFullData در core.js وجود ندارد (باگ ۱۷)');
    }
    const res = await sandbox.fetchActorFullData(77, { delayMs: 60 });
    const evs = JSON.parse(run('JSON.stringify(globalThis.__actorEvents)'));
    const names = evs.map(e => e.ev).join(',');
    if (names !== 'details-start,details-end,film-start,film-end') {
      throw new Error(`fetchActorFullData: درخواست‌ها باید پشت‌سرهم باشند — ${names} (باگ ۱۷)`);
    }
    const gap = evs[2].t - evs[1].t;
    if (gap < 50) throw new Error(`fetchActorFullData: وقفهٔ delayMs رعایت نشد — ${gap}ms (باگ ۱۷)`);
    if (!res || !res.details || res.details.photoUrl !== 'p2.jpg' || !Array.isArray(res.filmography)) {
      throw new Error(`fetchActorFullData: باید { details, filmography } برگرداند — ${JSON.stringify(res)}`);
    }

    // strict: خطای جزئیات → درخواست فیلموگرافی اصلاً شلیک نشود
    run(`globalThis.__actorEvents = []; globalThis.__detailsFail = true;`);
    let rejected = false;
    try { await sandbox.fetchActorFullData(77, { strict: true, delayMs: 1 }); } catch (e) { rejected = true; }
    const evs2 = JSON.parse(run('JSON.stringify(globalThis.__actorEvents)'));
    const names2 = evs2.map(e => e.ev).join(',');
    if (!rejected) throw new Error('fetchActorFullData: در حالت strict خطای جزئیات باید پرتاب شود');
    if (names2 !== 'details-start,details-end') {
      throw new Error(`fetchActorFullData: در حالت strict بعد از خطای جزئیات، فیلموگرافی نباید درخواست شود — ${names2} (باگ ۱۷)`);
    }

    // غیر strict: خطای جزئیات بلعیده می‌شود ولی فیلموگرافی باز هم گرفته می‌شود
    run(`globalThis.__actorEvents = []; globalThis.__detailsFail = true;`);
    await sandbox.fetchActorFullData(77, { delayMs: 1 });
    const evs3 = JSON.parse(run('JSON.stringify(globalThis.__actorEvents)'));
    if (evs3.map(e => e.ev).join(',') !== 'details-start,details-end,film-start,film-end') {
      throw new Error('fetchActorFullData: در حالت غیر strict، فیلموگرافی باید بعد از جزئیات گرفته شود');
    }
  } finally {
    run(`delete globalThis.fetchActorDetails; delete globalThis.fetchActorFilmography;
      delete globalThis.__actorEvents; delete globalThis.__stubWait; delete globalThis.__detailsFail;`);
  }
}

function testActorPathsUseSharedHelper() {
  const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  if (/Promise\.all\s*\(/.test(uiSrc)) {
    throw new Error('ui.js: هنوز Promise.all دارد — هر سه مسیر بازیگر باید از fetchActorFullData (پشت‌سرهم) استفاده کنند (باگ ۱۷)');
  }
  const uiCalls = (uiSrc.match(/fetchActorFullData\s*\(/g) || []).length;
  if (uiCalls !== 2) {
    throw new Error(`ui.js: confirmAddActor و refreshActorData باید هر دو fetchActorFullData را صدا بزنند — الان ${uiCalls} فراخوانی (باگ ۱۷)`);
  }
  if (/Promise\.all\s*\(\s*\[\s*fetchActorDetails/.test(coreSrc)) {
    throw new Error('core.js: runActorBackgroundUpdate هنوز Promise.all([fetchActorDetails, ...]) دارد (باگ ۱۷)');
  }
  const coreCalls = (coreSrc.match(/fetchActorFullData\s*\(/g) || []).length;
  if (coreCalls < 2) {
    throw new Error(`core.js: تعریف fetchActorFullData + فراخوانی در runActorBackgroundUpdate لازم است — الان ${coreCalls} (باگ ۱۷)`);
  }
}

// ===== 8. تست‌های v4.17.3 — نشان IMDb، ارقام، نسخه، poster_app (v4.17.3 tests) =====
// ── تست‌ها (v4.17.3) ────────────────────────────────────────

// تابع واقعی ui.js را از سورس می‌برد و در همین context قابل‌صدا‌زدن می‌کند
// (ui.js در هارنس لود نمی‌شود چون به DOM کامل نیاز دارد؛ فقط تابع‌های مستقل را می‌آوریم)
function extractUiFunction(name) {
  const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  const start = uiSrc.indexOf(`function ${name}(`);
  if (start === -1) throw new Error(`تابع ${name} در ui.js پیدا نشد`);
  const end = uiSrc.indexOf('\n}', start);
  if (end === -1) throw new Error(`پایان تابع ${name} در ui.js پیدا نشد`);
  return uiSrc.slice(start, end + 2);
}

function testImdbBadgeNoEmptyLink() {
  resetState();
  run(extractUiFunction('buildImdbBadgeHtml'));
  try {
    const withLink = sandbox.buildImdbBadgeHtml({ imdbRating: '8.5', imdbLink: 'https://www.imdb.com/title/tt1234567/' });
    if (!withLink.startsWith('<a href="https://www.imdb.com/title/tt1234567/"') || !withLink.includes('imdb-badge-link') || !withLink.includes('8.5')) {
      throw new Error(`buildImdbBadgeHtml با لینک معتبر باید <a href="..."> برگرداند — ${withLink}`);
    }
    for (const badLink of ['', 'N/A', undefined]) {
      const html = sandbox.buildImdbBadgeHtml({ imdbRating: '8.5', imdbLink: badLink });
      if (!html.includes('imdb-badge-link') || !html.includes('8.5')) {
        throw new Error(`buildImdbBadgeHtml با لینک خالی باید نشان را نشان دهد — ${JSON.stringify(badLink)} → ${html}`);
      }
      if (/href=/.test(html) || /<a\s/.test(html)) {
        throw new Error(`buildImdbBadgeHtml با لینک خالی نباید <a href=""> بسازد (کلیک تب خالی باز می‌کند؛ باگ ۱۵) — ${JSON.stringify(badLink)} → ${html}`);
      }
      if (!html.startsWith('<span')) {
        throw new Error(`buildImdbBadgeHtml با لینک خالی باید <span> برگرداند — ${html}`);
      }
    }
    if (sandbox.buildImdbBadgeHtml({ imdbRating: '', imdbLink: 'https://x/' }) !== '') {
      throw new Error('buildImdbBadgeHtml بدون امتیاز باید رشتهٔ خالی برگرداند (رفتار قبلی)');
    }
  } finally {
    run('delete globalThis.buildImdbBadgeHtml;');
  }
}

function testFmtNumAndBanners() {
  resetState();
  run(`appSettings.digitStyle = 'fa';`);
  try {
    const fa2020 = run(`fmtNum(2020, { useGrouping: false })`);
    if (fa2020 !== '۲۰۲۰') {
      throw new Error(`fmtNum(2020, { useGrouping: false }) باید «۲۰۲۰» باشد (بدون جداکنندهٔ هزارگان — سال) — ${fa2020}`);
    }
    const fa1234 = run(`fmtNum(1234)`);
    if (/[0-9]/.test(fa1234) || !fa1234.includes('۲۳۴')) {
      throw new Error(`fmtNum(1234) با digitStyle=fa باید ارقام فارسی باشد — ${fa1234}`);
    }

    run(extractUiFunction('_sdBarRow'));
    const bar = sandbox._sdBarRow('x', 1234, 2000);
    if (bar.includes('1234') || !bar.includes('۱')) {
      throw new Error(`_sdBarRow باید شمارنده را با fmtNum بنویسد — ${bar}`);
    }

    run(extractUiFunction('_updateWatchedResultsBanner'));
    sandbox._updateWatchedResultsBanner(true, 1234, 'q', null, null);
    const b1 = sandbox.document.getElementById('watchedResultsBanner').innerHTML;
    if (b1.includes('1234') || !b1.includes('۱')) {
      throw new Error(`بنر دیده‌شده‌ها باید شمارنده را با fmtNum بنویسد — ${b1}`);
    }

    run(extractUiFunction('_updateWatchlistResultsBanner'));
    sandbox._updateWatchlistResultsBanner(true, 1234, 'q', null, null);
    const b2 = sandbox.document.getElementById('watchlistResultsBanner').innerHTML;
    if (b2.includes('1234') || !b2.includes('۱')) {
      throw new Error(`بنر فهرست تماشا باید شمارنده را با fmtNum بنویسد — ${b2}`);
    }

    run(`appSettings.digitStyle = 'en';`);
    const barEn = sandbox._sdBarRow('x', 1234, 2000);
    if (!barEn.includes('1,234')) {
      throw new Error(`_sdBarRow با digitStyle=en باید «1,234» بنویسد — ${barEn}`);
    }
  } finally {
    run(`appSettings.digitStyle = 'fa';`);
  }
}

function testUiCountersUseFmtNum() {
  const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  const required = [
    ['fmtNum(itemsInOrder.length)', 'هدر صف تماشا'],
    ['fmtNum(threshold)', 'عنوان «برترین‌های لیست تماشا»'],
    ['fmtNum(filtered.length)} بازیگر', 'شمارندهٔ فیلتر بازیگران'],
    ['fmtNum(filtered.length)} نتیجه', 'بنر نتیجهٔ بازیگران'],
    ['fmtNum(actors.length)', 'شمارندهٔ ستون‌های بازیگران'],
    ['fmtNum(currentYearFilter', 'سال در جعبهٔ فیلتر فعال'],
    ['fmtNum(uiRatingFilter)', 'امتیاز در جعبهٔ فیلتر فعال']
  ];
  for (const [needle, where] of required) {
    if (!uiSrc.includes(needle)) {
      throw new Error(`ui.js: ${where} باید از fmtNum استفاده کند — «${needle}» پیدا نشد (ارقام جامانده)`);
    }
  }
}

function testVersionCommentsSynced() {
  const verMatch = coreSrc.match(/const APP_VERSION = '([^']+)'/);
  if (!verMatch) throw new Error('APP_VERSION در core.js پیدا نشد');
  const version = verMatch[1];
  for (const f of ['index.html', 'style.css', 'ui.js', 'poster_app.py']) {
    const firstLine = readFileSync(path.join(rootDir, f), 'utf8').split('\n')[0];
    if (!firstLine.includes(version)) {
      throw new Error(`${f}: کامنت نسخهٔ خط اول باید ${version} باشد — الان: ${firstLine.trim()}`);
    }
  }
}

function testReleaseReadmeAndBuildDate() {
  const readme = readFileSync(path.join(rootDir, 'README.md'), 'utf8');
  if (readme.includes('رمزگذاری کامل')) {
    throw new Error('README.md: عبارت «رمزگذاری کامل» باید حذف شده باشد (v4.18.11)');
  }
  const coreNow = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  if (!/const APP_BUILD_DATE = '\d{4}-\d{2}-\d{2}';/.test(coreNow)) {
    throw new Error('core.js: APP_BUILD_DATE باید تاریخ YYYY-MM-DD باشد');
  }
}

function testBuildDateMatchesChangelog() {
  const coreNow = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  const verMatch = coreNow.match(/const APP_VERSION = '([^']+)'/);
  const dateMatch = coreNow.match(/const APP_BUILD_DATE = '(\d{4}-\d{2}-\d{2})'/);
  if (!verMatch || !dateMatch) throw new Error('APP_VERSION یا APP_BUILD_DATE در core.js پیدا نشد');
  const changelog = readFileSync(path.join(rootDir, 'CHANGELOG.md'), 'utf8');
  const escapedVersion = verMatch[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const row = changelog.match(new RegExp(`^\\| \\*\\*${escapedVersion}\\*\\* \\| (\\d{4}-\\d{2}-\\d{2}) \\|`, 'm'));
  if (!row) throw new Error(`ردیف نسخهٔ ${verMatch[1]} در CHANGELOG.md پیدا نشد`);
  if (row[1] !== dateMatch[1]) {
    throw new Error(`APP_BUILD_DATE (${dateMatch[1]}) باید با تاریخ نسخهٔ ${verMatch[1]} در CHANGELOG (${row[1]}) یکی باشد`);
  }
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  const pyDate = py.match(/^APP_BUILD_DATE = "(\d{4}-\d{2}-\d{2})"/m);
  if (!pyDate || pyDate[1] !== dateMatch[1]) {
    throw new Error(`APP_BUILD_DATE در poster_app.py (${pyDate ? pyDate[1] : 'ندارد'}) باید با core.js (${dateMatch[1]}) یکی باشد`);
  }
}

function testPosterAppNotes() {
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  // نکته ۱: چک‌باکس‌های فرزند «بازیگران» با والد همگام/غیرفعال شوند
  if (!/def _sync_actor_children\(self\)/.test(py) || !/command=self\._sync_actor_children/.test(py)) {
    throw new Error('poster_app.py: چک‌باکس‌های فرزند «بازیگران» باید با والد همگام شوند (نکته ۱)');
  }
  // نکته ۲: Thread پس‌زمینه نباید Tk var بخواند (مقادیر در Main Thread خوانده و پاس شوند)
  const procStart = py.indexOf('def download_process(');
  if (procStart === -1) throw new Error('download_process در poster_app.py پیدا نشد');
  const procEnd = py.indexOf('\n    def ', procStart + 10);
  const procBody = py.slice(procStart, procEnd === -1 ? py.length : procEnd);
  if (/(?:self\.(?:download_movies|download_actors|download_actor_photos|download_actor_films|clean_orphans|optimize_posters|file_path)\.get\()/.test(procBody)) {
    throw new Error('poster_app.py: download_process نباید از Thread پس‌زمینه Tk var بخواند — مقادیر در Main Thread خوانده و پاس شوند (نکته ۲)');
  }
  // نکته ۳+۴: فایل ۰بایتی و پاسخ غیرتصویری
  if (!/def _is_valid_image_file\(/.test(py) || !/def _is_image_response\(/.test(py)) {
    throw new Error('poster_app.py: _is_valid_image_file/_is_image_response برای چک حجم و Content-Type لازم است (نکته ۳+۴)');
  }
  const validUses = (procBody.match(/_is_valid_image_file\(/g) || []).length;
  const respUses = (procBody.match(/_is_image_response\(/g) || []).length;
  if (validUses < 3 || respUses < 3) {
    throw new Error(`poster_app.py: هر سه مسیر دانلود باید حجم فایل موجود و Content-Type را چک کنند — valid=${validUses} resp=${respUses} (نکته ۳+۴)`);
  }
}

// ===== 9. تست‌های v4.17.4 — ریست ایمپورت، تنظیمات، امتیاز، throttle، Escape (v4.17.4 tests) =====
// ── تست‌ها (v4.17.4) ────────────────────────────────────────

function testImportDataResetsInput() {
  resetState();
  const origChoice = sandbox.showImportChoiceOverlay;
  let called = 0;
  sandbox.showImportChoiceOverlay = () => { called++; };
  run(`
    globalThis.FileReader = class {
      readAsText(file) {
        if (this.onload) this.onload({ target: { result: '{"media":[],"collections":[],"actors":[]}' } });
      }
    };
  `);
  try {
    const input = { files: [{ name: 'backup.json' }], value: 'C:\\fakepath\\backup.json' };
    sandbox.importData(input);
    if (called !== 1) throw new Error(`importData باید منوی انتخاب را نشان دهد — called=${called}`);
    if (input.value !== '') {
      throw new Error(`importData باید input.value را ریست کند تا انتخاب دوبارهٔ همان فایل هم change بدهد — الان: ${JSON.stringify(input.value)} (نکتهٔ ۳ ممیزی)`);
    }
  } finally {
    sandbox.showImportChoiceOverlay = origChoice;
    run('delete globalThis.FileReader;');
  }
}

async function testSaveBehaviorSettingsOwnSave() {
  resetState();
  const origToast = sandbox.showToast;
  const toasts = [];
  sandbox.showToast = (msg, opts) => { toasts.push({ msg, type: opts && opts.type }); };
  try {
    run(`appSettings.defaultTab = 'watched';`);
    sandbox.document.getElementById('settingDefaultTab').value = 'stats';
    // فیلدهای نمایشی خالی/نامعتبر — ذخیرهٔ رفتاری نباید به اعتبارسنجی آن‌ها گره بخورد
    await sandbox.saveBehaviorSettings();
    const tab = run(`appSettings.defaultTab`);
    if (tab !== 'stats') throw new Error(`saveBehaviorSettings باید defaultTab را ذخیره کند — الان ${tab}`);
    if (!toasts.length || toasts[0].type !== 'success' || !String(toasts[0].msg).includes('رفتاری')) {
      throw new Error(`saveBehaviorSettings باید toast موفقیتِ «تنظیمات رفتاری ذخیره شد» بدهد (نه پیام نمایشی) — ${JSON.stringify(toasts)} (نکتهٔ ۲ ممیزی)`);
    }
    if (toasts.some(t => t.type === 'warning')) {
      throw new Error(`saveBehaviorSettings نباید وارد اعتبارسنجی فیلدهای نمایشی شود — ${JSON.stringify(toasts)} (نکتهٔ ۲ ممیزی)`);
    }
    const raw = storageMap.get('mediaArchiveSettings');
    const saved = raw ? JSON.parse(raw) : null;
    if (!saved || saved.defaultTab !== 'stats') {
      throw new Error(`saveBehaviorSettings باید در localStorage ذخیره کند — ${raw} (نکتهٔ ۲ ممیزی)`);
    }
  } finally {
    sandbox.showToast = origToast;
    run(`appSettings.defaultTab = 'watched';`);
    sandbox.document.getElementById('settingDefaultTab').value = 'watched';
    storageMap.delete('mediaArchiveSettings');
  }
}

function testImdbRatingConsistency() {
  resetState();
  if (typeof sandbox.hasImdbRating !== 'function' || typeof sandbox.imdbRatingText !== 'function') {
    throw new Error('هلپرهای hasImdbRating/imdbRatingText در core.js وجود ندارند (نکتهٔ ۱۰ ممیزی)');
  }
  // شرط چهارگانهٔ Zero Display Rule: ۰ معتبر؛ ''/'N/A'/null/undefined = ندارد
  const cases = [
    [{ imdbRating: 0 }, true, '0'],
    [{ imdbRating: '0' }, true, '0'],
    [{ imdbRating: '8.5' }, true, '8.5'],
    [{ imdbRating: '' }, false, '---'],
    [{ imdbRating: 'N/A' }, false, '---'],
    [{ imdbRating: null }, false, '---'],
    [{ imdbRating: undefined }, false, '---'],
    [{}, false, '---']
  ];
  for (const [item, has, text] of cases) {
    const gotHas = sandbox.hasImdbRating(item);
    const gotText = sandbox.imdbRatingText(item);
    if (gotHas !== has || gotText !== text) {
      throw new Error(`امتیاز IMDb برای ${JSON.stringify(item)}: انتظار has=${has} text=${text} — الان has=${gotHas} text=${gotText} (نکتهٔ ۱۰ ممیزی)`);
    }
  }
  const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  if (uiSrc.includes("imdbRating ?? '---'")) {
    throw new Error("ui.js: هنوز `imdbRating ?? '---'` در رادارها هست — باید از imdbRatingText استفاده کند (نکتهٔ ۱۰ ممیزی)");
  }
  const radarUses = (uiSrc.match(/imdbRatingText\(item\)/g) || []).length;
  if (radarUses < 2) {
    throw new Error(`ui.js: هر دو رادار (صف تماشا و برترین‌ها) باید از imdbRatingText استفاده کنند — الان ${radarUses} (نکتهٔ ۱۰ ممیزی)`);
  }
}

function testPosterAppProgressThrottle() {
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  if (!/^import time$/m.test(py)) {
    throw new Error('poster_app.py: import time برای throttle لازم است (نکتهٔ ۵ ممیزی)');
  }
  if (!/def _ui_update_due\(self, attr, min_interval=0\.1\)/.test(py)) {
    throw new Error('poster_app.py: هلپر throttle (_ui_update_due با time.monotonic) لازم است (نکتهٔ ۵ ممیزی)');
  }
  if (!/def _set_progress\(self, value, force=False\)/.test(py)) {
    throw new Error('poster_app.py: _set_progress باید force داشته باشد تا آپدیت نهایی ۱۰۰ در throttle نیفتد (نکتهٔ ۵ ممیزی)');
  }
  if (!/self\._set_progress\(100, force=True\)/.test(py)) {
    throw new Error('poster_app.py: آپدیت نهایی باید _set_progress(100, force=True) باشد (نکتهٔ ۵ ممیزی)');
  }
  if (!py.includes("_ui_update_due('_last_progress_ts')") || !py.includes("_ui_update_due('_last_status_ts')")) {
    throw new Error('poster_app.py: _set_progress و _set_status هر دو باید throttle شوند (نکتهٔ ۵ ممیزی)');
  }
}

function testPosterAppFinalStatusForced() {
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  if (!/def _set_status\(self, text, force=False, \*\*kwargs\)/.test(py)) {
    throw new Error('poster_app.py: _set_status باید force داشته باشد تا آخرین وضعیت پیشرفت نمایش داده شود (v4.18.11)');
  }
  const statusIdx = py.indexOf('self._set_status("عملیات پایان یافت", force=True, foreground="green")');
  if (statusIdx === -1) {
    throw new Error('poster_app.py: آخرین وضعیت پیشرفت باید با force=True نمایش داده شود (v4.18.11)');
  }
  const progressIdx = py.indexOf('self._set_progress(100, force=True)');
  const messageIdx = py.indexOf('self._show_message_dialog("پایان", msg');
  if (progressIdx === -1 || statusIdx < progressIdx) {
    throw new Error('poster_app.py: وضعیت نهایی باید بعد از ۱۰۰٪ پیشرفت نمایش داده شود (v4.18.11)');
  }
  if (messageIdx === -1 || statusIdx > messageIdx) {
    throw new Error('poster_app.py: وضعیت نهایی باید قبل از پنجرهٔ پایان scheduling شود (v4.18.11)');
  }
}

function testPosterAppQueuePump() {
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  if (!/^import queue$/m.test(py)) throw new Error('poster_app.py: import queue لازم است (v4.19.0)');
  if (!/self\._ui_queue = queue\.Queue\(\)/.test(py)) throw new Error('poster_app.py: صف thread-safe UI ساخته نشد (v4.19.0)');
  if (!/def _enqueue_ui\(self, kind, \*payload\)/.test(py)) throw new Error('poster_app.py: _enqueue_ui پیدا نشد (v4.19.0)');
  if (!/def _drain_ui_queue\(self\)/.test(py)) throw new Error('poster_app.py: _drain_ui_queue پیدا نشد (v4.19.0)');
  if (!/self\._start_ui_pump\(\)/.test(py) || !/self\.root\.after\(40, self\._drain_ui_queue\)/.test(py)) {
    throw new Error('poster_app.py: pump باید با یک تایمر ۴۰ms اجرا شود (v4.19.0)');
  }
  if (!/threading\.Thread\(target=self\._run_download, args=\(opts,\), daemon=True\)\.start\(\)/.test(py)) {
    throw new Error('poster_app.py: Thread دانلود باید daemon باشد و از _run_download استفاده کند (v4.19.0)');
  }
  const runStart = py.indexOf('def _run_download(');
  const runEnd = runStart === -1 ? -1 : py.indexOf('\n    def ', runStart + 10);
  if (runStart === -1 || runEnd === -1) throw new Error('poster_app.py: _run_download پیدا نشد (v4.19.0)');
  const runSrc = py.slice(runStart, runEnd);
  if (!/try:\s*\n\s*self\.download_process\(opts\)/.test(runSrc) || !/except Exception as e:/.test(runSrc) || !/self\.reset_ui\(/.test(runSrc)) {
    throw new Error('poster_app.py: _run_download باید خطای غیرمنتظره را بگیرد و UI را reset کند (v4.19.1)');
  }
  if (!/self\._enqueue_ui\("log",/.test(py) || !/self\._enqueue_ui\("progress",/.test(py) || !/self\._enqueue_ui\("status",/.test(py)) {
    throw new Error('poster_app.py: log/progress/status باید از صف UI عبور کنند (v4.19.0)');
  }
  if (/self\.root\.after\(0, _do_log\)|self\.root\.after\(0, lambda: self\.progress_var|self\.root\.after\(0, lambda: self\.lbl_status/.test(py)) {
    throw new Error('poster_app.py: دیگر نباید برای هر لاگ/پیشرفت root.after(0) جدا ساخته شود (v4.19.0)');
  }
  const procStart = py.indexOf('def download_process(');
  const procEnd = procStart === -1 ? -1 : py.indexOf('\n    def ', procStart + 10);
  if (procStart === -1 || procEnd === -1) throw new Error('poster_app.py: download_process پیدا نشد (v4.19.0)');
  const procBody = py.slice(procStart, procEnd);
  if (/self\.root\.after|messagebox\./.test(procBody)) {
    throw new Error('poster_app.py: download_process نباید مستقیم Tk/messagebox صدا بزند (v4.19.0)');
  }
  if (!/self\._enqueue_ui\("finish", msg\)/.test(procBody)) {
    throw new Error('poster_app.py: پنجرهٔ پایان باید از صف UI باز شود (v4.19.0)');
  }
}

function testPosterAppModernLayout() {
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  const required = [
    'self._center_window(1120, 760)',
    'def _configure_styles(self):',
    'self.style.theme_use("clam")',
    '"Primary.TButton"',
    '"Secondary.TButton"',
    '"Card.TCheckbutton"',
    '"Accent.Horizontal.TProgressbar"',
    'self.lbl_percent',
    'text="WatchArchive"',
    'self.btn_browse',
    'def _save_log(self):',
    'def _clear_log(self):',
    'self._start_ui_pump()',
    'def _add_option_row(self, parent, text, var, command=None, indent=0):',
    'style="Option.TCheckbutton"',
    'self._add_option_row(side, "پوستر فیلم‌ها و سریال‌های اصلی", self.download_movies)',
    'self._add_option_row(side, "عکس پروفایل بازیگران", self.download_actor_photos, indent=26)',
    'font=("Segoe UI", 10)',
    'font=("Segoe UI", 11), relief="flat"',
    'spacing1=6, spacing3=6',
    'from tkinterdnd2 import TkinterDnD, DND_FILES',
    'DND_INSTALLED = True',
    'def _on_drop_files(self, event):',
    'drop_target_register(DND_FILES)',
    'dnd_bind("<<Drop>>", self._on_drop_files)',
    'root = TkinterDnD.Tk()',
    'def _show_message_dialog(self, title, message, tone="info", confirm_text="باشه", cancel_text=None):',
    'win.wait_window()',
    'btn_cancel.pack(side="left")',
    'win.bind("<Return>", lambda _e: focus_button.invoke())',
    'def _load_backup_file(json_path):',
    'def _confirm_from_worker(self, title, message, tone="warning", confirm_text="بله", cancel_text="لغو"):',
    'def reset_ui(self, status_text="عملیات پایان یافت", tone="success"):'
  ];
  for (const needle of required) {
    if (!py.includes(needle)) throw new Error(`poster_app.py: طراحی تازهٔ پنل ناقص است — «${needle}» پیدا نشد (v4.19.0)`);
  }
  if (py.includes('#f0f0f0')) throw new Error('poster_app.py: رنگ قدیمی #f0f0f0 باید حذف شده باشد (v4.19.0)');
  if (/messagebox\./.test(py)) throw new Error('poster_app.py: نباید مستقیم از messagebox بومی استفاده شود (v4.19.0)');
  if (!/UI_THEME\s*=\s*\{/.test(py)) throw new Error('poster_app.py: UI_THEME باید تعریف شود (v4.19.0)');
  const dndInitIdx = py.indexOf('self.dnd_ready = False');
  const widgetsInitIdx = py.indexOf('self.create_widgets()');
  if (dndInitIdx === -1 || widgetsInitIdx === -1 || dndInitIdx > widgetsInitIdx) {
    throw new Error('poster_app.py: self.dnd_ready باید قبل از create_widgets مقداردهی شود (v4.19.0)');
  }
  const helpStart = py.indexOf('def show_help(');
  const helpEnd = helpStart === -1 ? -1 : py.indexOf('\n    def ', helpStart + 10);
  if (helpStart === -1 || helpEnd === -1) throw new Error('poster_app.py: show_help پیدا نشد (v4.19.0)');
  const helpSrc = py.slice(helpStart, helpEnd);
  if (!/tk\.Toplevel\(self\.root\)/.test(helpSrc)) {
    throw new Error('poster_app.py: راهنما باید پنجرهٔ سفارشی tk.Toplevel داشته باشد (v4.19.0)');
  }
  if (/messagebox\./.test(helpSrc)) {
    throw new Error('poster_app.py: راهنما دیگر نباید از messagebox چپ‌چین استفاده کند (v4.19.0)');
  }
  if (!/help_text\.tag_configure\("rtl", justify="right"/.test(helpSrc)) {
    throw new Error('poster_app.py: متن راهنما باید راست‌چین باشد (v4.19.0)');
  }
  if (/self\.log\([^\n]*(?:JSON|Pillow|Drag & Drop|requests)[^\n]*\)/.test(py)) {
    throw new Error('poster_app.py: متن لاگ نباید فارسی و انگلیسی را در یک خط قاطی کند (v4.19.0)');
  }
}

function testEscapeClosesTopOverlay() {
  resetState();
  run(extractUiFunction('closeTopOverlay'));
  const doc = sandbox.document;
  const origQS = doc.querySelector;
  const overlayIds = ['ebPanel', 'imageModal', 'itemPreviewModal', 'randomModal', 'collectionModal', 'markWatchedModal', 'editModal'];
  let msgOpen = false;
  doc.querySelector = (sel) => String(sel).includes('message-overlay') ? (msgOpen ? makeEl() : null) : origQS(sel);
  const setOverlays = (open) => {
    overlayIds.forEach(id => { const el = doc.getElementById(id); el.style.display = open[id] || ''; });
  };
  const closed = () => JSON.parse(run('JSON.stringify(globalThis.__closedOverlays)'));
  const clearClosed = () => run('globalThis.__closedOverlays = [];');
  run(`
    globalThis.OVERLAY_CONFIG = {
      editModal: { display: 'block' }, markWatchedModal: { display: 'block' }, collectionModal: { display: 'block' },
      randomModal: { display: 'block' }, imageModal: { display: 'block' }, ebPanel: { display: 'flex' }, itemPreviewModal: { display: 'block' }
    };
    globalThis.__closedOverlays = [];
    globalThis.closeOverlay = (id) => {
      globalThis.__closedOverlays.push(id);
      const el = document.getElementById(id);
      if (el && el.style) el.style.display = 'none';
    };
  `);
  try {
    setOverlays({});
    clearClosed();
    let r = sandbox.closeTopOverlay();
    if (r !== false || closed().length !== 0) {
      throw new Error(`Escape با هیچ overlay باز نباید چیزی ببندد — r=${r} closed=${JSON.stringify(closed())} (نکتهٔ ۱۲ ممیزی)`);
    }

    // imageModal روی itemPreviewModal باز شده (z بالاتر: --z-image-viewer در برابر --z-modal)
    setOverlays({ itemPreviewModal: 'block', imageModal: 'block' });
    clearClosed();
    r = sandbox.closeTopOverlay();
    if (r !== true || JSON.stringify(closed()) !== JSON.stringify(['imageModal'])) {
      throw new Error(`Escape باید بالاترین لایه را ببندد (imageModal روی itemPreviewModal) — r=${r} closed=${JSON.stringify(closed())} (نکتهٔ ۱۲ ممیزی)`);
    }

    // ebPanel (بالاترین z: --z-panel) روی imageModal
    setOverlays({ imageModal: 'block', ebPanel: 'flex' });
    clearClosed();
    r = sandbox.closeTopOverlay();
    if (r !== true || JSON.stringify(closed()) !== JSON.stringify(['ebPanel'])) {
      throw new Error(`Escape باید ebPanel را (بالاترین z-index) ببندد — r=${r} closed=${JSON.stringify(closed())} (نکتهٔ ۱۲ ممیزی)`);
    }

    // مودال معمولی
    setOverlays({ editModal: 'block' });
    clearClosed();
    r = sandbox.closeTopOverlay();
    if (r !== true || JSON.stringify(closed()) !== JSON.stringify(['editModal'])) {
      throw new Error(`Escape باید editModal را ببندد — r=${r} closed=${JSON.stringify(closed())} (نکتهٔ ۱۲ ممیزی)`);
    }

    // پنجرهٔ پیام/تأیید باز است — خودش Esc را دارد؛ لایهٔ زیرین نباید بسته شود
    setOverlays({ editModal: 'block' });
    clearClosed();
    msgOpen = true;
    r = sandbox.closeTopOverlay();
    msgOpen = false;
    if (r !== false || closed().length !== 0) {
      throw new Error(`وقتی پنجرهٔ پیام باز است، Escape نباید مودال زیرین را ببندد — r=${r} closed=${JSON.stringify(closed())} (نکتهٔ ۱۲ ممیزی)`);
    }

    // هندلر سراسری Escape باید closeTopOverlay را صدا بزند (و defaultPrevented را رعایت کند)
    const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
    if (!/if \(event\.key === "Escape" && !event\.defaultPrevented\) \{\s*closeTopOverlay\(\);/.test(uiSrc)) {
      throw new Error('ui.js: هندلر سراسری Escape باید closeTopOverlay() را (با رعایت defaultPrevented) صدا بزند (نکتهٔ ۱۲ ممیزی)');
    }
  } finally {
    doc.querySelector = origQS;
    setOverlays({});
    run('delete globalThis.OVERLAY_CONFIG; delete globalThis.closeOverlay; delete globalThis.__closedOverlays;');
  }
}

// ===== 10. تست‌های v4.17.5 — دکمهٔ × مودال تصویر (v4.17.5 test) =====
// ── تست‌ها (v4.17.5) ────────────────────────────────────────

function testImageModalCloseButtonWired() {
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const iModal = html.indexOf('id="imageModal"');
  if (iModal === -1) throw new Error('مودال تصویر (imageModal) در index.html پیدا نشد');
  const iBtn = html.indexOf('close-image-btn', iModal);
  if (iBtn === -1) throw new Error('دکمهٔ بستن مودال تصویر (close-image-btn) پیدا نشد');
  const tagStart = html.lastIndexOf('<button', iBtn);
  const tagEnd = html.indexOf('>', iBtn);
  const tag = html.slice(tagStart, tagEnd + 1);
  if (!/onclick="closeImageModal\(\)"/.test(tag)) {
    throw new Error(`دکمهٔ × مودال تصویر باید onclick="closeImageModal()" داشته باشد (مثل بقیهٔ مودال‌ها) — الان: ${tag}`);
  }
  const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  if (!/window\.closeImageModal = \(\) => \{\s*closeOverlay\('imageModal'\);/.test(uiSrc)) {
    throw new Error('ui.js: closeImageModal باید closeOverlay(\'imageModal\') را صدا بزند');
  }
}

// ===== 11. تست‌های v4.17.6 — ترتیب دکمهٔ بمب در هدر (v4.17.6 test) =====
// ── تست‌ها (v4.17.6) ────────────────────────────────────────

function testHeaderBombLastOnLeft() {
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const iActions = html.indexOf('class="actions"');
  if (iActions === -1) throw new Error('بخش actions هدر (کلاس actions) در index.html پیدا نشد');
  const iRandom = html.indexOf('openRandomPicker()', iActions);
  const iEb = html.indexOf('openErrorBoundaryPanel()', iActions);
  const iBackup = html.indexOf('exportData()', iActions);
  const iRestore = html.indexOf("getElementById('importFile').click()", iActions);
  const iBomb = html.indexOf('clearAllData()', iActions);
  if (iBomb === -1) throw new Error('دکمهٔ پاک کردن کل دیتابیس (clearAllData) در هدر پیدا نشد');
  if (!(iRandom !== -1 && iRandom < iEb && iEb < iBackup && iBackup < iRestore && iRestore < iBomb)) {
    throw new Error(`ترتیب دکمه‌های هدر باید «تاس ← سپر ← بک‌آپ ← بازگردانی ← بمب» باشد (بمب آخرِ سمت چپ) — random=${iRandom} eb=${iEb} backup=${iBackup} restore=${iRestore} bomb=${iBomb} (v4.17.6)`);
  }
  // divider بین دکمهٔ بازگردانی و بمب (جداسازی عمل مخرب از جفت بک‌آپ/بازگردانی)
  const between = html.slice(iRestore, iBomb);
  if (!between.includes('class="divider"')) {
    throw new Error('بین دکمهٔ بازگردانی و بمب باید یک divider باشد (جداسازی عمل مخرب — v4.17.6)');
  }
  // بمب باید آخرین <button داخل navbar باشد
  const navEnd = html.indexOf('</nav>', iActions);
  const nextBtn = html.indexOf('<button', iBomb);
  if (nextBtn !== -1 && nextBtn < navEnd) {
    throw new Error('بمب باید آخرین دکمهٔ هدر باشد — بعد از آن هنوز دکمهٔ دیگری داخل navbar هست (v4.17.6)');
  }
}

// ===== 12. تست‌های v4.18.0 — تکمیل یکپارچه‌سازی (v4.18.0 tests) =====
// ── تست‌ها (v4.18.0 — تکمیل یکپارچه‌سازی) ───────────────────

function testNoStaticInlineStylesInHtml() {
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const css = readFileSync(path.join(rootDir, 'style.css'), 'utf8');
  for (const cls of ['form-row--split', 'collections-nav-search', 'collections-filter-search', 'actors-title-icon', 'actors-search-icon', 'es', 'es--sm', 'es-icon', 'es-title', 'es-hint']) {
    if (!html.includes(cls)) throw new Error(`index.html: کلاس ${cls} باید جای inline-style استاتیک را بگیرد (v4.18.0)`);
    if (!css.includes('.' + cls)) throw new Error(`style.css: قاعدهٔ کلاس .${cls} لازم است (v4.18.0)`);
  }
  const matches = html.match(/style="[^"]*"/g) || [];
  const bad = matches.filter(s => !/^style="display:\s*(none|block);?"$/.test(s));
  if (bad.length) {
    throw new Error(`index.html: هنوز inline-style استاتیک مانده (باید فقط display:none/display:block اولیه باشد) — ${JSON.stringify(bad)} (v4.18.0)`);
  }
}

function testOverlayEngineCoversLoadingAndLock() {
  const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  const coreNow = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  if (!/loadingOverlay:\s*\{\s*display:\s*'flex',\s*closeOnBackdrop:\s*false\s*\}/.test(uiSrc)) {
    throw new Error("ui.js: loadingOverlay باید در OVERLAY_CONFIG باشد (display:'flex'، closeOnBackdrop:false) (v4.18.0)");
  }
  if (!/uiLockOverlay:\s*\{\s*display:\s*'flex',\s*closeOnBackdrop:\s*false\s*\}/.test(uiSrc)) {
    throw new Error("ui.js: uiLockOverlay باید در OVERLAY_CONFIG باشد (display:'flex'، closeOnBackdrop:false) (v4.18.0)");
  }
  if (uiSrc.includes("getElementById('loadingOverlay').style.display") || coreNow.includes("getElementById('loadingOverlay').style.display")) {
    throw new Error('loadingOverlay دیگر نباید مستقیم style.display داشته باشد — از openOverlay/closeOverlay استفاده کن (v4.18.0)');
  }
  if (!coreNow.includes("openOverlay('loadingOverlay')") || !coreNow.includes("closeOverlay('loadingOverlay')")) {
    throw new Error('core.js: executeImport باید loadingOverlay را با openOverlay/closeOverlay باز/بسته کند (v4.18.0)');
  }
  if (!uiSrc.includes("openOverlay('loadingOverlay')") || !uiSrc.includes("closeOverlay('loadingOverlay')")) {
    throw new Error('ui.js: refreshItemData باید loadingOverlay را با openOverlay/closeOverlay باز/بسته کند (v4.18.0)');
  }
  if (!coreNow.includes("openOverlay('uiLockOverlay')") || !coreNow.includes("closeOverlay('uiLockOverlay')")) {
    throw new Error('core.js: lockUI/unlockUI باید uiLockOverlay را با openOverlay/closeOverlay مدیریت کنند (v4.18.0)');
  }
}

// ===== 13. تست‌های v4.18.1 — مرتب‌سازی style.css (v4.18.1 test) =====
// ── تست‌ها (v4.18.1 — مرتب‌سازی style.css) ──────────────────

function testStyleCssOrganized() {
  const css = readFileSync(path.join(rootDir, 'style.css'), 'utf8');
  // ۱) آکولادها متعادل
  const openB = (css.match(/\{/g) || []).length;
  const closeB = (css.match(/\}/g) || []).length;
  if (openB !== closeB) throw new Error(`style.css: آکولادها نامتعادل‌اند — ${openB} باز در برابر ${closeB} بسته (v4.18.1)`);
  // ۲) سربرگ بخش‌ها با قالب یک‌دست: /* ===== N. title ===== */
  const headerRe = /^\/\* ===== (\d+)\. (.+?) ===== \*\/$/gm;
  const headers = [];
  let m;
  while ((m = headerRe.exec(css))) headers.push({ n: parseInt(m[1], 10), title: m[2].trim() });
  if (headers.length < 12) throw new Error(`style.css: باید حداقل ۱۲ بخش سربرگ‌دار باشد — الان ${headers.length} بخش (v4.18.1)`);
  headers.forEach((h, i) => {
    if (h.n !== i + 1) throw new Error(`style.css: شمارهٔ بخش‌ها باید پیوسته ۱..${headers.length} باشد — بخش ${i + 1} شمارهٔ ${h.n} دارد (v4.18.1)`);
  });
  // ۳) فهرست مطالب (بلوک /* TOC ... TOC */) با سربرگ‌ها یکی باشد
  const tocM = css.match(/\/\* TOC\r?\n([\s\S]*?)\r?\nTOC \*\//);
  if (!tocM) throw new Error('style.css: فهرست مطالب (بلوک /* TOC ... TOC */) بالای فایل نیست (v4.18.1)');
  const toc = tocM[1].split('\n').map(l => l.trim()).filter(Boolean).map(l => {
    const mm = l.match(/^(\d+)\. (.+)$/);
    return mm ? { n: parseInt(mm[1], 10), title: mm[2].trim() } : null;
  }).filter(Boolean);
  if (toc.length !== headers.length) throw new Error(`style.css: تعداد فهرست مطالب (${toc.length}) با سربرگ‌ها (${headers.length}) نمی‌خواند (v4.18.1)`);
  toc.forEach((t, i) => {
    if (t.n !== headers[i].n || t.title !== headers[i].title) {
      throw new Error(`style.css: فهرست مطالب با سربرگ ${i + 1} نمی‌خواند — «${t.title}» در برابر «${headers[i].title}» (v4.18.1)`);
    }
  });
  // ۴) @mediaها همه در بخش آخر (ریسپانسیو) جمع شده‌اند
  const last = headers[headers.length - 1];
  const lastHeaderIdx = css.lastIndexOf(`/* ===== ${last.n}. ${last.title} ===== */`);
  const firstMedia = css.indexOf('@media');
  if (firstMedia !== -1 && firstMedia < lastHeaderIdx) {
    throw new Error('style.css: @mediaها باید همه در بخش آخر (ریسپانسیو) جمع شوند — هنوز @media قبل از بخش آخر هست (v4.18.1)');
  }
  // ۵) انتخابگرهای اصلی در بازچینش گم نشده‌اند
  const must = ['.ui-btn', '.act', '.modal', '.modal-content', '.md-close', '.fld-label', '.message-box', '.toast-inline', '.es', '.radar', '.item-card', '.actor-card', '.sp-card', '.sd-panel', '.eb-panel', '.collection-header', '.navbar', '.tab-button', '.tr-card', '.bulk-bar', '.app-loading-overlay', '.ui-lock-overlay', '.backup-alert', '.imdb-badge-link', '.my-rating', '.suggestions-dropdown', '.search-results-banner', '.new-season-card', '.collection-grid', '.watchlist-type-filter', '.filter-status', '.hc-list', '.rp-card', '.add-card', '.preview-top', '.image-modal', '.ui-lock-card', '.sp-details', '.sd-hero-row', '.tr-notes', '.actor-films-grid', '.genre-checkbox-grid', '.app-version-badge', '#backToTopBtn', '.fab-bulk', '.ui-btn--sm', '.act--sm', '.ui-btn--danger-outline'];
  for (const sel of must) {
    if (!css.includes(sel)) throw new Error(`style.css: انتخابگر/کلاس ${sel} در بازچینش گم شد (v4.18.1)`);
  }
  // ۶) کلاس جستجوی داخل لیست کالکشن باید مرکب باشد تا flex:none بر flex:1 پایه غلبه کند
  if (!css.includes('.actors-filter-search-wrap.collections-filter-search')) {
    throw new Error('style.css: `.actors-filter-search-wrap.collections-filter-search` باید مرکب باشد تا flex:none بر flex:1 پایه غلبه کند (v4.18.1)');
  }
}

// ===== 14. تست‌های v4.18.2 — مرتب‌سازی ui.js (v4.18.2 tests) =====
// ── تست‌ها (v4.18.2 — مرتب‌سازی ui.js) ──────────────────────

// فهرست تابع‌های top-level و window exportهای ui.js — نباید در بازچینش گم شوند
const UI_JS_TOP_FUNCTIONS = ['buildPosterHtml', 'buildImdbBadgeHtml', 'buildMyRatingHtml', 'buildGenreTagsHtml', 'renderItemCard', 'updateFilterStatusBox', 'prepareAndRenderWatched', '_updateWatchedResultsBanner', 'prepareAndRenderWatchlist', '_updateWatchlistResultsBanner', 'createNewCollection', 'loadCollectionsList', 'selectCollection', 'renderCurrentCollectionItems', 'deleteCurrentCollection', 'addItemToCollection', '_sdBarRow', '_sdStatLine', '_sdPanel', '_computeStatsData', '_sdHeroRow', '_sdInsight', '_sdComposition', '_sdRatingAndGenres', '_sdCountries', '_sdGapsPanel', '_sdRewatchPanel', '_sdPacePanel', '_sdTimeline', '_sdTopLists', 'getStatsPanelPlan', 'renderStats', 'checkBackupReminder', 'openOverlay', 'closeOverlay', 'closeTopOverlay', 'setupActorStripScroll', '_afterFormatChange', '_fmtBytes', 'updateDatePreview', 'refreshSettingsLive', 'renderStatsPanelsSetting', 'moveStatsPanel', 'toggleStatsPanel', '_applySettingsEverywhere', 'resetSettingsSection', 'exportSettingsOnly', 'importSettingsFile', 'copyDiagnostics', '_spNorm', 'setupSettingsPanel', 'setupScrollToTopButton', 'generateLinkedNames', 'checkAndRenderNewSeasons', '_resetAllFilterState', 'updateBulkUI', 'runSilentHealer', 'renderWatchlistBests', 'renderWatchQueue', 'renderTrash', '_trashCardHtml', 'restoreFromTrash', 'deleteForever', 'getPopularNotes', 'renderActorSearchResults', 'fetchActorDetails', 'fetchActorFilmography', 'renderActorsTab', '_silentGenderFixer', 'renderActorCard', '_ebBindList', '_ebCopyEntry'];
const UI_JS_WINDOW_EXPORTS = ['exitFocusView', 'exitWatchlistFocusView', 'filterCollectionsNav', 'applyCollectionFilter', 'editCurrentCollectionName', 'removeFromCurrentCollection', 'openCollectionModal', 'closeCollectionModal', 'dismissBackupAlert', 'markAsWatched', 'closeMarkWatchedModal', 'submitMarkWatched', 'toggleReWatch', 'openEditModal', 'closeModal', 'openItemPreview', 'closeItemPreview', 'previewEditItem', 'previewGoToFullList', 'scrollToTop', 'saveSetting', 'openSettingFocus', 'spClearDirty', 'clearAllData', 'refreshItemData', 'openImageModal', 'closeImageModal', 'filterByPerson', 'performQuickCheck', 'filterByGenreClick', 'exportCSV', 'moveToWatchlistForNewSeason', 'ignoreSeriesUpdate', 'switchWatchlistTab', 'clearAllFilters', 'toggleBulkMode', 'handleBulkSelect', 'bulkDelete', 'bulkAddToCollection', 'openRandomPicker', 'closeRandomModal', 'pickRandomMovie', 'runDrArchive', 'fixHealthIssue', 'filterByCountryUI', 'filterByRatingUI', 'statsDrillDown', 'toggleWatchQueue', 'moveQueueItem', 'pinQueueToTop', 'handleNoteSuggestions', 'handleModalNoteSuggestions', 'searchAndAddActor', 'confirmAddActor', 'applyActorFilters', 'addFilmFromActorCard', 'refreshActorData', 'deleteActor', 'renderUpdateLogCard', 'openErrorBoundaryPanel', 'closeErrorBoundaryPanel', 'ebApplyFilter', 'ebRender', 'ebCopyForClaude', 'ebClearAll'];

function testUiJsOrganized() {
  const src = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  // ۱) آکولادها متعادل
  const openB = (src.match(/\{/g) || []).length;
  const closeB = (src.match(/\}/g) || []).length;
  if (openB !== closeB) throw new Error(`ui.js: آکولادها نامتعادل‌اند — ${openB} باز در برابر ${closeB} بسته (v4.18.2)`);
  // ۲) سربرگ بخش‌ها با قالب یک‌دست: // ===== N. title =====
  const headerRe = /^\/\/ ===== (\d+)\. (.+?) =====\s*$/gm;
  const headers = [];
  let m;
  while ((m = headerRe.exec(src))) headers.push({ n: parseInt(m[1], 10), title: m[2].trim(), idx: m.index });
  if (headers.length < 12) throw new Error(`ui.js: باید حداقل ۱۲ بخش سربرگ‌دار باشد — الان ${headers.length} بخش (v4.18.2)`);
  headers.forEach((h, i) => {
    if (h.n !== i + 1) throw new Error(`ui.js: شمارهٔ بخش‌ها باید پیوسته ۱..${headers.length} باشد — بخش ${i + 1} شمارهٔ ${h.n} دارد (v4.18.2)`);
  });
  // ۳) فهرست مطالب (بلوک // TOC ... // TOC) بالای فایل و دقیقاً مطابق سربرگ‌ها
  const tocM = src.match(/\/\/ TOC\r?\n([\s\S]*?)\r?\n\/\/ TOC\b/);
  if (!tocM) throw new Error('ui.js: فهرست مطالب (بلوک // TOC ... // TOC) بالای فایل نیست (v4.18.2)');
  if (tocM.index > headers[0].idx) throw new Error('ui.js: فهرست مطالب باید قبل از اولین سربرگ بخش باشد (v4.18.2)');
  const toc = tocM[1].split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const mm = l.replace(/^\/\/\s*/, '').match(/^(\d+)\. (.+)$/);
    return mm ? { n: parseInt(mm[1], 10), title: mm[2].trim() } : null;
  }).filter(Boolean);
  if (toc.length !== headers.length) throw new Error(`ui.js: تعداد فهرست مطالب (${toc.length}) با سربرگ‌ها (${headers.length}) نمی‌خواند (v4.18.2)`);
  toc.forEach((t, i) => {
    if (t.n !== headers[i].n || t.title !== headers[i].title) {
      throw new Error(`ui.js: فهرست مطالب با سربرگ ${i + 1} نمی‌خواند — «${t.title}» در برابر «${headers[i].title}» (v4.18.2)`);
    }
  });
  // ۴) هیچ بخشی خالی نیست (بعد از هر سربرگ، دست‌کم یک خط کد غیرکامنت تا سربرگ بعدی)
  headers.forEach((h, i) => {
    const start = src.indexOf('\n', h.idx) + 1;
    const end = i + 1 < headers.length ? headers[i + 1].idx : src.length;
    const body = src.slice(start, end);
    const hasCode = body.split(/\r?\n/).some(line => {
      const t = line.trim();
      return t && !t.startsWith('//') && !t.startsWith('/*') && !t.startsWith('*') && !t.startsWith('*/');
    });
    if (!hasCode) throw new Error(`ui.js: بخش ${h.n} («${h.title}») هیچ کدی ندارد (v4.18.2)`);
  });
}

function testUiJsFunctionsPreserved() {
  const src = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  const missing = UI_JS_TOP_FUNCTIONS.filter(name => !new RegExp(`^(?:async\\s+)?function\\s+${name}\\s*\\(`, 'm').test(src));
  if (missing.length) throw new Error(`ui.js: این تابع‌های top-level در بازچینش گم شدند — ${missing.join('، ')} (v4.18.2)`);
  const total = (src.match(/^(?:async\s+)?function\s+[A-Za-z0-9_$]+\s*\(/gm) || []).length;
  if (total < UI_JS_TOP_FUNCTIONS.length) throw new Error(`ui.js: تعداد تابع‌های top-level (${total}) از ${UI_JS_TOP_FUNCTIONS.length} کمتر است (v4.18.2)`);
}

function testUiJsWindowExportsPreserved() {
  const src = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  const missing = UI_JS_WINDOW_EXPORTS.filter(name => !new RegExp(`window\\.${name}\\s*=`).test(src));
  if (missing.length) throw new Error(`ui.js: این window exportها در بازچینش گم شدند — ${missing.join('، ')} (v4.18.2)`);
}

// ===== 15. تست‌های v4.18.3 — جای بلوک‌های ui.js (v4.18.3 test) =====
// ── تست‌ها (v4.18.3 — مرتب‌کردن بلوک‌های کد) ──────────────────

function testUiJsBlocksInRightSections() {
  const src = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  const headerRe = /^\/\/ ===== (\d+)\. (.+?) =====\s*$/gm;
  const marks = [];
  let m;
  while ((m = headerRe.exec(src))) marks.push({ n: parseInt(m[1], 10), idx: m.index });
  if (marks.length < 23) throw new Error(`ui.js: برای تست جای بلوک‌ها باید ۲۳ سربرگ بخش باشد — الان ${marks.length} (v4.18.3)`);
  const sectionOf = (idx) => {
    let s = 0;
    for (const h of marks) { if (h.idx < idx) s = h.n; else break; }
    return s;
  };
  const mustBeIn = [
    ['function buildPosterHtml(', 1],
    ['function prepareAndRenderWatchlist(', 3],
    ['function addItemToCollection(', 4],
    ['function renderStats(', 5],
    ['function checkBackupReminder(', 6],
    ["document.getElementById('editForm').addEventListener('submit'", 7],
    ['window.markAsWatched', 7],
    ['function openOverlay(', 8],
    ['function setupSettingsPanel(', 10],
    ['window.renderUpdateLogCard', 10],
    ['function setupScrollToTopButton(', 11],
    ['window.openImageModal', 12],
    ['function generateLinkedNames(', 13],
    ['function checkAndRenderNewSeasons(', 14],
    ['function _resetAllFilterState(', 15],
    ['async function runSilentHealer(', 16],
    ['window.filterByCountryUI', 17],
    ['function renderWatchlistBests(', 18],
    ['function renderWatchQueue(', 19],
    ['function renderTrash(', 20],
    ['function getPopularNotes(', 21],
    ['function renderActorsTab(', 22],
    ['function _ebBindList(', 23]
  ];
  for (const [needle, want] of mustBeIn) {
    const idx = src.indexOf(needle);
    if (idx === -1) throw new Error(`ui.js: «${needle}» پیدا نشد (v4.18.3)`);
    const got = sectionOf(idx);
    if (got !== want) throw new Error(`ui.js: «${needle}» باید در بخش ${want} باشد — الان در بخش ${got} است (v4.18.3)`);
  }
}

// ===== 16. تست‌های v4.18.4 — مرتب‌سازی core.js (v4.18.4 tests) =====
// ── تست‌ها (v4.18.4 — مرتب‌سازی core.js) ─────────────────────

const CORE_JS_FUNCTIONS = ['_dateLocale', 'fmtDate', 'fmtNum', 'sanitizeSetting', 'itemMatchesYearFilter', 'itemMatchesCountryFilter', 'showToast', 'logUpdate', 'loadUpdateLogs', '_msgEscape', '_msgBox', '_msgWire', 'showOverlayMessage', 'showCustomAlert', 'showCustomConfirm', 'showCustomPrompt', '_initErrorBoundary', '_showStatusReport', '_probeHost', 'lockUI', 'unlockUI', 'showImportChoiceOverlay', 'normalizeCountries', 'escapeHtml', 'emptyStateHtml', 'sanitizeUrl', 'hasImdbRating', 'imdbRatingText', 'debounce', 'setupGlobalEventListeners', '_applyAppearanceClasses', 'loadSettings', 'saveSettingsToStorage', 'loadSettingsFromDB', 'applyTheme', 'renderThemeSelector', 'updateHealthStats', 'loadData', 'loadCollectionsData', 'loadActorsData', 'saveData', 'refreshCurrentTab', 'moveItemToTrash', 'normalizeString', 'getSearchMatchScore', 'filterAndRankBySearch', 'extractTitleAndYear', 'fetchMetadata', 'fetchOmdbData', 'fetchTmdbData', 'populateFormWithData', 'mapGenres', 'setupInfiniteScroll', 'triggerLoadForId', '_clearBatchTracking', 'collapseBatch', 'expandBatch', '_getWindowingObserver', '_safeRenderItemCard', 'loadNextBatch', 'executeImport', '_tmdbFallbackSearch', '_applyTmdbDetails', '_bgFetch', '_classifyUpdateError', '_updateFailReason', '_isCoolingDown', 'runBackgroundUpdate', 'fetchActorFullData', 'runActorBackgroundUpdate', 'sortLibrary', 'setupTabs', 'renderGenreCheckboxes', 'renderGenreFilterOptions', 'renderCountryFilterOptions', 'setupFormListeners', 'syncFilterUI', '_trashRetentionMs', 'countTrashOlderThan', 'cleanupTrash', 'pruneUpdateLogs', 'syncAppVersionToHeader'];
const CORE_JS_WINDOW_EXPORTS = ['runSystemHealthCheck', 'saveDisplaySettings', 'saveAppearanceSettings', 'saveBehaviorSettings', 'saveApiKeys', 'saveDataSource', 'testApiConnection', 'saveUpdateSettings', 'getBgUpdateStatus', 'resetDailyUpdateCount', 'deleteItem', 'checkDuplicateSimple', 'handleTitleLiveCheck', 'fillFormFromSuggestion', 'exportData', 'importData', 'handleMasterSearch', 'clearGlobalSearch', 'setWatchlistFilter', 'filterByGenre', 'changeSort', 'collectionSortMode', 'applyCollectionSort', 'sortArrayForCollection', 'actorSortMode', 'applyActorSort'];
const CORE_JS_STATE_NAMES = ['DB_NAME', 'DB_VERSION', 'APP_VERSION', 'APP_BUILD_DATE', 'APP_THEMES', 'DEFAULT_SETTINGS', 'db', 'mediaLibrary', 'collectionsLibrary', 'actorsLibrary', 'updateLogsCache', 'appSettings', 'SETTINGS_SCHEMA', 'SETTINGS_SECTIONS', 'currentSortMethod', 'currentGenreFilter', 'uiRatingFilter', 'currentCountryFilter', 'currentYearFilter', 'collectionsNavFilter', 'watchlistTypeFilter', 'isBulkMode', 'selectedItems', 'hasUnsavedChanges', 'filteredMovies', 'filteredSeries', 'filteredRewatch', 'filteredUnwatched', 'filteredNewSeasons', 'filteredCollectionItems', 'indices', 'WINDOWING_ENABLED', 'MAX_EXPANDED_BATCHES', '_renderedBatches', '_windowingObserver', 'genreMap', 'allGenres', '_MSG_TONES', '_UPDATE_COOLDOWN_MS', '_bgLastHost', '_bgUpdateRunning', '_bgActorUpdateRunning', 'ACTOR_POLITE_DELAY_MS', 'form', '_debouncedSearch'];

function testCoreJsOrganized() {
  const src = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  // ۱) آکولادها متعادل
  const openB = (src.match(/\{/g) || []).length;
  const closeB = (src.match(/\}/g) || []).length;
  if (openB !== closeB) throw new Error(`core.js: آکولادها نامتعادل‌اند — ${openB} باز در برابر ${closeB} بسته (v4.18.4)`);
  // ۲) سربرگ بخش‌ها با قالب یک‌دست: // ===== N. title =====
  const headerRe = /^\/\/ ===== (\d+)\. (.+?) =====\s*$/gm;
  const headers = [];
  let m;
  while ((m = headerRe.exec(src))) headers.push({ n: parseInt(m[1], 10), title: m[2].trim(), idx: m.index });
  if (headers.length < 12) throw new Error(`core.js: باید حداقل ۱۲ بخش سربرگ‌دار باشد — الان ${headers.length} بخش (v4.18.4)`);
  headers.forEach((h, i) => {
    if (h.n !== i + 1) throw new Error(`core.js: شمارهٔ بخش‌ها باید پیوسته ۱..${headers.length} باشد — بخش ${i + 1} شمارهٔ ${h.n} دارد (v4.18.4)`);
  });
  // ۳) فهرست مطالب (بلوک // TOC ... // TOC) بالای فایل و دقیقاً مطابق سربرگ‌ها
  const tocM = src.match(/\/\/ TOC\r?\n([\s\S]*?)\r?\n\/\/ TOC\b/);
  if (!tocM) throw new Error('core.js: فهرست مطالب (بلوک // TOC ... // TOC) بالای فایل نیست (v4.18.4)');
  if (tocM.index > headers[0].idx) throw new Error('core.js: فهرست مطالب باید قبل از اولین سربرگ بخش باشد (v4.18.4)');
  const toc = tocM[1].split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const mm = l.replace(/^\/\/\s*/, '').match(/^(\d+)\. (.+)$/);
    return mm ? { n: parseInt(mm[1], 10), title: mm[2].trim() } : null;
  }).filter(Boolean);
  if (toc.length !== headers.length) throw new Error(`core.js: تعداد فهرست مطالب (${toc.length}) با سربرگ‌ها (${headers.length}) نمی‌خواند (v4.18.4)`);
  toc.forEach((t, i) => {
    if (t.n !== headers[i].n || t.title !== headers[i].title) {
      throw new Error(`core.js: فهرست مطالب با سربرگ ${i + 1} نمی‌خواند — «${t.title}» در برابر «${headers[i].title}» (v4.18.4)`);
    }
  });
  // ۴) هیچ بخشی خالی نیست (بعد از هر سربرگ، دست‌کم یک خط کد غیرکامنت تا سربرگ بعدی)
  headers.forEach((h, i) => {
    const start = src.indexOf('\n', h.idx) + 1;
    const end = i + 1 < headers.length ? headers[i + 1].idx : src.length;
    const body = src.slice(start, end);
    const hasCode = body.split(/\r?\n/).some(line => {
      const t = line.trim();
      return t && !t.startsWith('//') && !t.startsWith('/*') && !t.startsWith('*') && !t.startsWith('*/');
    });
    if (!hasCode) throw new Error(`core.js: بخش ${h.n} («${h.title}») هیچ کدی ندارد (v4.18.4)`);
  });
}

function testCoreJsDeclarationsPreserved() {
  const src = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  const missingFns = CORE_JS_FUNCTIONS.filter(name => !new RegExp(`^(?:async\\s+)?function\\s+${name}\\s*\\(`, 'm').test(src));
  if (missingFns.length) throw new Error(`core.js: این تابع‌های top-level در بازچینش گم شدند — ${missingFns.join('، ')} (v4.18.4)`);
  const missingWin = CORE_JS_WINDOW_EXPORTS.filter(name => !new RegExp(`window\\.${name}\\s*=`).test(src));
  if (missingWin.length) throw new Error(`core.js: این window exportها در بازچینش گم شدند — ${missingWin.join('، ')} (v4.18.4)`);
  const missingState = CORE_JS_STATE_NAMES.filter(name => !new RegExp(`^(?:const|let|var)\\s+${name}\\b`, 'm').test(src));
  if (missingState.length) throw new Error(`core.js: این متغیر/ثابت‌های top-level در بازچینش گم شدند — ${missingState.join('، ')} (v4.18.4)`);
}

// ===== 17. تست‌های v4.18.5 — جای بلوک‌های core.js (v4.18.5 test) =====
// ── تست‌ها (v4.18.5 — مرتب‌کردن بلوک‌های کد core.js) ──────────

function testCoreJsBlocksInRightSections() {
  const src = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  const headerRe = /^\/\/ ===== (\d+)\. (.+?) =====\s*$/gm;
  const marks = [];
  let m;
  while ((m = headerRe.exec(src))) marks.push({ n: parseInt(m[1], 10), idx: m.index });
  if (marks.length < 25) throw new Error(`core.js: برای تست جای بلوک‌ها باید ۲۵ سربرگ بخش باشد — الان ${marks.length} (v4.18.5)`);
  const sectionOf = (idx) => {
    let s = 0;
    for (const h of marks) { if (h.idx < idx) s = h.n; else break; }
    return s;
  };
  const mustBeIn = [
    ['const DB_NAME = ', 1],
    ['function fmtDate(value, opts) {', 2],
    ['const SETTINGS_SCHEMA = {', 3],
    ['let currentSortMethod = ', 4],
    ['const WINDOWING_ENABLED = true;', 5],
    ['const genreMap = {', 6],
    ['const allGenres = Object.keys(genreMap).sort', 6],
    ['function showToast(message, options = {}) {', 7],
    ['const _MSG_TONES = {', 8],
    ['function _initErrorBoundary() {', 9],
    ['function lockUI(message = ', 10],
    ["document.addEventListener('DOMContentLoaded'", 12],
    ['function loadSettings() {', 13],
    ['async function loadData() {', 14],
    ['function getSearchMatchScore(item, normTerm) {', 15],
    ['window.checkDuplicateSimple = async () => {', 16],
    ['async function fetchMetadata() {', 17],
    ["const form = document.getElementById('entryForm');", 18],
    ['function setupInfiniteScroll() {', 19],
    ['window.exportData = async () => {', 20],
    ['async function _tmdbFallbackSearch(item) {', 21],
    ['const ACTOR_POLITE_DELAY_MS = 1000;', 22],
    ['function sortLibrary() {', 23],
    ['function syncAppVersionToHeader() {', 24],
    ['window.collectionSortMode = ', 25]
  ];
  for (const [needle, want] of mustBeIn) {
    const idx = src.indexOf(needle);
    if (idx === -1) throw new Error(`core.js: «${needle}» پیدا نشد (v4.18.5)`);
    const got = sectionOf(idx);
    if (got !== want) throw new Error(`core.js: «${needle}» باید در بخش ${want} باشد — الان در بخش ${got} است (v4.18.5)`);
  }
}

// ===== 18. تست‌های v4.18.6 — مرتب‌سازی index.html (v4.18.6 tests) =====
// ── تست‌ها (v4.18.6 — مرتب‌سازی index.html) ───────────────────

const INDEX_HTML_MUST_IDS = ['backupReminder', 'backupReminderText', 'headerVersion', 'masterSearchInput', 'clearSearchBtn', 'quickSearchResults', 'eb-nav-btn', 'eb-badge', 'importFile', 'tabBtn-watched', 'tabBtn-watchlist', 'tabBtn-collections', 'tabBtn-actors', 'tabBtn-stats', 'tabBtn-settings', 'actors', 'trash', 'watched', 'watchlist', 'collections', 'stats', 'settings', 'actorSearchInput', 'actorSearchResults', 'actorsFilterBar', 'actorFilterInput', 'actorSortSelect', 'actorFilterCount', 'actorsResultsBanner', 'actorsFemaleRow', 'actorsFemaleCount', 'actorsFemaleGrid', 'actorsMaleRow', 'actorsMaleCount', 'actorsMaleGrid', 'actorsEmptyState', 'trashRetentionNote', 'trashCount', 'trashList', 'entryForm', 'typeMovie', 'typeSeries', 'statusWatched', 'statusWatchlist', 'title', 'fetchBtn', 'titleSuggestions', 'year', 'ratingField', 'rating', 'watchedToField', 'watched_to', 'imdbLink', 'imdbRatingHidden', 'runtimeHidden', 'directorHidden', 'actorsHidden', 'posterHidden', 'imdbIdHidden', 'totalEpisodesHidden', 'totalSeasonsHidden', 'countryHidden', 'genreCheckboxes', 'noteInputContainer', 'notes', 'noteSuggestions', 'sortSelect', 'genreFilterSelect', 'countryFilterSelect', 'ratingFilterSelect', 'watchedResultsBanner', 'movieCount', 'movieList', 'seriesCount', 'seriesList', 'watchQueueContainer', 'watchQueueHeaderText', 'watchQueueList', 'watchlistBestsContainer', 'watchlistBestsHeaderText', 'watchlistBestsList', 'newSeasonAlertContainer', 'newSeasonList', 'watchlistSortSelect', 'watchlistGenreFilterSelect', 'watchlistCountryFilterSelect', 'watchlistRatingFilterSelect', 'watchlistFilterRow2', 'watchlistResultsBanner', 'rewatchCount', 'rewatchList', 'newSeasonQueueCount', 'unwatchedCount', 'newSeasonQueueList', 'unwatchedList', 'collectionsNavFilterInput', 'collectionsList', 'activeCollectionHeader', 'activeCollectionTitle', 'activeCollectionCount', 'collectionSortSelect', 'collectionFilterInput', 'collectionResultsBanner', 'collectionItemsList', 'spSearch', 'spSearchClear', 'spNav', 'sp-appearance', 'sp-behavior', 'sp-stats', 'sp-sources', 'sp-updates', 'sp-data', 'sp-about', 'spEmpty', 'backToTopBtn', 'editModal', 'modalTitle', 'editForm', 'editId', 'editRating', 'modalWatchedToContainer', 'editWatchedTo', 'modalGenreCheckboxes', 'editImdbLink', 'editNotes', 'editNoteSugg', 'markWatchedModal', 'mw-title', 'mw-id', 'mw-rating', 'mw-series-section', 'mw-watched-to', 'mw-notes', 'mwNoteSugg', 'collectionModal', 'collectionModalList', 'itemPreviewModal', 'previewModalBody', 'randomModal', 'randomResultContent', 'loadingOverlay', 'imageModal', 'fullImage', 'fullImageCaption', 'bulkActionBar', 'selectedCount', 'ebPanel', 'eb-panel-count', 'eb-real-count', 'eb-net-count', 'eb-search', 'eb-hide-network', 'eb-group', 'eb-hint', 'eb-log-list', 'eb-footer-info'];

function testIndexHtmlOrganized() {
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  // ۱) سربرگ بخش‌ها با قالب یک‌دست: <!-- ===== N. title ===== -->
  const headerRe = /^<!-- ===== (\d+)\. (.+?) ===== -->\s*$/gm;
  const headers = [];
  let m;
  while ((m = headerRe.exec(html))) headers.push({ n: parseInt(m[1], 10), title: m[2].trim(), idx: m.index });
  if (headers.length < 12) throw new Error(`index.html: باید حداقل ۱۲ بخش سربرگ‌دار باشد — الان ${headers.length} بخش (v4.18.6)`);
  headers.forEach((h, i) => {
    if (h.n !== i + 1) throw new Error(`index.html: شمارهٔ بخش‌ها باید پیوسته ۱..${headers.length} باشد — بخش ${i + 1} شمارهٔ ${h.n} دارد (v4.18.6)`);
  });
  // ۲) فهرست مطالب (بلوک <!-- TOC ... TOC -->) بالای فایل و دقیقاً مطابق سربرگ‌ها
  const tocM = html.match(/<!-- TOC\r?\n([\s\S]*?)\r?\nTOC -->/);
  if (!tocM) throw new Error('index.html: فهرست مطالب (بلوک <!-- TOC ... TOC -->) بالای فایل نیست (v4.18.6)');
  if (tocM.index > headers[0].idx) throw new Error('index.html: فهرست مطالب باید قبل از اولین سربرگ بخش باشد (v4.18.6)');
  const toc = tocM[1].split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const mm = l.match(/^(\d+)\. (.+)$/);
    return mm ? { n: parseInt(mm[1], 10), title: mm[2].trim() } : null;
  }).filter(Boolean);
  if (toc.length !== headers.length) throw new Error(`index.html: تعداد فهرست مطالب (${toc.length}) با سربرگ‌ها (${headers.length}) نمی‌خواند (v4.18.6)`);
  toc.forEach((t, i) => {
    if (t.n !== headers[i].n || t.title !== headers[i].title) {
      throw new Error(`index.html: فهرست مطالب با سربرگ ${i + 1} نمی‌خواند — «${t.title}» در برابر «${headers[i].title}» (v4.18.6)`);
    }
  });
  // ۳) هیچ بخشی خالی نیست (بعد از هر سربرگ، دست‌کم یک خط محتوای غیرکامنت تا سربرگ بعدی)
  headers.forEach((h, i) => {
    const start = html.indexOf('\n', h.idx) + 1;
    const end = i + 1 < headers.length ? headers[i + 1].idx : html.length;
    const body = html.slice(start, end);
    const hasCode = body.split(/\r?\n/).some(line => {
      const t = line.trim();
      return t && !t.startsWith('<!--') && !t.startsWith('//') && !t.startsWith('/*') && !t.startsWith('*') && !t.startsWith('-->');
    });
    if (!hasCode) throw new Error(`index.html: بخش ${h.n} («${h.title}») هیچ محتوایی ندارد (v4.18.6)`);
  });
}

function testIndexHtmlIdsPreserved() {
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const all = html.match(/\bid="[A-Za-z0-9_-]+"/g) || [];
  if (all.length < 196) throw new Error(`index.html: تعداد idها از ۱۹۶ کمتر شد — الان ${all.length} (v4.18.6)`);
  const missing = INDEX_HTML_MUST_IDS.filter(id => !html.includes(`id="${id}"`));
  if (missing.length) throw new Error(`index.html: این idها در بازچینش گم شدند — ${missing.join('، ')} (v4.18.6)`);
}

// ===== 19. تست‌های v4.18.7 — مرتب‌سازی poster_app.py (v4.18.7 tests) =====
// ── تست‌ها (v4.18.7 — مرتب‌سازی poster_app.py) ────────────────

const POSTER_PY_METHODS = ['__init__', 'on_closing', 'create_widgets', '_sync_actor_children', 'log', '_ui_update_due', '_set_progress', '_set_status', 'browse_file', 'show_help', 'get_optimized_url', 'optimize_poster_file', '_is_valid_image_file', '_is_image_response', 'start_download_thread', 'download_process', 'reset_ui'];

function testPosterPyOrganized() {
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  // ۱) سربرگ بخش‌ها با قالب یک‌دست: # ===== N. title =====
  const headerRe = /^# ===== (\d+)\. (.+?) =====\s*$/gm;
  const headers = [];
  let m;
  while ((m = headerRe.exec(py))) headers.push({ n: parseInt(m[1], 10), title: m[2].trim(), idx: m.index });
  if (headers.length < 8) throw new Error(`poster_app.py: باید حداقل ۸ بخش سربرگ‌دار باشد — الان ${headers.length} بخش (v4.18.7)`);
  headers.forEach((h, i) => {
    if (h.n !== i + 1) throw new Error(`poster_app.py: شمارهٔ بخش‌ها باید پیوسته ۱..${headers.length} باشد — بخش ${i + 1} شمارهٔ ${h.n} دارد (v4.18.7)`);
  });
  // ۲) فهرست مطالب (بلوک # TOC ... # TOC) بالای فایل و دقیقاً مطابق سربرگ‌ها
  const tocM = py.match(/^# TOC\r?\n([\s\S]*?)\r?\n# TOC\s*$/m);
  if (!tocM) throw new Error('poster_app.py: فهرست مطالب (بلوک # TOC ... # TOC) بالای فایل نیست (v4.18.7)');
  if (tocM.index > headers[0].idx) throw new Error('poster_app.py: فهرست مطالب باید قبل از اولین سربرگ بخش باشد (v4.18.7)');
  const toc = tocM[1].split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const mm = l.replace(/^#\s*/, '').match(/^(\d+)\. (.+)$/);
    return mm ? { n: parseInt(mm[1], 10), title: mm[2].trim() } : null;
  }).filter(Boolean);
  if (toc.length !== headers.length) throw new Error(`poster_app.py: تعداد فهرست مطالب (${toc.length}) با سربرگ‌ها (${headers.length}) نمی‌خواند (v4.18.7)`);
  toc.forEach((t, i) => {
    if (t.n !== headers[i].n || t.title !== headers[i].title) {
      throw new Error(`poster_app.py: فهرست مطالب با سربرگ ${i + 1} نمی‌خواند — «${t.title}» در برابر «${headers[i].title}» (v4.18.7)`);
    }
  });
  // ۳) هیچ بخشی خالی نیست (بعد از هر سربرگ، دست‌کم یک خط کد غیرکامنت تا سربرگ بعدی)
  headers.forEach((h, i) => {
    const start = py.indexOf('\n', h.idx) + 1;
    const end = i + 1 < headers.length ? headers[i + 1].idx : py.length;
    const body = py.slice(start, end);
    const hasCode = body.split(/\r?\n/).some(line => {
      const t = line.trim();
      return t && !t.startsWith('#');
    });
    if (!hasCode) throw new Error(`poster_app.py: بخش ${h.n} («${h.title}») هیچ کدی ندارد (v4.18.7)`);
  });
}

function testPosterPyDeclarationsPreserved() {
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  if (!/^class PosterDownloaderApp:\s*$/m.test(py)) throw new Error('poster_app.py: کلاس PosterDownloaderApp پیدا نشد (v4.18.7)');
  const missing = POSTER_PY_METHODS.filter(name => !new RegExp(`^    def ${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*\\(`, 'm').test(py));
  if (missing.length) throw new Error(`poster_app.py: این متدها در بازچینش گم شدند — ${missing.join('، ')} (v4.18.7)`);
  if (!/^if __name__ == "__main__":/m.test(py)) throw new Error('poster_app.py: بخش اجرای اصلی (if __name__) پیدا نشد (v4.18.7)');
  for (const flag of ['REQUESTS_INSTALLED', 'PIL_INSTALLED']) {
    if (!new RegExp(`^\\s*${flag}\\s*=`, 'm').test(py)) throw new Error(`poster_app.py: متغیر ${flag} در بازچینش گم شد (v4.18.7)`);
  }
}

// ── تست‌ها (v4.18.8 — مرتب‌سازی tests/run-tests.mjs) ──────────

function testRunTestsFileOrganized() {
  const src = readFileSync(path.join(rootDir, 'tests', 'run-tests.mjs'), 'utf8');
  // ۱) سربرگ بخش‌ها با قالب یک‌دست: // ===== N. title =====
  const headerRe = /^\/\/ ===== (\d+)\. (.+?) =====\s*$/gm;
  const headers = [];
  let m;
  while ((m = headerRe.exec(src))) headers.push({ n: parseInt(m[1], 10), title: m[2].trim(), idx: m.index });
  if (headers.length < 12) throw new Error(`tests/run-tests.mjs: باید حداقل ۱۲ بخش سربرگ‌دار باشد — الان ${headers.length} بخش (v4.18.8)`);
  headers.forEach((h, i) => {
    if (h.n !== i + 1) throw new Error(`tests/run-tests.mjs: شمارهٔ بخش‌ها باید پیوسته ۱..${headers.length} باشد — بخش ${i + 1} شمارهٔ ${h.n} دارد (v4.18.8)`);
  });
  // ۲) فهرست مطالب (بلوک // TOC ... // TOC) بالای فایل و دقیقاً مطابق سربرگ‌ها
  const tocM = src.match(/^\/\/ TOC\r?\n([\s\S]*?)\r?\n\/\/ TOC\s*$/m);
  if (!tocM) throw new Error('tests/run-tests.mjs: فهرست مطالب (بلوک // TOC ... // TOC) بالای فایل نیست (v4.18.8)');
  if (tocM.index > headers[0].idx) throw new Error('tests/run-tests.mjs: فهرست مطالب باید قبل از اولین سربرگ بخش باشد (v4.18.8)');
  const toc = tocM[1].split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const mm = l.replace(/^\/\/\s*/, '').match(/^(\d+)\. (.+)$/);
    return mm ? { n: parseInt(mm[1], 10), title: mm[2].trim() } : null;
  }).filter(Boolean);
  if (toc.length !== headers.length) throw new Error(`tests/run-tests.mjs: تعداد فهرست مطالب (${toc.length}) با سربرگ‌ها (${headers.length}) نمی‌خواند (v4.18.8)`);
  toc.forEach((t, i) => {
    if (t.n !== headers[i].n || t.title !== headers[i].title) {
      throw new Error(`tests/run-tests.mjs: فهرست مطالب با سربرگ ${i + 1} نمی‌خواند — «${t.title}» در برابر «${headers[i].title}» (v4.18.8)`);
    }
  });
  // ۳) هیچ بخشی خالی نیست
  headers.forEach((h, i) => {
    const start = src.indexOf('\n', h.idx) + 1;
    const end = i + 1 < headers.length ? headers[i + 1].idx : src.length;
    const body = src.slice(start, end);
    const hasCode = body.split(/\r?\n/).some(line => {
      const t = line.trim();
      return t && !t.startsWith('//');
    });
    if (!hasCode) throw new Error(`tests/run-tests.mjs: بخش ${h.n} («${h.title}») هیچ کدی ندارد (v4.18.8)`);
  });
  // ۴) تابع‌های تست و ورودی‌های آرایهٔ tests سر جایشان هستند
  const testFns = src.match(/^(?:async\s+)?function test[A-Za-z0-9_]+\(/gm) || [];
  if (testFns.length < 38) throw new Error(`tests/run-tests.mjs: تعداد تابع‌های تست از ۳۸ کمتر شد — الان ${testFns.length} (v4.18.8)`);
  const arrStart = src.indexOf('const tests = [');
  const arrEnd = arrStart === -1 ? -1 : src.indexOf('\n];', arrStart);
  if (arrStart === -1 || arrEnd === -1) throw new Error('tests/run-tests.mjs: آرایهٔ tests پیدا نشد (v4.18.8)');
  const entries = (src.slice(arrStart, arrEnd).match(/^\s*\['/gm) || []).length;
  if (entries < 38) throw new Error(`tests/run-tests.mjs: تعداد ورودی‌های آرایهٔ tests از ۳۸ کمتر شد — الان ${entries} (v4.18.8)`);
}

// ===== 20. تست‌های v4.18.9 — حذف کد مرده hexToRgba (Dead code removal) =====
// ── تست‌ها (v4.18.9 — حذف کد مرده hexToRgba) ──────────────────

function testHexToRgbaRemoved() {
  for (const f of ['core.js', 'ui.js', 'index.html', 'poster_app.py']) {
    const src = readFileSync(path.join(rootDir, f), 'utf8');
    if (/\bhexToRgba\b/.test(src)) throw new Error(`${f}: hexToRgba باید حذف شده باشد — هنوز تعریف/استفاده شده (v4.18.9)`);
  }
}

// ===== 21. تست‌های v4.18.10 — سرعت تب بازیگران (Actors tab performance) =====
// ── تست‌ها (v4.18.10 — سرعت تب بازیگران) ───────────────────────

function testActorsTabLibraryIndex() {
  const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  if (!/^function _buildLibraryMatchIndex\(\)/m.test(uiSrc)) throw new Error('ui.js: تابع _buildLibraryMatchIndex پیدا نشد (v4.18.10)');
  if (!/^function _findLibraryMatch\(film, index, normTitle\)/m.test(uiSrc)) throw new Error('ui.js: تابع _findLibraryMatch پیدا نشد (v4.18.10)');
  if (!/const libIndex = _buildLibraryMatchIndex\(\);/.test(uiSrc)) throw new Error('ui.js: renderActorsTab باید ایندکس کتابخانه را یک‌بار بسازد (v4.18.10)');
  if (!/renderActorCard\(actor, libIndex\)/.test(uiSrc)) throw new Error('ui.js: renderActorCard باید ایندکس را از renderActorsTab بگیرد (v4.18.10)');
  const cardStart = uiSrc.indexOf('function renderActorCard(');
  const cardEnd = cardStart === -1 ? -1 : uiSrc.indexOf('\n}\n', cardStart);
  if (cardStart === -1 || cardEnd === -1) throw new Error('ui.js: تابع renderActorCard پیدا نشد (v4.18.10)');
  const cardSrc = uiSrc.slice(cardStart, cardEnd);
  if (/mediaLibrary\.filter\(/.test(cardSrc)) throw new Error('ui.js: renderActorCard دیگر نباید برای هر کارت mediaLibrary.filter جدا بسازد (v4.18.10)');
  if (!/_findLibraryMatch\(film, matchIndex, normTitle\)/.test(cardSrc)) throw new Error('ui.js: renderActorCard باید از _findLibraryMatch استفاده کند (v4.18.10)');
  const tabStart = uiSrc.indexOf('function renderActorsTab(');
  const tabEnd = tabStart === -1 ? -1 : uiSrc.indexOf('\n}\n', tabStart);
  if (tabStart === -1 || tabEnd === -1) throw new Error('ui.js: تابع renderActorsTab پیدا نشد (v4.18.10)');
  const tabSrc = uiSrc.slice(tabStart, tabEnd);
  if (/const activeLibrary = mediaLibrary\.filter/.test(tabSrc)) throw new Error('ui.js: مرتب‌سازی محلی نباید activeLibrary جدا بسازد — باید از ایندکس مشترک استفاده کند (v4.18.10)');
}

function testActorsTabMatchIndexBehavior() {
  resetState();
  run(`mediaLibrary = [
    { id: 1, title: 'Film A', year: 2000, tmdbId: 111, imdbID: 'tt001', status: 'watched', isTrashed: false },
    { id: 2, title: 'Film B', year: 2001, imdbID: 'tt002', status: 'watchlist', isTrashed: false },
    { id: 3, title: 'Film C', year: 2002, imdbID: 'tt003', status: 'watched', isTrashed: true }
  ];`);
  run(extractUiFunction('_buildLibraryMatchIndex'));
  run(extractUiFunction('_findLibraryMatch'));
  run('globalThis.__idx = _buildLibraryMatchIndex();');
  const byTmdb = run(`(function(){ const f = _findLibraryMatch({ title: 'X', tmdbId: 111, year: 1999 }, __idx, normalizeString('X')); return f ? f.id : 0; })()`);
  if (byTmdb !== 1) throw new Error(`_findLibraryMatch: تطبیق با tmdbId باید آیتم ۱ را بدهد — الان ${byTmdb} (v4.18.10)`);
  const byImdb = run(`(function(){ const f = _findLibraryMatch({ title: 'Y', imdbId: 'tt002', year: 1990 }, __idx, normalizeString('Y')); return f ? f.id : 0; })()`);
  if (byImdb !== 2) throw new Error(`_findLibraryMatch: تطبیق با imdbId باید آیتم ۲ را بدهد — الان ${byImdb} (v4.18.10)`);
  const byTitle = run(`(function(){ const f = _findLibraryMatch({ title: 'film a', year: 2001 }, __idx, normalizeString('Film A')); return f ? f.id : 0; })()`);
  if (byTitle !== 1) throw new Error(`_findLibraryMatch: تطبیق با عنوان+سال (تلرانس ۱ سال) باید آیتم ۱ را بدهد — الان ${byTitle} (v4.18.10)`);
  const trashed = run(`(function(){ const f = _findLibraryMatch({ title: 'Film C', imdbId: 'tt003' }, __idx, normalizeString('Film C')); return f ? f.id : 0; })()`);
  if (trashed !== 0) throw new Error(`_findLibraryMatch: آیتم سطل آشغال نباید تطبیق شود — الان ${trashed} (v4.18.10)`);
  run('delete globalThis.__idx;');
}

function testActorsTabLazyCss() {
  const css = readFileSync(path.join(rootDir, 'style.css'), 'utf8');
  const cardRule = css.match(/\.actor-card\s*\{[^}]*\}/);
  if (!cardRule || !/content-visibility:\s*auto/.test(cardRule[0])) throw new Error('style.css: .actor-card باید content-visibility: auto داشته باشد (v4.18.10)');
  if (!/contain-intrinsic-size/.test(cardRule[0])) throw new Error('style.css: .actor-card باید contain-intrinsic-size داشته باشد (v4.18.10)');
  const filmRule = css.match(/\.actor-film-item\s*\{[^}]*\}/);
  if (!filmRule || !/content-visibility:\s*auto/.test(filmRule[0])) throw new Error('style.css: .actor-film-item باید content-visibility: auto داشته باشد (v4.18.10)');
  const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  const photoIdx = uiSrc.indexOf('class="actor-photo"');
  if (photoIdx === -1) throw new Error('ui.js: قالب عکس بازیگر (class="actor-photo") پیدا نشد (v4.18.10)');
  const photoSnippet = uiSrc.slice(photoIdx, photoIdx + 420);
  if (!/loading="lazy"/.test(photoSnippet)) throw new Error('ui.js: عکس پروفایل بازیگر باید loading="lazy" داشته باشد (v4.18.10)');
}

function testAddSubmitPaddingSpecificity() {
  const css = readFileSync(path.join(rootDir, 'style.css'), 'utf8');
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const rule = css.match(/\.ui-btn\.add-submit\s*\{[^}]*\}/);
  if (!rule || !/padding:\s*0 30px/.test(rule[0])) {
    throw new Error('style.css: قاعدهٔ .ui-btn.add-submit باید padding: 0 30px را واقعاً اعمال کند (v4.18.11)');
  }
  if (!html.includes('class="ui-btn ui-btn--primary add-submit"')) {
    throw new Error('index.html: دکمهٔ ثبت باید هم‌زمان .ui-btn و .add-submit داشته باشد (v4.18.11)');
  }
}

function testActorsDesignSystemAlignment() {
  const css = readFileSync(path.join(rootDir, 'style.css'), 'utf8');
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const uiSrc = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');

  if (!html.includes('class="ui-btn ui-btn--primary ui-btn--sm actor-add-btn"')) {
    throw new Error('index.html: دکمهٔ افزودن بازیگر باید از ui-btn ui-btn--primary ui-btn--sm استفاده کند (v4.18.11)');
  }
  if (!uiSrc.includes('class="ui-btn ui-btn--primary ui-btn--sm actor-confirm-btn"')) {
    throw new Error('ui.js: دکمهٔ تأیید بازیگر باید از ui-btn ui-btn--primary ui-btn--sm استفاده کند (v4.18.11)');
  }
  if (/\bbtn-submit\b/.test(html) || /\bbtn-submit\b/.test(uiSrc)) {
    throw new Error('index.html/ui.js: دیگر نباید کلاس btn-submit داشته باشد (v4.18.11)');
  }
  if (/\.btn-submit\b/.test(css) || /\.actor-add-btn\s*\{/.test(css) || /\.actor-confirm-btn\s*\{/.test(css) || /\.actors-empty(?:\s*\{|\.)/.test(css)) {
    throw new Error('style.css: قاعده‌های قدیمی .btn-submit/.actor-add-btn/.actor-confirm-btn/.actors-empty باید حذف شده باشند (v4.18.11)');
  }

  if (!/<div id="actorsEmptyState" class="es es--sm">/.test(html)) {
    throw new Error('index.html: حالت خالی بازیگران باید کامپوننت مشترک .es es--sm باشد (v4.18.11)');
  }
  for (const snippet of [
    '<span class="es-icon"><i class="fas fa-star"></i></span>',
    '<div class="es-title">هنوز بازیگری اضافه نکرده‌ای</div>',
    '<div class="es-hint">نام بازیگر مورد علاقه‌ات را در بالا جستجو کن.</div>'
  ]) {
    if (!html.includes(snippet)) throw new Error(`index.html: حالت خالی بازیگران ناقص است — «${snippet}» پیدا نشد (v4.18.11)`);
  }
  if (!uiSrc.includes("emptyState.style.display = 'flex';")) {
    throw new Error('ui.js: نمایش حالت خالی مشترک باید display:flex باشد (v4.18.11)');
  }

  const cardStart = uiSrc.indexOf('function renderActorCard(');
  const cardEnd = cardStart === -1 ? -1 : uiSrc.indexOf('\n}\n', cardStart);
  if (cardStart === -1 || cardEnd === -1) throw new Error('ui.js: renderActorCard پیدا نشد (v4.18.11)');
  const cardSrc = uiSrc.slice(cardStart, cardEnd);
  const styles = cardSrc.match(/style="[^"]*"/g) || [];
  const bad = styles.filter(s => !/^style="width:\$\{(?:watchedPct|watchlistPct)\}%"$/.test(s));
  if (bad.length) {
    throw new Error(`ui.js: inline-style غیرپویا در renderActorCard مانده — ${JSON.stringify(bad)} (v4.18.11)`);
  }
  for (const cls of ['actor-film-item--clickable', 'actor-film-type-icon--movie', 'actor-film-type-icon--series', 'actor-film-mask']) {
    if (!cardSrc.includes(cls)) throw new Error(`ui.js: renderActorCard باید از کلاس ${cls} استفاده کند (v4.18.11)`);
    if (!css.includes('.' + cls)) throw new Error(`style.css: قاعدهٔ .${cls} لازم است (v4.18.11)`);
  }
}

// ===== 22. تست‌های بروزرسانی پس‌زمینه (Background update tests) =====
// ── تست‌ها (Background update) ───────────────────────────────

async function testTmdbIdNotFoundUsesItemCooldown() {
  resetState();
  const oldLastUpdated = '2019-01-01T00:00:00.000Z';
  const item = {
    ...makeMedia(1),
    id: 40,
    imdbID: '',
    imdbLink: '',
    tmdbId: null,
    title: 'Missing TMDb Title',
    status: 'watchlist',
    lastUpdated: oldLastUpdated
  };
  run(`
    appSettings.autoUpdate = true;
    appSettings.dataSource = 'tmdb';
    appSettings.hybridMode = false;
    appSettings.tmdbApiKey = 'test-key';
    appSettings.updateLimit = 20;
    _bgUpdateRunning = false;
    mediaLibrary = [${JSON.stringify(item)}];
  `);
  fake.tables.media = [{ ...item }];
  storageMap.delete('dailyUpdateCount');
  storageMap.delete('lastUpdateDate');
  storageMap.delete('bgAbortNoticeDay');

  const originalSettings = run('JSON.stringify(appSettings)');
  const origFetch = sandbox.fetch;
  const origSetTimeout = sandbox.setTimeout;
  let fetchCalls = 0;
  sandbox.fetch = async () => {
    fetchCalls++;
    return { ok: true, json: async () => ({ results: [] }) };
  };
  sandbox.setTimeout = (fn) => { fn(); return 0; };

  try {
    await sandbox.runBackgroundUpdate();

    if (fetchCalls !== 1) throw new Error(`fallback search باید یک درخواست بفرستد — الان ${fetchCalls} (v4.18.11)`);
    const st = JSON.parse(run('JSON.stringify(mediaLibrary[0])'));
    if (st.lastUpdated !== oldLastUpdated) {
      throw new Error(`«شناسه پیدا نشد» نباید lastUpdated را عوض کند — ${st.lastUpdated} (v4.18.11)`);
    }
    if (!st.lastUpdateFailedAt || st.updateFailCount !== 1) {
      throw new Error(`«شناسه پیدا نشد» باید استراحت ۷ روزهٔ آیتمی را ثبت کند — failedAt=${st.lastUpdateFailedAt} count=${st.updateFailCount} (v4.18.11)`);
    }
    const dbItem = fake.tables.media.find(x => x.id === 40);
    if (!dbItem || dbItem.lastUpdated !== oldLastUpdated || !dbItem.lastUpdateFailedAt || dbItem.updateFailCount !== 1) {
      throw new Error(`DB باید همان lastUpdated و lastUpdateFailedAt را داشته باشد — ${JSON.stringify(dbItem)} (v4.18.11)`);
    }
    if (run('_isCoolingDown(mediaLibrary[0], "lastUpdateFailedAt")') !== true) {
      throw new Error('آیتمِ «شناسه پیدا نشد» باید در استراحت ۷ روزه باشد (v4.18.11)');
    }
    const logs = JSON.parse(run('JSON.stringify(updateLogsCache.slice(0, 1))'));
    if (!logs[0] || logs[0].status !== 'failed' || !String(logs[0].fieldsUpdated).includes('شناسه پیدا نشد')) {
      throw new Error(`گزارش بروزرسانی باید ردیف failed «شناسه پیدا نشد» داشته باشد — ${JSON.stringify(logs)} (v4.18.11)`);
    }
    if (storageMap.get('dailyUpdateCount') !== '1') {
      throw new Error(`سهمیهٔ همین تلاش باید مصرف بماند — dailyUpdateCount=${storageMap.get('dailyUpdateCount')} (v4.18.11)`);
    }
  } finally {
    sandbox.fetch = origFetch;
    sandbox.setTimeout = origSetTimeout;
    resetState();
    run(`appSettings = ${originalSettings};`);
    storageMap.delete('dailyUpdateCount');
    storageMap.delete('lastUpdateDate');
    storageMap.delete('bgAbortNoticeDay');
  }
}

function testPosterAppExePackaging() {
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  if (!/^def _resource_path\(filename\):/m.test(py)) {
    throw new Error('poster_app.py: هلپر _resource_path برای مسیر آیکن در حالت frozen لازم است (v4.19.3)');
  }
  if (!/getattr\(sys, "_MEIPASS"/.test(py)) {
    throw new Error('poster_app.py: _resource_path باید _MEIPASS را برای exe PyInstaller پشتیبانی کند (v4.19.3)');
  }
  if (!/def _set_window_icon\(self\):/.test(py) || !/self\.root\.iconphoto\(True, self\._window_icon\)/.test(py)) {
    throw new Error('poster_app.py: آیکن پنجره باید با iconphoto و نگه‌داشتن مرجع PhotoImage تنظیم شود (v4.19.3)');
  }
  const wf = readFileSync(path.join(rootDir, '.github', 'workflows', 'build-poster-exe.yml'), 'utf8');
  const workflowNeeds = [
    ['--icon build-icon/poster_app.ico', 'آیکن exe'],
    ['--version-file build-icon/version_info.txt', 'متادیتای نسخه'],
    ['--add-data "build-icon/poster_app.png;."', 'آیکن پنجره'],
    ['tools/prepare_exe.py', 'اسکریپت آماده‌سازی']
  ];
  for (const [needle, label] of workflowNeeds) {
    if (!wf.includes(needle)) throw new Error(`build-poster-exe.yml: ${label} («${needle}») لازم است (v4.19.3)`);
  }
  if (!/pip install requests==[^\s]+ Pillow==[^\s]+ tkinterdnd2==[^\s]+ pyinstaller==[^\s]+/.test(wf)) {
    throw new Error('build-poster-exe.yml: نسخهٔ کتابخانه‌ها باید ثابت (pinned) باشد (v4.19.3)');
  }
  const prep = readFileSync(path.join(rootDir, 'tools', 'prepare_exe.py'), 'utf8');
  for (const needle of ['.freemilk', 'poster_app.ico', 'poster_app.png', 'version_info.txt']) {
    if (!prep.includes(needle)) throw new Error(`tools/prepare_exe.py: «${needle}» لازم است (v4.19.3)`);
  }
}

function testCleanReleasePackageWiring() {
  const wf = readFileSync(path.join(rootDir, '.github', 'workflows', 'clean-release-package.yml'), 'utf8');
  for (const needle of [
    'release:',
    'types: [published]',
    'workflow_dispatch:',
    'permissions:',
    'contents: write',
    'tools/build_clean_package.py --output-dir dist',
    'actions/upload-artifact@v4',
    'gh release upload "$RELEASE_TAG" "$ZIP_PATH"'
  ]) {
    if (!wf.includes(needle)) throw new Error(`clean-release-package.yml: «${needle}» لازم است (v4.20.1)`);
  }
  if (!wf.includes('github.event.release.tag_name')) {
    throw new Error('clean-release-package.yml: باید نسخه/تگ انتشار را برای build و upload تشخیص دهد (v4.20.1)');
  }
  const script = readFileSync(path.join(rootDir, 'tools', 'build_clean_package.py'), 'utf8');
  for (const needle of ['index.html', 'core.js', 'ui.js', 'style.css', 'poster_app.py', 'EXCLUDED_DATA_DIRS', 'zipfile', 'WatchArchive-v']) {
    if (!script.includes(needle)) throw new Error(`tools/build_clean_package.py: «${needle}» لازم است (v4.20.1)`);
  }
  const testsWf = readFileSync(path.join(rootDir, '.github', 'workflows', 'tests.yml'), 'utf8');
  if (!testsWf.includes('python3 tests/test_clean_package.py') || !testsWf.includes('python3 -m py_compile tools/build_clean_package.py')) {
    throw new Error('tests.yml: تست‌های بستهٔ تمیز باید در CI اجرا شوند (v4.20.1)');
  }
  const pyTest = readFileSync(path.join(rootDir, 'tests', 'test_clean_package.py'), 'utf8');
  for (const forbidden of ['README.md', 'CHANGELOG.md', 'manifesto.md', 'regression-checklist.md', '.github/', 'tests/', 'tools/']) {
    if (!pyTest.includes(forbidden)) throw new Error(`test_clean_package.py: بررسی حذف «${forbidden}» از بستهٔ تمیز لازم است (v4.20.1)`);
  }
}

function testPosterAppFrozenOutputDir() {
  const py = readFileSync(path.join(rootDir, 'poster_app.py'), 'utf8');
  if (!/^def _app_base_dir\(\):/m.test(py)) {
    throw new Error('poster_app.py: هلپر _app_base_dir برای مسیر خروجی exe لازم است (v4.19.4)');
  }
  if (!/getattr\(sys, "frozen", False\)/.test(py) || !/os\.path\.dirname\(os\.path\.abspath\(sys\.executable\)\)/.test(py)) {
    throw new Error('poster_app.py: _app_base_dir باید در حالت frozen پوشهٔ sys.executable را برگرداند (v4.19.4)');
  }
  if (!/script_dir = _app_base_dir\(\)/.test(py)) {
    throw new Error('poster_app.py: download_process باید مسیر خروجی را از _app_base_dir بگیرد (v4.19.4)');
  }
  const procStart = py.indexOf('def download_process(');
  const procEnd = py.indexOf('\n    def ', procStart + 10);
  const procBody = py.slice(procStart, procEnd === -1 ? py.length : procEnd);
  if (/script_dir\s*=\s*os\.path\.dirname\(os\.path\.abspath\(__file__\)\)/.test(procBody)) {
    throw new Error('poster_app.py: download_process نباید پایهٔ مسیر را مستقیم از __file__ بگیرد (v4.19.4)');
  }
}

async function testSaveDataFailureKeepsRam() {
  resetState();
  const original = { ...makeMedia(1), id: 10, title: 'Original' };
  run(`mediaLibrary = [${JSON.stringify(original)}];`);
  fake.tables.media = [{ ...original }];

  fake.control.failMediaPut = true;
  const failed = await sandbox.saveData({ ...original, title: 'Changed' }, true, true);
  if (failed !== false) throw new Error('saveData باید در خطای DB مقدار false برگرداند');
  if (run('mediaLibrary[0].title') !== 'Original') throw new Error('خطای DB نباید شیء RAM را تغییر دهد');
  if (fake.tables.media[0].title !== 'Original') throw new Error('خطای DB نباید رکورد دیتابیس را تغییر دهد');

  fake.control.failMediaPut = false;
  const saved = await sandbox.saveData({ ...original, title: 'Changed' }, true, true);
  if (saved !== true) throw new Error('saveData باید در موفقیت مقدار true برگرداند');
  if (run('mediaLibrary[0].title') !== 'Changed') throw new Error('پس از موفقیت باید RAM به‌روز شود');
  if (fake.tables.media[0].title !== 'Changed') throw new Error('پس از موفقیت باید رکورد دیتابیس به‌روز شود');

  fake.control.failMediaAddAt = 1;
  fake.control.mediaAddCalls = 0;
  const addFailed = await sandbox.saveData({ ...makeMedia(9), title: 'New' }, false, true);
  if (addFailed !== false || run('mediaLibrary.length') !== 1) throw new Error('خطای افزودن نباید مورد تازه‌ای به RAM اضافه کند');
  fake.control.failMediaAddAt = Infinity;
  fake.control.mediaAddCalls = 0;
}

async function testBackgroundUpdatePersistenceStatus() {
  resetState();
  const oldLastUpdated = '2019-01-01T00:00:00.000Z';
  const item = {
    ...makeMedia(1),
    id: 41,
    imdbID: 'tt0000041',
    title: 'BG Item',
    status: 'watchlist',
    lastUpdated: oldLastUpdated,
    imdbRating: '5.0'
  };
  run(`
    appSettings.autoUpdate = true;
    appSettings.dataSource = 'omdb';
    appSettings.hybridMode = false;
    appSettings.apiKey = 'test-key';
    appSettings.updateLimit = 20;
    _bgUpdateRunning = false;
    mediaLibrary = [${JSON.stringify(item)}];
  `);
  fake.tables.media = [{ ...item }];
  storageMap.delete('dailyUpdateCount');
  storageMap.delete('lastUpdateDate');
  storageMap.delete('bgAbortNoticeDay');

  const origFetch = sandbox.fetch;
  const origSetTimeout = sandbox.setTimeout;
  sandbox.fetch = async () => ({
    ok: true,
    json: async () => ({ Response: 'True', imdbRating: '8.1', Runtime: '100', Country: 'USA', Poster: 'N/A', totalSeasons: 'N/A' })
  });
  sandbox.setTimeout = (fn) => { fn(); return 0; };

  try {
    fake.control.failMediaPut = true;
    const failed = await sandbox.runBackgroundUpdate();
    if (failed !== false) throw new Error(`runBackgroundUpdate باید در خطای DB مقدار false برگرداند — ${failed}`);
    if (run('mediaLibrary[0].imdbRating') !== '5.0') throw new Error('خطای DB در بروزرسانی پس‌زمینه نباید RAM را تغییر دهد');
    if (fake.tables.media[0].imdbRating !== '5.0') throw new Error('خطای DB در بروزرسانی پس‌زمینه نباید DB را تغییر دهد');

    fake.control.failMediaPut = false;
    storageMap.delete('dailyUpdateCount');
    storageMap.delete('lastUpdateDate');
    run(`_bgUpdateRunning = false; mediaLibrary = [${JSON.stringify(item)}];`);
    fake.tables.media = [{ ...item }];
    const saved = await sandbox.runBackgroundUpdate();
    if (saved !== true) throw new Error(`runBackgroundUpdate باید در موفقیت مقدار true برگرداند — ${saved}`);
    if (run('mediaLibrary[0].imdbRating') !== '8.1') throw new Error('بروزرسانی پس‌زمینهٔ موفق باید RAM را به‌روز کند');
    if (fake.tables.media[0].imdbRating !== '8.1') throw new Error('بروزرسانی پس‌زمینهٔ موفق باید DB را به‌روز کند');
  } finally {
    fake.control.failMediaPut = false;
    sandbox.fetch = origFetch;
    sandbox.setTimeout = origSetTimeout;
    resetState();
    storageMap.delete('dailyUpdateCount');
    storageMap.delete('lastUpdateDate');
    storageMap.delete('bgAbortNoticeDay');
    run('_bgUpdateRunning = false; appSettings.autoUpdate = false; appSettings.apiKey = "";');
  }
}

async function testImportChecksumAllCountsBeforeClear() {
  resetState();
  const originalMedia = { ...makeMedia(1), id: 1, title: 'Keep me' };
  const collection = { id: 1, name: 'Keep list', createdDate: new Date().toISOString() };
  const actor = makeActor(1, 101);
  run(`mediaLibrary = [${JSON.stringify(originalMedia)}]; collectionsLibrary = [${JSON.stringify(collection)}]; actorsLibrary = [${JSON.stringify(actor)}];`);
  fake.tables.media = [{ ...originalMedia }];
  fake.tables.collections = [{ ...collection }];
  fake.tables.actors = [{ ...actor }];

  const badCollections = {
    checksum: { mediaCount: 1, collectionsCount: 2, actorsCount: 1 },
    media: [makeMedia(2)], collections: [collection], actors: [actor]
  };
  const okCollections = await sandbox.executeImport(badCollections, true);
  if (okCollections !== false) throw new Error('checksum.collectionsCount نامطابق باید import را رد کند');
  if (fake.tables.media.length !== 1 || fake.tables.media[0].title !== 'Keep me') throw new Error('خطای checksum نباید media را clear کند');
  if (fake.tables.collections.length !== 1 || fake.tables.actors.length !== 1) throw new Error('خطای checksum نباید collections/actors را clear کند');
  if (run('mediaLibrary.length') !== 1 || run('collectionsLibrary.length') !== 1 || run('actorsLibrary.length') !== 1) throw new Error('خطای checksum نباید RAM را تغییر دهد');

  const badActors = {
    checksum: { mediaCount: 1, collectionsCount: 1, actorsCount: 2 },
    media: [makeMedia(2)], collections: [collection], actors: [actor]
  };
  const okActors = await sandbox.executeImport(badActors, true);
  if (okActors !== false) throw new Error('checksum.actorsCount نامطابق باید import را رد کند');
  if (fake.tables.media[0].title !== 'Keep me' || fake.tables.actors.length !== 1) throw new Error('خطای actorsCount نباید چیزی را clear کند');
}

async function testLegacyBackupNormalized() {
  resetState();
  const legacyMedia = {
    title: 'Legacy Show', type: 'series', status: 'watched', year: '2011–2019', runtime: '95',
    myRating: '8', imdbRating: '7.5', watchedTo: 2, isTrashed: true,
    deletedAt: '2020-01-01T00:00:00.000Z'
  };
  const legacyActor = { name: 'Legacy Actor', tmdbId: '42' };
  const ok = await sandbox.executeImport({ media: [legacyMedia], collections: [], actors: [legacyActor] }, true);
  if (ok !== true) throw new Error(`بک‌آپ قدیمی باید قابل ورود باشد — result=${ok}`);

  const saved = JSON.parse(run('JSON.stringify(mediaLibrary[0])'));
  if (!Array.isArray(saved.genres) || saved.genres.length !== 0) throw new Error('genres غایب باید [] شود');
  if (!Array.isArray(saved.collectionIds) || saved.collectionIds.length !== 0) throw new Error('collectionIds غایب باید [] شود');
  if (saved.year !== 2011 || saved.runtime !== 95 || saved.myRating !== 8 || saved.imdbRating !== 7.5) throw new Error(`نرمال‌سازی اعداد انجام نشد — ${JSON.stringify(saved)}`);
  if (saved.watchedTo !== '2') throw new Error('watchedTo عددی باید رشته شود');
  if (typeof saved.deletedAt !== 'number') throw new Error('deletedAt ISO باید timestamp عددی شود');
  const savedActor = JSON.parse(run('JSON.stringify(actorsLibrary[0])'));
  if (!Array.isArray(savedActor.filmography) || savedActor.filmography.length !== 0) throw new Error('filmography غایب باید [] شود');
  if (savedActor.tmdbId !== 42 || savedActor.gender !== 'unknown') throw new Error('بازیگر قدیمی باید نرمال شود');

  resetState();
  const badFilmography = await sandbox.executeImport({
    media: [], collections: [], actors: [{ name: 'Bad Actor', tmdbId: 77, filmography: 'not-an-array' }]
  }, true);
  if (badFilmography !== false) throw new Error('filmography غیرآرایه باید رد شود');
}

async function testImportLenientRepairsAndReporting() {
  resetState();
  const badMedia = {
    title: '', type: 'tv', status: 'dropped',
    year: 'N/A', runtime: 'N/A', apiTotalSeasons: 'unknown', totalEpisodes: 'N/A',
    isTrashed: 'true', isNewSeasonQueue: 'false', reWatch: 'TRUE', ignoreUpdates: 'false',
    dateAdded: 'not-a-date', lastUpdated: 'also-bad', deletedAt: 'bad-deleted',
    genres: ['Drama', { bad: true }], collectionIds: 'not-array'
  };
  const cleanMedia = {
    title: 'Clean Movie', type: 'movie', status: 'watchlist', year: 2020, runtime: 120,
    apiTotalSeasons: 0, totalEpisodes: 0, myRating: 7, imdbRating: 8, genres: ['Action'],
    collectionIds: [], isTrashed: false, isNewSeasonQueue: false, reWatch: false, ignoreUpdates: false,
    notes: '', director: '', actors: '', country: 'USA', imdbID: 'tt1', imdbLink: '', posterUrl: '',
    watchedTo: null, dateAdded: '2026-01-01T00:00:00.000Z', lastUpdated: '2026-01-01T00:00:00.000Z',
    updateFailCount: 0
  };
  const badActor = {
    name: 'Bad Actor', tmdbId: 'N/A',
    filmography: [{
      title: '', originalTitle: 'Orig', mediaType: 'series',
      tmdbId: 'N/A', year: 'N/A', character: 'X',
      voteAverage: 'not-numeric', voteCount: 'N/A'
    }]
  };
  const data = { media: [badMedia, cleanMedia], collections: [], actors: [badActor] };
  const prepared = JSON.parse(run(`JSON.stringify(_prepareImportPayload(${JSON.stringify(data)}))`));
  if (prepared.correctedCount !== 2) throw new Error(`تعداد رکوردهای اصلاح‌شده باید ۲ باشد — ${prepared.correctedCount}`);

  const m = prepared.media[0];
  if (m.title !== '«بدون عنوان»') throw new Error(`عنوان خالی باید «بدون عنوان» شود — ${m.title}`);
  if (m.type !== 'series') throw new Error(`type=tv باید series شود — ${m.type}`);
  if (m.status !== 'watchlist') throw new Error(`وضعیت ناشناخته باید watchlist شود — ${m.status}`);
  if (m.year !== 0 || m.runtime !== 0 || m.apiTotalSeasons !== 0 || m.totalEpisodes !== 0) {
    throw new Error(`اعداد نامعتبر/N/A باید ۰ شوند — ${JSON.stringify(m)}`);
  }
  if (m.isTrashed !== true || m.isNewSeasonQueue !== false || m.reWatch !== true || m.ignoreUpdates !== false) {
    throw new Error(`بولی‌های متنی باید تبدیل شوند — ${JSON.stringify(m)}`);
  }
  for (const field of ['dateAdded', 'lastUpdated', 'deletedAt']) {
    if (field in m) throw new Error(`تاریخ نامعتبر «${field}» باید حذف شود`);
  }
  if (JSON.stringify(m.genres) !== '["Drama"]') throw new Error(`ژانرهای نامعتبر باید حذف شوند — ${JSON.stringify(m.genres)}`);
  if (JSON.stringify(m.collectionIds) !== '[]') throw new Error('collectionIds غیرآرایه باید [] شود');
  if (prepared.media[1].year !== 2020 || prepared.media[1].title !== 'Clean Movie') {
    throw new Error('رکورد سالم نباید دست‌کاری شود');
  }

  const a = prepared.actors[0];
  if (a.tmdbId !== 0) throw new Error(`tmdbId نامعتبر باید ۰ شود — ${a.tmdbId}`);
  const f = a.filmography[0];
  if (f.title !== '«بدون عنوان»') throw new Error(`عنوان خالی فیلموگرافی باید «بدون عنوان» شود — ${f.title}`);
  if (f.mediaType !== 'tv') throw new Error(`mediaType=series در فیلموگرافی باید tv شود — ${f.mediaType}`);
  if (f.tmdbId !== 0 || f.year !== 0 || f.voteAverage !== 0 || f.voteCount !== 0) {
    throw new Error(`فیلدهای عددی نامعتبر فیلموگرافی باید ۰ شوند — ${JSON.stringify(f)}`);
  }

  for (const invalid of [
    { media: [null], collections: [], actors: [] },
    { media: 'nope', collections: [], actors: [] },
    { media: [], collections: 'nope', actors: [] },
    { media: [], collections: [], actors: {} },
    { media: [], collections: [], actors: [{ name: 'A', tmdbId: 1, filmography: [null] }] }
  ]) {
    const ok = await sandbox.executeImport(invalid, true);
    if (ok !== false) throw new Error(`ساختار خراب باید رد شود — ${JSON.stringify(invalid)}`);
  }

  resetState();
  run('globalThis.__origShowToast = showToast; globalThis.__testToasts = []; showToast = (msg) => globalThis.__testToasts.push(String(msg));');
  try {
    const ok = await sandbox.executeImport(data, true);
    if (ok !== true) throw new Error(`ایمپورت بک‌آپ قابل‌ترمیم باید موفق شود — result=${ok}`);
    const toasts = JSON.parse(run('JSON.stringify(globalThis.__testToasts)'));
    const countText = String(run('fmtNum(2)'));
    if (!toasts.some(t => t.includes('اصلاح') && t.includes(countText))) {
      throw new Error(`تعداد رکوردهای اصلاح‌شده باید به کاربر گزارش شود — ${JSON.stringify(toasts)}`);
    }
  } finally {
    run('showToast = globalThis.__origShowToast; delete globalThis.__origShowToast; delete globalThis.__testToasts;');
  }
}

async function testImportRoundTripStorableData() {
  resetState();
  const exported = {
    appVersion: '4.19.5-dev.4', version: 4, date: '2026-01-06T00:00:00.000Z',
    checksum: { mediaCount: 3, collectionsCount: 1, actorsCount: 1 },
    media: [
      {
        id: 11, title: 'Form Movie', year: '2021', type: 'movie', status: 'watched',
        imdbID: null, imdbLink: '', genres: ['Drama'], myRating: 8, imdbRating: '7.5',
        posterUrl: null, director: null, actors: null, notes: '', runtime: 105,
        country: 'N/A', collectionIds: [1], dateAdded: '2026-01-02T03:04:05.000Z',
        lastUpdated: '2026-01-02T03:04:05.000Z', apiTotalSeasons: 0, totalEpisodes: 0,
        watchedTo: null, reWatch: false, isTrashed: false, isNewSeasonQueue: false,
        ignoreUpdates: false, customField: { keep: 'yes' }
      },
      {
        id: 12, title: 'Trashed Show', year: 2019, type: 'series', status: 'watchlist',
        imdbID: 'tt0000012', imdbLink: 'https://www.imdb.com/title/tt0000012/', genres: ['Sci-Fi'],
        myRating: null, imdbRating: null, posterUrl: 'data/posters/tt0000012.jpg', director: '',
        actors: '', notes: 'note', runtime: 0, country: 'USA', collectionIds: [],
        dateAdded: '2026-01-01T00:00:00.000Z', lastUpdated: '2026-01-01T00:00:00.000Z',
        apiTotalSeasons: 2, totalEpisodes: 16, watchedTo: '2', reWatch: true,
        isTrashed: true, deletedAt: 1767225600000, lastUpdateFailedAt: '2026-01-03T00:00:00.000Z',
        updateFailCount: 2, isNewSeasonQueue: false, ignoreUpdates: true
      },
      { id: 13, title: 'Minimal', year: 0, type: 'movie', status: 'watchlist' }
    ],
    collections: [{ id: 1, name: 'Favorites', createdDate: '2026-01-01T00:00:00.000Z' }],
    actors: [{
      id: 21, tmdbId: 500, name: 'Actor One', photoUrl: 'data/actor-posters/profiles/500.jpg',
      gender: 'male', biography: 'bio', birthday: '1970-01-01', placeOfBirth: 'City', imdbId: 'nm1',
      filmography: [
        { tmdbId: 900, mediaType: 'movie', title: 'Film A', originalTitle: 'Film A', year: 2001,
          character: 'Lead', voteAverage: 7.2, voteCount: 100, posterPath: '', imdbId: null },
        { tmdbId: 901, mediaType: 'tv', title: '', originalTitle: '', year: null,
          character: 'Guest', voteAverage: 0, voteCount: 0, posterPath: '', imdbId: null }
      ],
      addedDate: '2026-01-01T00:00:00.000Z', lastRefreshed: '2026-01-01T00:00:00.000Z',
      refreshFailCount: 1, lastRefreshFailedAt: '2026-01-05T00:00:00.000Z'
    }],
    watchQueue: [11, 12]
  };

  const first = JSON.parse(run(`JSON.stringify(_prepareImportPayload(${JSON.stringify(exported)}))`));
  const second = JSON.parse(run(`JSON.stringify(_prepareImportPayload(${JSON.stringify(first)}))`));
  if (second.correctedCount !== 0) throw new Error(`نرمال‌سازی دوم باید بدون اصلاح باشد — ${second.correctedCount}`);
  for (const key of ['media', 'collections', 'actors', 'watchQueue']) {
    if (JSON.stringify(first[key]) !== JSON.stringify(second[key])) {
      throw new Error(`خروجی نرمال‌سازی برای «${key}» باید idempotent باشد`);
    }
  }

  resetState();
  const ok = await sandbox.executeImport(second, true);
  if (ok !== true) throw new Error(`ایمپورت بک‌آپ نرمال‌شده باید موفق شود — result=${ok}`);
  const dbExport = {
    checksum: {
      mediaCount: fake.tables.media.length,
      collectionsCount: fake.tables.collections.length,
      actorsCount: fake.tables.actors.length
    },
    media: JSON.parse(JSON.stringify(fake.tables.media)),
    collections: JSON.parse(JSON.stringify(fake.tables.collections)),
    actors: JSON.parse(JSON.stringify(fake.tables.actors)),
    watchQueue: []
  };
  resetState();
  const ok2 = await sandbox.executeImport(dbExport, true);
  if (ok2 !== true) throw new Error(`خروجی DB ذخیره‌شده باید دوباره قابل‌ایمپورت باشد — result=${ok2}`);
  if (fake.tables.media.length !== 3 || fake.tables.collections.length !== 1 || fake.tables.actors.length !== 1) {
    throw new Error(`ایمپورت رفت‌وبرگشت باید همهٔ رکوردها را برگرداند — media=${fake.tables.media.length} collections=${fake.tables.collections.length} actors=${fake.tables.actors.length}`);
  }
}

async function testCollectionDeleteTransactionalAndRamSafe() {
  resetState();
  const collection = { id: 5, name: 'My List', createdDate: new Date().toISOString() };
  const item = { ...makeMedia(1), id: 11, collectionIds: [5, 6] };
  run(`collectionsLibrary = [${JSON.stringify(collection)}]; mediaLibrary = [${JSON.stringify(item)}];`);
  fake.tables.collections = [{ ...collection }];
  fake.tables.media = [{ ...item }];

  fake.control.failMediaBulkPut = true;
  const failed = await sandbox.deleteCollectionWithMediaRefs(5, 'delete failed');
  if (failed.ok !== false) throw new Error('خطای bulkPut باید حذف کالکشن را ناموفق برگرداند');
  if (fake.tables.collections.length !== 1 || run('collectionsLibrary.length') !== 1) throw new Error('خطای تراکنش نباید کالکشن را حذف کند');
  if (JSON.stringify(fake.tables.media[0].collectionIds) !== '[5,6]') throw new Error('خطای تراکنش نباید media را تغییر دهد');
  if (JSON.stringify(JSON.parse(run('JSON.stringify(mediaLibrary[0])')).collectionIds) !== '[5,6]') throw new Error('خطای تراکنش نباید RAM را تغییر دهد');

  fake.control.failMediaBulkPut = false;
  const ok = await sandbox.deleteCollectionWithMediaRefs(5, 'delete failed');
  if (ok.ok !== true) throw new Error('حذف کالکشن در حالت موفق باید ok باشد');
  if (fake.tables.collections.length !== 0 || run('collectionsLibrary.length') !== 0) throw new Error('کالکشن باید از DB و RAM حذف شود');
  if (JSON.stringify(fake.tables.media[0].collectionIds) !== '[6]' || JSON.stringify(JSON.parse(run('JSON.stringify(mediaLibrary[0])')).collectionIds) !== '[6]') throw new Error('ارجاع کالکشن باید در DB و RAM حذف شود');
  if (JSON.stringify(ok.updatedMedia[0].collectionIds) !== '[6]') throw new Error('خروجی helper باید رکوردهای به‌روز را برگرداند');
}

async function testSanitizeUrlProtocolsAndLocalPaths() {
  resetState();
  const out = JSON.parse(run(`JSON.stringify({
    https: sanitizeUrl('https://example.com/poster.jpg?a=1'),
    http: sanitizeUrl('http://example.com/p.jpg'),
    file: sanitizeUrl('file:///C:/WatchArchive/data/posters/tt1.jpg'),
    local: sanitizeUrl('data/posters/tt1.jpg'),
    localDot: sanitizeUrl('./data/actor-posters/profiles/1.jpg'),
    javascript: sanitizeUrl('javascript:alert(1)'),
    dataUri: sanitizeUrl('data:text/html,<script>alert(1)</script>'),
    vb: sanitizeUrl('vbscript:msgbox(1)'),
    spacedJs: sanitizeUrl('  javascript:alert(1)'),
    javaTab: sanitizeUrl('java\\tscript:alert(1)'),
    javaNewline: sanitizeUrl('java\\nscript:alert(1)'),
    javaDel: sanitizeUrl('java\\u007fscript:alert(1)'),
    na: sanitizeUrl('N/A')
  })`));
  if (out.https !== 'https://example.com/poster.jpg?a=1') throw new Error(`https باید مجاز باشد — ${out.https}`);
  if (out.http !== 'http://example.com/p.jpg') throw new Error(`http باید مجاز باشد — ${out.http}`);
  if (out.file !== 'file:///C:/WatchArchive/data/posters/tt1.jpg') throw new Error(`file باید برای مسیر محلی مجاز باشد — ${out.file}`);
  if (out.local !== 'data/posters/tt1.jpg') throw new Error(`مسیر نسبی پوستر باید بماند — ${out.local}`);
  if (out.localDot !== './data/actor-posters/profiles/1.jpg') throw new Error(`مسیر ./ پوستر باید بماند — ${out.localDot}`);
  for (const key of ['javascript', 'dataUri', 'vb', 'spacedJs', 'javaTab', 'javaNewline', 'javaDel', 'na']) {
    if (out[key] !== '') throw new Error(`sanitizeUrl باید ${key} را رد کند — ${out[key]}`);
  }
  const core = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  if (!/new URL\(cleanUrl\)/.test(core)) throw new Error('sanitizeUrl باید از new URL استفاده کند');
}

function testTmdbHttpErrorClassification() {
  const out = JSON.parse(run(`JSON.stringify({
    auth401: _tmdbHttpErrorMessage({ ok: false, status: 401 }),
    auth403: _tmdbHttpErrorMessage({ ok: false, status: 403 }),
    quota: _tmdbHttpErrorMessage({ ok: false, status: 429 }),
    server: _tmdbHttpErrorMessage({ ok: false, status: 503 }),
    generic: _tmdbHttpErrorMessage({ ok: false, status: 400 }, 'جستجوی عنوان در TMDB')
  })`));
  if (!out.auth401.includes('کلید') || !out.auth401.includes('401')) throw new Error(`خطای کلید TMDB باید جدا باشد — ${out.auth401}`);
  if (!out.auth403.includes('کلید')) throw new Error(`HTTP 403 باید خطای دسترسی/کلید باشد — ${out.auth403}`);
  if (!out.quota.includes('سهمیه') || !out.quota.includes('429')) throw new Error(`خطای سهمیه TMDB باید جدا باشد — ${out.quota}`);
  if (!out.server.includes('سرور') || !out.server.includes('503')) throw new Error(`خطای سرور TMDB باید جدا باشد — ${out.server}`);
  if (!out.generic.includes('جستجوی عنوان در TMDB') || !out.generic.includes('400')) throw new Error(`خطای عمومی TMDB نامعتبر است — ${out.generic}`);
  const thrown = JSON.parse(run(`(() => { try { _assertTmdbResponseOk({ ok: false, status: 429 }, 'x'); return JSON.stringify({ threw: false }); } catch (e) { return JSON.stringify({ threw: true, status: e.tmdbStatus, msg: e.message }); } })()`));
  if (!thrown.threw || thrown.status !== 429 || !String(thrown.msg).includes('سهمیه')) throw new Error(`_assertTmdbResponseOk باید خطای 429 را پرتاب کند — ${JSON.stringify(thrown)}`);
  const passed = JSON.parse(run(`(() => { const r = _assertTmdbResponseOk({ ok: true, status: 200 }, 'x'); return JSON.stringify({ ok: r.ok }); })()`));
  if (!passed.ok) throw new Error('_assertTmdbResponseOk نباید پاسخ سالم را رد کند');
  const core = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  const ui = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  if ((core.match(/_assertTmdbResponseOk\(/g) || []).length < 4) throw new Error('fetchTmdbData باید res.ok را در مراحل find/search/detail بررسی کند');
  if (!ui.includes("_assertTmdbResponseOk(res, 'جستجوی IMDb بازیگر در TMDB')") || !ui.includes("_assertTmdbResponseOk(res, 'جستجوی بازیگر در TMDB')")) {
    throw new Error('جستجوی دستی بازیگر در TMDB باید res.ok را بررسی کند');
  }
}

function testUiEscapingAndLogPrivacy() {
  const ui = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  const core = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  if (!ui.includes('function _localPosterPath(item)')) throw new Error('هلپر مسیر لوکال پوستر در ui.js پیدا نشد');
  if ((ui.match(/escapeHtml\(_localPosterPath\(/g) || []).length < 6) throw new Error('همهٔ مسیرهای لوکال پوستر باید escape شوند');
  for (const needle of [
    'escapeHtml(String(item.runtime))',
    'escapeHtml(String(film.year || 0))',
    "escapeHtml(String(film.year || '---'))",
    'escapeHtml(`https://www.imdb.com/title/${film.imdbId}/`)',
    'escapeHtml(`https://www.imdb.com/name/${actor.imdbId}/`)',
    'escapeHtml(String(person.id))',
    'const safePhotoUrl = escapeHtml(sanitizeUrl(photoUrl));'
  ]) {
    if (!ui.includes(needle)) throw new Error(`ui.js: escape شدن مقدار پویا گم شده — ${needle}`);
  }
  if (!core.includes('escapeHtml(String(m.id))')) throw new Error('core.js: id پیشنهاد عنوان باید escape شود');
  if (!core.includes('const safeGenre = escapeHtml(genre);')) throw new Error('core.js: genre checkbox باید escape شود');
  if (/refreshItemData:\$\{item\?\.title/.test(ui) || /refreshActorData:\$\{actor\?\.name/.test(ui) ||
      /runBackgroundUpdate:\$\{candidate\.title/.test(core) || /runActorBackgroundUpdate:\$\{target\.name/.test(core)) {
    throw new Error('S-03: نام آثار/بازیگران نباید در context لاگ خطا باشد');
  }
  if (!ui.includes('refreshItemData:${item?.id ?? id}') || !ui.includes('refreshActorData:${actorId}') ||
      !core.includes('runBackgroundUpdate:${candidate.id}') || !core.includes('runActorBackgroundUpdate:${target.id}')) {
    throw new Error('S-03: context لاگ خطا باید فقط شناسهٔ غیرشفاف داشته باشد');
  }
  if (core.includes('Update failed for "${candidate.title}"')) throw new Error('S-03: پیام console.error بروزرسانی نباید عنوان اثر را داشته باشد');
}

async function testOfflineRuntimeErrorNotNetwork() {
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  const start = html.indexOf('function _isNetworkError(');
  if (start === -1) throw new Error('index.html: _isNetworkError پیدا نشد');
  const end = html.indexOf('\n        }', start);
  const body = html.slice(start, end === -1 ? start + 1200 : end);
  if (/navigator\.onLine/.test(body)) throw new Error('D-06: آفلاین بودن به‌تنهایی نباید خطای runtime را شبکه‌ای کند');
  if (!body.includes('failed to fetch') || !body.includes('networkerror')) throw new Error('D-06: تشخیص شبکه باید بر اساس متن خطا باشد');
}

function testNormalizeStringPersianArabicAndScripts() {
  const out = JSON.parse(run(`JSON.stringify({
    arabicYeh: normalizeString('علي'),
    persianYeh: normalizeString('علی'),
    arabicKaf: normalizeString('كتاب'),
    persianKaf: normalizeString('کتاب'),
    tehMarbuta: normalizeString('مدرسة'),
    diacritics: normalizeString('كَتَبَ'),
    latin1: normalizeString('Amélie'),
    latin2: normalizeString('naïve'),
    latin3: normalizeString('José'),
    cyrillic: normalizeString('Привет'),
    greek: normalizeString('Ελλάδα'),
    cjk: normalizeString('电影 東京'),
    hebrew: normalizeString('שלום'),
    mixed: normalizeString('Spider-Man: No Way Home!')
  })`));
  if (out.arabicYeh !== out.persianYeh || out.persianYeh !== 'علی') throw new Error(`نرمال‌سازی ي/ی ناموفق است — ${out.arabicYeh} / ${out.persianYeh}`);
  if (out.arabicKaf !== out.persianKaf || out.persianKaf !== 'کتاب') throw new Error(`نرمال‌سازی ك/ک ناموفق است — ${out.arabicKaf} / ${out.persianKaf}`);
  if (out.tehMarbuta !== 'مدرسه') throw new Error(`نرمال‌سازی ة/ه ناموفق است — ${out.tehMarbuta}`);
  if (out.diacritics !== 'کتب') throw new Error(`حذف اعراب ناموفق است — ${out.diacritics}`);
  if (out.latin1 !== 'amelie' || out.latin2 !== 'naive' || out.latin3 !== 'jose') {
    throw new Error(`حذف لهجهٔ لاتین ناموفق است — ${out.latin1}/${out.latin2}/${out.latin3}`);
  }
  if (out.cyrillic !== 'привет' || out.greek !== 'ελλαδα' || out.cjk !== '电影東京' || out.hebrew !== 'שלום') {
    throw new Error(`حفظ حروف سایر زبان‌ها ناموفق است — ${JSON.stringify(out)}`);
  }
  if (out.mixed !== 'spidermannowayhome') throw new Error(`حذف فاصله/علامت جستجو ناموفق است — ${out.mixed}`);
  const ui = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  if (!ui.includes('normalizeString(term.slice(4))') || !ui.includes('normalizeString(i.director).includes(d)')) {
    throw new Error('D-04: dir: باید از همان normalizeString استفاده کند');
  }
}

function testImdbBareCodeFields() {
  const out = JSON.parse(run(`JSON.stringify({
    bare: _parseImdbLinkInput('tt1234567'),
    upper: _parseImdbLinkInput(' TT7654321 '),
    full: _parseImdbLinkInput('https://www.imdb.com/title/tt1111111/'),
    empty: _parseImdbLinkInput(''),
    other: _parseImdbLinkInput('https://example.com/x')
  })`));
  if (out.bare.imdbID !== 'tt1234567' || out.bare.link !== 'https://www.imdb.com/title/tt1234567/') {
    throw new Error(`D-11: کد خالی tt باید پذیرفته و به لینک کامل تبدیل شود — ${JSON.stringify(out.bare)}`);
  }
  if (out.upper.imdbID !== 'tt7654321' || out.upper.link !== 'https://www.imdb.com/title/tt7654321/') {
    throw new Error(`D-11: کد tt با حروف بزرگ/فاصله باید نرمال شود — ${JSON.stringify(out.upper)}`);
  }
  if (out.full.imdbID !== 'tt1111111' || out.full.link !== 'https://www.imdb.com/title/tt1111111/') {
    throw new Error(`D-11: لینک کامل IMDb باید حفظ شود — ${JSON.stringify(out.full)}`);
  }
  if (out.empty.link !== '' || out.empty.imdbID !== '' || out.other.imdbID !== '') throw new Error('D-11: ورودی خالی/غیر IMDb نباید کد جعلی بسازد');
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  if (!html.includes('<input type="text" inputmode="url" id="imdbLink"')) throw new Error('D-11: فیلد imdbLink باید type=text با inputmode=url باشد');
  if (!html.includes('<input type="text" inputmode="url" id="editImdbLink"')) throw new Error('D-11: فیلد editImdbLink باید type=text با inputmode=url باشد');
  const core = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  const ui = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  if (!core.includes('_parseImdbLinkInput(imdbLinkRaw)')) throw new Error('D-11: فرم ثبت باید کد tt خالی را پردازش کند');
  if (!ui.includes("_parseImdbLinkInput(document.getElementById('editImdbLink').value)")) throw new Error('D-11: فرم ویرایش باید کد tt خالی را پردازش کند');
}

async function testTrashRetentionAndHealthLabels() {
  resetState();
  run('appSettings.trashAutoPurgeDays = 7;');
  if (run('_trashRetentionDays()') !== 7) throw new Error('D-12: مهلت سطل آشغال باید از تنظیمات خوانده شود');
  run('appSettings.trashAutoPurgeDays = 0;');
  if (run('_trashRetentionDays()') !== 0) throw new Error('D-12: مقدار «هرگز» باید ۰ برگرداند');
  const core = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  if (core.includes('تا ۳۰ روز قابل بازگردانی')) throw new Error('D-12: متن حذف نباید ۳۰ روز ثابت داشته باشد');
  if (!core.includes('_trashRetentionDays()')) throw new Error('D-12: متن حذف باید از _trashRetentionDays استفاده کند');
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  if (!html.includes('حجم JSON آثار فعال')) throw new Error('D-13: برچسب حجم باید دقیقاً بگوید JSON آثار فعال است');
  if (!html.includes('شامل سطل آشغال، لیست‌ها، بازیگران، گزارش‌ها و تنظیمات نیست')) throw new Error('D-13: توضیح حجم باید محدودهٔ محاسبه را روشن کند');
  if (html.includes('<span>حجم دیتابیس</span>')) throw new Error('D-13: برچسب قدیمی «حجم دیتابیس» نباید بماند');
}

async function testLogRetentionKeepAllMatchesLabel() {
  resetState();
  run('appSettings.logRetentionDays = 0;');
  for (let i = 0; i < 505; i++) {
    const ok = await sandbox.logUpdate(null, `Event ${i}`, 'system', 'auto', 'success', []);
    if (!ok) throw new Error(`D-14: logUpdate شمارهٔ ${i} ناموفق بود`);
  }
  if (run('updateLogsCache.length') !== 505) throw new Error(`D-14: «همیشه نگه‌دار» باید بیش از ۵۰۰ گزارش را در RAM نگه دارد — الان ${run('updateLogsCache.length')}`);
  if (fake.tables.updateLogs.length !== 505) throw new Error(`D-14: «همیشه نگه‌دار» نباید گزارش قدیمی را از DB حذف کند — الان ${fake.tables.updateLogs.length}`);
  run('updateLogsCache = [];');
  await sandbox.loadUpdateLogs();
  if (run('updateLogsCache.length') !== 505) throw new Error(`D-14: loadUpdateLogs نباید به ۵۰۰ گزارش محدود شود — الان ${run('updateLogsCache.length')}`);
  const pruned = await sandbox.pruneUpdateLogs();
  if (pruned !== 0 || run('updateLogsCache.length') !== 505 || fake.tables.updateLogs.length !== 505) {
    throw new Error('D-14: pruneUpdateLogs با مقدار ۰ نباید چیزی حذف کند');
  }
  const core = readFileSync(path.join(rootDir, 'core.js'), 'utf8');
  if (/updateLogsCache\.length > 500/.test(core) || /limit\(500\)/.test(core)) {
    throw new Error('D-14: سقف ثابت ۵۰۰ باید از logUpdate/loadUpdateLogs حذف شده باشد');
  }
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  if (!html.includes('گزارش‌ها بدون محدودیت تعداد می‌مانند')) throw new Error('D-14: توضیح تنظیم باید با «همیشه نگه‌دار» یکی باشد');
}

async function testClearAllDataTwoModesAndRollback() {
  const seed = () => {
    resetState();
    const media = { ...makeMedia(1), id: 1, title: 'Keep', collectionIds: [2] };
    const collection = { id: 2, name: 'My List', createdDate: '2026-01-01T00:00:00.000Z' };
    const actor = makeActor(1, 77);
    run(`
      mediaLibrary = [${JSON.stringify(media)}];
      collectionsLibrary = [${JSON.stringify(collection)}];
      actorsLibrary = [${JSON.stringify(actor)}];
      updateLogsCache = [{ id: 1, message: 'log' }];
      appSettings = Object.assign({}, DEFAULT_SETTINGS, {
        apiKey: 'omdb-key', tmdbApiKey: 'tmdb-key', theme: 'ocean',
        watchQueue: [1], defaultTab: 'stats'
      });
      currentCollectionId = 2;
      hasUnsavedChanges = true;
    `);
    fake.tables.media = [{ ...media }];
    fake.tables.collections = [{ ...collection }];
    fake.tables.actors = [{ ...actor }];
    fake.tables.updateLogs = [{ id: 1, message: 'log' }];
    fake.tables.settings = [{ key: 'appSettings', value: { theme: 'ocean', watchQueue: [1] }, savedAt: '2026-01-01T00:00:00.000Z' }];
    storageMap.set('mediaArchiveSettings', JSON.stringify({ apiKey: 'omdb-key', tmdbApiKey: 'tmdb-key', theme: 'ocean', watchQueue: [1], defaultTab: 'stats' }));
    storageMap.set('lastBackupDate', '2026-01-02T00:00:00.000Z');
    storageMap.set('lastUpdateDate', '1/1/2026');
    storageMap.set('dailyUpdateCount', '5');
    storageMap.set('lastActorUpdateDate', '1/1/2026');
    storageMap.set('bgAbortNoticeDay', '1/1/2026');
    storageMap.set('archiveErrorBoundaryLogs', '[{"message":"old"}]');
  };

  // خطای DB: نه جدول‌ها و نه RAM و نه localStorage نباید تغییر کنند
  seed();
  fake.control.failMediaClear = true;
  const failed = await sandbox._clearAllDataCore('archive');
  if (failed !== false) throw new Error('D-10: خطای DB باید false برگرداند');
  if (fake.tables.media.length !== 1 || fake.tables.collections.length !== 1 || fake.tables.actors.length !== 1 || fake.tables.updateLogs.length !== 1 || fake.tables.settings.length !== 1) {
    throw new Error('D-10: خطای تراکنش نباید جدول‌ها را تغییر دهد');
  }
  if (run('mediaLibrary.length') !== 1 || run('collectionsLibrary.length') !== 1 || run('actorsLibrary.length') !== 1 || run('updateLogsCache.length') !== 1) {
    throw new Error('D-10: خطای DB نباید RAM را پاک کند');
  }
  if (run('appSettings.apiKey') !== 'omdb-key' || run('appSettings.watchQueue[0]') !== 1 || run('currentCollectionId') !== 2) {
    throw new Error('D-10: خطای DB نباید تنظیمات/RAM را تغییر دهد');
  }
  if (JSON.parse(storageMap.get('mediaArchiveSettings')).watchQueue[0] !== 1) throw new Error('D-10: خطای DB نباید localStorage را تغییر دهد');
  fake.control.failMediaClear = false;

  // گزینهٔ ۱: فقط داده‌های آرشیو
  const archiveOk = await sandbox._clearAllDataCore('archive');
  if (archiveOk !== true) throw new Error('D-10: پاک کردن آرشیو باید موفق شود');
  if (fake.tables.media.length || fake.tables.collections.length || fake.tables.actors.length || fake.tables.updateLogs.length) {
    throw new Error('D-10: داده‌های آرشیو باید از DB پاک شوند');
  }
  if (run('mediaLibrary.length') || run('collectionsLibrary.length') || run('actorsLibrary.length') || run('updateLogsCache.length')) {
    throw new Error('D-10: داده‌های آرشیو باید از RAM پاک شوند');
  }
  if (run('appSettings.apiKey') !== 'omdb-key' || run('appSettings.tmdbApiKey') !== 'tmdb-key' || run('appSettings.theme') !== 'ocean') {
    throw new Error('D-10: در حالت آرشیو تنظیمات و کلیدهای API باید بمانند');
  }
  if (run('appSettings.watchQueue.length') !== 0 || run('currentCollectionId') !== null || run('hasUnsavedChanges') !== false) {
    throw new Error('D-10: در حالت آرشیو صف تماشا و وضعیت انتخاب باید پاک شوند');
  }
  if (fake.tables.settings.length !== 1 || fake.tables.settings[0].key !== 'appSettings') throw new Error('D-10: ردیف تنظیمات باید بماند');
  if (fake.tables.settings[0].value.watchQueue.length !== 0 || 'apiKey' in fake.tables.settings[0].value || 'tmdbApiKey' in fake.tables.settings[0].value) {
    throw new Error('D-10: تنظیمات ذخیره‌شده باید صف خالی و بدون کلید API باشد');
  }
  const storedArchive = JSON.parse(storageMap.get('mediaArchiveSettings'));
  if (storedArchive.apiKey !== 'omdb-key' || storedArchive.tmdbApiKey !== 'tmdb-key' || storedArchive.watchQueue.length !== 0) {
    throw new Error('D-10: localStorage در حالت آرشیو باید کلیدها را نگه دارد و صف را خالی کند');
  }
  if (storageMap.get('lastBackupDate') !== '2026-01-02T00:00:00.000Z' || storageMap.get('archiveErrorBoundaryLogs') === undefined) {
    throw new Error('D-10: در حالت آرشیو تاریخ بک‌آپ و لاگ خطا باید بمانند');
  }

  // گزینهٔ ۲: ریست فکتوری کامل + rollback خطای تراکنش
  seed();
  fake.control.failMediaClear = true;
  const failedFactory = await sandbox._clearAllDataCore('factory');
  if (failedFactory !== false) throw new Error('D-10: خطای DB در ریست فکتوری باید false برگرداند');
  if (fake.tables.settings.length !== 1 || storageMap.get('mediaArchiveSettings') === undefined || storageMap.get('lastBackupDate') === undefined) {
    throw new Error('D-10: خطای ریست فکتوری نباید تنظیمات/localStorage را تغییر دهد');
  }
  fake.control.failMediaClear = false;
  const factoryOk = await sandbox._clearAllDataCore('factory');
  if (factoryOk !== true) throw new Error('D-10: ریست فکتوری باید موفق شود');
  for (const table of ['media', 'collections', 'actors', 'updateLogs', 'settings']) {
    if (fake.tables[table].length !== 0) throw new Error(`D-10: ریست فکتوری باید جدول ${table} را خالی کند`);
  }
  if (run('mediaLibrary.length') || run('collectionsLibrary.length') || run('actorsLibrary.length') || run('updateLogsCache.length')) {
    throw new Error('D-10: ریست فکتوری باید RAM را خالی کند');
  }
  if (run('appSettings.apiKey') !== '' || run('appSettings.tmdbApiKey') !== '' || run('appSettings.theme') !== run('DEFAULT_SETTINGS.theme')) {
    throw new Error('D-10: ریست فکتوری باید تنظیمات پیش‌فرض را برگرداند');
  }
  for (const key of ['mediaArchiveSettings', 'lastBackupDate', 'lastUpdateDate', 'dailyUpdateCount', 'lastActorUpdateDate', 'bgAbortNoticeDay', 'archiveErrorBoundaryLogs']) {
    if (storageMap.has(key)) throw new Error(`D-10: کلید localStorage «${key}» باید در ریست فکتوری پاک شود`);
  }
  resetState();

  const ui = readFileSync(path.join(rootDir, 'ui.js'), 'utf8');
  for (const needle of ['فقط داده‌های آرشیو', 'ریست فکتوری کامل', 'تنظیمات و کلیدهای API می‌مانند', 'کلیدهای API، تاریخ بک‌آپ و لاگ‌های خطا']) {
    if (!ui.includes(needle)) throw new Error(`D-10: گزینه/توضیح «${needle}» در UI پیدا نشد`);
  }
  if (!ui.includes('_clearAllDataCore(mode)')) throw new Error('D-10: clearAllData باید از هستهٔ دوحالته استفاده کند');
  const html = readFileSync(path.join(rootDir, 'index.html'), 'utf8');
  if (!html.includes('پاک کردن داده‌ها (آرشیو یا ریست فکتوری)')) throw new Error('D-10: عنوان دکمه باید دو حالت را نشان دهد');
}

// ===== 23. اجرای تست‌ها و خلاصه (Run & summary) =====
// ── اجرا ───────────────────────────────────────────────────
const tests = [
  ['قفل تک‌تب: تب دوم بدون لمس DB/localStorage صفحهٔ مسدودکننده می‌بیند و با آزاد شدن قفل reload می‌شود', testSingleTabLockBehavior],
  ['ایمپورت: گزارش جزئیات ترمیم escape شده و اسکرول‌پذیر است و انصراف تغییری ایجاد نمی‌کند', testImportRepairReportAndCancel],
  ['نوشتن: خطای DB در saveData باید false برگرداند و RAM/DB را دست‌نخورده بگذارد', testSaveDataFailureKeepsRam],
  ['بروزرسانی پس‌زمینه: نتیجهٔ ذخیره (true/false) و امنیت RAM در خطای DB', testBackgroundUpdatePersistenceStatus],
  ['ایمپورت: هر سه شمارندهٔ checksum باید پیش از هر clear بررسی شوند', testImportChecksumAllCountsBeforeClear],
  ['ایمپورت: بک‌آپ قدیمی نرمال شود و فیلدهای نامعتبر رد شوند', testLegacyBackupNormalized],
  ['ایمپورت: مقادیر قابل‌ترمیم ملایم اصلاح شوند و تعداد رکوردهای اصلاح‌شده گزارش شود', testImportLenientRepairsAndReporting],
  ['ایمپورت: خروجی هر دادهٔ قابل‌ذخیره در DB باید دوباره قابل‌ایمپورت باشد (رفت‌وبرگشت)', testImportRoundTripStorableData],
  ['کالکشن: حذف کالکشن و به‌روزرسانی آثار باید تراکنشی و امن برای RAM باشد', testCollectionDeleteTransactionalAndRamSafe],
  ['S-01: sanitizeUrl فقط پروتکل‌های مجاز را با new URL بپذیرد و مسیر محلی بماند', testSanitizeUrlProtocolsAndLocalPaths],
  ['D-05: خطای کلید/سهمیه/سرور TMDB باید جدا تشخیص داده شود', testTmdbHttpErrorClassification],
  ['S-01/S-03: escape مقادیر پویا در HTML و حذف نام از context لاگ خطا', testUiEscapingAndLogPrivacy],
  ['D-06: آفلاین بودن به‌تنهایی خطای runtime را شبکه‌ای نکند', testOfflineRuntimeErrorNotNetwork],
  ['D-03/D-04: نرمال‌سازی فارسی/عربی/لاتین/سایر زبان‌ها و dir: هماهنگ', testNormalizeStringPersianArabicAndScripts],
  ['D-11: فیلدهای IMDb کد tt خالی را بپذیرند و نرمال کنند', testImdbBareCodeFields],
  ['D-12/D-13: متن سطل آشغال از تنظیمات و برچسب حجم دقیق', testTrashRetentionAndHealthLabels],
  ['D-14: «همیشه نگه‌دار» واقعاً همهٔ گزارش‌ها را نگه دارد', testLogRetentionKeepAllMatchesLabel],
  ['D-10: حذف آرشیو یا ریست فکتوری کامل + rollback و حفظ RAM', testClearAllDataTwoModesAndRollback],
  ['ایمپورت: شمارش normalizeString باید O(n) باشد نه O(n²) (باگ ۱۲)', testNormalizeCallsLinear],
  ['ایمپورت: خطای تراکنش نباید RAM را نیمه‌آپدیت بگذارد (باگ ۱۳)', testTransactionFailureKeepsRamUnchanged],
  ['ایمپورت جایگزینی: خطای اعتبارسنجی نباید هیچ داده‌ای را حذف کند (v4.18.11)', testReplaceValidationFailureKeepsEverything],
  ['ایمپورت جایگزینی: خطای تراکنش باید clear/افزودن/RAM را rollback کند (v4.18.11)', testReplaceTransactionFailureRollsBackEverything],
  ['ایمپورت جایگزینی: نباید با داده‌ی قبلی تکراری‌گیری کند (v4.18.11)', testReplaceDoesNotDedupeAgainstPreviousData],
  ['ایمپورت: تکراری‌ها (داخل فایل و Merge) باید مثل قبل گرفته شوند', testDuplicateDetection],
  ['ایمپورت: نگاشت کالکشن‌ها (جدید و موجود به‌نام) باید درست باشد', testCollectionMapping],
  ['ایمپورت: بازیگران با tmdbId تکراری باید یکی شوند', testActorDedupe],
  ['ایمپورت: Merge موفق باید RAM=DB را نگه دارد', testMergeSuccessAddsAll],
  ['ایمپورت: صف تماشا در جایگزینی باید به شناسه‌های جدید نگاشت شود (باگ ۱۴)', testWatchQueueReplaceRemap],
  ['ایمپورت: صف تماشا در ادغام باید نگاشت و بدون تکرار اضافه شود (باگ ۱۴)', testWatchQueueMergeRemap],
  ['ایمپورت: بک‌آپ قدیمی (بدون watchQueue) در ادغام صف فعلی را دست نمی‌زند', testWatchQueueOldBackupMergeUntouched],
  ['بازیگر: آپدیت خودکار باید دو درخواست را پشت‌سرهم با وقفهٔ ~۱ ثانیه بفرستد (باگ ۱۷)', testActorBackgroundUpdateSequential],
  ['بازیگر: fetchActorFullData — ترتیب، وقفه، strict و غیر strict (باگ ۱۷)', testFetchActorFullDataHelper],
  ['بازیگر: هر سه مسیر از fetchActorFullData استفاده می‌کنند و Promise.all ندارند (باگ ۱۷)', testActorPathsUseSharedHelper],
  ['نشان IMDb بدون لینک باید <span> باشد نه <a href=""> (باگ ۱۵)', testImdbBadgeNoEmptyLink],
  ['ارقام: fmtNum (useGrouping) + ردیف نوار آمار و بنرها باید از fmtNum بگذرند', testFmtNumAndBanners],
  ['ارقام: صف تماشا، برترین‌ها، بازیگران و جعبهٔ فیلتر باید از fmtNum بگذرند', testUiCountersUseFmtNum],
  ['کامنت نسخهٔ خط اول فایل‌ها با APP_VERSION هماهنگ است', testVersionCommentsSynced],
  ['README: حذف «رمزگذاری کامل» + فرمت APP_BUILD_DATE', testReleaseReadmeAndBuildDate],
  ['APP_BUILD_DATE باید با تاریخ همان نسخه در CHANGELOG یکی باشد', testBuildDateMatchesChangelog],
  ['انتشار: بستهٔ تمیز باید در هر Release/pre-release ساخته و پیوست شود و CI تستش کند', testCleanReleasePackageWiring],
  ['poster_app.py: سه نکته (چک‌باکس فرزند، Tk var در Main Thread، حجم/Content-Type)', testPosterAppNotes],
  ['ایمپورت: انتخاب دوبارهٔ همان فایل باید کار کند (ریست input.value)', testImportDataResetsInput],
  ['تنظیمات: saveBehaviorSettings باید مستقل ذخیره کند (بدون اعتبارسنجی نمایشی)', testSaveBehaviorSettingsOwnSave],
  ['امتیاز IMDb: هلپر مشترک (۰ معتبر، خالی/---) و استفاده در رادارها', testImdbRatingConsistency],
  ['poster_app.py: throttle آپدیت‌های پیشرفت/وضعیت (با force برای ۱۰۰ نهایی)', testPosterAppProgressThrottle],
  ['poster_app.py: وضعیت نهایی پیشرفت باید قطعاً با force نمایش داده شود (v4.18.11)', testPosterAppFinalStatusForced],
  ['poster_app.py: صف thread-safe UI (queue + pump ۴۰ms + thread daemon) — v4.19.0', testPosterAppQueuePump],
  ['poster_app.py: طراحی تازهٔ پنل (تم تیره، کارت‌ها، دکمه‌ها، ذخیره/پاک‌کردن گزارش) — v4.19.0', testPosterAppModernLayout],
  ['Escape: بستن بالاترین overlay باز (نه فقط imageModal)', testEscapeClosesTopOverlay],
  ['مودال تصویر: دکمهٔ × باید onclick="closeImageModal()" داشته باشد', testImageModalCloseButtonWired],
  ['هدر: دکمهٔ «پاک کردن کل دیتابیس» باید آخرِ سمت چپ و جدا با divider باشد', testHeaderBombLastOnLeft],
  ['یکپارچه‌سازی: هیچ inline-style استاتیک در index.html نمانده (کلاس‌ها در style.css)', testNoStaticInlineStylesInHtml],
  ['یکپارچه‌سازی: loadingOverlay/uiLockOverlay هم در موتور overlay (openOverlay/closeOverlay)', testOverlayEngineCoversLoadingAndLock],
  ['style.css: فهرست مطالب + سربرگ‌های یک‌دست + @media در بخش آخر + انتخابگرها حفظ شده', testStyleCssOrganized],
  ['ui.js: فهرست مطالب + سربرگ‌های یک‌دست + بخش‌های غیرخالی (بازچینش v4.18.2)', testUiJsOrganized],
  ['ui.js: همهٔ ۷۲ تابع top-level بعد از بازچینش سر جایشان هستند', testUiJsFunctionsPreserved],
  ['ui.js: همهٔ window exportها بعد از بازچینش سر جایشان هستند', testUiJsWindowExportsPreserved],
  ['ui.js: هر بلوک در بخش درست خودش است (۲۳ بخش — v4.18.3)', testUiJsBlocksInRightSections],
  ['core.js: فهرست مطالب + سربرگ‌های یک‌دست + بخش‌های غیرخالی (بازچینش v4.18.4)', testCoreJsOrganized],
  ['core.js: همهٔ تابع‌ها/window exportها/وضعیت سراسری بعد از بازچینش سر جایشان هستند', testCoreJsDeclarationsPreserved],
  ['core.js: هر بلوک در بخش درست خودش است (۲۵ بخش — v4.18.5)', testCoreJsBlocksInRightSections],
  ['index.html: فهرست مطالب + سربرگ‌های یک‌دست + بخش‌های غیرخالی (بازچینش v4.18.6)', testIndexHtmlOrganized],
  ['index.html: هیچ id حذف/عوض نشده (۱۹۶ id + فهرست حیاتی)', testIndexHtmlIdsPreserved],
  ['poster_app.py: فهرست مطالب + سربرگ‌های یک‌دست + بخش‌های غیرخالی (بازچینش v4.18.7)', testPosterPyOrganized],
  ['poster_app.py: کلاس/متدها/پرچم‌ها بعد از بازچینش سر جایشان هستند', testPosterPyDeclarationsPreserved],
  ['tests/run-tests.mjs: فهرست مطالب + سربرگ‌های یک‌دست + بخش‌های غیرخالی (بازچینش v4.18.8)', testRunTestsFileOrganized],
  ['کد مرده: hexToRgba از core.js حذف شده و هیچ‌جا استفاده نمی‌شود (v4.18.9)', testHexToRgbaRemoved],
  ['تب بازیگران: ایندکس مشترک کتابخانه (renderActorCard دیگر mediaLibrary.filter جدا نمی‌سازد) — v4.18.10', testActorsTabLibraryIndex],
  ['تب بازیگران: _findLibraryMatch — tmdbId/imdbId/عنوان+سال/سطل آشغال (v4.18.10)', testActorsTabMatchIndexBehavior],
  ['تب بازیگران: content-visibility + contain-intrinsic-size + عکس lazy (v4.18.10)', testActorsTabLazyCss],
  ['دکمهٔ ثبت: padding: 0 30px با انتخابگر .ui-btn.add-submit واقعاً اعمال شود (v4.18.11)', testAddSubmitPaddingSpecificity],
  ['تب بازیگران: دکمه‌ها/حالت خالی/.es/کلاس‌های کارت فیلم با سیستم طراحی هماهنگ (v4.18.11)', testActorsDesignSystemAlignment],
  ['بروزرسانی خودکار: «شناسه پیدا نشد» → lastUpdated ثابت + استراحت ۷ روزهٔ آیتمی (v4.18.11)', testTmdbIdNotFoundUsesItemCooldown],
  ['poster_app.py: آیکن پنجره/exe + متادیتای نسخه + نسخه‌های pinned ورک‌فلو (v4.19.3)', testPosterAppExePackaging],
  ['poster_app.py: پوشهٔ خروجی در حالت exe باید پوشهٔ خود exe باشد نه _MEIPASS (v4.19.4)', testPosterAppFrozenOutputDir]
];

let failed = 0;
for (const [name, fn] of tests) {
  try {
    await fn();
    console.log(`✅ PASS — ${name}`);
  } catch (e) {
    failed++;
    console.log(`❌ FAIL — ${name}`);
    console.log(`   → ${e && e.message ? e.message : e}`);
  }
}
console.log(`\n${tests.length - failed} از ${tests.length} تست پاس شد.`);
if (failed > 0) process.exit(1);
