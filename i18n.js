// 다국어(한국어·일본어·영어·중국어 간체)와 역번호 표시.
// - 화면 언어(uiLang): 이 앱을 보는 사람의 말
// - 받는 사람 언어(msgLang): 만화·문자에 쓰는 말 (따로 정하지 않으면 화면 언어와 같다)
// 한국어 문장이 그대로 사전의 열쇠다. 한국어일 때는 아무것도 바꾸지 않는다.
// 정류장·출구 주변 시설 이름은 공식 외국어 표기가 없어 한글 그대로 둔다. 역번호·로마자는 공식 자료(station-codes.js)에 있는 것만 붙인다.
const LANGS = [['ko', '한국어'], ['ja', '日本語'], ['en', 'English'], ['zh', '中文']];
const okLang = v => LANGS.some(l => l[0] === v);
const readStore = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
const writeStore = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };

const I18N = {
  ui: (() => {
    const q = new URLSearchParams(location.search).get('lang');
    const v = okLang(q) ? q : readStore('tc-ui-lang');
    return okLang(v) ? v : 'ko';
  })(),
  to: okLang(readStore('tc-msg-lang')) ? readStore('tc-msg-lang') : '',
  get msg() { return this.to || this.ui; },
};

const fillVars = (s, v) => (v ? s.replace(/\{(\w+)\}/g, (m, k) => (k in v ? String(v[k]) : m)) : s);
function trIn(lang, ko, vars) {
  const row = lang === 'ko' ? null : MESSAGES[ko];
  return fillVars(row ? row[{ ja: 0, en: 1, zh: 2 }[lang]] : ko, vars);
}
const T = (ko, vars) => trIn(I18N.ui, ko, vars); // 화면 글
const M = (ko, vars) => trIn(I18N.msg, ko, vars); // 만화·문자 글

/* ---------- 노선·색 이름 ---------- */
function lineName(L, lang = I18N.msg) { return trIn(lang, L.name); }
function colorName(L, lang = I18N.msg) { return L.colorName ? trIn(lang, L.colorName) : ''; }
// '2호선(초록색)' / 'Line 2 (green)'
function lineWithColor(L, lang = I18N.msg, name = lineName(L, lang)) {
  const c = colorName(L, lang);
  if (!c) return name;
  return lang === 'en' ? `${name} (${c})` : lang === 'ko' ? `${name}(${c})` : `${name}（${c}）`;
}

/* ---------- 역명: 동그라미 역번호 + 한글 + 외국어 표기 ---------- */
const stationKey = n => String(n || '').replace(/\(.*?\)/g, '').trim().replace(/역$/, '');
function stationInfo(name, lineId) {
  const s = STATION_CODES[`${lineId}|${stationKey(name)}`];
  return s ? { code: s[0], roman: s[1], ja: s[2], zh: s[3] } : null;
}
// 일본어 한자 역명(일본어판 위키백과에서 확인한 역만). 검색·후보·만화에 쓴다
const kanjiName = (name, lineId) => (typeof STATION_KANJI === 'undefined' ? '' : STATION_KANJI[`${lineId}|${stationKey(name)}`] || '');
// 문장 안에서는 역번호를 ⟦번호|노선⟧ 표시로 넣어 두고, 그릴 때 노선색 동그라미로 바꾼다
function stBadge(name, lineId, lang = I18N.msg) {
  if (lang === 'ko') return name;
  const s = stationInfo(name, lineId);
  return s ? `⟦${s.code}|${lineId}⟧${name}` : name;
}
function stRoman(name, lineId, lang = I18N.msg) {
  if (lang === 'ko') return '';
  const s = stationInfo(name, lineId);
  // 일본어·중국어는 로마자 대신 그 나라말 역명, 영어만 로마자
  if (!s) return '';
  if (lang === 'en') return s.roman;
  const kanji = lang === 'ja' ? kanjiName(name, lineId) : '';
  return kanji ? `${kanji}\n${s.ja}` : s[lang]; // 두 줄: 그림에서는 그대로, 문장에서는 ／ 로 잇는다
}
const oneLine = s => String(s).replace(/\n/g, '／');
function stFull(name, lineId, lang = I18N.msg) {
  const r = stRoman(name, lineId, lang);
  return stBadge(name, lineId, lang) + (r ? ` (${oneLine(r)})` : '');
}
const BADGE_RE = /⟦([^|⟧]+)\|([^⟧]*)⟧/;
/** 문자(SMS)처럼 그림이 없는 곳: 번호만 남긴다 */
const plainText = s => String(s).replace(new RegExp(BADGE_RE, 'g'), '$1 ');
/** 화면(HTML)용: 이미 esc 한 글의 표시를 동그라미로 */
const richHtml = s => String(s).replace(new RegExp(BADGE_RE, 'g'), (m, code, id) => `<span class="stno" style="border-color:${(LINE_BY_ID[id] || {}).color || '#555'}">${code}</span>`);

/* ---------- 캔버스: 표시가 든 글 재고 그리기 ---------- */
const fontPx = ctx => +(/(\d+(?:\.\d+)?)px/.exec(ctx.font) || [0, 40])[1];
const badgeParts = text => String(text).split(/(⟦[^⟧]*⟧)/).filter(Boolean);
// 역번호 글자는 항상 같은 크기로 두고, 긴 번호(P177 등)는 동그라미를 옆으로 늘린다
const badgePill = (px, code) => Math.max(px * 1.18, String(code).length * px * 0.37 + px * 0.34);
const badgeWidth = (px, part) => badgePill(px, BADGE_RE.exec(part)[1]) + px * 0.26;
function textW(ctx, text) {
  if (!String(text).includes('⟦')) return ctx.measureText(text).width;
  const px = fontPx(ctx);
  return badgeParts(text).reduce((a, p) => a + (BADGE_RE.test(p) ? badgeWidth(px, p) : ctx.measureText(p).width), 0);
}
// fillText 처럼 쓴다. textAlign·textBaseline(middle/alphabetic)을 따른다. halo 면 흰 테두리(strokeText)만 그린다
function drawText(ctx, text, x, y, halo) {
  if (!String(text).includes('⟦')) {
    if (halo) ctx.strokeText(text, x, y); else ctx.fillText(text, x, y);
    return;
  }
  const px = fontPx(ctx), align = ctx.textAlign, fill = ctx.fillStyle, base = ctx.textBaseline;
  const w = textW(ctx, text);
  let cx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const cy = base === 'middle' ? y : y - px * 0.36;
  ctx.textAlign = 'left';
  for (const p of badgeParts(text)) {
    const m = BADGE_RE.exec(p);
    if (!m) {
      if (halo) ctx.strokeText(p, cx, y); else ctx.fillText(p, cx, y);
      cx += ctx.measureText(p).width; continue;
    }
    if (halo) { cx += badgeWidth(px, p); continue; }
    const [, code, id] = m, color = (LINE_BY_ID[id] || {}).color || '#555';
    const h = px * 1.02, bw = badgePill(px, code), bx = cx + badgeWidth(px, p) / 2;
    ctx.save();
    rr(ctx, bx - bw / 2, cy - h / 2, bw, h, h / 2);
    ctx.fillStyle = '#fff'; ctx.fill();
    ctx.lineWidth = Math.max(3, px * 0.08); ctx.strokeStyle = color; ctx.stroke();
    ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    let s = px * 0.66;
    do { ctx.font = `900 ${s}px sans-serif`; s -= 1; } while (ctx.measureText(code).width > bw * 0.84 && s > 6);
    ctx.fillText(code, bx, cy + px * 0.02);
    ctx.restore();
    cx += badgeWidth(px, p);
  }
  ctx.textAlign = align; ctx.fillStyle = fill;
}
const canvasFont = () => (I18N.msg === 'ja' ? '"Noto Sans JP", ' : I18N.msg === 'zh' ? '"Noto Sans SC", ' : '') + '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';

/* ---------- 경로 계산이 만든 한국어 안내 문장 옮기기 ---------- */
const stList = (s, lineId, lang) => s.split('·').map(n => stFull(n.replace(/역$/, ''), lineId, lang)).join(lang === 'en' ? ', ' : '・');
const SENTENCES = [
  [/^(.+)행은 타지 마세요$/, (m, id, l) => trIn(l, '{x}행은 타지 마세요', { x: stFull(m[1], id, l) })],
  [/^일반열차만 타세요\. 급행은 (.+)에 서지 않아요\.$/, (m, id, l) => trIn(l, '일반열차만 타세요. 급행은 {x}에 서지 않아요.', { x: stList(m[1], id, l) })],
  [/^내려서 (.+?)까지 약 (\d+)m 걸어요$/, (m, id, l) => trIn(l, '내려서 {x}까지 약 {m}m 걸어요', { x: stFull(m[1].replace(/역$/, ''), id, l), m: m[2] })],
  [/^(.+?)에서 나와 (.+) 정류장까지 약 (\d+)m 걸어요$/, (m, id, l) => trIn(l, '{x}에서 나와 {y} 정류장까지 약 {m}m 걸어요', { x: m[1], y: m[2], m: m[3] })],
  [/^(.+) 정류장에서 (.+) 정류장까지 약 (\d+)m 걸어요$/, (m, id, l) => trIn(l, '{x} 정류장에서 {y} 정류장까지 약 {m}m 걸어요', { x: m[1], y: m[2], m: m[3] })],
  [/^(.+) 정류장까지 약 (\d+)m 걸어요$/, (m, id, l) => trIn(l, '{x} 정류장까지 약 {m}m 걸어요', { x: m[1], m: m[2] })],
  [/^(.+?)까지 약 (\d+)m 걸어요$/, (m, id, l) => trIn(l, '{x}까지 약 {m}m 걸어요', { x: stFull(m[1].replace(/역$/, ''), id, l), m: m[2] })],
];
function sentence(s, lineId, lang = I18N.msg) {
  if (lang === 'ko' || !s) return s || '';
  return s.split(' · ').map(part => {
    for (const [re, f] of SENTENCES) { const m = re.exec(part); if (m) return f(m, lineId, lang); }
    return part;
  }).join(' · ');
}
// '영등포·용산·연천 방면' → 'Toward Yeongdeungpo · …'
function dirPhrase(dir, lineId, isBus, lang = I18N.msg) {
  const base = String(dir || '').replace(/\s*방면$/, '');
  if (lang === 'ko') return base ? `${base} 방면` : '';
  if (!base) return '';
  const list = base.split('·').filter(Boolean).map(n => (isBus ? n : stFull(n, lineId, lang))).join(' · ');
  return trIn(lang, '{x} 방면', { x: list });
}

/* ---------- 화면의 고정 글 ---------- */
function applyStaticText() {
  document.documentElement.lang = I18N.ui === 'zh' ? 'zh-CN' : I18N.ui;
  document.title = T('환승 만화 도우미');
  document.querySelectorAll('[data-i18n]').forEach(el => {
    if (el.dataset.ko === undefined) el.dataset.ko = el.dataset.i18n || el.innerHTML.trim();
    el.innerHTML = T(el.dataset.ko);
  });
  document.querySelectorAll('[data-i18n-ph]').forEach(el => { el.placeholder = T(el.dataset.i18nPh); });
}
function setupLangPickers(onChange) {
  const ui = document.getElementById('ui-lang'), to = document.getElementById('msg-lang');
  const opts = LANGS.map(([v, n]) => `<option value="${v}">${n}</option>`).join('');
  const fill = () => {
    ui.innerHTML = opts; ui.value = I18N.ui;
    to.innerHTML = `<option value="">${T('화면 언어와 같게')}</option>` + opts; to.value = I18N.to;
  };
  fill();
  ui.addEventListener('change', () => {
    I18N.ui = ui.value; writeStore('tc-ui-lang', I18N.ui);
    // 주소의 ?lang= 이 남아 있으면 새로고침 때 고른 말을 덮어쓴다
    try { const u = new URL(location.href); if (u.searchParams.has('lang')) { u.searchParams.delete('lang'); history.replaceState(null, '', u); } } catch (e) { }
    fill(); applyStaticText(); onChange();
  });
  to.addEventListener('change', () => { I18N.to = to.value; writeStore('tc-msg-lang', I18N.to); onChange(); });
  applyStaticText();
}
