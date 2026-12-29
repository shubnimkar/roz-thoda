import test from 'node:test';
import assert from 'node:assert/strict';
import { activeProfile, createProfile, forgetName, profiles, removeProfile, renameProfile, switchProfile, userName } from '../public/profiles.js';

test('shared-device profiles isolate health, rest, preferences and visit history', () => {
  const data = new Map([['health', 'person one'], ['rest', 'until morning'], ['visits', 'one visit'], ['coach', 'aparna']]);
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
  const id = createProfile(storage, 'Person two');
  assert.equal(activeProfile(storage).name, 'Person two');
  assert.equal(storage.getItem('health'), null);
  assert.equal(storage.getItem('rest'), null);
  storage.setItem('health', 'person two');
  storage.setItem('visits', 'two visits');
  switchProfile(storage, 'default');
  assert.equal(storage.getItem('health'), 'person one');
  assert.equal(storage.getItem('rest'), 'until morning');
  assert.equal(storage.getItem('visits'), 'one visit');
  switchProfile(storage, id);
  assert.equal(storage.getItem('health'), 'person two');
  // the active profile lives only in the live keys, so "Forget everything" leaves no copy behind
  assert.deepEqual([...data.keys()].filter((key) => key.startsWith(`profile:${id}:`)), []);
  assert.equal(storage.getItem('visits'), 'two visits');
  assert.equal(removeProfile(storage, id), true);
  assert.equal(activeProfile(storage).id, 'default');
  assert.deepEqual(profiles(storage).map((p) => p.id), ['default']);
});

test('the first profile can be named, and forgetting takes the name away', () => {
  const data = new Map();
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) };
  assert.equal(userName(storage), '');
  assert.equal(renameProfile(storage, 'default', '  Asha  '), true);
  assert.equal(userName(storage), 'Asha');
  assert.equal(renameProfile(storage, 'default', '   '), false);
  assert.equal(renameProfile(storage, 'nobody', 'X'), false);
  createProfile(storage, 'Ravi');
  forgetName(storage); // Ravi forgets: Asha keeps their name
  switchProfile(storage, 'default');
  assert.equal(userName(storage), 'Asha');
  forgetName(storage);
  assert.equal(userName(storage), '');
  const blocked = { getItem: () => { throw new Error('blocked'); } };
  assert.equal(userName(blocked), '');
  forgetName(blocked);
});
