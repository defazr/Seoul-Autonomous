'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useLocale } from 'next-intl';
import { buildModel, plan, type ClientDoc, type Journey, type Model, type Suggestion, type NearestStop } from '../../../lib/night-bus/client-model';
import { hhmm, kstMinutes, toMin } from '../night/useNightStatus';
import { hubOrigin } from './hub-origin';

export type OriginLoc = NearestStop;
export type Result = { key: number; journey: Journey; from: string; to: string; at: string; atMin: number; originLoc: OriginLoc | null };
type ModelState = 'idle' | 'loading' | 'ready' | 'error';

type Ctx = {
  from: string; to: string; setFrom: (v: string) => void; setTo: (v: string) => void;
  originLoc: OriginLoc | null;
  linkedArs?: string;
  fromArs?: string;
  toArs?: string;
  select: (field: 'from' | 'to', choice: Suggestion) => void;
  beginLocation: () => () => boolean;
  selectLocation: (value: OriginLoc) => void;
  model: Model | null; modelState: ModelState; ensureModel: () => Promise<Model | null>;
  result: Result | null; search: (from?: string | Suggestion, to?: string | Suggestion) => Promise<void>;
  useAsOrigin: (name: string) => void;
  meta: { stopsSnapshot: string; scheduleRevisedOn: string; originCheckedOn: string };
  exposedRoutes: readonly string[]; exposedHubs: readonly string[];
};

const SearchCtx = createContext<Ctx | null>(null);
export const useSearch = () => { const c = useContext(SearchCtx); if (!c) throw new Error('SearchProvider missing'); return c; };

/** 검토용 고정 시각(?at=HH:MM) 을 포함한 현재 분. */
function nowMinutes(): number {
  if (typeof window !== 'undefined') { const at = new URLSearchParams(window.location.search).get('at'); if (at && /^\d{1,2}:\d{2}$/.test(at)) return toMin(at) % 1440; }
  return kstMinutes();
}

function subscribeToLocation(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
}
function readSearchLink() {
  const params = new URLSearchParams(window.location.search);
  const ids = params.getAll('fromStop');
  if (ids.length) return ids.length === 1 && /^\d{5}$/.test(ids[0]) && !params.has('trip') ? ids[0] : '';
  return params.get('trip') === 'gangnam-jamsil' ? 'guide' : '';
}
const noSearchLink = () => '';

/** 홈 질문 카드 ↔ 결과 무대 ↔ 허브 보드가 공유하는 상태. 데이터(≈95KB) 는 첫 상호작용 또는 유휴 시점에 1회 받는다. */
type ProviderProps = { children: ReactNode; dataUrl: string; meta: Ctx['meta']; exposedRoutes: readonly string[]; exposedHubs: readonly string[] };

export function SearchProvider(props: ProviderProps) {
  const link = useSyncExternalStore(subscribeToLocation, readSearchLink, noSearchLink);
  const locale = useLocale();
  return <SearchSession key={`${locale}:${link}:${props.dataUrl}`} {...props} locale={locale} link={link} />;
}

function SearchSession({ children, dataUrl, meta, exposedRoutes, exposedHubs, locale, link }: ProviderProps & { locale: string; link: string }) {
  const guideTrip = link === 'guide';
  const fromStop = guideTrip ? '' : link;
  const [fromInput, setFromInput] = useState<string | Suggestion>();
  const [toInput, setToInput] = useState<string | Suggestion>();
  const [model, setModel] = useState<Model | null>(null);
  // Explicit input, including an emptied field, always supersedes a delayed deep link.
  const linkedOrigin = useMemo(() => fromInput === undefined && fromStop && model
    ? hubOrigin(model, exposedHubs, fromStop) : undefined, [model, fromStop, exposedHubs, fromInput]);
  const from = typeof fromInput === 'string' ? fromInput : fromInput?.name ?? linkedOrigin?.name ?? (guideTrip ? (locale === 'ko' ? '강남역' : 'Gangnam') : '');
  const to = typeof toInput === 'string' ? toInput : toInput?.name ?? (guideTrip ? (locale === 'ko' ? '잠실역' : 'Jamsil') : '');
  const fromArs = typeof fromInput === 'string' ? undefined : fromInput?.arsId ?? linkedOrigin?.arsId;
  const toArs = typeof toInput === 'string' ? undefined : toInput?.arsId;
  const [originLoc, setOriginLoc] = useState<OriginLoc | null>(null);
  const [modelState, setModelState] = useState<ModelState>('idle');
  const [result, setResult] = useState<Result | null>(null);
  const loading = useRef<Promise<Model | null> | null>(null);
  const keyRef = useRef(0);

  const invalidate = useCallback(() => {
    keyRef.current += 1;
    setResult(null);
  }, []);
  const chosen = useRef<{from?: Suggestion; to?: Suggestion}>({});
  const locationVersion = useRef(0);
  const beginLocation = useCallback(() => {
    const version = ++locationVersion.current;
    return () => version === locationVersion.current;
  }, []);
  useEffect(() => () => { locationVersion.current++; }, []);
  const setFrom = useCallback((v: string | Suggestion) => { invalidate(); locationVersion.current++; chosen.current.from = typeof v === 'string' ? undefined : v; setOriginLoc(null); setFromInput(v); }, [invalidate]);
  const setTo = useCallback((v: string | Suggestion) => { invalidate(); chosen.current.to = typeof v === 'string' ? undefined : v; setToInput(v); }, [invalidate]);

  const select = useCallback((field: 'from' | 'to', choice: Suggestion) => {
    (field === 'from' ? setFrom : setTo)(choice);
  }, [setFrom, setTo]);
  const selectLocation = useCallback((value: OriginLoc) => {
    select('from', value.selection);
    setOriginLoc(value);
  }, [select]);

  const ensureModel = useCallback((): Promise<Model | null> => {
    if (model) return Promise.resolve(model);
    if (loading.current) return loading.current;
    setModelState('loading');
    loading.current = fetch(dataUrl).then(async (r) => {
      if (!r.ok) throw new Error(String(r.status));
      const doc = (await r.json()) as ClientDoc;
      const m = buildModel(doc); setModel(m); setModelState('ready'); return m;
    }).catch(() => { setModelState('error'); loading.current = null; return null; });
    return loading.current;
  }, [dataUrl, model]);

  // 유휴 시점 선로드 — 첫 검색이 즉시 답하도록. 실패해도 조용히(상호작용 때 다시 시도).
  useEffect(() => {
    const idle = !fromStop && typeof window.requestIdleCallback === 'function';
    const id = idle ? window.requestIdleCallback(() => { ensureModel(); }, { timeout: 4000 }) : window.setTimeout(() => { ensureModel(); }, fromStop ? 0 : 1500);
    return () => { if (idle) window.cancelIdleCallback(id); else window.clearTimeout(id); };
  }, [ensureModel, fromStop]);

  const search = useCallback(async (f?: string | Suggestion, t?: string | Suggestion) => {
    if (typeof f === 'string') setFrom(f); else if (f) select('from', f);
    if (typeof t === 'string') setTo(t); else if (t) select('to', t);
    const fq = (typeof f === 'string' ? f : f?.name ?? from).trim();
    const tq = (typeof t === 'string' ? t : t?.name ?? to).trim();
    const origin = chosen.current.from ?? (f === undefined ? linkedOrigin : undefined) ?? fq;
    const destination = chosen.current.to ?? tq;
    invalidate();
    const key = keyRef.current;
    if (!fq || !tq) return;
    const m = await ensureModel();
    if (!m || keyRef.current !== key) return;
    const atMin = nowMinutes();
    setResult({ key, journey: plan(m, origin, destination), from: fq, to: tq, at: hhmm(atMin), atMin, originLoc: f === undefined ? originLoc : null });
  }, [from, to, ensureModel, originLoc, linkedOrigin, invalidate, select, setFrom, setTo]);

  const useAsOrigin = useCallback((name: string) => {
    setFrom(name);
    ensureModel();
    document.getElementById('ask')?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    window.setTimeout(() => document.getElementById('nb-to')?.focus({ preventScroll: true }), 350);
  }, [ensureModel, setFrom]);

  const value = useMemo<Ctx>(() => ({ from, to, fromArs, toArs, setFrom, setTo, originLoc, linkedArs: linkedOrigin?.arsId, select, beginLocation, selectLocation, model, modelState, ensureModel, result, search, useAsOrigin, meta, exposedRoutes, exposedHubs }), [from, to, fromArs, toArs, setFrom, setTo, originLoc, linkedOrigin, select, beginLocation, selectLocation, model, modelState, ensureModel, result, search, useAsOrigin, meta, exposedRoutes, exposedHubs]);
  return <SearchCtx.Provider value={value}>{children}</SearchCtx.Provider>;
}
