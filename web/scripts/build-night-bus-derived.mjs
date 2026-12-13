/**
 * R3a-A2 — 파생 등록부 생성기 (재현 가능 · 커밋 대상 JSON 2개).
 *   web/data/night-bus-hubs.json              허브 16 (그룹 병합 규칙 + 슬러그 + 영문명)
 *   web/data/night-bus-schematic-anchors.json 노선도(night-bus-data.ts) 역 노드 ↔ 실제 정류장 매핑 (방면별 · 미매칭은 _meta 에 기록)
 * 사용: cd web && node scripts/build-night-bus-derived.mjs [--r2-data <out.json>]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import vm from 'node:vm';
import { PLACES } from './night-bus-platforms.mjs';
import { matchPlatform, platformDistance, MAX_PLATFORM_DISTANCE_M } from './match-night-bus-platform.mjs';
import { loadNightBus } from '../lib/night-bus/core.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(here, '..', 'data');
const doc = JSON.parse(readFileSync(path.join(DATA, 'night-bus-routes.json'), 'utf8'));
const nb = loadNightBus(doc);

/* ---- 노선도 작도 데이터 (TS · 읽기 전용) 를 수정 없이 평가 ---- */
function readSchematic() {
  let src = readFileSync(path.join(here, '..', 'app', '[locale]', 'night-bus-map', 'night-bus-data.ts'), 'utf8');
  src = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/export const /g, 'const ').replace(/: Record<[^=]*?> =/g, ' =').replace(/ as const/g, '').replace(/ as \[number, number\]/g, '');
  const ctx = {}; vm.runInNewContext(src + ';\nthis.__o={ROUTE_COLORS,NODES,ROUTE_POLY,ROUTE_MEMBER,ROUTE_ORDER,RIVER};', ctx); return ctx.__o;
}
const SC = readSchematic();

/* 도식 앵커와 허브는 동일한 검토 플랫폼 목록을 사용한다. 복합 허브는 구성 지점을 명시한다. */
const HUB_RULES = [
  ['gangnam-station', '강남역', 'Gangnam Station', ['강남역']],
  ['hongdae-entrance', '홍대입구역', 'Hongik Univ. Station', ['홍대입구역']],
  ['sinchon', '신촌', 'Sinchon', ['신촌역']],
  ['dongdaemun-station', '동대문역', 'Dongdaemun Station', ['동대문역']],
  ['jongno-2ga-jonggak', '종로2가·종각', 'Jongno 2-ga · Jonggak', ['종각역']],
  ['seoul-station', '서울역', 'Seoul Station', ['서울역']],
  ['dongdaemun-history-culture-park', '동대문역사문화공원', 'Dongdaemun History & Culture Park', ['동대문역사문화공원역']],
  ['jongno-5ga-gwangjang-market', '종로5가·광장시장', 'Jongno 5-ga · Gwangjang Market', ['종로5가·광장시장']],
  ['city-hall-euljiro', '시청·을지로입구', 'City Hall · Euljiro 1-ga', ['시청역','을지로입구역']],
  ['sinsa-nonhyeon', '신사역·논현역', 'Sinsa · Nonhyeon', ['신사역','논현역']],
  ['samseong-seolleung', '삼성역·선릉역', 'Samseong · Seolleung', ['삼성역','선릉역']],
  ['gyodae-station', '교대역', 'Seoul Nat’l Univ. of Education Station', ['교대역']],
  ['seoul-national-univ-station', '서울대입구역', 'Seoul Nat’l Univ. Station', ['서울대입구역']],
  ['konkuk-univ-station', '건대입구역', 'Konkuk Univ. Station', ['건대입구역']],
  ['hapjeong-station', '합정역', 'Hapjeong Station', ['합정역']],
  ['cheongnyangni-station', '청량리역', 'Cheongnyangni Station', ['청량리역']],
];
const hubs = HUB_RULES.map(([slug, nameKo, nameEn, nodes]) => {
  const platforms = new Map();
  const routes = new Set();
  const members = nodes.map(node => {
    // 병기한 같은 장소와 복수 역을 묶은 허브를 구별한다.
    const aliases = nodes.length === 1 ? nameKo.split('·') : [node.replace(/역$/, '')];
    const names = [...new Set([node, ...aliases])];
    const visits = [];
    for (const route of nb.routes.filter(r => r.category === 'owl' && r.turnaround.reliable)) {
      for (const dir of route.dirs) for (const stop of dir.stops) {
        if (platformDistance(PLACES[node], stop) > MAX_PLATFORM_DISTANCE_M) continue;
        const { idx, seq, arsId, nodeId, lat, lon } = stop;
        visits.push({ routeNo:route.no, dir:dir.key, idx, seq, arsId, nodeId, lat, lon });
        platforms.set(arsId, stop);
        routes.add(route.no);
      }
    }
    return { node, names, visits };
  });
  if (!platforms.size) throw new Error('허브의 검토 정류소가 없음: ' + nameKo);
  const values = [...platforms.values()];
  const center = axis => +(values.reduce((sum, s) => sum + s[axis], 0) / values.length).toFixed(6);
  return { slug, nameKo, nameEn, members, routes: [...routes].sort(), ars: [...platforms.keys()].sort(),
    groups: [...new Set(values.map(s => s.nameKo))], lat: center('lat'), lon: center('lon') };
});
hubs.sort((a,b) => b.routes.length - a.routes.length);
const generatedBy = 'web/scripts/build-night-bus-derived.mjs';
writeFileSync(path.join(DATA, 'night-bus-hubs.json'), JSON.stringify({
  _meta: { generatedBy, rule: '검토 지점의 ARS·nodeId·좌표가 일치하는 올빼미버스 승강장', source: 'night-bus-routes.json' }, hubs,
}, null, 1));

const anchors = {};
const unmatched = [];
const reasons = {};
for (const route of nb.routes) {
  if (!SC.ROUTE_MEMBER[route.no]) continue;
  anchors[route.no] = {};
  for (const dir of route.dirs) {
    const matches = SC.ROUTE_MEMBER[route.no].map(node => ({ node, ...(route.turnaround.reliable ? matchPlatform(node, dir.stops) : { reason: 'unreviewed-direction' }) }));
    const visits = [];
    for (const { node, stop, reason } of matches) {
      const collision = stop && matches.some(m => m.node !== node && m.stop?.idx === stop.idx);
      if (!stop || collision) {
        const key = route.no + '/' + dir.key + ':' + node;
        unmatched.push(key);
        reasons[key] = collision ? 'shared-visit-between-nodes' : reason;
        continue;
      }
      const { idx, seq, arsId, nodeId, nameKo, lat, lon } = stop;
      visits.push({ node, idx, seq, arsId, nodeId, nameKo, lat, lon });
    }
    anchors[route.no][dir.key] = visits.sort((a,b) => a.idx - b.idx);
  }
}
writeFileSync(path.join(DATA, 'night-bus-schematic-anchors.json'), JSON.stringify({
  _meta: { generatedBy, rule: '방면별 방문 순서·검토 승강장 ARS/nodeId·기준 좌표 600m 이내. 미확정은 생략', unmatched, reasons }, anchors,
}, null, 1));

/* ---- 리포트 ---- */
console.log(`hubs ${hubs.length}:`, hubs.map((h) => `${h.nameKo}(${h.routes.length})`).join(' · '));
console.log(`anchors routes ${Object.keys(anchors).length} · unmatched ${unmatched.length}: ${unmatched.join(', ')}`);

/* ---- 옵션: R2 시안 데이터 (template.html 의 __DATA__) ---- */
const i = process.argv.indexOf('--r2-data');
if (i > -1) {
  const owl = nb.routes.filter((r) => r.category === 'owl');
  const out = { asOf: { stops: doc._meta.stopsSource.snapshot, schedule: doc._meta.scheduleSource.revisedOn }, routes: owl.map((r) => ({ no: r.no, id: r.busRouteId, color: r.color, ends: r.ends, first: r.official.firstBus, last: r.official.lastBus, headway: r.official.headway, vehicles: r.official.vehicles, km: r.official.distanceKm, turn: r.turnaround.seq, stops: r.stops.filter((s) => !s.virtual).map((s) => [s.seq, s.arsId, s.nameKo, +s.lat.toFixed(5), +s.lon.toFixed(5)]) })), hubs: hubs.map((h) => ({ name: h.nameKo, routes: h.routes, ars: h.ars, lat: h.lat, lon: h.lon, groups: h.groups })), schematic: { vb: { x: -70, y: -65, w: 2560, h: 1600 }, mvb: { x: 110, y: 17, w: 2200, h: 1436 }, colors: SC.ROUTE_COLORS, order: SC.ROUTE_ORDER, nodes: SC.NODES, poly: SC.ROUTE_POLY, member: SC.ROUTE_MEMBER, river: SC.RIVER } };
  writeFileSync(process.argv[i + 1], JSON.stringify(out)); console.log('r2-data →', process.argv[i + 1]);
}
