import { MapAnchor } from '../v2/ui/MapAnchor';
import { routeSearch } from '../../lib/v2/map-links';
import { reviewedPin } from '../../lib/v2/reviewed-pins';
import styles from './MapLinkButton.module.css';

type MapLinkButtonProps = {
  displayNameKo: string;
  id: string;
  ko: boolean;
  first: string;
  turn: string;
  last: string;
};

function ExternalLinkIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width={15}
      height={15}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
     aria-hidden="true">
      <path d="M18 13v6a2 2 0 01-2 2H5a2 2 0 01-2-2V8a2 2 0 012-2h6M15 3h6v6M10 14L21 3" />
    </svg>
  );
}

export function MapLinkButton({ id, displayNameKo, ko, first, turn, last }: MapLinkButtonProps) {
  const route = routeSearch(id, displayNameKo);
  const pin = id === 'simya-a21' && first === '01037' ? reviewedPin(first) : undefined;
  const href = route ?? pin;
  return (
    <div className={styles.container}>
      <p className={styles.hint}>
        <strong lang="ko">{displayNameKo}</strong> · {ko ? '기점 → 회차 → 마지막 정류소' : 'Start → turn → last stop'}<br />
        <bdi>{first} → {turn} → {last}</bdi>
      </p>
      {href && <MapAnchor href={href} className={styles.link} newTabLabel={ko ? '(새 창)' : '(new tab)'}>
        <ExternalLinkIcon />
        {route ? (ko ? '카카오맵 노선 검색' : 'Search routes in Kakao Map')
          : (ko ? '카카오맵 기점 위치 · 01037' : 'Kakao Map · start at 01037')}
      </MapAnchor>}
      <p className={styles.hint}>
        {route
          ? ko ? '검색 결과에서 서울 노선명과 방면을 확인하세요.' : 'Match the Seoul route name and direction in the results.'
          : ko ? '카카오맵 노선 검색에서는 확인되지 않았습니다. 지도에서 탈 곳의 다섯 자리 번호를 검색한 뒤 정류장 이름과 방면을 맞춰 보세요.'
            : 'No matching route appeared in Kakao Map. Search by the five-digit stop number and compare the name and direction.'}
        {pin && (ko ? ' 앱 안내가 가리면 창 바깥을 누르세요. 이 핀은 기점 위치만 표시합니다. 돌아오는 동대문역은 01023입니다.' : ' Tap outside the app prompt to see the pin. It marks only the first stop. The return stop is 01023.')}
      </p>
    </div>
  );
}
