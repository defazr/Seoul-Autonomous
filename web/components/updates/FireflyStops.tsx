import { MapAnchor } from '../v2/ui/MapAnchor';
import { reviewedPin } from '../../lib/v2/reviewed-pins';
import { naverMapLink } from '../../lib/v2/map-links';
import styles from './FireflyStops.module.css';

type Stop = readonly [ars: string, ko: string, en: string];
type Pair = readonly [areaKo: string, areaEn: string, towardHongdae: Stop, towardGangnam: Stop];

// Seoul Bus Policy Division, 2026-11-26, appendix 3. Landmarks are wayfinding hints.
// Pair only unambiguous platforms. A hyphen or repeated name cannot identify a direction.
const stops: Pair[] = [
  ['반포한강공원', 'Banpo', ['22382', '반포대교 남단', 'Park entrance'], ['22381', '반포대교 남단', 'Park entrance']],
  ['서울역', 'Seoul Station', ['02282', '9번 출구', 'Exit 9'], ['02004', '환승센터 4번', 'Bus center, bay 4']],
  ['명동역', 'Myeong-dong', ['02149', '4번 출구', 'Exit 4'], ['02234', '7번 출구', 'Exit 7']],
  ['DDP 인근', 'Near DDP', ['02171', '역 9번 출구', 'Station Exit 9'], ['02170', '역 8번 출구', 'Station Exit 8']],
  ['광화문역', 'Gwanghwamun', ['01125', '7번 출구', 'Exit 7'], ['01009', '중앙차로', 'Median lane']],
];

export function FireflyStops({ isKo }: { isKo: boolean }) {
  const newTabLabel = isKo ? '(새 창)' : '(new tab)';
  const directions = isKo ? ['홍대 방면', '강남 방면'] : ['To Hongdae', 'To Gangnam'];
  function pin([ars, ko, en]: Stop, place: string, direction: string) {
    const hint = isKo ? ko : en;
    return (
      <><MapAnchor className={styles.pin} href={reviewedPin(ars)} newTabLabel={newTabLabel}
        ariaLabel={isKo ? `${place} ${direction} ${hint} 정류소 ${ars} 카카오맵 위치` : `${place}, ${direction}, ${hint}, stop ${ars}. Kakao Map pin`}>
        <span>{hint}</span><strong>{ars}<span aria-hidden="true"> ↗</span></strong>
      </MapAnchor>
      <a className="v2-pointer-only" href={naverMapLink(ko, ars)} target="_blank" rel="noopener noreferrer"
        aria-label={isKo ? `네이버지도 ${ars} 검색 (새 창)` : `Search Naver Map for ${ars} (new tab)`}>
        {isKo ? '네이버 검색' : 'Naver search'}
      </a></>
    );
  }
  return (
    <div className={styles.stops}>
      <p>{isKo ? '번호를 누르면 카카오맵에서 위치를 볼 수 있습니다. 앱 안내가 가리면 창 바깥을 눌러 보세요. 정류소 이름과 방면을 확인하세요.' : 'Tap a number for a Kakao Map pin. Tap outside the app prompt to see the map. Check the stop name and direction.'}</p>
      <table>
        <caption>{isKo ? '방면별 주요 정류소' : 'Selected stops by direction'}</caption>
        <thead><tr><th scope="col">{isKo ? '타는 곳' : 'Area'}</th>{directions.map(d => <th key={d} scope="col">{d}</th>)}</tr></thead>
        <tbody>
          {stops.map(([ko, en, west, south]) => (
            <tr key={ko}>
              <th scope="row">{isKo ? ko : en}</th>
              <td>{pin(west, isKo ? ko : en, directions[0])}</td>
              <td>{pin(south, isKo ? ko : en, directions[1])}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>{isKo ? '강남역에서 출발할 때는 ' : 'Starting in Gangnam? Use '}
        <MapAnchor href={reviewedPin('22010')} newTabLabel={newTabLabel}>
          {isKo ? '신분당선강남역(중) 22010' : 'Shinbundang Line Gangnam Station (Median Bus Lane) 22010'}
          <span aria-hidden="true"> ↗</span><span className="v2-sr">{isKo ? ' 카카오맵 위치' : ' Kakao Map pin'}</span>
        </MapAnchor>
      </p>
    </div>
  );
}
