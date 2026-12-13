// Apex Street Racing - multiplayer server (rooms of 2-8 players, 15 Hz state relay, server-timed results, leaderboard)
const http=require('http'),fs=require('fs'),{WebSocketServer}=require('ws');
const PORT=process.env.PORT||8080,MIN_FIN=+(process.env.MIN_FIN||30),LBF='leaderboard.json',MAXP=8;
let LB={};try{LB=JSON.parse(fs.readFileSync(LBF,'utf8'))}catch(e){}
const saveLB=()=>{try{fs.writeFileSync(LBF,JSON.stringify(LB))}catch(e){}};
const srv=http.createServer((q,r)=>{const u=new URL(q.url,'http://x');r.setHeader('Access-Control-Allow-Origin','*');
 if(u.pathname=='/leaderboard'){const k=u.searchParams.get('trk')||'0';r.setHeader('Content-Type','application/json');r.end(JSON.stringify({trk:k,rows:(LB[k]||[]).slice(0,10)}))}else r.end('Apex Street Racing server OK\n')});
const wss=new WebSocketServer({server:srv,maxPayload:2048});
const rooms=new Map();let nid=1;
const send=(ws,o)=>{try{ws.readyState==1&&ws.send(JSON.stringify(o))}catch(e){}};
const mkCode=()=>{let c;do{c=Array.from({length:4},()=>'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(Math.random()*24)]).join('')}while(rooms.has(c));return c};
const clean=n=>String(n||'').replace(/[^\w .\-]/g,'').trim().slice(0,14)||'Racer';
const num=(v,m)=>typeof v=='number'&&isFinite(v)&&Math.abs(v)<=m?Math.round(v*100)/100:0;
const info=r=>({t:'room',code:r.code,host:r.host,trk:r.trk,st:r.st,players:[...r.players.values()].map(p=>({id:p.id,name:p.name,car:p.car,col:p.col,slot:p.slot}))});
const bc=(r,o)=>r.players.forEach(p=>send(p.ws,o));
function leave(p){const r=p.room;if(!r)return;r.players.delete(p.id);p.room=null;
 if(!r.players.size){rooms.delete(r.code);return}
 if(r.host==p.id)r.host=r.players.keys().next().value;bc(r,info(r));if(r.st=='race')check(r)}
function join(p,r,d){if(!r||r.st!='lobby'||r.players.size>=MAXP){send(p.ws,{t:'err',m:r?'Room is full or already racing.':'Room not found.'});return}
 if(p.room)leave(p);const used=new Set([...r.players.values()].map(q=>q.slot));let s=0;while(used.has(s))s++;
 Object.assign(p,{room:r,name:clean(d.name),car:(d.car|0)&7,col:(d.col>>>0)&0xffffff,slot:s,s:null,fin:null});r.players.set(p.id,p);bc(r,info(r))}
function mk(p,d,pub){const r={code:mkCode(),host:p.id,pub,trk:0,st:'lobby',players:new Map(),go:0,dl:0};rooms.set(r.code,r);join(p,r,d)}
function check(r){if(r.st!='race')return;const all=[...r.players.values()];if(all.length&&all.every(p=>p.fin!=null)||(r.dl&&Date.now()>r.dl)||!all.length)endRace(r)}
function endRace(r){const all=[...r.players.values()],rk=all.filter(p=>p.fin!=null).sort((a,b)=>a.fin-b.fin).concat(all.filter(p=>p.fin==null).sort((a,b)=>((b.s&&b.s[8])||0)-((a.s&&a.s[8])||0)));
 const a=(LB[r.trk]=LB[r.trk]||[]);rk.forEach(p=>{if(p.fin!=null)a.push([p.name,Math.round(p.fin*10)/10])});a.sort((x,y)=>x[1]-y[1]);LB[r.trk]=a.slice(0,20);saveLB();
 r.st='lobby';r.dl=0;bc(r,{t:'res',trk:r.trk,rank:rk.map(p=>({id:p.id,name:p.name,time:p.fin}))});all.forEach(p=>{p.s=null;p.fin=null});bc(r,info(r))}
wss.on('connection',ws=>{const p={id:nid++,ws,room:null,mc:0,mo:0,mt:Date.now(),alive:true};send(ws,{t:'hi',id:p.id});
 ws.on('pong',()=>p.alive=true);
 ws.on('message',raw=>{const now=Date.now();if(now-p.mt>1000){p.mt=now;p.mc=0;p.mo=0}let m;try{m=JSON.parse(raw)}catch(e){return}if(!m||typeof m.t!='string')return;if(m.t=='s'){if(++p.mc>40)return}else if(++p.mo>20)return;const r=p.room;
  if(m.t=='quick'){let best=null;rooms.forEach(x=>{if(x.pub&&x.st=='lobby'&&x.players.size<MAXP&&(!best||x.players.size>best.players.size))best=x});best?join(p,best,m):mk(p,m,true)}
  else if(m.t=='create')mk(p,m,false);
  else if(m.t=='join')join(p,rooms.get(String(m.code||'').toUpperCase()),m);
  else if(m.t=='leave')leave(p);
  else if(!r)return;
  else if(m.t=='cfg'&&r.host==p.id&&r.st=='lobby'){r.trk=((m.trk|0)%5+5)%5;bc(r,info(r))}
  else if(m.t=='start'&&r.host==p.id&&r.st=='lobby'&&r.players.size>=2){r.st='race';r.go=Date.now()+3000;r.dl=0;r.players.forEach(q=>{q.s=null;q.fin=null});bc(r,Object.assign(info(r),{t:'start'}))}
  else if(m.t=='s'&&r.st=='race'){p.s=[num(m.x,5000),num(m.z,5000),num(m.h,50),num(m.vx,200),num(m.vz,200),num(m.st,2),m.nt?1:0,m.lap|0,num(m.prog,100000),m.f?1:0]}
  else if(m.t=='fin'&&r.st=='race'&&p.fin==null){const t=(Date.now()-r.go)/1000;if(t>=MIN_FIN){p.fin=t;if(!r.dl)r.dl=Date.now()+20000;check(r)}}
 });
 ws.on('close',()=>leave(p));ws.on('error',()=>{});});
setInterval(()=>rooms.forEach(r=>{if(r.st!='race')return;const snap=[];r.players.forEach(p=>{if(p.s)snap.push([p.id,...p.s])});if(snap.length)bc(r,{t:'snap',p:snap});check(r)}),66);
setInterval(()=>wss.clients.forEach(ws=>{if(ws.dead){return ws.terminate()}ws.dead=true;ws.ping()}),30000);
wss.on('connection',ws=>{ws.dead=false;ws.on('pong',()=>ws.dead=false)});
srv.listen(PORT,()=>console.log('Apex server listening on',PORT));
