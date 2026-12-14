import styles from './ShelterStops.module.css';

// Match the five-digit ARS code, not the neighbourhood or a station name.
// The city publishes selected Firefly stops only. Don't infer unlisted stops.
const stops = [
  {
    ko: 'DDP 앞', en: 'In front of DDP', shelter: '02174',
    owl: 'N13 · N16 · N30 · N62',
    rides: [
      ['02171', '홍대 방면 · 동대문역사문화공원역 9번 출구', 'To Hongdae · Dongdaemun History & Culture Park Station, Exit 9'],
      ['02170', '강남 방면 · 같은 역 8번 출구', 'To Gangnam · Exit 8 at the same station'],
    ],
  },
  {
    ko: '명동역 4번 출구', en: 'Myeong-dong Station, Exit 4', shelter: '02149',
    owl: 'N16',
    rides: [
      ['02149', '홍대 방면 · 4번 출구', 'To Hongdae · Exit 4'],
      ['02234', '강남 방면 · 7번 출구', 'To Gangnam · Exit 7'],
    ],
  },
  {
    ko: '을지로4가역 10번 출구', en: 'Euljiro 4-ga Station, Exit 10', shelter: '02163',
    owl: 'N30 · N73',
    rides: [
      ['02163', '강남 방면 · 10번 출구', 'To Gangnam · Exit 10'],
    ],
  },
] as const;

export function ShelterStops({ isKo }: { isKo: boolean }) {
  return (
    <div className={styles.places}>
      {stops.map(stop => (
        <section className={styles.place} key={stop.shelter}>
          <h3>{isKo ? stop.ko : stop.en}</h3>
          <div className={styles.shelter}>
            <span>{isKo ? '쉼터 정류소' : 'Shelter stop'}</span>
            <strong>{stop.shelter}</strong>
            <span>{stop.owl}</span>
          </div>
          <p className={styles.caption}>{isKo ? '반딧불이01 타는 곳' : 'Where to board Firefly 01'}</p>
          {stop.rides.map(([ars, ko, en]) => (
            <div key={ars} className={styles.ride}>
              <strong>{ars}</strong>
              <span>{isKo ? ko : en}</span>
              <span className={ars === stop.shelter ? styles.match : styles.other}>
                {ars === stop.shelter
                  ? (isKo ? '쉼터와 같은 정류소' : 'Same stop')
                  : (isKo ? '쉼터와 다른 정류소' : 'Different stop')}
              </span>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

const sources = [
  ['https://www.junggu.seoul.kr/safety/content.jsp?code=216', '중구청 · 스마트쉼터 운영시간과 정류소 번호', 'Jung-gu · Shelter hours and stop IDs'],
  ['https://data.seoul.go.kr/dataList/OA-22311/F/1/datasetView.do', '서울 열린데이터광장 · 스마트쉼터 설치 자료 (2025년 5월 기준)', 'Seoul Open Data · Smart shelter installations (May 2025)'],
  ['https://council.ep.go.kr/viewer/minutes.do?uid=6114', '은평구의회 · 11월 13일 한파 시 지점별 운영 답변', 'Eunpyeong-gu Council · 13 November discussion of cold wave operations'],
  ['https://mediahub.seoul.go.kr/archives/2020181', '내 손안에 서울 · 버스정책과 온열의자 가동 기준 인터뷰', 'Seoul Bus Policy Division interview · Seat heating conditions'],
  ['https://safecity.seoul.go.kr/clmtCmpn/itrdt/oprtOvrvw.page?menuId=MENU_SSNS_000181', '서울안전누리 · 기후동행쉼터 종류와 운영시간', 'Seoul Safety Nuri · Climate shelter types and hours'],
  ['https://data.seoul.go.kr/dataList/OA-1095/F/1/datasetView.do', '서울 열린데이터광장 · 올빼미버스 정류소 (11월 2일 자료)', 'Seoul Open Data · Owl Bus stops (2 November data)'],
  ['https://mediahub.seoul.go.kr/archives/2020245', '내 손안에 서울 · 김지연 시민기자의 스마트쉼터 현장 기사', 'Seoul citizen reporter Kim Ji-yeon · A visit to winter shelters'],
] as const;

export function WinterSources({ isKo }: { isKo: boolean }) {
  return (
    <>
      <nav id="find-winter-shelter" className={styles.find} aria-label={isKo ? '주변 쉼터 찾기' : 'Find a shelter nearby'}>
        <a href="https://safecity.seoul.go.kr/clmtCmpn/srndgs/mapSvc.page?menuId=MENU_SSNS_000182">
          {isKo ? '기후동행쉼터 지도' : 'Find a climate shelter'} ↗
        </a>
        <a href="https://safecity.seoul.go.kr/distFclt/cfMapDs/cfMapDs.page?menuId=MENU_SSNS_000176">
          {isKo ? '서울안전누리 한파쉼터 찾기' : 'Find cold wave shelters'} ↗
        </a>
      </nav>
      <section className={styles.sources}>
        <h2>{isKo ? '자료 출처와 확인일' : 'Sources and date checked'}</h2>
        <p>{isKo
          ? '2026년 12월 14일에 아래 자료를 대조했습니다. 현장 개방 여부와 쉼터에서 승차점까지의 도보 시간은 확인하지 못했습니다.'
          : 'We checked these sources on 14 December 2026. We could not verify on-site access or walking times. The Firefly stop list is in English. Other sources are in Korean.'}</p>
        <ul>
          <li><a href={isKo ? 'https://mediahub.seoul.go.kr/archives/2020178'
            : 'https://english.seoul.go.kr/new-firefly-bus-service-to-light-up-seouls-nighttime-economy/'}>
            {isKo ? '서울시 · 반딧불이01 방면별 주요 정류소' : 'City of Seoul · Firefly 01 stops by direction'} ↗
          </a></li>
          {sources.map(([url, ko, en]) => <li key={url}><a href={url}>{isKo ? ko : en} ↗</a></li>)}
        </ul>
      </section>
    </>
  );
}
