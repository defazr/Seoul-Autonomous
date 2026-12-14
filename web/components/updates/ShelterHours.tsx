import styles from './ShelterHours.module.css';

// Use the same hours for the printed times and the midnight-to-midnight bars.
const sites = [
  {
    ko: '중구 스마트쉼터',
    en: 'Jung-gu smart shelters',
    start: 5, end: 1,
    noteKo: '운영 시간 밖',
    noteEn: 'Outside opening hours',
  },
  {
    ko: '은평구 스마트쉼터',
    en: 'Eunpyeong-gu smart shelters',
    start: 4, end: 24,
    noteKo: '평소 운영 시간 밖. 한파특보 때는 지점별 확인이 필요합니다.',
    noteEn: 'Outside regular hours. Check local hours during cold wave alerts.',
  },
  {
    ko: '서울시 관리 중앙버스전용차로 정류소 온열의자',
    en: 'City-managed heated seats at median bus lane stops',
    start: 4, end: 24,
    noteKo: '가동 시간 밖. 보통 11월~이듬해 3월, 기온 18°C 이하일 때 가동합니다.',
    noteEn: 'Outside heating hours. Usually November to March, at 18°C or below.',
  },
  {
    ko: 'CU 기후동행쉼터 지정 점포',
    en: 'Designated CU climate shelters',
    start: 0, end: 24,
    noteKo: '동절기(11월~이듬해 3월) 원칙상 운영. 방문 전 지점별 시간을 확인하세요.',
    noteEn: 'Normally open in winter (November to March). Check branch hours first.',
  },
];

function hours(start: number, end: number, isKo: boolean) {
  if (start === 0 && end === 24) return isKo ? '24시간' : '24 hours';
  const time = (h: number) => `${String(h).padStart(2, '0')}:00`;
  if (end < start) {
    return isKo ? `${time(start)}–다음 날 ${time(end)}` : `${time(start)}–${time(end)} next day`;
  }
  return `${time(start)}–${time(end)}`;
}

export function ShelterHours({ isKo }: { isKo: boolean }) {
  return (
    <figure className={styles.chart}>
      <figcaption className={styles.key}>
        <span>{isKo ? '일반 운영시간 기준' : 'Regular hours'}</span>
        <span>{isKo ? '02:00 기준' : 'At 02:00'}</span>
      </figcaption>
      <div className={styles.axis} aria-hidden="true">
        <span>00</span><span>06</span><span>12</span><span>18</span><span>24</span>
      </div>
      <dl>
        {sites.map(({ ko, en, start, end, noteKo, noteEn }) => (
          <div key={ko} className={styles.row}>
            <dt>{isKo ? ko : en}</dt>
            <dd className={styles.hours}>{hours(start, end, isKo)}</dd>
            <dd className={styles.detail}>
              <div className={styles.track} aria-hidden="true">
                {end < start && <span style={{ gridColumn: `1 / ${end + 1}` }} />}
                <span style={{ gridColumn: `${start + 1} / ${end < start ? 25 : end + 1}` }} />
              </div>
              <strong>02:00</strong> {isKo ? noteKo : noteEn}
            </dd>
          </div>
        ))}
      </dl>
    </figure>
  );
}
