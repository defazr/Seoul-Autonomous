import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getVerifiedRoutes, getRouteById } from '../../../../lib/routes';
import { routeContextKo } from '../../../../data/route-context/route-context.ko';
import { routeContextEn } from '../../../../data/route-context/route-context.en';
import type { VerifiedRouteId } from '../../../../lib/types/route-context';
import type { Stop } from '../../../../lib/types/route';
import { routing } from '../../../../i18n/routing';
import { StopsList } from '../../../../components/route-detail/StopsList';
import { getOfficialStopNameEn } from '../../../../lib/stops';
import { getApprovedStopPath } from '../../../../lib/stop-pages';
import { isHistoricalRoute, needsServiceCheck } from '../../../../lib/v2/map-links';
import { MapLinkButton } from '../../../../components/route-detail/MapLinkButton';
import { Pill } from '../../../../components/v2/ui/Pill';
import { Link } from '../../../../i18n/navigation';
import { Crumbs } from '../../../../components/v2/ui/Crumbs';
import { PageHero } from '../../../../components/v2/ui/PageHero';
import { breadcrumbJsonLd } from '../../../../lib/seo/jsonld';
import { buildPageMetadata } from '../../../../lib/seo/metadata';
import routesData from '../../../../data/routes.json';
import { buildGraph } from '../../../../lib/graph/graph-core.mjs';
import styles from './page.module.css';

// Phase 1B: shared-stop 관계는 Graph Core 파생으로만 계산한다 (routes.json 무수정).
// 모듈 로드 시 1회 파생하며, 입력 구조 위반은 GraphInputError 로 즉시 실패한다.
const transitGraph = buildGraph(routesData);

export function generateStaticParams() {
  const routes = getVerifiedRoutes();
  const params: { locale: string; id: string }[] = [];
  for (const locale of routing.locales) {
    for (const route of routes) {
      params.push({ locale, id: route.id });
    }
  }
  return params;
}
export const dynamicParams = false; // 생성 목록 밖 경로(다른 로케일·없는 id)는 요청 시점 notFound() 대신 정적 전역 404 로 (R3b-4 · 2026-10-18)

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const route = getRouteById(id);
  if (!route) return {};

  const t = await getTranslations({ locale, namespace: 'metadata' });
  const name = locale === 'ko' ? route.displayNameKo : route.displayName;

  return buildPageMetadata({
    locale,
    path: `/routes/${id}`,
    title: t('routeDetailTitle', { name }),
    description: isHistoricalRoute(id) ? (locale === 'ko' ? name + '의 이전 운행 기록입니다. 현재 운행 여부는 확인되지 않았습니다.' : name + ' past route information. Current service is unconfirmed.') : t('routeDetailDescription', { name }),
  });
}

function formatDays(days: string, t: (key: string) => string): string {
  if (days === 'weekday') return t('routeDetail.days.weekday');
  if (days === 'weekend') return t('routeDetail.days.weekend');
  if (days === 'daily') return t('routeDetail.days.daily');
  return t('routeDetail.days.unknown');
}

function formatHours(first: string, last: string): string {
  if (first === last) return first;
  return `${first} – ${last}`;
}

function formatDate(dateStr: string, isKo: boolean): string {
  const d = new Date(dateStr + 'T00:00:00');
  if (isKo) {
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export default async function RouteDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  setRequestLocale(locale); // 정적 프리렌더(next-intl) — 배포 전 점검 10-16
  const route = getRouteById(id);

  if (!route) {
    notFound();
  }

  const t = await getTranslations({ locale });
  const tp = await getTranslations({ locale, namespace: 'pages' });
  const isKo = locale === 'ko';

  const name = isKo ? route.displayNameKo : route.displayName;
  const subName = isKo ? route.displayName : route.displayNameKo;
  const stops = route.stops || [];

  const serviceEnd = route.serviceEnd ?? route.lastBus;
  const stopCount = route.id === 'cheonggye-a01' ? new Set(stops.map(s => s.stopId)).size : stops.length;
  const cityNotice = route.verifiedBy === 'seoul_city_notice';
  const historical = isHistoricalRoute(route.id);
  const review = route.originReview;
  const hoursLabel = review || route.id === 'simya-a21';
  const reviewLabel = isKo ? '기점 막차·금양빌딩 확인' : 'Last departure and Kumyang Building checked';
  const checked = formatDate(review?.checkedOn ?? route.lastChecked, isKo);
  const reviewText = isKo
    ? '서울시 노선기본정보와 정류소 순서를 TOPIS와 대조했습니다. 배차 간격은 공식 자료마다 달라 승차 전에 확인이 필요합니다.'
    : 'Seoul route and stop records were checked against TOPIS. Published intervals differ. Check the stop display before boarding.';
  const contextMap = isKo ? routeContextKo : routeContextEn;
  const context = contextMap[route.id as VerifiedRouteId];
  if (!context) {
    throw new Error(`Missing route context for route id: ${route.id}`);
  }

  // 26-C3: 노선 사실은 stop 배열에서만 파생한다. startPoint/endPoint 는 쓰지 않는다.
  // 26-C3.1: 계약 위반은 조건 없이 즉시 실패시킨다 (빈 답변을 조용히 렌더하지 않는다).
  if (stops.length === 0) {
    throw new Error(`Route ${route.id} has no stops`);
  }
  const turnaroundStops = stops.filter((stop) => stop.isTurnaround === true);
  if (turnaroundStops.length !== 1) {
    throw new Error(
      `Route ${route.id} must have exactly one turnaround stop, found ${turnaroundStops.length}`,
    );
  }
  const firstStop = stops[0];
  const turnaroundStop = turnaroundStops[0];
  const lastStop = stops[stops.length - 1];

  /** FAQ·주요 정류장·노선 사실이 공유하는 단일 표시명 resolver */
  const resolveStopName = (stop: Stop) =>
    isKo ? stop.nameKo : (getOfficialStopNameEn(stop.stopId) ?? stop.nameKo);

  const contextStops = context.keyStopIds.map((stopId) => {
    const stop = stops.find((item) => item.stopId === stopId);
    if (!stop) {
      throw new Error(`Route context stop ${stopId} is not part of ${route.id}`);
    }
    return { stopId, name: resolveStopName(stop) };
  });

  // 26-C3: FAQ q1 은 노선 id 가 아니라 stop 배열 구조로만 분기한다.
  const routeShape: 'sameStop' | 'sameNameReturn' | 'distinctTerminal' =
    firstStop.stopId === lastStop.stopId
      ? 'sameStop'
      : firstStop.nameKo === lastStop.nameKo
        ? 'sameNameReturn'
        : 'distinctTerminal';

  const boardingAnswer =
    routeShape === 'sameStop'
      ? t('routeDetail.aeo.a1SameStop', {
          first: resolveStopName(firstStop),
          turnaround: resolveStopName(turnaroundStop),
        })
      : routeShape === 'sameNameReturn'
        ? t('routeDetail.aeo.a1SameNameReturn', {
            first: resolveStopName(firstStop),
            turnaround: resolveStopName(turnaroundStop),
            last: resolveStopName(lastStop),
          })
        : t('routeDetail.aeo.a1DistinctTerminal', {
            first: resolveStopName(firstStop),
            turnaround: resolveStopName(turnaroundStop),
            last: resolveStopName(lastStop),
          });

  // Phase 1C: shared-stop UI 는 Graph relation 이 있는 노선에서만 자연 노출된다.
  // (Phase 1B 의 A21 전용 게이트는 전 노선 확대로 제거 — shared 가 없는 노선은
  //  아래 맵이 비어 요약·행 UI 가 자동 미생성된다. whitelist 없음.)
  // stopId → 이 정류장을 지나는 다른 fixed route. Stop 층 routeIds(Set) 기준이라
  // 같은 노선의 반복 occurrence 가 노선 수를 부풀리지 않는다.
  const otherRoutesByStopId = new Map<string, { routeId: string; name: string }[]>();
  const graphRoute = transitGraph.routes.find((r) => r.routeId === route.id);
  for (const visit of graphRoute?.visits ?? []) {
    if (otherRoutesByStopId.has(visit.stopId)) continue;
    const stopNode = transitGraph.stopsById.get(visit.stopId);
    const otherIds = [...(stopNode?.routeIds ?? [])].filter((rid) => !historical && !isHistoricalRoute(rid) && rid !== route.id);
    if (otherIds.length === 0) continue;
    otherRoutesByStopId.set(
      visit.stopId,
      otherIds.map((rid) => {
        const other = getRouteById(rid);
        return {
          routeId: rid,
          name: other ? (isKo ? other.displayNameKo : other.displayName) : rid,
        };
      }),
    );
  }
  // 요약 1줄: 닫힌 <details> 미리보기 3곳(첫·반환점·마지막)이 전부 비공유일 수 있어
  // 기능 발견성은 이 줄이 담당한다. 수치·노선 목록 전부 Graph 계산에서 파생 (하드코딩 금지).
  const connectedRoutes: { routeId: string; name: string }[] = [];
  for (const list of otherRoutesByStopId.values()) {
    for (const other of list) {
      if (!connectedRoutes.some((c) => c.routeId === other.routeId)) {
        connectedRoutes.push(other);
      }
    }
  }
  const sharedSummary =
    otherRoutesByStopId.size > 0
      ? {
          text: t('routeDetail.stops.sharedStopsSummary', {
            count: otherRoutesByStopId.size,
          }),
          routes: connectedRoutes,
        }
      : undefined;

  // 26-C2E: 표시명 해결은 서버에서 끝낸다 (SSOT 는 client bundle 로 나가지 않는다).
  // 보조줄 노출 여부는 StopsList 가 렌더 문맥(미리보기/전체)에 따라 결정한다.
  // 26-C2E.1: 영문 표시명의 유일한 출처는 공식 SSOT 다. 미스는 한국어명으로만 대체한다
  // (routes.json 의 legacy nameEn 은 표시 경로에서 사용하지 않는다).
  // Phase Stop-1E: Stage 1 에서 승인된 Stop 에만 상세 링크가 붙는다. 승인 목록에 없는
  // 정류장은 URL 자체가 없으므로 링크를 만들지 않는다 (행 렌더는 기존과 동일).
  const displayStops = stops.map((stop) => {
    const otherRoutes = otherRoutesByStopId.get(stop.stopId);
    const stopDetailHref = getApprovedStopPath(stop.stopId);
    if (isKo) {
      return {
        seq: stop.seq, ars: stop.stopId,
        displayName: stop.nameKo,
        isTurnaround: stop.isTurnaround,
        ...(otherRoutes ? { otherRoutes } : {}),
        ...(stopDetailHref ? { stopDetailHref } : {}),
      };
    }
    const officialNameEn = getOfficialStopNameEn(stop.stopId);
    return {
      seq: stop.seq, ars: stop.stopId,
      displayName: officialNameEn ?? stop.nameKo,
      secondaryName: officialNameEn ? stop.nameKo : undefined,
      isTurnaround: stop.isTurnaround,
      ...(otherRoutes ? { otherRoutes } : {}),
      ...(stopDetailHref ? { stopDetailHref } : {}),
    };
  });

  // 26-C2O: 공식 확인된 운영정보만 표시한다. 미확인 항목은 행 자체를 만들지 않는다.
  const fareCell = route.fare;
  const operatorCell = route.operator;
  const fareValue = fareCell.value;
  const showTemporaryFree =
    fareCell.verificationGrade === 'official_confirmed' &&
    fareCell.currentState === 'confirmed' &&
    fareValue?.kind === 'temporary_free';
  const showOperator =
    operatorCell.verificationGrade === 'official_confirmed' &&
    operatorCell.currentState === 'confirmed' &&
    !!operatorCell.value;
  const needsFareReverification = fareCell.currentState === 'reverification_required';

  const formatSourceDate = (iso: string) => {
    const [y, m, d] = iso.split('-');
    if (isKo) return `${y}.${m}.${d}`;
    const month = [
      'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
    ][Number(m) - 1];
    return `${month} ${Number(d)}, ${y}`;
  };

  // 공식확인 필드가 같은 출처를 공유하면 링크를 한 번만 보여준다.
  const operationalSources = [
    ...(showTemporaryFree ? fareCell.sources : []),
    ...(showOperator ? operatorCell.sources : []),
  ];
  const uniqueSources = operationalSources.filter(
    (s, i, arr) => arr.findIndex((x) => x.url === s.url) === i,
  );

  // FAQ q4: 가시 <dl> 만 조건부. FAQPage JSON-LD 는 만들지 않는다.
  const operationalScopeAnswer = showTemporaryFree
    ? t(fareValue?.kind === 'temporary_free' && fareValue.tagScope === 'boarding' ? 'routeDetail.aeo.a4Boarding' : 'routeDetail.aeo.a4TemporaryFree')
    : needsFareReverification
      ? t('routeDetail.aeo.a4Reverification')
      : t('routeDetail.aeo.a4scope');

  const statusKeyByLevel = {
    kakao_seoul_verified: 'verified',
    official_confirmed: 'officialConfirmed',
    official_pending: 'officialPending',
    community_reported: 'communityReported',
  } as const;
  const statusKey = statusKeyByLevel[route.verificationLevel] ?? 'verified';

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd([{ name: 'Home', path: '' }, { name: 'Routes', path: '/routes' }, { name, path: '/routes/' + route.id }], locale)) }}
      />
      <PageHero eyebrow={`${route.displayName.toUpperCase()} · ${tp('routeDetail.eyebrow')}`} title={name} lead={subName} crumbs={<Crumbs label={tp('crumbs')} items={[{ href: '/', label: t('shell.nav.home') }, { href: '/routes', label: t('routes.title') }, { label: name }]} />}>
        <div className={styles.heroMeta}>
          <Pill tone="accent" dot on={!needsServiceCheck(route.id)}>{review ? (isKo ? '배차 확인 필요' : 'Check interval') : needsServiceCheck(route.id) ? (isKo ? '운행 재확인 필요' : 'Check service first') : t(`status.${statusKey}`)}</Pill>
          <span className={styles.checkedDate}>{`${review ? reviewLabel : t('routeDetail.info.verified')} ${checked}`}</span>
        </div>
        {!historical && <p className={styles.disclaimer}>{review ? reviewText : t(cityNotice ? 'routeDetail.noticeDisclaimer' : 'routeDetail.disclaimer')}</p>}
        {needsServiceCheck(route.id) && <p className={styles.disclaimer}>
          {route.id === 'simya-a21'
            ? (isKo ? '심야A21은 현재 운행 여부를 확인 중입니다. 기존 시간표의 기점 막차는 03시 40분입니다. 상암A21과 구분하세요.' : 'Current service is unconfirmed. 03:40 is the listed last departure from the origin. Check for 심야A21, not 상암A21.')
            : route.id === 'dongjak-a01'
              ? (isKo ? '기점 막차는 숭실대중문앞(20170)에서 출발합니다. 금양빌딩에 도착하는 시간과 다릅니다.' : 'The last departure is from stop 20170. It does not indicate the arrival time at Kumyang Building.')
              : (isKo ? '서울시 11월 노선 목록에서 확인되지 않았습니다. 아래는 이전 안내입니다. 운행 여부를 먼저 확인하세요.' : 'Missing from the November city route list. The information below is historical. Confirm service before travelling.')}
        </p>}
      </PageHero>
      <div className="v2-wrap v2-body">
      {/* Route context */}
      <section
        className={styles.contextSection}
        aria-labelledby="route-context-title"
      >
        <h2 id="route-context-title">{historical ? (isKo ? '이전 운행 기록 · 현재 운행 미확인' : 'Past route · Current service unconfirmed') : t('routeDetail.context.title')}</h2>
        <p className={styles.contextBody}>{context.overview}</p>

        <h3 className={styles.contextSubTitle}>
          {t('routeDetail.context.patternTitle')}
        </h3>
        <p className={styles.contextBody}>{context.routePattern.split(/(\b\d{1,2}:\d{2})/g).map((part, i) => i % 2 ? <span className={styles.clock} key={i}>{part}</span> : part)}</p>

        <h3 className={styles.contextSubTitle}>
          {t('routeDetail.context.factsTitle')}
        </h3>
        <dl className={styles.factList}>
          <div className={styles.factRow}>
            <dt className={styles.factLabel}>
              {t('routeDetail.context.firstStop')}
            </dt>
            <dd className={styles.factValue}>{resolveStopName(firstStop)}</dd>
          </div>
          <div className={styles.factRow}>
            <dt className={styles.factLabel}>
              {t('routeDetail.context.turnaround')}
            </dt>
            <dd className={styles.factValue}>
              {resolveStopName(turnaroundStop)}
            </dd>
          </div>
          <div className={styles.factRow}>
            <dt className={styles.factLabel}>
              {t('routeDetail.context.lastStop')}
            </dt>
            <dd className={styles.factValue}>{resolveStopName(lastStop)}</dd>
          </div>
          <div className={styles.factRow}>
            <dt className={styles.factLabel}>
              {hoursLabel ? (isKo ? '기점 출발 기준' : 'Departures from origin') : t('routeDetail.context.serviceHours')}
            </dt>
            <dd className={styles.factValue}>
              {formatHours(route.firstBus, serviceEnd)}
            </dd>
          </div>
        </dl>

        <h3 className={styles.contextSubTitle}>
          {t('routeDetail.context.keyStopsTitle')}
        </h3>
        <ul className={styles.keyStopList}>
          {contextStops.map((s) => (
            <li key={s.stopId} className={styles.keyStopItem}>
              {s.name}
            </li>
          ))}
        </ul>

        <h3 className={styles.contextSubTitle}>
          {historical ? (isKo ? '탑승 전 확인' : 'Before you travel') : t('routeDetail.context.useCaseTitle')}
        </h3>
        <p className={styles.contextBody}>{historical ? (isKo ? '아래 시간표와 정류장 순서는 이전 기록입니다. 현재 운행 정보는 서울 TOPIS에서 확인하세요.' : 'Times and stops below are historical. Check with Seoul TOPIS before travelling.') : context.useCase}</p>
      </section>

      {/* 2-column layout */}
      <div className={styles.twoColumn}>
        {/* Left: Stops */}
        <div className={styles.mainCol}>
          {stops.length > 0 && (
            <div className={styles.stopsCard}>
              <div className={styles.sectionTitle}>
                {t('routeDetail.stopsSection')} ({stopCount})
              </div>
              <StopsList
                  stops={displayStops}
                  expandLabel={t('routeDetail.expandStops', {
                    count: stopCount,
                  })}
                  collapseLabel={t('routeDetail.collapseStops')}
                  stopDetailLabel={t('routeDetail.stops.stopDetailLink')}
                  {...(sharedSummary
                    ? {
                        sharedSummary,
                        otherRoutesLabel: t('routeDetail.stops.otherRoutes'),
                      }
                    : {})}
                />
            </div>
          )}
        </div>

        {/* Right: Sidebar */}
        <aside className={styles.sidebar}>
          <div className={styles.sidebarSticky}>
            <div className={styles.sidebarCard}>
              <div className={styles.metaList}>
                {[
                  { label: hoursLabel ? (isKo ? '기점 출발 기준' : 'Departures from origin') : t('routeDetail.info.hours'), value: formatHours(route.firstBus, serviceEnd) },
                  ...(route.daysOfOperation !== 'Unknown' ? [{ label: t('routeDetail.info.days'), value: formatDays(route.daysOfOperation, t) }] : []),
                  { label: t('routeDetail.info.stops'), value: t('routeDetail.stopsCount', { count: stopCount }) },
                  { label: review ? reviewLabel : t('routeDetail.info.verified'), value: checked },
                ].map((item, i, arr) => (
                  <div key={i} className={`${styles.metaRow}${i < arr.length - 1 ? ` ${styles.metaRowBorder}` : ''}`}>
                    <span className={styles.metaLabel}>{item.label}</span>
                    <span className={item.value === '\u2014' ? styles.metaValueMuted : styles.metaValue}>
                      {item.value === 'Unknown' ? '\u2014' : item.value}
                    </span>
                  </div>
                ))}
              </div>

              {(showTemporaryFree || showOperator) && (
                <dl className={styles.opsList}>
                  {showTemporaryFree && (
                    <div className={styles.opsRow}>
                      <dt className={styles.opsLabel}>{t('routeDetail.operational.fare')}</dt>
                      <dd className={styles.opsValue}>
                        {t('routeDetail.operational.temporaryFree')}
                        {fareValue?.kind === 'temporary_free' && fareValue.cardTagRequired && (
                          <span className={styles.opsNote}>
                            {t(fareValue.tagScope === 'boarding' ? 'routeDetail.operational.boardingTag' : 'routeDetail.operational.cardTagRequired')}
                          </span>
                        )}
                      </dd>
                    </div>
                  )}
                  {showOperator && (
                    <div className={styles.opsRow}>
                      <dt className={styles.opsLabel}>{t('routeDetail.operational.operator')}</dt>
                      <dd className={styles.opsValue}>
                        {operatorCell.value?.entities.map((e) => e.name).join(', ')}
                      </dd>
                    </div>
                  )}
                  {uniqueSources.length > 0 && (
                    <div className={styles.opsSource}>
                      {uniqueSources.map((s) => (
                        <a
                          key={s.url}
                          className={styles.opsSourceLink}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {`${t('routeDetail.operational.sourcePrefix')}: ${s.publisher} · ${formatSourceDate(s.publishedAt)}`}
                        </a>
                      ))}
                    </div>
                  )}
                </dl>
              )}

              {needsFareReverification && (
                <p className={styles.opsReverification}>
                  {t('routeDetail.operational.fareReverification')}
                </p>
              )}

              {historical ? <a className={styles.opsSourceLink} href="https://m.topis.seoul.go.kr/" rel="noopener noreferrer" target="_blank">{isKo ? '서울 TOPIS에서 운행 확인' : 'Check service on Seoul TOPIS'}</a> : <MapLinkButton
                displayNameKo={route.displayNameKo}
                id={route.id} ko={isKo}
                first={firstStop.stopId} turn={turnaroundStop.stopId} last={lastStop.stopId}
              />}
            </div>

            <Link href="/routes" className={styles.allRoutesLink}>
              ← {t('nav.viewAllRoutes')}
            </Link>
          </div>
        </aside>
      </div>

      {/* AEO FAQ section */}
      {!historical && <div className={styles.aeoSection}>
        <h2 className={styles.aeoTitle}>{t('routeDetail.aeo.sectionTitle')}</h2>
        <dl className={styles.aeoList}>
          <div className={styles.aeoItem}>
            <dt className={styles.aeoQ}>{t('routeDetail.aeo.q1')}</dt>
            <dd className={styles.aeoA}>{boardingAnswer}</dd>
          </div>
          <div className={styles.aeoItem}>
            <dt className={styles.aeoQ}>{t('routeDetail.aeo.q2')}</dt>
            <dd className={styles.aeoA}>
              {review
                ? (isKo ? '기점 20170에서 첫차 ' + route.firstBus + ', 막차 ' + route.lastBus + '에 출발합니다.' : 'Departures from stop 20170 run from ' + route.firstBus + ' to ' + route.lastBus + '.')
                : route.serviceEnd
                ? t('routeDetail.aeo.a2End', { first: route.firstBus, last: route.lastBus, end: route.serviceEnd })
                : route.firstBus === route.lastBus
                ? t('routeDetail.aeo.a2Single', { firstBus: route.firstBus })
                : route.id === 'simya-a21'
                ? (isKo ? '기점 출발 기준 첫차 23:00, 막차 03:40입니다. 현재 운행 여부를 확인하세요.' : 'Listed departures from the origin run from 23:00 to 03:40. Confirm current service first.')
                : t('routeDetail.aeo.a2', { firstBus: route.firstBus, lastBus: route.lastBus })}
            </dd>
          </div>
          {(route.daysOfOperation !== 'Unknown' || route.headway !== 'Unknown') && (
          <div className={styles.aeoItem}>
            <dt className={styles.aeoQ}>{t('routeDetail.aeo.q3')}</dt>
            <dd className={styles.aeoA}>
              {route.daysOfOperation !== 'Unknown' && t('routeDetail.aeo.a3days', { days: formatDays(route.daysOfOperation, t) })}
              {route.daysOfOperation !== 'Unknown' && route.headway !== 'Unknown' && ' '}
              {review ? (isKo ? '배차 간격은 승차 전에 확인하세요.' : 'Check the interval before boarding.') : route.headway !== 'Unknown'
                ? t('routeDetail.aeo.a3headway', { headway: route.headway })
                : null}
            </dd>
          </div>
          )}
          <div className={styles.aeoItem}>
            <dt className={styles.aeoQ}>{t('routeDetail.aeo.q4')}</dt>
            <dd className={styles.aeoA}>{operationalScopeAnswer}</dd>
          </div>
          <div className={styles.aeoItem}>
            <dt className={styles.aeoQ}>{t('routeDetail.aeo.q5')}</dt>
            <dd className={styles.aeoA}>{t('routeDetail.aeo.a5')}</dd>
          </div>
          <div className={styles.aeoItem}>
            <dt className={styles.aeoQ}>{t('routeDetail.aeo.q6')}</dt>
            <dd className={styles.aeoA}>
              {t('routeDetail.aeo.a6')}
              {' '}
              <Link href="/how-to-ride" className={styles.aeoLink}>
                {t('routeDetail.aeo.a6link')}
              </Link>
            </dd>
          </div>
          <div className={styles.aeoItem}>
            <dt className={styles.aeoQ}>{t('routeDetail.aeo.q7')}</dt>
            <dd className={styles.aeoA}>
              {review ? reviewLabel + ' · ' + checked : t(cityNotice ? 'routeDetail.aeo.a7Notice' : 'routeDetail.aeo.a7', { date: formatDate(route.lastChecked, isKo) })}
            </dd>
          </div>
        </dl>
      </div>}

      {/* A21 → 심야버스 전체 노선도 CTA (ko만) */}
      {route.id === 'simya-a21' && locale === 'ko' && (
        <div className={styles.nightBusCta}>
          <p className={styles.nightBusCtaText}>
            오늘 이용할 올빼미버스 경로를 전체 노선도에서 찾아보세요.
          </p>
          <Link href="/night-bus-map" className={styles.nightBusCtaLink}>
            서울 심야버스 전체 노선도 보기 →
          </Link>
          <Link href="/hubs/dongdaemun-station" className={styles.nightBusCtaLink}>
            {tp('routeDetail.hubLink')} →
          </Link>
        </div>
      )}
      </div>
    </>
  );
}
