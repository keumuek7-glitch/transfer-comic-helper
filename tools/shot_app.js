// 사용: SHOTS=폴더 node tools/shot_app.js '출발|도착' ...  (서버 없이 파일을 바로 넣어 앱을 띄우고 컷 그림·문자를 확인)
// 파일을 디스크에서 바로 넣어 주는 방식(서버 없음)으로 앱을 띄워 경로를 만들고 컷을 저장한다
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const ROOT = require('path').join(__dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 420, height: 900 } });
  const errs = []; pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await pg.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname !== 'app.test') return r.abort();
    const f = path.join(ROOT, decodeURIComponent(u.pathname === '/' ? '/index.html' : u.pathname));
    if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: 'nf' });
    r.fulfill({ status: 200, contentType: MIME[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f) });
  });
  await pg.goto('http://app.test/');
  const pairs = process.argv.slice(2);
  for (const [n, pair] of pairs.entries()) {
    const [a, z] = pair.split('|');
    await pg.fill('#f-from', a); await pg.fill('#f-to', z);
    await pg.click('[data-act=find]');
    await pg.waitForFunction(() => !document.querySelector('#result').hidden && document.querySelectorAll('#panels img').length, null, { timeout: 20000 }).catch(() => {});
    await pg.waitForTimeout(800);
    const info = await pg.evaluate(() => ({ sum: document.querySelector('#summary').innerText, n: document.querySelectorAll('#panels img').length }));
    console.log('==', pair, info.n, 'cuts\n' + info.sum);
    let k = 0; for (const im of await pg.$$('#panels img')) { await im.screenshot({ path: `' + (process.env.SHOTS || '/tmp') + '/${n}_${k++}.png` }); }
    k = 0; for (const im of await pg.$$('#big-preview img')) { await im.screenshot({ path: `' + (process.env.SHOTS || '/tmp') + '/${n}_big${k++}.png` }); }
    const texts = await pg.evaluate(() => (typeof panelsMade !== 'undefined' ? panelsMade.map(panelText) : []));
    console.log(texts.join('\n---\n'));
  }
  await pg.fill('#f-from', ''); await pg.focus('#f-from'); await pg.type('#f-from', '경남아너');
  await pg.waitForTimeout(300);
  console.log('suggest:', await pg.evaluate(() => [...document.querySelectorAll('.suggest[data-for=f-from] .sg')].map(x => x.innerText).join(' | ')));
  console.log('errors:', errs);
  await b.close();
})();
