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
