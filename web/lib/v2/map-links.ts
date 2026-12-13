// Kakao's documented web marker. A marker shows coordinates, not a bus route.
// https://apis.map.kakao.com/web/guide/
export const kakaoMapLink = (name: string, lat: number, lon: number) =>
  Number.isFinite(lat) && Number.isFinite(lon) && lat >= 33 && lat <= 39 && lon >= 124 && lon <= 132
    ? 'https://map.kakao.com/link/map/' + encodeURIComponent(name) + ',' + lat + ',' + lon : undefined;

// Search links are suggestions. A five-digit ARS can match more than one city or stop.
export const naverMapLink = (name: string, ars?: string) => {
  if (ars && (ars === '22012' || needsPinReview(ars))) return undefined; // PC first match is Donggyo, not Gangnam
  const term = ars === undefined ? name.split('·')[0].trim() : /^\d{5}$/.test(ars) ? ars : '';
  return term ? 'https://map.naver.com/p/search/' + encodeURIComponent(term) : undefined;
};

// Only include names observed with the intended Seoul route. Never shorten A21 or infer provider IDs.
const reviewedRoutes: Readonly<Record<string, string>> = {
  'saebyeok-a160': '새벽A160', 'saebyeok-a741': '새벽A741', 'saebyeok-a148': '새벽A148',
  'saebyeok-a504': '새벽A504', 'cheonggye-a01': '청계A01', 'dongjak-a01': '동작A01',
  'dongdaemun-a01': '동대문A01', 'seodaemun-a01': '서대문A01',
};
export const routeSearch = (id: string, name: string) =>
  name && reviewedRoutes[id] === name ? 'https://map.kakao.com/?q=' + encodeURIComponent(name) : undefined;

// Public records remain navigable, but these services are not confirmed for boarding.
// A missing listing does not establish closure.
export const isHistoricalRoute = (id: string) =>
  ['simya-a21', 'sangam-a21', 'cheongwadae-a01'].includes(id);
export const needsServiceCheck = (id: string) =>
  isHistoricalRoute(id) || id === 'dongjak-a01';

// OA-1095 Sep vs Nov coordinate differences over 5 m. Review only, no guessed replacement.
export const needsPinReview = (ars: string) =>
  ['23198','14156','07208','07200','01130','10005','15378','01015','92702'].includes(ars);
