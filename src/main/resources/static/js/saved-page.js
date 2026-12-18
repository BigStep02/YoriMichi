// 저장함(縁帳): 저장한 코스·축제·놀거리·맛집
// 맛집은 place_id만 저장 → 카드 제목(가게 이름)은 /api/restaurants/names 로 그때그때 불러옴. 상세는 [상세 보기] 때만
// 메모는 제목을 바꾸지 않고 카드 아래 나무패(絵馬)로 따로 보여줌
import { api, getToken } from './api.js';
import { renderHeader } from './header.js';
import { regionKo } from './regions.js';
import { icons, esc } from './icons.js';
import { kindIcon, kindLabel } from './spotsheet.js';
import { openRestaurantSheet, placeMapsUrl } from './rsheet.js';
import { saveButton, syncSave, toast, OMAMORI } from './saved.js';
import { formatRange } from './dates.js';
import { mountSheet, closeSheet } from './sheet.js';
import { t, isKo, nameOf } from './i18n.js';

renderHeader();
document.getElementById('back-link').insertAdjacentHTML('afterbegin', icons.back());

const listEl = document.getElementById('list');
const tabButtons = document.querySelectorAll('[data-tab]');
const qp = new URLSearchParams(location.search);
const TABS = ['ALL', 'COURSE', 'FESTIVAL', 'SPOT', 'RESTAURANT'];
let tab = TABS.includes(qp.get('tab')) ? qp.get('tab') : 'ALL';
let items = [];

const dateLabel = (iso) => { const d = new Date(iso); return `${d.getMonth() + 1}/${d.getDate()}`; };   // 숫자만이라 언어 상관없음

// ── 카드 ──
// 축제·놀거리·맛집 모두 같은 도장 카드: 위에 이름, 아래 지역만. 메모는 나무패로 따로

/** 메모 나무패. id를 주면 눌러서 고칠 수 있음 */
function memoNote(memo, id) {
  if (!memo) return '';
  const attr = id != null ? ` role="button" tabindex="0" data-memo="${id}" aria-label="${t('메모 고치기')}"` : '';
  return `<div class="sv-note"${attr}><span class="sv-note-seal" lang="ja" aria-hidden="true">記</span><p>${esc(memo)}</p></div>`;
}

const latLngMapsUrl = (lat, lng) => `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

/** 공통 카드. o: { mark, tone, kicker, title, titleJa, sub, ended, main(html), map(url), body(저장 body) } */
function sealCard(it, o) {
  return `
    <article class="sv-seal tone-${o.tone}${o.ended ? ' sv-ended' : ''}" data-id="${it.id}">
      <span class="sv-seal-mark" lang="ja" aria-hidden="true">${o.mark}</span>
      <div class="sv-seal-body">
        <span class="sv-kicker">${o.kicker}</span>
        <h3 class="sv-seal-t"${o.titleAttr || ''}>${o.title}</h3>
        ${o.sub ? `<p class="sv-seal-sub">${esc(o.sub)}</p>` : ''}
        ${memoNote(it.memo, it.id)}
        <div class="cx-actions">
          ${o.main}
          ${o.map ? `<a class="dp-ico" href="${esc(o.map)}" target="_blank" rel="noopener" aria-label="${t('구글 지도')}" title="${t('구글 지도')}">${icons.map('icon')}</a>` : ''}
          <button type="button" class="dp-ico" data-memo="${it.id}" aria-label="${it.memo ? t('메모 고치기') : t('메모 남기기')}" title="${t('메모')}">${MEMO_IC}</button>
          ${saveButton(it.key, { ...o.body, memo: it.memo || undefined }, 'ico')}
        </div>
      </div>
    </article>`;
}

function festCard(it) {
  const f = it.festival;
  const badge = f.status === 'ONGOING' ? `<span class="sv-badge live">${t('진행 중')}</span>`
    : f.status === 'UPCOMING' ? `<span class="sv-badge">D-${f.dDay}</span>`
    : `<span class="sv-badge off">${t('올해 끝남')}</span>`;
  return sealCard(it, {
    mark: '祭', tone: 'fest', ended: f.status === 'ENDED',
    kicker: `🏮 ${t('축제')} ${badge}`,
    title: esc(nameOf(f)),
    titleAttr: isKo ? '' : ' lang="ja"',
    sub: [regionKo(f.prefecture, f.city), f.startDate ? formatRange(f.startDate, f.endDate) : ''].filter(Boolean).join(' · '),
    main: `<a class="dp-main" href="/festival.html?id=${encodeURIComponent(f.id)}">${t('상세 보기')}</a>`,
    map: latLngMapsUrl(f.lat, f.lng),
    body: { type: 'FESTIVAL', festivalId: f.id },
  });
}

function spotCard(it) {
  const s = it.spot;
  const badge = s.openNow === true ? `<span class="sv-badge open">${t('영업 중')}</span>`
    : s.openNow === false ? `<span class="sv-badge off">${t('영업 전·종료')}</span>` : '';
  return sealCard(it, {
    mark: '遊', tone: 'spot',
    kicker: `${kindIcon(s.kind)} ${esc(kindLabel(s.kind))} ${badge}`,
    title: esc(nameOf(s)),
    titleAttr: isKo ? '' : ' lang="ja"',
    sub: regionKo(s.prefecture, s.city),
    main: `<a class="dp-main" href="/spot.html?id=${encodeURIComponent(s.id)}">${t('상세 보기')}</a>`,
    map: latLngMapsUrl(s.lat, s.lng),
    body: { type: 'SPOT', spotId: s.id },
  });
}

/** 맛집: DB엔 place_id만 있어서 이름은 그릴 때 따로 불러옴 (restNames) */
const restNames = new Map();
function restCard(it) {
  const r = it.restaurant;
  const name = restNames.get(r.placeId);
  return sealCard(it, {
    mark: '食', tone: 'rest',
    kicker: `🍴 ${t('맛집')}`,
    title: name ? esc(name)
      : `<span class="sv-name-wait">${restNames.has(r.placeId) ? t('이름을 불러오지 못했어요') : t('가게 이름 불러오는 중')}</span>`,
    titleAttr: ` lang="ja" data-rname="${esc(r.placeId)}"`,
    sub: regionKo(r.prefecture, r.city),
    main: `<button type="button" class="dp-main" data-open="${esc(r.placeId)}" data-met-type="${esc(r.metType || '')}" data-met-id="${r.metId ?? ''}">${t('상세 보기')}</button>`,
    map: placeMapsUrl(r.placeId),
    body: { type: 'RESTAURANT', placeId: r.placeId, metType: r.metType || undefined, metId: r.metId ?? undefined },
  });
}

/** 아직 이름 모르는 맛집만 한 번에 조회해서 카드 제목 채움 */
async function fillRestNames() {
  const ids = [...new Set(items.filter(i => i.type === 'RESTAURANT').map(i => i.restaurant.placeId))]
    .filter(id => !restNames.has(id));
  if (!ids.length) return;
  let map = {};
  try {
    map = await api(`/api/restaurants/names?ids=${ids.map(encodeURIComponent).join(',')}`, { auth: false }) || {};
  } catch { /* 이름 못 불러와도 카드는 그대로 */ }
  ids.forEach(id => restNames.set(id, map[id] || null));
  listEl.querySelectorAll('[data-rname]').forEach(el => {
    const n = restNames.get(el.dataset.rname);
    el.innerHTML = n ? esc(n) : `<span class="sv-name-wait">${t('이름을 불러오지 못했어요')}</span>`;
  });
}

function courseCard(it) {
  const c = it.course;
  const NODE = ['壱', '弐', '参', '肆'];
  const step = (s, i) => {
    let label, body;
    if (s.type === 'SPOT') {
      label = `${kindIcon(s.kind)} ${t('명소')}`;
      body = `<a class="sv-step-name" href="/spot.html?id=${s.id}">${esc(nameOf(s))}</a>`;
    } else if (s.type === 'FESTIVAL') {
      label = `🏮 ${t('축제')}`;
      body = `<a class="sv-step-name" href="/festival.html?id=${s.id}">${esc(nameOf(s))}</a>`;
    } else if (s.type === 'PLACE') {
      label = t('명소');
      body = `<a class="sv-step-name" href="${esc(placeMapsUrl(s.placeId))}" target="_blank" rel="noopener">${t('구글 지도에서 보기')} ↗</a>`;
    } else {
      const met = c.stops.find(x => x.type === 'SPOT' || x.type === 'FESTIVAL');
      label = `🍴 ${t('맛집')}`;
      body = `<button type="button" class="sv-step-open" data-open="${esc(s.placeId)}" data-met-type="${met?.type || ''}" data-met-id="${met?.id ?? ''}"><span lang="ja">封</span> ${t('상세 보기')}</button>`;
    }
    return `
      <li class="sv-step">
        <span class="cx-node ${s.type === 'RESTAURANT' ? 'rest' : s.type === 'FESTIVAL' ? 'fest' : 'spot'}"><span lang="ja">${NODE[i] || i + 1}</span></span>
        <div><span class="cx-label">${label}</span>${body}</div>
      </li>`;
  };
  const first = c.stops.find(s => s.prefecture || s.city);
  return `
    <article class="sv-course" data-id="${it.id}">
      <header class="sv-course-h">
        <span class="cx-seal" lang="ja">縁</span>
        <div class="cx-head-t">
          <span class="cx-kicker">${esc(first ? regionKo(first.prefecture, first.city) : t('오늘의 코스'))} · ${dateLabel(it.createdAt)}</span>
          <b>${t('엮은 코스')}</b>
        </div>
        ${saveButton(it.key, { type: 'COURSE', memo: it.memo || undefined, course: { preset: c.preset, stops: c.stops.map(x => ({ type: x.type, id: x.id ?? undefined, placeId: x.placeId ?? undefined })) } }, 'ico')}
      </header>
      <ol class="sv-steps">${c.stops.map(step).join('<li class="sv-thread" aria-hidden="true"></li>')}</ol>
      ${memoNote(it.memo)}
    </article>`;
}

const CARD = { FESTIVAL: festCard, SPOT: spotCard, RESTAURANT: restCard, COURSE: courseCard };
const SEC = { COURSE: `縁 ${t('엮은 코스')}`, FESTIVAL: `🏮 ${t('축제')}`, SPOT: t('놀거리'), RESTAURANT: `🍴 ${t('맛집')}` };

// ── 그리기 ──

function render() {
  tabButtons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tab === tab)));
  if (!items.length) {
    listEl.innerHTML = `
      <div class="sv-empty">
        <span class="sv-empty-ic">${OMAMORI}</span>
        <p><b>${t('아직 맺은 인연이 없어요')}</b></p>
        <p class="muted">${t('뽑기에서 마음에 드는 곳을 만나면 お守り 버튼으로 저장해 보세요.')}</p>
        <a class="btn-primary" href="/draw.html">${t('오늘의 우연 잇기')}</a>
      </div>`;
    return;
  }
  const types = tab === 'ALL' ? ['COURSE', 'FESTIVAL', 'SPOT', 'RESTAURANT'] : [tab];
  const html = types.map(ty => {
    const list = items.filter(it => it.type === ty);
    if (!list.length) return tab === 'ALL' ? '' : `<p class="muted empty-line">${t('이 종류는 아직 저장한 게 없어요.')}</p>`;
    return `
      <div class="sec-title nb-sec"><h2>${SEC[ty]}</h2><span class="sec-sub">${list.length}</span></div>
      <div class="sv-list">${list.map(CARD[ty]).join('')}</div>`;
  }).join('');
  listEl.innerHTML = html + (types.includes('RESTAURANT') && items.some(i => i.type === 'RESTAURANT')
    ? `<p class="attribution">${t('맛집은 Google 장소 ID만 저장해요 · 가게 정보: Google 지도')}</p>` : '');

  fillRestNames();
  listEl.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', () => {
    const ctx = b.dataset.metId ? { metType: b.dataset.metType, metId: Number(b.dataset.metId) } : {};
    openRestaurantSheet({ placeId: b.dataset.open }, ctx);
  }));
  listEl.querySelectorAll('[data-memo]').forEach(b => {
    b.addEventListener('click', () => editMemo(Number(b.dataset.memo)));
    if (b.matches('.sv-note')) b.addEventListener('keydown', (e) => { if (e.key === 'Enter') editMemo(Number(b.dataset.memo)); });
  });
  syncSave(listEl);
}

const MEMO_MAX = 500;
const MEMO_IC = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20.5h4.2L19.6 9.1a2.1 2.1 0 0 0 0-3L17.9 4.4a2.1 2.1 0 0 0-3 0L3.5 15.8v4.7z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M13.4 5.9l4.7 4.7" stroke="currentColor" stroke-width="1.6"/></svg>';
const MEMO_CHIPS = ['꼭 다시 가기', '웨이팅 있음', '현금만', '예약 필요', '혼밥 OK'].map(c => t(c));

/** 메모 시트: 나무패(絵馬)에 적어 거는 느낌 */
function editMemo(id) {
  const it = items.find(x => x.id === id);
  if (!it) return;
  const where = (it.festival && nameOf(it.festival)) || (it.spot && nameOf(it.spot))
    || (it.restaurant && restNames.get(it.restaurant.placeId)) || (it.course ? t('엮은 코스') : t('저장한 곳'));
  const body = `
    <div class="memo-ema">
      <span class="memo-hole" aria-hidden="true"></span>
      <div class="memo-head">
        <span class="memo-seal" lang="ja" aria-hidden="true">記</span>
        <span class="memo-where">${esc(where)}</span>
      </div>
      <textarea class="memo-ta" data-ta maxlength="${MEMO_MAX}" rows="5" placeholder="${t('다음에 뭐 먹을지, 누구랑 올지 적어 두세요')}" aria-label="${t('메모')}">${esc(it.memo || '')}</textarea>
      <div class="memo-count"><b data-n>0</b> / ${MEMO_MAX}</div>
    </div>
    <div class="memo-chips" aria-label="${t('빠르게 적기')}">
      ${MEMO_CHIPS.map(c => `<button type="button" class="memo-chip" data-chip="${esc(c)}">+ ${esc(c)}</button>`).join('')}
    </div>`;
  const footer = `
    <div class="memo-foot">
      ${it.memo ? `<button type="button" class="memo-del" data-del>${t('지우기')}</button>` : ''}
      <button type="button" class="btn-primary memo-ok" data-ok>${it.memo ? t('고쳐 걸기') : t('걸어 두기')}</button>
    </div>`;
  const wrap = mountSheet(it.memo ? t('메모 고치기') : t('메모 남기기'), body, { footer });
  wrap.querySelector('.sheet').classList.add('sheet-memo');
  const ta = wrap.querySelector('[data-ta]');
  const n = wrap.querySelector('[data-n]');
  const count = () => { n.textContent = ta.value.length; n.parentElement.classList.toggle('full', ta.value.length >= MEMO_MAX); };
  count();
  ta.addEventListener('input', count);
  setTimeout(() => { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 260);

  wrap.querySelectorAll('[data-chip]').forEach(b => b.addEventListener('click', () => {
    const add = b.dataset.chip;
    const v = ta.value.trimEnd();
    ta.value = (v ? `${v}\n${add}` : add).slice(0, MEMO_MAX);
    count(); ta.focus();
  }));

  const save = async (memo, btn) => {
    btn.disabled = true;
    try {
      const updated = await api(`/api/saved/${id}`, { method: 'PATCH', body: { memo: memo.slice(0, MEMO_MAX) } });
      items = items.map(x => x.id === id ? updated : x);
      closeSheet();
      render();
      toast(memo ? t('메모를 걸어 뒀어요') : t('메모를 지웠어요'));
    } catch (e) {
      btn.disabled = false;
      toast(e.message || t('메모를 저장하지 못했어요'));
    }
  };
  wrap.querySelector('[data-ok]').addEventListener('click', (e) => save(ta.value.trim(), e.currentTarget));
  wrap.querySelector('[data-del]')?.addEventListener('click', (e) => save('', e.currentTarget));
}

async function load() {
  if (!getToken()) {
    listEl.innerHTML = `
      <div class="sv-empty">
        <span class="sv-empty-ic">${OMAMORI}</span>
        <p><b>${t('로그인하면 縁帳을 쓸 수 있어요')}</b></p>
        <p class="muted">${t('뽑은 코스와 맛집·축제·놀거리를 모아 둘 수 있어요.')}</p>
        <a class="btn-primary" href="/login.html?next=${encodeURIComponent('/saved.html')}">${t('로그인')}</a>
      </div>`;
    return;
  }
  listEl.innerHTML = '<div class="skeleton-row" style="height:84px"></div><div class="skeleton-row" style="height:84px;margin-top:10px"></div>';
  try {
    items = await api('/api/saved');
    render();
  } catch (e) {
    listEl.innerHTML = `<p class="muted empty-line">${esc(e.message)}</p><div class="r-actions"><button type="button" class="btn-ghost" data-retry>${t('다시 시도')}</button></div>`;
    listEl.querySelector('[data-retry]').addEventListener('click', load);
  }
}

// ── 저장 해제 → 새로고침 없이 카드가 스르륵 사라지고, 개수·빈 섹션도 바로 정리 ──
const reduceMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 카드가 옆으로 살짝 밀리며 흐려진 뒤, 높이가 접히며 아래 카드들이 부드럽게 올라옴 */
function vanish(el) {
  el.style.pointerEvents = 'none';
  if (reduceMotion()) {
    return el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove());
  }
  const cs = getComputedStyle(el), h = el.offsetHeight;
  const gap = parseFloat(getComputedStyle(el.parentElement).rowGap) || 0;
  // 목록 사이 간격(gap)까지 같이 접어야 마지막에 툭 튀지 않음
  const edge = el.previousElementSibling ? 'marginTop' : 'marginBottom';
  const full = { height: `${h}px`, paddingTop: cs.paddingTop, paddingBottom: cs.paddingBottom, [edge]: '0px' };
  const gone = { height: '0px', paddingTop: '0px', paddingBottom: '0px', [edge]: el.nextElementSibling || el.previousElementSibling ? `${-gap}px` : '0px' };
  el.style.overflow = 'hidden';
  const a = el.animate([
    { ...full, opacity: 1, transform: 'none', filter: 'blur(0px)' },
    { ...full, opacity: 0, transform: 'translateX(16px) scale(.97)', filter: 'blur(2px)', offset: .5 },
    { ...gone, opacity: 0, transform: 'translateX(16px) scale(.97)', filter: 'blur(2px)' },
  ], { duration: 620, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
  return a.finished.then(() => el.remove(), () => el.remove());
}
function fadeOut(el) {
  if (!el) return Promise.resolve();
  return el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: reduceMotion() ? 150 : 320, easing: 'ease', fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove());
}
function fadeIn(el) { el?.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: reduceMotion() ? 150 : 420, easing: 'ease-out' }); }

/** 섹션별 개수 다시 세기 · 빈 섹션 제목 지우기 */
function tidy() {
  if (!items.length || (tab !== 'ALL' && !items.some(it => it.type === tab))) {   // 다 지웠으면 빈 화면 안내를 부드럽게
    render(); fadeIn(listEl.firstElementChild); return;
  }
  listEl.querySelectorAll('.sv-list').forEach(list => {
    const title = list.previousElementSibling?.classList.contains('sec-title') ? list.previousElementSibling : null;
    if (!list.children.length) { fadeOut(title); fadeOut(list); return; }
    const n = title?.querySelector('.sec-sub'); if (n) n.textContent = list.children.length;
  });
  if (!items.some(i => i.type === 'RESTAURANT')) fadeOut(listEl.querySelector('.attribution'));
}

document.addEventListener('yori:saved-change', (e) => {
  const { key, on } = e.detail || {};
  if (on || !key) return;
  const before = items.length;
  items = items.filter(it => it.key !== key);
  if (items.length === before) return;
  const cards = [...listEl.querySelectorAll('[data-save-key]')]
    .filter(b => b.dataset.saveKey === key)
    .map(b => b.closest('article'))
    .filter(Boolean);
  if (!cards.length) { render(); return; }
  Promise.all(cards.map(vanish)).then(tidy);
});

tabButtons.forEach(b => b.addEventListener('click', () => {
  tab = b.dataset.tab;
  const u = new URL(location.href);
  tab === 'ALL' ? u.searchParams.delete('tab') : u.searchParams.set('tab', tab);
  history.replaceState(history.state, '', u);
  render();
}));

load();
