import { seedData, STORAGE_KEY } from '../seed/seedData';

const inMemoryCache = {
  loaded: false,
  data: null,
};

const warnOnce = (() => {
  let warned = false;
  return () => {
    if (!warned && typeof window !== 'undefined') {
      console.warn('[EDIMS] storage.js is using localStorage. Replace with API client for production.');
      warned = true;
    }
  };
})();

function hasWindow() {
  return typeof window !== 'undefined';
}

function loadFromStorage() {
  if (!hasWindow()) {
    return JSON.parse(JSON.stringify(seedData));
  }
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw) {
    try {
      return JSON.parse(raw);
    } catch (error) {
      console.error('[EDIMS] Failed to parse localStorage payload. Resetting to seed data.', error);
    }
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seedData));
  return JSON.parse(JSON.stringify(seedData));
}

function persist(data) {
  if (!hasWindow()) {
    inMemoryCache.data = data;
    return;
  }
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function ensureLoaded() {
  if (!inMemoryCache.loaded) {
    inMemoryCache.data = loadFromStorage();
    inMemoryCache.loaded = true;
    warnOnce();
  }
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function getCollection(model) {
  ensureLoaded();
  if (!inMemoryCache.data[model]) {
    inMemoryCache.data[model] = [];
  }
  return inMemoryCache.data[model];
}

function setCollection(model, records) {
  ensureLoaded();
  inMemoryCache.data[model] = records;
  persist(inMemoryCache.data);
}

function applyFilters(records, filters = {}) {
  const entries = Object.entries(filters).filter(([, value]) => value !== undefined && value !== null && value !== '');
  if (!entries.length) {
    return records;
  }
  return records.filter((record) =>
    entries.every(([key, value]) => {
      if (Array.isArray(value)) {
        return value.includes(record[key]);
      }
      if (typeof value === 'string') {
        return String(record[key] ?? '').toLowerCase().includes(value.toLowerCase());
      }
      return record[key] === value;
    })
  );
}

function nextId(records) {
  const max = records.reduce((acc, record) => (record.id > acc ? record.id : acc), 0);
  return max + 1;
}

export async function list(model, filters = {}) {
  const records = getCollection(model);
  return clone(applyFilters(records, filters));
}

export async function get(model, id) {
  const records = getCollection(model);
  return clone(records.find((record) => Number(record.id) === Number(id)) ?? null);
}

export async function create(model, payload) {
  const records = getCollection(model);
  const id = payload.id ?? nextId(records);
  const record = { ...payload, id };
  records.push(record);
  setCollection(model, records);
  return clone(record);
}

export async function update(model, id, payload) {
  const records = getCollection(model);
  const idx = records.findIndex((record) => Number(record.id) === Number(id));
  if (idx === -1) {
    throw new Error(`Record not found for ${model} with id ${id}`);
  }
  const updated = { ...records[idx], ...payload, id: Number(id) };
  records[idx] = updated;
  setCollection(model, records);
  return clone(updated);
}

export async function remove(model, id) {
  const records = getCollection(model);
  const filtered = records.filter((record) => Number(record.id) !== Number(id));
  setCollection(model, filtered);
  return true;
}

export function reset() {
  inMemoryCache.loaded = false;
  inMemoryCache.data = null;
  if (hasWindow()) {
    window.localStorage.removeItem(STORAGE_KEY);
  }
  ensureLoaded();
  persist(inMemoryCache.data);
  return clone(inMemoryCache.data);
}


