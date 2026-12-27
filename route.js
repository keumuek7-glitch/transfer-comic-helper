// 역 순서 데이터로 환승이 가장 적은 경로를 계산한다. 서버나 외부 API를 쓰지 않는다.
(function () {
  const ST = {};          // 역 id(위키 문서 제목) -> { id, name, lines:Set }
  const ADJ = {};         // `${line}|${id}` -> Set(이웃 역 id)
  const ONEWAY = new Set(); // `${line}|${from}|${to}` 한 방향만 되는 구간
  const parse = tok => { const [n, t] = tok.split('='); const name = n.replace(/\(.*\)$/, '').trim(); return { name, id: t || (/역$/.test(name) ? name : name + '역') }; };
  const key = (line, id) => line + '|' + id;
  function addEdge(line, a, b) {
    (ADJ[key(line, a)] ||= new Set()).add(b);
  }
  function addStation(line, s) {
    const st = (ST[s.id] ||= { id: s.id, name: s.name, lines: new Set(), names: {} });
    st.lines.add(line); st.names[line] = s.name;
  }
  for (const [line, segs] of Object.entries(LINE_SEGMENTS)) {
    for (const seg of segs) {
      const list = seg.split(',').map(parse);
      list.forEach(s => addStation(line, s));
      for (let i = 0; i + 1 < list.length; i++) { addEdge(line, list[i].id, list[i + 1].id); addEdge(line, list[i + 1].id, list[i].id); }
    }
  }
  for (const [line, segs] of Object.entries(ONE_WAY)) {
    for (const seg of segs) {
      const list = seg.split(',').map(parse);
      list.forEach(s => addStation(line, s));
      for (let i = 0; i + 1 < list.length; i++) { addEdge(line, list[i].id, list[i + 1].id); ONEWAY.add(`${line}|${list[i].id}|${list[i + 1].id}`); }
    }
  }
  // 같은 노선 안에서 갈라지는 역: 직통 열차가 없어 갈아타야 하는 이웃 쌍 [노선, 갈라지는 역, 이웃A, 이웃B]
  const CHANGE = [
    ['L1', '구로역', '구일역', '가산디지털단지역'],
    ['L1', '금천구청역', '독산역', '광명역'], ['L1', '금천구청역', '석수역', '광명역'],
    ['L1', '병점역', '세마역', '서동탄역'],
    ['L2', '성수역', '뚝섬역', '용답역'], ['L2', '성수역', '건대입구역', '용답역'],
    ['L2', '신도림역', '대림역', '도림천역'], ['L2', '신도림역', '문래역', '도림천역'],
    ['L5', '강동역', '길동역', '둔촌동역'],
    ['GJ', '가좌역', '홍대입구역', '신촌역 (경의선)'],
    ['GJ', '문산역', '파주역', '운천역 (파주)'],
    ['GC', '상봉역', '중랑역', '광운대역'],
    ['L6', '응암역', '구산역', '역촌역'],
  ];
  const changeSet = new Set();
  CHANGE.forEach(([l, s, a, b]) => { changeSet.add(`${l}|${s}|${a}|${b}`); changeSet.add(`${l}|${s}|${b}|${a}`); });
  // 1호선 구로: 인천 쪽과 신창 쪽은 직통이 없다. 같은 역 이름으로 들어오는 응암순환은 위에 포함.

  // 어르신에게는 갈아타기가 가장 힘드므로 환승 비용을 크게 둔다. GTX-A는 역 사이가 멀어 한 정거장을 더 길게 본다.
  const STOP = 2, TRANSFER = 30, SAME_LINE_CHANGE = 22, STOP_BY_LINE = { GA: 6 };

  // 다익스트라: 상태 = (역, 노선, 직전 역)
  function find(fromId, toId) {
    if (!ST[fromId] || !ST[toId] || fromId === toId) return null;
    const dist = new Map(), prev = new Map();
    const pq = [];
    const push = (d, s) => { pq.push([d, s]); };
    const pop = () => { let bi = 0; for (let i = 1; i < pq.length; i++) if (pq[i][0] < pq[bi][0]) bi = i; return pq.splice(bi, 1)[0]; };
    for (const line of ST[fromId].lines) { const s = `${fromId}#${line}#`; dist.set(s, 0); push(0, s); }
    let best = null;
    while (pq.length) {
      const [d, s] = pop();
      if (d > (dist.get(s) ?? Infinity)) continue;
      const [id, line, from] = s.split('#');
      if (id === toId) { best = s; break; }
      // 같은 노선 이웃 역으로
      for (const nb of ADJ[key(line, id)] || []) {
        if (nb === from) continue;
        let cost = STOP_BY_LINE[line] || STOP;
        if (from && changeSet.has(`${line}|${id}|${from}|${nb}`)) cost += SAME_LINE_CHANGE;
        const ns = `${nb}#${line}#${id}`;
        if (d + cost < (dist.get(ns) ?? Infinity)) { dist.set(ns, d + cost); prev.set(ns, s); push(d + cost, ns); }
      }
      // 다른 노선으로 환승
      for (const l2 of ST[id].lines) {
        if (l2 === line) continue;
        const ns = `${id}#${l2}#`;
        if (d + TRANSFER < (dist.get(ns) ?? Infinity)) { dist.set(ns, d + TRANSFER); prev.set(ns, s); push(d + TRANSFER, ns); }
      }
    }
    if (!best) return null;
    const states = [];
    for (let s = best; s; s = prev.get(s)) states.unshift(s.split('#'));
    // 구간(leg)으로 묶기: 노선이 바뀌거나 같은 노선 안에서 갈아타야 하면 새 구간
    const legs = [];
    let cur = null;
    for (let i = 0; i < states.length; i++) {
      const [id, line, from] = states[i];
      const needNew = !cur || cur.line !== line || (from && i >= 2 && changeSet.has(`${line}|${from}|${states[i - 2][0]}|${id}`));
      if (needNew) {
        if (cur && cur.line === line) { /* 같은 노선 갈아타기: 이전 구간은 from에서 끝 */ }
        cur = { line, stations: cur && cur.line === line ? [from, id] : [id] };
        legs.push(cur);
      } else if (from) cur.stations.push(id);
    }
    return legs.filter(l => l.stations.length > 1);
  }

  // 갈라지는 쪽의 끝 역들 (방향 경고용)
  function branchEnd(line, at, first) {
    let prevId = at, id = first, guard = 0;
    while (guard++ < 200) {
      const nbs = [...(ADJ[key(line, id)] || [])].filter(n => n !== prevId);
      if (nbs.length !== 1) return id;
      prevId = id; id = nbs[0];
      if (id === at) return null; // 순환선
    }
    return id;
  }
  // 가는 방향 끝(종점). 갈림길에서는 역이 더 많은 쪽(본선)을 따른다. 순환선이면 null
  // 방면에 끼워 넣을 큰 역, 그리고 그대로 써도 알아보기 쉬운 종점
  const HUBS = new Set('서울역 용산 청량리 의정부 동두천 수원 천안 인천 부평 구로 영등포 강남 잠실 고속터미널 사당 왕십리 김포공항 종로3가 동대문 신도림 노원 창동 안양 금정 부천 주안 판교 모란 수서 홍대입구 여의도 상봉 구리 양평 춘천 일산 대곡 광명 평택 오산 건대입구 천호 디지털미디어시티 공덕 합정 신촌 시청 가산디지털단지 안산 계양 검암 동탄 기흥 정자 서현 수원시청 송도'.split(' '));
  const KNOWN_END = new Set([...HUBS, ...'소요산 개화 신사 광교 중앙보훈병원 오이도 진접 장암 마천 방화 하남검단산 오금 대화 문산 인천공항1터미널 인천공항2터미널 북한산우이 서동탄 광운대'.split(' ')]);
  function terminus(line, prevId, id, path = []) {
    const seen = new Set([prevId]);
    const depth = (p, x) => { let n = 0, pp = p, xx = x; const s2 = new Set([p]); while (n < 300) { s2.add(xx); const nb = [...(ADJ[key(line, xx)] || [])].filter(v => !s2.has(v)); if (!nb.length) return n; pp = xx; xx = nb[0]; n++; } return n; };
    let guard = 0;
    while (guard++ < 300) {
      seen.add(id); path.push(id);
      const nbs = [...(ADJ[key(line, id)] || [])].filter(v => v !== prevId && !changeSet.has(`${line}|${id}|${prevId}|${v}`)); // 열차가 이어지지 않는 갈래(2호선 지선 → 본선 등)는 뺀다
      if (!nbs.length) return id;
      const fresh = nbs.filter(v => !seen.has(v));
      if (!fresh.length) return null; // 순환선
      const nx = fresh.length === 1 ? fresh[0] : fresh.sort((u, v) => depth(id, v) - depth(id, u))[0];
      prevId = id; id = nx;
    }
    return null;
  }
  const L6_LOOP = new Set(['응암', '역촌', '불광', '독바위', '연신내', '구산']);
  // 급행·직통 열차가 있지만 정차역 자료를 넣지 않은 노선
  const HAS_EXPRESS = ['L1', 'L4', 'SU', 'GJ', 'GC', 'AR'];
  function name(id, line) { const s = ST[id]; return (line && s.names[line]) || s.name; }

  // 경로 → 만화 입력용 구간
  function toLegs(legs) {
    return legs.map(leg => {
      const L = leg.line, st = leg.stations;
      const board = st[0], off = st[st.length - 1], next = st[1];
      const n = st.length - 1;
      const hints = [], warns = [];
      const ex = EXPRESS[L];
      const exOk = ex && ex.includes(name(board, L)) && ex.includes(name(off, L));
      if (exOk) {
        const en = st.slice(1).filter(x => ex.includes(name(x, L))).length;
        hints.push(`일반열차는 ${n}번째, 급행은 ${en}번째 역에서 하차`);
      } else if (HAS_EXPRESS.includes(L) && n >= 2) hints.push(`일반열차로 ${n}번째 역에서 하차 (급행·직통은 건너뛰는 역이 있어요)`);
      else hints.push(`${n}번째 역에서 하차`);
      // 지나가는 갈림길 경고
      for (let i = 0; i < st.length - 1; i++) {
        const here = st[i], go = st[i + 1], came = st[i - 1];
        const nbs = [...(ADJ[key(L, here)] || [])].filter(x => x !== go && x !== came);
        if (i > 0 && nbs.length) {
          // 타고 온 쪽에서 그 갈래로도 열차가 이어질 때만 경고한다
          nbs.filter(other => !changeSet.has(`${L}|${here}|${came}|${other}`)).forEach(other => {
            const end = branchEnd(L, here, other);
            if (end) { hints.push(`${name(here, L)}에서 갈라져요: ${name(end, L)}행은 타지 마세요`); warns.push(`${name(end, L)}행은 타지 마세요`); }
          });
        }
      }
      if (ex && !exOk) {
        // 급행이 서지 않는 역에서 타거나 내리면 급행을 타면 지나쳐 버린다 → 만화·문자·요약 모두 빨간 경고
        const skip = [board, off].filter(x => !ex.includes(name(x, L))).map(x => name(x, L) + '역');
        hints.push('일반열차를 타세요 (급행은 안 서요)');
        warns.unshift(`일반열차만 타세요. 급행은 ${skip.join('·')}에 서지 않아요.`);
      }
      const prev = n >= 2 ? name(st[st.length - 2], L) : '';
      let prevEx = '', nextEx = '';
      if (exOk) { const ne = name(st.slice(1).find(x => ex.includes(name(x, L))), L); if (ne !== name(next, L)) nextEx = ne; }
      if (exOk) { const exs = st.slice(0, -1).filter(x => ex.includes(name(x, L))); const pe = name(exs[exs.length - 1], L); if (pe !== prev && pe !== name(board, L)) prevEx = pe; }
      const after = [];
      const end = terminus(L, st[st.length - 2], off, after);
      const endName = end ? name(end, L) : '';
      let dir = name(next, L);
      const ahead = [...st.slice(2), ...after.slice(1)].map(x => name(x, L));
      const near = ahead.find(nm => HUBS.has(nm) && nm !== dir) || ''; // 가는 방향의 가까운 큰 역
      // 행선지(만화·문자에 쓰는 방면): 종점, 낯선 종점이면 큰 역도. 순환선은 종점이 없어 가는 방향에서 가장 가까운 큰 역(다음 역 제외)
      let dest = [endName || near].filter(Boolean);
      if (endName && endName !== dir) {
        // 낯선 종점이면 가는 방향에서 가장 가까운 큰 역을 하나 끼운다 (예: 망월사·의정부·연천)
        let hub = '';
        if (!KNOWN_END.has(endName)) {
          hub = ahead.find(nm => HUBS.has(nm) && nm !== endName) || '';
        }
        if (hub) dest = [hub, endName];
        dir = hub ? `${dir}·${hub}·${endName}` : `${dir}·${endName}`;
      }
      // 6호선 서쪽 끝은 한 방향으로 도는 고리(응암순환)라, 고리 밖에서 타면 행선지는 응암
      if (L === 'L6' && (!endName || L6_LOOP.has(name(off, L))) && !L6_LOOP.has(name(board, L))) dest = ['응암'];
      return { line: L, busNo: '', dir, dest, next: name(next, L), nextEx, prev, prevEx, off: name(off, L), count: n, hint: hints.join(' · '), warn: warns.join(' · '), auto: true };
    });
  }

  // 검색용 역 목록 (같은 이름이 둘이면 노선을 붙인다)
  const byName = {};
  Object.values(ST).forEach(s => { (byName[s.name] ||= []).push(s); });
  const LABELS = [];
  Object.entries(byName).forEach(([n, list]) => {
    list.forEach(s => {
      const label = list.length > 1 ? `${n} (${[...s.lines].map(l => LINE_BY_ID[l].name).join('·')})` : n;
      s.label = label; LABELS.push(label);
    });
  });
  LABELS.sort((a, b) => a.localeCompare(b, 'ko'));
  // 역 이름과 다르게 흔히 부르는 이름 (띄어쓰기는 없어도 된다)
  const ALIAS = { '일산 킨텍스': '킨텍스' };
  const squash = s => (s || '').replace(/\s+/g, '').replace(/역$/, '');
  const aliasHits = text => { const q = squash(text); return q.length < 3 ? [] : Object.entries(ALIAS).filter(([a]) => squash(a).startsWith(q)).map(([, n]) => n); };
  function lookup(text) {
    const alias = Object.keys(ALIAS).find(a => squash(a) === squash(text));
    if (alias) return lookup(ALIAS[alias]);
    const t = (text || '').trim().replace(/역$/, '');
    const exact = Object.values(ST).filter(s => s.label === text?.trim() || s.label === t);
    if (exact.length === 1) return exact[0];
    const same = byName[t] || [];
    if (same.length === 1) return same[0];
    return same.length > 1 ? { ambiguous: same } : null;
  }

  // 한 노선 안에서 두 역 사이 역 목록을 구해 '탄 다음 역'과 '내리기 직전 역'을 알려 준다
  function lineStops(line, aName, bName) {
    const idOn = n => { const t = (n || '').trim().replace(/역$/, ''); return Object.values(ST).find(s => s.lines.has(line) && (s.names[line] === t || s.name === t))?.id; };
    const a = idOn(aName), b = idOn(bName);
    if (!a || !b || a === b) return null;
    const prevOf = new Map([[a, null]]); const q = [a];
    while (q.length) { const x = q.shift(); if (x === b) break; for (const nb of ADJ[key(line, x)] || []) if (!prevOf.has(nb)) { prevOf.set(nb, x); q.push(nb); } }
    if (!prevOf.has(b)) return null;
    const st = []; for (let x = b; x; x = prevOf.get(x)) st.unshift(x);
    const leg = toLegs([{ line, stations: st }])[0];
    return { next: leg.next, nextEx: leg.nextEx, prev: leg.prev, prevEx: leg.prevEx, count: st.length - 1 };
  }
  window.ROUTER = { find, toLegs, lookup, aliasHits, lineStops, LABELS, ST, HUBS, name, ADJ, changeSet, key, parse, COST: { STOP, TRANSFER, SAME_LINE_CHANGE, STOP_BY_LINE } };
})();
