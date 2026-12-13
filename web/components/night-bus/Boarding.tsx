'use client';

import { useMemo, useState, useCallback, useEffect, type ComponentProps } from 'react';
import { useLocale } from 'next-intl';
import { boardingDirection, boardingName } from './boardingNames';
import { Link } from '../../i18n/navigation';
import type { Platform } from '../../lib/night-bus/hubs';
import { onColor } from '../../lib/v2/route-color';
import { needsPinReview } from '../../lib/v2/map-links';
import { MapLinks } from '../v2/ui/MapLinks';
import HubMapLoader from './HubMapLoader';
import { HubArrivals, type Labels } from './HubArrivals';
import type { HubMapProps } from './HubMap';
import styles from './Boarding.module.css';

type Props = Pick<HubMapProps, 'nearby' | 'center'> & {
  platforms: Platform[];
  colors: Record<string, string>;
  liveLabels: Labels;
  mapLabels: ComponentProps<typeof MapLinks>['labels'];
};

function BusIcon() {
  return <svg className={styles.bus} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
    <rect x="4" y="3" width="16" height="16" rx="3" /><path d="M4 12h16M7 20v1m10-1v1M8 15h.2m7.8 0h.2" />
  </svg>;
}

export function Boarding({ platforms, colors, center, nearby, liveLabels, mapLabels }: Props) {
  const en = useLocale() === 'en';
  const copy = (ko: string, english: string) => en ? english : ko;
  const [line, setLine] = useState('');
  const [selected, setSelected] = useState('');
  const [focusRequest, requestFocus] = useState(0);
  useEffect(() => {
    const saved = new URLSearchParams(window.location.hash.slice(1));
    const filter = saved.get('line') || '';
    const ars = saved.get('ars');
    if ((!ars && !filter) || (filter && !Object.hasOwn(colors, filter))) return;
    const stop = platforms.find(p => p.arsId === ars && (!filter || p.lines.some(l => l.no === filter)));
    if (ars && !stop) return;
    const frame = requestAnimationFrame(() => {
      setLine(filter);
      setSelected(stop?.arsId ?? '');
    });
    return () => cancelAnimationFrame(frame);
  }, [colors, platforms]);
  const stops = useMemo(() => platforms.map((s, i) => ({ ...s, marker: i + 1 }))
    .filter(p => !line || p.lines.some(l => l.no === line)), [platforms, line]);
  const pins = useMemo(() => stops.filter(p => !needsPinReview(p.arsId))
    .map(p => line ? {...p, lines: p.lines.filter(l => l.no === line)} : p), [stops, line]);
  const chosen = stops.find(p => p.arsId === selected);
  const choose = useCallback((ars: string) => setSelected(ars), []);
  const badge = (no: string) => ({ background: colors[no], color: onColor(colors[no]) });
  const onMap = (ars: string) => {
    choose(ars);
    requestFocus(n => n + 1);
    document.getElementById('map-title')?.scrollIntoView({ block: 'nearest' });
    document.getElementById('boarding-map')?.scrollIntoView({ block: 'nearest' });
  };
  return (
    <section aria-labelledby="pf-title" data-boarding="" data-line={line} data-ars={selected} className={styles.finder}>
      <div className={styles.tools}>
        <h2 id="pf-title">{copy('노선별 타는 곳', 'Where to board')}</h2>
        <div role="group" className={styles.filters} aria-label={copy('노선 선택', 'Filter by route')}>
          {['', ...Object.keys(colors)].map(no =>
            <button type="button" key={no} aria-pressed={no === line} onClick={() => {
              if (line !== no) { setLine(no); if (no && !chosen?.lines.some(l => l.no === no)) choose(''); }
            }}><span style={no ? badge(no) : undefined}>{no || copy('전체', 'All')}</span></button>)}
        </div>
        <a className={styles.count} href="#arrivals">{copy('도착정보', 'Arrivals')} ↓</a>
      </div>
      <div className={styles.grid}>
        <div className={styles.mapBox}>
          <h3 id="map-title" className="v2-sr">{copy('승차 정류장 위치', 'Boarding locations')}</h3>
          <div className={styles.legend}>
            <span><BusIcon />{copy('다섯 자리는 정류장 번호, 선 끝의 점은 타는 곳입니다.', 'The five digits are the stop ID. Board at the dot.')}</span>
            <a href="#boarding-stops">{copy('정류장 목록', 'Stop list')} ↓</a>
          </div>
          <div id="boarding-map" className={styles.mapWrap}>
            <HubMapLoader center={center} stops={pins} allStops={platforms} nearby={nearby} selected={selected} choose={choose} focusRequest={focusRequest} />
          </div>
          <div className={styles.caption} aria-live="polite">
            {chosen ? <>
              <div>
                <a href={'#stop-' + chosen.arsId}><BusIcon /> {chosen.arsId} {boardingName(chosen.arsId, chosen.name, en)} ↓</a>
                <ul className={styles.lines}>
                  {chosen.lines.filter(l => !line || l.no === line).map((l, i) => <li key={l.no+i}>
                    <span style={badge(l.no)}>{l.no}</span>{boardingDirection(l, en)}
                  </li>)}
                </ul>
              </div>
              <Link className={styles.go} href={'/?fromStop=' + chosen.arsId}>{copy('여기서 출발', 'Start here')} →</Link>
            </> : copy('지도나 목록에서 정류장을 선택해 방면을 확인하세요.', 'Choose a stop on the map or in the list to check the direction.')}
          </div>
          <p className={styles.credit}>{copy('정류장 위치는 서울시 자료 기준입니다.', 'Stop locations from Seoul Open Data.')}</p>
        </div>
        <div className={styles.listBox} id="boarding-stops" tabIndex={-1}>
          <p className={styles.intro} aria-live="polite">{line && <strong>{line} {en ? stops.length + (stops.length === 1 ? ' stop' : ' stops') : '정류장 ' + stops.length + '곳'} · </strong>}{copy('방면과 표지판의 다섯 자리 번호를 확인하세요.', 'Check the direction and five-digit ID on the stop sign.')}</p>
          <ul className={styles.list}>
            {stops.map(p => <li key={p.arsId} id={'stop-' + p.arsId} data-stop={p.arsId} className={styles.stop} data-active={selected === p.arsId}>
              <div className={styles.head}>
                <h3><strong><BusIcon /> {p.arsId}</strong> {boardingName(p.arsId, p.name, en)}</h3>
                {!needsPinReview(p.arsId) && <button type="button" className={styles.focus} aria-label={en ? 'Show stop ' + p.arsId + ' on the map' : p.arsId + ' 지도에서 위치 보기'} onClick={() => onMap(p.arsId)}>
                  <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/></svg>{copy('위치', 'Map')}
                </button>}
              </div>
              <ul className={styles.lines}>
                {p.lines.filter(l => !line || l.no === line).map((l, i) => <li key={l.no + i}>
                  <span style={badge(l.no)}>{l.no}</span>{boardingDirection(l, en)}
                </li>)}
              </ul>
              <div className={styles.links}>
                <Link className={styles.go} href={'/?fromStop=' + p.arsId} aria-label={en ? 'Start at stop ' + p.arsId : p.arsId + '에서 출발지 설정'}>{copy('여기서 출발', 'Start here')} →</Link>
                {!needsPinReview(p.arsId)
                  ? <MapLinks name={p.name} lat={p.lat} lon={p.lon} ars={p.arsId} labels={{...mapLabels, naver: copy('네이버 번호 검색', 'Search ID on NAVER')}} />
                  : <span>{copy('위치 확인 중 · 현장 번호 확인', 'Location under review. Check the stop sign.')}</span>}
              </div>
            </li>)}
          </ul>
          <p className={styles.credit}>{copy('카카오맵에서 승차 위치를 확인하세요.', 'Kakao Map opens a pin at the stop.')}<span className="v2-pointer-only"> {copy('네이버 검색은 같은 번호가 여러 곳에 나올 수 있어 서울 지역과 정류장 이름도 확인하세요.', 'NAVER search may show the same number in other cities. Verify Seoul and the stop name.')}</span></p>
        </div>
        <div className={styles.live} id="arrivals">
          <h3>{copy('버스 도착정보', 'Bus arrivals')}</h3>
          <HubArrivals key={selected} platforms={stops} ars={selected} choose={choose} labels={liveLabels} colors={colors} />
        </div>
      </div>
    </section>
  );
}
