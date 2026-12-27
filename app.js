// 입력 → 만화 컷 데이터 → 그림 → 저장/공유
const STORE_KEY = 'transfer-comic-v1';
const blankLeg = () => ({ line: 'L1', busNo: '', dir: '', next: '', prev: '', off: '', hint: '' });
let state = {
  go: { start: '', legs: [blankLeg()], place: '', exit: '', note: '' },
  back: { start: '', legs: [blankLeg()], place: '', exit: '', note: '' },
};

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function load() {
  try {
    const fromHash = location.hash.startsWith('#r=') ? JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3))))) : null;
    const saved = fromHash || JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && saved.go && saved.back) state = saved;
    // 출구 번호·갈 곳을 넣는 칸을 없앴으므로, 예전에 저장된 값은 지운다(지울 방법이 없이 만화에 남지 않게)
    for (const w of [state.go, state.back]) { w.exit = ''; w.note = ''; w.pickPlace = ''; }
  } catch (e) { /* 저장값이 깨졌으면 빈 값으로 */ }
}
function save() { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }

/* ---------- 입력 화면 ---------- */
function lineOptions(sel) {
  const sub = LINES.filter(l => !l.bus).map(l => `<option value="${l.id}" ${l.id === sel ? 'selected' : ''}>${l.name}${l.colorName ? ' (' + l.colorName + ')' : ''}</option>`).join('');
  const bus = LINES.filter(l => l.bus).map(l => `<option value="${l.id}" ${l.id === sel ? 'selected' : ''}>${l.name}${l.colorName ? ' (' + l.colorName + ')' : ''}</option>`).join('');
  return `<optgroup label="지하철·전철">${sub}</optgroup><optgroup label="버스">${bus}</optgroup>`;
}
function stopsOf(way, i) {
  const leg = way.legs[i], L = LINE_BY_ID[leg.line];
  if (L.bus || !leg.off) return null;
  return ROUTER.lineStops(leg.line, boardOf(way, i), leg.off);
}
function boardOf(way, i) { return way.legs[i].board || (i === 0 ? way.start : way.legs[i - 1].off); }

function renderWay(key) {
  const way = state[key];
  const box = $(`#${key}-legs`);
  box.innerHTML = way.legs.map((leg, i) => {
    const L = LINE_BY_ID[leg.line];
    const board = boardOf(way, i) || (i === 0 ? '출발역' : `${i}번 구간에서 내린 역`);
    return `
    <div class="leg" style="--lc:${L.color}">
      <div class="leg-head">
        <span class="leg-no">${i + 1}</span>
        <span class="leg-title">${i === 0 ? '처음 타기' : '갈아타기'} · <b>${esc(board)}</b>에서 탐</span>
        ${way.legs.length > 1 ? `<button class="mini danger" data-act="del" data-way="${key}" data-i="${i}">구간 삭제</button>` : ''}
      </div>
      <label>무엇을 타나요
        <select data-way="${key}" data-i="${i}" data-f="line">${lineOptions(leg.line)}</select>
      </label>
      ${L.bus ? `<label>버스 번호<input data-way="${key}" data-i="${i}" data-f="busNo" value="${esc(leg.busNo)}" placeholder="예: 5500-2" inputmode="text"></label>` : ''}
      <label>${L.bus ? '어느 쪽 정류장 / 방면' : '방면 (타는 쪽 승강장의 다음 역)'}
        <input class="${leg.dir ? '' : 'need'}" data-way="${key}" data-i="${i}" data-f="dir" value="${esc(leg.dir)}" placeholder="${L.bus ? '예: 강남역 방면' : '예: 대방'}">
      </label>
      <label>내리는 ${L.bus ? '정류장' : '역'}
        <input class="${leg.off ? '' : 'need'}" data-way="${key}" data-i="${i}" data-f="off" value="${esc(leg.off)}" placeholder="${L.bus ? '예: 잠실' : '예: 노량진'}">
      </label>
      ${L.bus ? '' : `<p class="auto-stops">${(() => { const s = stopsOf(way, i); return s ? `앱이 알려 주는 역: 탄 다음 역 <b>${esc(s.next)}</b>${s.prev && s.prev !== s.next ? ` · 내리기 직전 역 <b>${esc(s.prev)}</b>` : ''}` : '내리는 역을 넣으면 탄 다음 역과 내리기 직전 역을 앱이 찾아 넣어요.'; })()}</p>`}
      <label>도움말 (선택)
        <input data-way="${key}" data-i="${i}" data-f="hint" value="${esc(leg.hint)}" placeholder="예: 급행: 동작 다음 하차 / 보통: 노들 다음 하차">
      </label>
    </div>`;
  }).join('');
  $(`#${key}-start`).value = way.start;
  $(`#${key}-place`).value = way.place;
  $(`#${key}-exit`).value = way.exit;
  $(`#${key}-note`).value = way.note;
}
function renderForm() { renderWay('go'); renderWay('back'); }

document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.f) {
    const way = state[t.dataset.way];
    way.legs[+t.dataset.i][t.dataset.f] = t.value.trim();
    if (t.dataset.f === 'line') renderWay(t.dataset.way);
    else if (t.dataset.f === 'off') { save(); clearTimeout(window._rt); window._rt = setTimeout(() => { const f = document.activeElement; const sel = f && f.dataset.f ? `[data-way="${f.dataset.way}"][data-i="${f.dataset.i}"][data-f="${f.dataset.f}"]` : null; renderWay(t.dataset.way); if (sel) document.querySelector(sel)?.focus(); }, 700); }
    else { t.classList.toggle('need', !t.value.trim() && (t.dataset.f === 'dir' || t.dataset.f === 'off')); refreshBoardLabels(t.dataset.way); }
    save();
  } else if (t.dataset.top) {
    const [key, f] = t.dataset.top.split('.');
    state[key][f] = t.value.trim();
    if (f === 'start') refreshBoardLabels(key);
    // 출구를 직접 고치면 목록에서 골랐던 곳 이름은 맞지 않을 수 있어 지운다
    if (f === 'exit') clearPick(state[key]);
    save();
  }
});
function clearPick(way) { if (way.pickPlace && way.note === way.pickPlace) way.note = ''; way.pickPlace = ''; }
// 내리는 역이 바뀌면 예전 역에서 고른 출구와 갈 곳은 버린다
function dropOldExits() {
  if (state.to !== $('#f-to').value) { clearPick(state.go); state.go.exit = ''; }
  if (state.from !== $('#f-from').value) { clearPick(state.back); state.back.exit = ''; }
}
function refreshBoardLabels(key) {
  const way = state[key];
  document.querySelectorAll(`#${key}-legs .leg-title b`).forEach((b, i) => { b.textContent = boardOf(way, i) || (i === 0 ? '출발역' : `${i}번 구간에서 내린 역`); });
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const act = b.dataset.act;
  if (act === 'add') { state[b.dataset.way].legs.push(blankLeg()); renderWay(b.dataset.way); save(); }
  if (act === 'del') { state[b.dataset.way].legs.splice(+b.dataset.i, 1); renderWay(b.dataset.way); save(); }
  if (act === 'reverse') reverseGo();
  if (act === 'clear') { if (confirmInline(b)) { state = { go: { start: '', legs: [blankLeg()], place: '', exit: '', note: '' }, back: { start: '', legs: [blankLeg()], place: '', exit: '', note: '' } }; $('#f-from').value = ''; $('#f-to').value = ''; renderForm(); save(); $('#result').hidden = true; } }
  if (act === 'make') make();
  if (act === 'find') findRoute();
  if (act === 'save1') saveOne(+b.dataset.k);
  if (act === 'share1') shareFiles([panelsMade[+b.dataset.k]]);
  if (act === 'shareGo') shareFiles(panelsMade.filter(p => p.way === 'go'));
  if (act === 'shareBack') shareFiles(panelsMade.filter(p => p.way === 'back'));
  if (act === 'shareLong') shareLong(b.dataset.way);
  if (act === 'shareEach') shareLong('all');
  if (act === 'saveLong') { const L = longImages[b.dataset.way]; if (L) { downloadBlob(L.blob, L.file.name); showPressSave([L.blob]); } }
  if (act === 'closePress') $('#press').hidden = true;
  if (act === 'saveAll') { if (EMBEDDED) showPressSave(panelsMade.map(p => p.blob)); else panelsMade.forEach((p, k) => setTimeout(() => saveOne(k), k * 400)); }
  if (act === 'link') copyLink();
  if (act === 'bigShare') bigShareNext(b.dataset.way);
  if (act === 'seq') seqNext(b.dataset.kind);
  if (act === 'allText') sendText(textsAll, T('문자 내용 전체를 복사했어요. 붙여 넣어 보내세요.'));
  if (act === 'bigSave') { const l = bigMade[b.dataset.way] || []; if (EMBEDDED) showPressSave(l.map(c => c.blob)); else { l.forEach((c, i) => setTimeout(() => downloadBlob(c.blob, c.file.name), 400 * i)); showPressSave(l.map(c => c.blob)); } }
  if (act === 'sms') sendSms(b.dataset.way);
  if (act === 'openExternal') openExternal();
});
// 지우기는 두 번 눌러야 실행
function confirmInline(b) {
  if (b.dataset.armed) return true;
  b.dataset.armed = '1'; const old = b.textContent; b.textContent = '한 번 더 누르면 지워집니다';
  setTimeout(() => { delete b.dataset.armed; b.textContent = old; }, 3000);
  return false;
}

function reverseGo() {
  const go = state.go;
  const names = [go.start, ...go.legs.map(l => l.off)];
  const legs = go.legs.slice().reverse().map((l, i) => ({
    line: l.line, busNo: l.busNo, dir: '', off: names[names.length - 2 - i] || '', hint: '',
  }));
  state.back = { start: names[names.length - 1] || '', legs, place: state.back.place || '집', exit: state.back.exit, note: state.back.note };
  renderWay('back'); save();
  toast('거꾸로 채웠어요. 올 때 "방면"은 반대 방향이라 직접 확인해 넣어 주세요.');
  $('#back-legs .need')?.focus();
}

/* ---------- 컷 만들기 ---------- */
function withYeok(name, line) { if (!name) return ''; if (line && line.bus) return name; return /역$/.test(name) ? name : name + '역'; }
function euro(w) { // 받침에 따라 '로' / '으로'
  const c = w.charCodeAt(w.length - 1) - 0xAC00;
  if (c < 0 || c > 11171) return '로';
  const jong = c % 28; return (jong === 0 || jong === 8) ? '로' : '으로';
}
// 숫자 '1번'이 버스 번호처럼 읽혀 헷갈리므로 갈아타는 횟수는 글자로 (사용자 요청 12-07)
function xferWord(n, lang = I18N.msg) {
  if (lang !== 'ko') return n <= 0 ? trIn(lang, '갈아타지 않아요') : trIn(lang, '{n}번 갈아타요', { n });
  return n <= 0 ? '갈아타지 않아요' : `${['', '한', '두', '세', '네', '다섯'][n] || n} 번 갈아타요`;
}
function bare(name) { return (name || '').replace(/역$/, ''); }
function dirText(d) { return /방면$/.test(d) ? d : d + ' 방면'; }
// '{x} 타기' 처럼 색이 다른 조각을 가운데 끼운 글
function runsT(key, run) {
  const [a, b] = trIn(I18N.msg, key).split('{x}');
  return [{ t: a }, run, { t: b }].filter(r => r.t);
}

// 첫 컷 방면: 갈아타는 역들 · 마지막 노선의 큰 역 · 마지막 노선 종점 (예: 도봉산·의정부·연천 방면)
function overviewDir(legs) {
  const lang = I18N.msg;
  if (legs.length < 2) {
    const dir = legs[0] && legs[0].dir ? (lang === 'ko' ? dirText(legs[0].dir) : dirPhrase(legs[0].dir, legs[0].line, LINE_BY_ID[legs[0].line].bus)) : '';
    return M('한 번에 가요') + (dir ? ` · ${dir}` : '');
  }
  const lastLeg = legs[legs.length - 1];
  const parts = (lastLeg.dir || '').split('·').filter(Boolean);
  const names = legs.slice(0, -1).map(l => [bare(l.off), l.line]);
  if (parts.length >= 3) names.push([parts[1], lastLeg.line]);
  if (parts.length >= 2) names.push([parts[parts.length - 1].replace(/\s*방면$/, ''), lastLeg.line]);
  const uniq = names.filter((x, i) => names.findIndex(y => y[0] === x[0]) === i);
  if (lang === 'ko') return dirText(uniq.map(x => x[0]).join('·'));
  return M('{x} 방면', { x: uniq.map(([n, id]) => stFull(n, id)).join(' · ') });
}
// 대략 걸리는 시간(사용자 요청 12-08). 시간표·실시간 자료가 없어 정거장 수로 어림한다. 기다리는 시간은 넣지 않는다.
// 지하철 한 역 2분(역 사이가 먼 공항철도 4분·경춘선 3분·GTX-A 6분), 버스는 정류장 사이 거리로 어림(bus-route.js의 mins,
// 없으면 한 정거장 2분), 지하철끼리 갈아타기 5분, 걷기 50m에 1분
const MIN_PER = { subway: 2, AR: 4, GC: 3, GA: 6, bus: 2 }, XFER_MIN = 5, WALK_M_PER_MIN = 50;
const walkMin = m => (m > 0 ? Math.ceil(m / WALK_M_PER_MIN) : 0);
function legMinutes(way, i) {
  const leg = way.legs[i], L = LINE_BY_ID[leg.line];
  if (!L || !leg.off) return 0;
  if (L.bus) return leg.mins > 0 ? leg.mins : leg.count > 0 ? leg.count * MIN_PER.bus : 0;
  const n = leg.auto && leg.count > 0 ? leg.count : (ROUTER.lineStops(leg.line, boardOf(way, i), leg.off) || {}).count;
  return n ? n * (MIN_PER[leg.line] || MIN_PER.subway) : 0;
}
function wayTime(way) {
  const legs = way.legs.filter(l => l.off);
  if (!legs.length || !way.start) return null;
  const per = way.legs.map((l, i) => legMinutes(way, i));
  if (way.legs.some((l, i) => l.off && !per[i])) return null; // 하나라도 어림할 수 없으면 시간을 말하지 않는다
  let subway = 0, bus = 0, other = walkMin(way.walkStartM) + walkMin(way.walkEndM);
  way.legs.forEach((l, i) => {
    if (!l.off) return;
    if (LINE_BY_ID[l.line].bus) bus += per[i]; else subway += per[i];
    other += walkMin(l.walkM);
    const p = i > 0 ? LINE_BY_ID[way.legs[i - 1].line] : null;
    if (p && !p.bus && !LINE_BY_ID[l.line].bus && !l.walkM) other += XFER_MIN; // 역 안에서 갈아타기
  });
  const raw = subway + bus + other;
  return { per, subway, bus, total: Math.max(5, Math.ceil(raw / 5) * 5) };
}
function timeParts(t) {
  return [t.subway ? M('지하철 약 {n}분', { n: t.subway }) : '', t.bus ? M('버스 약 {n}분', { n: t.bus }) : ''].filter(Boolean);
}
// 첫 컷에 넣는 줄: 총 약 N분 (지하철 약 N분 · 버스 약 N분)
function timeRuns(t) {
  const parts = timeParts(t);
  return [{ t: M('총 약 {n}분', { n: t.total }), c: '#c0392b' }, { t: ` (${parts.length ? parts.join(' · ') + ', ' : ''}${M('기다리는 시간 빼고 어림')})`, c: '#333' }];
}

function buildPanels(way, key) {
  const legs = way.legs.filter(l => l.off || l.dir);
  const out = [];
  const last = legs[legs.length - 1];
  const destName = last ? last.off : '';
  if (!legs.length || !way.start) return out;
  const time = wayTime(way);
  const minOf = leg => (time ? time.per[way.legs.indexOf(leg)] : 0);
  // 구간이 2개 이하이면 첫 컷은 "오늘 가는 길 한눈에"
  if (legs.length + 1 < 4) {
    // at: 역번호를 찾을 노선(다음이 버스면 타고 온 지하철 노선)
    const stops = [{ name: way.start, line: LINE_BY_ID[legs[0].line], at: legs[0].line }, ...legs.map((l, i) => ({ name: l.off, line: LINE_BY_ID[(legs[i + 1] || l).line], at: legs[i + 1] && !LINE_BY_ID[legs[i + 1].line].bus ? legs[i + 1].line : l.line }))];
    out.push({
      scene: 'overview', stops,
      head: [{ t: M(key === 'go' ? '오늘 갈 길' : '집에 오는 길') + (legs.length > 1 ? ` (${xferWord(legs.length - 1)})` : '') }],
      sub: [{ t: overviewDir(legs) }],
      hint: time ? timeRuns(time) : [],
    });
  }
  legs.forEach((leg, i) => {
    const L = LINE_BY_ID[leg.line];
    const board = leg.board || (i === 0 ? way.start : legs[i - 1].off);
    const isLast = i === legs.length - 1;
    const ko = I18N.msg === 'ko';
    // 지하철 역 칸: 동그라미 역번호 + 한글, 아랫줄 로마자
    const stop = (k, name, extra) => ({ k: M(k), v: stBadge(bare(name), leg.line), r: stRoman(bare(name), leg.line), ...extra });
    const express = ex => ({ s: !ex ? '' : bare(ex) === bare(leg.off) ? M('급행은 바로 내려요') : M('급행은 {x}', { x: stFull(bare(ex), leg.line) }) });
    // 어르신용: 큰 제목 한 줄(무엇을 탈지) + 방면 한 줄 + 꼭 필요한 경고만
    const ride = L.bus ? (leg.busNo ? M('{n}번 버스', { n: leg.busNo }) : M('버스')) : lineName(L);
    const head = runsT(i === 0 ? '{x} 타기' : '{x} 갈아타기', { t: lineWithColor(L, I18N.msg, ride), c: L.text });
    const min = minOf(leg);
    const dirLabel = (d, isBus) => (ko ? dirText(d) : dirPhrase(d, leg.line, isBus));
    const sub = leg.dir ? [{ t: dirLabel(leg.dir, L.bus) }] : [];
    if (min && !L.bus) sub.push({ t: `${sub.length ? ' · ' : ''}${M('약 {n}분', { n: min })}`, c: '#1a5fb4' });
    const warnText = sentence(leg.auto ? (leg.warn || '') : (leg.hint || ''), leg.line);
    const hint = warnText ? [{ t: warnText, c: '#c0392b' }] : [];
    // 역 ↔ 정류장 걷기 안내 (버스판)
    // 버스에서 내려 역까지 걷는 안내는 앞 버스의 '타고 가요' 컷(내린 뒤, 지하철 타기 전)에 넣었다
    const prevBus = i > 0 && LINE_BY_ID[legs[i - 1].line].bus && legs[i - 1].auto;
    if (leg.walkIn && !(prevBus && !L.bus)) hint.unshift({ t: sentence(leg.walkIn, leg.line) + (warnText ? ' · ' : ''), c: '#333' });
    const strip = [];
    const auto = L.bus ? null : ROUTER.lineStops(leg.line, board, leg.off);
    if (auto) Object.assign(leg, { next: auto.next, nextEx: auto.nextEx, prev: auto.prev, prevEx: auto.prevEx });
    else if (!(L.bus && leg.auto)) { leg.next = ''; leg.nextEx = ''; leg.prev = ''; leg.prevEx = ''; }
    if (L.bus && leg.auto && leg.next) {
      // 버스: 탄 다음 정류장 → 내리기 전 정류장 → 내려요 (정류장 이름은 bare로 '역'을 떼지 않는다)
      if (leg.next === leg.off) strip.push({ k: M('바로 다음 정류장에서 내려요!'), v: leg.off, off: true });
      else {
        const sh = window.BUS ? BUS.shortStop : (x => x);
        strip.push({ k: M('탄 다음 정류장'), v: sh(leg.next) });
        if (leg.prev && leg.prev !== leg.next) strip.push({ k: M('내리기 전 정류장'), v: sh(leg.prev) });
        strip.push({ k: M('내려요!'), v: leg.off, off: true });
      }
    }
    if (!leg.next && leg.off) strip.push(stop('내려요!', leg.off, { off: true }));
    if (leg.next && !(L.bus && leg.auto)) {
      if (!leg.off || leg.next === leg.off) strip.push(stop('바로 다음 역에서 내려요!', leg.next, { off: true }));
      else {
        if (leg.prev && leg.prev !== leg.next) strip.push(stop('탄 다음 역', leg.next, express(leg.nextEx)), stop('내리기 전 역', leg.prev, { s: leg.prevEx ? M('급행은 {x}', { x: stFull(bare(leg.prevEx), leg.line) }) : '' }));
        else strip.push(stop('탄 다음 역', leg.next, express(leg.nextEx)));
        strip.push(stop('내려요!', leg.off, { off: true }));
      }
    }
    // 갈아타기 1번인 길의 첫 탑승 컷: 탄 다음 역 → 갈아타는 역
    if (i === 0 && legs.length === 2 && !L.bus && leg.next && leg.off !== leg.next) {
      strip.length = 0;
      strip.push(stop('탄 다음 역', leg.next, { s: leg.nextEx ? M('급행은 {x}', { x: stFull(bare(leg.nextEx), leg.line) }) : '' }));
      strip.push(stop('갈아타요!', leg.off, { off: true }));
      // 이 컷의 목적지는 갈아타는 역: 마지막 '내리기 전 역'은 다음 컷에 나오므로 넣지 않는다
    }
    if (L.bus && leg.auto) {
      // 버스는 한 컷에 넣으면 글자가 작아져서 두 컷으로 나눈다(사용자 요청 12-07)
      // ① 타는 곳: 어느 정류장에서, 어느 방면, 탄 다음 정류장
      // ② 내리는 곳: 내리기 직전 정류장 → 내리는 정류장 (몇 번째는 버스 번호처럼 읽혀 쓰지 않음)
      const sh = window.BUS ? BUS.shortStop : (x => x);
      const busName = lineWithColor(L, I18N.msg, M('{n}번 버스', { n: leg.busNo }));
      const nextL = legs[i + 1] ? LINE_BY_ID[legs[i + 1].line] : null;
      const walk = !leg.walkIn ? '' : !ko ? sentence(leg.walkIn, leg.line) : leg.walkIn.replace(/ 정류장까지 약 (\d+)m 걸어요$/, ' 정류장까지 $1m').replace(/^(.+?)에서 나와 .+ 정류장까지 (\d+m)$/, '$1에서 나와 $2 걸어요');
      // 출구 번호를 아는 곳은 번호를 빨갛게 (정류장 이름은 바로 위 '타는 정류장'에 있어 뺀다)
      const ex = ko && /^(.+? [\d-]+번(?:이나 [\d-]+번)? 출구)로 나가 .+ 정류장(?:까지 약 (\d+)m 걸어요|으로 가요)$/.exec(leg.walkIn || '');
      const walkRuns = ex ? [{ t: ex[1], c: '#c0392b' }, { t: ex[2] ? `로 나가 ${ex[2]}m 걸어요` : '로 나가요', c: '#333' }] : walk ? [{ t: walk, c: '#333' }] : [];
      if (leg.map) out.push({
        scene: 'walk', line: L, map: leg.map, ars: leg.ars, busNo: leg.busNo, lineId: i > 0 ? legs[i - 1].line : leg.line,
        head: runsT('{x} 타러 가는 길', { t: M('{n}번 버스', { n: leg.busNo }), c: L.text }),
      });
      const s1 = [{ k: M('타는 정류장'), v: sh(leg.board || board) }];
      if (leg.next && leg.next !== leg.off) s1.push({ k: M('탄 다음 정류장'), v: sh(leg.next) });
      out.push({
        scene: 'bus', line: L, station: sh(leg.board || board), busNo: leg.busNo, strip: s1,
        head: runsT('{x} 타는 곳', { t: busName, c: L.text }),
        sub: [...(leg.dir ? [{ t: dirLabel(sh(leg.dir), true) }] : []), ...(min ? [{ t: `${leg.dir ? ' · ' : ''}${M('약 {n}분', { n: min })}`, c: '#1a5fb4' }] : [])],
        hint: walkRuns,
      });
      const s2 = [];
      if (leg.next === leg.off) s2.push({ k: M('바로 다음 정류장'), v: sh(leg.off), off: true });
      else {
        if (leg.prev) s2.push({ k: M('내리기 직전 정류장'), v: sh(leg.prev) });
        s2.push({ k: M('내리는 정류장'), v: sh(leg.off), off: true });
      }
      out.push({
        scene: 'bus', line: L, station: sh(leg.off), busNo: leg.busNo, strip: s2,
        head: runsT('{x} 타고 가요', { t: busName, c: L.text }),
        sub: [{ t: leg.prev && leg.prev !== leg.next && leg.next !== leg.off ? M('{x} 다음에 내려요', { x: sh(leg.prev) }) : M('바로 다음 정류장에서 내려요'), c: '#c0392b' }],
        // 다음이 지하철이면: 내려서 역까지 걷는 길(지하철 타기 전에 알아야 함)
        hint: nextL && !nextL.bus && legs[i + 1].walkIn ? [{ t: sentence(legs[i + 1].walkIn, legs[i + 1].line), c: '#333' }] : [],
      });
      return;
    }
    out.push({
      scene: L.bus ? 'bus' : (i === 0 ? 'platform' : 'transfer'),
      line: L, station: bare(board), busNo: leg.busNo, strip,
      // 안내판 그림의 방면은 실제 안내판과 맞춰 보도록 한글 역 이름만 (번호·로마자는 위 큰 글에 있다)
      dir: !leg.dir ? '' : ko ? dirText(leg.dir) : M('{x} 방면', { x: leg.dir.replace(/\s*방면$/, '') }),
      head, sub, hint,
    });
  });
  // 도착 컷
  const lastL = LINE_BY_ID[last.line];
  const home = key === 'back';
  const place = way.place;
  const exitNo = way.exit ? way.exit.replace(/번\s*출구$|번$/, '') : '';
  const arrive = I18N.msg === 'ko' ? withYeok(destName, lastL) : lastL.bus ? destName : stFull(bare(destName), lastL.id);
  out.push({
    // 버스로 도착하면 지하철 출구 그림 대신 정류장 그림
    scene: lastL.bus ? 'bus' : 'exit', busNo: last.busNo, line: lastL, station: lastL.bus ? destName : bare(destName), home,
    exitLabel: way.exit ? M('{n}번 출구', { n: exitNo }) : M('나가는 곳'),
    head: [{ t: M('{x} 도착!', { x: arrive }) }],
    sub: way.exit ? runsT('{x}로 나가요', { t: M('{n}번 출구', { n: exitNo }), c: '#c0392b' })
      : [{ t: lastL.bus ? M('천천히 내리세요') : M('"나가는 곳" 따라 나가요') }],
    hint: [...(way.walkEnd ? [{ t: sentence(way.walkEnd, last.line) + (way.note ? ' · ' : ''), c: '#c0392b' }] : []), ...(way.note ? [{ t: way.note, c: '#333' }] : [])],
  });
  // 첫 컷이 '한눈에' 컷이 아니면(구간 3개 이상) 첫 컷 아래에 총 시간을 넣는다
  if (time && out[0] && out[0].scene !== 'overview') out[0].hint = [...timeRuns(time), ...(out[0].hint.length ? [{ t: ' · ' }, ...out[0].hint] : [])];
  out.forEach((p, k) => { p.num = k + 1; p.way = key; });
  return out;
}

let panelsMade = [];
let longImages = {};
let bigMade = {};
let bigNext = { go: 0, back: 0, all: 0 };
// 폴더폰은 한 문자에 여러 장이 묶이면 옆으로 넘겨 봐야 해서, 한 번에 한 장씩 따로 보낸다
function bigList(key) { return key === 'all' ? [...(bigMade.go || []), ...(bigMade.back || [])] : (bigMade[key] || []); }
function bigLabel(key) {
  const b = document.querySelector(`[data-act=bigShare][data-way="${key}"]`); if (!b) return;
  const n = bigList(key).length, i = bigNext[key] || 0;
  b.textContent = i >= n ? `${n}장 다 보냈어요 (다시 보내려면 누르기)` : i === 0 ? `한 장씩 연속으로 보내기 (1/${n})` : `다음 장 보내기 (${i + 1}/${n})`;
  b.classList.toggle('done', i >= n);
}
async function bigShareNext(key) {
  const list = bigList(key); if (!list.length) return;
  if (bigNext[key] >= list.length) { bigNext[key] = 0; bigLabel(key); toast('처음 장부터 다시 보낼 수 있어요.'); return; }
  const c = list[bigNext[key]];
  let sent = false;
  if (IS_MOBILE && !EMBEDDED && navigator.canShare && navigator.share) {
    try { if (navigator.canShare({ files: [c.file] })) { await navigator.share({ files: [c.file], title: c.head }); sent = true; } }
    catch (e) { if (e.name === 'AbortError') { toast('보내지 않았어요. 다시 누르면 같은 장을 보내요.'); return; } }
  }
  if (!sent) { await shareFiles([c]); sent = true; }
  bigNext[key]++; bigLabel(key);
  if (bigNext[key] < list.length) toast(`${bigNext[key]}번째 장을 보냈어요. 이어서 "다음 장 보내기"를 누르세요.`);
}
// 만화·문자 모두 왕복 컷을 한 번에 한 컷씩 차례로 보낸다
let seqIdx = { comic: 0, text: 0 };
let textsMade = [], textsAll = ''; // 문자 한 통씩 / 한꺼번에
const seqCount = kind => (kind === 'text' ? textsMade : panelsMade).length;
const flat = parts => (parts || []).map(x => x.t).join('');
// 문자는 만화와 따로 만든다: 한 번 타는 데 한 통, 꼭 필요한 것만 (사용자 요청 12-27 "필요 정보만 최대한 간략하게")
// 타는 곳(버스는 나갈 출구) → 무엇을 타나 → 방면 → 어디 다음에 내리나. 타지 말 것 경고·급행 정보는 남긴다.
// '오늘 갈 길'·'도착' 컷과 구간별 시간, 탄 다음 역은 넣지 않는다
function shortWalk(s, lineId) {
  if (!s) return '';
  if (I18N.msg !== 'ko') return sentence(s, lineId);
  return s.replace(/^내려서 /, '')
    .replace(/( 출구로 나가) .+ 정류장까지 약 (\d+m 걸어요)$/, '$1 $2').replace(/( 출구로 )나가 .+ 정류장으로 가요$/, '$1나가요')
    .replace(/^(.+?에서 나와) .+ 정류장까지 약 (\d+m 걸어요)$/, '$1 $2').replace(/^.+ 정류장에서 (.+ 정류장까지)/, '$1')
    .replace('까지 약 ', '까지 ');
}
function buildTexts(way, key) {
  const legs = way.legs.filter(l => l.off);
  if (!legs.length || !way.start) return { each: [], all: '' };
  const ko = I18N.msg === 'ko', time = wayTime(way);
  const sh = window.BUS ? BUS.shortStop : (x => x);
  const place = (n, L) => (L.bus ? sh(n) : ko ? withYeok(n, L) : stFull(bare(n), L.id));
  const texts = legs.map((leg, i) => {
    const L = LINE_BY_ID[leg.line], isLast = i === legs.length - 1;
    const board = leg.board || (i === 0 ? way.start : legs[i - 1].off);
    const lines = [shortWalk(leg.walkIn, leg.line)];
    const ride = lineWithColor(L, I18N.msg, L.bus ? (leg.busNo ? M('{n}번 버스', { n: leg.busNo }) : M('버스')) : lineName(L));
    lines.push(M(L.bus ? '{x} 정류장에서 {y} 타요' : '{x}에서 {y} 타요', { x: place(board, L), y: ride }));
    if (leg.dir) lines.push(L.bus ? dirPhrase(sh(leg.dir), leg.line, true) : dirPhrase(leg.dir, leg.line, false));
    if (leg.warn) lines.push(sentence(leg.warn, leg.line));
    const off = place(leg.off, L), before = n => (L.bus ? sh(n) : ko ? bare(n) : stFull(bare(n), leg.line));
    let get = leg.next && leg.next === leg.off ? M('바로 다음 {x}에서 내려요', { x: off })
      : leg.prev ? M('{p} 다음 {x}에서 내려요', { p: before(leg.prev), x: off }) : M('{x}에서 내려요', { x: off });
    if (!L.bus && leg.next !== leg.off) {
      if (leg.nextEx && bare(leg.nextEx) === bare(leg.off)) get += ` (${M('급행은 바로 다음')})`;
      else if (leg.prevEx) get += ` (${M('급행은 {x} 다음', { x: before(leg.prevEx) })})`;
    }
    lines.push(get);
    if (isLast) {
      if (way.exit) lines.push(M('{x}로 나가요', { x: M('{n}번 출구', { n: way.exit.replace(/번\s*출구$|번$/, '') }) }));
      lines.push(shortWalk(way.walkEnd, leg.line), way.note);
    }
    return plainText(lines.filter(Boolean).join('\n'));
  });
  const name = M(key === 'go' ? '갈 때' : '올 때'), total = time ? M('총 약 {n}분', { n: time.total }) : '';
  return {
    each: texts.map((t, i) => `[${name}${texts.length > 1 ? ` ${i + 1}/${texts.length}` : ''}]${i === 0 && total ? ` ${total}` : ''}\n${t}`),
    all: `[${name}]${total ? ` ${total}` : ''}\n${texts.map((t, i) => (texts.length > 1 ? `${i + 1}. ` : '') + t).join('\n')}`,
  };
}
function seqLabel(kind) {
  const b = document.querySelector(`[data-act=seq][data-kind="${kind}"]`); if (!b) return;
  const n = seqCount(kind), i = seqIdx[kind], w = kind === 'comic' ? '만화' : '문자';
  if (!n) { b.textContent = T(`${w} 한 컷씩 보내기`); return; }
  b.textContent = i >= n ? (I18N.ui === 'ko' ? `${w} ` : '') + T('{n}컷 다 보냈어요 (다시 보내려면 누르기)', { n }) : i === 0 ? T(`${w} 한 컷씩 보내기 ({i}/{n})`, { i: 1, n }) : T(`${w} 다음 컷 보내기 ({i}/{n})`, { i: i + 1, n });
  b.classList.toggle('done', i >= n);
}
async function sendText(text, pcMsg) {
  if (!text) return;
  if (!IS_MOBILE) {
    try { await navigator.clipboard.writeText(text); toast(pcMsg); }
    catch (e) { prompt(T('아래 내용을 복사하세요'), text); }
    return;
  }
  const ios = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  location.href = (ios ? 'sms:&body=' : 'sms:?body=') + encodeURIComponent(text);
}
async function seqNext(kind) {
  const n = seqCount(kind); if (!n) return;
  if (seqIdx[kind] >= n) { seqIdx[kind] = 0; seqLabel(kind); toast(T('첫 컷부터 다시 보낼 수 있어요.')); return; }
  if (kind === 'text') {
    const text = textsMade[seqIdx[kind]];
    seqIdx[kind]++; seqLabel(kind);
    if (!IS_MOBILE) {
      try { await navigator.clipboard.writeText(text); toast(T('{n}번째 문자 내용을 복사했어요. 붙여 넣어 보내세요.', { n: seqIdx[kind] })); }
      catch (e) { prompt(T('아래 내용을 복사하세요'), text); }
      return;
    }
    const ios = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
    location.href = (ios ? 'sms:&body=' : 'sms:?body=') + encodeURIComponent(text);
    return;
  }
  const p = panelsMade[seqIdx[kind]];
  let sent = false;
  if (IS_MOBILE && !EMBEDDED && navigator.canShare && navigator.share) {
    try { if (navigator.canShare({ files: [p.file] })) { await navigator.share({ files: [p.file], title: `${M(p.way === 'go' ? '갈 때' : '올 때')} ${p.num}` }); sent = true; } }
    catch (e) { if (e.name === 'AbortError') { toast(T('보내지 않았어요. 다시 누르면 같은 컷을 보내요.')); return; } }
  }
  if (!sent) await shareFiles([p]);
  seqIdx[kind]++; seqLabel(kind);
  if (seqIdx[kind] < n) toast(T('{n}번째 컷을 보냈어요. 이어서 "다음 컷 보내기"를 누르세요.', { n: seqIdx[kind] }));
}
async function make(stay) {
  const problems = [];
  ['go', 'back'].forEach(key => {
    const way = state[key], label = key === 'go' ? '갈 때' : '올 때';
    if (!way.start) problems.push(`${label}: 출발역이 비어 있어요`);
    way.legs.forEach((l, i) => {
      if (!l.off) problems.push(`${label} ${i + 1}번 구간: 내리는 역이 비어 있어요`);
      if (!l.dir) problems.push(`${label} ${i + 1}번 구간: 방면이 비어 있어요`);
      if (!LINE_BY_ID[l.line].bus && l.off && !stopsOf(way, i)) problems.push(`${label} ${i + 1}번 구간: ${LINE_BY_ID[l.line].name}에서 "${boardOf(way, i)}"부터 "${l.off}"까지 가는 길을 찾지 못했어요. 역 이름과 노선을 확인해 주세요.`);
      if (LINE_BY_ID[l.line].bus && !l.busNo) problems.push(`${label} ${i + 1}번 구간: 버스 번호가 비어 있어요`);
    });
  });
  const warn = $('#warn');
  warn.innerHTML = problems.length ? `<b>확인해 주세요</b><ul>${problems.map(p => `<li>${esc(p)}</li>`).join('')}</ul>빈 칸은 그림에서 빠집니다.` : '';
  warn.hidden = !problems.length;

  if (typeof renderExitPick === 'function') renderExitPick();
  FONT = canvasFont();
  panelsMade = [...buildPanels(state.go, 'go'), ...buildPanels(state.back, 'back')];
  const texts = [buildTexts(state.go, 'go'), buildTexts(state.back, 'back')]; // buildPanels가 next·prev를 채운 뒤에
  textsMade = texts.flatMap(t => t.each); textsAll = texts.map(t => t.all).filter(Boolean).join('\n\n');
  // 웹 글꼴은 글자 묶음별로 나눠 내려오므로, 만화에 실제로 쓰는 글자를 모두 넘겨 미리 받는다
  const sample = JSON.stringify(panelsMade) + Object.keys(MESSAGES).map(k => M(k)).join('');
  const families = [...new Set(['Noto Sans KR', FONT.split('"')[1]])];
  try { await Promise.all(families.flatMap(f => ['900', '800', '700'].map(w => document.fonts.load(`${w} 40px "${f}"`, sample)))); } catch (e) { }
  if ($('#cut-total')) $('#cut-total').textContent = panelsMade.length;
  // 그 자리에서 다시 그릴 때는 높이를 잡아 둬, 아래에 있는 출구 칸이 밀려 올라가지 않게 한다
  const box = $('#panels'); box.style.minHeight = stay === true ? `${box.offsetHeight}px` : ''; box.innerHTML = '';
  const sections = [];
  for (const key of ['go', 'back']) {
    const list = panelsMade.map((p, k) => ({ p, k })).filter(x => x.p.way === key);
    if (!list.length) continue;
    const sec = document.createElement('section');
    sec.className = 'way-out';
    sec.innerHTML = `<h3>${T('{x} 한 컷씩 ({n}컷)', { x: T(key === 'go' ? '갈 때' : '올 때'), n: list.length })}</h3>`;
    for (const { p, k } of list) {
      const c = document.createElement('canvas');
      drawPanel(c, p);
      p.canvas = c;
      p.blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
      p.file = new File([p.blob], `${key === 'go' ? '1_갈때' : '2_올때'}_${p.num}.jpg`, { type: 'image/jpeg' });
      const card = document.createElement('div');
      card.className = 'card';
      const img = new Image(); img.src = URL.createObjectURL(p.blob); img.alt = `${T(key === 'go' ? '갈 때' : '올 때')} ${p.num}`;
      card.appendChild(img);
      sec.appendChild(card);
    }
    box.appendChild(sec);
    const way = state[key];
    const last = way.legs[way.legs.length - 1];
    sections.push({ key, title: `${M(key === 'go' ? '갈 때' : '올 때')} · ${stBadge(bare(way.start), way.legs[0].line)} → ${last ? stBadge(bare(last.off), last.line) : ''}`, color: key === 'go' ? '#2f6fd6' : '#d1553c', canvases: list.map(x => x.p.canvas) });
  }
  box.style.minHeight = '';
  // 세로 한 장 (웹툰처럼)
  // 갈 때·올 때를 각각 세로 한 장으로
  longImages = {};
  const lp = $('#long-preview');
  lp.innerHTML = '';
  for (const sec of sections) {
    const long = composeVertical([sec]);
    const blob = await new Promise(r => long.toBlob(r, 'image/jpeg', 0.88));
    const label = sec.key === 'go' ? '갈때' : '올때';
    longImages[sec.key] = { blob, file: new File([blob], `환승만화_${label}_한장.jpg`, { type: 'image/jpeg' }) };
    const li = new Image(); li.src = URL.createObjectURL(blob); li.alt = `${label} 세로 한 장 만화`; lp.appendChild(li);
  }
  // 만화 한꺼번에: 여러 장으로 보내면 카톡·문자 앱이 받는 순서를 섞으므로, 왕복 8컷을 순서대로 이은 한 장으로 보낸다
  if (sections.length) {
    const all = composeVertical(sections, 1080);
    const blob = await new Promise(r => all.toBlob(r, 'image/jpeg', 0.9));
    longImages.all = { blob, file: new File([blob], '환승만화_왕복_순서대로.jpg', { type: 'image/jpeg' }) };
  }
  document.querySelectorAll('[data-act=shareLong],[data-act=saveLong]').forEach(e => { e.hidden = !longImages[e.dataset.way]; });
  // 폴더폰용 큰 글씨 카드
  bigMade = {};
  const bp = $('#big-preview'); bp.innerHTML = '';
  for (const key of ['go', 'back']) {
    const cards = buildBigCards(state[key], key);
    for (const c of cards) {
      const cv = document.createElement('canvas');
      drawBigCard(cv, c);
      c.blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.85));
      c.file = new File([c.blob], `폴더폰_${key === 'go' ? '1_갈때' : '2_올때'}_${c.num}.jpg`, { type: 'image/jpeg' });
      const im = new Image(); im.src = URL.createObjectURL(c.blob); im.alt = c.head; bp.appendChild(im);
    }
    bigMade[key] = cards;
  }
  bigNext = { go: 0, back: 0, all: 0 }; seqIdx = { comic: 0, text: 0 }; seqLabel('comic'); seqLabel('text');
  document.querySelectorAll('.cut-count').forEach(e => { e.textContent = panelsMade.length; });
  $('#result').hidden = false;
  if (stay !== true) $('#result').scrollIntoView({ behavior: 'smooth' });
}

// 미리보기(다른 페이지 안에 끼워진 화면)에서는 파일 내려받기가 막혀 있어 내려받기를 시도하지 않는다
const EMBEDDED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
function downloadBlob(blob, name) {
  // 카카오톡 안 브라우저는 내려받은 그림을 '지원하지 않는 형식'으로 막는다
  if (EMBEDDED || /KAKAOTALK/i.test(navigator.userAgent || '')) return false;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  return true;
}
// 휴대폰인지, 카카오톡 안의 브라우저인지
const UA = navigator.userAgent || '';
const IS_MOBILE = /Android|iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const IN_KAKAO = /KAKAOTALK/i.test(UA);
if (IN_KAKAO) {
  document.getElementById('kakao-bar').hidden = false;
  // 카카오톡 안에서 열리면 바로 휴대폰 기본 브라우저로 넘긴다(한 번만 시도)
  try { if (!sessionStorage.getItem('tc-ext')) { sessionStorage.setItem('tc-ext', '1'); setTimeout(openExternal, 300); } } catch (e) {}
}
function openExternal() {
  location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href);
}
async function tryShare(files) {
  // 노트북·PC의 공유 창(윈도우는 마이크로소프트 계정 요구)에는 카카오톡이 없어서 쓰지 않는다
  if (!IS_MOBILE) return false;
  if (!(navigator.canShare && navigator.share)) return false;
  try { if (!navigator.canShare({ files })) return false; } catch (e) { return false; }
  try { await navigator.share({ files, title: M('환승 만화 도우미') }); return true; }
  catch (e) { return e.name === 'AbortError'; }
}
async function shareLong(way) {
  const L = longImages[way]; if (!L) return;
  if (!IS_MOBILE && !EMBEDDED) return pcSend([L]);
  if (await tryShare([L.file])) return;
  downloadBlob(L.blob, L.file.name);
  showPressSave([L.blob]);
}
// 저장·공유가 막힌 곳(앱 안 미리보기, 일부 브라우저)에서도 그림을 길게 눌러 저장할 수 있게 크게 띄운다
// PC: 그림을 내려받고(한 장이면 복사까지) 카카오톡 PC에 붙여 넣는 방법을 보여 준다
function pcSend(list) {
  let copied = false;
  if (list.length === 1 && navigator.clipboard && window.ClipboardItem) {
    try {
      const png = toPng(list[0].blob);
      navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]).catch(() => {});
      copied = true;
    } catch (e) { copied = false; }
  }
  list.forEach((p, i) => setTimeout(() => downloadBlob(p.blob, p.file.name), 400 * i));
  const msg = copied
    ? T('그림을 복사했어요. 카카오톡 PC 대화창을 열고 Ctrl+V 를 누른 뒤 전송하세요.')
    : T("그림 {n}장을 '다운로드' 폴더에 내려받았어요. 카카오톡 PC 대화창으로 끌어다 놓고 전송하세요.", { n: list.length });
  const sub = copied
    ? T("그림 파일도 '다운로드' 폴더에 내려받았어요. 문자는 휴대폰에서 이 사이트를 열어 보내세요.")
    : T('문자는 휴대폰에서 이 사이트를 열어 보내세요.');
  showPressSave(list.map(p => p.blob), msg, sub);
}
function toPng(blob) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); c.toBlob(b => b ? res(b) : rej(new Error('png')), 'image/png'); };
    img.onerror = rej; img.src = URL.createObjectURL(blob);
  });
}
function showPressSave(blobs, msg, sub) {
  $('#press .press-msg').textContent = msg || T(IS_MOBILE ? '그림을 손가락으로 길게 누르고 "이미지 저장"을 고르세요.' : '그림에서 마우스 오른쪽 버튼을 누르고 "이미지 복사"나 "다른 이름으로 저장"을 고르세요.');
  $('#press .press-sub').textContent = sub || T(IN_KAKAO ? '카카오톡 안에서는 바로 보내기가 막혀 있어요. 위 "인터넷 브라우저로 열기"를 누르면 바로 보낼 수 있어요.' : '저장한 사진을 카톡이나 문자에 첨부하면 됩니다.');
  if (!blobs) blobs = Object.values(longImages).map(L => L.blob);
  if (!blobs.length) return;
  const box = $('#press');
  const holder = box.querySelector('.press-imgs');
  holder.innerHTML = '';
  for (const b of blobs) {
    const img = new Image(); img.alt = '길게 눌러 저장할 만화';
    const fr = new FileReader(); fr.onload = () => { img.src = fr.result; }; fr.readAsDataURL(b);
    holder.appendChild(img);
  }
  box.hidden = false; box.scrollTop = 0;
}
function saveOne(k) {
  const p = panelsMade[k]; if (!p) return;
  if (!downloadBlob(p.blob, p.file.name)) showPressSave([p.blob]);
}
async function shareFiles(list) {
  if (!list.length) return;
  if (!IS_MOBILE && !EMBEDDED) return pcSend(list);
  if (await tryShare(list.map(p => p.file))) return;
  if (!EMBEDDED) list.forEach((p, i) => setTimeout(() => downloadBlob(p.blob, p.file.name), 400 * i));
  showPressSave(list.map(p => p.blob));
}
// 문자 앱을 본문이 채워진 채로 연다 (PC는 글을 복사)
async function sendSms(key) {
  const text = key === 'all' ? [bigSmsText(state.go, 'go'), bigSmsText(state.back, 'back')].filter(Boolean).join('\n\n') : bigSmsText(state[key], key);
  if (!text) return;
  if (!IS_MOBILE) {
    try { await navigator.clipboard.writeText(text); toast('문자 내용을 복사했어요. 휴대폰 문자나 카톡 PC에 붙여 넣으세요.'); }
    catch (e) { prompt(T('아래 내용을 복사하세요'), text); }
    return;
  }
  const ios = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  location.href = (ios ? 'sms:&body=' : 'sms:?body=') + encodeURIComponent(text);
}
async function copyLink() {
  const url = location.origin + location.pathname + '#r=' + btoa(unescape(encodeURIComponent(JSON.stringify(state))));
  try { await navigator.clipboard.writeText(url); toast('이 경로를 다시 열 수 있는 링크를 복사했어요.'); }
  catch (e) { prompt('아래 링크를 복사해 두세요', url); }
}
let toastTimer;
function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 4500);
}

// 로마자(Jamsil)로 적은 역 이름을 한글 이름표로 바꾼다
const ROMAN_INDEX = (() => {
  const out = [];
  for (const s of Object.values(ROUTER.ST)) {
    for (const id of s.lines) {
      const info = stationInfo(s.names[id] || s.name, id);
      if (info) { out.push({ label: s.label, roman: info.roman, key: info.roman.toLowerCase().replace(/[^a-z0-9]/g, ''), code: info.code, id }); break; }
    }
  }
  return out.sort((a, b) => a.key.localeCompare(b.key));
})();
const latinKey = v => (/^[A-Za-z]/.test(v.trim()) ? v.trim().toLowerCase().replace(/[^a-z0-9]/g, '') : '');
// 일본어·중국어로 적은 역 이름도 찾는다. 히라가나는 가타카나로, 끝의 駅·站 은 빼고 견준다
const cjkKey = v => (/[\u3040-\u30ff\u3400-\u9fff]/.test(v)
  ? v.normalize('NFKC').replace(/\(.*?\)|[\s・·]/g, '').replace(/[\u3041-\u3096]/g, c => String.fromCharCode(c.charCodeAt(0) + 96)).replace(/(.)[駅站]$/, '$1')
  : '');
const CJK_INDEX = Object.values(ROUTER.ST).flatMap(s => {
  const keys = new Set([...s.lines].flatMap(id => { const i = stationInfo(s.names[id] || s.name, id); return i ? [cjkKey(i.ja), cjkKey(i.zh), cjkKey(kanjiName(s.names[id] || s.name, id))] : []; }));
  return [...keys].filter(Boolean).map(key => ({ label: s.label, key }));
});
// 후보: 똑같은 이름, 앞부분이 같은 이름, 가운데에 든 이름 순서
function cjkHits(k) {
  const rank = x => (x.key === k ? 0 : x.key.startsWith(k) ? 1 : 2);
  return [...new Set(CJK_INDEX.filter(x => x.key.includes(k)).sort((a, b) => rank(a) - rank(b) || a.key.length - b.key.length).map(x => x.label))];
}
function pickStation(inputId, label) {
  const c = cjkKey($(inputId).value);
  if (c) {
    const hit = [...new Set(CJK_INDEX.filter(x => x.key === c).map(x => x.label))];
    if (hit.length === 1) $(inputId).value = hit[0];
    else if (hit.length > 1) { toast(T('"{v}" 이름이 여러 곳이에요. 목록에서 "○○역 근처"나 노선이 붙은 이름을 골라 주세요.', { v: $(inputId).value })); $(inputId).focus(); return null; }
  }
  const k = latinKey($(inputId).value);
  if (k) {
    const hit = ROMAN_INDEX.filter(x => x.key === k);
    if (hit.length === 1) $(inputId).value = hit[0].label;
  }
  const v = $(inputId).value;
  const miss = () => { toast(T('{w} "{v}"을(를) 찾지 못했어요. 목록에서 골라 주세요.', { w: T(label), v })); $(inputId).focus(); return null; };
  const many = () => { toast(T('"{v}" 이름이 여러 곳이에요. 목록에서 "○○역 근처"나 노선이 붙은 이름을 골라 주세요.', { v })); $(inputId).focus(); return null; };
  if (window.BUS && BUS.data) {
    const r = BUS.lookup(v);
    if (!r) return miss();
    if (r.type === 'ambiguous') return many();
    return r;
  }
  const r = ROUTER.lookup(v);
  if (!r) return miss();
  if (r.ambiguous) return many();
  return r;
}
function renderSummary() {
  const lang = I18N.ui, ko = lang === 'ko';
  const st = (n, id) => (ko ? esc(n) : richHtml(esc(stFull(n, id, lang))));
  const row = (key, label) => {
    const way = state[key];
    const t = wayTime(way);
    return `<div class="sum-way"><b>${T(label)}</b> (${xferWord(way.legs.length - 1, lang)}${t ? `, ${T('총 약 {n}분', { n: t.total })}` : ''})<ol>${way.legs.map((l, i) => {
      const L = LINE_BY_ID[l.line];
      const ride = L.bus ? T('{n}번 버스', { n: l.busNo }) : lineName(L, lang);
      const w = !L.bus && l.warn ? `<br><b class="sum-warn">${richHtml(esc(sentence(l.warn, l.line, lang)))}</b>` : '';
      const dir = ko ? esc(dirText(l.dir)) : richHtml(esc(dirPhrase(l.dir, l.line, L.bus, lang)));
      return `<li><span class="dot" style="background:${L.color}"></span>${st(boardOf(way, i), l.line)} → <b>${esc(ride)}</b> ${dir} → <b>${st(l.off, l.line)}</b> ${T('하차')}${w}</li>`;
    }).join('')}</ol>${way.walkEnd ? `<p class="small">${T('내려서')} ${richHtml(esc(sentence(way.walkEnd, way.legs[way.legs.length - 1].line, lang)))}</p>` : ''}</div>`;
  };
  $('#summary').innerHTML = row('go', '갈 때') + row('back', '올 때');
}
async function findRoute() {
  // 버스판: 버스 자료를 불러올 수 있으면 지하철+버스로, 못 불러오면 지하철만
  if (window.BUS && !BUS.data) { try { toast(T('버스 자료를 불러오는 중이에요…')); await BUS.load(); } catch (e) { console.warn(e); } }
  if (window.BUS && BUS.data) return findRouteBus();
  const a = pickStation('#f-from', '출발역'); if (!a) return;
  const b = pickStation('#f-to', '도착역'); if (!b) return;
  if (a.id === b.id) { toast(T('출발역과 도착역이 같아요.')); return; }
  const go = ROUTER.find(a.id, b.id), back = ROUTER.find(b.id, a.id);
  if (!go || !back) { toast(T('두 역을 잇는 길을 찾지 못했어요. 아래에 직접 적어 주세요.')); return; }
  dropOldExits();
  const firstName = (legs, i) => ROUTER.name(legs[0].stations[0], legs[0].line);
  state.go = { start: firstName(go), legs: ROUTER.toLegs(go), place: state.go.place || '', exit: state.go.exit || '', note: state.go.note || '', pickPlace: state.go.pickPlace || '' };
  state.back = { start: firstName(back), legs: ROUTER.toLegs(back), place: state.back.place || '집', exit: state.back.exit || '', note: state.back.note || '', pickPlace: state.back.pickPlace || '' };
  state.from = $('#f-from').value; state.to = $('#f-to').value;
  renderForm(); save();
  renderSummary();
  make();
}
function findRouteBus() {
  const a = pickStation('#f-from', '출발'); if (!a) return;
  const b = pickStation('#f-to', '도착'); if (!b) return;
  if ((a.id && a.id === b.id) || (a.label === b.label)) { toast(T('출발과 도착이 같아요.')); return; }
  const go = BUS.find(a, b), back = BUS.find(b, a);
  if (!go || !back) { toast(T('두 곳을 잇는 길을 찾지 못했어요. 다른 역이나 정류장으로 해 보세요.')); return; }
  dropOldExits();
  const G = BUS.toApp(go, a.label), K = BUS.toApp(back, b.label);
  state.go = { start: G.start, legs: G.legs, walkEnd: G.walkEnd, walkEndM: G.walkEndM, walkStartM: G.walkStartM, place: state.go.place || '', exit: state.go.exit || '', note: state.go.note || '', pickPlace: state.go.pickPlace || '' };
  state.back = { start: K.start, legs: K.legs, walkEnd: K.walkEnd, walkEndM: K.walkEndM, walkStartM: K.walkStartM, place: state.back.place || '집', exit: state.back.exit || '', note: state.back.note || '', pickPlace: state.back.pickPlace || '' };
  state.from = $('#f-from').value; state.to = $('#f-to').value;
  renderForm(); save();
  renderSummary();
  make();
}
// 후보 한 줄: 역번호 동그라미(모든 노선) + 한글 + 로마자(외국어 화면) + 일본어·중국어 역명
function stationOption(label) {
  const s = Object.values(ROUTER.ST).find(x => x.label === label);
  const infos = s ? [...s.lines].map(id => ({ id, ...stationInfo(s.names[id] || s.name, id) })).filter(x => x.code) : [];
  const badges = infos.map(x => richHtml(`⟦${x.code}|${x.id}⟧`)).join('');
  const names = [esc(label)];
  if (infos.length && I18N.ui !== 'ko') names.push(esc(infos[0].roman));
  const local = infos.length ? infos[0][I18N.ui] : '';
  const kanji = I18N.ui === 'ja' && infos.length ? kanjiName(s.names[infos[0].id] || s.name, infos[0].id) : '';
  if (local) names.push(`<span lang="${I18N.ui === 'zh' ? 'zh-CN' : 'ja'}">${esc(kanji ? `${local}（${kanji}）` : local)}</span>`);
  return `${badges} ${names.join(' · ')}`;
}
// 역 이름 후보: 브라우저 기본 목록(datalist)은 카카오톡 안 브라우저 등에서 화면에 겹쳐 그려져서 직접 만든다
function setupSuggest(id) {
  const input = $('#' + id), box = document.querySelector(`.suggest[data-for="${id}"]`);
  const render = () => {
    const t = input.value.trim().replace(/역$/, '');
    if (!t) { box.hidden = true; box.innerHTML = ''; return; }
    const lk = latinKey(t);
    if (lk) {
      const hit = [...ROMAN_INDEX.filter(x => x.key.startsWith(lk)), ...ROMAN_INDEX.filter(x => !x.key.startsWith(lk) && x.key.includes(lk))].slice(0, 6);
      if (hit.length) {
        box.innerHTML = hit.map(x => `<button type="button" class="sg" data-v="${esc(x.label)}">${stationOption(x.label)}</button>`).join('');
        box.hidden = false; return;
      }
    }
    const ck = cjkKey(t);
    if (ck) {
      const hit = cjkHits(ck).slice(0, 6);
      if (hit.length) {
        box.innerHTML = hit.map(l => `<button type="button" class="sg" data-v="${esc(l)}">${stationOption(l)}</button>`).join('');
        box.hidden = false; return;
      }
    }
    const starts = ROUTER.LABELS.filter(l => l.startsWith(t));
    const inc = ROUTER.LABELS.filter(l => !l.startsWith(t) && l.includes(t));
    const st = [...starts, ...inc].slice(0, 6).map(l => ({ l, bus: false }));
    // 버스 정류장 후보는 역 다음에 (두 글자 이상 쳤을 때)
    const BL = window.BUS && BUS.data && t.length >= 2 ? BUS.labels() : [];
    const bs = [...BL.filter(l => l.startsWith(t)), ...BL.filter(l => !l.startsWith(t) && l.includes(t))].slice(0, Math.max(2, 8 - st.length)).map(l => ({ l, bus: true }));
    const all = [...st, ...bs].slice(0, 8);
    // 휴대폰에서 후보가 길면 아래 버튼을 밀어내므로 5개만 보이고 나머지는 '더 보기'로 (검수 12-07)
    const list = box.dataset.more === t ? all : all.slice(0, 5);
    if (!list.length || (list.length === 1 && list[0].l === input.value.trim())) { box.hidden = true; box.innerHTML = ''; return; }
    box.innerHTML = list.map(({ l, bus }) => `<button type="button" class="sg${bus ? ' sg-bus' : ''}" data-v="${esc(l)}">${bus ? `<span class="sg-tag">${T('버스 정류장')}</span> ` : ''}${bus ? esc(l) : stationOption(l)}</button>`).join('') + (all.length > list.length ? `<button type="button" class="sg sg-more" data-more="1">${T('후보 {n}개 더 보기', { n: all.length - list.length })}</button>` : '');
    box.hidden = false;
  };
  input.addEventListener('input', render);
  input.addEventListener('focus', () => { render(); if (window.BUS && !BUS.data) BUS.load().then(render).catch(() => {}); });
  input.addEventListener('blur', () => setTimeout(() => { box.hidden = true; }, 250));
  box.addEventListener('pointerdown', e => e.preventDefault());
  box.addEventListener('click', e => {
    const b = e.target.closest('.sg'); if (!b) return;
    if (b.dataset.more) { box.dataset.more = input.value.trim().replace(/역$/, ''); render(); return; }
    input.value = b.dataset.v; box.hidden = true; box.innerHTML = ''; input.blur();
  });
}
setupSuggest('f-from'); setupSuggest('f-to');

load();
FONT = canvasFont();
setupLangPickers(() => {
  seqLabel('comic'); seqLabel('text');
  if (!panelsMade.length && !(state.from && state.to)) return;
  if (state.go.legs.some(l => l.auto)) renderSummary();
  if (panelsMade.length) make(true);
});
if (state.from) $('#f-from').value = state.from;
if (state.to) $('#f-to').value = state.to;
renderForm();
if (state.from && state.to && state.go.legs.some(l => l.auto)) renderSummary();
