'use client';

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLocale } from 'next-intl';
import { kakaoMapLink, naverMapLink, needsPinReview } from '../../lib/v2/map-links';
import { onColor } from '../../lib/v2/route-color';
import styles from './RouteExplorer.module.css';

export type ExplorerStop = { seq: number; arsId: string; name: string; lat: number; lon: number; others: string[]; hubSlug?: string; hubName?: string; turn: boolean };
export type ExplorerDir = {
  key: 'out' | 'in'; label: string; toward: string; stops: ExplorerStop[];
  ticks: { idx: number; x: number; y: number; name: string; arsId: string; turn: boolean }[];
  anchors: { node: string; x: number; y: number; idx: number; platform?: { ars: string; ko: string; en?: string } }[]; outside: number;
};
export type ExplorerMap = { vb: { x: number; y: number; w: number; h: number }; riverD: string; lines: { no: string; d: string; color: string }[]; nodes: [number, number][] };
type Labels = { dirStops: string; meets: string; hubLink: string; turnaround: string; mapNote: string; mapOutside: string; boardText: string; stopTap: string; kakao: string; naver: string; mapAria: string };

const shortName = (n: string) => (n === '서울역' ? n : n.replace(/역$/, ''));
const DISPLAY: Record<string, string> = { N72: '#C9CFDA' };

// Only position the text. Stops, intermediate dots and paths stay on the original drawing.
function stationLabels(dir: ExplorerDir, vb: ExplorerMap['vb']) {
  const placed: { x: number; y: number; half: number }[] = [];
  return dir.anchors.map(a => {
    const text = shortName(a.node);
    const half = text.length * 14;
    const candidates = [[1, 0], [-1, 0], [0, -44], [0, 44], [1, -44], [-1, -44], [1, 44], [-1, 44]]
      .map(([side, dy]) => {
        const x = Math.max(vb.x + half + 10, Math.min(vb.x + vb.w - half - 10, a.x + side * (half + 20)));
        const y = a.y + dy;
        const clash = dir.anchors.some(p => Math.abs(p.x - x) < half + 16 && Math.abs(p.y - y) < 31)
          || placed.some(p => Math.abs(p.x - x) < p.half + half + 8 && Math.abs(p.y - y) < 42);
        const dots = dir.ticks.filter(p => Math.abs(p.x - x) < half + 10 && Math.abs(p.y - y) < 24).length;
        return { x, y, half, score: (clash ? 1000 : 0) + dots };
      });
    const best = candidates.sort((a, b) => a.score - b.score)[0];
    placed.push(best);
    return { ...a, text, tx: best.x, ty: best.y + 9 };
  });
}

const scales = [0, 0.6, 0.82, 1.1, 1.5]; // 0 fits the whole drawing. Default labels are 15.6 CSS px.

/** Pick a horizontal window, without shifting any of the drawing's coordinates.
 *  Include whole labels and their markers, especially near the top of a tall diagram. */
function frameStations(pane: HTMLDivElement, svg: SVGSVGElement) {
  const width = pane.clientWidth;
  const end = pane.scrollWidth - width;
  if (end <= 1 || !width) return;
  const bounds = svg.getBoundingClientRect();
  const labels = Array.from(svg.querySelectorAll('g'), group => {
    const box = group.getBoundingClientRect();
    return { left: box.left - bounds.left, right: box.right - bounds.left, top: (box.top - bounds.top) / bounds.height };
  });
  // A label enters or leaves the window at one of these edges. A small inset keeps text away from the frame.
  const candidates = [0, end, end / 2, ...labels.flatMap(l => [l.left - 10, l.right + 10 - width, l.right + 5, l.left - 5 - width])];
  let best = 0, bestScore = -Infinity;
  for (const x of candidates) {
    if (x < 0 || x > end) continue;
    let score = -Math.abs(x - end / 2) / end;
    let topVisible = false;
    for (const l of labels) {
      if (l.left >= x + 5 && l.right <= x + width - 5) {
        score += l.top < 0.33 ? 14 : 10;
        if (l.top < 0.33) topVisible = true;
      } else if (l.left < x + width && l.right > x) score -= 8;
    }
    if (topVisible) score += 20;
    if (score > bestScore) { bestScore = score; best = x; }
  }
  pane.scrollLeft = best;
}

function RouteDrawing({ no, color, d, map, labels, ko }: {
  no: string; color: string; d: ExplorerDir; map: ExplorerMap; labels: Labels; ko: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  const [canPan, setCanPan] = useState(false);
  const scale = scales[zoom];
  const pane = useRef<HTMLDivElement>(null);
  const drawing = useRef<SVGSVGElement>(null);
  const stations = useMemo(() => stationLabels(d, map.vb), [d, map.vb]);
  const focus = useRef<{ x: number; y: number } | undefined>(undefined);
  const requested = useRef(false);
  const panTo = useCallback((point: { x: number; y: number } | undefined) => {
    const el = pane.current;
    const matrix = drawing.current?.getScreenCTM();
    if (!el || !matrix || !point) return;
    const bounds = el.getBoundingClientRect();
    el.scrollLeft += point.x * matrix.a + matrix.e - bounds.left - el.clientWidth / 2;
    el.scrollTop += point.y * matrix.d + matrix.f - bounds.top - el.clientHeight / 2;
    // In normal view the page handles vertical movement. Only follow an explicit jump.
    if (requested.current && el.scrollHeight <= el.clientHeight) {
      const y = point.y * matrix.d + matrix.f;
      const clearance = !ko && no === 'N31' && window.innerHeight >= 520 ? 242 : 90;
      if (y < clearance || y > window.innerHeight - 50) window.scrollBy({ top: y - window.innerHeight / 2, behavior: 'instant' });
    }
    requested.current = false;
  }, [ko, no]);
  useLayoutEffect(() => {
    if (zoom && focus.current) panTo(focus.current);
    else if (zoom && pane.current && drawing.current) frameStations(pane.current, drawing.current);
  }, [zoom, panTo]);
  useLayoutEffect(() => {
    const el = pane.current;
    const svg = drawing.current;
    if (!el || !svg) return;
    const observer = new ResizeObserver(() => setCanPan(el.scrollWidth > el.clientWidth + 1));
    observer.observe(el);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  const resize = (next: number) => {
    const el = pane.current;
    const matrix = drawing.current?.getScreenCTM();
    if (zoom && el && matrix) {
      const box = el.getBoundingClientRect();
      focus.current = {
        x: (box.left + el.clientWidth / 2 - matrix.e) / matrix.a,
        y: (box.top + el.clientHeight / 2 - matrix.f) / matrix.d,
      };
    }
    setZoom(next);
  };
  const [stopKey, setStopKey] = useState('');
  const selectedPoint = stations.find(s => s.node === stopKey)?.platform;
  const mapLabel = ko ? `${no} 노선도 · ${d.label}` : `${no} route diagram · ${d.label}`;
  const jump = ko ? '주요 지점으로 이동' : 'Jump to a stop';
  return (
    <figure className={styles.mapbox}>
      <div className={styles.toolbar}>
        <strong className={styles.route} style={{ background: color, color: onColor(color) }}>{no}</strong>
        {stations.length > 0 && (
          <select aria-label={jump} value={ko ? "" : stopKey} onChange={e => {
            const target = stations.find(s => s.node === e.currentTarget.value);
            if (!target) return;
            if (!ko) setStopKey(target.node);
            focus.current = target;
            requested.current = true;
            if (zoom) panTo(target); else setZoom(1);
          }}>
            <option disabled value="">{jump}</option>
            {stations.map(s => <option key={s.node} value={s.node} lang={s.platform?.en ? 'en' : 'ko'}>{s.platform ? [s.platform.ars, s.platform.en, s.platform.ko].filter(Boolean).join(' · ') : s.node}</option>)}
          </select>
        )}
        <div className={styles.buttons}>
          <button type="button" aria-label={ko ? '축소' : 'Zoom out'} disabled={!zoom} onClick={() => resize(zoom - 1)}>−</button>
          <button type="button" aria-label={ko ? '확대' : 'Zoom in'} disabled={zoom === scales.length - 1} onClick={() => resize(zoom + 1)}>+</button>
          <button type="button" onClick={() => resize(zoom ? 0 : 1)}>{zoom ? (ko ? '화면 맞춤' : 'Fit route') : (ko ? '기본 크기' : 'Actual size')}</button>
        </div>
        <a href={`/ko/night-bus-map?line=${no}`} hrefLang="ko">{ko ? '전체 노선도' : 'Full map (Korean)'} →</a>
      </div>
      {!ko && no === 'N31' && <div className={styles.stopNote} data-selected={!!selectedPoint} aria-live="polite">
        {selectedPoint
          ? <><strong>{selectedPoint.ars}</strong> {selectedPoint.en ?? 'English name unverified'} · <span lang="ko">{selectedPoint.ko}</span><br/>{d.label}</>
          : 'Select a stop to check its five-digit ID and Korean name. English names appear where the stop ID and Korean sign match Seoul’s records.'}
        <span>Seoul Open Data · September 2026</span>
      </div>}
      {canPan && <p className={styles.panHint}>{ko ? '↔ 좌우로 밀거나 방향키로 이동하세요.' : '↔ Swipe sideways or use the arrow keys.'}</p>}
      <div ref={pane} className={zoom > 1 ? `${styles.viewport} ${styles.zoomed}` : styles.viewport} tabIndex={0} role="region" aria-label={mapLabel}>
        <svg ref={drawing} className={scale ? styles.svg : `${styles.svg} ${styles.fit}`} style={scale ? { width: map.vb.w * scale, height: map.vb.h * scale } : undefined}
          viewBox={`${map.vb.x} ${map.vb.y} ${map.vb.w} ${map.vb.h}`} xmlns="http://www.w3.org/2000/svg" role="img" aria-label={mapLabel}>
          <desc>ⓒ 2026 SeoulAutonomous.com · 서울 올빼미버스 노선도 도식 · 제작자가 직접 작도한 창작물 · All Rights Reserved · 무단 복제·재배포 금지</desc>
          <rect x={map.vb.x} y={map.vb.y} width={map.vb.w} height={map.vb.h} fill="#0B1226" />
          {map.riverD && <path d={map.riverD} fill="none" stroke="#1C3F6E" strokeWidth={48.5} strokeLinecap="round" strokeLinejoin="round" />}
          {map.lines.map((l) => (
            <path key={l.no} d={l.d} fill="none" stroke={DISPLAY[l.no] ?? l.color} strokeWidth={l.no === no ? 14 : 7} strokeOpacity={l.no === no ? 0.96 : 0.14} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          {map.nodes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={6} fill="#0A0F1E" stroke="#D9DFEC" strokeWidth={2.5} opacity={0.3} />)}
          {d.ticks.map((t) => (
            <circle key={t.idx} cx={t.x} cy={t.y} r={t.turn ? 9 : 6} fill={color} stroke={t.turn ? '#F3F5FA' : '#0A0F1E'} strokeWidth={t.turn ? 4 : 2.5}><title>{`${t.name} ${t.arsId}${t.turn ? ` · ${labels.turnaround}` : ''}`}</title></circle>
          ))}
          {stations.map(s => (
            <g key={s.node}>
              <circle cx={s.x} cy={s.y} r={11} fill="#F3F5FA" stroke="#0A0F1E" strokeWidth={4} />
              <text x={s.tx} y={s.ty} textAnchor="middle" lang="ko" fontSize={26} fontWeight={600} fill="#F3F5FA" stroke="#0A0F1E" strokeWidth={6} paintOrder="stroke" strokeLinejoin="round">{s.text}</text>
            </g>
          ))}
        </svg>
      </div>
      <figcaption className={styles.cap}>
        <strong>{ko ? '흰색 원은 주요 지점입니다.' : 'White circles mark key stops.'}</strong>
        {labels.mapNote}{d.outside > 0 ? ` ${labels.mapOutside.replace('{n}', String(d.outside))}` : ''}
      </figcaption>
    </figure>
  );
}

export function RouteExplorer({ no, color, colors, dirs, map, labels, hubBase }: {
  no: string; color: string; colors: Record<string, string>; dirs: ExplorerDir[]; map: ExplorerMap; labels: Labels; hubBase: string;
}) {
  const [di, setDi] = useState(0);
  const ko = useLocale() === 'ko';
  const [openStop, setOpenStop] = useState<string | null>(null); // 정류장 이름을 누르면 외부 지도 링크가 펼쳐진다 (V5)
  const d = dirs[di];
  const chip = (r: string) => (
    <span key={r} className={styles.chip} style={{ background: DISPLAY[r] ?? colors[r] ?? '#9AA3B2', color: onColor(DISPLAY[r] ?? colors[r] ?? '#9AA3B2') }}>{r}</span>
  );
  return (
    <div className={styles.wrap}>
      <div className={styles.dir} role="group" aria-label={ko ? '방면 선택' : 'Choose direction'}>
        {dirs.map((x, i) => (
          <button key={x.key} type="button" aria-pressed={i === di} onClick={() => { setDi(i); setOpenStop(null); }} style={i === di ? { background: color, color: onColor(color) } : undefined}>{x.label}</button>
        ))}
      </div>
      <p className={styles.board}>{labels.boardText.replace('{toward}', d.toward).replace('{first}', d.stops[0]?.name ?? '').replace('{last}', d.stops[d.stops.length - 1]?.name ?? '')}</p>

      <RouteDrawing key={d.key} no={no} color={color} d={d} map={map} labels={labels} ko={ko} />

      <h3 className={styles.listTitle}>{labels.dirStops.replace('{toward}', d.toward).replace('{n}', String(d.stops.length))}</h3>
      <p className={styles.hint}>{labels.stopTap}</p>
      <ol className={styles.timeline} style={{ ['--c' as string]: color }}>
        {d.stops.map((s) => { const key = `${d.key}-${s.arsId}-${s.seq}`; const open = openStop === key; return (
          <li key={key} className={`${s.others.length ? styles.meet : ''}${s.turn ? ` ${styles.turn}` : ''}`}>
            <span className={styles.ars}>{s.arsId}</span>
            <span className={styles.name}>
              <button type="button" className={styles.nameBtn} aria-expanded={open} onClick={() => setOpenStop(open ? null : key)}>{s.name}{s.turn ? <em className={styles.turnTag}>{labels.turnaround}</em> : null}</button>
              {open ? <span className={styles.links} aria-label={labels.mapAria}>{needsPinReview(s.arsId) ? <span data-pin-review role="note">{ko
                ? `위치 확인 중입니다. 정류장 표지의 ${s.arsId}번과 ${no} ${d.toward} 방면을 확인하세요.`
                : `Location under review. Match stop ID ${s.arsId} and ${no} toward ${d.toward} on the stop sign.`}</span> : <><a className="v2-touch-only" href={kakaoMapLink(s.name, s.lat, s.lon)}>{labels.kakao}</a><a className="v2-pointer-only" href={kakaoMapLink(s.name, s.lat, s.lon)} target="_blank" rel="noopener noreferrer">{labels.kakao}</a></>}{naverMapLink(s.name, s.arsId) && <a className="v2-pointer-only" href={naverMapLink(s.name, s.arsId)} target="_blank" rel="noopener noreferrer">{labels.naver}</a>}</span> : null}
              {s.others.length ? <span className={styles.chips}><span className={styles.meets}>{labels.meets}</span>{s.others.map(chip)}{s.hubSlug ? <a className={styles.hub} href={`${hubBase}/${s.hubSlug}`}>{s.hubName} · {labels.hubLink}</a> : null}</span> : null}
            </span>
          </li>
        ); })}
      </ol>
    </div>
  );
}
