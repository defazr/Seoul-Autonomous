import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadNightBus, toward, haversine, resolveQuery } from '../lib/night-bus/core.mjs';

const read = name => JSON.parse(readFileSync(new URL('../data/' + name, import.meta.url), 'utf8'));
const source = read('night-bus-routes.json');
const model = loadNightBus(source);
const generated = read('night-bus-schematic-anchors.json');
const hubs = read('night-bus-hubs.json').hubs;
const anchor = (no, dir, node) => generated.anchors[no][dir].find(a => a.node === node);
const seoul = { lat: 37.5554, lon: 126.9727 };

test('서울역 maps to a local, direction-specific platform on the stored visit list', () => {
  for (const [no, key, ids] of [
    ['N15','out',['02004']], ['N15','in',['02007']],
    ['N16','out',['02103']], ['N16','in',['02005','02105']],
    ['N75','out',['02004']], ['N75','in',['02007']], ['N30','in',['02005']],
  ]) {
    const a = anchor(no,key,'서울역');
    assert.ok(ids.includes(a?.arsId), no + '/' + key + ' ' + a?.arsId);
    const visit = model.routeByNo.get(no).dirs.find(d => d.key === key).stops.find(s => s.idx === a.idx);
    assert.equal(visit.arsId, a.arsId);
    assert.ok(haversine(visit,seoul) < 400);
  }
});

test('목동역 and 왕십리역 cannot inherit a similar-sounding stop', () => {
  assert.match(anchor('N62','in','목동역').nameKo, /^목동역/);
  assert.equal(anchor('N73','in','왕십리역').nameKo, '왕십리역');
});

test('서울역 and 동대문역 hubs contain reviewed station platforms', () => {
  const hub = hubs.find(h => h.slug === 'seoul-station');
  assert.ok(hub.ars.includes('02007') && hub.ars.includes('02103'));
  assert.ok(!hubs.find(h => h.slug === 'dongdaemun-station').ars.includes('01044'));
});

test('N73 labels both 홍대입구역 boarding platforms by the downstream terminal', () => {
  const r = model.routeByNo.get('N73');
  for (const [arsId, end] of [['14016','구산동'], ['14015','장지동']]) {
    assert.equal(toward(r,r.stops.find(s => s.arsId === arsId).idx), end);
  }
});

test('permuting the official endpoint listing does not reverse a physical direction', () => {
  const r = source.routes.find(r => r.no === 'N15');
  const swapped = { ...r, official: { ...r.official, ends: [...r.official.ends].reverse() } };
  const testRoute = loadNightBus({routes:[swapped]}).routes[0];
  assert.equal(toward(testRoute,0), '사당역');
});

test('a new unreviewed official endpoint never becomes an inferred direction', () => {
  const r = source.routes.find(r => r.no === 'N73');
  const changed = { ...r, official: { ...r.official, ends: ['새기점','새종점'] } };
  assert.equal(toward(loadNightBus({routes:[changed]}).routes[0],0), '확인 필요');
});

test('the two 선진운수종점 platforms on N73 straddle the return journey', () => {
  const r = model.routeByNo.get('N73');
  for (const [id,end] of [['12143','구산동'],['12148','장지동']]) {
    assert.equal(toward(r,r.stops.find(s => s.arsId === id).idx),end);
  }
});

test('ambiguous repetitions, absent and moved platforms stay unmatched', async () => {
  const { matchPlatform } = await import('./match-night-bus-platform.mjs');
  const r = model.routeByNo.get('N15');
  const s = r.stops.find(s => s.arsId === '02004');
  assert.equal(matchPlatform('서울역',[s,{ ...s, idx: s.idx+1 }]).reason, 'ambiguous-visits');
  for (const invalid of [{...s, nameKo:'서울역', arsId:'99999'}, {...s, nodeId:'999999999'}, {...s,lat:37.7}, {...s,virtual:true}]) {
    assert.equal(matchPlatform('서울역',[invalid]).stop, undefined);
  }
  assert.equal(matchPlatform('구의역',r.stops).stop, undefined);
});
test('an exact namesake outside a reviewed hub does not become a boarding platform', () => {
  const hub = hubs.find(h => h.slug === 'seoul-station');
  const nb = {...model, byName: new Map([['서울역', [{routeNo:'N99',idx:0}]]])};
  const visits = resolveQuery(nb,'서울역',[hub]);
  assert.ok(visits.some(v => v.routeNo === 'N15'));
  assert.ok(!visits.some(v => v.routeNo === 'N99'));
  assert.deepEqual(resolveQuery(nb,'서울역',[{...hub,members:[]}]), []);
});
