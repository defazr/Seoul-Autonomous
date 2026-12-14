import { getNightBus } from '../../lib/night-bus/data';
import { kakaoMapLink, needsPinReview } from '../../lib/v2/map-links';
import { reviewedPin } from '../../lib/v2/reviewed-pins';
import { MapAnchor } from '../v2/ui/MapAnchor';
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

// OA-1095, 2026-11-02. Compare every matching visit at the precision used in the route snapshot.
type WinterPin = readonly [node: string, name: string, lat: number, lon: number, previousName?: string];
const winterPins: Record<string, WinterPin> = {
  '02174': ['101000075', '동대문역사문화공원', 37.567483, 127.00917],
  '02171': ['101000072', '동대문역사문화공원역9번출구', 37.5651726, 127.0077223],
  '02170': ['101000071', '동대문역사문화공원역8번출구', 37.5650528, 127.0072097],
  '02149': ['101000050', '명동역4번출구', 37.560657, 126.984917],
  '02234': ['101000335', '명동역7번출구', 37.560988, 126.985336, '퇴계로2가.명동역7번출구'],
  '02163': ['101000064', '을지로4가역10번출구', 37.566401, 126.9968473, '을지로4가.베스트웨스턴국도'],
  '12203': ['111000115', '연신내역.로데오거리', 37.6180133, 126.919655],
  '12184': ['111000096', '연신내역.로데오거리', 37.6178207, 126.9199962],
  '12205': ['111000117', '구산역4번출구', 37.611892, 126.917187],
  '12206': ['111000118', '구산역3번출구.예일여고', 37.610497, 126.916776],
};

function stopPin(ars: string) {
  if (needsPinReview(ars) || !Object.hasOwn(winterPins, ars)) return;
  const [node, name, lat, lon, previousName] = winterPins[ars];
  const network = getNightBus();
  const visits = network.byArs.get(ars);
  if (!visits?.length) return;
  for (const { routeNo, idx } of visits) {
    const stop = network.routeByNo.get(routeNo)?.stops[idx];
    if (!stop || stop.virtual || stop.arsId !== ars || stop.nodeId !== node ||
        stop.lat !== lat || stop.lon !== lon) return;
    if (stop.nameKo !== name && (!previousName || stop.nameKo !== previousName)) return;
  }
  const pin = kakaoMapLink(name, lat, lon);
  if (['02171', '02170', '02149', '02234'].includes(ars)) {
    const sharedPin = reviewedPin(ars);
    return sharedPin === pin ? sharedPin : undefined;
  }
  return pin;
}

function BoardingPin({ ars, direction, isKo }: { ars: string; direction: string; isKo: boolean }) {
  const href = stopPin(ars);
  if (!href) return <strong>{ars}</strong>;
  return (
    <MapAnchor href={href} className={styles.pin} newTabLabel={isKo ? '(새 창)' : '(new tab)'}
      ariaLabel={isKo ? `${ars} ${direction} 승차 위치를 카카오맵에서 보기` : `View stop ${ars} on Kakao Map. ${direction}`}>
      <strong>{ars}</strong>
      <span>{isKo ? '지도' : 'Map'} ↗</span>
    </MapAnchor>
  );
}

export function ShelterStops({ isKo }: { isKo: boolean }) {
  return (
    <div className={styles.places}>
      {stops.map(stop => (
        <section className={styles.place} key={stop.shelter} data-winter-stop={stop.shelter}>
          <h3>{isKo ? stop.ko : stop.en}</h3>
          <div className={styles.shelter}>
            <span>{isKo ? '쉼터 정류소' : 'Shelter stop'}</span>
            {stop.shelter === '02174'
              ? <BoardingPin ars={stop.shelter} direction={isKo ? 'DDP 앞 쉼터' : 'DDP shelter stop'} isKo={isKo} />
              : <strong>{stop.shelter}</strong>}
            <span>{stop.owl}</span>
          </div>
          <p className={styles.caption}>{isKo ? '반딧불이01 타는 곳' : 'Where to board Firefly 01'}</p>
          {stop.rides.map(([ars, ko, en]) => (
            <div key={ars} className={styles.ride}>
              <BoardingPin ars={ars} direction={isKo ? ko : en} isKo={isKo} />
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

// Only the boarding platforms are identified here. No shelter-to-stop match is implied.
const n75 = [
  {
    id: 'yeonsinnae', ko: '연신내역 · 로데오거리', en: 'Yeonsinnae Station · Rodeo Street',
    rides: [
      ['12203', '신림 방면', 'To Sillim'],
      ['12184', '진관동 방면', 'To Jingwan-dong'],
    ],
  },
  {
    id: 'gusan', ko: '구산역', en: 'Gusan Station',
    rides: [
      ['12205', '신림 방면 · 4번 출구', 'To Sillim · Exit 4'],
      ['12206', '신림 방면 · 다음 정류소 · 3번 출구', 'To Sillim · Next stop by Exit 3'],
    ],
  },
] as const;

export function ShelterN75Stops({ isKo }: { isKo: boolean }) {
  return (
    <div className={styles.places}>
      {n75.map(stop => (
        <section className={styles.place} key={stop.id} data-winter-stop={stop.id}>
          <h3>{isKo ? stop.ko : stop.en}</h3>
          <p className={styles.caption}>{isKo ? 'N75 타는 곳' : 'Where to board the N75'}</p>
          {stop.rides.map(([ars, ko, en]) => (
            <div key={ars} className={styles.ride}>
              <BoardingPin ars={ars} direction={isKo ? ko : en} isKo={isKo} />
              <span>{isKo ? ko : en}</span>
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
  ['https://www.welfarehello.com/community/hometownNews/건강한-겨울나기-은평구-한파종합대책-안내-한파쉼터-스마트-쉼터-제설대책-등--026ec9bc-e7e5-4d55-8a83-ac0eb881a8d2', '은평구 · 2026~2027 한파종합대책 안내 (웰로 게재본, 평시·특보 운영시간)', 'Eunpyeong-gu · 2026–27 winter guide on Wello (regular and alert hours)'],
  ['https://council.ep.go.kr/viewer/minutes.do?uid=6114', '은평구의회 · 11월 13일 행정복지위원회 회의록, 지점별 운영 방침', 'Eunpyeong-gu Council · 13 November discussion of cold wave operations'],
  ['https://mediahub.seoul.go.kr/archives/2020181', '내 손안에 서울 · 버스정책과 온열의자 가동 기준 인터뷰', 'Seoul Bus Policy Division interview · Seat heating conditions'],
  ['https://safecity.seoul.go.kr/clmtCmpn/itrdt/oprtOvrvw.page?menuId=MENU_SSNS_000181', '서울안전누리 · 기후동행쉼터 지정 수와 운영시간', 'Seoul Safety Nuri · Climate shelter counts and hours'],
  ['https://data.seoul.go.kr/dataList/OA-1095/F/1/datasetView.do', '서울 열린데이터광장 · 올빼미버스 정류소 (11월 2일 자료)', 'Seoul Open Data · Owl Bus stops (2 November data)'],
  ['https://mediahub.seoul.go.kr/archives/2020245', '내 손안에 서울 · 김지연 시민기자의 스마트쉼터 현장 기사', 'Seoul citizen reporter Kim Ji-yeon · A visit to winter shelters'],
] as const;

export function WinterFinder({ isKo }: { isKo: boolean }) {
  return (
    <nav className={styles.find} aria-label={isKo ? '주변 쉼터 찾기' : 'Find a shelter nearby'}>
      <a href="https://safecity.seoul.go.kr/clmtCmpn/srndgs/mapSvc.page?menuId=MENU_SSNS_000182">
        {isKo ? '기후동행쉼터 지도' : 'Find a climate shelter'} ↗
      </a>
      <a href="https://safecity.seoul.go.kr/distFclt/cfMapDs/cfMapDs.page?menuId=MENU_SSNS_000176">
        {isKo ? '서울안전누리 한파쉼터 찾기' : 'Find cold wave shelters'} ↗
      </a>
    </nav>
  );
}

export function WinterSources({ isKo }: { isKo: boolean }) {
  return (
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
  );
}
