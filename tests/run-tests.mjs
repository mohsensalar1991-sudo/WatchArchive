#!/usr/bin/env node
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
// ============================================================

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const coreSrc = readFileSync(path.join(rootDir, 'core.js'), 'utf8');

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
    addEventListener() {},
    body: makeEl(),
    documentElement: makeEl()
  };
}

// ── Dexie استاب (در حافظه، با rollback تراکنش) ──────────────
function createFakeDexie() {
  const tables = { media: [], collections: [], actors: [], updateLogs: [], settings: [] };
  const seq = { media: 0, collections: 0, actors: 0, updateLogs: 0 };
  const control = { failMediaAddAt: Infinity, mediaAddCalls: 0 };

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
      const i = tables[name].findIndex(x => x.id === obj.id);
      if (i >= 0) tables[name][i] = { ...obj }; else tables[name].push({ ...obj });
      return obj.id;
    },
    delete: async (id) => {
      const i = tables[name].findIndex(x => (name === 'settings' ? x.key === id : x.id === id));
      if (i >= 0) tables[name].splice(i, 1);
    },
    clear: async () => { tables[name] = []; },
    bulkDelete: async (ids) => {
      const set = new Set(ids);
      tables[name] = tables[name].filter(x => !set.has(x.id));
    },
    bulkPut: async (arr) => {
      for (const obj of arr) {
        const i = tables[name].findIndex(x => x.id === obj.id);
        if (i >= 0) tables[name][i] = { ...obj }; else tables[name].push({ ...obj });
      }
    },
    orderBy: () => ({ reverse: () => ({ limit: () => ({ toArray: async () => [] }) }) }),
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

// ── ساخت context و لود core.js ─────────────────────────────
const fake = createFakeDexie();
const storageMap = new Map();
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
  URL: { createObjectURL: () => 'blob:test', revokeObjectURL: () => {} },
  Blob: class FakeBlob { constructor() {} },
  alert: () => {}, confirm: () => true, prompt: () => null,
  addEventListener: () => {}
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
`);

// ── کمکی‌ها ───────────────────────────────────────────────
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
    await sandbox.runActorBackgroundUpdate();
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

// ── اجرا ───────────────────────────────────────────────────
const tests = [
  ['ایمپورت: شمارش normalizeString باید O(n) باشد نه O(n²) (باگ ۱۲)', testNormalizeCallsLinear],
  ['ایمپورت: خطای تراکنش نباید RAM را نیمه‌آپدیت بگذارد (باگ ۱۳)', testTransactionFailureKeepsRamUnchanged],
  ['ایمپورت: تکراری‌ها (داخل فایل و Merge) باید مثل قبل گرفته شوند', testDuplicateDetection],
  ['ایمپورت: نگاشت کالکشن‌ها (جدید و موجود به‌نام) باید درست باشد', testCollectionMapping],
  ['ایمپورت: بازیگران با tmdbId تکراری باید یکی شوند', testActorDedupe],
  ['ایمپورت: Merge موفق باید RAM=DB را نگه دارد', testMergeSuccessAddsAll],
  ['ایمپورت: صف تماشا در جایگزینی باید به شناسه‌های جدید نگاشت شود (باگ ۱۴)', testWatchQueueReplaceRemap],
  ['ایمپورت: صف تماشا در ادغام باید نگاشت و بدون تکرار اضافه شود (باگ ۱۴)', testWatchQueueMergeRemap],
  ['ایمپورت: بک‌آپ قدیمی (بدون watchQueue) در ادغام صف فعلی را دست نمی‌زند', testWatchQueueOldBackupMergeUntouched],
  ['بازیگر: آپدیت خودکار باید دو درخواست را پشت‌سرهم با وقفهٔ ~۱ ثانیه بفرستد (باگ ۱۷)', testActorBackgroundUpdateSequential],
  ['بازیگر: fetchActorFullData — ترتیب، وقفه، strict و غیر strict (باگ ۱۷)', testFetchActorFullDataHelper],
  ['بازیگر: هر سه مسیر از fetchActorFullData استفاده می‌کنند و Promise.all ندارند (باگ ۱۷)', testActorPathsUseSharedHelper]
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
