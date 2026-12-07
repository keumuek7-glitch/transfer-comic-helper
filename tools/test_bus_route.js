// 사용: node tools/test_bus_route.js ["출발|도착" ...]  (브라우저 없이 경로 계산 확인)
const fs=require('fs'),path=require('path');const dir=path.join(__dirname,'..');
global.window=global;
global.fetch=async f=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(dir,f.split('?')[0]),'utf8'))});
const src=['lines.js','stations.js','route.js','bus-route.js'].map(f=>fs.readFileSync(path.join(dir,f),'utf8')).join('\n;\n');
eval(src);
(async()=>{
 let t=Date.now(); await BUS.load(); console.log('load ms',Date.now()-t);
 const cases=process.argv.slice(2).length?process.argv.slice(2):['수지구청|영등포','월계동진아교통|광화문','한양대|인천시청','망원|남부터미널','상계|여의도','부평|인천공항1터미널','성수|이태원','경남아너스빌|부평','시청|강남'];
 for(const c of cases){const [a,b]=c.split('|');const A=BUS.lookup(a),B=BUS.lookup(b);
  if(!A||!B||A.type==='ambiguous'||B.type==='ambiguous'){console.log(c,'lookup',JSON.stringify(A)?.slice(0,120),JSON.stringify(B)?.slice(0,120));continue}
  t=Date.now();const r=BUS.find(A,B);const ms=Date.now()-t;
  const sub=ROUTER.find(A.id,B.id);
  console.log(`\n=== ${c} (${ms}ms) cost ${r&&r.cost.toFixed(1)}  지하철만: ${sub?sub.length+'구간':'없음'}`);
  if(r) r.legs.forEach(l=>console.log('  ',l.mode==='bus'?`버스 ${l.busNo}(${l.region}) ${l.board}→${l.off} ${l.count}정거장 방면:${l.dir}`:l.mode==='walk'?`걷기 ${l.station}역 ↔ ${l.stop} ${l.meters}m`:`${l.line} 방면:${l.dir} 하차:${l.off} ${l.hint}`));
 }})();
