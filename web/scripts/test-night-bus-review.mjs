import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as core from '../lib/night-bus/core.mjs';
import {buildModel, plan, suggest} from '../lib/night-bus/client-model.ts';

const read = name => JSON.parse(readFileSync(new URL('../data/'+name+'.json',import.meta.url)));
const source = read('night-bus-routes');
const rawHubs = read('night-bus-hubs').hubs;
const hubs = rawHubs.map(h => ({...h, name:h.nameKo}));
const anchors = read('night-bus-schematic-anchors').anchors;
const nb = core.loadNightBus(source);
const compact = source.routes.filter(r => r.official).map(r => ({...r,
  stops:r.stops.map(s => [s.seq,s.arsId,s.nameKo,+s.lat.toFixed(5),+s.lon.toFixed(5),s.nodeId])}));
const model = buildModel({meta:{stopsSnapshot:'2026-09-02'},routes:compact,hubs:rawHubs});
const changedN73 = change => core.loadNightBus({routes:source.routes.map(r => r.no !== 'N73' ? r :
  {...r,stops:r.stops.map((s,idx) => change({...s},idx))})});
test('삼성역→강남역 boards at a 삼성역 platform in both models', () => {
  const allowed = ['23251','23201','23197'];
  assert.ok(allowed.includes(plan(model,'삼성역','강남역').legs[0].board.arsId));
  for(const v of core.resolveQuery(nb,'삼성역',hubs)) assert.ok(allowed.includes(nb.routeByNo.get(v.routeNo).stops[v.idx].arsId));
});
test('distinct stations resolve independently and explicit district names remain selectable', () => {
  for(const [a,b] of [['삼성역','선릉역'],['신사역','논현역'],['시청','을지로입구']]) {
    assert.equal(plan(model,a,b).type,'direct');
    assert.ok(suggest(model,a).some(x=>x.name.includes('·')));
    assert.ok(!suggest(model,a)[0].name.includes('·'));
  }
  for(const [a,b] of [['종각','종로2가'],['종로5가','광장시장']]) assert.equal(plan(model,a,b).type,'same');
  assert.ok(core.resolveQuery(nb,'삼성역·선릉역',hubs).length > core.resolveQuery(nb,'삼성역',hubs).length);
});
test('all three established sample searches retain the ordered route numbers', () => {
  for(const [a,b,expected] of [['홍대입구역','강남역',['N75']],['사당자동차학원','청량리역환승센터',['N15','N26']],['신사역·논현역','고려대학교앞',['N13','N51']]]) {
    assert.deepEqual(plan(model,a,b).legs.map(l=>l.no),expected);
  }
});
test('loss of either endpoint or a required turnaround witness withholds N73 labels', () => {
  for(const change of [s=>s.arsId==='12143'?{...s,arsId:'99999'}:s,
    s=>s.arsId==='12148'?{...s,nodeId:'999999999'}:s,
    (s,i)=>i===0?{...s,lat:35}:s,
    (s,i)=>i===0?{...s,nodeId:'999999999'}:s]) {
    const r=changedN73(change).routeByNo.get('N73');
    assert.deepEqual(r.dirs.map(d=>d.toward),['확인 필요','확인 필요']);
  }
});
test('reused ARS never admits a new visit to a hub', () => {
  const mixed = changedN73((s,i)=>i===0?{...s,arsId:'02004',nodeId:'999999999'}:s);
  assert.ok(!core.resolveQuery(mixed,'서울역',hubs).some(v=>v.routeNo==='N73'&&v.idx===0));
});
test('a stored anchor is accepted only at its original direction, sequence, identity and position', () => {
  const a=anchors.N15.out.find(a=>a.node==='서울역'), r=nb.routeByNo.get('N15');
  assert.equal(core.reviewedVisit(r,'out',a)?.arsId,'02004');
  for(const altered of [{...a,nodeId:'999999999'},{...a,seq:a.seq+1},{...a,idx:a.idx+1},{...a,lat:35}]) {
    assert.equal(core.reviewedVisit(r,'out',altered),null);
  }
  assert.equal(core.reviewedVisit(r,'in',a),null);
});

test('refreshing hub content or the model revision changes the home cache key', async () => {
  const {clientDataVersion} = await import('../lib/night-bus/client-version.mjs');
  const baseline = clientDataVersion(rawHubs);
  assert.equal(baseline,clientDataVersion(structuredClone(rawHubs)));
  assert.notEqual(baseline,clientDataVersion(rawHubs.slice(1)));
  assert.notEqual(baseline,clientDataVersion(rawHubs,'test-other-revision'));
});

test('the real home document preserves every server hub and member visit', async () => {
  // Node's TypeScript loader needs explicit module extensions and JSON import attributes.
  // Match Next's resolution of the existing production imports when running this test directly.
  const { registerHooks } = await import('node:module');
  const hook = registerHooks({ resolve(specifier, context, next) {
    if (context.parentURL?.endsWith('/night-bus/client-doc.ts') && specifier === './data') {
      return next('./data.ts', context);
    }
    if (context.parentURL?.endsWith('/night-bus/data.ts') && specifier.endsWith('.json')) {
      return { ...next(specifier, context), importAttributes: { type: 'json' } };
    }
    return next(specifier, context);
  }});
  let doc;
  try {
    const {buildClientDoc} = await import('../lib/night-bus/client-doc.ts');
    doc = buildClientDoc();
  } finally {
    hook.deregister();
  }
  const client = buildModel(JSON.parse(JSON.stringify(doc)));
  const keys = visits => visits.map(v => v.routeNo + '/' + v.idx).sort();
  for (const hub of client.hubs) {
    for (const query of new Set([hub.name, ...hub.members.flatMap(m => m.names)])) {
      const serverVisits = core.resolveQuery(nb, query, hubs);
      assert.deepEqual(keys(core.resolveQuery(client.nb, query, client.hubs)), keys(serverVisits), query);
    }
  }
});
