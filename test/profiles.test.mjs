import test from 'node:test';
import assert from 'node:assert/strict';
import { activeProfile, createProfile, profiles, removeProfile, switchProfile } from '../public/profiles.js';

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
