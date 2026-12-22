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
  run('mediaLibrary = []; collectionsLibrary = []; actorsLibrary = []; updateLogsCache = []; currentCollectionId = null;');
  fake.tables.media = [];
  fake.tables.collections = [];
  fake.tables.actors = [];
  fake.tables.updateLogs = [];
  fake.tables.settings = [];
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

// ── اجرا ───────────────────────────────────────────────────
const tests = [
  ['ایمپورت: شمارش normalizeString باید O(n) باشد نه O(n²) (باگ ۱۲)', testNormalizeCallsLinear],
  ['ایمپورت: خطای تراکنش نباید RAM را نیمه‌آپدیت بگذارد (باگ ۱۳)', testTransactionFailureKeepsRamUnchanged],
  ['ایمپورت: تکراری‌ها (داخل فایل و Merge) باید مثل قبل گرفته شوند', testDuplicateDetection],
  ['ایمپورت: نگاشت کالکشن‌ها (جدید و موجود به‌نام) باید درست باشد', testCollectionMapping],
  ['ایمپورت: بازیگران با tmdbId تکراری باید یکی شوند', testActorDedupe],
  ['ایمپورت: Merge موفق باید RAM=DB را نگه دارد', testMergeSuccessAddsAll]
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
