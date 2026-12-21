// 공통 헤더: 서비스명 + 로그인 상태
import { api, getToken, clearToken } from './api.js';
import { esc, icons } from './icons.js';
import { setDev } from './mock.js';
import { OMAMORI } from './saved.js';
import { t, lang, isKo, LANGS, setLang } from './i18n.js';
import { mountSheet, closeSheet } from './sheet.js';

const GLOBE = '<svg class="icon lang-globe" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.7 3.8 5.7 3.8 9s-1.2 6.3-3.8 9c-2.6-2.7-3.8-5.7-3.8-9S9.4 5.7 12 3z"/></svg>';
// 언어 카드 왼쪽 도장 글자 + 보조 이름(영어)
const LANG_SEAL = { ko: '한', ja: 'あ', en: 'A', 'zh-CN': '简', 'zh-TW': '繁', th: 'ก', vi: 'Vi' };
// 보조 이름: 지금 화면 언어로 쓴 언어 이름 (한국어 화면이면 '일본어', 영어 화면이면 'Japanese')
// 그 언어 자신이 고른 줄이면 영어 이름. 그래도 같으면(영어 화면의 English) 비움
const DN_CODE = { 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant' };   // '중국어(중국)' 대신 '중국어(간체)'
const dn = (ui, code) => { try { return new Intl.DisplayNames([ui], { type: 'language' }).of(DN_CODE[code] || code); } catch { return ''; } };
const langSub = (l) => [dn(lang, l.code), dn('en', l.code)].find(x => x && x !== l.label) || '';

function langButton() {
  const cur = LANGS.find(l => l.code === lang);
  return `<button type="button" class="lang-btn" data-lang-open aria-haspopup="dialog" aria-label="${t('언어')} · Language" title="${t('언어')} · Language">${GLOBE}<span>${cur.short}</span></button>`;
}

export function openLangSheet() {
  const body = `
    <div class="lang-list" role="radiogroup" aria-label="Language">
      ${LANGS.map(l => `
        <button type="button" class="lang-opt${l.code === lang ? ' on' : ''}" role="radio" aria-checked="${l.code === lang}" data-lang="${l.code}" lang="${l.code}">
          <span class="lang-seal" aria-hidden="true">${LANG_SEAL[l.code]}</span>
          <span class="lang-tx"><b>${l.label}</b>${langSub(l) ? `<small>${langSub(l)}</small>` : ''}</span>
          <span class="lang-check" aria-hidden="true"></span>
        </button>`).join('')}
    </div>
    ${isKo ? '' : `<p class="lang-note">${t('가게·축제 이름은 현지 간판과 같은 일본어로 보여줘요. 설명은 자동 번역이라 조금 어색할 수 있어요.')}</p>`}`;
  const title = lang === 'en' ? 'Language' : `${t('언어')} · Language`;
  const wrap = mountSheet(title, body);
  wrap.querySelector('.sheet').classList.add('sheet-lang');
  wrap.querySelector('.lang-list').addEventListener('click', (e) => {
    const b = e.target.closest('[data-lang]');
    if (!b) return;
    if (b.dataset.lang === lang) { closeSheet(); return; }
    wrap.querySelectorAll('.lang-opt').forEach(x => x.classList.toggle('on', x === b));
    setTimeout(() => setLang(b.dataset.lang), 160);   // 고른 표시가 잠깐 보이고 새로 불러옴
  });
}

export const APP_NAME = 'YoriMichi';

export async function renderHeader() {
  const el = document.getElementById('app-header');
  if (!el) return;
  el.className = 'app-header';
  el.innerHTML = `<a class="brand" href="/">${esc(APP_NAME)}<small lang="ja">よりみち</small></a><div class="head-right">${langButton()}<div class="user"></div></div>`;
  el.querySelector('[data-lang-open]').addEventListener('click', openLangSheet);
  const userBox = el.querySelector('.user');

  const loginLink = () => {
    userBox.innerHTML = `<a class="icon-btn" href="/login.html" aria-label="${t('로그인')}" title="${t('로그인')}">${icons.user('icon icon-lg')}</a>`;
  };

  if (!getToken()) { setDev(false); return loginLink(); }

  try {
    const me = await api('/api/users/me');
    setDev(!!me.developer);
    userBox.innerHTML = `<a class="icon-btn saved-link" href="/saved.html" aria-label="${t('저장함')} 縁帳" title="${t('저장함')}">${OMAMORI}</a>
      <span class="nick">${esc(me.nickname)}</span>${t('님')}
      <button type="button" class="link-btn" data-logout>${t('로그아웃')}</button>`;
    userBox.querySelector('[data-logout]').addEventListener('click', () => {
      clearToken();
      setDev(false);
      location.href = '/';
    });
  } catch {
    // 토큰 만료(401 → api.js에서 삭제) 또는 서버 오류
    if (!getToken()) setDev(false);
    loginLink();
  }
}
