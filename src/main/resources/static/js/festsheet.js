// 축제 상세 시트 (코스 뽑기 결과에서 페이지 이동 없이 보기)
import { api } from './api.js';
import { mountSheet } from './sheet.js';
import { icons, esc } from './icons.js';
import { regionKo } from './regions.js';
import { formatRange, dDayLabel } from './dates.js';
import { saveButton, syncSave, festKey } from './saved.js';
import { t, isKo, nameOf, subNameOf } from './i18n.js';
import { translateContent } from './contenttr.js';

const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : null);

/** f: 코스 응답의 festival(id 필수). 설명·팁은 /api/festivals/{id}로 불러와 채움 */
export async function openFestivalSheet(f) {
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${f.lat},${f.lng}`;
  const status = f.ongoing ? `<span class="open-badge">${t('진행 중')}</span>`
    : (f.dDay != null ? `<span class="type-chip">${esc(dDayLabel(f.dDay, f.ongoing))}</span>` : '');
  const body = `
    <div class="result-top">
      <span class="type-chip">🏮 ${t('축제')}</span>
      ${status}
      ${f.id ? saveButton(festKey(f.id), { type: 'FESTIVAL', festivalId: f.id }) : ''}
    </div>
    <h3 class="r-name"${isKo ? '' : ' lang="ja"'}>${esc(nameOf(f))}</h3>
    ${subNameOf(f) ? `<p class="r-name-ko" lang="ja">${esc(subNameOf(f))}</p>` : ''}
    <p class="muted">${esc(regionKo(f.prefecture, f.city))}${f.distanceKm != null ? ` · ${Number(f.distanceKm).toFixed(1)}km` : ''}</p>
    <section class="sp-info">
      ${f.startDate ? `<div class="sp-row"><span class="sp-k">${t('기간')}</span><span>${esc(formatRange(f.startDate, f.endDate))}</span></div>` : ''}
    </section>
    <div data-fest-body><div class="sk-line"></div><div class="sk-line short"></div></div>`;
  const footer = `
    <div class="r-actions" style="margin-top:0">
      <a class="btn-primary" href="${esc(mapUrl)}" target="_blank" rel="noopener">${icons.map('icon')} ${t('구글 지도에서 길찾기')}</a>
      <a class="btn-sub" href="/festival.html?id=${encodeURIComponent(f.id)}">${t('축제 페이지 전체 보기 →')}</a>
    </div>`;
  const wrap = mountSheet(t('축제 정보'), body, { footer });
  syncSave(wrap);

  const d = await api(`/api/festivals/${encodeURIComponent(f.id)}`, { auth: false }).catch(() => null);
  if (!wrap.isConnected) return;
  const el = wrap.querySelector('[data-fest-body]');
  if (!d) { el.innerHTML = isKo && f.summary ? `<p class="sp-desc">${esc(f.summary)}</p>` : `<p class="ai-muted">${t('정보를 불러오지 못했어요')}</p>`; return; }
  const official = safeUrl(d.officialUrl);
  el.innerHTML = `
    ${isKo ? '' : '<div class="tr-slot" data-tr-badge></div>'}
    ${d.description ? `<p class="sp-desc" data-tr="description">${esc(d.description)}</p>` : ''}
    ${d.tips ? `<div class="ai-box"><div class="ai-head">${t('이렇게 즐겨요')}</div><p class="sp-desc" data-tr="tips">${esc(d.tips)}</p></div>` : ''}
    ${official ? `<a class="sp-official" href="${esc(official)}" target="_blank" rel="noopener"><span>${t('공식 사이트')}</span><span aria-hidden="true">↗</span></a>` : ''}
    <p class="attribution">${d.verifiedAt ? `${t('날짜 확인: {date}', { date: esc(String(d.verifiedAt).replaceAll('-', '.')) })} · ` : `${t('날짜는 예년 일정 기준이에요')} · `}${t('일정은 바뀔 수 있어요')}</p>`;
  translateContent(el, 'FESTIVAL', d.id);
}
