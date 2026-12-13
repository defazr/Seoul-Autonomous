import type { UpdateEntry } from '../../lib/types/update';

const firefly: UpdateEntry = {
  slug: 'firefly-01',
  date: '2026-12-13',
  eventDate: '2026-11-27',
  sourcePublishedAt: '2026-11-26',
  titleKo: '반딧불이01 강남역 출발 시간표와 방면별 타는 곳',
  titleEn: 'Firefly 01 night bus from Gangnam to Hongdae: stops and times',
  summaryKo: '명동에서 홍대 쪽은 4번 출구, 강남 쪽은 7번 출구입니다. 강남역 출발 시각과 서울역·명동·DDP·광화문의 방면별 정류소 번호를 확인하세요.',
  summaryEn: 'At Myeong-dong Station, use Exit 4 for Hongdae or Exit 7 for Gangnam. Find the right stop for your direction and check departures from Gangnam.',
  relatedRouteIds: [],
  sourceUrl: 'https://www.seoul.go.kr/news/news_report.do?nttNo=471105',
  extraSources: [
    { url: 'https://scpm.seoul.go.kr/seoul-policy/evt0329', publishedAt: '2026-11-27',
      label: { ko: '스마트서울뷰 운행 시간표', en: 'Seoul service timetable (Korean)' } },
    { url: 'https://mediahub.seoul.go.kr/archives/2020178', publishedAt: '2026-11-26',
      label: { ko: '내 손안에 서울 주요 정류소 표', en: 'Seoul stop list (Korean)' } },
    { url: 'https://english.seoul.go.kr/new-firefly-bus-service-to-light-up-seouls-nighttime-economy/', publishedAt: '2026-12-04',
      label: { ko: '서울시 영문 노선·요금 안내', en: 'Seoul route and fare guide (English)' } },
    { url: 'https://news.seoul.go.kr/traffic/archives/510651', publishedAt: '2026-12-10',
      label: { ko: '서울시 교통정책과 기후동행카드 단기권 안내 수정일', en: 'Short-term Climate Card policy, revised (Korean)' } },
  ],
  articleSections: [
    {
      heading: { ko: '명동에서 출발한다면 어느 쪽에서 탈까요?', en: 'Which side of Myeong-dong Station?' },
      paragraphs: {
        ko: [
          '동대문디자인플라자(DDP)·광화문·홍대에 가려면 명동역 4번 출구 쪽 정류소 02149에서 타세요. 서울역·반포한강공원·강남으로 가려면 7번 출구 쪽 정류소 02234입니다. 정류소 표지의 다섯 자리 번호와 버스 앞의 ‘반딧불이01’을 함께 확인하세요.',
          'DDP에서 버스를 탈 때는 인근 지하철역인 동대문역사문화공원역 출구를 기준으로 정류소를 찾으세요. 홍대 방면은 역 9번 출구 쪽 02171, 강남 방면은 역 8번 출구 쪽 02170입니다.',
          '반딧불이01은 2026년 11월 27일 운행을 시작한 야간 관광 노선입니다. 강남역에서 도심을 지나 홍대입구역에서 돌아옵니다. 주말과 공휴일에도 매일 강남에서 8번 출발하며, 기본요금은 3,000원입니다.',
        ],
        en: [
          'For Dongdaemun Design Plaza (DDP), Gwanghwamun or Hongdae, board at stop 02149 by Exit 4. For Seoul Station, Banpo Hangang Park or Gangnam, use stop 02234 by Exit 7. Match the five digits on the stop sign and look for 반딧불이01 on the bus.',
          'Leaving DDP? Look for the exits of the nearby subway station, Dongdaemun History & Culture Park Station. For Hongdae, use stop 02171 by Exit 9. For Gangnam, use stop 02170 by Exit 8.',
          'Firefly 01 began service on 27 November 2026. It runs from Gangnam through central Seoul and turns back at Hongik University Station in Hongdae. There are eight departures from Gangnam every night, including weekends and public holidays. The base fare is ₩3,000.',
        ],
      },
      boardingTable: 'firefly-01',
    },
    {
      heading: { ko: '강남역 첫차 23:20, 막차는 다음 날 02:10', en: 'First and last departures from Gangnam' },
      paragraphs: {
        ko: [
          '출발지는 신분당선강남역(중) 22010입니다. 중앙버스전용차로의 정류소 번호를 확인하세요. 돌아오는 버스는 같은 이름의 정류소 22009에서 운행을 마칩니다.',
          '아래 시각은 강남역에서 출발하는 서울시 발표 시간표입니다. 금요일 밤에 시작한 운행의 막차는 토요일 새벽 2시 10분에 강남역을 떠납니다. 홍대입구나 명동에서 탈 수 있는 마지막 시각은 따로 확인하세요.',
        ],
        en: [
          'At Gangnam, board at the median bus stop numbered 22010. The bus ends its return trip at 22009, which has the same name. Check the number before you wait.',
          'These Seoul times are departures from Gangnam only. For a Friday night out, the last bus leaves Gangnam at 02:10 on Saturday. Check the last bus at your own stop separately if you are boarding in Hongdae or Myeong-dong.',
        ],
      },
      bullets: {
        ko: ['당일 밤　23:20 · 23:40', '다음 날 새벽　00:05 · 00:30 · 00:55 · 01:20 · 01:45 · 02:10'],
        en: ['Same night　23:20 · 23:40', 'Next morning　00:05 · 00:30 · 00:55 · 01:20 · 01:45 · 02:10'],
      },
    },
    {
      heading: { ko: '두 번째 버스를 타려면', en: 'Catching the second bus' },
      paragraphs: {
        ko: [
          '서울시 버스정책과 보도자료 붙임 3과 스마트서울뷰에는 두 번째 출발이 23:40으로, ‘내 손안에 서울’에는 23:50으로 나옵니다. 두 번째 차를 타려면 23:40 전에 22010에 도착해 정류소 전광판에서 실제 도착 정보를 확인하세요.',
          '홍대입구역은 버스가 방향을 바꾸는 곳입니다. 서울시 표에는 여러 정류소 번호가 함께 적혀 있습니다. 강남으로 돌아올 때는 정류소 안내에서 광화문·DDP·명동을 거쳐 강남으로 가는 편인지 확인하세요.',
        ],
        en: [
          'The city’s bus policy office lists 23:40 in Appendix 3, as does its service timetable. A separate city news article lists 23:50. To catch this trip, reach stop 22010 before 23:40 and check the arrival display.',
          'Hongik University Station is the turnaround. Seoul lists several stop numbers here. For the return trip, check that the bus will continue via Gwanghwamun, DDP and Myeong-dong toward Gangnam.',
        ],
      },
    },
    {
      heading: { ko: '기후동행카드 단기권을 쓴다면', en: 'Using a short-term Climate Card' },
      paragraphs: {
        ko: [
          '12월 10일 수정된 서울시 교통정책과 안내에는 반딧불이버스가 기후동행카드 단기권 이용 범위에 들어 있습니다. 12월 4일 영문 공지에는 기후동행카드를 쓸 수 없다고 적혀 있어, 여기서는 더 최근의 단기권 안내를 따랐습니다.',
          '다른 권종의 적용 여부나 환승 할인이 필요하다면 탑승 전에 다산콜센터(02-120)에 노선명과 이용할 권종을 알려 확인하세요.',
        ],
        en: [
          'Seoul’s short-term Climate Card guide, revised on 10 December, includes Firefly buses. The earlier English notice of 4 December says the card is not accepted. The newer guidance here applies specifically to short-term passes.',
          'For other passes or transfer discounts, call the Dasan Contact Center at 02-120 in Seoul and give the route name and your pass type.',
        ],
      },
    },
    {
      heading: { ko: '집까지 한 번 더 이동해야 한다면', en: 'Planning the rest of your trip' },
      paragraphs: {
        ko: [
          '이 사이트의 올빼미버스 검색과 노선도에는 반딧불이01이 포함돼 있지 않습니다. 예를 들어 광화문에서 내린 뒤 다른 버스를 탄다면, 광화문역 정류소 번호부터 대조하고 다음 차의 운행 시각을 별도로 확인하세요.',
          '서울시 안내를 마지막으로 대조한 날은 2026년 12월 13일입니다.',
        ],
        en: [
          'The Owl Bus trip planner and map do not include Firefly 01. If you change buses at Gwanghwamun, compare the stop numbers first. Check the next bus separately before relying on a connection.',
          'Last checked against City of Seoul guidance on 13 December 2026.',
        ],
      },
      links: [
        { href: '/stops/gwanghwamun-station#ars-01009', label: { ko: '광화문역 01009 위치', en: 'Gwanghwamun stop 01009' } },
        { href: '/', label: { ko: '올빼미버스 경로 찾기', en: 'Plan an Owl Bus trip' } },
        { href: '/night-bus-map', label: { ko: '올빼미버스 노선도', en: 'Owl Bus guide' } },
      ],
    },
  ],
};

export default firefly;
