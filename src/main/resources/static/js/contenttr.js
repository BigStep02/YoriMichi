// 축제·놀거리 본문(설명·팁·요금/운영 메모) 자동 번역 — 서버 /api/translations (Gemini + DB 캐시)
// 쓰는 법: 원문을 넣은 요소에 data-tr="description|tips|hoursNote|feeNote", 번역 표시 자리에 data-tr-badge
import { api } from './api.js';
import { t, lang, isKo } from './i18n.js';

const memo = new Map();   // 'SPOT:12' → Promise<dto|null>

function fetchTr(type, id) {
  const key = `${type}:${id}`;
  if (!memo.has(key)) {
    memo.set(key, api(`/api/translations?type=${type}&id=${encodeURIComponent(id)}&lang=${encodeURIComponent(lang)}`, { auth: false })
      .then(d => (d?.status === 'OK' ? d : null))
      .catch(() => null)
      .then(d => { if (!d) memo.delete(key); return d; }));   // 실패는 다음에 다시 시도
  }
  return memo.get(key);
}

/** root 안의 [data-tr] 원문을 번역으로 바꾸고, [data-tr-badge]에 '자동 번역 · 원문 보기' 토글을 단다 */
export async function translateContent(root, type, id) {
  if (isKo || !root || id == null) return;
  const els = [...root.querySelectorAll('[data-tr]')];
  if (!els.length) return;
  els.forEach(el => el.classList.add('tr-wait'));
  const d = await fetchTr(type, id);
  els.forEach(el => el.classList.remove('tr-wait'));
  if (!d || !root.isConnected) return;

  const done = els.filter(el => {
    const v = d[el.dataset.tr];
    if (!v) return false;
    el.dataset.orig = el.textContent;
    el.dataset.trText = v;
    el.textContent = v;
    el.lang = lang;
    return true;
  });
  if (!done.length) return;

  const badge = root.querySelector('[data-tr-badge]');
  if (!badge) return;
  let showingOrig = false;
  badge.innerHTML = `<button type="button" class="tr-badge"><span class="tr-globe" aria-hidden="true">🌐</span>${t('자동 번역')} · <u>${t('원문 보기')}</u></button>`;
  badge.querySelector('button').addEventListener('click', (e) => {
    showingOrig = !showingOrig;
    done.forEach(el => {
      el.textContent = showingOrig ? el.dataset.orig : el.dataset.trText;
      el.lang = showingOrig ? 'ko' : lang;
    });
    e.currentTarget.querySelector('u').textContent = showingOrig ? t('번역 보기') : t('원문 보기');
  });
}
