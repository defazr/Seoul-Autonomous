import { compactCoordinate } from '../../lib/night-bus/coordinates.mjs';

export const N31_GUIDE_VISITS = [
  { arsId: '23284', nodeId: '122000181', seq: 41, dir: 'out', lat: 37.49881, lon: 127.029558 },
  { arsId: '23287', nodeId: '122000184', seq: 108, dir: 'in', lat: 37.4982975, lon: 127.0290968 },
  { arsId: '24138', nodeId: '123000049', seq: 28, dir: 'out', lat: 37.512951, lon: 127.097765 },
  { arsId: '24146', nodeId: '123000057', seq: 120, dir: 'in', lat: 37.5124116, lon: 127.0981962 },
  { arsId: '01013', nodeId: '100000388', seq: 58, dir: 'out', lat: 37.57017, lon: 126.984991 },
  { arsId: '01014', nodeId: '100000389', seq: 92, dir: 'in', lat: 37.570238, lon: 126.986536 },
];

export function n31GuideStops(route) {
  if (route.no !== 'N31' || !route.turnaround?.reliable) return null;
  const result = new Map();
  for (const expected of N31_GUIDE_VISITS) {
    const matches = route.stops.filter(s => s.arsId === expected.arsId && !s.virtual);
    if (matches.length !== 1) return null;
    const stop = matches[0];
    if (stop.nodeId !== expected.nodeId || stop.seq !== expected.seq ||
        compactCoordinate(stop.lat) !== compactCoordinate(expected.lat) ||
        compactCoordinate(stop.lon) !== compactCoordinate(expected.lon)) return null;
    const direction = route.dirs.find(d => d.key === expected.dir);
    if (!direction?.stops.some(s => s.idx === stop.idx && s.seq === stop.seq && s.nodeId === stop.nodeId && s.arsId === stop.arsId)) return null;
    result.set(stop.arsId, stop);
  }
  return result;
}

// Seoul OA-1095, 2026-11-02. Only this section depends on these two stretches.
const itaewonVisits = [
  [50, '03190', '102000096', '이태원역1번출구.해밀턴호텔', 37.534552, 126.993043],
  [51, '03188', '102000094', '용산구청.이태원시장', 37.534375, 126.99046],
  [100, '03191', '102000097', '이태원역4번출구.해밀턴호텔', 37.534355, 126.993431],
  [101, '03193', '102000099', '이태원119안전센터', 37.534582, 126.996812],
  [102, '03195', '102000101', '한남동주민센터', 37.537013, 127.000807],
  [103, '03197', '102000103', '한강진역.블루스퀘어', 37.54093, 127.002023],
  [104, '03165', '102000071', '순천향대학병원.한남오거리', 37.5354907, 127.005729],
  [105, '22015', '121000015', '신사역.푸른저축은행', 37.514137, 127.0200637],
  [106, '22013', '121000013', '논현역', 37.5072265, 127.0230319],
  [107, '22011', '121000011', '지하철2호선강남역', 37.5017958, 127.0257426],
  [108, '23287', '122000184', '강남역1번출구.역삼세무서', 37.4982975, 127.0290968],
];

export function hasItaewonLeg(route) {
  if (route.no !== 'N31' || route.busRouteId !== '104000011' || !route.turnaround?.reliable) return false;
  return itaewonVisits.every(([seq, ars, node, name, lat, lon]) => {
    const stop = route.stops[seq - 1];
    if (!stop || stop.virtual || stop.seq !== seq || stop.arsId !== ars || stop.nodeId !== node ||
        stop.nameKo !== name || stop.lat !== lat || stop.lon !== lon) return false;
    const [key, toward] = seq <= 51 ? ['out', '정릉동'] : ['in', '강일동'];
    return route.dirs.some(d => d.key === key && d.toward === toward &&
      d.stops.some(s => s.idx === stop.idx && s.seq === seq && s.nodeId === node && s.arsId === ars));
  });
}
