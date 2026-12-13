import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { buildModel, plan, suggest, platformDirections } from '../lib/night-bus/client-model.ts';
import { proposeNameHistory } from './lib/stop-history.mjs';

const hook = registerHooks({ resolve(specifier, context, next) {
  if (context.parentURL?.endsWith('/client-doc.ts') && specifier === './data') return next('./data.ts', context);
  if (context.parentURL?.endsWith('/night-bus/data.ts') && specifier.endsWith('.json')) {
    return { ...next(specifier, context), importAttributes: { type: 'json' } };
  }
  return next(specifier, context);
}});
const { buildClientDoc } = await import('../lib/night-bus/client-doc.ts');
const source = buildClientDoc();
hook.deregister();

// Synthetic timeline only. Never write stop records or derive a list of approved names here.
const before = structuredClone(source);
before.stopHistory = [];
before.meta.stopsSnapshot = '2020-01-01';
const after = structuredClone(before);
after.meta.stopsSnapshot = '2021-01-01';
const targets = new Map([['03011', '예시승강장가'], ['20149', '예시승강장나']]);
for (const doc of [before, after]) for (const r of doc.routes) for (const s of r.stops) {
  if (['03011','03012'].includes(s[1])) s[2] = '예시기존명가';
  if (['20149','20150'].includes(s[1])) s[2] = '예시기존명나';
  if (doc === after && targets.has(s[1])) s[2] = targets.get(s[1]);
}
after.stopHistory = proposeNameHistory(before, after, '2021-01-02');
const model = buildModel(after);

test('old label plus a current name across the street requires an explicit choice at either endpoint', () => {
  assert.equal(after.stopHistory.length, 2);
  for (const [q, oldArs, other] of [['예시기존명가','03011','03012'], ['예시기존명나','20149','20150']]) {
    const matches = suggest(model,q);
    assert.deepEqual(matches.map(m => m.arsId).sort(), [oldArs,other]);
    assert.equal(matches.find(m => m.arsId === oldArs).formerName, q);
    assert.equal(matches.find(m => m.arsId === other).formerName, undefined);
    for (const [a,b,field] of [[q,'서울역','from'],['서울역',q,'to']]) {
      const result = plan(model,a,b);
      assert.equal(result.type,'ambiguous');
      assert.deepEqual(result[field],matches);
    }
    for (const m of matches) {
      const trip = plan(model,m,'서울역');
      assert.equal(trip.legs[0].board.nodeId, m.nodeId);
      assert.equal(trip.legs[0].board.arsId, m.arsId);
      assert.ok(platformDirections(model,m).some(d => d.route === 'N15' && d.toward === (m.arsId === oldArs ? '우이동' : '사당역')));
      assert.equal(plan(model,{...m,formerName:'없는 옛 이름'},'서울역').type,'unknown');
      assert.equal(plan(model,m.arsId,'서울역').legs[0].board.arsId, m.arsId);
    }
  }
  assert.equal(plan(model,'예시기존명가','예시기존명나').type,'ambiguous');
  assert.ok(suggest(model,'예시기존명').some(m => m.formerName));
});

test('multiple editions retain old labels when the name changes again, without duplicating a physical stop', () => {
  const latest = structuredClone(after);
  latest.meta.stopsSnapshot = '2022-01-01';
  for (const r of latest.routes) for (const s of r.stops) if (s[1] === '03011') s[2] = '예시승강장다';
  latest.stopHistory = proposeNameHistory(after, latest, '2022-01-02');
  const now = buildModel(latest);
  const row = latest.stopHistory.find(r => r.arsId === '03011');
  assert.equal(row.previous.length, 2);
  for (const q of ['예시기존명가','예시승강장가']) {
    const candidates = suggest(now,q).filter(s => s.arsId === '03011');
    assert.equal(candidates.length,1);
    assert.equal(candidates[0].name,'예시승강장다');
  }
  assert.equal(plan(now,suggest(model,'03011')[0],'서울역').type, 'unknown');
});

test('an inconsistent history cannot bind a former label to a different platform or date', () => {
  for (const patch of [{arsId:'00000'},{nodeId:'111111111'},{lat:0},{nameKo:'오류'},{snapshot:'2020-01-01'},{checkedOn:'2020-01-01'},{checkedOn:'2021-02-30'}]) {
    const stale = structuredClone(after);
    Object.assign(stale.stopHistory[0], patch);
    assert.throws(()=>buildModel(stale), /history/);
  }
  const duplicate = structuredClone(after);
  duplicate.stopHistory.push(duplicate.stopHistory[0]);
  assert.throws(()=>buildModel(duplicate), /history/);
  const reused = structuredClone(after);
  for (const r of reused.routes) for (const s of r.stops) if (s[1] === '03011') s[1]='88888';
  assert.throws(()=>proposeNameHistory(before,reused,'2021-01-02'), /ARS/);
  assert.throws(()=>proposeNameHistory(after,before,'2022-01-02'), /snapshot/);
});
