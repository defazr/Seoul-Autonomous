import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadNightBus, legContinuity, toward } from '../lib/night-bus/core.mjs';
import { routeSearch, kakaoMapLink, naverMapLink, needsPinReview } from '../lib/v2/map-links.ts';

test('unknown routes cannot inherit the other A21 or an unchecked provider ID', () => {
  for (const [id,name] of [['simya-a21','심야A21'],['sangam-a21','상암A21'],['cheongwadae-a01','청와대A01'],['cheonggye-a01','동작A01'],['new','A21']]) assert.equal(routeSearch(id,name), undefined);
  assert.equal(new URL(routeSearch('cheonggye-a01','청계A01')).searchParams.get('q'), '청계A01');
});
test('map links preserve padded ARS, escape separators and do not guess with invalid data', () => {
  assert.equal(naverMapLink('역','01037').split('/').at(-1), '01037');
  assert.equal(naverMapLink('역','1037'), undefined);
  assert.equal(naverMapLink('강남역','22012'), undefined);
  assert.ok(needsPinReview('23198'));
  assert.ok(!needsPinReview('01037'));
  assert.equal(kakaoMapLink('역',127,37), undefined);
  assert.equal(kakaoMapLink('역',NaN,127), undefined);
  assert.ok(kakaoMapLink('가,나/다',37,127).endsWith('%EA%B0%80%2C%EB%82%98%2F%EB%8B%A4,37,127'));
});
test('N64 keeps 23365 and 22303 on the Yeomgok leg and warns before crossing', () => {
  const nb=loadNightBus(JSON.parse(readFileSync(new URL('../data/night-bus-routes.json',import.meta.url))));
  const r=nb.routeByNo.get('N64');
  for (const ars of ['23365','22303']) {
    const i=r.stops.findIndex(s=>s.arsId===ars);
    assert.equal(toward(r,i),'염곡동');
    assert.equal(legContinuity(r,i,90),'crosses-turnaround');
  }
  assert.equal(r.stops[r.turnaround.index].arsId,'22378');
  assert.equal(toward(r,r.turnaround.index+1),'개화동');
});
