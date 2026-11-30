// Run with Node 22.6+: node --experimental-strip-types scripts/test-artifact-search.mjs
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { searchDebugArtifacts } from '../apps/client/src/artifactSearch.ts';
import { ARTIFACTS } from '../apps/server/src/artifacts.ts';
import { SPELL_ARTIFACT_CARDS, SPELL_PASSIVE_CARDS } from '../apps/server/src/spells.ts';
const catalog = [...ARTIFACTS, ...SPELL_ARTIFACT_CARDS, ...SPELL_PASSIVE_CARDS];
const ids = result => result.map(card => card.id);
const find = (q, tier, group) => searchDebugArtifacts(catalog, q, tier, group);
test('all 350 cards, without changing original order', () => {
  const before = ids(catalog); assert.equal(find('').length, 350); assert.deepEqual(ids(catalog), before);
});
test('search by full ID, including both summon cards', () => {
  for (const {id} of catalog) assert.deepEqual(ids(find(id)), [id]);
  assert.equal(find('ARTIFACT-V4-145', '4').length, 0);
});
test('case insensitive and punctuation independent', () => {
  assert.deepEqual(ids(find('  УДАР,   МИЛОСТЬ  ')), ids(find('удар милость')));
  assert.ok(ids(find('удар милость')).includes('artifact-v4-227'));
});
test('words in any order', () => {
  assert.deepEqual(ids(find('милость самолечение удар')), ids(find('удар самолечение милость')));
});
test('partial title, tier and class together', () => {
  assert.ok(ids(find('призы', '2', 'Унив')).includes('artifact-v4-145'));
  assert.ok(!ids(find('призы', '2', 'Унив')).includes('artifact-v4-278'));
  assert.ok(find('удар', '4', 'Воин').every(a => a.tier === 4 && a.group === 'Воин'));
});
test('description is searchable', () => {
  assert.ok(ids(find('принимать на себя урон')).includes('artifact-v4-145'));
});
test('ё/е and legacy range terminology', () => {
  assert.deepEqual(ids(find('дальнобойность')), ids(find('дальность')));
  assert.deepEqual(ids(find('чёрный')), ids(find('черный')));
  const sample = [{id:'test', title:'Щёчка',description:'',tier:1,group:'Унив',kind:'face'}];
  assert.equal(searchDebugArtifacts(sample,'щечка').length,1);
});
test('no result, blank or punctuation-only search', () => {
  assert.equal(find('zzzznonexistent').length, 0); assert.equal(find('   ,  ').length, 350);
});
