// 도착역 출구별 주변 시설 목록. 누르면 출구 번호(갈 때는 가실 곳도)가 채워진다.
// 자료: 공공데이터포털 국가철도공단 '출구별 주요장소'(2026-06-30) → data/exits.json (tools/build_exit_data.py)
const EXITS = {
  data: null, loading: null,
  load() {
    if (this.data) return Promise.resolve(this.data);
    return this.loading ||= fetch('data/exits.json?v=20261208e').then(r => r.json()).then(d => (this.data = d));
  },
};
const exitPickFilter = { go: '', back: '' };
function exitNorm(n) { return (n || '').replace(/\(.*?\)/g, '').trim().replace(/역$/, ''); }
// 이 길의 도착역 출구 목록: [[출구, 시설...], ...] (갈아타는 역이면 모든 노선 것을 합친다)
function exitsFor(way) {
  if (!EXITS.data) return null;
  const legs = way.legs.filter(l => l.off || l.dir);
  const last = legs[legs.length - 1];
  if (!last || !LINE_BY_ID[last.line] || LINE_BY_ID[last.line].bus) return null;
  const name = exitNorm(last.off);
  const keys = new Set([`${last.line}|${name}`]);
  for (const st of Object.values(ROUTER.ST)) {
    if (!st.lines.has(last.line) || exitNorm(st.names[last.line]) !== name) continue;
    st.lines.forEach(l => keys.add(`${l}|${exitNorm(st.names[l])}`));
  }
  const by = new Map(), work = new Set();
  for (const k of keys) (EXITS.data._work?.[k] || []).forEach(e => work.add(e));
  for (const k of keys) for (const [ex, ...places] of EXITS.data[k] || []) {
    const lst = by.get(ex) || []; places.forEach(p => { if (!lst.includes(p)) lst.push(p); }); by.set(ex, lst);
  }
  work.forEach(e => { if (!by.has(e)) by.set(e, []); });
  if (!by.size) return { name, exits: [], work };
  const num = e => { const m = /^(\d+)(?:-(\d+))?/.exec(e); return m ? +m[1] * 100 + +(m[2] || 0) : 99999; };
  return { name, exits: [...by.entries()].sort((a, b) => num(a[0]) - num(b[0])), work };
}
function renderExitPick() {
  for (const key of ['go', 'back']) {
    const box = document.getElementById(`exit-pick-${key}`); if (!box) continue;
    const info = exitsFor(state[key]);
    if (!EXITS.data) { box.innerHTML = ''; EXITS.load().then(renderExitPick).catch(() => {}); continue; }
    if (!info) { box.innerHTML = ''; continue; }
    if (!info.exits.length) { box.innerHTML = `<p class="pick-none">${T('{x}역은 출구 주변 자료가 없어요. 위 칸에 출구 번호를 직접 적어 주세요.', { x: esc(info.name) })}</p>`; continue; }
    const f = exitPickFilter[key];
    const cur = (state[key].exit || '').replace(/번\s*출구$|번$/, '');
    const rows = info.exits.map(([ex, places]) => {
      const shown = f ? places.filter(p => p.includes(f)) : places;
      if (!shown.length && (f || !info.work.has(ex))) return '';
      const w = info.work.has(ex) ? `<span class="pick-work">${T('공사 중일 수 있어요')}</span>` : '';
      return `<div class="pick-row${ex === cur ? ' on' : ''}"><span class="pick-ex">${T('{n}번 출구', { n: esc(ex) })}</span>${w}${shown.map(p => `<button type="button" class="pick-place${ex === cur && p === state[key].pickPlace ? ' on' : ''}" data-act="pickExit" data-way="${key}" data-ex="${esc(ex)}" data-place="${esc(p)}">${esc(p)}</button>`).join('')}</div>`;
    }).join('');
    box.innerHTML = `<b class="pick-title">${I18N.ui === 'ko' ? `${key === 'go' ? '갈 때' : '올 때'} ${esc(info.name)}역에서 가실 곳을 누르세요` : T('{way} {x}역에서 가실 곳을 누르세요', { way: T(key === 'go' ? '갈 때' : '올 때'), x: esc(info.name) })}</b>`
      + `<input class="pick-find" data-pick="${key}" value="${esc(f)}" placeholder="${T('이름으로 찾기 (예: 병원, 시장)')}" autocomplete="off">`
      + `<div class="pick-list">${rows || `<p class="pick-none">${T('찾는 이름이 목록에 없어요. 위 칸에 출구 번호를 직접 적어 주세요.')}</p>`}</div>`;
  }
}
document.addEventListener('input', e => {
  const t = e.target; if (!t.dataset.pick) return;
  exitPickFilter[t.dataset.pick] = t.value.trim();
  const pos = t.selectionStart; renderExitPick();
  const n = document.querySelector(`.pick-find[data-pick="${t.dataset.pick}"]`); if (n) { n.focus(); n.setSelectionRange(pos, pos); }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act="pickExit"]'); if (!b) return;
  const key = b.dataset.way, way = state[key];
  way.exit = b.dataset.ex; way.pickPlace = b.dataset.place;
  // 갈 때는 고른 곳 이름을 마지막 컷에 함께 적는다
  if (key === 'go') way.note = b.dataset.place;
  save(); make(true);
});
