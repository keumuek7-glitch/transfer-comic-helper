/* 폴더폰용: 그림 없이 한 장에 한 단계만, 화면을 꽉 채우는 큰 글씨 (세로 4 : 가로 3) + 짧은 글자 문자 */
const BIG_W = 600, BIG_H = 800;
const BIG_RED = '#d0021b';

function bigDir(d, lineId, isBus) { // '다음 역·(큰 역)·종점' → 다음 역을 뺀 '큰 역·종점' (예: 동천·신사 → 신사)
  const parts = (d || '').replace(/\s*방면$/, '').split('·').filter(Boolean);
  if (!parts.length) return '';
  return dirPhrase((parts.length >= 2 ? parts.slice(1) : parts).join('·'), lineId, isBus);
}
// 역 이름 줄. 외국어면 동그라미 역번호를 앞에 붙이고 아래 줄에 로마자
function bigStation(name, lineId, max, tmpl) {
  const t = stBadge(name, lineId), r = stRoman(name, lineId);
  const rows = isLong(name) && !tmpl ? splitLong(t).split('\n') : [tmpl ? M(tmpl, { x: t }) : t];
  return [...rows.map(x => ({ t: x, max })), ...(r ? splitLong(r).split('\n').map(x => ({ t: x, c: '#444', max: 56 })) : [])];
}

function buildBigCards(way, key) {
  const legs = way.legs.filter(l => l.off);
  if (!legs.length || !way.start) return [];
  const label = M(key === 'go' ? '갈 때' : '올 때');
  const ko = I18N.msg === 'ko';
  const last = legs[legs.length - 1];
  const time = wayTime(way);
  const cards = [];
  cards.push({
    lines: [
      ...bigStation(bare(way.start), legs[0].line, 150),
      { t: '▼', c: '#888', max: 70 },
      ...bigStation(bare(last.off), last.line, 150),
      { t: legs.length > 1 ? xferWord(legs.length - 1) : M('한 번에 가요'), c: BIG_RED, max: 90 },
      ...(time ? [{ t: M('총 약 {n}분', { n: time.total }), max: 90 }] : []),
    ],
  });
  legs.forEach((leg, i) => {
    const L = LINE_BY_ID[leg.line];
    if (L.bus) {
      // 버스는 두 장: ① 타는 정류장 → 탄 다음 정류장 ② 내리기 직전 정류장 → 내리는 정류장 (숫자 '몇 번째'는 버스 번호처럼 읽혀 뺌)
      const sh = window.BUS ? BUS.shortStop : (x => x);
      const name = M('{n}번 버스', { n: leg.busNo || '' });
      const a = [{ t: name, c: L.text, max: 170 }];
      if (L.colorName) a.push({ t: colorName(L), c: L.text, max: 110, bg: L.color });
      a.push({ t: M('{x}에서', { x: sh(leg.board || '') }), max: 100 }, { t: M(i === 0 ? '타요' : '갈아타요'), max: 100 });
      if (leg.next && leg.next !== leg.off) a.push({ t: M('다음 정류장'), c: '#888', max: 70 }, { t: sh(leg.next), max: 90 });
      cards.push({ lines: a, bar: L.color });
      const b = [{ t: name, c: L.text, max: 150 }];
      if (leg.prev && leg.next !== leg.off) b.push({ t: M('내리기 직전 정류장'), c: '#888', max: 70 }, { t: sh(leg.prev), max: 100 }, { t: '▼', c: '#888', max: 60 });
      b.push({ t: M('{x}에서', { x: sh(leg.off) }), max: 110 }, { t: M('내려요'), c: BIG_RED, max: 120 });
      // 다음이 지하철이면 내려서 역까지 걷는 길을 이 카드에(지하철 카드 전에)
      const nx = legs[i + 1];
      if (nx && !LINE_BY_ID[nx.line].bus && nx.walkIn) {
        if (ko) b.push({ t: nx.walkIn.replace(/^내려서 /, '').replace(/ 약 /, ' ').replace(/ 걸어요$/, ''), c: '#888', max: 70 }, { t: '걸어가요', c: '#888', max: 70 });
        else b.push({ t: sentence(nx.walkIn, nx.line), c: '#888', max: 56 });
      }
      cards.push({ lines: b, bar: L.color });
      return;
    }
    const lines = [{ t: lineName(L), c: L.text, max: 170 }];
    if (L.colorName) lines.push({ t: colorName(L), c: L.text, max: 110, bg: L.color });
    if (leg.board && i > 0 && legs[i - 1] && LINE_BY_ID[legs[i - 1].line].bus) lines.push(...bigStation(bare(leg.board), leg.line, 100, ko ? '' : '{x}에서'));
    if (ko && leg.board && i > 0 && legs[i - 1] && LINE_BY_ID[legs[i - 1].line].bus) lines[lines.length - 1].t += '역에서';
    lines.push({ t: M(i === 0 ? '타요' : '갈아타요'), max: 100 });
    if (leg.auto && /^일반열차만/.test(leg.warn || '')) lines.push({ t: M('급행 말고 일반열차'), c: BIG_RED, max: 90 });
    if (leg.dir) lines.push({ t: bigDir(leg.dir, leg.line), max: ko ? 100 : 70 });
    lines.push(...bigStation(bare(leg.off), leg.line, 110, '{x}에서'));
    lines.push({ t: M('내려요'), c: BIG_RED, max: 110 });
    cards.push({ lines, bar: L.color });
  });
  const lastBus = LINE_BY_ID[last.line].bus;
  const exit = way.exit ? M('{n}번 출구', { n: way.exit.replace(/번\s*출구$|번$/, '') }) : '';
  cards.push({
    lines: [
      ...(lastBus ? [{ t: last.off, max: 150 }] : ko ? [{ t: withYeok(bare(last.off)), max: 150 }] : bigStation(bare(last.off), last.line, 150)),
      { t: M('도착!'), c: BIG_RED, max: 150 },
      ...(way.walkEnd ? [{ t: sentence(way.walkEnd, last.line), c: BIG_RED, max: 80 }] : []),
      ...(exit ? [{ t: exit, c: BIG_RED, max: 130 }, { t: M('로 나가요'), max: 110 }]
        : ko ? [{ t: '나가는 곳', max: 120 }, { t: '따라 나가요', max: 110 }]
          : [{ t: M('"나가는 곳" 따라 나가요'), max: 80 }]),
    ],
  });
  cards.forEach((c, k) => { c.head = `${label} ${k + 1}/${cards.length}`; c.way = key; c.num = k + 1; });
  return cards;
}
// 외국어의 긴 줄은 글씨가 너무 작아지지 않게 두세 줄로 나눈다
function wrapBigLines(g, lines, maxW) {
  if (I18N.msg === 'ko') return lines;
  return lines.flatMap(l => {
    g.font = `900 56px ${FONT}`;
    if (textW(g, l.t) <= maxW) return [l];
    const words = l.t.split(I18N.msg === 'en' ? /( )/ : /(⟦[^⟧]*⟧[가-힣A-Za-z0-9.\-]*|[가-힣]+| |[\u3040-\u30ff\u3400-\u9fff\u3000-\u303f\uff00-\uffef])/).filter(Boolean);
    const rows = [''];
    for (const w of words) {
      if (rows[rows.length - 1] && textW(g, rows[rows.length - 1] + w) > maxW) rows.push(w.trim());
      else rows[rows.length - 1] += w;
    }
    return rows.filter(t => t.trim()).map(t => ({ ...l, t: t.trim(), max: Math.min(l.max || 140, 64) }));
  });
}

function drawBigCard(canvas, card) {
  canvas.width = BIG_W; canvas.height = BIG_H;
  const g = canvas.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, BIG_W, BIG_H);
  // 맨 위: 몇 번째 장인지 (갈 때 2/5)
  const headH = 84;
  g.fillStyle = card.way === 'back' ? '#d1553c' : '#2f6fd6';
  g.fillRect(0, 0, BIG_W, headH);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 58px ${FONT}`;
  g.fillText(card.head, BIG_W / 2, headH / 2 + 2);
  if (card.bar) { g.fillStyle = card.bar; g.fillRect(0, headH, BIG_W, 18); }
  const top = headH + (card.bar ? 18 : 0) + 10, bottom = BIG_H - 14, padX = 22;
  const maxW = BIG_W - padX * 2;
  // 줄마다 가로를 꽉 채우는 크기, 전체 높이가 넘치면 같이 줄인다
  const rows = wrapBigLines(g, card.lines, maxW);
  const sizes = rows.map(l => {
    g.font = `900 100px ${FONT}`;
    const w = textW(g, l.t) || 1;
    return Math.min(l.max || 140, Math.floor(100 * (maxW - (l.bg ? 40 : 0)) / w));
  });
  const gap = 1.18;
  let total = sizes.reduce((a, s) => a + s * gap, 0);
  const scale = Math.min(1, (bottom - top) / total);
  const fs = sizes.map(s => Math.floor(s * scale));
  total = fs.reduce((a, s) => a + s * gap, 0);
  let y = top + ((bottom - top) - total) / 2;
  rows.forEach((l, i) => {
    const s = fs[i], cy = y + s * gap / 2;
    g.font = `900 ${s}px ${FONT}`;
    if (l.bg) { // 노선 색 이름은 그 색 띠 위에 흰 글씨
      const w = textW(g, l.t) + 40;
      g.fillStyle = l.bg; roundRectPath(g, (BIG_W - w) / 2, cy - s * 0.58, w, s * 1.12, 18); g.fill();
      g.fillStyle = '#fff';
    } else g.fillStyle = l.c || '#111';
    drawText(g, l.t, BIG_W / 2, cy + s * 0.04);
    y += s * gap;
  });
  g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(3, 3, BIG_W - 6, BIG_H - 6);
}
function roundRectPath(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

// 짧은 글자 문자 (폴더폰에서도 글씨 크기는 휴대폰 설정대로 보임)
function bigSmsText(way, key) {
  const legs = way.legs.filter(l => l.off);
  if (!legs.length || !way.start) return '';
  // 외국어 문자는 폴더폰 카드와 같은 내용을 글로 적는다
  if (I18N.msg !== 'ko') return buildBigCards(way, key).map(c => plainText(`[${c.head}] ` + c.lines.filter(l => l.t !== '▼').map(l => l.t).join(' / '))).join('\n');
  const last = legs[legs.length - 1];
  const time = wayTime(way);
  const out = [`[${key === 'go' ? '갈 때' : '올 때'}] ${bare(way.start)} → ${bare(last.off)}`];
  if (time) out.push(`총 약 ${time.total}분 (${timeParts(time).join(' · ')}, 기다리는 시간 빼고 어림)`);
  legs.forEach((leg, i) => {
    const m = time ? time.per[way.legs.indexOf(leg)] : 0;
    const L = LINE_BY_ID[leg.line];
    const color = L.colorName ? `(${L.colorName})` : '';
    const d = leg.dir ? ` ${bigDir(leg.dir)}.` : '';
    // 버스는 '간선버스'만으로는 어느 버스인지 몰라서 번호를 쓰고, 타는 정류장도 적는다(사용자 요청 12-08)
    const ride = L.bus ? `${leg.busNo ? leg.busNo + '번 ' : ''}버스${color}` : `${L.name}${color}`;
    const at = L.bus && leg.board ? `${leg.board} 정류장에서 ` : i === 0 ? bare(way.start) + '에서 ' : '';
    const offName = L.bus ? leg.off : bare(leg.off);
    out.push(`${i + 1}. ${at}${ride}${i === 0 ? ' 타요' : euro(L.colorName || (L.bus ? '버스' : L.name)) + ' 갈아타요'}.${d} ${offName}에서 내려요.${m ? ` (약 ${m}분)` : ''}${!L.bus && leg.auto && leg.warn ? ' ' + leg.warn : ''}`);
  });
  out.push(way.exit ? `${way.exit.replace(/번\s*출구$|번$/, '')}번 출구로 나가요.` : '"나가는 곳" 따라 나가요.');
  return out.join('\n');
}
