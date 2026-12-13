import { onColor } from '../../../../lib/v2/route-color';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { Metadata } from 'next';
import { Link } from '../../../../i18n/navigation';
import { SITE_URL, SITE_NAME } from '../../../../lib/seo/config';
import { Crumbs } from '../../../../components/v2/ui/Crumbs';
import { CONTACT_MAIL } from '../../../../components/v2/shell/Footer';
import { breadcrumbJsonLd } from '../../../../lib/seo/jsonld';
import { R3A_HUBS, R3A_NIGHT_ROUTES } from '../../../../lib/night-bus/registry';
import { NIGHT_META, routeColor } from '../../../../lib/night-bus/data';
import { getHub, hubPlatforms, hubGeoJson, relatedHubs, routesOf } from '../../../../lib/night-bus/hubs';
import { destinationLabel } from '../../../../components/night-bus/boardingNames';
import { Boarding } from '../../../../components/night-bus/Boarding';
import styles from './page.module.css';

export function generateStaticParams() { return ['ko','en'].flatMap(locale => R3A_HUBS.map(slug => ({ locale, slug }))); }
export const dynamicParams = false;
const OG_IMAGE_URL = `${SITE_URL}/og/night-bus-map-og.jpg`;
const exposed = (slug: string) => (R3A_HUBS as readonly string[]).includes(slug);
const routeExposed = (no: string) => (R3A_NIGHT_ROUTES as readonly string[]).includes(no);

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params; const hub = getHub(slug);
  if ((locale !== 'ko' && locale !== 'en') || !hub || !exposed(slug)) return {};
  const en = locale === 'en';
  const title = en ? `Owl Bus stops at ${hub.nameEn} | ${hub.routes.slice(0, 3).join(' · ')}` : `${hub.nameKo} 심야버스 타는 곳｜${hub.routes.slice(0, 3).join('·')} 정류장`;
  const description = en
    ? `Find a boarding stop at ${hub.nameEn} for ${hub.routes.join(', ')}. Match the five-digit ID and direction to the sign, check departures and plan a trip.`
    : `${hub.nameKo}에서 타는 올빼미버스 ${hub.routes.length}개 노선(${hub.routes.join(', ')})의 정류소 번호와 방면, 운행표, 도착정보 확인 방법. 서울시 공식 정류소 위치(${NIGHT_META.stopsSource.snapshot}) 기준.`;
  const url = `${SITE_URL}/${locale}/hubs/${slug}`;
  const alt = en ? 'Seoul Owl Bus network' : '서울 심야버스 노선도';
  const languages = { ko: `${SITE_URL}/ko/hubs/${slug}`, en: `${SITE_URL}/en/hubs/${slug}`, 'x-default': `${SITE_URL}/en/hubs/${slug}` };
  return { title, description, alternates: { canonical: url, languages }, openGraph: { title, description, url, siteName: SITE_NAME, type: 'website', locale: en ? 'en_US' : 'ko_KR', images: [{ url: OG_IMAGE_URL, secureUrl: OG_IMAGE_URL, width: 1200, height: 630, alt }] }, twitter: { card: 'summary_large_image', title, description, images: [{ url: OG_IMAGE_URL, alt }] } };
}

export default async function HubPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params; const hub = getHub(slug);
  setRequestLocale(locale); // 정적 프리렌더(next-intl) — 배포 전 점검 10-16
  if ((locale !== 'ko' && locale !== 'en') || !hub || !exposed(slug)) notFound();
  const en = locale === 'en';
  const copy = (ko: string, english: string) => en ? english : ko;
  const name = copy(hub.nameKo, hub.nameEn);
  const t = await getTranslations({ locale, namespace: 'hubs' });
  const tp = await getTranslations({ locale, namespace: 'pages' });
  const ts = await getTranslations({ locale, namespace: 'shell' });
  const mapLabels = { kakao: tp('map.kakao'), naver: tp('map.naver'), aria: tp('map.aria'), newTab: tp('map.newTab') };
  const platforms = hubPlatforms(hub); const geo = hubGeoJson(hub); const routes = routesOf(hub); const related = relatedHubs(hub);
  const colors = Object.fromEntries(routes.map((r) => [r.no, routeColor(r)]));
  const jsonLd = breadcrumbJsonLd([{ name: 'Home', path: '' }, { name: t('crumbMap'), path: '/night-bus-map' }, { name, path: `/hubs/${slug}` }], locale);
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <div className={'v2-wrap ' + styles.page}>
        <header className={styles.top}>
          <Crumbs label={tp('crumbs')} items={[{ href: '/', label: ts('nav.home') }, { href: '/night-bus-map', label: t('crumbMap') }, { label: name }]} />
          <div className={styles.heading}>
            <h1>{copy(name + ' 심야버스 타는 곳', 'Owl Bus stops at ' + name)}</h1>
            <a href="#board-title" className={styles.skip}>{copy('운행표와 전체 노선도', 'Timetable & map')} ↓</a>
          </div>
          <p className={styles.note}>{en ? `${routes.length} routes · ${platforms.length} stops` : `올빼미버스 ${routes.length}개 노선 · 정류장 ${platforms.length}곳`}</p>
        </header>
        <Boarding key={slug} platforms={platforms} colors={colors} mapLabels={mapLabels}
          nearby={geo.nearby} center={[hub.lon, hub.lat]}
          liveLabels={{ select: t('liveSelect'), button: t('liveButton'), loading: t('liveLoading'), basis: t.raw('liveBasis'), error: t('liveError'), empty: t('liveEmpty'), note: t('liveFootnote') }} />
        <section className={styles.section} aria-labelledby="board-title">
          <h2 id="board-title" className={styles.h2}>{copy('노선별 운행표와 전체 노선도', 'Departures and route map')}</h2>
          <p className={styles.note}>{copy('시각은 각 노선의 기점 출발 기준입니다. ' + name + '에 도착하는 시각은 정류장 전광판에서 확인하세요.', 'Times are departures from each route’s starting point. Check the stop display for arrivals at ' + name + '.')}</p>
          <ul className={styles.board}>
            {routes.map((r) => (
              <li key={r.no} className={styles.brow}>
                <span className={styles.bno} style={{ background: colors[r.no], color: onColor(colors[r.no]) }}>{r.no}</span>
                <div className={styles.bmain}>
                  <strong>{r.ends.map(end => en ? destinationLabel(end) : end).join(' ↔ ')}</strong>
                  {r.official && <span className={styles.bsched}>
                    {copy('기점 첫차', 'First')} {r.official.firstBus} · {copy('막차', 'Last')} {r.official.lastBus} · {copy('배차', 'Interval')} {r.no === 'N51' ? copy('확인 필요', 'unconfirmed') : en ? r.official.headway.replace('분',' min').replace('~','–') : r.official.headway}
                  </span>}
                </div>
                <div className={styles.actions}>
                  {routeExposed(r.no) && <Link href={'/night-bus/' + r.no.toLowerCase()} locale={en && r.no === 'N31' ? 'en' : 'ko'} aria-label={r.no + copy(' 이용 안내', r.no === 'N31' ? ' guide' : ' guide in Korean')}>{copy('이용 안내', r.no === 'N31' ? 'Guide' : 'Guide (KO)')}</Link>}
                  <Link href={'/night-bus-map?line=' + r.no} locale="ko" aria-label={copy('전체 노선도에서 ' + r.no + ' 강조', 'Show ' + r.no + ' on the Korean route map')}>{copy('노선도에서 보기', 'Route map (KO)')} →</Link>
                </div>
              </li>
            ))}
          </ul>
          <p className={styles.note}>{copy('전체 노선도는 Seoul Autonomous가 직접 그린 도식입니다. 선택한 노선이 강조되며, 실제 거리와 승차 위치는 위 지도에서 확인할 수 있습니다.', 'The Seoul Autonomous route map highlights your chosen route. Use the street map above to find your boarding point.')}</p>
        </section>
        {related.length > 0 && <section className={styles.section} aria-labelledby="rel-title">
          <h2 id="rel-title" className={styles.h2}>{t('relatedTitle')}</h2>
          <ul className={styles.related}>{related.filter(h => exposed(h.slug)).map(h =>
            <li key={h.slug}><Link href={'/hubs/' + h.slug}>{copy(h.nameKo + ' 승차 안내', h.nameEn + ' stops')} →</Link>
              <span>{h.routes.filter(no => hub.routes.includes(no)).join(' · ')}</span></li>)}</ul>
          {related.some(h => !exposed(h.slug)) && <details className={styles.more}>
            <summary>{copy('다른 경유지와 공통 노선 보기', 'Other places on these routes')}</summary>
            <ul className={styles.related}>{related.filter(h => !exposed(h.slug)).map(h =>
              <li key={h.slug}>{copy(h.nameKo,h.nameEn)}<span>{h.routes.filter(no => hub.routes.includes(no)).join(' · ')}</span></li>)}</ul>
          </details>}
        </section>}
        <section className={styles.section} aria-labelledby="src-title">
          <h2 id="src-title" className={styles.h2}>{copy('교통 정보 출처', 'Sources')}</h2>
          <ul className={styles.sources}>
            <li>{t('sourceStops', { snapshot: NIGHT_META.stopsSource.snapshot })}</li>
            <li>{copy('운행표 · 서울시 버스정책과','Seoul bus timetable')} · {NIGHT_META.scheduleSource.title} · {NIGHT_META.scheduleSource.revisedOn}</li>
            <li>{copy('N37·N75 기점 첫차와 N51 기점 막차를 서울시 노선기본정보 및 TOPIS와 대조한 날짜', 'First departures on N37 and N75 and last departure on N51 checked against Seoul route data and TOPIS')} · {NIGHT_META.originReview.checkedOn}</li>
            {en && <li><a className={styles.mail} href="https://data.seoul.go.kr/dataList/OA-12830/F/1/datasetView.do">English stop names · Seoul Open Data, 2026-09-07</a></li>}
            <li>{t('sourceLive')}</li>
          </ul>
          <p className={styles.note}>{t('report')} · <a className={styles.mail} href={'mailto:' + CONTACT_MAIL + '?subject=' + encodeURIComponent('[제보] ' + hub.nameKo + ' 승차 안내')}>{CONTACT_MAIL}</a></p>
        </section>
      </div>
    </>
  );
}
