// 만화 한 컷을 캔버스에 그린다. 그림은 미리 정한 장면(승강장, 환승 통로, 출구, 버스 정류장, 경로 한눈에)
// 위에 역 이름, 노선색, 안내 글자를 자동으로 넣는다.
const W = 1200, H = 900;
let FONT = '"Noto Sans KR", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const INK = '#2a2a2a';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function poly(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
}
function fillStroke(ctx, fill, lw = 3, stroke = INK) {
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (lw) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function limb(ctx, pts, width, color) {
  ctx.save();
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.strokeStyle = INK; ctx.lineWidth = width + 6; ctx.stroke();
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  ctx.restore();
}
function circle(ctx, x, y, r, fill, lw = 3) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); fillStroke(ctx, fill, lw);
}
function ellipse(ctx, x, y, rx, ry, fill, lw = 3, rot = 0) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); fillStroke(ctx, fill, lw);
}
function lerp(a, b, t) { return a + (b - a) * t; }
function shade(hex, amt) { // amt -1..1
  const n = parseInt(hex.slice(1), 16);
  let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  const f = v => Math.max(0, Math.min(255, Math.round(amt < 0 ? v * (1 + amt) : v + (255 - v) * amt)));
  return '#' + [f(r), f(g), f(b)].map(v => v.toString(16).padStart(2, '0')).join('');
}
function isLight(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 170;
}

/* ---------- 사람 ---------- */
const SKIN = '#f4cfae';

// 역무원: 발 위치 (x,y), 크기 s, dir=1 이면 오른쪽으로 손짓
function drawAttendant(ctx, x, y, s, dir = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * dir, s);
  ctx.lineJoin = 'round';
  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, 0, 70, 12, 0, 0, Math.PI * 2); ctx.fill();
  // 다리
  limb(ctx, [[-20, -150], [-22, -18]], 20, SKIN);
  limb(ctx, [[20, -150], [22, -18]], 20, SKIN);
  ellipse(ctx, -26, -10, 22, 11, '#1f2a44');
  ellipse(ctx, 26, -10, 22, 11, '#1f2a44');
  // 치마
  poly(ctx, [[-50, -265], [50, -265], [62, -140], [-62, -140]]); fillStroke(ctx, '#2b3a5c');
  // 왼팔(내려진 팔)
  limb(ctx, [[-58, -370], [-72, -300], [-60, -250]], 26, '#ffffff');
  circle(ctx, -58, -244, 13, SKIN);
  // 몸통 셔츠
  rr(ctx, -62, -395, 124, 140, 26); fillStroke(ctx, '#ffffff');
  // 조끼
  poly(ctx, [[-60, -380], [-14, -380], [0, -330], [14, -380], [60, -380], [56, -258], [-56, -258]]);
  fillStroke(ctx, '#2b3a5c');
  // 단추와 명찰
  circle(ctx, 0, -310, 4, '#d8d8d8', 1.5); circle(ctx, 0, -285, 4, '#d8d8d8', 1.5);
  rr(ctx, 22, -350, 26, 8, 2); fillStroke(ctx, '#d8b04a', 1.5);
  // 손짓하는 팔
  limb(ctx, [[54, -372], [96, -322], [148, -346]], 26, '#ffffff');
  // 손바닥
  ctx.save(); ctx.translate(160, -354); ctx.rotate(-0.5);
  ellipse(ctx, 0, 0, 20, 13, SKIN);
  ctx.restore();
  // 목, 깃
  rr(ctx, -12, -412, 24, 24, 6); fillStroke(ctx, SKIN, 3);
  poly(ctx, [[-16, -392], [0, -372], [-6, -398]]); fillStroke(ctx, '#ffffff', 2);
  poly(ctx, [[16, -392], [0, -372], [6, -398]]); fillStroke(ctx, '#ffffff', 2);
  // 머리 뒤 쪽머리
  circle(ctx, -44, -440, 20, '#5a3a22');
  // 얼굴
  circle(ctx, 0, -450, 50, SKIN);
  // 머리카락
  ctx.beginPath();
  ctx.moveTo(-52, -440);
  ctx.bezierCurveTo(-60, -520, 60, -525, 52, -440);
  ctx.bezierCurveTo(40, -480, 0, -488, -18, -470);
  ctx.bezierCurveTo(-30, -470, -44, -460, -52, -440);
  ctx.closePath(); fillStroke(ctx, '#5a3a22');
  // 눈, 입, 볼
  ellipse(ctx, -17, -448, 5, 7, INK, 0); ellipse(ctx, 19, -448, 5, 7, INK, 0);
  ctx.fillStyle = 'rgba(240,130,130,0.45)';
  ctx.beginPath(); ctx.arc(-30, -428, 9, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(32, -428, 9, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-14, -425); ctx.quadraticCurveTo(2, -405, 18, -425); ctx.closePath();
  fillStroke(ctx, '#c9544f', 2.5);
  ctx.restore();
}

// 어르신: 발 위치 (x,y), 크기 s, dir=-1 이면 왼쪽을 향해 걷는다
function drawElder(ctx, x, y, s, dir = -1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s * -dir, s);
  ctx.lineJoin = 'round';
  ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, 0, 80, 12, 0, 0, Math.PI * 2); ctx.fill();
  // 가방(뒤)
  rr(ctx, 28, -390, 70, 150, 22); fillStroke(ctx, '#7a5636');
  rr(ctx, 50, -320, 42, 50, 10); fillStroke(ctx, '#6a4a2e', 2.5);
  // 다리 (걷는 자세)
  limb(ctx, [[-14, -200], [-30, -110], [-52, -22]], 34, '#6b4a32');
  limb(ctx, [[16, -200], [26, -110], [40, -22]], 34, '#6b4a32');
  ellipse(ctx, -60, -12, 30, 13, '#3d2b1f');
  ellipse(ctx, 48, -12, 30, 13, '#3d2b1f');
  // 몸통 스웨터
  rr(ctx, -64, -385, 128, 195, 30); fillStroke(ctx, '#6f9a5e');
  // 셔츠 깃
  poly(ctx, [[-26, -385], [0, -340], [26, -385]]); fillStroke(ctx, '#efe6cf', 2.5);
  // 가방끈
  limb(ctx, [[-36, -382], [-40, -250]], 8, '#6a4a2e');
  limb(ctx, [[36, -382], [40, -250]], 8, '#6a4a2e');
  // 팔: 가방끈을 잡은 손
  limb(ctx, [[-58, -370], [-74, -310], [-44, -300]], 26, '#6f9a5e');
  limb(ctx, [[58, -370], [74, -310], [44, -300]], 26, '#6f9a5e');
  circle(ctx, -40, -300, 13, SKIN); circle(ctx, 40, -300, 13, SKIN);
  // 목
  rr(ctx, -12, -405, 24, 22, 6); fillStroke(ctx, SKIN, 3);
  // 귀
  ellipse(ctx, -46, -440, 9, 13, SKIN); ellipse(ctx, 46, -440, 9, 13, SKIN);
  // 얼굴
  circle(ctx, 0, -442, 46, SKIN);
  // 흰머리 옆머리
  ellipse(ctx, -40, -458, 12, 18, '#e2e2e2', 2.5); ellipse(ctx, 40, -458, 12, 18, '#e2e2e2', 2.5);
  // 모자
  ctx.beginPath(); ctx.moveTo(-52, -462); ctx.bezierCurveTo(-56, -525, 56, -525, 52, -462); ctx.closePath();
  fillStroke(ctx, '#8b6f55');
  ctx.beginPath(); ctx.moveTo(-62, -462); ctx.quadraticCurveTo(0, -482, 62, -462); ctx.quadraticCurveTo(0, -448, -62, -462); ctx.closePath();
  fillStroke(ctx, '#7a5f47');
  // 눈썹, 웃는 눈
  ctx.strokeStyle = '#9a9a9a'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-26, -458); ctx.lineTo(-10, -456); ctx.moveTo(10, -456); ctx.lineTo(26, -458); ctx.stroke();
  ctx.strokeStyle = INK; ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(-18, -442, 7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  ctx.beginPath(); ctx.arc(18, -442, 7, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
  // 주름, 입
  ctx.lineWidth = 2; ctx.strokeStyle = '#c69a7a';
  ctx.beginPath(); ctx.moveTo(-34, -436); ctx.lineTo(-28, -432); ctx.moveTo(34, -436); ctx.lineTo(28, -432); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-16, -420); ctx.quadraticCurveTo(0, -402, 16, -420); ctx.closePath();
  fillStroke(ctx, '#b94a45', 2.5);
  ctx.restore();
}

/* ---------- 배경 장면 ---------- */
function bgWall(ctx, top = '#f6f2ea', bottom = '#e9e3d6') {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, top); g.addColorStop(1, bottom);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}
function ceilingLights(ctx, vpX, vpY) {
  ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#c9c4b8'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const t = i / 4;
    const y = lerp(40, vpY - 90, t * t * 0.9 + t * 0.1);
    const w = lerp(260, 50, t);
    rr(ctx, vpX + 120 - w / 2 + (1 - t) * 80, y + 150, w, lerp(18, 6, t), 4); ctx.fill(); ctx.stroke();
  }
}
function tiledFloor(ctx, vpX, vpY, top, color = '#d9d9d9', line = '#bdbdbd') {
  ctx.fillStyle = color; ctx.fillRect(0, top, W, H - top);
  ctx.strokeStyle = line; ctx.lineWidth = 2;
  for (let i = -12; i <= 24; i++) {
    const bx = i * 110;
    ctx.beginPath(); ctx.moveTo(vpX + (bx - vpX) * ((top - vpY) / (H - vpY)), top); ctx.lineTo(bx, H); ctx.stroke();
  }
  for (let k = 1; k < 8; k++) {
    const y = top + (H - top) * Math.pow(k / 8, 1.6);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
}

// 역 이름 표지판 (가로)
function stationSign(ctx, x, y, w, h, name, line) {
  const long = isLong(name);
  if (long) { x -= 220; w += 220; if (I18N.msg !== 'ko') h += 60; else h += 30; }
  ctx.save();
  // 매다는 줄
  ctx.strokeStyle = '#555'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(x + w * 0.2, y - 60); ctx.lineTo(x + w * 0.2, y); ctx.moveTo(x + w * 0.8, y - 60); ctx.lineTo(x + w * 0.8, y); ctx.stroke();
  rr(ctx, x, y, w, h, 10); fillStroke(ctx, '#2f3438', 4);
  const bandW = Math.min(150, w * 0.32);
  rr(ctx, x + w - bandW - 8, y + 8, bandW, h - 16, 6); fillStroke(ctx, line.color, 0);
  badge(ctx, x + w - bandW / 2 - 8, y + h / 2, h * 0.34, line);
  ctx.fillStyle = '#ffffff';
  const tx = x + (w - bandW - 8) / 2, tw = w - bandW - 40;
  const roman = stRoman(name, line.id);
  if (long) drawStack(ctx, [{ t: stBadge(name, line.id), size: 60, color: '#fff' }, ...(roman ? roman.split('\n').map((t, i) => ({ t, size: i === 0 && roman.includes('\n') ? 40 : 36, color: '#fff' })) : [])], tx, y + 8, tw, h - 16);
  else if (I18N.msg === 'ko') fitText(ctx, name, tx, y + h / 2 + 2, tw, h * 0.62, '900');
  else {
    const two = roman.includes('\n');
    fitText(ctx, stBadge(name, line.id), tx, y + (two ? 42 : roman ? 44 : h / 2), tw, two ? 60 : 66, '900');
    if (roman) fitRoman(ctx, roman, tx, y + (two ? 104 : 112), tw, two ? 42 : 50);
  }
  ctx.restore();
}
// 노선 동그라미 표시
function badge(ctx, cx, cy, r, line) {
  ctx.save();
  circle(ctx, cx, cy, r, line.color, 3);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r - 4, 0, 7); ctx.stroke();
  ctx.fillStyle = isLight(line.color) ? '#222' : '#fff';
  const label = line.bus ? M('버스') : line.short;
  fitText(ctx, label, cx, cy + 1, r * 1.6, label.length > 2 ? r * 0.62 : r * 1.05, '900');
  ctx.restore();
}
function fitText(ctx, text, cx, cy, maxW, size, weight = '700') {
  let s = size;
  do { ctx.font = `${weight} ${s}px ${FONT}`; s -= 2; } while (textW(ctx, text) > maxW && s > 10);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  drawText(ctx, text, cx, cy);
}
// 로마자 병기: 긴 이름은 글자를 줄이기 전에 두 줄로 나눈다. cy 는 첫 줄 가운데
function fitRoman(ctx, text, cx, cy, maxW, size, weight = '700') {
  if (text.includes('\n')) { // 일본어: 한자 줄 + 가타카나 줄
    text.split('\n').forEach((t, i) => fitText(ctx, t, cx, cy + i * size * 1.08, maxW, size, weight));
    return;
  }
  ctx.font = `${weight} ${size}px ${FONT}`;
  const words = text.split(' ');
  if (words.length < 2 || ctx.measureText(text).width <= maxW) { fitText(ctx, text, cx, cy, maxW, size, weight); return; }
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const two = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const wide = Math.max(...two.map(t => ctx.measureText(t).width));
    if (!best || wide < best.wide) best = { two, wide };
  }
  const s = Math.min(size, Math.floor(size * maxW / best.wide));
  best.two.forEach((t, i) => fitText(ctx, t, cx, cy + i * s * 1.05, maxW, s, weight));
}
// 세로 기둥 표지
function pillar(ctx, x, top, bottom, w, line, text) {
  rr(ctx, x, top, w, bottom - top, 8); fillStroke(ctx, line.color, 4);
  rr(ctx, x + 10, top + 30, w - 20, Math.min(300, bottom - top - 60), 6); fillStroke(ctx, '#2f3438', 3);
  ctx.fillStyle = '#fff';
  const chars = [...text.replace(/역$/, '')].slice(0, 6);
  const step = Math.min(56, (Math.min(300, bottom - top - 60) - 30) / chars.length);
  chars.forEach((ch, i) => fitText(ctx, ch, x + w / 2, top + 60 + i * step, w - 30, step * 0.9, '700'));
}

function sceneTrainPlatform(ctx, d) {
  const line = d.line;
  bgWall(ctx);
  const vpX = 830, vpY = 520;
  ceilingLights(ctx, vpX, vpY);
  // 먼 벽
  ctx.fillStyle = '#dfe9f2'; ctx.fillRect(760, 430, 440, 140);
  ctx.strokeStyle = '#b8c4cf'; ctx.lineWidth = 3; ctx.strokeRect(760, 430, 440, 140);
  tiledFloor(ctx, vpX, vpY, 570);
  // 열차 (원근)
  const X = t => lerp(-40, 790, t), TOP = t => lerp(290, 455, t), BOT = t => lerp(900, 610, t);
  poly(ctx, [[X(0), TOP(0)], [X(1), TOP(1)], [X(1), BOT(1)], [X(0), BOT(0)]]); fillStroke(ctx, '#e9ecef', 4);
  const band = (a, b, color) => {
    poly(ctx, [[X(0), lerp(TOP(0), BOT(0), a)], [X(1), lerp(TOP(1), BOT(1), a)], [X(1), lerp(TOP(1), BOT(1), b)], [X(0), lerp(TOP(0), BOT(0), b)]]);
    fillStroke(ctx, color, 0);
  };
  band(0.08, 0.12, line.color);
  band(0.60, 0.68, line.color);
  // 창문과 문
  const segs = [0.02, 0.18, 0.34, 0.48, 0.6, 0.71, 0.8, 0.88, 0.95];
  segs.forEach((t, i) => {
    const t2 = t + (segs[i + 1] ? (segs[i + 1] - t) * 0.6 : 0.03);
    const door = i % 2 === 1;
    const a = door ? 0.18 : 0.2, b = door ? 0.95 : 0.52;
    poly(ctx, [[X(t), lerp(TOP(t), BOT(t), a)], [X(t2), lerp(TOP(t2), BOT(t2), a)], [X(t2), lerp(TOP(t2), BOT(t2), b)], [X(t), lerp(TOP(t), BOT(t), b)]]);
    fillStroke(ctx, door ? '#cfd4da' : '#55606b', 3);
    if (door) {
      const tm = (t + t2) / 2, wa = 0.24, wb = 0.5;
      [[t + (tm - t) * 0.2, tm - (tm - t) * 0.2], [tm + (t2 - tm) * 0.2, t2 - (t2 - tm) * 0.2]].forEach(([p, q]) => {
        poly(ctx, [[X(p), lerp(TOP(p), BOT(p), wa)], [X(q), lerp(TOP(q), BOT(q), wa)], [X(q), lerp(TOP(q), BOT(q), wb)], [X(p), lerp(TOP(p), BOT(p), wb)]]);
        fillStroke(ctx, '#55606b', 2);
      });
    }
  });
  // 노란 안전선
  poly(ctx, [[X(0) + 40, 900], [X(1) + 18, BOT(1) + 6], [X(1) + 30, BOT(1) + 6], [X(0) + 130, 900]]);
  fillStroke(ctx, '#e8b63a', 0);
  // 표지판과 기둥
  const fl = I18N.msg !== 'ko'; // 외국어는 로마자 두 줄이 들어가게 이름판을 키운다
  stationSign(ctx, 640, 300, 540, fl ? 180 : 130, d.station, line);
  pillar(ctx, 1090, 470, 760, 84, line, d.station);
  drawElder(ctx, 900, fl ? 900 : 865, fl ? 0.78 : 0.82, -1); // 모자가 역 이름판을 가리지 않는 높이
  drawAttendant(ctx, 360, 880, 1.0, 1);
}

function sceneTransfer(ctx, d) {
  const line = d.line;
  bgWall(ctx, '#f5efe2', '#e6dcc8');
  const vpX = 600, vpY = 470;
  // 복도 벽 타일
  ctx.strokeStyle = '#d5cbb6'; ctx.lineWidth = 2;
  for (let i = 0; i < 10; i++) {
    const x = i * 60; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (vpX - x) * 0.6, vpY - 60); ctx.stroke();
    const x2 = W - i * 60; ctx.beginPath(); ctx.moveTo(x2, 0); ctx.lineTo(x2 + (vpX - x2) * 0.6, vpY - 60); ctx.stroke();
  }
  // 노선색 띠
  ctx.strokeStyle = line.color; ctx.lineWidth = 16;
  ctx.beginPath(); ctx.moveTo(0, 210); ctx.lineTo(380, 380); ctx.moveTo(W, 210); ctx.lineTo(820, 380); ctx.stroke();
  // 안쪽 벽
  ctx.fillStyle = '#efe6d3'; ctx.fillRect(380, 360, 440, 170);
  ctx.strokeStyle = '#cbbfa6'; ctx.lineWidth = 3; ctx.strokeRect(380, 360, 440, 170);
  tiledFloor(ctx, vpX, vpY, 530, '#e2dccd', '#c9c0ac');
  // 에스컬레이터
  const esc = (x0) => {
    poly(ctx, [[x0, 820], [x0 + 70, 520], [x0 + 150, 520], [x0 + 200, 820]]); fillStroke(ctx, '#9aa1a8', 4);
    for (let k = 0; k < 7; k++) {
      const y = lerp(800, 540, k / 7);
      ctx.strokeStyle = '#6d747b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(lerp(x0 + 10, x0 + 72, k / 7), y); ctx.lineTo(lerp(x0 + 190, x0 + 148, k / 7), y); ctx.stroke();
    }
    limb(ctx, [[x0 - 10, 830], [x0 + 60, 510]], 22, '#3b3f44');
    limb(ctx, [[x0 + 210, 830], [x0 + 160, 510]], 22, '#3b3f44');
  };
  esc(70);
  // 갈아타는 곳 안내판 (역 안 표지판처럼: 노선 동그라미, 노선 이름, 방면, 화살표)
  transferSign(ctx, 280, 300, 880, 160, line, d.dir);
  // 벽 안내판(세로)
  rr(ctx, 1110, 470, 70, 210, 8); fillStroke(ctx, '#2f3438', 3);
  badge(ctx, 1145, 520, 26, line);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(1128, 620); ctx.lineTo(1162, 620); ctx.moveTo(1150, 606); ctx.lineTo(1164, 620); ctx.lineTo(1150, 634); ctx.stroke();
  drawAttendant(ctx, 620, 745, 0.55, -1);
  drawElder(ctx, 860, 750, 0.55, -1);
}

function transferSign(ctx, x, y, w, h, line, dir) {
  ctx.save();
  ctx.strokeStyle = '#555'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(x + w * 0.15, y - 80); ctx.lineTo(x + w * 0.15, y); ctx.moveTo(x + w * 0.85, y - 80); ctx.lineTo(x + w * 0.85, y); ctx.stroke();
  rr(ctx, x, y, w, h, 14); fillStroke(ctx, '#20262d', 5);
  // 노선색 띠
  rr(ctx, x + 12, y + 12, 22, h - 24, 6); fillStroke(ctx, line.color, 0);
  badge(ctx, x + 100, y + h / 2, 52, line);
  ctx.fillStyle = '#ffd400'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  const tw = w - 300;
  const t1 = line.bus ? M('버스 타는 곳') : M('{x} 갈아타는 곳', { x: lineName(line) });
  let fs = 60; do { ctx.font = `900 ${fs}px ${FONT}`; fs -= 2; } while (ctx.measureText(t1).width > tw && fs > 20);
  ctx.fillText(t1, x + 175, y + (dir ? h * 0.34 : h / 2));
  if (dir) {
    ctx.fillStyle = '#ffffff';
    let f2 = 44; do { ctx.font = `700 ${f2}px ${FONT}`; f2 -= 2; } while (textW(ctx, dir) > tw && f2 > 18);
    drawText(ctx, dir, x + 175, y + h * 0.72);
  }
  // 화살표
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const ax = x + w - 95, ay = y + h / 2;
  ctx.beginPath(); ctx.moveTo(ax - 40, ay); ctx.lineTo(ax + 40, ay); ctx.moveTo(ax + 12, ay - 28); ctx.lineTo(ax + 42, ay); ctx.lineTo(ax + 12, ay + 28); ctx.stroke();
  ctx.restore();
}

// 아래쪽 역 이름 띠: [탄 다음 역] → [내리기 직전 역] → [내리는 역]
function stationStrip(ctx, items, line) {
  if (!items || !items.length) return;
  const bareName = v => String(v).replace(BADGE_RE, '');
  const long = items.some(it => isLong(bareName(it.v)));
  const fl = items.some(it => it.r);
  const two = items.some(it => (it.r || '').includes('\n'));
  const y = long ? 540 : two ? 604 : fl ? 650 : 700, h = long ? 332 : two ? 268 : fl ? 222 : 172, x0 = 28, x1 = W - 28, gap = 58;
  const n = items.length, bw = (x1 - x0 - gap * (n - 1)) / n;
  items.forEach((it, i) => {
    const x = x0 + i * (bw + gap);
    rr(ctx, x, y, bw, h, 20);
    fillStroke(ctx, it.off ? '#fff1c9' : 'rgba(255,255,255,0.97)', 6, it.off ? '#c0392b' : line.color);
    ctx.fillStyle = it.off ? '#c0392b' : '#444';
    fitText(ctx, it.k, x + bw / 2, y + 36, bw - 24, 38, '900');
    ctx.fillStyle = it.off ? '#c0392b' : '#1b1b1b';
    if (long) {
      const rows = [{ t: it.v, size: 58, color: ctx.fillStyle },
        ...(it.r ? it.r.split('\n').map(t => ({ t, size: 40, color: '#333' })) : []),
        ...(it.s ? [{ t: it.s, size: 28, color: '#555' }] : [])];
      drawStack(ctx, rows, x + bw / 2, y + 62, bw - 16, h - 70);
    } else if (it.r) {
      fitText(ctx, it.v, x + bw / 2, y + 90, bw - 16, 64, '900');
      ctx.fillStyle = '#333'; fitRoman(ctx, it.r, x + bw / 2, y + 152, bw - 16, two ? 46 : 50);
      if (it.s) { ctx.fillStyle = '#555'; fitText(ctx, it.s, x + bw / 2, y + (two ? 250 : 206), bw - 24, 28, '900'); }
    } else {
      fitText(ctx, it.v, x + bw / 2, y + (it.s ? 98 : 110), bw - 24, 76, '900');
      if (it.s) { ctx.fillStyle = '#555'; fitText(ctx, it.s, x + bw / 2, y + 148, bw - 24, 36, '900'); }
    }
    if (i < n - 1) {
      const ax = x + bw + gap / 2, ay = y + h / 2;
      // 굵고 또렷한 화살표: 흰 테두리 + 진한 빨강
      ctx.beginPath(); ctx.moveTo(ax - 20, ay - 40); ctx.lineTo(ax + 24, ay); ctx.lineTo(ax - 20, ay + 40); ctx.closePath();
      ctx.lineJoin = 'round'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 12; ctx.stroke();
      ctx.fillStyle = '#d62828'; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    }
  });
}

function sceneExit(ctx, d) {
  bgWall(ctx, '#fbf6e8', '#ece4d0');
  // 계단과 바깥 빛
  const g = ctx.createLinearGradient(0, 330, 0, 560);
  g.addColorStop(0, '#cfe8ff'); g.addColorStop(1, '#fff8dc');
  rr(ctx, 330, 330, 360, 250, 10); ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 4; ctx.stroke();
  // 나무와 해
  circle(ctx, 620, 380, 26, '#ffd35a', 3);
  ctx.beginPath(); ctx.rect(394, 490, 12, 60); fillStroke(ctx, '#8a6340', 2);
  ctx.fillStyle = '#8cc26b'; ctx.beginPath(); ctx.arc(400, 470, 40, 0, 7); ctx.fill(); ctx.stroke();
  for (let k = 0; k < 9; k++) {
    const y = lerp(580, 860, k / 9);
    const x0 = lerp(330, 240, k / 9), x1 = lerp(690, 780, k / 9);
    poly(ctx, [[x0, y], [x1, y], [x1 + 10, y + 31], [x0 - 10, y + 31]]);
    fillStroke(ctx, k % 2 ? '#d6d0c2' : '#c8c1b1', 2);
  }
  // 난간
  limb(ctx, [[230, 900], [320, 560]], 14, '#9aa1a8');
  limb(ctx, [[790, 900], [700, 560]], 14, '#9aa1a8');
  // 바닥
  poly(ctx, [[0, 700], [240, 700], [210, 900], [0, 900]]); fillStroke(ctx, '#d9d4c7', 0);
  poly(ctx, [[790, 700], [W, 700], [W, 900], [800, 900]]); fillStroke(ctx, '#d9d4c7', 0);
  // 출구 안내 (노란 표지)
  rr(ctx, 760, 330, 400, 120, 12); fillStroke(ctx, '#ffd400', 4);
  ctx.fillStyle = '#222';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const label = d.exitLabel || M('나가는 곳');
  fitText(ctx, label, 960, 392, 360, 60, '900');
  if (d.home) {
    // 집 그림
    poly(ctx, [[430, 520], [470, 486], [510, 520]]); fillStroke(ctx, '#d9534f', 3);
    rr(ctx, 440, 518, 60, 46, 3); fillStroke(ctx, '#fff3d6', 3);
  }
  drawAttendant(ctx, 150, 880, 0.88, 1);
  drawElder(ctx, 960, 885, 0.84, -1); // 모자가 출구 표지를 가리지 않는 높이
}

function sceneBus(ctx, d) {
  const line = d.line;
  // 하늘, 건물, 도로
  const g = ctx.createLinearGradient(0, 0, 0, 600);
  g.addColorStop(0, '#dff0ff'); g.addColorStop(1, '#f7fbff');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const bld = [[0, 360, 160, '#d8d2e8'], [170, 300, 150, '#e6dccb'], [330, 380, 120, '#d5e4d1'], [880, 320, 170, '#e8d7d0'], [1060, 380, 140, '#d6dde8']];
  bld.forEach(([x, y, w, c]) => {
    ctx.beginPath(); ctx.rect(x, y, w, 300); fillStroke(ctx, c, 3);
    ctx.fillStyle = '#fff';
    for (let r = 0; r < 4; r++) for (let q = 0; q < 3; q++) { ctx.fillRect(x + 18 + q * (w - 30) / 3, y + 24 + r * 60, (w - 60) / 3, 30); }
  });
  ctx.fillStyle = '#8f9499'; ctx.fillRect(0, 620, W, 120);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.setLineDash([50, 40]);
  ctx.beginPath(); ctx.moveTo(0, 690); ctx.lineTo(W, 690); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#d9d4c7'; ctx.fillRect(0, 740, W, 160);
  ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, 740); ctx.lineTo(W, 740); ctx.stroke();
  // 버스
  rr(ctx, 40, 430, 640, 260, 30); fillStroke(ctx, line.color, 4);
  rr(ctx, 40, 600, 640, 40, 0); fillStroke(ctx, shade(line.color, -0.25), 0);
  for (let i = 0; i < 5; i++) { rr(ctx, 70 + i * 110, 460, 92, 90, 8); fillStroke(ctx, '#55606b', 3); }
  rr(ctx, 600, 460, 62, 170, 6); fillStroke(ctx, '#cfd4da', 3);
  // 버스 번호판
  rr(ctx, 90, 440, 300, 0, 0);
  circle(ctx, 170, 690, 42, '#333', 4); circle(ctx, 170, 690, 16, '#aaa', 3);
  circle(ctx, 560, 690, 42, '#333', 4); circle(ctx, 560, 690, 16, '#aaa', 3);
  rr(ctx, 180, 560, 330, 0, 0);
  ctx.fillStyle = '#fff';
  fitText(ctx, d.busNo ? d.busNo : M('버스'), 330, 580, 300, 44, '900');
  // 정류장 표지
  limb(ctx, [[1000, 860], [1000, 420]], 12, '#7c8389');
  rr(ctx, 880, 300, 240, 140, 14); fillStroke(ctx, line.color, 4);
  ctx.fillStyle = isLight(line.color) ? '#222' : '#fff';
  fitText(ctx, d.busNo ? M('{n}번', { n: d.busNo }) : M('버스'), 1000, 350, 210, 56, '900');
  fitText(ctx, d.station.replace(/역$/, ''), 1000, 410, 210, 30, '700');
  drawAttendant(ctx, 760, 880, 0.82, 1);
  drawElder(ctx, 1080, 885, 0.84, -1);
}

function sceneOverview(ctx, d) {
  bgWall(ctx, '#f8f5ef', '#efe9dd');
  // 노선도 한 줄
  const stops = d.stops; // [{name, line}] line = 그 정류장에서 다음까지 타는 노선
  const n = stops.length;
  const x0 = 170, x1 = 1030;
  // 역 이름 아래가 두 줄(한자·가타카나)이면 잘리지 않게 노선을 조금 올린다
  const two = stops.some(s => stRoman(s.name.replace(/역$/, ''), s.at).includes('\n'));
  const y = two ? 400 : 430;
  for (let i = 0; i < n - 1; i++) {
    const a = lerp(x0, x1, i / (n - 1)), b = lerp(x0, x1, (i + 1) / (n - 1));
    ctx.lineCap = 'round';
    ctx.strokeStyle = INK; ctx.lineWidth = 30; ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(b, y); ctx.stroke();
    ctx.strokeStyle = stops[i].line.color; ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(a, y); ctx.lineTo(b, y); ctx.stroke();
    // 한국어는 글자와 겹치지 않게 동그라미를 조금 작게, 노선 가까이에 둔다
    const ko = I18N.msg === 'ko';
    badge(ctx, (a + b) / 2, y - (ko ? 90 : 100), ko ? 52 : 60, stops[i].line);
  }
  // 긴 이름이 없는 한국어 컷은 아래 글자를 조금 올려 사람 그림 자리를 남긴다
  const under = I18N.msg === 'ko' && !stops.some(t => isLong(t.name.replace(/역$/, '')));
  const up = under ? 18 : 0;
  stops.forEach((s, i) => {
    const x = lerp(x0, x1, i / (n - 1));
    circle(ctx, x, y, 26, '#fff', 5);
    ctx.fillStyle = '#222';
    // 어르신이 읽기 쉽게 역 이름을 크게
    const nm = s.name.replace(/역$/, ''), sw = Math.min(320, (x1 - x0) / Math.max(1, n - 1) - 12);
    const roman = stRoman(nm, s.at);
    // 양 끝 역의 긴 이름이 테두리에 잘리지 않게 글자 중심을 안쪽으로 당긴다
    const tx = Math.max(40 + sw / 2, Math.min(W - 40 - sw / 2, x));
    if (isLong(nm)) {
      drawStack(ctx, [{ t: stBadge(nm, s.at), size: 70, color: '#222' }, ...(roman ? roman.split('\n').map(t => ({ t, size: 44, color: '#333' })) : [])], tx, y + 56, Math.max(sw, 400 - (stops.length - 2) * 100), 872 - (d.shift || 0) - (y + 56));
    } else {
    fitText(ctx, stBadge(nm, s.at), tx, y + 100 - up, sw, 90, '900');
    if (roman) { ctx.fillStyle = '#333'; fitRoman(ctx, roman, tx, y + (two ? 172 : 182), sw, two ? 50 : 60); }
    }
    ctx.fillStyle = '#666';
    const tag = M(i === 0 ? '출발' : (i === n - 1 ? '도착' : '환승'));
    // 외국어는 로마자 줄이 있어, 아래에 두면 사람 그림과 겹친다. 동그라미 위에 둔다
    // 긴 이름이 두 줄이면 한국어에서도 아래 글자와 겹치지 않게 위에 둔다
    fitText(ctx, tag, x, y + (under ? 175 - up : -64), 200, under ? 56 : 44, '900');
  });
  // 외국어는 로마자가 아래까지 차지해 작은 사람 그림을 넣지 않는다
  if (I18N.msg === 'ko') { drawElder(ctx, 1040, 900 - up, 0.48, -1); drawAttendant(ctx, 150, 900 - up, 0.48, 1); }
}

/* ---------- 글자 ---------- */
// runs: [{t:'글자', c:'#색'}] 을 maxW 폭에 맞게 크기와 줄바꿈을 정한다.
// 지하철 출구 → 버스 정류장 약도. 위가 북쪽. 자료: data/bus/exit-maps.json (정류장이 0,0인 m 단위)
// 확인된 것만 그린다: 걷는 길·큰길 횡단보도·출구·정류장 번호. 출구를 나와 오른쪽/왼쪽은 알 수 없어 쓰지 않는다.
function sceneWalk(ctx, d) {
  const m = d.map, X0 = 22, X1 = 610, Y0 = d.mapTop, Y1 = H - 22;
  const pairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
  const ways = m.e.map(e => ({ no: e[0], pts: pairs(e[1]), cross: e[2].map(pairs) }));
  const all = [[0, 0], ...ways.flatMap(w => w.pts)];
  const xs = all.map(p => p[0]), ys = all.map(p => p[1]);
  const lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)];
  const px = 85, pt = 85, pb = 90;
  const k = Math.min(5, (X1 - X0 - px * 2) / Math.max(1, hi[0] - lo[0]), (Y1 - Y0 - pt - pb) / Math.max(1, hi[1] - lo[1]));
  const ox = (X0 + X1) / 2 - k * (lo[0] + hi[0]) / 2, oy = (Y0 + pt + Y1 - pb) / 2 + k * (lo[1] + hi[1]) / 2;
  const at = ([x, y]) => [ox + x * k, oy - y * k];
  const stroke = (pts, w, c, cap = 'round') => {
    ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
    ctx.lineCap = cap; ctx.lineJoin = 'round'; ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke();
  };
  ctx.save();
  ctx.beginPath(); ctx.rect(X0, Y0, X1 - X0, Y1 - Y0); ctx.clip();
  ctx.fillStyle = '#e4ddcd'; ctx.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
  const roads = m.b.map(b => pairs(b).map(at));
  roads.forEach(r => stroke(r, 22, '#cfc6b2')); roads.forEach(r => stroke(r, 16, '#ffffff'));
  // 횡단보도: 건너는 자리에만 찻길을 조금 그리고 흰 줄을 넣는다
  const done = new Set();
  ways.forEach(w => w.cross.forEach(c => {
    const p = c.map(at);
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b] = [p[i], p[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), id = [a, b].map(q => q.map(Math.round).join()).sort().join('|');
      if (len < 12 || done.has(id)) continue;
      done.add(id);
      ctx.save(); ctx.translate(...a); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      ctx.fillStyle = '#8f9499'; ctx.fillRect(0, -34, len, 68);
      ctx.fillStyle = '#ffffff';
      const n = Math.max(2, Math.round(len / 16)), s = len / n;
      for (let q = 0; q < n; q++) ctx.fillRect(q * s + s * 0.2, -26, s * 0.6, 52);
      ctx.restore();
    }
  }));
  // 걷는 길
  ways.forEach(w => stroke(w.pts.map(at), 22, '#ffffff')); ways.forEach(w => stroke(w.pts.map(at), 13, '#e53935'));
  ways.forEach(w => { // 가운데쯤에 화살표
    const p = w.pts.map(at); let best = [0, 0];
    for (let i = 0; i + 1 < p.length; i++) { const l = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); if (l > best[0]) best = [l, i]; }
    if (best[0] < 60) return;
    const [a, b] = [p[best[1]], p[best[1] + 1]];
    ctx.save(); ctx.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
    poly(ctx, [[-20, -26], [24, 0], [-20, 26]]); fillStroke(ctx, '#e53935', 4, '#fff'); ctx.restore();
  });
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  // 같은 버스가 서는 다른 정류장
  const [sx, sy] = at([0, 0]);
  const seen = m.others.map(o => [...at(o), o[2]]).filter(([x, y]) => x > X0 + 45 && x < X1 - 45 && y > Y0 + 35 && y < Y1 - 35 && Math.hypot(x - sx, y - sy) > 105
    && ways.every(w => { const e = at(w.pts[0]); return Math.hypot(x - e[0], y - e[1]) > 80; }));
  seen.forEach(([x, y, no]) => {
    rr(ctx, x - 44, y - 36, 88, 72, 10); fillStroke(ctx, '#d5d8dc', 3); ctx.fillStyle = '#444';
    fitText(ctx, arsText(no), x, y - 18, 78, 24, '900');
    ctx.fillStyle = '#c0392b'; ctx.font = `900 40px ${FONT}`; ctx.fillText('✕', x, y + 14);
  });
  // 출구, 타는 정류장
  ways.forEach(w => {
    const [x, y] = at(w.pts[0]);
    circle(ctx, x, y, 38, '#ffd400', 5); ctx.fillStyle = '#222'; ctx.font = `900 ${w.no.length > 2 ? 30 : 46}px ${FONT}`; ctx.fillText(w.no, x, y + 3);
  });
  // 정류장 표지는 걸어오는 쪽 반대편에 두어 길을 가리지 않게 한다
  const back = ways.map(w => { const p = w.pts.map(at); let i = p.length - 2; while (i > 0 && Math.hypot(p[i][0] - sx, p[i][1] - sy) < 25) i--; const q = p[i], l = Math.hypot(sx - q[0], sy - q[1]) || 1; return [(sx - q[0]) / l, (sy - q[1]) / l]; });
  let ux = back.reduce((a, q) => a + q[0], 0), uy = back.reduce((a, q) => a + q[1], 0);
  const ul = Math.hypot(ux, uy); if (ul < 0.3) { ux = 0; uy = 1; } else { ux /= ul; uy /= ul; }
  const bx = Math.max(X0 + 72, Math.min(X1 - 72, sx + ux * 68)), by = Math.max(Y0 + 46, Math.min(Y1 - 46, sy + uy * 44));
  rr(ctx, bx - 66, by - 40, 132, 80, 12); fillStroke(ctx, d.line.color, 4);
  ctx.fillStyle = isLight(d.line.color) ? '#222' : '#fff';
  fitText(ctx, d.busNo, bx, by - 14, 118, 40, '900');
  if (d.ars) fitText(ctx, arsText(d.ars), bx, by + 21, 118, 28, '900');
  ctx.restore();
  ctx.fillStyle = '#f6f2ea'; ctx.fillRect(X1, Y0, W - X1, Y1 - Y0 + 22);
  // 오른쪽 글: 순서대로
  const nos = ways.map(w => w.no), kx = ways[0].cross.length;
  const n = nos.length > 1 ? M('{a}번이나 {b}', { a: nos[0], b: nos[1] }) : nos[0];
  const steps = [M('{n}번 출구로 나가요', { n })];
  if (m.t) steps.push(M('{x} 쪽으로 가요', { x: I18N.msg === 'ko' ? `${m.t}역` : stFull(m.t, lineOf(m.t, d.lineId)) }));
  if (kx) steps.push(kx > 1 ? M('큰길 횡단보도를 {k}번 건너요', { k: kx }) : M('큰길 횡단보도를 건너요'));
  if (m.i) steps.push(M('길 가운데 정류장이에요'));
  const boxH = seen.length ? 150 : 96, end = H - 96 - boxH - 108, room = (end - Y0 - 20) / steps.length;
  steps.forEach((t, i) => {
    const cy = Y0 + 20 + room * (i + 0.5);
    circle(ctx, 660, cy, 28, '#e53935', 0); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 38px ${FONT}`; ctx.fillText(String(i + 1), 660, cy + 2);
    const arrow = m.t && i === 1;
    const lay = layoutRuns(ctx, [{ t }], arrow ? 390 : 455, Math.min(50, room * 0.42), 26, 2, '900');
    drawRunsLines(ctx, lay, 704, cy - lay.lines.length * lay.size * 0.61, '900');
    if (arrow) { // 그림에서 걷는 쪽
      const [a, b] = [at(ways[0].pts[0]), at([0, 0])];
      ctx.save(); ctx.translate(1130, cy); ctx.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      poly(ctx, [[-30, -9], [2, -9], [2, -24], [32, 0], [2, 24], [2, 9], [-30, 9]]); fillStroke(ctx, '#333', 0); ctx.restore();
    }
  });
  const mid = 895;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  rr(ctx, 630, end + 8, 530, 84, 16); fillStroke(ctx, '#fff59d', 4);
  ctx.fillStyle = '#1b1b1b'; fitText(ctx, M('모두 약 {m}m 걸어요', { m: m.m }), mid, end + 52, 500, 48, '900');
  if (d.ars) {
    rr(ctx, 630, end + 108, 530, boxH - 12, 16); fillStroke(ctx, '#ffffff', 4, '#1565c0');
    ctx.fillStyle = '#1565c0'; fitText(ctx, M('정류장 번호 {a}', { a: arsText(d.ars) }), mid, end + 150, 500, 48, '900');
    if (seen.length) { ctx.fillStyle = '#c0392b'; fitText(ctx, M('✕ 표시 정류장이 아니에요'), mid, end + 210, 500, 38, '900'); }
  }
  ctx.fillStyle = '#666'; fitText(ctx, M('대강 그린 그림이에요. 실제와 조금 다를 수 있어요.'), mid, H - 78, 530, 26, '700');
  ctx.fillStyle = '#777'; fitText(ctx, M('자료: 서울시, © OpenStreetMap contributors'), mid, H - 46, 530, 22, '500');
}
// 서울 정류장 표지에는 22-016처럼 적혀 있다
// 외국어 역명을 찾을 노선: 타고 온 노선에 그 역이 없으면 있는 노선 아무거나
const lineOf = (name, id) => (stationInfo(name, id) ? id : (Object.keys(STATION_CODES).find(k => k.endsWith(`|${stationKey(name)}`)) || '').split('|')[0] || id);
const arsText = a => (/^\d{5}$/.test(a) ? `${a.slice(0, 2)}-${a.slice(2)}` : String(a));

function layoutRuns(ctx, runs, maxW, maxSize, minSize, maxLines, weight) {
  // 공백에서만 줄을 바꾼다. 색이 다른 조각이라도 공백 없이 붙어 있으면 한 단어로 본다.
  const pieces = [];
  const split = I18N.msg === 'ja' || I18N.msg === 'zh'
    ? /(⟦[^⟧]*⟧[가-힣A-Za-z0-9.\-]*|[\u3040-\u30ff\u3400-\u9fff\u3000-\u303f\uff00-\uffef][)\u3001\u3002\u300d\uff09\uff01\uff1f]*| +)/ : /( +)/;
  runs.forEach(r => r.t.split(split).forEach(p => { if (p) pieces.push({ t: p, c: r.c, sp: /^ +$/.test(p) }); }));
  const words = []; let curW = null;
  pieces.forEach(p => {
    if (p.sp) { words.push({ sp: true, parts: [p] }); curW = null; }
    else if ((I18N.msg === 'ja' || I18N.msg === 'zh') && /^[\u3040-\u30ff\u3400-\u9fff\u3000-\u303f\uff00-\uffef⟦]/.test(p.t)) { words.push({ sp: false, parts: [p] }); curW = null; }
    else { if (!curW) { curW = { sp: false, parts: [] }; words.push(curW); } curW.parts.push(p); }
  });
  for (let size = maxSize; size >= minSize; size -= 2) {
    ctx.font = `${weight} ${size}px ${FONT}`;
    const wOf = w => w.parts.reduce((a, p) => a + textW(ctx, p.t), 0);
    const lines = [[]]; let w = 0;
    for (const word of words) {
      const ww = wOf(word);
      if (word.sp) { if (w === 0) continue; }
      else if (w + ww > maxW && w > 0) {
        const last = lines[lines.length - 1];
        while (last.length && /^ +$/.test(last[last.length - 1].t)) last.pop();
        lines.push([]); w = 0;
      }
      lines[lines.length - 1].push(...word.parts); w += ww;
    }
    const widest = Math.max(...lines.map(l => l.reduce((a, x) => a + textW(ctx, x.t), 0)));
    if (lines.length <= maxLines && widest <= maxW) return { size, lines };
  }
  ctx.font = `${weight} ${minSize}px ${FONT}`;
  return { size: minSize, lines: [pieces.map(p => ({ t: p.t, c: p.c }))] };
}
function drawRunsLines(ctx, layout, x, y, weight) {
  const lh = layout.size * 1.22;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = `${weight} ${layout.size}px ${FONT}`;
  layout.lines.forEach((line, i) => {
    let cx = x; const by = y + layout.size * 0.9 + i * lh;
    // 흰 테두리 먼저
    line.forEach(word => {
      ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = Math.max(10, layout.size * 0.22);
      drawText(ctx, word.t, cx, by, true); cx += textW(ctx, word.t);
    });
    cx = x;
    line.forEach(word => { ctx.fillStyle = word.c || '#1b1b1b'; drawText(ctx, word.t, cx, by); cx += textW(ctx, word.t); });
  });
  return layout.lines.length * lh;
}


function drawPanel(canvas, p) {
  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  const numW = 96;
  // 1) 글자 배치를 먼저 계산해 글자가 끝나는 높이를 안다
  const fl = I18N.msg !== 'ko'; // 외국어는 글이 길어 줄을 더 쓴다
  const headW = W - 70 - 60 - numW;
  let head = layoutRuns(ctx, p.head, headW, fl ? 84 : 100, 64, 1, '900');
  // 외국어 제목이 한 줄에 안 들어가면 두 줄로
  const over = () => { ctx.font = `900 ${head.size}px ${FONT}`; return head.lines.some(l => l.reduce((a, x) => a + textW(ctx, x.t), 0) > headW); };
  if (over()) head = layoutRuns(ctx, p.head, headW, 84, 52, 2, '900');
  // 긴 역 이름은 두 줄로도 잘릴 수 있어 세 줄까지 쓴다
  if (over()) head = layoutRuns(ctx, p.head, headW, 70, 40, 3, '900');
  const sub = p.sub && p.sub.length ? layoutRuns(ctx, p.sub, W - 70 - 60 - 20, fl ? 62 : 84, fl ? 42 : 56, fl ? 2 : 1, '900') : null;
  // 방면 역이 많아 두 줄을 넘으면 세 줄까지 쓴다 (오른쪽 잘림 방지)
  const subFit = fl && sub && sub.lines.some(l => l.reduce((a, x) => a + textW(ctx, x.t), 0) > W - 150) ? layoutRuns(ctx, p.sub, W - 150, 50, 38, 3, '900') : sub;
  const hint = p.hint && p.hint.length ? layoutRuns(ctx, p.hint, W - 70 - 60 - 20, fl ? 46 : 60, fl ? 30 : 42, fl ? 3 : 2, '900') : null;
  const top = 46;
  const headH = Math.max(head.lines.length * head.size * 1.18, 84) + 6;
  const subH = subFit ? subFit.lines.length * subFit.size * 1.22 + 4 : 0;
  const hintH = hint ? hint.lines.length * hint.size * 1.22 : 0;
  const textBottom = top + headH + subH + hintH;
  // 글자가 길면 그림을 그만큼 아래로 내린다 (최대 130px)
  // 외국어 '한눈에' 컷은 노선 동그라미가 글자에 가리지 않게 더 내린다
  const shift = fl && p.scene === 'overview' ? Math.min(230, Math.max(0, textBottom - 250)) : p.scene === 'overview' ? Math.min(170, Math.max(0, textBottom - 280)) : Math.min(150, Math.max(0, textBottom - 300));

  ctx.save();
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H);
  rr(ctx, 16, 16, W - 32, H - 32, 46); ctx.clip();
  ctx.fillStyle = '#f6f2ea'; ctx.fillRect(0, 0, W, H);
  const scenes = { platform: sceneTrainPlatform, transfer: sceneTransfer, exit: sceneExit, bus: sceneBus, overview: sceneOverview, walk: sceneWalk };
  p.shift = shift;
  if (p.scene === 'walk') p.mapTop = textBottom + 14;
  ctx.save(); ctx.translate(0, p.scene === 'walk' ? 0 : shift);
  (scenes[p.scene] || sceneTrainPlatform)(ctx, p);
  ctx.restore();
  // 글자 영역을 밝게
  const gh = Math.max(340, textBottom + 30);
  const g = ctx.createLinearGradient(0, 0, 0, gh);
  g.addColorStop(0, 'rgba(255,255,255,0.94)'); g.addColorStop(0.8, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  if (p.scene === 'walk') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, p.mapTop); } // 약도는 글자에 가리지 않게 아래에 따로
  else { ctx.fillStyle = g; ctx.fillRect(0, 0, W, gh); }
  // 번호
  circle(ctx, 98, top + 48, 44, '#ffffff', 6);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 60px ${FONT}`;
  ctx.fillStyle = '#1b1b1b'; ctx.fillText(String(p.num), 98, top + 52);
  let y = top;
  drawRunsLines(ctx, head, 60 + numW + 6, y - 4, '900');
  y += headH;
  if (subFit) { drawRunsLines(ctx, subFit, 80, y, '800'); y += subH; }
  if (hint) drawRunsLines(ctx, hint, 80, y, '700');
  if (p.strip && p.line) stationStrip(ctx, p.strip, p.line);
  ctx.restore();
  rr(ctx, 16, 16, W - 32, H - 32, 46); ctx.lineWidth = 10; ctx.strokeStyle = '#1b1b1b'; ctx.stroke();
}

// 여러 컷을 세로 한 장(웹툰처럼)으로 잇는다. sections: [{title, color, canvases:[]}]
function composeVertical(sections, width = 900) {
  const scale = width / W, ph = Math.round(H * scale), headH = 130, gap = 24, pad = 24;
  let total = pad;
  sections.forEach(s => { total += headH + s.canvases.length * (ph + gap); });
  total += 70;
  const c = document.createElement('canvas');
  c.width = width; c.height = total;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, total);
  let y = pad;
  sections.forEach(s => {
    rr(ctx, 20, y + 10, width - 40, headH - 30, 50); fillStroke(ctx, s.color, 0);
    ctx.fillStyle = '#fff';
    fitText(ctx, s.title, width / 2, y + 10 + (headH - 30) / 2 + 2, width - 80, 54, '900');
    y += headH;
    s.canvases.forEach(cv => { ctx.drawImage(cv, 0, y, width, ph); y += ph + gap; });
  });
  ctx.fillStyle = '#888';
  fitText(ctx, M('환승 만화 도우미'), width / 2, total - 38, width - 40, 26, '700');
  return c;
}
