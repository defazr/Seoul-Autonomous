import { getAllUpdates } from '../../data/updates';
import { SearchJump } from '../../components/v2/home/SearchJump';
import { buildClientDoc } from '../../lib/night-bus/client-doc';
import type { CSSProperties } from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '../../i18n/navigation';
import { websiteJsonLd } from '../../lib/seo/jsonld';
import { buildPageMetadata } from '../../lib/seo/metadata';
import { getNightBus, HUBS, NIGHT_META } from '../../lib/night-bus/data';
import { allRouteLines, NODES, RIVER, SCHEMATIC_VB, HUB_NODE, shortName } from '../../lib/night-bus/schematic';
import { R3A_NIGHT_ROUTES, R3A_HUBS } from '../../lib/night-bus/registry';
import { getRouteById } from '../../lib/routes';
import { NIGHT_BUS_GUIDE_PATH } from '../../lib/nav';
import { routeDisplayColor } from '../../lib/v2/route-color';
import { Section } from '../../components/v2/ui/Section';
import { Card } from '../../components/v2/ui/Card';
import { RouteChip } from '../../components/v2/ui/Chip';
import { SourceBlock, ReportLine } from '../../components/v2/ui/SourceBlock';
import { StatusLine } from '../../components/v2/night/StatusLine';
import { NextIntlClientProvider } from 'next-intl';
import { clientMessages } from '../../lib/v2/client-messages';
import { SearchProvider } from '../../components/v2/home/SearchContext';
import { HeroMap } from '../../components/v2/home/HeroMap';
import { AskCard } from '../../components/v2/home/AskCard';
import { ResultStage } from '../../components/v2/home/ResultStage';
import { HubCardActions } from '../../components/v2/home/HubCardActions';
import { CONTACT_MAIL } from '../../components/v2/shell/Footer';
import { HomeIcon } from '../../components/v2/home/HomeIcon';
import styles from '../../components/v2/home/home.module.css';

/** 모바일 히어로 뷰박스 — 시안 v2.3 과 같은 값 (카드 뒤로 도심부가 오도록). 작도 무수정. */
const MOBILE_VB = { x: 110, y: 17, w: 2200, h: 1436 };
const EXAMPLES: [string, string][] = [['홍대입구역', '강남역'], ['사당자동차학원', '청량리역환승센터'], ['노원역', '강남역']];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'metadata' });
  return buildPageMetadata({ locale, path: '', title: t('homeTitle'), description: t('homeDescription') });
}

/** 서울 심야버스 검색, 원작 노선도, 거점별 출발 및 노선별 안내. */
export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale); // 정적 프리렌더(next-intl) — 배포 전 점검 10-16
  const t = await getTranslations({ locale, namespace: 'nightHome' });
  const ko = locale === 'ko';
  // The site is statically generated. Future-dated entries appear only on a later build.
  const buildDateKst = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date());
  const recentUpdates = getAllUpdates()
    .filter((entry) => /^\d{4}-\d{2}-\d{2}$/.test(entry.date) && entry.date <= buildDateKst && (!entry.customRender || ko))
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);

  const nb = getNightBus();
  const owl = nb.routes.filter((r) => r.category === 'owl' && r.official);
  const a21 = getRouteById('simya-a21');
  const owlSchedule = owl.map((r) => ({ no: r.no, first: r.official!.firstBus, last: r.official!.lastBus }));
  const schedule = owlSchedule; // Only the 14 Owl routes contribute to the timetable indicator.
  const examples: [string, string][] = ko ? EXAMPLES : [['Hongdae', 'Gangnam']];
  const lines = allRouteLines().map((l) => ({ ...l, color: routeDisplayColor(l.no, l.color) }));
  const hubMarks = HUBS.flatMap((h) => { const node = HUB_NODE[h.slug]; const p = node ? NODES[node] : undefined; return p ? [{ label: shortName(node), x: p[0], y: p[1] }] : []; });
  const exposedRoute = (no: string) => (R3A_NIGHT_ROUTES as readonly string[]).includes(no);
  const exposedHub = (slug: string) => (R3A_HUBS as readonly string[]).includes(slug);
  const hubName = (h: (typeof HUBS)[number]) => (ko ? h.nameKo : h.nameEn);
  const meta = { stopsSnapshot: NIGHT_META.stopsSource.snapshot, scheduleRevisedOn: NIGHT_META.scheduleSource.revisedOn, originCheckedOn: NIGHT_META.originReview.checkedOn };

  const popularHubs = HUBS.filter((h) => exposedHub(h.slug));
  const otherHubs = HUBS.filter((h) => !exposedHub(h.slug));
  const popularRoutes = owl.filter((r) => exposedRoute(r.no));
  const otherRoutes = owl.filter((r) => !exposedRoute(r.no));

  const hubCard = (h: (typeof HUBS)[number]) => (
    <li key={h.slug} className={styles.hub}>
      <div className={styles.hubHeader}>
        <div>
          <h3 className={styles.hubName}>{hubName(h)}</h3>
          {!ko && <div className={styles.hubSub} lang="ko">{h.nameKo}</div>}
        </div>
        <div className={styles.hubCnt}>{t('hubs.count', { n: h.routes.length, stops: h.ars.length })}</div>
      </div>
      <div className={styles.chips}>{h.routes.map((no) => <RouteChip key={no} no={no} color={nb.routeByNo.get(no)?.color} href={exposedRoute(no) ? `/night-bus/${no.toLowerCase()}` : undefined} title={!ko && exposedRoute(no) && no !== 'N31' ? t('quick.koPage') : undefined} locale={no === 'N31' ? undefined : 'ko'} />)}</div>
      <HubCardActions name={h.nameKo} slug={h.slug} exposed={exposedHub(h.slug)} schedule={schedule.filter((s) => h.routes.includes(s.no))} />
    </li>
  );
  const routeCard = (r: (typeof owl)[number]) => {
    const o = r.official!;
    const ex = exposedRoute(r.no);
    return (
      <li key={r.no} className={styles.routeCard} style={{ '--c': routeDisplayColor(r.no, r.color) } as CSSProperties}>
        <Link href={ex ? `/night-bus/${r.no.toLowerCase()}` : NIGHT_BUS_GUIDE_PATH} locale={ex && r.no !== 'N31' ? 'ko' : undefined}>
          <span className={styles.no}>{r.no}</span>
          <span className={styles.routeTrip}>
            <strong lang="ko">{o.ends[0]} ↔ {o.ends[1]}</strong>
            <span className={styles.meta}>{t('fleet.stops', { n: r.stops.filter((s) => !s.virtual).length, km: o.distanceKm })} · {t('fleet.vehicles', { n: o.vehicles })}</span>
          </span>
          <span className={styles.routeTime}><span className={styles.mobileCol}>{t('fleet.hours')}</span>{o.firstBus}–{o.lastBus}</span>
          <span className={styles.frequency}><span className={styles.mobileCol}>{t('fleet.interval')}</span>{r.no === 'N51' ? (ko ? '확인 필요' : 'Check') : ko ? o.headway : o.headway.replace('~', '–').replace('분', ' min')}</span>
          <span className={styles.routeNext}><span>{ex && r.no === 'N31' ? t('fleet.guide') : ex ? t('fleet.page') : t('fleet.onMap')}</span><HomeIcon name="arrow" size={16}/></span>
        </Link>
      </li>
    );
  };
  const menu = [
    { key: 'fleet', href: '#fleet' }, { key: 'hubs', href: '#hubs' },
    { key: 'airport', href: ko ? 'https://www.airport.kr/ap_ko/979/subview.do' : 'https://www.airport.kr/ap_en/1507/subview.do' },
    { key: 'autonomous', href: '/routes' }, { key: 'guide', href: '/how-to-ride' }, { key: 'updates', href: '/updates' },
  ] as const;
  const msgs = await clientMessages(locale, ['nightHome']);
  return (
    <NextIntlClientProvider locale={locale} messages={msgs}>
    <SearchProvider dataUrl={`/api/night-bus/client?v=${buildClientDoc().v}`} meta={meta} exposedRoutes={R3A_NIGHT_ROUTES} exposedHubs={R3A_HUBS}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd()) }} />

      <section className={styles.hero} aria-label={t('hero.aria')}>
        <div className={`v2-wrap ${styles.heroWrap}`}>
          <SearchJump />
          <aside className={styles.mapPanel} aria-labelledby="night-network">
            <div className={styles.mapHead}>
              <span className={styles.mapSign}><HomeIcon name="network" size={26}/></span>
              <div><h2 id="night-network">{t('hero.headline')}</h2><p>{t('hero.coverage')}</p></div>
            </div>
            <div className={styles.mapCanvas}>
              <HeroMap lines={lines} nodes={Object.values(NODES)} hubs={hubMarks} river={RIVER.d} vb={SCHEMATIC_VB} mvb={MOBILE_VB} schedule={schedule} />
            </div>
            <div className={styles.mapFoot}>
              <span>{t('hero.credit')}</span>
              <Link className={styles.mapLink} href={NIGHT_BUS_GUIDE_PATH} locale="ko">{t('hero.mapLink')} <HomeIcon name="arrow" size={18}/></Link>
            </div>
          </aside>
          <AskCard routesCount={owl.length} examples={examples} />
          <div className={styles.statusStrip}><StatusLine schedule={schedule} owlTotal={owl.length} /></div>
        </div>
      </section>

      <ResultStage />

      <div className={`v2-wrap ${styles.directoryWrap}`}>
        <nav className={styles.directory} aria-label={t('quick.label')}>
          {menu.map(({ key, href }) => {
            if (key === 'airport') return (
              <span key={key} className={styles.terminals}>
                <span>{t('quick.airport')}</span>
                <a aria-label={ko ? '공항 심야버스 제1터미널' : 'Airport night bus Terminal 1'} href={href}>T1</a>
                <a aria-label={ko ? '공항 심야버스 제2터미널' : 'Airport night bus Terminal 2'} href={ko ? 'https://www.airport.kr/ap_ko/982/subview.do' : 'https://www.airport.kr/ap_en/1510/subview.do'}>T2</a>
              </span>
            );
            const label = <><HomeIcon name={key} size={23}/><span>{t(`quick.${key}`)}</span></>;
            return href.startsWith('/') ? <Link href={href} key={key}>{label}</Link> : <a href={href} key={key}>{label}</a>;
          })}
        </nav>
        <Link className={styles.featureLink} href="/night-bus/n31">
          <span className={styles.featureNo}>N31</span>
          <span><strong>{t('feature.title')}</strong><span>{t('feature.summary')}</span></span>
          <HomeIcon name="arrow" size={22}/>
        </Link>
      </div>

      {recentUpdates.length > 0 && (
        <Section id="home-updates" className={styles.boardSection} title={t('news.title')}>
          <ol className={styles.newsList}>
            {recentUpdates.map((entry) => (
              <li key={entry.slug}>
                <time dateTime={entry.date}>{entry.date.replaceAll('-', '.')}</time>
                <Link href={`/updates/${entry.slug}`}>
                  <h3>{ko ? entry.titleKo : entry.titleEn}</h3>
                  <p>{ko ? entry.summaryKo : entry.summaryEn}</p>
                </Link>
              </li>
            ))}
          </ol>
          <Link className={styles.newsAll} href="/updates">{t('news.all')}</Link>
        </Section>
      )}

      <Section id="hubs" className={styles.boardSection} title={t('hubs.title')} lead={t('hubs.lead')}>
        <ul className={styles.hubs}>{popularHubs.map(hubCard)}</ul>
        <details className={styles.more}>
          <summary><span className={styles.closedText}>{t('hubs.more', { n: otherHubs.length })}</span><span className={styles.openText}>{t('hubs.less')}</span><HomeIcon name="expand" size={17}/></summary>
          <ul className={styles.hubs}>{otherHubs.map(hubCard)}</ul>
        </details>
      </Section>

      <Section id="fleet" className={styles.boardSection} title={t('fleet.title')} lead={t('fleet.lead', { revisedOn: meta.scheduleRevisedOn, checkedOn: NIGHT_META.originReview.checkedOn })}>
        <div className={styles.boardLabels} aria-hidden="true"><span>{t('fleet.number')}</span><span>{t('fleet.ends')}</span><span>{t('fleet.hours')}</span><span>{t('fleet.interval')}</span><span>{t('fleet.details')}</span></div>
        <ul className={styles.fleet}>{popularRoutes.map(routeCard)}</ul>
        <details className={styles.more}>
          <summary><span className={styles.closedText}>{t('fleet.more', { n: otherRoutes.length })}</span><span className={styles.openText}>{t('fleet.less')}</span><HomeIcon name="expand" size={17}/></summary>
          <ul className={styles.fleet}>{otherRoutes.map(routeCard)}</ul>
        </details>
      </Section>

      <Section id="three" className={styles.boardSection} title={t('three.title')}>
        <div className={styles.three}>
          {[1, 2, 3].map((i) => (
            <Card key={i} variant="tile" className={styles.tile}>
              <div className={styles.num} aria-hidden="true">{i}</div>
              <h3>{t(`three.t${i}` as 'three.t1')}</h3>
              <p>{t(`three.d${i}` as 'three.d1')}</p>
            </Card>
          ))}
        </div>
      </Section>

      {a21 && (
        <Section id="a21" ariaLabel={t('a21.title')}>
          <div className={styles.a21}>
            <div className={styles.badge} aria-hidden="true">{t('a21.badge')}</div>
            <div>
              <h3>{t('a21.title')}</h3>
              <p>{ko ? '이전 운행 기록입니다. 현재 운행이 확인되지 않아 경로 검색에서 제외했습니다.' : 'Past service only. Current operation is unconfirmed, so this route is excluded from trip results.'}</p>
              <p>{ko ? '기존 안내 · ' : 'Previous listing · '}{t('a21.text', { from: ko ? a21.startPointKo : a21.startPoint, to: ko ? a21.endPointKo : a21.endPoint, first: a21.firstBus, last: a21.lastBus })}</p>
              <div className={styles.a21Foot}>
                <Link href={`/routes/${a21.id}`} className={styles.a21Link}>{t('a21.link')} →</Link>
                <span>{t('a21.checked', { date: a21.lastChecked })}</span>
              </div>
            </div>
          </div>
        </Section>
      )}

      <Section id="trust" className={styles.boardSection} title={t('trust.title')}>
        <SourceBlock items={[
          { label: t('trust.map'), text: t('trust.mapText') },
          { label: t('trust.stops'), text: t('trust.stopsText', { snapshot: meta.stopsSnapshot }) },
          { label: t('trust.schedule'), text: t('trust.scheduleText', { revisedOn: meta.scheduleRevisedOn, checkedOn: NIGHT_META.originReview.checkedOn }) },
          { label: t('trust.live'), text: t('trust.liveText') },
          { label: t('trust.operator'), text: t('trust.operatorText') },
        ]} />
        <ReportLine label={t('trust.report')} mail={CONTACT_MAIL} />
      </Section>
    </SearchProvider>
    </NextIntlClientProvider>
  );
}
