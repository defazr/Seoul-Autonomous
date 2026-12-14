import { MapAnchor } from '../v2/ui/MapAnchor';
import { Link } from '../../i18n/navigation';
import type { NightRoute } from '../../lib/night-bus/data';
import { NIGHT_META } from '../../lib/night-bus/data';
import { kakaoMapLink, naverMapLink } from '../../lib/v2/map-links';
import styles from './N31BoardingGuide.module.css';
import { n31GuideStops, hasItaewonLeg } from './n31-guide-stops.mjs';

const places = [
  { ko: '강남역', en: 'Gangnam', ids: ['23284', '23287'], nextKo: ['신사·이태원·종로', '역삼·삼성·잠실'], nextEn: ['Sinsa, Itaewon, Jongno', 'Yeoksam, Samseong, Jamsil'] },
  { ko: '잠실역·롯데월드', en: 'Jamsil / Lotte World', ids: ['24138', '24146'], nextKo: ['삼성·강남·도심', '강동구청·천호'], nextEn: ['Samseong, Gangnam, central Seoul', 'Gangdong-gu Office, Cheonho'] },
  { ko: '종로2가', en: 'Jongno 2-ga', ids: ['01013', '01014'], nextKo: ['종로5가·혜화·정릉', '을지로입구·이태원·강남'], nextEn: ['Jongno 5-ga, Hyehwa, Jeongneung', 'Euljiro 1-ga, Itaewon, Gangnam'] },
] as const;

/** English place labels are navigation aliases. Stop names below remain the official Korean names. */
export function N31BoardingGuide({ route, locale }: { route: NightRoute; locale: string }) {
  const ko = locale === 'ko';
  const schedule = route.official!;
  const reviewedStops = n31GuideStops(route);
  if (!reviewedStops) return <section className={styles.guide}><h2>{ko ? 'N31 승차 위치 확인 중' : 'N31 boarding stops under review'}</h2><p>{ko ? '정류장 또는 방면 정보가 달라 기존 안내를 표시하지 않습니다. 출발 전에 서울 버스정보에서 확인해 주세요.' : 'The stop or direction data has changed. Boarding instructions are withheld until reviewed. Check Seoul Bus Information before travelling.'}</p><a href='https://bus.go.kr/'>{ko ? '서울 버스정보' : 'Seoul Bus Information (Korean)'}</a></section>;
  const search = `/${locale}?trip=gangnam-jamsil#ask`;
  const contents = [
    ['n31-boarding', ko ? '주요 승차 정류장' : 'Key boarding stops'],
    ['dir-title', ko ? '방면별 정류장' : 'Stops by direction'],
    ['n31-times', ko ? '첫차·막차 안내' : 'First and last departures'],
    ['n31-map', ko ? '전체 노선도' : 'Full route map'],
    ['n31-fares', ko ? '환승 및 요금' : 'Connections and fares'],
    ['n31-sources', ko ? '공식 정보 출처' : 'Official sources'],
  ];
  return (
    <>
    <nav className={styles.contents} aria-label={ko ? 'N31 이용 안내 목차' : 'N31 guide contents'}>
      <h2>{ko ? '필요한 정보 바로 찾기' : 'Find what you need'}</h2>
      <ul>{contents.map(([id, label]) => <li key={id}><a href={`#${id}`}>{label}</a></li>)}</ul>
    </nav>
    <section className={styles.guide} aria-labelledby="n31-guide-title">
      <div className={styles.intro}>
        <h2 id="n31-guide-title">{ko ? 'N31, 어느 정류장에서 타야 할까요?' : 'N31: choose the right stop'}</h2>
        <p>{ko ? '강남에서 잠실·천호로 갈 때와 신사·종로로 갈 때는 타는 정류장이 다릅니다. 노선 번호 다음으로 확인할 것은 정류장 이름보다 다섯 자리 정류소 번호입니다.' : 'At Gangnam, buses toward Jamsil and Cheonho use different stops from buses toward Sinsa and Jongno. Match N31 and the five-digit stop number on the bus stop sign before boarding.'}</p>
        <div className={styles.answer}>
          <strong>{ko ? '강남 → 잠실·천호' : 'Gangnam → Jamsil / Cheonho'}</strong>
          <p><span lang="ko">강남역1번출구.역삼세무서</span> <b className={styles.ars}>23287</b></p>
          <p>{ko ? 'N31 강일동 방면을 확인하세요. 잠실역·롯데월드에서는 24146에 내립니다. 반대 방면 강남역12번출구 23284와 혼동하지 마세요.' : 'Look for N31 toward Gangil-dong (강일동). For Jamsil / Lotte World, get off at stop 24146. Stop 23284, 강남역12번출구, serves the other direction.'}</p>
          <a href={search}>{ko ? '강남 → 잠실 경로 검색에 입력하기' : 'Fill Gangnam → Jamsil in route search'}</a>
          <p className={styles.searchNote}>{ko ? '검색은 다른 올빼미 노선도 함께 비교하므로 N31 이외의 경로가 먼저 나올 수 있습니다.' : 'Search compares other Owl Bus routes too, so it may suggest a route other than N31 first.'}</p>
        </div>
      </div>

      <div className={styles.timeNote}>
        <h3 id="n31-times" tabIndex={-1} className={styles.anchor}>{ko ? '03:50은 내 정류장의 막차 시간이 아닙니다' : '03:50 is not the last bus time at your stop'}</h3>
        <p>{ko ? `서울시 운행표는 N31의 첫차 ${schedule.firstBus}, 막차 ${schedule.lastBus}, 배차 ${schedule.headway}를 안내합니다. 첫·막차는 기점 출발 기준입니다. 자정을 넘긴 03:50은 전날 밤에 이어지는 다음 날 새벽이며, 중간 정류장의 도착 시각은 이 시간표로 알 수 없습니다.` : `The Seoul timetable lists first departure ${schedule.firstBus}, last departure ${schedule.lastBus}, and a 35–40 minute interval. These are terminal departure times. 03:50 is the following morning, after the previous evening's service begins. This timetable does not provide arrival times at intermediate stops.`}</p>
        <p>{ko ? '시간표상 운행 시간대여도 방금 지나간 차나 남은 막차를 알 수는 없습니다. 정류장 전광판 또는 서울 버스정보에서 출발 전에 다시 확인하세요.' : 'Being inside the listed departure window does not tell you whether a bus has just passed or whether another will reach your stop. Check the stop display or Seoul Bus Information before travelling.'}</p>
        <a href="https://bus.go.kr/" target="_blank" rel="noopener noreferrer">{ko ? '서울 버스정보에서 N31 확인' : 'Check N31 on Seoul Bus Information (Korean)'}</a>
      </div>

      <div>
        <h3 id="n31-boarding" tabIndex={-1} className={styles.anchor}>{ko ? '같은 지역, 다른 방면의 승차 정류장' : 'Boarding stops by place and direction'}</h3>
        <p className={styles.note}>{ko ? '아래는 대표 정류장입니다. 지도 링크에서 해당 번호의 위치를 확인한 뒤 현장 표지와 맞춰 보세요. 출구에서의 보행 거리나 도로 횡단 경로를 뜻하지 않습니다.' : 'These are selected boarding stops. Open the location and match its number with the sign at the stop. Walking distances and street-crossing routes are not provided. Stop names are kept in Korean so you can match local signage; the English place labels are navigation aids.'}</p>
        <div className={styles.places}>
          {places.map(place => (
            <section className={styles.place} key={place.ko} aria-label={ko ? place.ko : place.en}>
              <h4>{ko ? place.ko : place.en}</h4>
              <div className={styles.platforms}>
                {place.ids.map((ars, index) => {
                  const stop = reviewedStops.get(ars);
                  if (!stop) throw new Error(`N31 guide: missing source stop ${ars}`);
                  const direction = index === 0 ? (ko ? '정릉동 방면' : 'Toward Jeongneung-dong (정릉동)') : (ko ? '강일동 방면' : 'Toward Gangil-dong (강일동)');
                  return (
                    <div className={styles.platform} key={ars}>
                      <p className={styles.direction}>{direction}</p>
                      <p className={styles.stopName} lang="ko">{stop.nameKo}</p>
                      <p><span className={styles.ars}>{ars}</span><span className={styles.after}>{ko ? '이후 ' : 'Then '}{ko ? place.nextKo[index] : place.nextEn[index]}</span></p>
                      <div className={styles.links}>
                        <MapAnchor href={kakaoMapLink(stop.nameKo, stop.lat, stop.lon)} newTabLabel={ko ? '(새 창)' : '(new tab)'}>{ko ? '카카오맵 위치' : 'Location in Kakao Map'}</MapAnchor>
                        {naverMapLink(stop.nameKo, ars) && <a className="v2-pointer-only" href={naverMapLink(stop.nameKo, ars)} target="_blank" rel="noopener noreferrer">{ko ? '네이버 번호 검색' : 'Search by number in Naver Map'}</a>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>

      {hasItaewonLeg(route) && (
        <section aria-labelledby="n31-itaewon">
          <h3 id="n31-itaewon" tabIndex={-1} className={styles.anchor}>
            {ko ? '이태원역에서 강남역으로 갈 때, N31은 어느 출구에서 타나요?' : 'Which exit at Itaewon should I use for the N31 to Gangnam?'}
          </h3>
          {ko ? (
            <>
              <p><strong>4번 출구 쪽 03191 정류장</strong>(이태원역4번출구.해밀턴호텔)에서 <strong>강일동 방면</strong> N31을 타세요. 다음 정류장은 이태원119안전센터(03193)입니다.</p>
              <p>1번 출구 쪽 <strong>이태원역1번출구.해밀턴호텔(03190)</strong>에도 N31이 섭니다. 여기는 정릉동 방면으로, 다음 정류장은 용산구청.이태원시장(03188)입니다. 두 정류장 이름에 모두 ‘해밀턴호텔’이 들어가니 출구와 다섯 자리 번호를 함께 확인하세요.</p>
              <p>강남역에서는 <strong>지하철2호선강남역(22011)</strong>에 먼저 섭니다. 강남역 1번 출구로 간다면 한 정류장 더 가서 <strong>강남역1번출구.역삼세무서(23287)</strong>에서 내리세요.</p>
            </>
          ) : (
            <>
              <p>Take the <strong>N31 toward Gangil-dong (<span lang="ko">강일동</span>)</strong> from <strong>stop 03191 by Exit 4</strong> (<span lang="ko">이태원역4번출구.해밀턴호텔</span>). The next stop is <span lang="ko">이태원119안전센터</span> (03193).</p>
              <p>Both stop names include <span lang="ko">해밀턴호텔</span> (Hamilton Hotel). Check the exit and the five-digit stop number. The N31 at <strong>Exit 1, stop 03190</strong> (<span lang="ko">이태원역1번출구.해밀턴호텔</span>), goes toward Jeongneung-dong (<span lang="ko">정릉동</span>). Its next stop is <span lang="ko">용산구청.이태원시장</span> (03188).</p>
              <p>At Gangnam, the bus stops at <strong><span lang="ko">지하철2호선강남역</span> (22011)</strong> first. For Gangnam Exit 1, stay on for one more stop and get off at <strong><span lang="ko">강남역1번출구.역삼세무서</span> (23287)</strong>.</p>
            </>
          )}
          <div className={styles.links}>
            <a href="#dir-title">{ko ? '방면별 정류장 보기' : 'Stops by direction'}</a>
            <Link href="/hubs/gangnam-station#stop-23287">{ko ? '강남역 승차 안내 · 23287 위치' : 'Gangnam boarding guide · stop 23287'}</Link>
          </div>
          <p className={styles.searchNote}>
            <a href="https://data.seoul.go.kr/dataList/OA-1095/F/1/datasetView.do" target="_blank" rel="noopener noreferrer">{ko ? '서울 열린데이터광장 노선별 정류소' : 'Seoul Open Data · stops by route'}</a>
            {ko ? ' 2026년 11월 2일 자료, 이 구간은 12월 13일 대조' : ' · 2 November 2026. This section was checked on 13 December 2026.'}
          </p>
        </section>
      )}

      <div className={styles.practical}>
        <div>
          <h3 id="n31-fares" tabIndex={-1} className={styles.anchor}>{ko ? '환승과 요금, 탈 때 확인할 것' : 'Connections and fares: before you board'}</h3>
          <ol>
            <li>{ko ? '정류소 번호와 N31의 방면을 함께 확인합니다. 같은 이름의 정류장이라도 번호가 다를 수 있습니다.' : 'Check both the stop number and the direction of N31. Identically named stops can have different numbers.'}</li>
            <li>{ko ? '교통카드 기준 기본요금은 2,500원입니다. 다른 버스로 갈아탈 예정이면 하차할 때도 카드를 태그하세요.' : 'The base fare is KRW 2,500 with a transit card. Tap out when leaving if you plan to change buses.'}</li>
            <li>{ko ? '지도에서 노선이 만나는 것과 그 시간에 실제 갈아탈 수 있는 것은 다릅니다. 다음 버스의 운행과 도착정보를 따로 확인하세요.' : 'Intersecting lines on the map do not guarantee a connection at your travel time. Check the next bus separately.'}</li>
          </ol>
        </div>
        <div>
          <h3 id="n31-map" tabIndex={-1} className={styles.anchor}>{ko ? '노선도와 함께 보기' : 'Use this guide with the map'}</h3>
          <p>{ko ? '직접 제작한 도식 노선도에서 N31을 선택하면 지나가는 거점을 따라볼 수 있습니다. 도식의 점 간격은 실제 거리와 다르므로 승차 위치는 위 정류소 번호로 확인하세요.' : 'Select N31 on our hand-drawn diagram to follow its main places. Spacing on the diagram is not geographic distance; use the stop numbers above to locate boarding points.'}</p>
          <Link href="/night-bus-map" locale="ko">{ko ? '인터랙티브 노선도 열기' : 'Open the interactive diagram (Korean labels)'}</Link>
          {!ko && <Link href="/night-bus-map" locale="en">Read the English map guide</Link>}
        </div>
      </div>

      <aside className={styles.sources} aria-labelledby="n31-sources">
        <h3 id="n31-sources" tabIndex={-1} className={styles.anchor}>{ko ? '공식 정보 출처' : 'Official sources'}</h3>
        <p><strong>{ko ? '기본 안내 확인일 2026-12-11' : 'General guide reviewed 11 December 2026'}</strong></p>
        <p>{ko ? '운행표는 서울시 현재 공개 자료와 대조했습니다. 정류소 번호·위치·진행 순서는 아래 날짜의 공식 데이터 스냅샷 기준이며 현장 답사로 확인한 정보는 아닙니다.' : 'The timetable was checked against the current Seoul City page. Stop numbers, coordinates and order use the dated official dataset below; they have not been verified by a site visit.'}</p>
        <ul>
          <li><a href={schedule.source} target="_blank" rel="noopener noreferrer">{ko ? '서울시 올빼미버스 운행표' : 'Seoul City Owl Bus timetable'}</a> — {schedule.asOf}</li>
          <li><a href={NIGHT_META.stopsSource.url} target="_blank" rel="noopener noreferrer">{ko ? '서울 열린데이터광장 노선별 정류소' : 'Seoul Open Data: stops by route'}</a> — {NIGHT_META.stopsSource.snapshot}</li>
        </ul>
      </aside>
    </section>
    </>
  );
}
