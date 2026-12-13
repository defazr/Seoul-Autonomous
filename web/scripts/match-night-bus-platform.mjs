import { haversine } from '../lib/night-bus/core.mjs';
import { PLACES } from './night-bus-platforms.mjs';

// 좌표는 도식 좌표가 아닌 검토된 기준 승강장 기준. 멀어진 ID나 새 ID는 재검토한다.
export const MAX_PLATFORM_DISTANCE_M = 600;
export function platformDistance(place, stop) {
  if (!place || stop.virtual || !place.platforms.includes(stop.arsId + ':' + stop.nodeId)) return Infinity;
  return haversine(place, stop);
}

export function matchPlatform(node, stops) {
  const place = PLACES[node];
  if (!place) return { reason: 'unreviewed-place' };
  const candidates = stops.map(stop => ({ stop, distance: platformDistance(place, stop) }))
    .filter(item => item.distance <= MAX_PLATFORM_DISTANCE_M)
    .sort((a, b) => a.distance - b.distance);
  if (!candidates.length) return { reason: 'no-reviewed-visit-in-direction' };
  const [best, next] = candidates;
  // 동일 승강장 재방문 또는 좌표상 구별할 수 없는 복수 방문은 순서만으로 하나를 정하지 않는다.
  if (next && next.distance - best.distance < 1) return { reason: 'ambiguous-visits' };
  return { stop: best.stop };
}
