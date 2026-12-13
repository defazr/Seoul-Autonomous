import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import { loadNightBus } from '../lib/night-bus/core.mjs';
import { n31GuideStops } from '../components/night-bus/n31-guide-stops.mjs';
const doc = JSON.parse(fs.readFileSync(new URL('../data/night-bus-routes.json', import.meta.url), 'utf8'));
const route = loadNightBus(doc).routeByNo.get('N31');
test('N31 guide pairs the six reviewed platforms and preserves Gangnam to Jamsil order', () => {
  const stops = n31GuideStops(route);
  assert.equal(stops.size, 6);
  assert.equal(stops.get('23287').nameKo, '강남역1번출구.역삼세무서');
  assert.ok(stops.get('23287').idx < stops.get('24146').idx);
  assert.ok(stops.get('24146').idx >= route.turnaround.index);
});
test('N31 guide withholds boarding instructions when turnaround validation fails', () => {
  assert.equal(n31GuideStops({ ...route, turnaround: { ...route.turnaround, reliable: false } }), null);
});
test('a reused number, moved platform or different visit cannot inherit N31 guide directions', () => {
  for (const mutation of [{ nodeId: 'unreviewed' }, { lat: 37.0 }, { seq: 400 }]) {
    const changed = structuredClone(route);
    Object.assign(changed.stops.find(s => s.arsId === '23287'), mutation);
    assert.equal(n31GuideStops(changed), null);
  }
});
test('a reviewed stop missing from its direction cannot retain a boarding instruction', () => {
  const changed = structuredClone(route);
  changed.dirs.find(d => d.key === 'in').stops = changed.dirs.find(d => d.key === 'in').stops.filter(s => s.arsId !== '23287');
  assert.equal(n31GuideStops(changed), null);
});
