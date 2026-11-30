// Baseline audit consistency check; Node 22.6+ with --experimental-strip-types.
// This is not a gameplay test. Update audit.json deliberately as the catalog grows.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ARTIFACTS } from '../apps/server/src/artifacts.ts';
import { ARTIFACT_SPELLS, SPELL_ARTIFACT_CARDS, SPELL_PASSIVE_CARDS } from '../apps/server/src/spells.ts';
const audit=JSON.parse(readFileSync(new URL('../docs/artifacts/audit.json',import.meta.url),'utf8'));
const norm=s=>s.normalize('NFKC').toLowerCase().replaceAll('ё','е').replaceAll('дальнобойность','дальность').replaceAll('дальнобойности','дальности').replace(/[\s,.;:«»“”"!]+/gu,'');
const cards=[...ARTIFACTS,...SPELL_ARTIFACT_CARDS,...SPELL_PASSIVE_CARDS];
const byId=new Map(cards.map(c=>[c.id,c]));
assert.equal(byId.size,cards.length,'Duplicate runtime ID');
assert.equal(audit.artifacts.length,350);
assert.equal(audit.words.length,48);
assert.deepEqual(audit.artifacts.map(r=>r.row),Array.from({length:350},(_,i)=>i+8));
assert.deepEqual(audit.words.map(r=>r.row),Array.from({length:48},(_,i)=>i+8));
const claimed=new Set();
const missing=[];
for(const r of audit.artifacts){
  assert.ok(r.notes.length,`Missing notes: ${r.row}`);
  assert.equal(r.sourceKey,`v4-row-${String(r.row).padStart(3,'0')}`);
  if(r.runtimeId===null){
    assert.equal(r.status,'missing');
    assert.ok(!cards.some(c=>c.group===r.group&&c.tier===r.tier&&norm(c.description)===norm(r.description)),`New match; update audit: ${r.row}`);
    missing.push(r);continue;
  }
  assert.ok(['catalogued','catalogued_review'].includes(r.status));
  const c=byId.get(r.runtimeId);
  assert.ok(c,`Missing mapped card: ${r.runtimeId}`);
  assert.ok(!claimed.has(c.id),`Duplicate mapping: ${c.id}`);claimed.add(c.id);
  assert.equal(c.kind,r.kind,c.id);assert.equal(c.tier,r.tier,c.id);assert.equal(c.group,r.group,c.id);
  assert.equal(norm(c.description),norm(r.description),c.id);
  if(c.kind==='spell')assert.deepEqual(r.spellIds,ARTIFACT_SPELLS.filter(s=>s.artifactId===c.id).map(s=>s.id),c.id);
}
assert.equal(claimed.size,cards.length,'Unmapped runtime cards');
for(let tier=1;tier<=5;tier++){
  const rs=audit.artifacts.filter(r=>r.tier===tier);assert.equal(rs.length,70);
  for(const [group,count] of [['Воин',15],['Защ',15],['Леч',15],['Маг',15],['Унив',10]])assert.equal(rs.filter(r=>r.group===group).length,count,`${tier} ${group}`);
}
assert.equal(new Set(audit.words.map(w=>w.word)).size,48);
assert.ok(audit.words.every(w=>['present','partial','missing'].includes(w.status)&&w.note&&w.rule));
assert.equal(ARTIFACT_SPELLS.filter(s=>s.once===true).length,7);
console.log(`Audit OK: ${cards.length} mapped / ${missing.length} missing / ${audit.words.length} words / ${ARTIFACT_SPELLS.length} spell actions.`);
