'use strict';
const $ = id => document.getElementById(id);
const { parseNames, randomOrder, normalizeCount, selectedRanks, MAX_PARTICIPANTS } = MarbleCore;
const canvas = $('track'), ctx = canvas.getContext('2d');
const palette = ['#e77850', '#8d9f73', '#deb65b', '#87aaa6', '#b298b1', '#7395b7', '#cc9470', '#a1a76a'];
let names = [], entrants = [], picked = [], state = 'ready', started = 0, duration = 8500, frame = 0, progress = 0;
let events = [], lastFeed = '';
let width=0,height=0,cameraLeft=0,currentDuration=8500;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const browserState = MarbleBrowserState;
const saved = browserState.load();
const params = new URLSearchParams(window.location.search);
const linkMode = params.get('mode');
const linkCount = params.get('count');
let drawCount = /^\d+$/.test(linkCount ?? '') ? Number(linkCount) : saved.value?.count ?? 1;
$('draw-mode').value = linkMode === 'first' || linkMode === 'last' ? linkMode : saved.value?.mode === 'last' ? 'last' : 'first';
const pickedClass = 'winner';
const validHistory = row => row && typeof row.name === 'string' && Number.isFinite(row.time) && row.time >= 0 && row.time <= 8640000000000000;
let history = Array.isArray(saved.value?.history) ? saved.value.history.filter(validHistory).slice(0, 20) : [];
const dateFormat = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short' });
function renderHistory() {
  const rows = history.map(row => {
    const item = document.createElement('li');
    const name = document.createElement('strong'); name.textContent = row.name;
    if (!(row.mode === 'first' && row.picks?.length === 1) && Array.isArray(row.picks) && row.picks.length > 0 && row.picks.length <= MAX_PARTICIPANTS &&
        row.picks.every(pick => typeof pick?.name === 'string' && Number.isInteger(pick.rank))) {
      name.textContent = (row.mode === 'last' ? '늦게 도착한 순' : '먼저 도착한 순') + ' · ' +
        row.picks.map(pick => `${pick.rank}등 ${pick.name}`).join(', ');
    }
    const time = document.createElement('time'); time.textContent = dateFormat.format(row.time);
    time.dateTime = new Date(row.time).toISOString();
    item.append(name, time); return item;
  });
  $('history-list').replaceChildren(...rows);
  $('history-empty').hidden = rows.length > 0;
  $('history-clear').disabled = rows.length === 0 || state === 'running';
}
function saveState() {
  const ok = browserState.save({ names: $('names').value, history, mode: $('draw-mode').value, count: drawCount });
  $('stored-state').textContent = ok ? '이 브라우저에 자동 저장됩니다.' : '이 브라우저에서 저장할 수 없어 현재 화면에만 남아요.';
}

function position(p, index=0) {
  return {x:MarbleSide.START+MarbleSide.DISTANCE*p-cameraLeft,
    y:MarbleSide.lane(index,entrants.length||4,height)};
}
function resize(){
  const box=canvas.getBoundingClientRect();width=box.width;height=box.height;
  const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(width*dpr);
  canvas.height=Math.round(height*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);
  draw();
}

function hud(text, kind = '') {
  const node = $('race-feed');
  node.textContent = text;
  node.dataset.kind = kind;
}
function ballPoint(index, t) {
  const pos=position(MarbleItems.distance(entrants[index],index,t,events),index);
  return pos;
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
      const actor=ballPoint(e.actor,progress); itemBox(actor.x,actor.y-42,color,.82);
    }
    if (e.kind==='bubble' && now==='use') {
      const t=(progress-e.use)/(e.hit-e.use);
      const x=from.x+(target.x-from.x)*t;
      const y=from.y-13+(target.y-from.y)*t-Math.sin(Math.PI*t)*22;
      ctx.beginPath();ctx.moveTo(from.x,from.y-13);ctx.quadraticCurveTo((from.x+x)/2,(from.y+y)/2-14,x,y);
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
        ctx.beginPath();ctx.arc(target.x,target.y-12,15+age*5,0,Math.PI*2);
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
  if(!width||!height)return;
  const racers=entrants.length?entrants:MarbleSide.pokemon.map(()=>({name:''}));
  const positions=racers.map((ball,i)=>state==='ready'?0:MarbleItems.distance(ball,i,progress,events));
  const leader=Math.max(0,...positions);
  const view=MarbleSide.camera(leader,width);
  cameraLeft=state==='running'?cameraLeft+(view-cameraLeft)*.28:view;
  MarbleSide.backdrop(ctx,width,height,cameraLeft,leader);
  drawItems('track');
  const ordered=racers.map((ball,i)=>({ball,i,point:position(positions[i],i)}))
    .sort((a,b)=>a.point.y-b.point.y);
  for(const {ball,i,point} of ordered){
    if(state==='ready')point.x+=22*(i%3)+Math.floor(i%12/3)*9;
    if(point.x < -50 || point.x > width+50)continue;
    const couple=progress*currentDuration/68+i*.66;
    const hit=state==='running'&&events.some(e=>e.target===i&&MarbleItems.phase(progress,e)==='hit');
    const stride=state==='running'?Math.sin(couple)*(hit?.45:1):0;
    const wobble=hit?Math.sin(couple*1.6):0;
    const pixels=width<400?(racers.length>14?1.55:2):racers.length>25?1.8:2.55;
    MarbleSide.sprite(ctx,i%MarbleSide.pokemon.length,point,pixels,stride,wobble);
    const named=ball.name&&(state==='done'&&picked.some(pick=>pick.index===i)||racers.length<=12);
    if(named){
      ctx.textAlign='center';ctx.font='bold 11px system-ui';
      const name=Array.from(ball.name);
      const label=name.length>9?name.slice(0,8).join('')+'…':ball.name;
      const y=point.y-16*pixels,x=Math.max(31,Math.min(width-31,point.x+3));
      ctx.lineWidth=3;ctx.strokeStyle='#fff7de';ctx.strokeText(label,x,y);
      ctx.fillStyle='#314533';ctx.fillText(label,x,y);
    }
  }
  drawItems('overlay');
}

function updateOptions(){
  const limit = Math.min(MAX_PARTICIPANTS, Math.max(1, names.length));
  drawCount = normalizeCount(drawCount, limit);
  $('draw-count').replaceChildren(...Array.from({length: limit}, (_, i) => new Option(`${i+1}명`, i+1)));
  $('draw-count').value = String(drawCount);
  $('draw-summary').textContent = $('draw-mode').value === 'last'
    ? `꼴찌부터 ${drawCount}명을 뽑아요.` : `1등부터 ${drawCount}명을 뽑아요.`;
}

function updateInput(){
  if(state==='running')return;
  names=parseNames($('names').value);$('count').textContent=names.length+'명';
  updateOptions();saveState();
  $('input-error').textContent=names.length>MAX_PARTICIPANTS?'참가자는 최대 100명까지 입력할 수 있어요.':'';
  state='ready';picked=[];progress=0;events=[];lastFeed='';hud('아이템 박스를 지나면 물풍선이나 미끌 젤리가 나와요.');entrants=names.slice(0,100).map((name,i)=>({name,color:palette[i%palette.length]}));
  $('empty-note').hidden=names.length>0;$('status').textContent='준비 중';$('status').classList.remove('running');$('again').disabled=true;
  $('result').replaceChildren();const p=document.createElement('p');p.className='result-placeholder';p.textContent='행운의 자리가 비어 있어요.';const s=document.createElement('span');s.textContent='포켓몬이 도착하면 당첨자를 알려드릴게요.';$('result').append(p,s);draw();
}
function setBusy(busy){for(const id of ['names','sample','clear','start','draw-mode','draw-count'])$(id).disabled=busy;$('again').disabled=busy;$('skip').hidden=!busy;$('track-note').hidden=busy;}
function start(){
  if(state==='running')return;
  names=parseNames($('names').value);
  if(names.length<2 || names.length>100){$('input-error').textContent=names.length<2?'참가자를 2명 이상 입력해주세요.':'참가자는 최대 100명까지 입력할 수 있어요.';$('names').focus();return;}
  let order;
  try{order=randomOrder(names.length);}catch(error){$('input-error').textContent='이 브라우저에서 안전한 난수를 사용할 수 없어요. 최신 브라우저에서 실행해주세요.';return;}
  const mode = $('draw-mode').value;
  picked = selectedRanks(order, mode, drawCount);
  const finishTimes = [];
  order.forEach((index, rank) => { finishTimes[index] = .922 + .078 * rank / (order.length - 1); });
  $('input-error').textContent='';entrants=names.map((name,i)=>({name,color:palette[i%palette.length],finish:1,finishAt:finishTimes[i],power:.91+Math.random()*.18}));
  events=MarbleItems.plan(entrants);lastFeed='';hud('출발! 아이템 박스까지 달려요.','collect');
  state='running';renderHistory();progress=0;cameraLeft=0;started=performance.now();duration=reducedMotion.matches?0:8500;currentDuration=duration;setBusy(true);$('empty-note').hidden=true;$('status').textContent='달리는 중';$('status').classList.add('running');
  $('result').textContent='포켓몬이 달리고 있어요. 잠시 후 당첨자를 알려드릴게요.';
  cancelAnimationFrame(frame);if(!duration){finish();return;}
  if(window.matchMedia('(max-width:620px)').matches) canvas.scrollIntoView({block:'center',behavior:'smooth'});
  frame=requestAnimationFrame(tick);
}
function tick(now){const elapsed=Math.min(1,(now-started)/duration);
  // Give the finish order more screen time, after all item effects have cleared.
  progress=elapsed < .80 ? elapsed * (.922 / .80) : .922 + (elapsed - .80) * (.078 / .20);
  updateRaceFeed();draw();if(elapsed>=1)finish();else frame=requestAnimationFrame(tick);}
function finish(){
  if(state!=='running')return;
  cancelAnimationFrame(frame);progress=1;state='done';setBusy(false);hud('결승선 도착! 아이템은 연출이고 당첨 확률은 모두 같아요.');$('status').textContent='도착 완료';$('status').classList.remove('running');
  const mode = $('draw-mode').value;
  const summary=document.createElement('p');summary.className='selection-summary';
  summary.textContent=`${names.length}명 중 ${picked.length}명 선정 · ${mode === 'last' ? '꼴찌부터' : '1등부터'}`;
  const list=document.createElement('ol');list.className='picked-list';list.setAttribute('aria-label','선정된 참가자');
  const picks = picked.map(({index, rank}) => {
    const item=document.createElement('li');
    const badge=document.createElement('span');badge.className='rank-badge';
    badge.textContent=rank===names.length ? `${rank}등 (꼴찌)` : `${rank}등`;
    const label=document.createElement('strong');label.className=pickedClass;label.textContent=names[index];
    const input=document.createElement('span');input.className='input-index';input.textContent=`입력 ${index+1}번`;
    item.append(badge,label,input);list.append(item);
    return {name:names[index], rank};
  });
  $('result').replaceChildren(summary,list);
  history = [{ name: picks[0].name, time: Date.now(), mode, picks }, ...history].slice(0, 20); renderHistory(); saveState(); draw();
}
$('names').addEventListener('input',updateInput);$('start').addEventListener('click',start);$('again').addEventListener('click',start);$('skip').addEventListener('click',finish);
$('draw-mode').addEventListener('change',()=>{updateOptions();saveState();});
$('draw-count').addEventListener('change',()=>{drawCount=Number($('draw-count').value);updateOptions();saveState();});
$('sample').addEventListener('click',()=>{$('names').value='김바악\n이행운\n박구슬\n최럭키\n정반짝\n윤두근';updateInput();});
$('clear').addEventListener('click',()=>{$('names').value='';updateInput();$('names').focus();});
$('history-clear').addEventListener('click',()=>{
  if(state==='running' || !history.length || !window.confirm('이 브라우저의 추첨 기록을 모두 지울까요?')) return;
  history=[];renderHistory();saveState();
});
$('names').value = browserState.readOpt(window.location.search) ?? (typeof saved.value?.names === 'string' ? saved.value.names : '');
new ResizeObserver(resize).observe(canvas.parentElement);renderHistory();updateInput();
