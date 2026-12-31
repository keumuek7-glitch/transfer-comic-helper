// 입력 → 만화 컷 데이터 → 그림 → 저장/공유
const STORE_KEY = 'transfer-comic-v2';
// 예전 판에서 찾은 길은 한 번 지워서 새 예시가 보이게 한다
try { localStorage.removeItem('transfer-comic-v1'); } catch (e) { /* 저장을 못 쓰는 브라우저 */ }
const blankLeg = () => ({ line: 'L1', busNo: '', dir: '', next: '', prev: '', off: '', hint: '' });
let state = {
  go: { start: '', legs: [blankLeg()], place: '', exit: '', note: '' },
  back: { start: '', legs: [blankLeg()], place: '', exit: '', note: '' },
};

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// 경로가 든 주소(#r=…)로 열면 그 경로를 바로 저장하고 주소 뒷부분은 뗀다.
// 그대로 두면 새로고침할 때 옛 경로로 돌아가고, 같은 주소를 다시 눌러도 바뀌지 않는다.
const OPENED_HASH = location.hash.startsWith('#r=') ? location.hash : '';
// 앱이 이미 열린 화면에서 누르면 브라우저가 새로 읽지 않으므로 직접 다시 읽는다
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#r=')) location.reload(); });

function load() {
  try {
    const fromHash = OPENED_HASH ? JSON.parse(decodeURIComponent(escape(atob(location.hash.slice(3))))) : null;
    const saved = fromHash || JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && saved.go && saved.back) state = saved;
    // 출구 번호·갈 곳을 넣는 칸을 없앴으므로, 예전에 저장된 값은 지운다(지울 방법이 없이 만화에 남지 않게)
    for (const w of [state.go, state.back]) { w.exit = ''; w.note = ''; w.pickPlace = ''; }
    if (fromHash && state === fromHash) { save(); history.replaceState(null, '', location.pathname + location.search); }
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
  if (act === 'saveAll') saveAll();
  if (act === 'link') copyLink();
  if (act === 'seq') seqNext(b.dataset.kind);
  if (act === 'allText') sendText(textsAll, T('문자 내용 전체를 복사했어요. 붙여 넣어 보내세요.'));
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
/* 안내 한 걸음씩: 만화 한 컷 = 문자 한 통 = 한 문장. 문장 꼴은 사용자가 정해 준 것(12-27, 앞서의 12글자 제한을 대신함):
   신분당선 신사 방면 타요 / 신사역 3번 출구로 나가요 / 신사역 버스정류장으로 걸어가요 / 470번 버스(가좌역 방면) 타요 / ○○ 내려요
   색 이름·걷는 거리·시간·다음 역·내리기 전 역은 넣지 않는다. 타지 말 것 경고는 남긴다 */
const shortStopOf = n => (window.BUS ? BUS.shortStop(n) : n);
const RED = '#c0392b';
// 다음 안내(출구·갈아타기)가 내릴 역 이름을 말하는가. 그러면 "○○ 내려요"를 따로 두지 않는다 (사용자 요청 12-27)
function offNamedNext(way, legs, i) {
  const L = LINE_BY_ID[legs[i].line], next = legs[i + 1];
  if (L.bus) return false;
  if (!next) return !!(way.exit || way.walkOut && way.walkOut.no);
  if (!LINE_BY_ID[next.line].bus) return !/^내려서 /.test(next.walkIn || '');
  const m = /^(.+?)(?: [\d-]+번 출구로 나가 |에서 나와 )/.exec(next.walkIn || '');
  return !!m && bare(m[1]) === bare(legs[i].off);
}
// 나가는·걸어가는 안내 문장
const exitText = (station, L, n) => (I18N.msg === 'ko'
  ? `${station} ${n}번 출구로 나가요`
  : M('{x} {n}번 출구로 나가요', { x: stFull(bare(station), L ? L.id : ''), n }));
// 큰길 횡단보도를 건너는 것이 약도 자료로 확인된 곳은 그것도 말한다 (사용자 요청 12-27 "횡단보도 건너다 도로 한가운데 버스 정류장으로 가요")
const crosses = map => !!map && map.e[0][2].length > 0;
const walkText = (name, map) => (crosses(map) ? M('횡단보도 건너 {x}로 가요', { x: I18N.msg === 'ko' ? name + euro(name).replace(/로$/, '') : name })
  : I18N.msg === 'ko' ? `${name}${euro(name)} 걸어가요` : M('{x}로 걸어요', { x: name }));
// 길 가운데 정류장은 정류장 배치 자료(place.r)로도 확인된 곳만. 정류장 이름은 방금 나온 역과 다를 때만 넣는다
function walkStopText(stop, map, place, station) {
  if (!crosses(map)) return M('{x} 버스정류장으로 걸어가요', { x: stop });
  const middle = map.i && place && place.r, same = bare(stop) === bare(station);
  if (same) return M(middle ? '횡단보도 건너다 도로 한가운데 버스정류장으로 가요' : '횡단보도 건너 버스정류장으로 가요');
  return M(middle ? '횡단보도 건너다 도로 한가운데 {x} 버스정류장으로 가요' : '횡단보도 건너 {x} 버스정류장으로 가요', { x: stop });
}
// 행선지 이름. 버스는 이름이 길면 그쪽으로 가는 길에 서는, 이름 짧은 역을 쓴다. 다음 역·정류장(leg.dir의 첫 이름)은 쓰지 않는다
const destOf = ({ line, dest = [], near = [] }) => (LINE_BY_ID[line].bus // 예전에 저장해 둔 경로에는 dest가 없다
  ? [...dest, ...near].find(d => [...d].length <= 5) || dest[0] || ''
  : dest.join('·'));
// 한 구간의 안내들: {text: 한 문장, c: 글자색, 그림에 쓰는 값...}
// 버스에서 내려 역으로 걷는 컷: 걷는 길 자료가 있으면 약도로
const walkScene = m => (m ? { ...m, scene: 'walk', line: LINE_BY_ID[m.lineId] } : {});
// 버스에서 내리는 컷: 정류장 모습보다 다음에 갈 곳이 어디인지가 중요하다 (사용자 요청 12-27)
// 역으로 걸어가면 그 길, 마지막 정류장이면 이름에 든 목적지(병원 등)의 자리. 자료가 없으면 정류장 그림 그대로
function offScene(way, legs, i) {
  const next = legs[i + 1], back = next ? next.walkMap : way.walkEndMap;
  if (back) return walkScene(back);
  return !next && legs[i].offSpot ? { scene: 'spot', spot: legs[i].offSpot } : {};
}
// 마지막에 걸어서 닿는 역('인천시청역'). 목적지가 가까운 다른 정류장이면 내린 곳이 도착이라 '' (사용자 요청 12-27 "갈 때 6번 필요 없는데")
function endStation(way) {
  const m = /^(.+)까지 약 \d+m 걸어요$/.exec(way.walkEnd || '');
  return m && !/ 정류장$/.test(m[1]) ? m[1] : '';
}
// 버스에서 내려 역으로 걸어가는 곳: 내리기와 걷기를 한 컷·한 통으로 (사용자 요청 12-27 "올때 3번과 4번 통합하여 한 장으로")
// 돌려주는 값: {to: 역 이름, line, map, no: 들어갈 출구} 또는 null
function walkAfter(way, legs, i) {
  const leg = legs[i], next = legs[i + 1];
  if (!LINE_BY_ID[leg.line].bus) return null;
  if (next) return !LINE_BY_ID[next.line].bus && /^내려서 /.test(next.walkIn || '') ? { to: bare(next.board || way.start), line: next.line, map: next.walkMap && next.walkMap.map, no: next.walkNo } : null;
  const st = endStation(way);
  return st ? { to: bare(st), map: way.walkEndMap && way.walkEndMap.map, no: way.walkEndNo } : null;
}
// 정류장과 역 이름이 같으면 이름은 한 번만. 들어갈 출구를 알면 번호도 말한다: 문자만 보내면 약도의 번호가 전해지지 않는다 (사용자 요청 12-29)
function offWalkText(stop, { to, line, map, no }) {
  const ko = I18N.msg === 'ko', name = ko ? withYeok(to, LINE_BY_ID[line] || {}) : stFull(to, line), same = bare(stop) === to;
  if (no) {
    if (same) return M(crosses(map) ? '{x} 내려서 횡단보도 건너 {n}번 출구로 가요' : '{x} 내려서 {n}번 출구로 걸어가요', { x: ko ? stop : name, n: no });
    return M(crosses(map) ? '{x} 내려서 횡단보도 건너 {y} {n}번 출구로 가요' : '{x} 내려서 {y} {n}번 출구로 걸어가요', { x: stop, y: name, n: no });
  }
  if (same) return M(crosses(map) ? '{x} 내려서 횡단보도 건너가요' : '{x} 내려서 역으로 걸어가요', { x: ko ? stop : name });
  return ko ? `${stop} 내려서 ${crosses(map) ? '횡단보도 건너 ' : ''}${name}${euro(name)} ${crosses(map) ? '' : '걸어'}가요`
    : M(crosses(map) ? '{x} 내려서 횡단보도 건너 {y}로 가요' : '{x} 내려서 {y}로 걸어가요', { x: stop, y: name });
}
function legSteps(way, legs, i) {
  const leg = legs[i], L = LINE_BY_ID[leg.line], ko = I18N.msg === 'ko', out = [];
  const add = (text, p) => out.push({ text, line: L, busNo: leg.busNo, ...p });
  const place = n => (L.bus ? shortStopOf(n) : ko ? withYeok(n, L) : stFull(bare(n), L.id));
  const prevOff = i ? legs[i - 1].off : '', board = leg.board || prevOff || way.start;
  const exit = /^(.+?) ([\d-]+)번 출구로 나가 /.exec(leg.walkIn || '');
  const leave = /^(.+?)에서 나와 /.exec(leg.walkIn || '');
  const ride = L.bus ? (leg.busNo ? M('{n}번 버스', { n: leg.busNo }) : M('버스')) : lineName(L);
  const at = L.bus ? shortStopOf(board) : bare(board);
  // 방면은 행선지(종점·큰 역)만. 다음 역·정류장 이름은 쓰지 않는다 (사용자 요청 12-27 "다음 역 알리는 문자 만화도 삭제", "행선지는 남겨야지")
  const dests = leg.dest || [];
  // 타는 안내에 행선지를 함께 넣는다. 방면만 알리는 단계는 없다 (사용자 요청 12-27 "2번 신사방면 … 단계도 삭제").
  const dir = destOf(leg);
  const sign = ko || L.bus ? dir : dests[dests.length - 1]; // 외국어 안내판은 역 하나만(역 이름을 두 가지로 적어 길다)
  const rideText = !dir ? M('{x} 타요', { x: ride })
    : ko ? (L.bus ? `${ride}(${dir} 방면) 타요` : `${ride} ${dir} 방면 타요`)
    : M('{y} {x} 방면 타요', { y: ride, x: L.bus ? dir : dests.map(n => stFull(n, leg.line)).join(' · ') });
  const prevL = i ? LINE_BY_ID[legs[i - 1].line] : null;
  if (L.bus) {
    // 나갈 출구 → 정류장(약도) → 버스 번호
    if (exit) {
      add(exitText(exit[1], prevL, exit[2]), { scene: 'exit', c: RED, exitLabel: M('{n}번 출구', { n: exit[2] }) });
    } else if (leave) add(ko ? `${leave[1]} 밖으로 나가요` : M('{x}에서 나가요', { x: leave[1] }), { scene: 'exit' });
    // 첫 정류장이 병원 등의 앞이면 거기서 나오는 길도 약도로 확인된다 (spot.w)
    const out1 = !i && !leg.map && leg.spot && leg.spot.w, from1 = out1 && { e: [['', [], out1[1]]], i: leg.spot.r === 'm' };
    if (!i || board !== prevOff) add(from1 ? walkStopText(at, from1, { r: from1.i }, at) : walkStopText(at, leg.map, leg.place, leg.map && leg.map.station), leg.map ? { scene: 'walk', map: leg.map, place: leg.place } : !i && leg.spot ? { scene: 'spot', board: true, spot: leg.spot, place: leg.place } : { scene: 'bus', station: at, noBus: true, place: leg.place });
    add(rideText, { scene: 'bus', station: at, onBus: sign, place: leg.place, c: L.text, ask: askDriver(leg) });
  } else {
    if (/^내려서 /.test(leg.walkIn || '') && !(i && walkAfter(way, legs, i - 1))) add(walkText(place(board), leg.walkMap && leg.walkMap.map), { scene: 'bus', noBus: true, station: at, walkTo: true, ...walkScene(leg.walkMap) });
    else if (!i && way.walkStartM) add(walkText(place(board)), { scene: 'bus', noBus: true, station: at, walkTo: true });
    // 갈아탈 역(내리는 역을 겸한다) → 노선과 행선지
    const change = i && offNamedNext(way, legs, i - 1);
    if (change) {
      const from = ko ? withYeok(prevOff, prevL) : stFull(bare(prevOff), prevL.id);
      add(M('{x}에서 갈아타요', { x: from }), { scene: 'transfer', station: at, toward: sign, c: L.text });
    }
    add(rideText, { scene: i && !change ? 'transfer' : 'platform', station: at, toward: sign, c: L.text });
  }
  const dirScene = { scene: L.bus ? 'bus' : 'platform', station: at, toward: sign, place: leg.place };
  for (const w of (leg.warn || '').split(' · ').filter(Boolean)) {
    const not = /^(.+)행은 타지 마세요$/.exec(w), warn = { ...dirScene, c: RED, warn: true };
    if (not) add(sentence(w, leg.line), { ...warn, toward: not[1], bound: true, stop: true });
    else if (/^일반열차만 타세요/.test(w)) add(M('일반열차만 타세요'), warn);
    else add(sentence(w, leg.line), warn);
  }
  const goOn = walkAfter(way, legs, i);
  if (!offNamedNext(way, legs, i)) add(goOn ? offWalkText(place(leg.off), goOn) : M('{x} 내려요', { x: place(leg.off) }), { scene: L.bus ? 'bus' : 'platform', station: L.bus ? shortStopOf(leg.off) : bare(leg.off), place: leg.offPlace, ...offScene(way, legs, i), c: RED });
  return out;
}
// 한 방향(갈 때 또는 올 때)의 안내를 구간별로 묶어 돌려준다.
// 전체를 요약하는 첫 컷은 없다. 바로 할 일부터 시작한다 (사용자 요청 12-27)
// 반대 방향 버스를 타지 않게, 타기 전에 기사님께 물어볼 한마디. 기사님이 알아들어야 하므로 외국어 안내에서도 묻는 말은 한국어
function askDriver(leg) {
  return { to: M('기사님께'), say: `${shortStopOf(leg.off).replace(/\([^)]*\)/g, '').trim() || shortStopOf(leg.off)} 가요?` };
}
const stepText = s => s.text + (s.ask ? `\n${s.ask.to} "${s.ask.say}"` : '');
function buildSteps(way, key) {
  const legs = way.legs.filter(l => l.off);
  if (!legs.length || !way.start) return [];
  const ko = I18N.msg === 'ko', last = legs[legs.length - 1], L = LINE_BY_ID[last.line];
  const groups = legs.map((l, i) => legSteps(way, legs, i));
  const end = groups[groups.length - 1];
  if (way.exit && !L.bus) { // 보내는 사람이 출구 목록에서 고른 번호 하나. 주변 시설 이름은 보내지 않는다
    const no = way.exit.replace(/번\s*출구$|번$/, '');
    end.push({ text: exitText(withYeok(last.off, L), L, no), scene: 'exit', line: L, exitLabel: M('{n}번 출구', { n: no }), c: RED, home: key === 'back' });
  }
  // 지하철에서 내려 목적지 정류장까지 걸어가는 길: 나갈 출구 → 정류장(약도). 보내는 사람이 고른 출구가 있으면 그것을 따른다
  const out = !L.bus && way.walkOut;
  if (out) {
    const picked = way.exit && way.exit.replace(/번\s*출구$|번$/, ''), map = !picked || picked === out.no ? out.map : null, at = shortStopOf(out.stop);
    if (!picked && out.no) end.push({ text: exitText(withYeok(last.off, L), L, out.no), scene: 'exit', line: L, exitLabel: M('{n}번 출구', { n: out.no }), c: RED });
    end.push({ text: walkStopText(at, map, out.place, out.station), line: L, ...(map ? { scene: 'walk', map, place: out.place, word: M('정류장') } : { scene: 'bus', station: at, noBus: true, place: out.place }) });
  }
  const st = endStation(way);
  if (st && !walkAfter(way, legs, legs.length - 1)) {
    end.push({ text: walkText(ko ? st : stFull(bare(st), last.line), way.walkEndMap && way.walkEndMap.map), scene: 'bus', line: L, noBus: true, station: bare(st), walkTo: true, ...walkScene(way.walkEndMap) });
  }
  return groups;
}
function buildPanels(way, key) {
  return buildSteps(way, key).flat().map((s, k) => ({ ...s, head: s.text, num: k + 1, way: key }));
}
function buildTexts(way, key) {
  const lines = buildSteps(way, key).map(g => g.map(s => plainText(stepText(s))));
  return { each: lines.flat(), all: lines.map(g => g.join('\n')).join('\n\n') };
}

let panelsMade = [];
let longImages = {};
// 만화·문자 모두 왕복 컷을 한 번에 한 컷씩 차례로 보낸다
let seqIdx = { comic: 0, text: 0 };
let textsGo = 0; // 문자 중 갈 때 것의 수
let textsMade = [], textsAll = ''; // 문자 한 통씩 / 한꺼번에(같은 글을 한 줄에 하나씩)
const seqCount = kind => (kind === 'text' ? textsMade : panelsMade).length;
function seqLabel(kind) {
  const b = document.querySelector(`[data-act=seq][data-kind="${kind}"]`); if (!b) return;
  const n = seqCount(kind), i = seqIdx[kind], w = kind === 'comic' ? '만화' : '문자';
  if (!n) { b.textContent = T(`${w} 한 컷씩 보내기`); return; }
  b.textContent = i >= n ? (I18N.ui === 'ko' ? `${w} ` : '') + T('{n}컷 다 보냈어요 (다시 보내려면 누르기)', { n }) : i === 0 ? T(`${w} 한 컷씩 보내기 ({i}/{n})`, { i: 1, n }) : T(`${w} 다음 컷 보내기 ({i}/{n})`, { i: i + 1, n });
  // 갈 때·올 때 컷 수를 늘 함께 보여 주고, 지금 보낼 차례인 쪽에 ▶를 붙인다
  if (i < n) {
    const go = kind === 'text' ? textsGo : panelsMade.filter(p => p.way === 'go').length;
    const part = (name, count, now) => count ? `<span class="${now ? 'now' : ''}">${now ? '▶ ' : ''}${esc(T('{x} {n}컷', { x: T(name), n: count }))}</span>` : '';
    b.insertAdjacentHTML('beforeend', `<small class="ways">${[part('갈 때', go, i < go), part('올 때', n - go, i >= go)].filter(Boolean).join(' + ')}</small>`);
  }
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
  const texts = [buildTexts(state.go, 'go'), buildTexts(state.back, 'back')];
  // 문자에는 색을 넣을 수 없어 맨 앞줄에 갈 때·올 때를 적는다 (한꺼번에 보낼 때는 각 길이 시작되는 자리에만)
  const wayWord = [M('갈 때'), M('올 때')];
  textsMade = texts.flatMap((t, i) => t.each.map(x => `${wayWord[i]}\n${x}`));
  textsAll = texts.map((t, i) => t.all && `${wayWord[i]}\n${t.all}`).filter(Boolean).join('\n\n');
  textsGo = texts[0].each.length;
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
    sections.push({ key, title: key === 'go' ? '' : M('올 때'), color: key === 'go' ? '#2e7d1f' : '#0b75b0', canvases: list.map(x => x.p.canvas) });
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
  // 문자 미리보기: 문자로 나갈 글 그대로, 한 통에 한 장씩 큰 글씨로
  $('#text-preview').innerHTML = panelsMade.map(p => {
    const n = panelsMade.filter(x => x.way === p.way).length;
    return `<div class="txt-card ${p.way}"><b>${T(p.way === 'go' ? '갈 때' : '올 때')} ${p.num}/${n}</b><p style="color:${headColor(p)}"><span>${richHtml(esc(stepText(p))).replace('\n', '<br>')}</span></p></div>`;
  }).join('');
  saveAllLabel();
  seqIdx = { comic: 0, text: 0 }; seqLabel('comic'); seqLabel('text');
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
  location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.href.split('#')[0] + OPENED_HASH);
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
// 만화 한 장씩 모두 저장: 컷마다 그림 파일 하나. 카톡 대화창에서 보낼 때 하나씩 골라 붙이는 용도
function saveAllLabel() {
  $('[data-act=saveAll]').textContent = T('만화 한 장씩 모두 저장하기 ({n}장)', { n: panelsMade.length });
  $('#save-note').hidden = true;
}
let savingAll = false;
async function saveAll() {
  if (savingAll || !panelsMade.length) return;
  const list = panelsMade.slice(), n = list.length;
  if (EMBEDDED || IN_KAKAO) return showPressSave(list.map(p => p.blob));
  savingAll = true;
  const d = new Date(), two = v => String(v).padStart(2, '0');
  const stamp = `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}`;
  const b = $('[data-act=saveAll]');
  // 앨범과 다운로드 폴더는 새 파일이 맨 앞에 오므로 마지막 컷부터 저장해 첫 컷이 맨 앞에 오게 한다.
  // 저장 시각이 초 단위로 겹치면 순서가 섞일 수 있어 1초 남짓 띄운다. 이름순으로 봐도 보낼 순서다.
  for (let i = n - 1; i >= 0; i--) {
    b.textContent = T('저장하는 중 ({i}/{n})', { i: n - i, n });
    downloadBlob(list[i].blob, `환승만화_${stamp}_${two(i + 1)}_${list[i].way === 'go' ? '갈때' : '올때'}.jpg`);
    if (i) await new Promise(r => setTimeout(r, 1100));
  }
  savingAll = false;
  saveAllLabel();
  const note = $('#save-note');
  note.textContent = T(IS_MOBILE
    ? '카톡 대화창에서 + → 앨범을 열고 한 장씩 골라 보내세요. 1번 그림이 맨 앞에 오도록 저장했어요. "여러 파일 다운로드"를 묻는 창이 뜨면 허용을 누르세요.'
    : "'다운로드' 폴더의 그림을 01번부터 카카오톡 PC 대화창에 하나씩 끌어다 놓으세요. \"여러 파일 다운로드\"를 묻는 창이 뜨면 허용을 누르세요.");
  note.hidden = false;
}
async function shareFiles(list) {
  if (!list.length) return;
  if (!IS_MOBILE && !EMBEDDED) return pcSend(list);
  if (await tryShare(list.map(p => p.file))) return;
  if (!EMBEDDED) list.forEach((p, i) => setTimeout(() => downloadBlob(p.blob, p.file.name), 400 * i));
  showPressSave(list.map(p => p.blob));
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
    const t = wayTime(way), end = endStation(way);
    return `<div class="sum-way"><b>${T(label)}</b> (${xferWord(way.legs.length - 1, lang)}${t ? `, ${T('총 약 {n}분', { n: t.total })}` : ''})<ol>${way.legs.map((l, i) => {
      const L = LINE_BY_ID[l.line];
      const ride = L.bus ? T('{n}번 버스', { n: l.busNo }) : lineName(L, lang);
      const w = !L.bus && l.warn ? `<br><b class="sum-warn">${richHtml(esc(sentence(l.warn, l.line, lang)))}</b>` : '';
      const unsure = L.bus && !destOf(l) ? `<br><b class="sum-warn">${T('반대 방향 버스와 헷갈릴 수 있어요. 타는 정류장 위치를 전화로 한 번 더 알려 주세요.')}</b>` : ''; // 보내는 사람만 본다
      const to = destOf(l), dir = !to ? '' : ko ? esc(dirText(to)) : richHtml(esc(dirPhrase(to, l.line, L.bus, lang)));
      return `<li><span class="dot" style="background:${L.color}"></span>${st(boardOf(way, i), l.line)} → <b>${esc(ride)}</b> ${dir} → <b>${st(l.off, l.line)}</b> ${T('하차')}${w}${unsure}</li>`;
    }).join('')}</ol>${end ? `<p class="small">${ko ? esc(`내려서 ${end}${euro(end)} 걸어가요`) : richHtml(esc(trIn(lang, '{x}로 걸어요', { x: stFull(bare(end), way.legs[way.legs.length - 1].line, lang) })))}</p>` : ''}</div>`;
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
  const way = BUS.trip(a, b);
  if (!way) { toast(T('두 곳을 잇는 길을 찾지 못했어요. 다른 역이나 정류장으로 해 보세요.')); return; }
  dropOldExits();
  const G = BUS.toApp(way.go, a.label), K = BUS.toApp(way.back, b.label);
  state.go = { start: G.start, legs: G.legs, walkEnd: G.walkEnd, walkEndM: G.walkEndM, walkEndMap: G.walkEndMap, walkEndNo: G.walkEndNo, walkStartM: G.walkStartM, walkOut: G.walkOut, place: state.go.place || '', exit: state.go.exit || '', note: state.go.note || '', pickPlace: state.go.pickPlace || '' };
  state.back = { start: K.start, legs: K.legs, walkEnd: K.walkEnd, walkEndM: K.walkEndM, walkEndMap: K.walkEndMap, walkEndNo: K.walkEndNo, walkStartM: K.walkStartM, walkOut: K.walkOut, place: state.back.place || '집', exit: state.back.exit || '', note: state.back.note || '', pickPlace: state.back.pickPlace || '' };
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
    const starts = [...ROUTER.aliasHits(t), ...ROUTER.LABELS.filter(l => l.startsWith(t))];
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
