import { parse } from './memory.js';

const KEYS = ['last', 'way', 'health', 'coach', 'pace', 'lang', 'eased', 'rest', 'visits', 'sessions'];
const DEFAULT = { id: 'default', name: 'Me' };

export function profiles(storage) {
  const saved = parse(storage.getItem('profiles'));
  return Array.isArray(saved) && saved.length && saved.every((p) => typeof p?.id === 'string' && typeof p?.name === 'string') ? saved : [DEFAULT];
}
export function activeProfile(storage) {
  const all = profiles(storage);
  return all.find((p) => p.id === storage.getItem('activeProfile')) ?? all[0];
}
const forget = (storage, id) => { for (const key of KEYS) storage.removeItem(`profile:${id}:${key}`); };
function saveCurrent(storage, id) {
  for (const key of KEYS) {
    const value = storage.getItem(key);
    if (value === null) storage.removeItem(`profile:${id}:${key}`);
    else storage.setItem(`profile:${id}:${key}`, value);
  }
}
function loadCurrent(storage, id) {
  for (const key of KEYS) {
    const value = storage.getItem(`profile:${id}:${key}`);
    if (value === null) storage.removeItem(key);
    else storage.setItem(key, value);
  }
}
export function switchProfile(storage, id) {
  if (!profiles(storage).some((p) => p.id === id)) return false;
  const current = activeProfile(storage).id;
  if (current === id) return true;
  saveCurrent(storage, current);
  loadCurrent(storage, id);
  storage.setItem('activeProfile', id);
  forget(storage, id); // only now: the active profile lives in the live keys alone, so "Forget everything" clears all of it
  return true;
}
// The name to greet them by: none while the first profile still has its stand-in name
export function userName(storage) {
  try {
    const { id, name } = activeProfile(storage);
    return id === DEFAULT.id && name === DEFAULT.name ? '' : name;
  } catch { return ''; } // storage is blocked: the app still works, without a name
}
const clean = (name) => String(name ?? '').trim().slice(0, 40);
export function renameProfile(storage, id, name) {
  const label = clean(name);
  const all = profiles(storage);
  if (!label || !all.some((p) => p.id === id)) return false;
  storage.setItem('profiles', JSON.stringify(all.map((p) => (p.id === id ? { id, name: label } : p))));
  return true;
}
// For "Forget everything": the first profile cannot be removed, so its name has to be forgotten. Never someone else's
export function forgetName(storage) {
  try { if (activeProfile(storage).id === DEFAULT.id) renameProfile(storage, DEFAULT.id, DEFAULT.name); } catch { /* blocked storage holds no name */ }
}
export function createProfile(storage, name) {
  const label = clean(name);
  if (!label) return null;
  const all = profiles(storage);
  const id = crypto.randomUUID();
  storage.setItem('profiles', JSON.stringify([...all, { id, name: label }]));
  switchProfile(storage, id);
  return id;
}
export function removeProfile(storage, id) {
  if (id === 'default' || !profiles(storage).some((p) => p.id === id)) return false;
  if (activeProfile(storage).id === id) switchProfile(storage, 'default');
  forget(storage, id);
  storage.setItem('profiles', JSON.stringify(profiles(storage).filter((p) => p.id !== id)));
  return true;
}
