import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
import { buildModel, plan, suggest, nearestStop } from '../lib/night-bus/client-model.ts';
import { findJourney } from '../lib/night-bus/core.mjs';

// Load the same document that the home search receives from its API.
const hook = registerHooks({resolve(specifier, context, next) {
  if (context.parentURL?.endsWith('/client-doc.ts') && specifier === './data') return next('./data.ts', context);
  if (context.parentURL?.endsWith('/night-bus/data.ts') && specifier.endsWith('.json')) {
    return {...next(specifier, context), importAttributes: {type: 'json'}};
  }
  return next(specifier, context);
}});
const { buildClientDoc } = await import('../lib/night-bus/client-doc.ts');
const doc = buildClientDoc();
hook.deregister();
const model = buildModel(doc);

test('N15 transfer preview identifies the affected leg and keeps the two buses', () => {
  const route = plan(model, '사당자동차학원', '청량리역환승센터');
  assert.equal(route.type, 'transfer');
  assert.deepEqual(route.legs.map(l => [l.no, l.continuity]), [
    ['N15', 'crosses-turnaround'], ['N26', 'same-direction']
  ]);
});

test('direct searches classify both sides of each checked turnaround and withhold stale directions', () => {
  for (const r of model.nb.routes) {
    const boundary = r.turnaround.index;
    const candidate = (start, end) => findJourney(model.nb, [{routeNo:r.no,idx:start}], [{routeNo:r.no,idx:end}]);
    assert.equal(candidate(boundary - 1, boundary).continuity, 'crosses-turnaround', r.no);
    const uncertain = {N26:'07550', N72:'07550', N64:'22378', N75:'21159'}[r.no];
    if (uncertain) assert.equal(r.stops[boundary].arsId, uncertain);
    assert.equal(candidate(boundary, boundary + 1).continuity, uncertain ? 'unknown-direction' : 'same-direction', r.no);
    assert.equal(candidate(boundary + 1, boundary + 2).continuity, 'same-direction', r.no);
  }
  const changed = structuredClone(doc);
  changed.routes.find(r => r.no === 'N15').stops[0][5] = 'changed';
  const stale = buildModel(changed);
  assert.equal(findJourney(stale.nb,[{routeNo:'N15',idx:0}],[{routeNo:'N15',idx:2}]).continuity, 'unknown-direction');
});

test('English station aliases resolve to exactly the Korean place selected in suggestions', () => {
  for (const [alias, korean] of [
    ['Hongdae', '홍대입구역'], ['Gangnam Station', '강남역'], ['Seoul Station', '서울역'],
    ['Samseong', '삼성역'], ['Seolleung', '선릉역'], ['City Hall', '시청역'], ['Jamsil', '잠실역']
  ]) {
    assert.equal(suggest(model, alias)[0]?.name, korean, alias);
    assert.equal(plan(model, alias, korean).type, 'same', alias);
  }
  const journey = plan(model,'Jamsil','Gangnam');
  assert.ok(['direct','transfer'].includes(journey.type));
  assert.ok(['24146','24138','24132','24134','24133'].includes(journey.legs[0].board.arsId));
  assert.deepEqual(plan(model, 'Hongdae', 'Gangnam'), plan(model, '홍대입구역', '강남역'));
});

test('ambiguous text returns selectable places without routing from an arbitrary match', () => {
  for (const [query, expected] of [['Dong',['동대문역','동대문역사문화공원']],['Seoul',['서울역','교대역','서울대입구역']],['ㄱㄴ',[]]]) {
    const guesses = suggest(model,query);
    assert.ok(guesses.length > 1, query);
    const j = plan(model,query,'강남역');
    assert.equal(j.type,'ambiguous',query);
    for (const n of expected) assert.ok(j.from.some(x => x.name === n), n);
    assert.deepEqual(j.from.map(x=>x.name), guesses.map(x=>x.name));
  }
});

test('a stale registration cannot silently switch an English search to a nearby text match', () => {
  const changed = structuredClone(doc);
  const hub = changed.hubs.find(h=>h.slug==='gangnam-station');
  for (const member of hub.members) for (const v of member.visits) v.nodeId = 'changed';
  const stale = buildModel(changed);
  assert.deepEqual(suggest(stale,'Gangnam'),[]);
  assert.equal(plan(stale,'Gangnam','서울역').type,'unknown');
});

test('GPS location and selected homonymous platforms survive resolution at either endpoint', () => {
  for (const [lat, lon, ars, destination] of [[37.51317,126.93144,'20007','강남역'],[37.50637,127.02373,'22014','서울역']]) {
    const near = nearestStop(model, lat, lon);
    assert.equal(near.arsId, ars);
    const journey = plan(model, near.selection, destination);
    assert.ok(['direct','transfer','none'].includes(journey.type));
    assert.ok(journey.legs);
    assert.equal(journey.legs[0].board.arsId, ars);
    assert.equal(journey.legs[0].board.nodeId, near.selection.nodeId);
  }
  const ambiguous = plan(model, '강남역', '현대아파트');
  assert.equal(ambiguous.type,'ambiguous');
  for (const choice of ambiguous.to) {
    const selected = plan(model,'강남역',choice);
    assert.ok(['direct','transfer','none'].includes(selected.type));
    if (selected.legs) {
      assert.equal(selected.legs.at(-1).alight.arsId, choice.arsId);
      assert.equal(selected.legs.at(-1).alight.nodeId, choice.nodeId);
    }
  }
});

test('a moved or reused stop cannot inherit the old selected platform', () => {
  const choice = nearestStop(model, 37.51317, 126.93144).selection;
  for (const field of [3, 5]) {
    const changed = structuredClone(doc);
    for (const route of changed.routes) for (const stop of route.stops) {
      if (stop[5] === choice.nodeId) stop[field] = field === 3 ? stop[3] + 0.01 : 'replacement';
    }
    assert.deepEqual(plan(buildModel(changed),choice,'강남역'), {type:'unknown', from:true, to:false});
  }
});

test('each selectable ordinary stop and reviewed place has an identity', () => {
  for (const term of ['서울', '강남', 'Gangnam', '현대아파트', '사당자동차학원', '을지로입구역']) {
    const choices = suggest(model,term);
    assert.ok(choices.length);
    for (const choice of choices) assert.ok(choice.platform || choice.placeId, choice.name);
  }
});

test('platform token rejects conflicting identity metadata at either endpoint', () => {
  const selection = nearestStop(model, 37.51317, 126.93144).selection;
  for (const mutation of [{name:'서울역'}, {kind:'hub'}, {arsId:'99999'}, {nodeId:'invalid'}, {placeId:'hub:gangnam-station'}]) {
    const input = {...selection, ...mutation};
    assert.deepEqual(plan(model,input,'강남역'), {type:'unknown', from:true, to:false});
    assert.deepEqual(plan(model,'강남역',input), {type:'unknown', from:false, to:true});
  }
});

test('registered place token rejects conflicting identity metadata', () => {
  const choice = suggest(model,'Gangnam')[0];
  for (const mutation of [{name:'서울역'}, {kind:'stop'}, {arsId:'99999'}, {nodeId:'invalid'}, {slug:'seoul-station'}]) {
    assert.deepEqual(plan(model,{...choice,...mutation},'서울역'), {type:'unknown', from:true, to:false});
  }
});
