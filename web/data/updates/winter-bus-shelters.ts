import type { UpdateEntry } from '../../lib/types/update';

const winterBusShelters: UpdateEntry = {
  slug: 'winter-bus-shelters',
  date: '2026-12-14',
  eventDate: '2026-12-14',
  sourcePublishedAt: '2026-12-11',
  titleKo: '서울 스마트쉼터 위치와 운영시간, 새벽 2시에도 심야버스를 기다릴 수 있을까?',
  titleEn: 'Can you wait inside a Seoul smart bus shelter at 2 a.m.?',
  summaryKo: '새벽 2시는 중구와 은평구 스마트쉼터의 평소 운영시간 밖입니다. 명동·을지로·DDP와 연신내·구산역의 쉼터 위치, 방면별 버스 정류소 번호와 밤에 몸을 녹일 곳을 확인하세요.',
  summaryEn: 'Smart bus shelters in Jung-gu and Eunpyeong-gu are normally closed at 2 a.m. Check where to board near Myeong-dong, Euljiro, DDP, Yeonsinnae and Gusan, and where to warm up overnight.',
  relatedRouteIds: [],
  articleSections: [
    {
      heading: { ko: '중구는 새벽 1시, 은평구는 자정까지', en: 'Shelters close at 1 a.m. in Jung-gu and midnight in Eunpyeong-gu' },
      paragraphs: {
        ko: [
          '새벽 2시는 두 지역 모두 평소 운영시간 밖입니다. 이때는 근처에 기후동행쉼터로 지정된 CU가 있는지 먼저 확인해 보세요. 중구의 운영시간은 오전 5시부터 다음 날 새벽 1시까지입니다. 새벽 1시 이후에는 한 번 나가면 다시 들어갈 수 없습니다.',
          '은평구는 오전 4시부터 자정까지 운영합니다. 과거에는 한파특보 때 24시간 열었지만, 11월 13일 구의회에서 올겨울부터는 지점별로 운영을 달리하겠다고 밝혔습니다. 특보가 내려진 날에도 이용할 쉼터의 안내를 확인하세요.',
        ],
        en: [
          'At 2 a.m., smart shelters in both districts are normally closed. Look for a nearby CU store designated as a warming space. In Jung-gu, they open at 5 a.m. and close at 1 a.m. the next day. If you step out after 1 a.m., you cannot get back in.',
          'Eunpyeong-gu usually opens its shelters from 4 a.m. to midnight. In past winters, shelters stayed open around the clock during cold wave alerts. On 13 November, district officials told the council that arrangements would vary by location. Check the notice at your shelter even during an alert.',
        ],
      },
      boardingTable: 'shelter-hours',
    },
    {
      heading: { ko: '명동·을지로·DDP에서 반딧불이01을 탄다면', en: 'Catching Firefly 01 near Myeong-dong, Euljiro or DDP' },
      paragraphs: {
        ko: [
          '쉼터가 보이는 쪽에 원하는 방면의 버스가 서지 않을 수 있습니다. 목적지에 맞는 정류소 번호를 찾아 표지판의 다섯 자리 숫자와 대조하세요.',
        ],
        en: [
          'Your bus may stop on the other side of the street from the shelter. Find your direction below and match the five digits on the bus stop sign before you wait.',
        ],
      },
      boardingTable: 'shelter-stops',
      links: [
        { href: '/updates/firefly-01', label: { ko: '반딧불이01 강남역 출발 시간표와 타는 곳', en: 'Firefly 01 stops and departures from Gangnam' } },
      ],
    },
    {
      heading: { ko: '연신내역과 구산역에서 N75 타는 곳', en: 'Where to board the N75 at Yeonsinnae and Gusan' },
      paragraphs: {
        ko: [
          '연신내역 로데오거리 쉼터에서 기다린다면 길을 건너기 전에 정류소 번호부터 보세요. ‘연신내역.로데오거리’라는 이름의 N75 정류소가 두 곳입니다. 신림 방면은 12203, 진관동 방면은 12184입니다.',
          '구산역에서 쉼터를 이용한 뒤 신림 방면 N75를 타려면 4번 출구 쪽에서 12205를 찾으세요. 같은 방면 버스가 다음에 서는 12206은 3번 출구 쪽 ‘구산역3번출구.예일여고’입니다.',
        ],
        en: [
          'If you wait at the shelter near Yeonsinnae’s Rodeo Street, check the stop ID before crossing the road. Two N75 stops share the name 연신내역.로데오거리. Use 12203 for Sillim or 12184 for Jingwan-dong.',
          'After using a shelter near Gusan Station, look for stop 12205 by Exit 4 to board the N75 toward Sillim. The next stop in the same direction is 12206 by Exit 3, marked 구산역3번출구.예일여고.',
        ],
      },
      links: [
        { href: '/#ask', label: { ko: '올빼미버스 경로 찾기', en: 'Plan an Owl Bus trip' } },
        { href: '/night-bus-map', label: { ko: '올빼미버스 노선도', en: 'Owl Bus route guide' } },
      ],
    },
    {
      heading: { ko: '새벽 2시에도 온열의자가 따뜻할까요?', en: 'Are the heated seats on at 2 a.m.?' },
      paragraphs: {
        ko: [
          '서울시가 관리하는 중앙차로 정류소의 온열의자는 새벽 2시에 꺼져 있습니다. 보통 11월부터 이듬해 3월까지, 오전 4시부터 자정 사이에 바깥 기온이 18℃ 이하면 자동으로 켜집니다. 자치구가 관리하는 정류소는 가동 기간이 다를 수 있습니다.',
        ],
        en: [
          'At city-managed stops in the middle of the road, seat heating is off at 2 a.m. It usually runs from November through March, switching on between 4 a.m. and midnight when the outdoor temperature is 18°C or lower. Districts may set different dates for their own stops.',
        ],
      },
    },
    {
      heading: { ko: '밤에 문을 여는 CU 기후동행쉼터 찾기', en: 'How to find a CU store with a 24-hour warming space' },
      paragraphs: {
        ko: [
          '서울안전누리에서 ‘기후동행쉼터’를 열고 ‘내 주변 찾아보기’를 선택하세요. 지도에 CU 편의점이 보이면 해당 지점을 눌러 주소와 운영시간을 확인하세요.',
          '서울시가 기후동행쉼터로 지정한 CU만 해당합니다. 겨울철인 11월부터 이듬해 3월까지는 24시간 운영이 원칙이지만 점포 사정에 따라 시간이 달라질 수 있습니다.',
        ],
        en: [
          'On Seoul Safety Nuri, open 기후동행쉼터 (climate shelters), then select 내 주변 찾아보기 (find nearby). Tap a CU convenience store on the map to check the branch name, address and hours.',
          'Only designated CU branches offer this space. Seoul lists them as open 24 hours during the winter season from November through March. Check the branch before you go, as hours can change.',
        ],
      },
    },
  ],
};

export default winterBusShelters;
