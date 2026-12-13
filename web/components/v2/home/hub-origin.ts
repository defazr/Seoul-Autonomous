import { platformChoice, type Model, type Suggestion } from '../../../lib/night-bus/client-model';
import { hubVisits } from '../../../lib/night-bus/core.mjs';

/** Resolve an exact boarding platform only. Never fall back to a stop name or a nearby hub. */
export function hubOrigin(model: Model, exposed: readonly string[], arsId: string): Suggestion | undefined {
  if (!/^\d{5}$/.test(arsId)) return;
  const hubs = model.hubs.filter(h => exposed.includes(h.slug) && h.ars.includes(arsId));
  const visits = model.nb.byArs.get(arsId);
  if (hubs.length !== 1 || !visits?.length) return;

  // Every visit at this number must still match a reviewed node, coordinate and direction.
  const reviewed = hubVisits(model.nb, hubs[0]);
  if (!visits.every(v => reviewed.some(r => r.routeNo === v.routeNo && r.idx === v.idx))) return;
  const first = visits[0];
  const stop = model.nb.routeByNo.get(first.routeNo)?.stops[first.idx];
  if (!stop || stop.virtual || stop.arsId !== arsId) return;
  const choice = platformChoice(model, stop);
  if (choice.platform && model.platforms.get(choice.platform)?.length === visits.length) return choice;
}
