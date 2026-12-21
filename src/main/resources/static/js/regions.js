// 일본 지명 → 화면 언어 표기. 한국어·영어는 바꾸고, 일본어·중국어는 한자 원문 그대로. 목록에 없으면 원문.
import { lang, isRomaji } from './i18n.js';

const PREF = {
  北海道: '홋카이도', 青森県: '아오모리', 岩手県: '이와테', 宮城県: '미야기', 秋田県: '아키타', 山形県: '야마가타', 福島県: '후쿠시마',
  茨城県: '이바라키', 栃木県: '도치기', 群馬県: '군마', 埼玉県: '사이타마', 千葉県: '지바', 東京都: '도쿄', 神奈川県: '가나가와',
  新潟県: '니가타', 富山県: '도야마', 石川県: '이시카와', 福井県: '후쿠이', 山梨県: '야마나시', 長野県: '나가노',
  岐阜県: '기후', 静岡県: '시즈오카', 愛知県: '아이치', 三重県: '미에',
  滋賀県: '시가', 京都府: '교토', 大阪府: '오사카', 兵庫県: '효고', 奈良県: '나라', 和歌山県: '와카야마',
  鳥取県: '돗토리', 島根県: '시마네', 岡山県: '오카야마', 広島県: '히로시마', 山口県: '야마구치',
  徳島県: '도쿠시마', 香川県: '가가와', 愛媛県: '에히메', 高知県: '고치',
  福岡県: '후쿠오카', 佐賀県: '사가', 長崎県: '나가사키', 熊本県: '구마모토', 大分県: '오이타', 宮崎県: '미야자키', 鹿児島県: '가고시마', 沖縄県: '오키나와',
};

const CITY = {
  京都市: '교토시', '京都市左京区（鞍馬）': '교토시 사쿄구 (구라마)', 京都市東山区: '교토시 히가시야마구',
  唐津市: '가라쓰시', 姫路市: '히메지시', 小樽市: '오타루시', 旭川市: '아사히카와시', 札幌市中央区: '삿포로시 주오구',
  香取市: '가토리시', 那智勝浦町: '나치카쓰우라정', 川越市: '가와고에시', 秩父市: '지치부시',
  大阪市中央区: '오사카시 주오구', 大阪市北区: '오사카시 기타구', 大阪市浪速区: '오사카시 나니와구', 岸和田市: '기시와다시',
  奈良市: '나라시', 仙台市青葉区: '센다이시 아오바구', 富山市: '도야마시', 山形市: '야마가타시',
  郡上市: '군조시', 高山市: '다카야마시', 出雲市: '이즈모시', 廿日市市: '하쓰카이치시 (미야지마)', 徳島市: '도쿠시마시',
  新居浜市: '니이하마시', 西条市: '사이조시', 名古屋市中区: '나고야시 나카구', 長岡市: '나가오카시',
  台東区: '다이토구 (아사쿠사)', '台東区・墨田区': '다이토구·스미다구', 沖縄市: '오키나와시', 那覇市: '나하시',
  長浜市: '나가하마시', 金沢市: '가나자와시', 太宰府市: '다자이후시', 福岡市博多区: '후쿠오카시 하카타구',
  横手市: '요코테시', 男鹿市: '오가시', 秋田市: '아키타시', 長崎市: '나가사키시', 青森市: '아오모리시', 高知市: '고치시',
};

const PREF_EN = {
  北海道: 'Hokkaido', 青森県: 'Aomori', 岩手県: 'Iwate', 宮城県: 'Miyagi', 秋田県: 'Akita', 山形県: 'Yamagata', 福島県: 'Fukushima',
  茨城県: 'Ibaraki', 栃木県: 'Tochigi', 群馬県: 'Gunma', 埼玉県: 'Saitama', 千葉県: 'Chiba', 東京都: 'Tokyo', 神奈川県: 'Kanagawa',
  新潟県: 'Niigata', 富山県: 'Toyama', 石川県: 'Ishikawa', 福井県: 'Fukui', 山梨県: 'Yamanashi', 長野県: 'Nagano',
  岐阜県: 'Gifu', 静岡県: 'Shizuoka', 愛知県: 'Aichi', 三重県: 'Mie',
  滋賀県: 'Shiga', 京都府: 'Kyoto', 大阪府: 'Osaka', 兵庫県: 'Hyogo', 奈良県: 'Nara', 和歌山県: 'Wakayama',
  鳥取県: 'Tottori', 島根県: 'Shimane', 岡山県: 'Okayama', 広島県: 'Hiroshima', 山口県: 'Yamaguchi',
  徳島県: 'Tokushima', 香川県: 'Kagawa', 愛媛県: 'Ehime', 高知県: 'Kochi',
  福岡県: 'Fukuoka', 佐賀県: 'Saga', 長崎県: 'Nagasaki', 熊本県: 'Kumamoto', 大分県: 'Oita', 宮崎県: 'Miyazaki', 鹿児島県: 'Kagoshima', 沖縄県: 'Okinawa',
};

const CITY_EN = {
  京都市: 'Kyoto', '京都市左京区（鞍馬）': 'Sakyo, Kyoto (Kurama)', 京都市東山区: 'Higashiyama, Kyoto',
  唐津市: 'Karatsu', 姫路市: 'Himeji', 小樽市: 'Otaru', 旭川市: 'Asahikawa', 札幌市中央区: 'Chuo, Sapporo',
  香取市: 'Katori', 那智勝浦町: 'Nachikatsuura', 川越市: 'Kawagoe', 秩父市: 'Chichibu',
  大阪市中央区: 'Chuo, Osaka', 大阪市北区: 'Kita, Osaka', 大阪市浪速区: 'Naniwa, Osaka', 岸和田市: 'Kishiwada',
  奈良市: 'Nara', 仙台市青葉区: 'Aoba, Sendai', 富山市: 'Toyama', 山形市: 'Yamagata',
  郡上市: 'Gujo', 高山市: 'Takayama', 出雲市: 'Izumo', 廿日市市: 'Hatsukaichi (Miyajima)', 徳島市: 'Tokushima',
  新居浜市: 'Niihama', 西条市: 'Saijo', 名古屋市中区: 'Naka, Nagoya', 長岡市: 'Nagaoka',
  台東区: 'Taito (Asakusa)', '台東区・墨田区': 'Taito & Sumida', 沖縄市: 'Okinawa City', 那覇市: 'Naha',
  長浜市: 'Nagahama', 金沢市: 'Kanazawa', 太宰府市: 'Dazaifu', 福岡市博多区: 'Hakata, Fukuoka',
  横手市: 'Yokote', 男鹿市: 'Oga', 秋田市: 'Akita', 長崎市: 'Nagasaki', 青森市: 'Aomori', 高知市: 'Kochi',
};

/** '島根県', '出雲市' → '시마네 이즈모시' / 'Izumo, Shimane' / '島根県 出雲市' (이름은 예전 그대로 둠) */
export function regionKo(prefecture, city) {
  if (isRomaji) {
    const p = prefecture ? (PREF_EN[prefecture] || prefecture) : '';
    const c = city ? (CITY_EN[city] || city) : '';
    if (p && c.includes(p)) return c;   // 'Chuo, Osaka' + 'Osaka' 겹침
    return [c, p].filter(Boolean).join(', ');
  }
  if (lang !== 'ko') {
    if (prefecture && city?.startsWith(prefecture.replace(/[都府県]$/, ''))) return city;   // 京都府 京都市 → 京都市
    return [prefecture, city].filter(Boolean).join(' ');
  }
  const p = prefecture ? (PREF[prefecture] || prefecture) : '';
  const c = city ? (CITY[city] || city) : '';
  // '오사카 오사카시 주오구'처럼 겹치면 도도부현 생략
  if (p && c.startsWith(p)) return c;
  return [p, c].filter(Boolean).join(' ');
}
