'use client';

import { useState, useMemo, useRef, useCallback, useEffect, useLayoutEffect, useId, useSyncExternalStore } from 'react';
import {
  ROUTE_COLORS, ROUTE_LABEL, NODES, ROUTE_POLY, ROUTE_MEMBER,
  ROUTE_ORDER, RIVER,
} from './night-bus-data';
import styles from './night-bus-map.module.css';
import { HomeIcon } from '../../../components/v2/home/HomeIcon';
import { kakaoMapLink, naverMapLink, needsPinReview } from '../../../lib/v2/map-links';
import { onColor, routeDisplayColor } from '../../../lib/v2/route-color';

/* ── 역 카드용 정류소 참조 — 서버(page.tsx)가 anchors.json + 노선 데이터로 조립해 넘긴다. 작도 데이터(night-bus-data.ts)는 무수정.
   [노선, 방면 키, 정류소 번호, 정류장 이름, 위도, 경도] 튜플 — HTML 직렬화 크기를 줄이기 위해 키 없이 보낸다. ── */
export type StopRef = [no: string, dir: 'out' | 'in', arsId: string, name: string, lat: number, lon: number];
export type NightBusMapProps = {
  stationStops?: Record<string, StopRef[]>;
  /** 노선별 방면 이름 (out = 기점→종점 방향의 종점, in = 반대) */
  towards?: Record<string, { out: string; in: string }>;
  /** 노선 상세 페이지가 있는 노선 → locale 포함 경로 (등록부 5 + A21) */
  routePaths?: Record<string, string>;
};

/* ── 역명 표시 (서울역만 예외 — 도시명 혼동 방지) ── */
function shortName(name: string) {
  if (name === '서울역') return '서울역';
  return name.replace(/역$/, '');
}

/* ── 칩 색 — 글자색은 사이트 공용 규칙(lib/v2/route-color onColor · 휘도 0.2), 칩 배경은 표시색(N72 #1E1E1E → #C9CFDA: 어두운 틀에서 안 보임). 지도 선은 원색 그대로 ── */
const chipBg = (id: string) => routeDisplayColor(id, ROUTE_COLORS[id]);
function chipTextColor(hex: string) { return onColor(hex); }

/* ── Constants ── */
const VBX = -70, VBY = -65, VBW = 2560, VBH = 1600;
const CENTER = { x: 1210, y: 720 };
const DEFAULT_VB = { x: VBX, y: VBY, w: VBW, h: VBH };
/* 모바일 전용 — 노선망 bbox + 패딩 70. 바깥 빈 여백 제거, 끝역 모두 포함 */
const MOBILE_VB = { x: 110, y: 17, w: 2200, h: 1436 };
/* 전체화면 전용 — 전체 콘텐츠(저작권 포함) + 패딩, 중앙 정렬 */
const FS_VB = { x: VBX - 20, y: VBY - 20, w: VBW + 40, h: VBH + 60 };
const MAX_ZOOM = 4;
const REDUCED_MOTION = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* ── 전체화면 진입 제스처 상수 (데스크톱 더블클릭 + 모바일 한 손가락 더블탭) ── */
const DOUBLE_TAP_MS = 300;              // 두 탭 사이 최대 시간
const DOUBLE_TAP_SLOP_PX = 40;          // 두 탭 사이 최대 좌표 거리
const TAP_MOVE_CANCEL_PX = 8;           // 탭 중 이동 허용치 (useTouchZoom DRAG_THRESHOLD와 동일)
const TOUCH_DBLCLICK_SUPPRESS_MS = 700; // 터치에서 파생된 합성 dblclick 무시 시간

/* 인라인 지도 SVG 판별 — 공용 svgRef 대신 stage(currentTarget)에서 직접 찾는다.
   SvgMap의 <svg>만 stage의 직계 자식이라 :scope > svg 는 항상 인라인 지도 하나를 가리킨다.
   (StationCard 등 카드 내부 아이콘 svg는 직계가 아니므로 매칭되지 않음) */
function isOnInlineMapSvg(currentTarget: HTMLElement, target: EventTarget | null) {
  const svg = currentTarget.querySelector(':scope > svg');
  return !!(svg && target instanceof Node && svg.contains(target));
}

/* ── Mobile viewBox hook ── */
function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const check = () => setMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  return mobile;
}

type VB = { x: number; y: number; w: number; h: number };

function clampVB(vb: VB, base: VB): VB {
  const w = Math.max(base.w / MAX_ZOOM, Math.min(base.w, vb.w));
  const h = w * (base.h / base.w);
  const x = Math.max(base.x, Math.min(base.x + base.w - w, vb.x));
  const y = Math.max(base.y, Math.min(base.y + base.h - h, vb.y));
  return { x, y, w, h };
}

function animateVB(from: VB, to: VB, set: (vb: VB) => void, duration = 200) {
  if (REDUCED_MOTION || duration === 0) { set(to); return; }
  const start = performance.now();
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  function step(now: number) {
    const t = Math.min(1, (now - start) / duration);
    const ease = t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    // Both endpoints are valid for this layout. Interpolating inside their bounds preserves its aspect ratio.
    set(t === 1 ? to : { x: lerp(from.x, to.x, ease), y: lerp(from.y, to.y, ease), w: lerp(from.w, to.w, ease), h: lerp(from.h, to.h, ease) });
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

/* routeBBox·journeyBBox 삭제 — auto-zoom 제거로 데드코드 */

/* ── 초성 검색 ── */
const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
function choOf(ch: string) { const c = ch.charCodeAt(0); return (c >= 0xAC00 && c <= 0xD7A3) ? CHO[Math.floor((c - 0xAC00) / 588)] : null; }
function stationMatch(name: string, q: string) {
  const n = name.toLowerCase(), qq = q.toLowerCase();
  for (let s = 0; s + qq.length <= n.length; s++) {
    let ok = true;
    for (let i = 0; i < qq.length; i++) {
      const qc = qq[i], nc = n[s + i];
      if (CHO.indexOf(qc) >= 0) { if (choOf(nc) !== qc) { ok = false; break; } }
      else if (qc !== nc) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}

/* ── 라벨 위치 수동 지정 (값 변경 금지) ── */
const LABEL_OVERRIDE: Record<string, string> = { '용마산역': 'up', '신용산역': 'right', '삼각지역': 'downleft', '홍대입구역': 'down', '신촌역': 'down', '가락시장역': 'upleft' };

/* ── 종점 (전체 보기에서도 라벨 표시) ── */
const TERMINI = (() => {
  const s = new Set<string>();
  for (const id in ROUTE_POLY) {
    const pts = ROUTE_POLY[id];
    [pts[0], pts[pts.length - 1]].forEach(e => {
      let best: string | null = null, bd = 1e9;
      for (const n in NODES) { const d = Math.hypot(NODES[n][0] - e[0], NODES[n][1] - e[1]); if (d < bd) { bd = d; best = n; } }
      if (bd <= 14 && best) s.add(best);
    });
  }
  return s;
})();

/* ── 노선 경유역 조회 ── */
function stationRoutes(name: string) { return ROUTE_ORDER.filter(id => ROUTE_MEMBER[id]?.includes(name)); }

/* ── 폴리라인 그대로 그리기 (보정 없음) ── */
function routeD(id: string) {
  const pts = ROUTE_POLY[id] || [];
  if (pts.length < 2) return '';
  return 'M ' + pts.map(p => `${p[0]} ${p[1]}`).join(' L ');
}

/* ── 구간만 잘라 그리기 ── */
function routeSegD(id: string, n1: string, n2: string) {
  const pts = ROUTE_POLY[id] || []; if (pts.length < 2) return '';
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const proj = (name: string) => {
    const [px, py] = NODES[name]; let bd = 1e9, bl = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const [x1, y1] = pts[k], [x2, y2] = pts[k + 1], dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy;
      let t = l2 ? ((px - x1) * dx + (py - y1) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
      if (d < bd) { bd = d; bl = acc[k] + t * Math.sqrt(l2); }
    }
    return bl;
  };
  let lo = proj(n1), hi = proj(n2); if (lo > hi) { const t = lo; lo = hi; hi = t; }
  const at = (L: number): [number, number] => {
    for (let k = 0; k < pts.length - 1; k++) if (L <= acc[k + 1]) { const seg = (acc[k + 1] - acc[k]) || 1, t = (L - acc[k]) / seg; return [pts[k][0] + t * (pts[k + 1][0] - pts[k][0]), pts[k][1] + t * (pts[k + 1][1] - pts[k][1])]; }
    return pts[pts.length - 1];
  };
  const out: [number, number][] = [at(lo)];
  for (let i = 0; i < pts.length; i++) if (acc[i] > lo && acc[i] < hi) out.push(pts[i]);
  out.push(at(hi));
  return 'M ' + out.map(p => `${Math.round(p[0] * 10) / 10} ${Math.round(p[1] * 10) / 10}`).join(' L ');
}

/* ── Touch zoom/pan hook (재사용: 인라인 + 오버레이) ── */
function useTouchZoom(
  stageRef: React.RefObject<HTMLElement | null>,
  vb: VB, setVb: (vb: VB) => void,
  baseVB: VB, isMobile: boolean,
) {
  const vbRef = useRef(vb);
  const isZoomed = vb.w < baseVB.w * 0.95;
  const isZoomedRef = useRef(isZoomed);
  const baseVBRef = useRef(baseVB);
  // 최신값은 렌더 중이 아니라 커밋 직후 ref 로 비춘다(react-hooks/refs). useLayoutEffect 라 paint 와 다음 터치 이벤트보다 먼저 반영된다 —
  // passive effect 는 touchmove 같은 연속 이벤트 앞에서 flush 가 보장되지 않아 한 렌더 뒤처질 수 있다 (Codex V5 FIX).
  useLayoutEffect(() => { vbRef.current = vb; isZoomedRef.current = isZoomed; baseVBRef.current = baseVB; });
  const touchState = useRef<{ dist: number; cx: number; cy: number; vb: VB; panning: boolean; sx: number; sy: number; moved: boolean } | null>(null);

  useEffect(() => {
    if (!isMobile) return;
    const el = stageRef.current;
    if (!el) return;

    const DRAG_THRESHOLD = 8;

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 2) {
        e.preventDefault();
        const [a, b] = [e.touches[0], e.touches[1]];
        touchState.current = {
          dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY),
          cx: (a.clientX + b.clientX) / 2, cy: (a.clientY + b.clientY) / 2,
          vb: { ...vbRef.current }, panning: false, sx: 0, sy: 0, moved: false,
        };
      } else if (e.touches.length === 1 && isZoomedRef.current) {
        touchState.current = {
          dist: 0, cx: 0, cy: 0, vb: { ...vbRef.current },
          panning: true, sx: e.touches[0].clientX, sy: e.touches[0].clientY, moved: false,
        };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!touchState.current) return;
      const ts = touchState.current;
      if (e.touches.length === 2 && ts.dist > 0) {
        e.preventDefault();
        const [a, b] = [e.touches[0], e.touches[1]];
        const newDist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const scale = ts.dist / newDist;
        const bvb = baseVBRef.current;
        const w = Math.max(bvb.w / MAX_ZOOM, Math.min(bvb.w, ts.vb.w * scale));
        const h = w * (bvb.h / bvb.w);
        const rect = el.getBoundingClientRect();
        const pcx = (ts.cx - rect.left) / rect.width;
        const pcy = (ts.cy - rect.top) / rect.height;
        setVb(clampVB({ x: ts.vb.x + (ts.vb.w - w) * pcx, y: ts.vb.y + (ts.vb.h - h) * pcy, w, h }, bvb));
        ts.moved = true;
      } else if (e.touches.length === 1 && ts.panning && isZoomedRef.current) {
        const dx = ts.sx - e.touches[0].clientX;
        const dy = ts.sy - e.touches[0].clientY;
        const dist = Math.hypot(dx, dy);
        if (dist > DRAG_THRESHOLD) {
          e.preventDefault();
          ts.moved = true;
          const rect = el.getBoundingClientRect();
          const curVb = vbRef.current;
          const svgDx = dx * (curVb.w / rect.width);
          const svgDy = dy * (curVb.h / rect.height);
          setVb(clampVB({ ...ts.vb, x: ts.vb.x + svgDx, y: ts.vb.y + svgDy }, baseVBRef.current));
        }
      }
    };

    const handleTouchEnd = () => { touchState.current = null; };

    el.addEventListener('touchstart', handleTouchStart, { passive: false });
    el.addEventListener('touchmove', handleTouchMove, { passive: false });
    el.addEventListener('touchend', handleTouchEnd);
    return () => {
      el.removeEventListener('touchstart', handleTouchStart);
      el.removeEventListener('touchmove', handleTouchMove);
      el.removeEventListener('touchend', handleTouchEnd);
    };
  }, [isMobile, setVb, stageRef]); // setVb·stageRef 는 호출부에서 useState setter·ref 라 안정적 — 의존성 명시만 추가

  const resetVB = useCallback(() => animateVB(vbRef.current, baseVBRef.current, setVb), [setVb]);

  return { isZoomed, resetVB };
}

/* ── Double-tap hook (모바일만) ── */
function useDoubleTap(
  isMobile: boolean, isZoomed: boolean,
  stageRef: React.RefObject<HTMLElement | null>,
  vb: VB, setVb: (vb: VB) => void, baseVB: VB,
) {
  const lastTap = useRef(0);
  return useCallback((e: React.MouseEvent) => {
    if (!isMobile) return;
    const now = Date.now();
    if (now - lastTap.current < 300) {
      e.preventDefault();
      if (isZoomed) { animateVB(vb, baseVB, setVb); }
      else {
        const rect = stageRef.current?.getBoundingClientRect();
        if (rect) {
          const px = (e.clientX - rect.left) / rect.width;
          const py = (e.clientY - rect.top) / rect.height;
          const w = baseVB.w / 2, h = baseVB.h / 2;
          animateVB(vb, clampVB({ x: vb.x + (vb.w - w) * px, y: vb.y + (vb.h - h) * py, w, h }, baseVB), setVb);
        }
      }
    }
    lastTap.current = now;
  }, [isMobile, isZoomed, vb, baseVB, setVb, stageRef]);
}

/* ── SearchBox ── */
type StationField = { station: string | null; draft: string };

function SearchBox({ onPick, onEdit, placeholder, field }: {
  onPick: (name: string) => void; onEdit: (draft: string) => void; placeholder: string; field: StationField;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();

  const displayVal = field.station ? shortName(field.station) : field.draft;
  const query = displayVal.trim();
  let res = (open && query) ? Object.keys(NODES).filter(n => stationMatch(n, query)) : [];
  res.sort((a, b) => (stationMatch(a.slice(0, query.length), query) ? 0 : 1) - (stationMatch(b.slice(0, query.length), query) ? 0 : 1) || a.localeCompare(b, 'ko'));
  res = res.slice(0, 8);

  const listOpen = open && !!query && res.length > 0;
  const pick = (n: string) => { onPick(n); setOpen(false); setActive(-1); };
  return (
    <div className={styles.obSearch}>
      <input
        type="text"
        value={displayVal}
        placeholder={placeholder}
        aria-label={placeholder}
        role="combobox"
        aria-expanded={listOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={listOpen && active >= 0 ? `${listId}-${active}` : undefined}
        onChange={(e) => { onEdit(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={(e) => { setOpen(true); e.target.select(); }}
        onBlur={() => { setOpen(false); setActive(-1); }}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) {
            e.stopPropagation();
            setOpen(false);
            setActive(-1);
            return;
          }
          if (!listOpen) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => (a + 1) % res.length); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => (a <= 0 ? res.length - 1 : a - 1)); }
          else if (e.key === 'Enter') { e.preventDefault(); pick(res[active >= 0 ? active : 0]); }
        }}
      />
      {listOpen && (
        <ul className={styles.obSr} id={listId} role="listbox" aria-label={placeholder}>
          {res.map((n, i) => <li key={n} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? styles.obSrActive : undefined} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(n)}>{n}</li>)}
        </ul>
      )}
      {open && query && res.length === 0 && (
        <ul className={styles.obSr}><li className={styles.none}>지도에 없는 역입니다</li></ul>
      )}
    </div>
  );
}

/* ── Header ── */
function Header({ isAll, clearSel, exportPNG, onPickFrom, onPickTo, onEditFrom, onEditTo, fromField, toField, onFullscreen }: {
  isAll: boolean; clearSel: () => void; exportPNG: () => void;
  onPickFrom: (n: string) => void; onPickTo: (n: string) => void;
  onEditFrom: (draft: string) => void; onEditTo: (draft: string) => void;
  fromField: StationField; toField: StationField; onFullscreen: () => void;
}) {
  return (
    <div className={styles.obHead}>
      <div className={styles.obAct}>
        <div className={styles.obSearchRow}>
          <SearchBox onPick={onPickFrom} onEdit={onEditFrom} placeholder="출발역" field={fromField} />
          <span className={styles.obArrow}><HomeIcon name="arrow" size={17}/></span>
          <SearchBox onPick={onPickTo} onEdit={onEditTo} placeholder="도착역" field={toField} />
        </div>
        <div className={styles.obBtnRow}>
          {!isAll && <button className={styles.obBtn} onClick={clearSel}><HomeIcon name="reset" size={16}/>선택 해제</button>}
          <button className={styles.obBtn} onClick={onFullscreen} aria-label="지도 크게 보기"><HomeIcon name="full" size={16}/>크게 보기</button>
          <button className={`${styles.obBtn} ${styles.primary}`} onClick={exportPNG}><HomeIcon name="download" size={16}/>PNG 저장</button>
        </div>
      </div>
    </div>
  );
}

/* ── Legend ── */
function Legend({ sel, toggle }: { sel: Set<string>; toggle: (id: string) => void }) {
  const others = ROUTE_ORDER.filter(id => id !== 'A21');
  return (
    <div className={styles.obLegend}>
      <div className={styles.obLegHead}>
        <HomeIcon name="fleet" size={24}/>
        <span>노선 선택</span>
        <small>여러 노선을 누르면 함께 지나는 역을 표시합니다.</small>
      </div>
      <div className={styles.obChips}>
        {others.map(id => {
          const on = sel.has(id), dim = sel.size > 0 && !on;
          return (
            <button
              key={id}
              className={`${styles.obChip}${on ? ` ${styles.on}` : ''}${dim ? ` ${styles.dim}` : ''}`}
              style={{ background: chipBg(id), color: chipTextColor(chipBg(id)) }}
              aria-pressed={on}
              onClick={() => toggle(id)}
            >{ROUTE_LABEL[id]}</button>
          );
        })}
      </div>
      {ROUTE_ORDER.includes('A21') && (
        <div className={styles.obA21row}>
          {(() => {
            const id = 'A21', on = sel.has(id), dim = sel.size > 0 && !on;
            return (
              <button
                className={`${styles.obChip} ${styles.a21}${on ? ` ${styles.on}` : ''}${dim ? ` ${styles.dim}` : ''}`}
                style={{ background: ROUTE_COLORS.A21 }}
                aria-pressed={on}
                onClick={() => toggle(id)}
              >심야A21</button>
            );
          })()}
          <span className={styles.obA21note}>이전 노선 · 운행 미확인</span>
        </div>
      )}
    </div>
  );
}

/* ── StationCard ── */
function StationCard({ station, sel, toggle, closeCard, closeRef, setFrom, setTo, jFrom, jTo, stops = [], towards = {}, routePaths = {} }: {
  station: string; sel: Set<string>; toggle: (id: string) => void;
  closeCard: () => void; closeRef: React.RefObject<HTMLButtonElement | null>;
  setFrom: (n: string) => void; setTo: (n: string) => void;
  jFrom: string | null; jTo: string | null;
  stops?: StopRef[]; towards?: Record<string, { out: string; in: string }>; routePaths?: Record<string, string>;
}) {
  const routes = stationRoutes(station);
  const [warnOpen, setWarnOpen] = useState(false);
  const [stopsOpen, setStopsOpen] = useState(true);
  const pages = routes.filter(id => routePaths[id]);
  return (
    <div className={styles.obCard}>
      <button ref={closeRef} className={styles.obCardX} onClick={closeCard} aria-label="역 카드 닫기">×</button>
      <div className={styles.obCardSt}><HomeIcon name="platform" size={23}/>{shortName(station)}</div>
      <div className={styles.obCardJbtns}>
        <button className={`${styles.obBtn} ${styles.sm}${jFrom === station ? ` ${styles.on}` : ''}`} aria-pressed={jFrom === station} onClick={() => setFrom(station)}>여기서 출발</button>
        <button className={`${styles.obBtn} ${styles.sm}${jTo === station ? ` ${styles.on}` : ''}`} aria-pressed={jTo === station} onClick={() => setTo(station)}>여기로 도착</button>
      </div>
      <div className={styles.obCardLab}>이 역을 지나는 노선</div>
      <div className={styles.obCardRoutes}>
        {routes.length ? routes.map(id => (
          <button key={id} className={`${styles.obChip} ${styles.sm}${sel.has(id) ? ` ${styles.on}` : ''}`}
            style={{ background: chipBg(id), color: chipTextColor(chipBg(id)) }}
            aria-pressed={sel.has(id)}
            onClick={() => toggle(id)}>{ROUTE_LABEL[id]}{id === 'A21' ? ' · 이전 기록' : ''}</button>
        )) : <span className={styles.obCardNone}>현재 표시된 노선 없음</span>}
      </div>
      {stops.length > 0 && (
        <>
          <button className={styles.obCardStopsToggle} onClick={() => setStopsOpen(o => !o)} aria-expanded={stopsOpen}>
            정류소 번호·방면 <span className={styles.obCardCount}>{stops.length}</span>
            <span className={styles.obChevron}>{stopsOpen ? '▲' : '▼'}</span>
          </button>
          {stopsOpen && (
            <><p>카카오맵은 위치 핀입니다. 네이버지도 앱은 번호를 직접 검색하고 서울 지역·정류장 이름·방면을 대조하세요.</p>
            <ul className={styles.obCardStops} aria-label={`${shortName(station)} 정류소 번호와 방면`}>
              {stops.map(([no, dir, arsId, name, lat, lon]) => (
                <li key={`${no}-${dir}-${arsId}`}>
                  <span className={styles.obCardStopRoute} style={{ background: chipBg(no), color: chipTextColor(chipBg(no)) }}>{ROUTE_LABEL[no]}</span>
                  <span className={styles.obCardStopBody}>
                    <span className={styles.obCardStopDir}>{towards[no]?.[dir] ?? ''} 방면</span>
                    <span className={styles.obCardStopName}><b>{arsId}</b> {name}</span>
                    <span className={styles.obCardStopLinks}>
                      {needsPinReview(arsId) ? <span data-pin-review role="note">위치 확인 중입니다. 표지판의 {arsId}번과 위 방면을 확인하세요.</span> : <><a className="v2-touch-only" href={kakaoMapLink(name, lat, lon)}>카카오맵</a>
                      
                      <a className="v2-pointer-only" href={kakaoMapLink(name, lat, lon)} target="_blank" rel="noopener noreferrer">카카오맵</a>
                      </>}{naverMapLink(name, arsId) && <a className="v2-pointer-only" href={naverMapLink(name, arsId)} target="_blank" rel="noopener noreferrer">네이버 검색</a>}
                    </span>
                  </span>
                </li>
              ))}
            </ul></>
          )}
        </>
      )}
      {pages.length > 0 && (
        <div className={styles.obCardPages}>노선 상세{pages.map(id => <a key={id} href={routePaths[id]}>{ROUTE_LABEL[id]} →</a>)}</div>
      )}
      <button className={styles.obCardWarnToggle} onClick={() => setWarnOpen(o => !o)} aria-expanded={warnOpen}>
        <svg viewBox="0 0 24 24" width={14} height={14} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx={12} cy={10} r={3} />
        </svg>
        역 위치는 권역 표시
        <span className={styles.obChevron}>{warnOpen ? '▲' : '▼'}</span>
      </button>
      {warnOpen && (
        <p className={styles.obCardWarnText}>
          실제 정류장은 길 건너편이나 떨어진 곳일 수 있어요. 탑승 전 위 정류소 번호의 지도 링크에서 정확한 위치와 방향을 확인하세요.
        </p>
      )}
    </div>
  );
}

/* ── TransferBar ── */
function TransferBar({ sel, transfer }: { sel: Set<string>; transfer: Set<string> }) {
  const ids = [...sel].sort((a, b) => ROUTE_ORDER.indexOf(a as typeof ROUTE_ORDER[number]) - ROUTE_ORDER.indexOf(b as typeof ROUTE_ORDER[number]));
  const shared = [...transfer].map(n => shortName(n));
  return (
    <div className={styles.obXfer}>
      <div><span className={styles.obXferK}>선택 노선</span>
        {ids.map(id => <span key={id} className={styles.obXferPill} style={{ background: chipBg(id), color: chipTextColor(chipBg(id)) }}>{ROUTE_LABEL[id]}</span>)}
      </div>
      <div><span className={styles.obXferK}>함께 지나는 역</span>
        <span className={styles.obXferV}>{shared.length ? shared.join(' · ') : '표시된 공통 역 없음'}</span>
      </div>
    </div>
  );
}

/* ── JourneyBar ── */
function JourneyBar({ jFrom, jTo, journey, clearAll, focusedDirect, setFocusedDirect, hiddenLegs, toggleLeg, hideReset }: {
  jFrom: string | null; jTo: string | null;
  journey: { type: string; routes?: string[]; via?: string; alt?: string[] } | null;
  clearAll: () => void;
  focusedDirect: string | null; setFocusedDirect: (id: string | null) => void;
  hiddenLegs: Set<string>; toggleLeg: (id: string) => void;
  hideReset?: boolean;
}) {
  const st = (n: string) => shortName(n);
  const sameStation = !!(jFrom && jTo && jFrom === jTo);
  const both = jFrom && jTo && !sameStation;

  // 직통 1개: 라벨 (클릭 안 됨)
  const labelChip = (id: string) => (
    <span key={id} className={styles.obJourneyChip} style={{ background: chipBg(id), color: chipTextColor(chipBg(id)), cursor: 'default' }}>{ROUTE_LABEL[id]}</span>
  );
  // 직통 복수: 셀렉트 (한 번에 하나)
  const selectChip = (id: string) => {
    const active = focusedDirect === id;
    return <button key={id} className={`${styles.obJourneyChip}${active ? ` ${styles.obJourneyChipActive}` : ''}`} aria-pressed={active} onClick={() => setFocusedDirect(active ? null : id)} style={{ background: chipBg(id), color: chipTextColor(chipBg(id)) }}>{ROUTE_LABEL[id]}</button>;
  };
  // 환승: 숨김/표시 토글
  const toggleChip = (id: string) => {
    const hidden = hiddenLegs.has(id);
    return <button key={id} className={`${styles.obJourneyChip}${hidden ? ` ${styles.obJourneyChipHidden}` : ''}`} aria-pressed={!hidden} onClick={() => toggleLeg(id)} style={{ background: chipBg(id), color: chipTextColor(chipBg(id)) }}>{ROUTE_LABEL[id]}</button>;
  };

  let body;
  if (!jFrom) body = <span className={styles.obXferV}>출발역을 검색하거나 지도에서 클릭해 지정하세요</span>;
  else if (!jTo) body = <span className={styles.obXferV}>도착역을 검색하거나 지도에서 클릭해 지정하세요</span>;
  else if (sameStation) body = <span className={styles.obXferV}>출발역과 도착역이 같습니다. 다른 역을 선택하세요</span>;
  else if (journey?.type === 'direct') {
    const allRoutes = [journey.routes![0], ...(journey.alt || [])];
    const isSingle = allRoutes.length === 1;
    body = (
      <div>
        <span className={styles.obXferK}>직통 후보</span>
        <span className={styles.obDirectChips}>{allRoutes.map(id => isSingle ? labelChip(id) : selectChip(id))}</span>
      </div>
    );
  }
  else if (journey?.type === 'transfer') body = <span className={styles.obJtransfer}>{toggleChip(journey.routes![0])}<span className={styles.obJarr}>→</span><span className={styles.obJvia}>{st(journey.via!)} 경유</span><span className={styles.obJarr}>→</span>{toggleChip(journey.routes![1])}</span>;
  else if (journey?.type === 'transfer2') {
    const jj = journey as unknown as { routes: string[]; via1: string; via2: string };
    body = (
      <div>
        <span className={styles.obXferK}>2회 환승 후보</span>
        <span className={styles.obJtransfer}>{toggleChip(jj.routes[0])}<span className={styles.obJarr}>→</span><span className={styles.obJvia}>{st(jj.via1)} 경유</span><span className={styles.obJarr}>→</span>{toggleChip(jj.routes[1])}<span className={styles.obJarr}>→</span><span className={styles.obJvia}>{st(jj.via2)} 경유</span><span className={styles.obJarr}>→</span>{toggleChip(jj.routes[2])}</span>
      </div>
    );
  }
  else body = <span className={styles.obXferV}>연결 가능한 경로가 없습니다 — 아래 지도앱 길찾기를 이용하세요</span>;
  return (
    <div className={`${styles.obXfer} ${styles.obJourney}`}>
      <div><span className={styles.obXferK}>경로</span><span className={styles.obJroute}>{jFrom ? st(jFrom) : <span className={styles.obPlaceholder}>출발역</span>} → {jTo ? st(jTo) : <span className={styles.obPlaceholder}>도착역</span>}</span></div>
      <div>{body}</div>
      {both && !sameStation && journey && <p className={styles.obBasis}>노선도상 연결 후보입니다. 회차 뒤 계속 탑승할 수 있는지, 정류장 간 이동과 환승이 가능한지는 탑승 전에 확인하세요.</p>}
      {both && <p>노선 연결만 표시합니다. 운행이 확인되지 않은 심야A21은 경로에서 제외했습니다.</p>}
      <div className={styles.obJacts}>
        {both && (
          <span className={styles.obMapLinks}>
            <a href="https://map.kakao.com/" target="_blank" rel="noopener noreferrer">카카오맵 열기</a>
            <a href="https://map.naver.com/p/directions/-/-/-/transit?c=15.00,0,0,0,dh" target="_blank" rel="noopener noreferrer">네이버 길찾기 · 직접 입력</a>
          </span>
        )}
        {!hideReset && <button className={`${styles.obBtn} ${styles.sm} ${styles.ghost}`} onClick={clearAll}>초기화</button>}
      </div>
    </div>
  );
}

/* ── SVG Map ── */
const KEYBOARD_STATIONS = Object.keys(NODES).sort((a, b) => a.localeCompare(b, 'ko'));

function SvgMap({ svgRef, order, rOpacity, rWidth, isAll, activeNodes, transfer, sel, toggle, station, setStation, jFrom, jTo, segs, vb, className }: {
  svgRef?: React.RefObject<SVGSVGElement | null>; order: string[];
  rOpacity: (id: string) => number; rWidth: (id: string) => number;
  isAll: boolean; activeNodes: Set<string> | null; transfer: Set<string>;
  sel: Set<string>; toggle: (id: string) => void;
  station: string | null; setStation: (n: string, trigger?: SVGGElement) => void;
  jFrom: string | null; jTo: string | null;
  segs: Record<string, string> | null;
  vb: VB;
  className?: string;
}) {
  const [hover, setHover] = useState<string | null>(null);
  const [focusedStation, setFocusedStation] = useState(KEYBOARD_STATIONS[0]);
  const stationButtons = useRef<Record<string, SVGGElement | null>>({});
  const instructionsId = useId();

  function handleStationKey(event: React.KeyboardEvent<SVGGElement>, name: string) {
    const { key } = event;
    if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      if (!event.repeat) setStation(name, event.currentTarget);
      return;
    }
    const index = KEYBOARD_STATIONS.indexOf(name);
    const last = KEYBOARD_STATIONS.length - 1;
    let next: number;
    switch (key) {
      case 'Home': next = 0; break;
      case 'End': next = last; break;
      case 'ArrowRight':
      case 'ArrowDown': next = (index + 1) % (last + 1); break;
      case 'ArrowLeft':
      case 'ArrowUp': next = (index + last) % (last + 1); break;
      default: return;
    }
    event.preventDefault();
    stationButtons.current[KEYBOARD_STATIONS[next]]?.focus();
  }

  const lines = order.map(id => {
    const seld = sel.has(id), d = routeD(id);
    const seg = segs && segs[id];
    const els: React.ReactElement[] = [];
    if (seg) {
      els.push(<path key={id + '_faint'} d={d} fill="none" stroke={ROUTE_COLORS[id]} strokeWidth={id === 'A21' ? 7 : 6} strokeOpacity={0.18} strokeLinecap="round" strokeLinejoin="round" onClick={() => toggle(id)} style={{ cursor: 'pointer' }} />);
      els.push(<path key={id + '_c'} d={seg} fill="none" stroke="#fff" strokeWidth={rWidth(id) + 7} strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }} />);
      els.push(<path key={id} d={seg} fill="none" stroke={ROUTE_COLORS[id]} strokeWidth={rWidth(id)} strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }} />);
      return els;
    }
    if (seld) els.push(<path key={id + '_c'} d={d} fill="none" stroke="#fff" strokeWidth={rWidth(id) + 7} strokeLinecap="round" strokeLinejoin="round" style={{ pointerEvents: 'none' }} />);
    els.push(<path key={id} d={d} fill="none" stroke={ROUTE_COLORS[id]} strokeWidth={rWidth(id)} strokeOpacity={rOpacity(id)} strokeLinecap="round" strokeLinejoin="round" onClick={() => toggle(id)} style={{ cursor: 'pointer' }} />);
    return els;
  });

  const labelEls: React.ReactElement[] = [], circleEls: React.ReactElement[] = [];
  Object.keys(NODES).forEach(name => {
    const [x, y] = NODES[name];
    const routes = stationRoutes(name);
    const isXfer = routes.length >= 2;
    const active = isAll || (activeNodes?.has(name) ?? false);
    const op = (active || name === hover) ? 1 : 0.12;
    const blink = active && transfer.has(name);
    const r = isXfer ? 11 : 7;
    const showLabel = isAll ? (isXfer || TERMINI.has(name) || name === hover || name === station || name === jFrom || name === jTo) : (active || name === hover);
    let dir = LABEL_OVERRIDE[name];
    if (!dir) {
      const dx = x - CENTER.x, dy = y - CENTER.y;
      dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up');
    }
    let lx = x, ly = y, anc: 'start' | 'middle' | 'end' = 'middle', ddy = '0';
    const gap = r + 8;
    if (dir === 'right') { lx = x + gap; anc = 'start'; ddy = '0.34em'; }
    else if (dir === 'left') { lx = x - gap; anc = 'end'; ddy = '0.34em'; }
    else if (dir === 'down') { ly = y + gap; ddy = '0.9em'; }
    else if (dir === 'downleft') { lx = x - gap * 0.7; ly = y + gap * 0.7; anc = 'end'; ddy = '0.7em'; }
    else if (dir === 'upleft') { lx = x - gap * 0.7; ly = y - gap * 0.7; anc = 'end'; ddy = '-0.05em'; }
    else { ly = y - gap; ddy = '-0.1em'; }
    const nm = shortName(name);
    if (showLabel) labelEls.push(
      <text key={name} x={lx} y={ly} dy={ddy} textAnchor={anc} opacity={op} fontSize={isXfer ? 26 : 22} fontWeight={isXfer ? 700 : 600} fill={blink ? '#B35F00' : '#1a1a1a'} stroke="#f3f1ea" strokeWidth={4.5} paintOrder="stroke" style={{ strokeLinejoin: 'round', cursor: 'pointer' }} onClick={() => setStation(name)}>{nm}</text>
    );
    circleEls.push(
      <g
        key={name}
        ref={(node) => { stationButtons.current[name] = node; }}
        className={styles.stationControl}
        opacity={op}
        style={{ cursor: 'pointer' }}
        role="button"
        tabIndex={name === focusedStation ? 0 : -1}
        aria-label={name}
        aria-expanded={station === name}
        aria-describedby={instructionsId}
        onFocus={() => setFocusedStation(name)}
        onKeyDown={(event) => handleStationKey(event, name)}
        onClick={(event) => setStation(name, event.detail === 0 ? event.currentTarget : undefined)}
        onMouseEnter={() => setHover(name)}
        onMouseLeave={() => setHover(h => h === name ? null : h)}
      >
        {/* 터치 타깃 확대 — SVG 축소 시에도 탭 가능하도록 */}
        <circle className={styles.stationHit} cx={x} cy={y} r={Math.max(r + 14, 22)} fill="transparent" />
        {blink && <circle className={styles.blink} cx={x} cy={y} r={r + 5} fill="none" stroke="#FF9500" strokeWidth={4} />}
        {!blink && name === station && <circle className={styles.blink} cx={x} cy={y} r={r + 5} fill="none" stroke="#2b6fd6" strokeWidth={4} />}
        <circle cx={x} cy={y} r={r} fill="#fff" stroke={blink ? '#E07B00' : (isXfer ? '#333' : '#888')} strokeWidth={isXfer ? 3 : 2.2} />
        {(name === jFrom || name === jTo) && (
          <g style={{ pointerEvents: 'none' }}>
            <circle cx={x} cy={y} r={r + 7} fill="none" stroke="#111" strokeWidth={3.5} />
            <rect x={x - 28} y={y - r - 42} width={56} height={29} rx={7} fill="#111" />
            <text x={x} y={y - r - 21} textAnchor="middle" fontSize={17} fontWeight={700} fill="#fff">{name === jFrom ? '출발' : '도착'}</text>
          </g>
        )}
      </g>
    );
  });

  return (
    <svg ref={svgRef} className={className || styles.obSvg} viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`} xmlns="http://www.w3.org/2000/svg" role="group" aria-label="서울 올빼미버스 노선도">
      <desc id={instructionsId}>방향키로 가나다순으로 역을 이동하고 Enter 또는 스페이스바로 정류소 정보를 엽니다.</desc>
      <desc>ⓒ 2026 SeoulAutonomous.com · 서울 올빼미버스 노선도 도식 · 제작자가 직접 작도한 창작물 · All Rights Reserved · 무단 복제·재배포 금지 · 출처: SeoulAutonomous.com</desc>
      <rect x={VBX} y={VBY} width={VBW} height={VBH} fill="#f7f4ec" />
      {RIVER.d && (
        <g style={{ pointerEvents: 'none' }}>
          <path d={RIVER.d} fill="none" stroke={RIVER.color} strokeWidth={48.5} strokeLinecap="round" strokeLinejoin="round" />
          <text x={RIVER.label[0]} y={RIVER.label[1]} fontSize={19} fontWeight={700} fill="#332C2B">한강</text>
        </g>
      )}
      <g>{lines}</g>
      <g>{labelEls}</g>
      <g>{circleEls}</g>
      <text className={styles.obCopyright} x={2470} y={1516} textAnchor="end" fontSize={30} fontWeight={600} fill="#615a4d" style={{ pointerEvents: 'none' }}>ⓒ 2026 SeoulAutonomous.com · All Rights Reserved · 무단 복제·재배포 금지</text>
    </svg>
  );
}

function subscribeToLine(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  return () => window.removeEventListener('popstate', onChange);
}
function linkedLine() {
  const lines = new URLSearchParams(window.location.search).getAll('line');
  return lines.length === 1 ? ROUTE_ORDER.find(id => id !== 'A21' && id === lines[0]) ?? '' : '';
}
const noLine = () => '';

/* Keep the static map available before hydration. A deep link selects a route once, then
   the ordinary map controls (including reset and multi-select) own the selection. */
export function NightBusMap(props: NightBusMapProps = {}) {
  const line = useSyncExternalStore(subscribeToLine, linkedLine, noLine);
  return <MapSession key={line} initialLine={line} {...props} />;
}

function MapSession({ stationStops = {}, towards = {}, routePaths = {}, initialLine }: NightBusMapProps & { initialLine: string }) {
  const [sel, setSel] = useState<Set<string>>(() => new Set(initialLine ? [initialLine] : []));
  const [station, setStation] = useState<string | null>(null);
  const [fromField, setFromField] = useState<StationField>({ station: null, draft: '' });
  const [toField, setToField] = useState<StationField>({ station: null, draft: '' });
  const jFrom = fromField.station;
  const jTo = toField.station;
  const setJFrom = useCallback((name: string | null) => setFromField({ station: name, draft: '' }), []);
  const setJTo = useCallback((name: string | null) => setToField({ station: name, draft: '' }), []);
  const stationTrigger = useRef<SVGGElement | null>(null);
  const inlineCardClose = useRef<HTMLButtonElement>(null);
  const fullscreenCardClose = useRef<HTMLButtonElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  /* ── 경로 바 칩 상태 ── */
  // 직통 복수: 어느 노선을 보여줄지 (null=best/기본)
  const [focusedDirect, setFocusedDirect] = useState<string | null>(null);
  // 환승: 숨긴 leg들
  const [hiddenLegs, setHiddenLegs] = useState<Set<string>>(() => new Set());
  const toggleLeg = useCallback((id: string) => {
    setHiddenLegs(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }, []);
  // 경로(출발·도착)가 바뀌면 직통 선택·숨긴 leg 를 함께 리셋 — effect 안 setState 대신 setter 와 같은 배치에서 (react-hooks/set-state-in-effect)
  const resetJourneyUi = useCallback(() => { setFocusedDirect(null); setHiddenLegs(new Set()); }, []);

  /* ── Fullscreen state ── */
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsShowHint, setFsShowHint] = useState(false);
  const fsCloseRef = useRef<HTMLButtonElement>(null);
  const fsStageRef = useRef<HTMLDivElement>(null);

  const journey = useMemo(() => {
    if (!jFrom || !jTo || jFrom === jTo) return null;
    // Keep the owner's A21 drawing selectable as a record only.
    const eligible = ROUTE_ORDER.filter(id => id !== 'A21');
    const rOf = (n: string) => eligible.filter(id => ROUTE_MEMBER[id]?.includes(n));
    const direct = rOf(jFrom).filter(id => ROUTE_MEMBER[id]?.includes(jTo));
    if (direct.length) {
      let best = direct[0], bh = 1e9;
      direct.forEach(id => { const a = ROUTE_MEMBER[id]; const h = Math.abs(a.indexOf(jFrom) - a.indexOf(jTo)); if (h < bh) { bh = h; best = id; } });
      return { type: 'direct', routes: [best], alt: direct.filter(d => d !== best) };
    }
    let best: { type: string; routes: string[]; via: string; h: number } | null = null;
    rOf(jFrom).forEach(a => rOf(jTo).forEach(b => {
      if (a === b) return;
      ROUTE_MEMBER[a]?.forEach(s => {
        if (s === jFrom || s === jTo || !ROUTE_MEMBER[b]?.includes(s)) return;
        const h = Math.abs(ROUTE_MEMBER[a].indexOf(jFrom) - ROUTE_MEMBER[a].indexOf(s)) + Math.abs(ROUTE_MEMBER[b].indexOf(s) - ROUTE_MEMBER[b].indexOf(jTo));
        if (!best || h < best.h) best = { type: 'transfer', routes: [a, b], via: s, h };
      });
    }));
    if (best) return best;
    // 환승 2회 폴백: rA → X환승 → rC → Y환승 → rB
    let best2: { type: string; routes: string[]; via1: string; via2: string; h: number } | null = null;
    const allRoutes = eligible;
    rOf(jFrom).forEach(ra => rOf(jTo).forEach(rb => {
      if (ra === rb) return;
      allRoutes.forEach(rc => {
        if (rc === ra || rc === rb) return;
        const mA = ROUTE_MEMBER[ra], mC = ROUTE_MEMBER[rc], mB = ROUTE_MEMBER[rb];
        for (const x of mA) {
          if (x === jFrom || !mC.includes(x)) continue;
          for (const y of mC) {
            if (y === jTo || y === x || !mB.includes(y)) continue;
            const h = Math.abs(mA.indexOf(jFrom) - mA.indexOf(x))
                    + Math.abs(mC.indexOf(x) - mC.indexOf(y))
                    + Math.abs(mB.indexOf(y) - mB.indexOf(jTo));
            if (!best2 || h < best2.h) best2 = { type: 'transfer2', routes: [ra, rc, rb], via1: x, via2: y, h };
          }
        }
      });
    }));
    if (best2) return best2;
    return { type: 'none' };
  }, [jFrom, jTo]);

  const sameStationGlobal = !!(jFrom && jTo && jFrom === jTo);
  const jActive = !!(journey && (journey as { routes?: string[] }).routes);
  const activeDirect = journey?.type === 'direct' ? focusedDirect ?? journey.routes![0] : null;

  // The selected line, segment, and station labels use the same visible legs.
  const visibleLegs = useMemo(() => {
    if (!jActive || !jFrom || !jTo || !journey) return null;
    if (activeDirect) return [{ id: activeDirect, from: jFrom, to: jTo }];
    const j = journey as { routes: string[]; via?: string; via1?: string; via2?: string };
    const stops = j.via ? [jFrom, j.via, jTo] : [jFrom, j.via1!, j.via2!, jTo];
    return j.routes.map((id, i) => ({ id, from: stops[i], to: stops[i + 1] }))
      .filter(leg => !hiddenLegs.has(leg.id));
  }, [jActive, jFrom, jTo, journey, activeDirect, hiddenLegs]);

  const dispSel = useMemo(() => {
    if (visibleLegs) return new Set(visibleLegs.map(leg => leg.id));
    return sameStationGlobal ? new Set<string>() : sel;
  }, [visibleLegs, sameStationGlobal, sel]);
  const isAll = dispSel.size === 0 && !jActive && !sameStationGlobal;

  const journeySegs = useMemo(() => visibleLegs?.length
    ? Object.fromEntries(visibleLegs.map(({ id, from, to }) => [id, routeSegD(id, from, to)]))
    : null, [visibleLegs]);

  const toggle = useCallback((id: string) => {
    if (jFrom || jTo) { setJFrom(null); setJTo(null); resetJourneyUi(); setSel(new Set([id])); return; }
    setSel(p => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }, [jFrom, jTo, resetJourneyUi, setJFrom, setJTo]);
  const clearSel = useCallback(() => {
    stationTrigger.current = null;
    setSel(new Set());
    setStation(null);
    setJFrom(null);
    setJTo(null);
    resetJourneyUi();
  }, [resetJourneyUi, setJFrom, setJTo]);
  const closeCard = useCallback(() => {
    stationTrigger.current?.focus({ preventScroll: true });
    stationTrigger.current = null;
    setStation(null);
  }, []);
  const setFrom = (name: string) => { setJFrom(name); resetJourneyUi(); closeCard(); };
  const setTo = (name: string) => { setJTo(name); resetJourneyUi(); closeCard(); };
  const pickStation = (name: string, trigger?: SVGGElement) => {
    stationTrigger.current = trigger ?? null;
    setStation(name);
    if (!jFrom) { setJFrom(name); resetJourneyUi(); }
    else if (!jTo && name !== jFrom) { setJTo(name); resetJourneyUi(); }
    if (trigger) {
      requestAnimationFrame(() => {
        if (stationTrigger.current !== trigger) return;
        (isFullscreen ? fullscreenCardClose : inlineCardClose).current?.focus();
      });
    }
  };

  useEffect(() => {
    if (!station) return;
    const handleCardEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return;
      event.preventDefault();
      closeCard();
    };
    document.addEventListener('keydown', handleCardEscape);
    return () => document.removeEventListener('keydown', handleCardEscape);
  }, [closeCard, station]);

  const activeNodes = useMemo(() => {
    if (isAll) return null;
    const s = new Set<string>();
    if (visibleLegs) {
      for (const { id, from, to } of visibleLegs) {
        const route = ROUTE_MEMBER[id];
        const start = route.indexOf(from), end = route.indexOf(to);
        if (start >= 0 && end >= 0) {
          route.slice(Math.min(start, end), Math.max(start, end) + 1).forEach(name => s.add(name));
        }
      }
    } else {
      dispSel.forEach(id => ROUTE_MEMBER[id]?.forEach(name => s.add(name)));
      if (jFrom) s.add(jFrom);
      if (jTo) s.add(jTo);
    }
    return s;
  }, [visibleLegs, jFrom, jTo, isAll, dispSel]);

  const transfer = useMemo(() => {
    if (jActive && journey) {
      if (journey.type === 'transfer2') { const jj = journey as unknown as { via1: string; via2: string }; return new Set([jj.via1, jj.via2]); }
      const j = journey as { via?: string }; return j.via ? new Set([j.via]) : new Set<string>();
    }
    if (sel.size < 2) return new Set<string>();
    const c: Record<string, number> = {};
    sel.forEach(id => (ROUTE_MEMBER[id] || []).forEach(n => c[n] = (c[n] || 0) + 1));
    return new Set(Object.keys(c).filter(n => c[n] >= 2));
  }, [sel, jActive, journey]);

  const rOpacity = (id: string) => isAll ? 1 : (dispSel.has(id) ? 1 : 0.1);
  const rWidth = (id: string) => (id === 'A21' ? 7 : 6) + (dispSel.has(id) ? 2 : 0);
  const order = (() => { const ns = [...ROUTE_ORDER].filter(id => !dispSel.has(id)); const s = [...ROUTE_ORDER].filter(id => dispSel.has(id)); return [...ns, ...s]; })();

  /* ── Inline viewBox state ── */
  const isMobile = useIsMobile();
  const baseVB = isMobile ? MOBILE_VB : DEFAULT_VB;
  const [vb, setVb] = useState<VB>(baseVB);
  const prevMobile = useRef(isMobile);
  useEffect(() => { if (prevMobile.current !== isMobile) { prevMobile.current = isMobile; setVb(isMobile ? MOBILE_VB : DEFAULT_VB); } }, [isMobile]);
  const stageRef = useRef<HTMLDivElement>(null);

  /* ── Inline touch zoom/pan ──
     인라인 더블탭은 전체화면 진입으로 재배정(포그린 확정) — useDoubleTap은 오버레이 전용으로만 유지 */
  const { isZoomed, resetVB } = useTouchZoom(stageRef, vb, setVb, baseVB, isMobile);

  /* ── Fullscreen viewBox state (별도) ── */
  const fsBaseVB = FS_VB;
  const [fsVb, setFsVb] = useState<VB>(fsBaseVB);
  const { isZoomed: fsIsZoomed, resetVB: fsResetVB } = useTouchZoom(fsStageRef, fsVb, setFsVb, fsBaseVB, isMobile && isFullscreen);
  const onFsDoubleClick = useDoubleTap(isMobile, fsIsZoomed, fsStageRef, fsVb, setFsVb, fsBaseVB);

  /* ── Fullscreen open/close ── */
  const savedOverflow = useRef('');

  /* ── 전체화면 진입 제스처 상태 (전부 ref — 렌더 불필요, 동기 판정) ── */
  const fsOpenLockRef = useRef(false);        // 동기 진입 잠금 — state 반영 전 중복 호출 차단
  const openTimerRef = useRef<number | null>(null); // 더블탭 진입 예약 타이머
  const lastTouchAtRef = useRef(0);           // 터치 파생 합성 dblclick 판별용
  const tapCandidateRef = useRef<{ x: number; y: number; t: number } | null>(null); // 완료된 첫 탭
  const activeTouchRef = useRef<{ id: number; x: number; y: number; moved: boolean; onSvg: boolean } | null>(null); // 진행 중 탭

  const fsOverlayRef = useRef<HTMLDivElement | null>(null);
  const fsReturnRef = useRef<HTMLElement | SVGElement | null>(null);
  const openFullscreen = useCallback(() => {
    const active = document.activeElement;
    fsReturnRef.current = active instanceof HTMLElement || active instanceof SVGElement ? active : null;
    stationTrigger.current = null;
    savedOverflow.current = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    setFsVb(FS_VB);
    setFsShowHint(true);
    setIsFullscreen(true);
  }, []);

  /* 진입 3경로(크게 보기 버튼·더블클릭·더블탭)가 전부 통과하는 단일 게이트.
     defer=true(더블탭)면 합성 click/dblclick 흐름이 끝난 다음 task에서 1회만 진입 —
     같은 터치가 오버레이의 더블탭 확대(onFsDoubleClick)까지 연쇄 실행되는 것을 막는다. */
  const beginFullscreenEntry = useCallback((defer: boolean) => {
    if (fsOpenLockRef.current) return;
    fsOpenLockRef.current = true;
    tapCandidateRef.current = null;
    activeTouchRef.current = null;
    if (defer) {
      openTimerRef.current = window.setTimeout(() => {
        openTimerRef.current = null;
        openFullscreen();
      }, 0);
    } else {
      openFullscreen();
    }
  }, [openFullscreen]);

  const enterFullscreenNow = useCallback(() => beginFullscreenEntry(false), [beginFullscreenEntry]);

  const closeFullscreen = useCallback(() => {
    stationTrigger.current = null;
    document.body.style.overflow = savedOverflow.current;
    setIsFullscreen(false);
    fsOpenLockRef.current = false; // 진입 잠금 해제
  }, []);

  /* ── 데스크톱: 인라인 stage 더블클릭 → 전체화면 ── */
  const handleStageMouseDown = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    // 연속 클릭(detail>1)의 기본 텍스트 선택만 억제 — 이 이벤트 범위 한정, CSS 무변경
    if (e.detail > 1 && e.button === 0 && isOnInlineMapSvg(e.currentTarget, e.target)) e.preventDefault();
  }, []);

  const handleStageDoubleClick = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;                                                    // 왼쪽 버튼만
    if (Date.now() - lastTouchAtRef.current < TOUCH_DBLCLICK_SUPPRESS_MS) return;  // 터치 파생 합성 dblclick 무시
    if (!isOnInlineMapSvg(e.currentTarget, e.target)) return;                      // SVG 표면에서만
    beginFullscreenEntry(false);
  }, [beginFullscreenEntry]);

  /* ── 모바일: 인라인 stage 한 손가락 더블탭 → 전체화면 (Pointer Event, preventDefault 없음) ── */
  const handleStagePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return; // pen·mouse 제외
    lastTouchAtRef.current = Date.now();
    if (activeTouchRef.current) {
      // 두 번째 손가락(핀치 등) — 진행 중 탭·첫 탭 후보 전부 취소
      activeTouchRef.current = null;
      tapCandidateRef.current = null;
      return;
    }
    const onSvg = isOnInlineMapSvg(e.currentTarget, e.target);
    if (!onSvg) tapCandidateRef.current = null; // SVG 밖(카드·버튼) 터치는 후보 리셋
    activeTouchRef.current = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false, onSvg };
  }, []);

  const handleStagePointerMove = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return;
    const at = activeTouchRef.current;
    if (!at || at.id !== e.pointerId || at.moved) return;
    if (Math.hypot(e.clientX - at.x, e.clientY - at.y) > TAP_MOVE_CANCEL_PX) {
      at.moved = true;                // 스크롤·스와이프·팬 — 이번 탭 취소
      tapCandidateRef.current = null; // 첫 탭 후보도 폐기
    }
  }, []);

  const handleStagePointerUp = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return;
    lastTouchAtRef.current = Date.now();
    const at = activeTouchRef.current;
    activeTouchRef.current = null;
    if (!at || at.id !== e.pointerId || at.moved || !at.onSvg) {
      tapCandidateRef.current = null;
      return;
    }
    const now = Date.now();
    const prev = tapCandidateRef.current;
    if (
      prev &&
      now - prev.t <= DOUBLE_TAP_MS &&
      Math.hypot(e.clientX - prev.x, e.clientY - prev.y) <= DOUBLE_TAP_SLOP_PX
    ) {
      beginFullscreenEntry(true); // 유효 더블탭 — 다음 task로 예약 진입
    } else {
      tapCandidateRef.current = { x: e.clientX, y: e.clientY, t: now }; // 새 첫 탭 후보로 재설정
    }
  }, [beginFullscreenEntry]);

  const handleStagePointerCancel = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'touch') return;
    activeTouchRef.current = null;
    tapCandidateRef.current = null;
  }, []);

  // Focus ✕ when overlay opens
  useEffect(() => {
    if (isFullscreen) {
      requestAnimationFrame(() => fsCloseRef.current?.focus());
    }
  }, [isFullscreen]);

  // Esc to close · Tab 은 오버레이 안에서만 순환 (포커스 트랩) · 닫히면 트리거로 포커스 복귀
  useEffect(() => {
    if (!isFullscreen) {
      const back = fsReturnRef.current; fsReturnRef.current = null;
      if (back && document.contains(back)) requestAnimationFrame(() => back.focus());
      return;
    }
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) { e.preventDefault(); closeFullscreen(); return; }
      if (e.key !== 'Tab' || !fsOverlayRef.current) return;
      const nodes = Array.from(fsOverlayRef.current.querySelectorAll<HTMLElement | SVGElement>('button, a[href], input, select, [tabindex]:not([tabindex="-1"])')).filter(n => !n.hasAttribute('disabled') && n.getClientRects().length > 0 && getComputedStyle(n).visibility !== 'hidden');
      if (nodes.length === 0) return;
      const first = nodes[0], last = nodes[nodes.length - 1], cur = document.activeElement;
      if (e.shiftKey && (cur === first || !fsOverlayRef.current.contains(cur))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && (cur === last || !fsOverlayRef.current.contains(cur))) { e.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isFullscreen, closeFullscreen]);

  // Cleanup on unmount — restore overflow + 진입 타이머·잠금 정리
  useEffect(() => {
    return () => {
      if (openTimerRef.current !== null) clearTimeout(openTimerRef.current);
      fsOpenLockRef.current = false;
      if (savedOverflow.current !== undefined) {
        document.body.style.overflow = savedOverflow.current;
      }
    };
  }, []);

  function exportPNG() {
    const src = svgRef.current; if (!src) return;
    const c = src.cloneNode(true) as SVGSVGElement;
    c.querySelectorAll(`.${styles.blink}`).forEach(e => e.removeAttribute('class'));
    // Also remove by animation attribute for safety
    c.querySelectorAll('[class*="blink"]').forEach(e => e.removeAttribute('class'));
    const cp = c.querySelector(`.${styles.obCopyright}`) || c.querySelector('text[x="2470"]');
    if (cp) {
      cp.textContent = 'ⓒ 2026 SeoulAutonomous.com · All Rights Reserved · 무단 복제·재배포 금지 · 공식 대체 자료 아님';
      const warn = cp.cloneNode(false) as SVGTextElement;
      warn.removeAttribute('class');
      warn.setAttribute('y', '1474');
      warn.setAttribute('font-size', '27');
      warn.setAttribute('font-weight', '500');
      warn.textContent = '역 위치는 권역 표시 — 실제 정류장 위치·방향은 지도앱에서 확인';
      cp.parentNode?.insertBefore(warn, cp);
    }
    const sc = 1.5, W = Math.round(VBW * sc), H = Math.round(VBH * sc);
    c.setAttribute('width', String(W)); c.setAttribute('height', String(H));
    c.setAttribute('viewBox', `${VBX} ${VBY} ${VBW} ${VBH}`);
    const xml = new XMLSerializer().serializeToString(c);
    const url = URL.createObjectURL(new Blob([xml], { type: 'image/svg+xml;charset=utf-8' }));
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const x = cv.getContext('2d')!;
      x.fillStyle = '#f7f4ec'; x.fillRect(0, 0, W, H);
      x.drawImage(img, 0, 0, W, H);
      URL.revokeObjectURL(url);
      cv.toBlob(b => {
        if (!b) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        const ids = [...dispSel];
        a.download = ids.length ? `owlbus-${ids.join('-').toLowerCase()}.png` : 'owlbus-all.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 900);
      }, 'image/png');
    };
    img.src = url;
  }

  /* ── Shared SvgMap props ── */
  const svgMapProps = {
    order, rOpacity, rWidth, isAll, activeNodes, transfer,
    sel: dispSel, toggle, station, setStation: pickStation,
    jFrom, jTo, segs: journeySegs,
  };

  return (
    <div className={styles.ob}>
      <Header
        isAll={isAll && !jFrom && !jTo && !fromField.draft && !toField.draft}
        clearSel={clearSel}
        exportPNG={exportPNG}
        onPickFrom={(n) => { setJFrom(n); resetJourneyUi(); }}
        onPickTo={(n) => { setJTo(n); resetJourneyUi(); }}
        onEditFrom={(draft) => { setFromField({ station: null, draft }); resetJourneyUi(); }}
        onEditTo={(draft) => { setToField({ station: null, draft }); resetJourneyUi(); }}
        fromField={fromField}
        toField={toField}
        onFullscreen={enterFullscreenNow}
      />

      {/* ── Inline map (항상 렌더 — 절대 언마운트 안 함) ── */}
      <div
        ref={stageRef}
        className={styles.obStage}
        inert={isFullscreen}
        onMouseDown={handleStageMouseDown}
        onDoubleClick={handleStageDoubleClick}
        onPointerDown={handleStagePointerDown}
        onPointerMove={handleStagePointerMove}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerCancel}
        style={isMobile && isZoomed ? { touchAction: 'none' } : { touchAction: 'pan-y' }}
      >
        <SvgMap svgRef={svgRef} {...svgMapProps} vb={vb} />
        {isMobile && isZoomed && (
          <button className={styles.obResetBtn} onClick={(e) => { e.stopPropagation(); resetVB(); }} aria-label="전체 보기">
            전체 보기
          </button>
        )}
      </div>
      <div className={styles.selectionDock} inert={isFullscreen}>
        {station && <StationCard station={station} sel={dispSel} toggle={toggle} closeCard={closeCard} closeRef={inlineCardClose} setFrom={setFrom} setTo={setTo} jFrom={jFrom} jTo={jTo} stops={stationStops[station] ?? []} towards={towards} routePaths={routePaths} />}
        {!jFrom && !jTo && sel.size >= 2 && <TransferBar sel={sel} transfer={transfer} />}
      {(jFrom || jTo) && <JourneyBar jFrom={jFrom} jTo={jTo} journey={journey} clearAll={clearSel} focusedDirect={activeDirect} setFocusedDirect={setFocusedDirect} hiddenLegs={hiddenLegs} toggleLeg={toggleLeg} />}
      </div>
      <Legend sel={dispSel} toggle={toggle} />

      {/* ── Fullscreen overlay (인라인 위에 조건부로 얹음) ── */}
      {isFullscreen && (
        <div ref={fsOverlayRef} className={styles.obOverlay} role="dialog" aria-modal="true" aria-label="전체화면 노선도">
          <button ref={fsCloseRef} className={styles.obFsClose} onClick={closeFullscreen} aria-label="전체화면 닫기"><HomeIcon name="close" size={20}/></button>
          <div className={styles.obFsControls}>
            <strong className={styles.fsTitle}><HomeIcon name="network" size={20}/>심야버스 노선도</strong>
            <button className={`${styles.obFsCtrlBtn} ${styles.obFsCtrlPrimary}`} onClick={exportPNG}><HomeIcon name="download" size={16}/>PNG 저장</button>
            <button className={styles.obFsCtrlBtn} onClick={() => { clearSel(); fsResetVB(); }}><HomeIcon name="reset" size={16}/>초기화</button>
          </div>
          <div
            ref={fsStageRef}
            className={styles.obFsStage}
            style={{ touchAction: isMobile && fsIsZoomed ? 'none' : 'pan-y' }}
            onClick={onFsDoubleClick}
          >
            <SvgMap {...svgMapProps} vb={fsVb} className={styles.obOverlaySvg} />
          </div>
          <div className={styles.obFsDock}>
            {station && <StationCard station={station} sel={dispSel} toggle={toggle} closeCard={closeCard} closeRef={fullscreenCardClose} setFrom={setFrom} setTo={setTo} jFrom={jFrom} jTo={jTo} stops={stationStops[station] ?? []} towards={towards} routePaths={routePaths} />}
            {!jFrom && !jTo && sel.size >= 2 && <TransferBar sel={sel} transfer={transfer} />}
            {(jFrom || jTo) && <JourneyBar jFrom={jFrom} jTo={jTo} journey={journey} clearAll={clearSel} focusedDirect={activeDirect} setFocusedDirect={setFocusedDirect} hiddenLegs={hiddenLegs} toggleLeg={toggleLeg} hideReset />}
          </div>
          {isMobile && fsIsZoomed && (
            <button className={styles.obResetBtn} style={{ zIndex: 10001 }} onClick={(e) => { e.stopPropagation(); fsResetVB(); }} aria-label="전체 보기">
              전체 보기
            </button>
          )}
          {fsShowHint && isMobile && !REDUCED_MOTION && (
            <div className={styles.obFsHint} onAnimationEnd={() => setFsShowHint(false)}>핀치하여 확대</div>
          )}
        </div>
      )}
    </div>
  );
}
