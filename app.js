'use strict';
const $ = id => document.getElementById(id);
const { parseNames, randomIndex, MAX_PARTICIPANTS } = MarbleCore;
const canvas = $('track'), ctx = canvas.getContext('2d');
const palette = ['#e77850', '#8d9f73', '#deb65b', '#87aaa6', '#b298b1', '#7395b7', '#cc9470', '#a1a76a'];
let names = [], entrants = [], winner = -1, state = 'ready', started = 0, duration = 8500, frame = 0, progress = 0;
let events = [], lastFeed = '';
let width = 0, height = 0, route = [], lengths = [], totalLength = 0;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const browserState = MarbleBrowserState;
const saved = browserState.load();
const validHistory = row => row && typeof row.name === 'string' && Number.isFinite(row.time) && row.time >= 0 && row.time <= 8640000000000000;
let history = Array.isArray(saved.value?.history) ? saved.value.history.filter(validHistory).slice(0, 20) : [];
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
function renderHistory() {
  const rows = history.map(row => {
    const item = document.createElement('li');
    const name = document.createElement('strong'); name.textContent = row.name;
    const time = document.createElement('time'); time.textContent = dateFormat.format(row.time);
    time.dateTime = new Date(row.time).toISOString();
    item.append(name, time); return item;
  });
  $('history-list').replaceChildren(...rows);
  $('history-empty').hidden = rows.length > 0;
  $('history-clear').disabled = rows.length === 0 || state === 'running';
}
function saveState() {
  const ok = browserState.save({ names: $('names').value, history });
  $('stored-state').textContent = ok ? '이 브라우저에 자동 저장됩니다.' : '이 브라우저에서 저장할 수 없어 현재 화면에만 남아요.';
}

function makeRoute() {
  route = [];
  const left = 35, right = width - 35, top = 62, gap = (height - 125) / 2, radius = gap / 2;
  // Three lanes connected by semicircular bends, in normalized race order.
  const add = (x,y) => route.push({x,y});
  for (let i=0;i<=40;i++) add(left+(right-left-radius)*i/40, top);
  for (let i=1;i<=30;i++){const a=-Math.PI/2+Math.PI*i/30;add(right-radius+Math.cos(a)*radius, top+radius+Math.sin(a)*radius);}
  for (let i=1;i<=40;i++) add(right-radius-(right-left-2*radius)*i/40, top+gap);
  for (let i=1;i<=30;i++){const a=-Math.PI/2-Math.PI*i/30;add(left+radius+Math.cos(a)*radius, top+gap+radius+Math.sin(a)*radius);}
  for (let i=1;i<=40;i++) add(left+radius+(right-left-radius)*i/40, top+gap*2);
  lengths=[0]; totalLength=0;
  for(let i=1;i<route.length;i++){totalLength+=Math.hypot(route[i].x-route[i-1].x,route[i].y-route[i-1].y);lengths.push(totalLength);}
}
function position(p) {
  const distance=Math.max(0,Math.min(1,p))*totalLength;
  let i=1;while(i<lengths.length-1 && lengths[i]<distance)i++;
  const a=route[i-1],b=route[i],t=(distance-lengths[i-1])/(lengths[i]-lengths[i-1] || 1);
  return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
}
function resize(){const box=canvas.getBoundingClientRect();width=box.width;height=box.height;const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);makeRoute();draw();}
function path(){ctx.beginPath();route.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));}
function hud(text, kind = '') {
  const node = $('race-feed');
  node.textContent = text;
  node.dataset.kind = kind;
}
function ballPoint(index, t) {
  const pos = position(MarbleItems.distance(entrants[index], index, t, events));
  return { x: pos.x, y: pos.y + ((index % 3)-1) * 6 };
}
function itemBox(x, y, color, scale=1) {
  ctx.save(); ctx.translate(x,y); ctx.rotate(Math.PI/4); ctx.scale(scale,scale);
  ctx.fillStyle=color; ctx.strokeStyle='#fff9ec'; ctx.lineWidth=2;
  ctx.fillRect(-8,-8,16,16); ctx.strokeRect(-8,-8,16,16); ctx.restore();
  ctx.font='bold 10px system-ui'; ctx.textAlign='center'; ctx.textBaseline='middle';
  ctx.fillStyle='#fff'; ctx.fillText('?',x,y); ctx.textBaseline='alphabetic';
}
function drawItems(layer) {
  // The checkpoints and items are cartoon animation only; the random result is separate.
  if (state === 'ready' && layer === 'track') {
    for (const p of [.20,.43,.64,.82]) {
      const q=position(p); itemBox(q.x,q.y-9,'#7859b8',.78);
    }
  }
  if (state !== 'running') return;
  for (const e of events) {
    const from=ballPoint(e.actor, e.use);
    const target=ballPoint(e.target, progress);
    const now=MarbleItems.phase(progress,e);
    const color=e.kind==='bubble'?'#008fbd':'#56862e';
    if (layer==='track' && progress < e.collect && progress >= e.collect-.13) {
      const box=ballPoint(e.actor,e.collect); itemBox(box.x,box.y,color);
    }
    if (layer==='track' && e.kind==='slime' && (now==='use' || now==='hit')) {
      const spot=ballPoint(e.target,e.hit);
      ctx.save(); ctx.translate(spot.x,spot.y); ctx.rotate(-.22);
      ctx.fillStyle='#74a83299'; ctx.strokeStyle='#52762d';ctx.lineWidth=1.4;
      ctx.beginPath();ctx.ellipse(0,0,19,8,0,0,Math.PI*2);ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.ellipse(-7,-2,7,2.7,0,0,Math.PI*2);
      ctx.fillStyle='#d1ec92';ctx.fill();ctx.restore();
    }
    if (layer!=='overlay') continue;
    if (now==='collect') {
      const actor=ballPoint(e.actor,progress); itemBox(actor.x,actor.y-20,color,.82);
    }
    if (e.kind==='bubble' && now==='use') {
      const t=(progress-e.use)/(e.hit-e.use);
      const x=from.x+(target.x-from.x)*t;
      const y=from.y+(target.y-from.y)*t-Math.sin(Math.PI*t)*22;
      ctx.beginPath();ctx.moveTo(from.x,from.y);ctx.quadraticCurveTo((from.x+x)/2,(from.y+y)/2-10,x,y);
      ctx.strokeStyle='#43b8d77d';ctx.lineWidth=3;ctx.stroke();
      ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fillStyle='#82dcf3a9';ctx.fill();
      ctx.strokeStyle='#007fa7';ctx.lineWidth=2;ctx.stroke();
      ctx.beginPath();ctx.arc(x-3,y-3,2.8,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();
    }
    if (now==='hit') {
      const age=(progress-e.hit)/.12;
      ctx.save();ctx.globalAlpha=1-age*.78;
      ctx.strokeStyle=color;ctx.lineWidth=2.5;
      if (e.kind==='bubble') {
        ctx.beginPath();ctx.arc(target.x,target.y,13+age*5,0,Math.PI*2);
        ctx.fillStyle='#8fe7ff65';ctx.fill();ctx.stroke();
      }
      for (let i=0;i<7;i++) {
        const a=i*Math.PI*2/7;
        const r=12+age*23;
        ctx.beginPath();
        ctx.moveTo(target.x+Math.cos(a)*r,target.y+Math.sin(a)*r);
        ctx.lineTo(target.x+Math.cos(a)*(r+5),target.y+Math.sin(a)*(r+5));ctx.stroke();
      }
      ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillStyle=color;
      const x=Math.max(31,Math.min(width-31,target.x));
      ctx.fillText('감속!',x,target.y-24-age*7);ctx.restore();
    }
  }
}
function updateRaceFeed() {
  const event = events.find(e=>MarbleItems.phase(progress,e));
  const phase = event ? MarbleItems.phase(progress,event) : '';
  const key = event ? event.kind + event.hit + phase : '';
  if (key===lastFeed) return;
  lastFeed=key;
  if (!event) return;
  const actor=entrants[event.actor].name, target=entrants[event.target].name;
  if (phase==='collect') hud(actor+' · 아이템 획득','collect');
  if (phase==='use') hud(actor+(event.kind==='bubble'?' · 물풍선 발사!':' · 미끌 젤리 설치!'),event.kind);
  if (phase==='hit') hud(target+(event.kind==='bubble'?' · 물풍선에 맞아 감속!':' · 젤리에 미끄러져 감속!'),'hit');
}

function draw(){
  if(!route.length)return;
  ctx.clearRect(0,0,width,height);
  ctx.fillStyle='#d8ddce';for(let x=10;x<width;x+=18)for(let y=15;y<height;y+=18){ctx.beginPath();ctx.arc(x,y,.65,0,Math.PI*2);ctx.fill();}
  ctx.lineCap='round';ctx.lineJoin='round';path();ctx.strokeStyle='#d4dac8';ctx.lineWidth=39;ctx.stroke();path();ctx.strokeStyle='#fafbf3';ctx.lineWidth=35;ctx.stroke();path();ctx.strokeStyle='#e6e9db';ctx.lineWidth=1;ctx.setLineDash([3,7]);ctx.stroke();ctx.setLineDash([]);
  const first=route[0],last=route[route.length-1];ctx.font='9px Arial';ctx.fillStyle='#939e83';ctx.textAlign='left';ctx.fillText('START',first.x-16,first.y-29);ctx.textAlign='right';ctx.fillText('FINISH',last.x+16,last.y+36);
  for(let x=0;x<2;x++)for(let y=0;y<6;y++){ctx.fillStyle=(x+y)%2?'#f8f9f0':'#899777';ctx.fillRect(last.x-6+x*6,last.y-18+y*6,6,6);}
  drawItems('track');
  const balls=entrants.length?entrants:Array.from({length:5},(_,i)=>({name:'',color:palette[i],finish:.9,phase:i}));
  const ordered=balls.map((ball,i)=>({ball,i}));if(winner>=0)ordered.sort((a,b)=>(a.i===winner)-(b.i===winner));
  for(const {ball,i} of ordered){
    let p=state==='ready'?i*Math.min(.028,.8/Math.max(1,balls.length-1)):MarbleItems.distance(ball,i,progress,events);
    const point=position(p),offset=state==='ready'?0:((i%3)-1)*6;
    const r=entrants.length>30?6:9;
    ctx.beginPath();ctx.arc(point.x,point.y+offset+2,r,0,Math.PI*2);ctx.fillStyle='#38422a20';ctx.fill();
    ctx.beginPath();ctx.arc(point.x,point.y+offset,r,0,Math.PI*2);ctx.fillStyle=ball.color;ctx.fill();ctx.strokeStyle='#ffffffbd';ctx.lineWidth=1.5;ctx.stroke();
    ctx.beginPath();ctx.arc(point.x-2.5,point.y+offset-3,r*.22,0,Math.PI*2);ctx.fillStyle='#ffffff80';ctx.fill();
    if(ball.name && (balls.length<=12 || (state==='done' && i===winner))){ctx.font=(i===winner && state==='done'?'bold ':'')+'10px Arial';ctx.textAlign='center';ctx.fillStyle='#4d5943';const label=ball.name.length>9?ball.name.slice(0,8)+'…':ball.name;ctx.fillText(label,Math.max(32,Math.min(width-32,point.x)),point.y+offset-16-(i%2)*12);}
  }
  drawItems('overlay');
}
function updateInput(){
  if(state==='running')return;
  saveState();
  names=parseNames($('names').value);$('count').textContent=names.length+'명';
  $('input-error').textContent=names.length>MAX_PARTICIPANTS?'참가자는 최대 100명까지 입력할 수 있어요.':'';
  state='ready';winner=-1;progress=0;events=[];lastFeed='';hud('아이템 박스를 지나면 물풍선이나 미끌 젤리가 나와요.');entrants=names.slice(0,100).map((name,i)=>({name,color:palette[i%palette.length]}));
  $('empty-note').hidden=names.length>0;$('status').textContent='준비 중';$('status').classList.remove('running');$('again').disabled=true;
  $('result').replaceChildren();const p=document.createElement('p');p.className='result-placeholder';p.textContent='행운의 자리가 비어 있어요.';const s=document.createElement('span');s.textContent='구슬이 도착하면 당첨자를 알려드릴게요.';$('result').append(p,s);draw();
}
function setBusy(busy){for(const id of ['names','sample','clear','start'])$(id).disabled=busy;$('again').disabled=busy;$('skip').hidden=!busy;$('track-note').hidden=busy;}
function start(){
  names=parseNames($('names').value);
  if(names.length<2 || names.length>100){$('input-error').textContent=names.length<2?'참가자를 2명 이상 입력해주세요.':'참가자는 최대 100명까지 입력할 수 있어요.';$('names').focus();return;}
  try{winner=randomIndex(names.length);}catch(error){$('input-error').textContent='이 브라우저에서 안전한 난수를 사용할 수 없어요. 최신 브라우저에서 실행해주세요.';return;}
  $('input-error').textContent='';entrants=names.map((name,i)=>({name,color:palette[i%palette.length],finish:i===winner?1:.72+Math.random()*.23,power:.8+Math.random()*.7}));
  events=MarbleItems.plan(entrants);lastFeed='';hud('출발! 아이템 박스까지 달려요.','collect');
  state='running';renderHistory();progress=0;started=performance.now();duration=reducedMotion.matches?0:8500;setBusy(true);$('empty-note').hidden=true;$('status').textContent='구르는 중';$('status').classList.add('running');
  $('result').textContent='구슬이 달리고 있어요. 잠시 후 당첨자를 알려드릴게요.';
  cancelAnimationFrame(frame);if(!duration){finish();return;}frame=requestAnimationFrame(tick);
}
function tick(now){progress=Math.min(1,(now-started)/duration);updateRaceFeed();draw();if(progress>=1)finish();else frame=requestAnimationFrame(tick);}
function finish(){
  if(state!=='running')return;
  cancelAnimationFrame(frame);progress=1;state='done';setBusy(false);hud('결승선 도착! 아이템은 연출이고 당첨 확률은 모두 같아요.');$('status').textContent='도착 완료';$('status').classList.remove('running');
  const p=document.createElement('p');p.className='winner';p.textContent=names[winner];const s=document.createElement('span');s.textContent=`축하해요! ${names.length}명 중 오늘의 주인공으로 뽑혔어요. (입력 순서 ${winner+1}번)`;
  $('result').replaceChildren(p,s);
  history = [{ name: names[winner], time: Date.now() }, ...history].slice(0, 20); renderHistory(); saveState(); draw();
}
$('names').addEventListener('input',updateInput);$('start').addEventListener('click',start);$('again').addEventListener('click',start);$('skip').addEventListener('click',finish);
$('sample').addEventListener('click',()=>{$('names').value='김바악\n이행운\n박구슬\n최럭키\n정반짝\n윤두근';updateInput();});
$('clear').addEventListener('click',()=>{$('names').value='';updateInput();$('names').focus();});
$('history-clear').addEventListener('click',()=>{
  if(state==='running' || !history.length || !window.confirm('이 브라우저의 추첨 기록을 모두 지울까요?')) return;
  history=[];renderHistory();saveState();
});
$('names').value = browserState.readOpt(window.location.search) ?? (typeof saved.value?.names === 'string' ? saved.value.names : '');
new ResizeObserver(resize).observe(canvas.parentElement);renderHistory();updateInput();
