// The result of a battle fits the screen, Back To Lobby with it, five a side with the MVP, on 22 screens (with the room a phone's notch takes).
//   DRAFT_ADMIN=<the local copy's admin token> node tests/browser/ending.mjs http://127.0.0.1:3000 [a folder for pictures, or ''] [lost]
import puppeteer from 'puppeteer-core';
const BASE=(process.argv[2]||'http://127.0.0.1:3000').replace(/\/+$/,''),OUT=process.argv[3]||'',A=process.argv[4]==='lost';
if(!/^(localhost|127\.0\.0\.1)$/.test(new URL(BASE).hostname)){console.error('Only for a local copy.');process.exit(2);}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const b=await puppeteer.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:'new',args:['--ignore-gpu-blocklist','--enable-gpu']});let bad=0;
try{const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
await p.setCookie({name:'marcuru_admin',value:process.env.DRAFT_ADMIN||'',domain:new URL(BASE).hostname,path:'/'});await p.setViewport({width:1280,height:720});
await p.goto(BASE+'/arcade/draft-game?field&npc');await p.waitForFunction(()=>window.__dg&&__dg.view3d&&__dg.war&&document.getElementById('dg3d').style.visibility!=='hidden'&&__dg.war.info().w&&__dg.war.info().guard,{timeout:120000});await sleep(2000);
await p.evaluate((lost)=>{const c=['kaede','russguy','sora','reaper','felis'];const ids=__dg.CHARS.map(x=>x.id);
 const full=()=>{const w=__dg.war.info().w;if(!w)return;w.kd=Array.from({length:10},(_,i)=>[i?900+i:w.me,['Player','Maximilian The Great','Robin','Ray','Long Player Name'][i%5],ids[i%ids.length],i<5?w.side:1-w.side,12-i,i+3,10+i,300]);w.score=[42,38];if(window.go){w.won=lost?1-w.side:w.side;w.why=null;}};
 setInterval(full,5);window.full=full;
 window.go=1;__dg.war.take({...__dg.war.info().w,won:lost?1-__dg.war.info().w.side:__dg.war.info().w.side,why:'gave'},__dg.war.info().w.me);},A);
// keep the server's news from closing the end while it is measured
await p.waitForSelector('.vw-end .vw-go button',{visible:true,timeout:15000});await p.evaluate(()=>{const e=document.querySelector('.vw-end');const c=e.cloneNode(true);e.innerHTML='';e.style.display='none';e.after(c);c.id='kept';});await sleep(1500);
for(const[w,h]of[[1920,1080],[1920,940],[1366,768],[1366,625],[1280,720],[1280,577],[1024,768],[768,1024],[932,430],[844,390],[844,340],[740,360],[667,375],[667,331],[568,320],[430,932],[390,844],[390,664],[375,667],[375,553],[360,640],[320,568]]){
 await p.setViewport({width:w,height:h});const notch=(w>h&&h<=430&&w>=740)?[0,47,21,47]:(h>w&&h>=800&&w<500)?[47,0,34,0]:[0,0,0,0];
 await p.evaluate(n=>['--sat','--sar','--sab','--sal'].forEach((k,i)=>document.getElementById('kept').style.setProperty(k,n[i]+'px')),notch);await sleep(350);
 const r=await p.evaluate(()=>{const e=document.getElementById('kept'),q=s=>e.querySelector(s).getBoundingClientRect(),s=e.querySelector('.vw-say'),t=e.querySelector('.vw-tabs'),B=q('.vw-go button');
  return{btn:[Math.round(B.top),Math.round(B.bottom),Math.round(B.height)],over:s.scrollHeight-s.clientHeight,tab:t.scrollHeight-t.clientHeight,side:t.scrollWidth-t.clientWidth,top:Math.round(q('.vw-word').top),word:Math.round(q('.vw-word').height),td:Math.round(q('.vw-tabs td').height),count:/Next Battle/.test(e.textContent),mvp:!!e.querySelector('.vw-mvp'),wrap:[...e.querySelectorAll('.vw-tabs th')].filter(x=>x.getBoundingClientRect().height>46).length,cut:[...e.querySelectorAll('th')].filter(x=>x.scrollWidth>x.clientWidth+1).length}});
 const ok=r.btn[1]<=h&&r.btn[2]>=44&&r.over<=0&&r.tab<=0&&r.side<=0&&r.top>=0&&!r.cut&&!r.wrap&&r.mvp&&!r.count&&r.btn[1]<=h-notch[2];if(!ok)bad++;console.log(ok?'ok  ':'FAIL',w+'x'+h,JSON.stringify(r));if(OUT)await p.screenshot({path:`${OUT}/${w}x${h}.png`});}
}finally{await b.close();console.log('bad',bad);process.exitCode=bad?1:0;}
