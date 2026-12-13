/**
 * 홈 질문 카드용 클라이언트 모델 (R3A §12 V3). 서버가 만든 압축 문서(/api/night-bus/client · ≈95KB) 를 펼쳐
 * core.mjs 와 같은 계산원으로 탐색한다 — 서버 페이지와 답이 같다. 네트워크 호출은 문서 1회뿐.
 */
import { loadNightBus, resolveQuery, findJourney, countStops, haversine, hubVisits, normName, choOf, isCho, legContinuity } from './core.mjs';

import type { HubMember } from './data';

export type CompactStop = [seq: number, arsId: string, nameKo: string, lat: number, lon: number, nodeId: string];
export type CompactOfficial = { ends: [string, string]; firstBus: string; lastBus: string; headway: string; vehicles: number; distanceKm: number; asOf: string };
export type CompactRoute = { no: string; color: string | null; official: CompactOfficial; stops: CompactStop[] };
export type CompactHub = { members: HubMember[]; slug: string; nameKo: string; nameEn: string; routes: string[]; ars: string[]; lat: number; lon: number };
type NameSnapshot = { nameKo: string; snapshot: string; lat: number; lon: number };
export type StopNameHistory = NameSnapshot & { nodeId: string; arsId: string; checkedOn: string; previous: NameSnapshot[] };
export type ClientDoc = { v: string; meta: { stopsSnapshot: string; scheduleRevisedOn: string }; routes: CompactRoute[]; hubs: CompactHub[]; searchPlaces?: HubMember[]; stopHistory?: StopNameHistory[] };

type Visit = { routeNo: string; idx: number };
type NbStop = { nodeId: string; seq: number; arsId: string; nameKo: string; lat: number; lon: number; idx: number; virtual: boolean };
type NbRoute = { no: string; color: string | null; official: CompactOfficial; stops: NbStop[]; ends: [string, string]; turnaround: { index: number }; dirs: { key: string; toward: string; label: string }[] };
type Nb = { visitGroup: Map<string, number>; routes: NbRoute[]; routeByNo: Map<string, NbRoute>; byName: Map<string, Visit[]>; byArs: Map<string, Visit[]> };

export type ModelHub = { members: HubMember[]; name: string; ars: string[]; slug: string; nameEn: string; routes: string[] };
type AliasPlace = { keys: string[]; suggestion: Suggestion; visits: Visit[] };
type FormerLabel = { name: string; stop: NbStop };
export type Model = { nb: Nb; doc: ClientDoc; names: string[]; hubs: ModelHub[]; aliases: AliasPlace[]; platforms: Map<string, Visit[]>; former: Map<string, FormerLabel[]> };

// Link only reviewed observations of a stable node, never an ARS or a geographic neighbour on its own.
function indexFormerLabels(nb: Nb, doc: ClientDoc) {
  const former = new Map<string, FormerLabel[]>();
  if (doc.stopHistory === undefined) return former;
  if (!Array.isArray(doc.stopHistory)) throw Error('Invalid stop history');
  if (!doc.stopHistory.length) return former;
  const nodes = new Map<string, NbStop[]>();
  for (const route of nb.routes) for (const s of route.stops) {
    if (!s.virtual) nodes.set(s.nodeId, [...(nodes.get(s.nodeId) ?? []), s]);
  }
  const seen = new Set<string>();
  const day = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value))
    && new Date(value).toISOString().slice(0,10) === value;
  for (const h of doc.stopHistory) {
    const visits = nodes.get(h.nodeId);
    if (!visits?.length || seen.has(h.nodeId) || !/^\d{5}$/.test(h.arsId)
      || visits.some(s => s.nameKo !== h.nameKo || s.arsId !== h.arsId || s.lat !== h.lat || s.lon !== h.lon)
      || !day(h.snapshot) || !day(h.checkedOn) || h.snapshot !== doc.meta.stopsSnapshot || h.checkedOn < h.snapshot
      || !Array.isArray(h.previous) || !h.previous.length) throw Error('Stale stop history for ' + h.nodeId);
    seen.add(h.nodeId);
    let last = '';
    for (const row of h.previous) {
      const key = normName(row.nameKo);
      if (!day(row.snapshot) || last >= row.snapshot || row.snapshot >= h.snapshot
        || typeof row.nameKo !== 'string' || !key || /[(（]\s*가상/.test(row.nameKo)
        || !Number.isFinite(row.lat) || !Number.isFinite(row.lon) || Math.abs(row.lat) > 90 || Math.abs(row.lon) > 180) {
        throw Error('Invalid stop history for ' + h.nodeId);
      }
      last = row.snapshot;
      if (key === normName(h.nameKo)) continue;
      const list = former.get(key) ?? [];
      if (!list.some(item => item.stop.nodeId === h.nodeId)) list.push({name:row.nameKo,stop:visits[0]});
      former.set(key, list);
    }
  }
  return former;
}

// Search spellings identify a reviewed place. They never replace the Korean stop label.
const SPELLINGS: Record<string, string[]> = {
  '홍대입구역': ['Hongdae', 'Hongik University', 'Hongik Univ'],
  '서울대입구역': ['Seoul National University', 'Seoul Natl Univ'],
  '교대역': ['Gyodae', 'Seoul National University of Education'],
  '건대입구역': ['Konkuk University', 'Kondae'],
  '종각역': ['Jonggak', 'Jongno 2-ga'],
  '종로5가·광장시장': ['Jongno 5-ga', 'Gwangjang Market'],
  '삼성역': ['Samseong'], '선릉역': ['Seolleung'], '시청역': ['City Hall'],
  '을지로입구역': ['Euljiro 1-ga', 'Euljiro 1(il)-ga', 'Euljiro-ipgu'],
  '신사역': ['Sinsa'], '논현역': ['Nonhyeon'], '잠실역': ['Jamsil'],
};
const latinKey = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '');
const englishQuery = (value: string) => /^[a-z0-9\s.'’()&·,-]+$/i.test(value) && /[a-z]/i.test(value);

function indexAliases(nb: Nb, hubs: ModelHub[], extra: HubMember[]) {
  const places: AliasPlace[] = [];
  function add(placeId: string, name: string, keys: string[], visits: Visit[], hub?: ModelHub) {
    if (!visits.length) return;
    const spellings = new Set(keys.flatMap(k => /\s+station$/i.test(k) ? [k] : [k, k + ' Station']).map(latinKey));
    const routes = [...new Set(visits.map(v => v.routeNo))].sort();
    const suggestion: Suggestion = hub
      ? { placeId, name, kind: 'hub', slug: hub.slug, nameEn: hub.nameEn, routes }
      : { placeId, name, kind: 'stop', searchAlias: keys[0], routes };
    places.push({ keys: [...spellings], suggestion, visits });
  }
  for (const hub of hubs) {
    const single = hub.members.length === 1;
    const wholeKeys = single ? [hub.nameEn, ...(SPELLINGS[hub.members[0].node] ?? [])] : [hub.nameEn];
    add(`hub:${hub.slug}`, hub.name, wholeKeys, hubVisits(nb, hub), hub);
    if (!single) for (const m of hub.members) add(`member:${hub.slug}:${m.node}`, m.node, SPELLINGS[m.node] ?? [], hubVisits(nb, hub, [m]));
  }
  for (const member of extra) {
    add(`place:${member.node}`, member.node, SPELLINGS[member.node] ?? [], hubVisits(nb, {members:[member]}));
  }
  return places;
}

function englishMatches(model: Model, query: string) {
  const key = latinKey(query);
  const exact = model.aliases.filter(p => p.keys.includes(key));
  if (exact.length || key.length < 2) return exact;
  return model.aliases.filter(p => p.keys.some(k => k.startsWith(key)));
}

function isClientDoc(x: unknown): x is ClientDoc {
  const d = x as Partial<ClientDoc> | null;
  return !!d && typeof d === 'object' && Array.isArray(d.routes) && d.routes.length > 0 && Array.isArray(d.hubs) && !!d.meta && typeof d.meta.stopsSnapshot === 'string'
    && d.hubs.every(h => Array.isArray(h.members))
    && d.routes.every((r) => typeof r?.no === 'string' && Array.isArray(r.stops) && r.stops.every(s => typeof s[5] === 'string' && s[5].length > 0) && !!r.official && typeof r.official.firstBus === 'string');
}

export function buildModel(input: unknown): Model {
  if (!isClientDoc(input)) throw new Error('night-bus client doc: unexpected shape');
  const doc = input;
  const full = {
    routes: doc.routes.map((r) => ({
      no: r.no, id: r.no.toLowerCase(), busRouteId: '', category: 'owl', color: r.color, stopCount: r.stops.length, official: r.official,
      stops: r.stops.map(([seq, arsId, nameKo, lat, lon, nodeId]) => ({ seq, arsId, nodeId, nameKo, lat, lon })),
    })),
  };
  const nb = loadNightBus(full) as unknown as Nb;
  const names = [...new Set(doc.routes.flatMap((r) => r.stops.map((s) => s[2])))].filter((n) => !/[(（]\s*가상/.test(n)).sort((a, b) => a.localeCompare(b, 'ko'));
  const hubs = doc.hubs.map((h) => ({ members: h.members ?? [], name: h.nameKo, ars: h.ars, slug: h.slug, nameEn: h.nameEn, routes: h.routes }));
  const platforms = new Map<string, Visit[]>();
  for (const route of nb.routes) for (const stop of route.stops) {
    if (stop.virtual) continue;
    const id = platformId(stop);
    const visits = platforms.get(id) ?? [];
    visits.push({routeNo: route.no, idx: stop.idx});
    platforms.set(id, visits);
  }
  return { nb, doc, names, hubs, platforms, former: indexFormerLabels(nb, doc), aliases: indexAliases(nb, hubs, doc.searchPlaces ?? []) };
}

export function routesAtName(model: Model, name: string): string[] {
  return [...new Set((model.nb.byName.get(normName(name)) ?? []).map((v) => v.routeNo))].sort();
}

export type Suggestion = { placeId?: string; platform?: string; arsId?: string; detail?: string; nodeId?: string; name: string; kind: 'hub' | 'stop'; routes: string[]; slug?: string; nameEn?: string; searchAlias?: string; formerName?: string };
function matchesSelection(input: Suggestion, canonical: Suggestion) {
  return input.kind === canonical.kind && input.name === canonical.name
    && input.arsId === canonical.arsId && input.nodeId === canonical.nodeId
    && input.slug === canonical.slug && input.nameEn === canonical.nameEn && input.searchAlias === canonical.searchAlias
    && Array.isArray(input.routes) && input.routes.length === canonical.routes.length
    && input.routes.every((route, index) => route === canonical.routes[index]);
}

const copySuggestion = (s: Suggestion): Suggestion => ({ ...s, routes: [...s.routes] });
const platformDetail = (stop: NbStop) => `${stop.nodeId} · ${stop.lat}, ${stop.lon}`;

function platformId(s: NbStop) {
  return JSON.stringify([s.nodeId, s.arsId, s.lat, s.lon]);
}

export function platformChoice(model: Model, stop: NbStop): Suggestion {
  const platform = platformId(stop);
  return { name: stop.nameKo, kind: 'stop', platform, arsId: stop.arsId, nodeId: stop.nodeId,
    routes: [...new Set(model.platforms.get(platform)?.map(v => v.routeNo))].sort() };
}

/** Derive directions from the same route profiles used for planning. Old records never supply a direction. */
export function platformDirections(model: Model, choice: Suggestion) {
  const rows = new Map<string, {route: string; toward: string | null}>();
  for (const {routeNo,idx} of model.platforms.get(choice.platform ?? '') ?? []) {
    const route = model.nb.routeByNo.get(routeNo)!;
    const toward = idx === route.stops.length - 1 || legContinuity(route,idx,idx + 1) === 'unknown-direction'
      ? null : route.dirs[idx < route.turnaround.index ? 0 : 1].toward;
    rows.set(JSON.stringify([routeNo,toward]), {route:routeNo,toward});
  }
  return [...rows.values()];
}

function platformChoices(model: Model, name: string, separatedOnly = false): Suggestion[] {
  const key = normName(name);
  const visits = (/^\d{5}$/.test(key) ? model.nb.byArs : model.nb.byName).get(key) ?? [];
  if (separatedOnly && new Set(visits.map(v => model.nb.visitGroup.get(v.routeNo + ':' + v.idx))).size <= 1) return [];
  const choices = new Map<string, Suggestion>();
  for (const {name:formerName,stop} of model.former.get(key) ?? []) {
    choices.set(platformId(stop), {...platformChoice(model,stop), formerName});
  }
  for (const v of visits) {
    const stop = model.nb.routeByNo.get(v.routeNo)!.stops[v.idx];
    choices.set(platformId(stop), platformChoice(model, stop));
  }
  const candidates = [...choices.values()];
  for (const candidate of candidates) {
    if (candidates.some(other => other !== candidate && other.arsId === candidate.arsId)) {
      const visit = model.platforms.get(candidate.platform!)![0];
      const stop = model.nb.routeByNo.get(visit.routeNo)!.stops[visit.idx];
      candidate.detail = platformDetail(stop);
    }
  }
  return candidates;
}

// The official platform name can normalize to the spelling of a distinct reviewed district.
// An exact district label keeps the district search; a historical spelling still needs a choice.
function exactDistrict(model: Model, query: string) {
  const text = query.trim();
  if (model.former.get(normName(query))?.some(x => x.name === text)) return undefined;
  return model.aliases.find(p => p.suggestion.kind === 'hub' && p.suggestion.name === text);
}

/** 입력 → 추천 목록. 허브 → 이름 앞부분 일치 → 포함 순. 초성 입력 지원. */
export function suggest(model: Model, q: string, limit = 8): Suggestion[] {
  const k = normName(q);
  if (!k) return [];
  if (englishQuery(q)) return englishMatches(model, q).slice(0, limit).map(p => copySuggestion(p.suggestion));
  if (model.former.has(k)) {
    const district = exactDistrict(model,q);
    const choices = platformChoices(model,k);
    return district ? [copySuggestion(district.suggestion), ...choices] : choices;
  }
  if (/^\d{5}$/.test(k)) return platformChoices(model,k);
  const starts = (name: string) => { const nk = normName(name); return isCho(k) ? choOf(nk).startsWith(k) : nk.startsWith(k); };
  const contains = (name: string) => { const nk = normName(name); return isCho(k) ? choOf(nk).includes(k) : nk.includes(k); };
  const out: Suggestion[] = []; const seen = new Set<string>();
  for (const member of model.doc.searchPlaces ?? []) {
    const place = model.aliases.find(p => p.suggestion.name === member.node);
    if (place && starts(member.node)) { out.push(place.suggestion); seen.add(normName(member.node)); }
  }
  for (const h of model.hubs) for (const m of h.members) {
    if (h.members.length < 2 || !m.names.some(n => normName(n) === k)) continue;
    const place = model.aliases.find(p => p.suggestion.placeId === `member:${h.slug}:${m.node}`);
    if (place) out.push(place.suggestion);
    seen.add(normName(m.node));
  }
  for (const h of model.hubs) if (starts(h.name) || h.name.split('·').some(starts)) {
    const place = model.aliases.find(p => p.suggestion.slug === h.slug);
    if (place) out.push(place.suggestion);
    seen.add(normName(h.name));
  }
  for (const pass of [starts, contains]) {
    for (const key of model.former.keys()) {
      if (out.length >= limit) break;
      if (seen.has(key) || !pass(key)) continue;
      seen.add(key);
      out.push(...platformChoices(model, key));
    }
    for (const n of model.names) {
      if (out.length >= limit) break;
      const nk = normName(n); if (seen.has(nk) || !pass(n)) continue;
      seen.add(nk);
      out.push(...platformChoices(model, n));
    }
  }
  return out.filter((s,i) => !s.platform || out.findIndex(x => x.platform === s.platform) === i).slice(0, limit).map(copySuggestion);
}

export type NearestStop = { name: string; arsId: string; dist: number; selection: Suggestion; lat: number; lon: number };

export function nearestStop(model: Model, lat: number, lon: number): NearestStop | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  let best: NearestStop | null = null;
  for (const r of model.nb.routes) for (const s of r.stops) {
    if (s.virtual) continue;
    const d = haversine({ lat, lon }, s);
    if (!best || d < best.dist) best = { name: s.nameKo, arsId: s.arsId, dist: d, selection: platformChoice(model, s), lat, lon };
  }
  return best;
}

type Continuity = 'same-direction' | 'crosses-turnaround' | 'unknown-direction';
export type Leg = { continuity: Continuity; no: string; color: string | null; toward: string; board: { name: string; arsId: string; nodeId: string; lat: number; lon: number; idx: number }; alight: { name: string; arsId: string; nodeId: string }; stops: number; official: CompactOfficial };
export type Journey =
  | { type: 'ambiguous'; from: Suggestion[]; to: Suggestion[] }
  | { type: 'unknown'; from: boolean; to: boolean }
  | { type: 'same' }
  | { type: 'none' }
  | { type: 'direct'; legs: [Leg]; stops: number }
  | { type: 'transfer'; legs: [Leg, Leg]; stops: number };

/** 직통 → 물리 그룹 기준 1회 환승 (core.findJourney). 결과는 화면용으로 정규화. */
export function plan(model: Model, fromQ: string | Suggestion, toQ: string | Suggestion): Journey {
  const { nb, hubs } = model;
  const resolve = (input: string | Suggestion): { visits: Visit[]; choices: Suggestion[] } => {
    if (typeof input !== 'string') {
      let visits: Visit[] = [];
      if (input.platform !== undefined && input.placeId === undefined) {
        const matches = model.platforms.get(input.platform) ?? [];
        const stop = matches.map(v => nb.routeByNo.get(v.routeNo)!.stops[v.idx]).find(s => s.nameKo === input.name);
        if (stop && matchesSelection(input, platformChoice(model, stop))
          && (input.formerName === undefined || model.former.get(normName(input.formerName))?.some(item =>
            item.name === input.formerName && item.stop.nodeId === stop.nodeId))
          && (input.detail === undefined || input.detail === platformDetail(stop))) visits = matches;
      } else if (input.platform === undefined && input.placeId !== undefined) {
        const place = model.aliases.find(p => p.suggestion.placeId === input.placeId);
        if (place && matchesSelection(input, place.suggestion) && input.detail === undefined && input.formerName === undefined) visits = place.visits;
      }
      return { visits, choices: [] };
    }
    const query = input;
    if (englishQuery(query)) {
      const matches = englishMatches(model, query);
      return matches.length === 1 ? { visits: matches[0].visits, choices: [] }
        : { visits: [], choices: matches.slice(0, 8).map(p => copySuggestion(p.suggestion)) };
    }
    const k = normName(query);
    // A former label may still be current across the road or at a reviewed hub.
    // Never resolve that text through the ordinary catchment/grouping logic.
    if (model.former.has(k)) {
      const district = exactDistrict(model,query);
      return district ? {visits:district.visits, choices:[]} : {visits:[], choices:platformChoices(model,k)};
    }
    if (/^\d{5}$/.test(k)) {
      const choices = platformChoices(model,k);
      return choices.length === 1 ? resolve(choices[0]) : {visits:[],choices};
    }
    const registered = model.doc.searchPlaces ?? [];
    const place = registered.find(m => m.names.some(n => normName(n) === k));
    if (place) return { visits: hubVisits(nb, {members:[place]}), choices: [] };
    const reviewed = hubs.some(h => normName(h.name) === k || h.members.some(m => m.names.some(n => normName(n) === k)));
    if (!reviewed) {
      const platforms = platformChoices(model, query, true);
      if (platforms.length) return { visits: [], choices: platforms };
    }
    if (!reviewed && !nb.byName.has(k)) {
      const choices = suggest(model, query);
      if (choices.length !== 1 || choices[0].formerName) return { visits: [], choices };
      return resolve(choices[0]);
    }
    return { visits: resolveQuery(nb,query,hubs), choices: [] };
  };
  const origin = resolve(fromQ), destination = resolve(toQ);
  if (origin.choices.length || destination.choices.length) return { type:'ambiguous', from:origin.choices, to:destination.choices };
  const oV = origin.visits, dV = destination.visits;
  if (!oV.length || !dV.length) return { type: 'unknown', from: !oV.length, to: !dV.length };
  // 같은 곳: 이름이 같거나, 같은 허브의 다른 별칭(종로2가 ↔ 종각)이거나, 해석된 방문 집합이 같을 때
  const key = (v: Visit[]) => v.map((x) => `${x.routeNo}:${x.idx}`).sort().join('|');
  if (key(oV) === key(dV)) return { type: 'same' };
  const j = findJourney(nb, oV, dV) as { type: string; routeNo?: string; board?: number; alight?: number; continuity?: Continuity; legs?: { routeNo: string; board: number; alight: number; continuity: Continuity }[] };
  const leg = (routeNo: string, board: number, alight: number, continuity: Continuity): Leg => {
    const r = nb.routeByNo.get(routeNo)!; const b = r.stops[board], a = r.stops[alight];
    const d = board < r.turnaround.index ? r.dirs[0] : r.dirs[1];
    return { continuity, no: r.no, color: r.color, toward: d.toward, board: { name: b.nameKo, arsId: b.arsId, nodeId: b.nodeId, lat: b.lat, lon: b.lon, idx: board }, alight: { name: a.nameKo, arsId: a.arsId, nodeId: a.nodeId }, stops: countStops(r, board, alight), official: r.official };
  };
  if (j.type === 'direct') { const l = leg(j.routeNo!, j.board!, j.alight!, j.continuity!); return { type: 'direct', legs: [l], stops: l.stops }; }
  if (j.type === 'transfer' && j.legs?.length === 2) {
    const a = leg(j.legs[0].routeNo, j.legs[0].board, j.legs[0].alight, j.legs[0].continuity), b = leg(j.legs[1].routeNo, j.legs[1].board, j.legs[1].alight, j.legs[1].continuity);
    return { type: 'transfer', legs: [a, b], stops: a.stops + b.stops };
  }
  return { type: 'none' };
}
