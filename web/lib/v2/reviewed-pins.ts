import { kakaoMapLink } from './map-links';

// OA-1095 (2026-11-02) node + ARS. Firefly IDs also matched OA-12913 (2026-11).
// Exception 02004 confirmed on 2026-12-13 in TOPIS and bus.go.kr, after Hoehyeon.
const pins: Record<string, { node: string; name: string; lat: number; lon: number }> = {
  '02004': { node: '101000004', name: '서울역버스환승센터', lat: 37.5554030, lon: 126.9725925 },
  '01037': { node: '100000365', name: '동대문역.흥인지문', lat: 37.5721524, lon: 127.0124191 },
  '22382': { node: '121000303', name: '반포대교남단.한강시민공원입구', lat: 37.5069440, lon: 127.0003902 },
  '22381': { node: '121000302', name: '반포대교남단.한강시민공원입구', lat: 37.5078106, lon: 126.9994684 },
  '02282': { node: '101000263', name: '서울역9번출구.서울스퀘어빌딩앞', lat: 37.5553416, lon: 126.9732317 },
  '02149': { node: '101000050', name: '명동역4번출구', lat: 37.5606570, lon: 126.9849170 },
  '02234': { node: '101000335', name: '명동역7번출구', lat: 37.5609880, lon: 126.9853360 },
  '02171': { node: '101000072', name: '동대문역사문화공원역9번출구', lat: 37.5651726, lon: 127.0077223 },
  '02170': { node: '101000071', name: '동대문역사문화공원역8번출구', lat: 37.5650528, lon: 127.0072097 },
  '01125': { node: '100000030', name: '광화문역7번출구', lat: 37.5703650, lon: 126.9758370 },
  '01009': { node: '100000384', name: '광화문역', lat: 37.5701417, lon: 126.9763534 },
  '22010': { node: '121000010', name: '신분당선강남역', lat: 37.4949930, lon: 127.0291120 },
};
export function reviewedPin(ars: string) {
  const p = Object.hasOwn(pins, ars) ? pins[ars] : undefined;
  return p && kakaoMapLink(p.name, p.lat, p.lon);
}
