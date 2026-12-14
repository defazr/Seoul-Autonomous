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
          '새벽 2시에는 중구와 은평구 스마트쉼터 모두 평소 운영시간이 끝난 뒤입니다. 스마트쉼터는 버스정류장 옆에 마련된 실내 대기실입니다. 냉난방과 공기 정화 설비가 있고, 지점에 따라 휴대전화 충전, 공공 와이파이, 버스 도착 안내도 이용할 수 있습니다.',
          '중구는 오전 5시부터 다음 날 새벽 1시까지 문을 엽니다. 새벽 1시 이후에는 한 번 나가면 다시 들어갈 수 없습니다.',
          '은평구의 2026~2027년 한파종합대책 안내에는 평소 오전 4시부터 자정까지, 한파특보 때는 24시간 운영한다고 나옵니다. 다만 11월 13일 은평구의회에서 담당 과장은 올겨울부터 지점별로 운영을 달리할 방침이라고 밝혔습니다. 특보가 있어도 출발 전에 해당 지점의 운영시간을 확인하세요.',
        ],
        en: [
          'At 2 a.m., smart bus shelters in Jung-gu and Eunpyeong-gu are normally closed. A smart shelter is an indoor waiting area by a bus stop with heating, air conditioning and air filtration. Some also offer phone charging, public Wi-Fi and bus arrival displays.',
          'In Jung-gu, shelters open at 5 a.m. and close at 1 a.m. the next day. If you step outside after 1 a.m., you cannot get back in.',
          'Eunpyeong-gu’s 2026–27 winter guide lists regular hours of 4 a.m. to midnight and 24-hour access during cold wave alerts. However, on 13 November a district official told the council that hours would vary by location this winter. Check your specific shelter before setting out, even during an alert.',
        ],
      },
      boardingTable: 'shelter-hours',
    },
    {
      heading: { ko: '명동·을지로·DDP에서 반딧불이01을 탄다면', en: 'Catching Firefly 01 near Myeong-dong, Euljiro or DDP' },
      paragraphs: {
        ko: [
          'DDP 앞 쉼터에서 기다리더라도 반딧불이01을 타려면 정류소를 옮겨야 합니다. 아래에서 목적지 방면의 번호를 누르면 카카오맵에 승차 위치가 표시됩니다. 현장 표지판의 다섯 자리 번호와 대조하세요.',
        ],
        en: [
          'If you wait at the shelter in front of DDP, you will need to move to another stop for Firefly 01. Tap the stop ID for your direction to see the boarding point in Kakao Map. Match all five digits to the sign at the stop.',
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
          '연신내역에서는 같은 이름의 두 정류소에서 버스가 반대 방향으로 갑니다. 구산역에서는 신림 방면 버스가 4번 출구 쪽에 먼저 서고 3번 출구 쪽에 이어서 섭니다. 아래 번호를 누르면 N75 승차 위치를 볼 수 있습니다. 쉼터가 어느 정류소 쪽에 있는지는 확인되지 않았습니다.',
        ],
        en: [
          'At Yeonsinnae, two stops with the same name serve opposite directions. At Gusan, buses toward Sillim stop by Exit 4 first, then by Exit 3. Tap an ID to see where to board the N75. We could not confirm which stop is closest to each shelter.',
        ],
      },
      boardingTable: 'shelter-n75',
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
          '서울안전누리에서 확인한 서울 시내 CU 기후동행쉼터는 16곳입니다(2026년 12월 14일 확인). 방문하려는 지점이 지정 점포인지 먼저 확인하세요.',
          '아래 ‘기후동행쉼터 지도’에서 ‘내 주변 찾아보기’를 선택하고 CU 지점을 눌러 보세요. 동절기인 11월부터 이듬해 3월까지는 24시간 운영이 원칙이지만 점포 사정에 따라 달라질 수 있습니다. 출발 전에 해당 지점의 운영시간을 확인하세요.',
        ],
        en: [
          'Seoul Safety Nuri listed 16 CU convenience stores in Seoul as designated climate shelters on 14 December 2026. Only those branches offer this service.',
          'Open “Find a climate shelter” below, select 내 주변 찾아보기 (find nearby), then tap a CU branch. Designated stores normally offer round-the-clock access from November through March. Check the listing and hours before you go, as individual stores may vary.',
        ],
      },
      boardingTable: 'shelter-finder',
    },
    {
      heading: { ko: '버스가 도착하기 전에 어디로 나가야 할까?', en: 'Where should you be when the bus arrives?' },
      paragraphs: {
        ko: [
          '심야에는 탈 버스의 방면과 정류소 번호부터 정하고 그 정류소의 도착 안내를 확인하는 편이 좋습니다. DDP 앞 02174에서 보는 도착 안내로는 홍대 방면 반딧불이01이 02171에 언제 올지 판단하기 어렵습니다.',
          '쉼터와 승차점 사이에 횡단보도가 있으면 신호를 기다릴 시간도 필요합니다. 버스가 곧 도착한다면 승차점에서 기다리는 편이 낫습니다. 새벽에는 온열의자도 꺼져 있을 수 있습니다.',
        ],
        en: [
          'First choose your direction and stop ID, then check arrivals for that stop. At DDP, the display at shelter stop 02174 may not tell you when the Hongdae-bound Firefly 01 will reach stop 02171.',
          'Allow time for a pedestrian signal if you need to cross the road. If your bus is due soon, wait at the boarding point. Keep in mind that seat heating may be off overnight.',
        ],
      },
    },
  ],
};

export default winterBusShelters;
