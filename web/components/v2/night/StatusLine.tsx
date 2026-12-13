'use client';

import { useTranslations } from 'next-intl';
import { HomeIcon } from '../home/HomeIcon';
import { useNightStatus, type ScheduleItem } from './useNightStatus';
import styles from './StatusLine.module.css';

/** 홈 상단 상태줄 — "운행표 기준 n/14 노선 운행 시간대 · 기준 HH:MM KST". 도착정보가 아니라는 뜻을 문구에 고정. */
export function StatusLine({ schedule, owlTotal }: { schedule: ScheduleItem[]; owlTotal: number }) {
  const t = useTranslations('nightHome.status');
  const st = useNightStatus(schedule);
  const owlRunning = st.running.size;
  let text: React.ReactNode = t('init');
  if (st.ready) {
    if (owlRunning > 0) text = t.rich('running', { n: owlRunning, total: owlTotal, b: (c) => <b>{c}</b> });
    else text = t('checkTimes');

  }
  return (
    <div className={styles.status}>
      <span className={styles.item}><HomeIcon name="clock" size={18}/><span>{text}</span></span>
      {st.ready && <span className={styles.scope}>{t('checkService')}</span>}
      <span className={styles.item}><span>{t.rich('basis', { time: st.time, b: (c) => <b>{c}</b> })}</span>{st.pinned && <span className={styles.pin}>{t('pinned')}</span>}</span>
    </div>
  );
}
