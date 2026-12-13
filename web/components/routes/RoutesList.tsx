'use client';

import { isHistoricalRoute } from '../../lib/v2/map-links';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { RouteListItem, RobotaxiListItem } from '../../lib/types/route';
import { RouteCard } from '../v2/transit/RouteCard';
import { RobotaxiCard } from '../v2/transit/RobotaxiCard';
import { GroupCard } from '../v2/transit/GroupCard';
import { SearchBar, SegmentedControl } from '../v2/transit/Controls';
import { Pill } from '../v2/ui/Pill';
import styles from './RoutesList.module.css';

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
    </svg>
  );
}

function MoonStarIcon() {
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
      <path d="M17 4l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" />
    </svg>
  );
}

type RoutesListProps = {
  routes: RouteListItem[];
  services: RobotaxiListItem[];
  locale: string;
};

type Filter = 'ALL' | 'BUS' | 'TAXI';

const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, '');

function matchRouteQuery(route: RouteListItem, q: string): boolean {
  if (!q.trim()) return true;
  const nq = normalize(q);
  const fields = [
    route.displayName,
    route.displayNameKo,
    route.startPoint,
    route.startPointKo,
    route.endPoint,
    route.endPointKo,
  ];
  return fields.some((f) => normalize(f).includes(nq));
}

function matchServiceQuery(service: RobotaxiListItem, q: string): boolean {
  if (!q.trim()) return true;
  const nq = normalize(q);
  const fields = [
    service.displayName,
    service.displayNameKo,
    service.serviceArea,
    service.serviceAreaKo,
  ];
  return fields.some((f) => normalize(f).includes(nq));
}

export function RoutesList({ routes, services, locale }: RoutesListProps) {
  const t = useTranslations('routes');

  const [filter, setFilter] = useState<Filter>('ALL');
  const [query, setQuery] = useState('');

  const showBus = filter === 'ALL' || filter === 'BUS';
  const showTaxi = filter === 'ALL' || filter === 'TAXI';

  const allMatches = showBus ? routes.filter((r) => matchRouteQuery(r, query)) : [];
  const historical = allMatches.filter(r => isHistoricalRoute(r.id));
  const filteredBus = allMatches.filter(r => !isHistoricalRoute(r.id));
  const filteredTaxi = showTaxi ? services.filter((s) => matchServiceQuery(s, query)) : [];
  const total = allMatches.length + filteredTaxi.length;

  const filterOptions = [
    { value: 'ALL', label: t('filter.all') },
    { value: 'BUS', label: t('filter.bus') },
    { value: 'TAXI', label: t('filter.robotaxi') },
  ];

  const robotaxiLabels = {
    appRequired: t('robotaxi.appRequired'),
    checkBeforeRiding: t('robotaxi.checkBeforeRiding'),
    fareTitle: t('robotaxi.fareTitle'),
    hoursTitle: t('robotaxi.hoursTitle'),
    reservationTitle: t('robotaxi.reservationTitle'),
    reservationRealtimeCall: t('robotaxi.reservationRealtimeCall'),
    appTitle: t('robotaxi.appTitle'),
    appPurposes: t('robotaxi.appPurposes'),
    operatorTitle: t('robotaxi.operatorTitle'),
    sourcePrefix: t('robotaxi.sourcePrefix'),
    effectivePrefix: t('robotaxi.effectivePrefix'),
  };

  // Group card data
  const earlyRoutes = routes.filter((r) => {
    const hour = parseInt(r.firstBus.split(':')[0], 10);
    return hour < 5;
  });
  const lateRoutes = routes.filter((r) => {
    if (isHistoricalRoute(r.id)) return false;
    const fh = parseInt(r.firstBus.split(':')[0], 10);
    const lh = parseInt(r.lastBus.split(':')[0], 10);
    return fh >= 22 || lh >= 22;
  });
  const lateCount = lateRoutes.length + services.length;

  function getTimeRange(rts: RouteListItem[], night = false): string {
    if (!rts.length) return '';
    const minutes = (time: string) => {
      const [hours, mins] = time.split(':').map(Number);
      return (hours + (night && hours < 12 ? 24 : 0)) * 60 + mins;
    };
    const times = rts.flatMap(route => [minutes(route.firstBus), minutes(route.serviceEnd ?? route.lastBus)]);
    const first = Math.min(...times), end = Math.max(...times);
    const display = (value: number) => {
      const time = [Math.floor(value / 60) % 24, value % 60].map(n => String(n).padStart(2, '0')).join(':');
      return value >= 1440 ? t('groups.nextDay', { time }) : time;
    };
    return first === end ? display(first) : `${display(first)}–${display(end)}`;
  }

  const lateMeta = [
    lateRoutes.length ? t('groups.lateBusMeta', { count: lateRoutes.length }) : '',
    services.length ? t('groups.taxiServices', { count: services.length }) : '',
  ].filter(Boolean).join(' · ');

  return (
    <div className={styles.container}>
      <SearchBar
        value={query}
        onChange={setQuery}
        placeholder={t('search.placeholder')}
      />

      <div className={styles.controls}>
        <SegmentedControl options={filterOptions} value={filter} onChange={(v) => setFilter(v as Filter)} label={t('filterLabel')} />
        <Pill tone="accent">
          {!filteredBus.length && !filteredTaxi.length && historical.length ? (locale === 'ko' ? '이전 기록만 있음' : 'Past listings only') : filter === 'ALL'
            ? t('countAll', { busCount: filteredBus.length, robotaxiCount: filteredTaxi.length })
            : filter === 'BUS'
              ? t('countBus', { count: filteredBus.length })
              : t('countTaxi', { count: filteredTaxi.length })}
        </Pill>
      </div>

      {(earlyRoutes.length > 0 || lateCount > 0) && (
        <div className={styles.groupGrid}>
          {earlyRoutes.length > 0 && (
            <GroupCard
              href="/routes/early-morning"
              icon={<MoonIcon />}
              title={t('groups.earlyMorningTitle')}
              meta={t('groups.meta', { count: earlyRoutes.length, range: getTimeRange(earlyRoutes) })}
            />
          )}
          {lateCount > 0 && (
            <GroupCard
              href="/routes/late-night"
              icon={<MoonStarIcon />}
              title={t('groups.lateNightTitle')}
              meta={lateMeta}
            />
          )}
        </div>
      )}

      {filteredBus.length > 0 && (
        <>
          <div className={styles.sectionLabel}>
            <span className={styles.sectionLabelText}>{t('section.verified')}</span>
            <span className={styles.sectionCount}>
              {String(filteredBus.length).padStart(2, '0')}
            </span>
          </div>
          <div className={`${styles.list}${filteredBus.length === 1 ? ` ${styles.listSingle}` : ''}`}>
            {filteredBus.map((route) => (
              <RouteCard key={route.id} route={route} locale={locale} />
            ))}
          </div>
        </>
      )}

      {filteredTaxi.length > 0 && (
        <>
          <div className={styles.sectionLabel}>
            <span className={styles.sectionLabelText}>{t('section.robotaxi')}</span>
            <span className={styles.sectionCount}>
              {String(filteredTaxi.length).padStart(2, '0')}
            </span>
          </div>
          <div className={`${styles.list}${filteredTaxi.length === 1 ? ` ${styles.listSingle}` : ''}`}>
            {filteredTaxi.map((svc) => (
              <RobotaxiCard
                key={svc.id}
                service={svc}
                locale={locale}
                labels={robotaxiLabels}
              />
            ))}
          </div>
        </>
      )}

      {historical.length > 0 && (
        <section aria-labelledby="archived-heading" data-previous-routes>
          <h2 className={styles.sectionLabel} id="archived-heading">
            {locale === 'ko' ? '이전 노선 기록 · 현재 운행 미확인' : 'Past listings · Current service unconfirmed'}
          </h2>
          <div className={styles.list}>
            {historical.map(route => <RouteCard key={route.id} route={route} locale={locale} />)}
          </div>
        </section>
      )}

      {total === 0 && (
        <div className={styles.empty}>
          {query.trim() ? t('search.empty') : t('empty')}
        </div>
      )}

    </div>
  );
}
