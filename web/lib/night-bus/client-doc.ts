/** 서버: SSoT → 홈 질문 카드용 압축 문서. 가상 정류소 포함(서버 모델과 반환점 계산이 같도록) · 좌표 5자리. */
import { compactCoordinate } from './coordinates.mjs';
import { clientDataVersion } from './client-version.mjs';
import { ANCHORS, getNightBus, HUBS, NIGHT_META } from './data';
import type { ClientDoc, CompactStop, StopNameHistory } from './client-model';

export function buildClientDoc(): ClientDoc {
  const nb = getNightBus();
  // The stops release, not an incoming proposal, determines which reviewed labels are searchable.
  const source: typeof NIGHT_META.stopsSource & {approvedNameHistory?: StopNameHistory[]} = NIGHT_META.stopsSource;
  const routes = nb.routes.filter((r) => r.category === 'owl' && r.official).map((r) => {
    const o = r.official!;
    return {
      no: r.no, color: r.color,
      official: { ends: o.ends, firstBus: o.firstBus, lastBus: o.lastBus, headway: o.headway, vehicles: o.vehicles, distanceKm: o.distanceKm, asOf: o.asOf },
      stops: r.stops.map((s): CompactStop => [s.seq, s.arsId, s.nameKo, compactCoordinate(s.lat), compactCoordinate(s.lon), s.nodeId]),
    };
  });
  // Jamsil is a reviewed schematic station outside the editorial hub list.
  const jamsilVisits = Object.entries(ANCHORS).flatMap(([routeNo, directions]) =>
    (['out', 'in'] as const).flatMap(dir => directions[dir]
      .filter(anchor => anchor.node === '잠실역')
      .map(anchor => ({ ...anchor, routeNo, dir }))));
  const content = {
    stopHistory: source.approvedNameHistory ?? [],
    searchPlaces: [{ node: '잠실역', names: ['잠실역'], visits: jamsilVisits }],
    meta: { stopsSnapshot: NIGHT_META.stopsSource.snapshot, scheduleRevisedOn: NIGHT_META.scheduleSource.revisedOn, originReview: NIGHT_META.originReview },
    routes,
    hubs: HUBS.map((h) => ({ slug: h.slug, nameKo: h.nameKo, nameEn: h.nameEn, members: h.members, routes: h.routes, ars: h.ars, lat: h.lat, lon: h.lon })),
  };
  return { v: clientDataVersion(content), ...content };
}
