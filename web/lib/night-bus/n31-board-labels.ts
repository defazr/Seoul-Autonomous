// Seoul OA-12830, September 2026 multilingual stop names. Checked on 2026-12-13.
// https://data.seoul.go.kr/dataList/OA-12830/F/1/datasetView.do
// Labels for the English N31 guide only. No inferred translations or changes to routing.
const labels: Record<string, readonly [string, string, string]> = {
  "124000001": [
    "25101",
    "강동공영차고지",
    "Gangdong public garage"
  ],
  "124000039": [
    "25139",
    "고덕역",
    "Godeok station"
  ],
  "123000017": [
    "24101",
    "천호역.풍납시장",
    "Cheonho station, Pungnap market"
  ],
  "123000023": [
    "24109",
    "영파여고.강동구청역",
    "Youngpa girls' high school, Gangdong-gu office station"
  ],
  "123000049": [
    "24138",
    "잠실역.롯데월드",
    "Jamsil station, Lotte World"
  ],
  "122000098": [
    "23201",
    "한국무역센터.삼성역",
    "Korea World Trade Center, Samsung station"
  ],
  "122000115": [
    "23218",
    "선릉역",
    "Seolleung station"
  ],
  "122000180": [
    "23283",
    "역삼역4번출구",
    "Yeoksam Station (Exit 4)"
  ],
  "122000181": [
    "23284",
    "강남역12번출구",
    "Gangnam station exit 12"
  ],
  "121000014": [
    "22014",
    "논현역",
    "Nonhyeon station"
  ],
  "121000016": [
    "22016",
    "신사역",
    "Sinsa station"
  ],
  "100000388": [
    "01013",
    "종로2가",
    "Jongno 2-ga"
  ],
  "100000133": [
    "01229",
    "혜화역.동성중고(장면총리가옥)",
    "Hyehwa station, Dongseong middle & high school (Jang Myeon prime minister house)"
  ],
  "107000175": [
    "08270",
    "성신여대입구역6번출구",
    "Sungshin Women's Univ. Station Exit 6"
  ],
  "107000018": [
    "08108",
    "국민대앞",
    "Kookmin Univ."
  ],
  "107000017": [
    "08107",
    "국민대앞",
    "Kookmin Univ."
  ],
  "107000174": [
    "08269",
    "성신여대입구역5번출구",
    "Sungshin Women's Univ. Station Exit 5"
  ],
  "100000389": [
    "01014",
    "종로2가",
    "Jongno 2-ga"
  ],
  "101000141": [
    "02246",
    "을지로입구역.광교",
    "Eulji-ro 1(il)-ga station, Gwanggyo"
  ],
  "121000015": [
    "22015",
    "신사역.푸른저축은행",
    "Sinsa station, Pureun Savings Bank"
  ],
  "121000013": [
    "22013",
    "논현역",
    "Nonhyeon station"
  ],
  "122000184": [
    "23287",
    "강남역1번출구.역삼세무서",
    "Gangnam Station (Exit 1), NTS Yeoksam District Office"
  ],
  "122000185": [
    "23288",
    "역삼역.포스코타워역삼",
    "Yeoksam Station, POSCO Tower Yeoksam"
  ],
  "122000156": [
    "23259",
    "선릉역",
    "Seolleung station"
  ],
  "122000148": [
    "23251",
    "한국무역센터.삼성역",
    "Korea World Trade Center, Samsung station"
  ],
  "123000057": [
    "24146",
    "잠실역.롯데월드",
    "Jamsil station, Lotte World"
  ],
  "124000064": [
    "25164",
    "강동구청역1번출구.영파여고",
    "Gangdong-gu office station exit 1, Youngpa girls' high school"
  ],
  "124000062": [
    "25162",
    "천호역3번출구.현대백화점",
    "Cheonho Station (Exit 3), Hyundai Dept. Store"
  ],
  "124000056": [
    "25156",
    "암사역2번출구.암사종합시장",
    "Amsa station exit 2, Amsa general market"
  ],
  "124000040": [
    "25140",
    "고덕역",
    "Godeok station"
  ],
  "124000002": [
    "25102",
    "강동공영차고지",
    "Gangdong public garage"
  ]
};

export function n31StopLabel(s: {nodeId: string; arsId: string; nameKo: string}) {
  const entry = labels[s.nodeId];
  return entry && entry[0] === s.arsId && entry[1] === s.nameKo ? entry[2] : undefined;
}
