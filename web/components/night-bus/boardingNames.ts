// Seoul Open Data OA-12830, 2026-09-07. Preserve the city's spelling exactly.
// Require the Korean name to match too, so a renamed stop falls back to the sign.
const signNames: Readonly<Record<string, readonly [string, string]>> = {
  '13019': ["동교동삼거리", "Donggyo-dong Samgeori"],
  '13144': ["동교동삼거리연희동방면", "Donggyo-dong Samgeori (to Yeonhui-dong)"],
  '14015': ["홍대입구역", "Hongik Univ. station"],
  '14016': ["홍대입구역", "Hongik Univ. station"],
  '14061': ["동교동삼거리", "Donggyo-dong Samgeori"],
  '22009': ["신분당선강남역", "Sinbundang Line Gangnam station"],
  '22010': ["신분당선강남역", "Sinbundang Line Gangnam station"],
  '22011': ["지하철2호선강남역", "Line 2 Gangnam station"],
  '22012': ["지하철2호선강남역", "Line 2 Gangnam station"],
  '22167': ["강남역9번출구", "Gangnam station exit 9"],
  '22339': ["강남역8번출구", "Gangnam Station Exit 8"],
  '23284': ["강남역12번출구", "Gangnam station exit 12"],
  '23287': ["강남역1번출구.역삼세무서", "Gangnam Station (Exit 1), NTS Yeoksam District Office"],
  '01023': ["동대문역.흥인지문", "Dongdaemun Station.Heunginjimun Gate"],
  '01037': ["동대문역.흥인지문", "Dongdaemun Station(Heunginjimun)"],
  '01214': ["동대문", "Dongdaemun"],
};

export function boardingName(ars: string, koName: string, english: boolean): string {
  const name = signNames[ars];
  return english && name?.[0] === koName ? name[1] + ' (' + koName + ')' : koName;
}

// Place names used for directions, distinct from the official stop names above.
const destinations: Readonly<Record<string, string>> = {정릉동:'Jeongneung-dong',강일동:'Gangil-dong',상계동:'Sanggye-dong',염곡동:'Yeomgok-dong',개화동:'Gaehwa-dong',서울역:'Seoul Station',우이동:'Ui-dong',사당역:'Sadang Station',도봉산:'Dobongsan',온수동:'Onsu-dong',방화동:'Banghwa-dong',신내동:'Sinnae-dong',시흥동:'Siheung-dong',하계동:'Hagye-dong',신정동:'Sinjeong-dong',면목동:'Myeonmok-dong',수색동:'Susaek-dong',구산동:'Gusan-dong',장지동:'Jangji-dong',진관동:'Jingwan-dong',신림동:'Sillim-dong'};
export function destinationLabel(place: string) {
  return destinations[place] ? destinations[place] + ' (' + place + ')' : place;
}
export function boardingDirection(line: { toward: string; label: string }, english: boolean): string {
  return english ? 'Toward ' + destinationLabel(line.toward) : line.label;
}
