// 다국어: 한국어 원문을 그대로 키로 쓰는 사전 방식
// - JS에서 그리는 글: t('위치 확인 중…'), t('{n}개', { n: 3 })
// - HTML에 박힌 글: translateDom(root)가 글자 노드·aria-label·title·placeholder를 사전에서 찾아 바꿈 (router가 화면 바꿀 때마다 호출)
// - 사전에 없으면 한국어 그대로 → 빠진 문구가 있어도 화면이 깨지지 않음
export const LANGS = [
  { code: 'ko', label: '한국어', short: 'KO' },
  { code: 'ja', label: '日本語', short: 'JA' },
  { code: 'en', label: 'English', short: 'EN' },
  { code: 'zh-CN', label: '简体中文', short: '简' },
  { code: 'zh-TW', label: '繁體中文', short: '繁' },
  { code: 'th', label: 'ไทย', short: 'TH' },
  { code: 'vi', label: 'Tiếng Việt', short: 'VI' },
];
const KEY = 'lang';
const CODES = new Set(LANGS.map(l => l.code));

function detect() {
  try {
    const q = new URLSearchParams(location.search).get('lang');   // ?lang=en 으로 공유 링크
    if (q && CODES.has(q)) { localStorage.setItem(KEY, q); return q; }
    const saved = localStorage.getItem(KEY);
    if (saved && CODES.has(saved)) return saved;
  } catch { /* 저장소 못 쓰면 브라우저 언어로 */ }
  for (const raw of navigator.languages || [navigator.language || '']) {
    const l = raw.toLowerCase();
    if (l.startsWith('ko')) return 'ko';
    if (l.startsWith('ja')) return 'ja';
    if (/^zh-(tw|hk|mo|hant)/.test(l)) return 'zh-TW';
    if (l.startsWith('zh')) return 'zh-CN';
    if (/^th\b/.test(l)) return 'th';
    if (/^vi\b/.test(l)) return 'vi';
    if (l.startsWith('en')) return 'en';
  }
  return 'en';
}

export const lang = detect();
export const isKo = lang === 'ko';
/** 일본 지명을 한자 대신 로마자로 보여줄 언어 */
export const isRomaji = ['en', 'th', 'vi'].includes(lang);
// 태국어 기본 달력은 불기(2569년)라 서기로 고정
export const LOCALE = { ko: 'ko-KR', ja: 'ja-JP', en: 'en-US', 'zh-CN': 'zh-CN', 'zh-TW': 'zh-TW', th: 'th-TH-u-ca-gregory', vi: 'vi-VN' }[lang];
const dict = isKo ? {} : (await import(`./locales/${lang}.js`)).default;
document.documentElement.lang = lang;

/** 한국어 원문 → 현재 언어. vars: {n} 자리 채우기 */
export function t(ko, vars) {
  let s = dict[ko] ?? ko;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
  return s;
}

/** 사전에 있는 말인지 (한국어 화면은 늘 true) — 서버가 준 한국어 라벨을 바꿀 수 있을 때만 바꾸려고 */
export const tHas = (ko) => isKo || (ko != null && ko in dict);

export function setLang(code) {
  if (!CODES.has(code) || code === lang) return;
  try { localStorage.setItem(KEY, code); sessionStorage.removeItem('lastGeo'); } catch { /* noop */ }   // 위치 캐시엔 옛 언어 이름이 들어 있음
  const u = new URL(location.href);
  u.searchParams.delete('lang');
  location.href = u.href;   // 새로 불러와서 모든 화면을 새 언어로
}

// ── 이름: 한국어면 한국어 이름 + 일본어 원문, 그 밖엔 일본어 원문(현지 간판과 같은 글자)을 앞에 ──
export const nameOf = (x) => (isKo ? x?.name : (x?.nameJa || x?.name)) || '';
export const subNameOf = (x) => (isKo ? x?.nameJa : '') || '';

// ── 날짜 (Intl로 현지 표기) ──
const fmtCache = {};
const fmt = (opts) => (fmtCache[JSON.stringify(opts)] ??= new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', ...opts }));
const toDate = (ymd) => { const [y, m, d] = ymd.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
/** 3 → '3월' / '3月' / 'Mar' */
export const fmtMonth = (m) => (lang === 'vi' ? `Thg ${m}`   // Intl은 'Tháng 12'로 길게 줘서 날짜 칸을 넘침
  : fmt({ month: 'short' }).format(new Date(Date.UTC(2000, m - 1, 1))));
/** '2026-12-18' → '12월 18일 (금)' / '12月18日(金)' / 'Fri, Dec 18'. year=true면 연도까지 */
export const fmtDay = (ymd, { year = false, weekday = true } = {}) =>
  fmt({ ...(year && { year: 'numeric' }), month: 'short', day: 'numeric', ...(weekday && { weekday: 'short' }) }).format(toDate(ymd));
/** 요일 머리글 7개 (일요일부터) */
export const weekdays = () => Array.from({ length: 7 }, (_, i) =>
  fmt({ weekday: lang === 'en' ? 'short' : 'narrow' }).format(new Date(Date.UTC(2023, 0, 1 + i))));   // 2023-01-01은 일요일

// ── 서버가 만든 영업시간 문구 ('9–17 · 월화 휴무', '오늘 휴무', '24시간', '운영 · 무휴') ──
const KR_DAY = { 일: 0, 월: 1, 화: 2, 수: 3, 목: 4, 금: 5, 토: 6 };
export function hoursText(label) {
  if (!label || isKo) return label || '';
  return label.split(' · ').map(part => {
    const m = part.match(/^([일월화수목금토]+) 휴무$/);
    if (m) {
      const wd = weekdays();
      return t('{days}요일 휴무', { days: [...m[1]].map(c => wd[KR_DAY[c]]).join('·') });
    }
    return t(part);
  }).join(' · ');
}

// ── HTML에 박힌 글 바꾸기 ──
const ATTRS = ['aria-label', 'title', 'placeholder', 'alt'];
const AFFIX = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/su;   // '🏮 축제', '건너뛰기 ›', '· 지금 갈 수 있는 곳' → 앞뒤 기호는 두고 가운데만 찾음
function lookup(text) {
  const key = text.trim();
  if (dict[key] != null) return text.replace(key, dict[key]);
  const [, pre, core, post] = key.match(AFFIX) || [];
  if (core && dict[core] != null) return text.replace(key, pre + dict[core] + post);
  return null;
}
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE']);
export function translateDom(root = document.body) {
  if (isKo || !root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (SKIP.has(n.parentNode?.nodeName) || !n.nodeValue.trim() ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  for (let n; (n = walker.nextNode());) {
    const tr = lookup(n.nodeValue);
    if (tr != null) n.nodeValue = tr;
  }
  for (const el of root.querySelectorAll(ATTRS.map(a => `[${a}]`).join(','))) {
    for (const a of ATTRS) { const v = el.getAttribute(a); const tr = v ? lookup(v) : null; if (tr != null) el.setAttribute(a, tr); }
  }
  // '코스 뽑기 · YoriMichi' → 앞부분만
  document.title = document.title.replace(/^(.+?)( · YoriMichi)?$/, (m, x, tail = '') => (lookup(x) ?? x) + tail);
}
