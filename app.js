'use strict';
const $ = id => document.getElementById(id);
const { parseNames, randomOrder, normalizeCount, selectedRanks, MAX_PARTICIPANTS } = MarbleCore;
const canvas = $('track'), ctx = canvas.getContext('2d');
const raceAudio=globalThis.MarbleRaceAudio;
const palette = ['#e77850', '#8d9f73', '#deb65b', '#87aaa6', '#b298b1', '#7395b7', '#cc9470', '#a1a76a'];
let names = [], entrants = [], picked = [], state = 'ready', started = 0, duration = 8500, frame = 0, progress = 0;
let events = [], lastFeed = '';
let width=0,height=0,cameraLeft=0,currentDuration=8500;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const browserState = MarbleBrowserState;
const saved = browserState.load();
let track=MarbleSide.trackSpec(saved.value?.raceSeconds);
$('race-seconds').value=String(track.duration/1000);
let pokemonChoices = Array.isArray(saved.value?.pokemonChoices) ? saved.value.pokemonChoices : [];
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
  const ok = browserState.save({ names: $('names').value, history, pokemonChoices, raceSeconds:track.duration/1000, mode: $('draw-mode').value, count: drawCount });
  $('stored-state').textContent = ok ? '이 브라우저에 자동 저장됩니다.' : '이 브라우저에서 저장할 수 없어 현재 화면에만 남아요.';
}

function position(p, index=0) {
  return {x:MarbleSide.START+track.distance*p-cameraLeft,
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
function drawItems(layer) {
  const paint = (kind,x,y,size=2) => MarbleSide.itemSprite(ctx,kind,x,y,size);
  const snap = (color,x,y,size) => {
    ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),size,size);
  };
  if (state === 'ready' && layer === 'track') {
    // Keep the first box visible on narrow screens, even before the race starts.
    for (const p of [.079,.20,.43,.64,.82]) {
      const q=position(p*MarbleSide.DISTANCE/track.distance);paint('crate',q.x,q.y-12,2);
    }
  }
  if (state !== 'running') return;
  for (const e of events) {
    const target=ballPoint(e.target,progress);
    const phase=MarbleItems.phase(progress,e);
    const bubble=e.kind==='bubble', banana=e.kind==='banana';
    const item=bubble?'balloon':banana?'banana':e.kind;
    const big=e.size==='large', px=big?3:2;
    const now=ballPoint(e.actor,progress);
    if (layer==='overlay' && e.kind==='shield' && progress>=e.hit && progress<(e.shieldEnd??e.hit)) {
      const cx=now.x, cy=now.y-15;
      for(let i=0;i<6;i++){
        const theta=i*Math.PI/3+(progress-e.hit)*85;
        snap(i%2?'#a6e28e':'#62b77c',cx+25*Math.cos(theta),cy+21*Math.sin(theta),i%2?4:3);
      }
    }
    if (layer==='overlay' && e.kind==='skate' && progress>=e.hit && progress<(e.effectEnd??e.hit)) {
      for(let i=0;i<3;i++){
        const d=19+i*6+((progress-e.hit)*currentDuration%120)/12;
        ctx.globalAlpha=.58-i*.13;
        snap(i%2?'#b1e6f2':'#e9fff7',now.x-d,now.y-i*4+2,Math.max(2,4-i));
      }
      ctx.globalAlpha=1;
    }
    if (layer==='track' && progress < e.collect && progress >= e.collect-.13*(e.scale ?? 1)) {
      const box=ballPoint(e.actor,e.collect);paint('crate',box.x,box.y-13,2);
    }
    if (layer==='track' && banana && phase==='hit' && !e.blocked) {
      const spot=ballPoint(e.target,e.hit);
      paint('banana',spot.x,spot.y+4,progress-e.hit>(e.flash??.12*(e.scale??1))*.55?1:px);
    }
    if (layer!=='overlay') continue;
    if (phase==='collect') {
      const actor=ballPoint(e.actor,progress);
      const bob=2*Math.round(Math.sin((progress-e.collect)*110/(e.scale ?? 1)));
      paint(item,actor.x,actor.y-45+bob,px);
      snap('#fff5ba',actor.x-20,actor.y-47+bob,3);
      snap('#fff5ba',actor.x+17,actor.y-54+bob,2);
    }
    if (phase==='use' && (bubble||banana)) {
      const t=(progress-e.use)/(e.hit-e.use);
      // Follow the moving thrower so a rear toss reads as backward on screen.
      const from=now, landing=target;
      const startY=from.y-13,endY=landing.y+(bubble?-13:4);
      const flight=p=>({
        x:from.x+(landing.x-from.x)*p,
        y:startY+(endY-startY)*p-Math.sin(Math.PI*p)*(bubble?24:42)
      });
      for(let i=3;i>0;i--){
        const trail=flight(Math.max(0,t-.055*i));
        snap(bubble?(i===1?'#d9fff6':'#81cde2'):(i===1?'#fff2aa':'#e8ae42'),trail.x,trail.y,5-i);
      }
      const ball=flight(t);
      if(bubble)paint('balloon',ball.x,ball.y,px);
      else{
        ctx.save();ctx.translate(ball.x,ball.y);ctx.rotate(Math.sin(Math.PI*t)*1.2);
        paint('banana',0,0,px);ctx.restore();
      }
    }
    if (phase==='hit' && target.x>=-24 && target.x<=width+24) {
      const age=Math.min(1,(progress-e.hit)/(e.flash??.12*(e.scale??1)));
      ctx.save();ctx.globalAlpha=1-age*.82;
      const outcome=e.blocked?'방어!':e.kind==='skate'?'따라잡자!':e.kind==='shield'?'방패!':'감속!';
      const tone=e.blocked||e.kind==='shield'?'#37865c':e.kind==='skate'?'#399b82':bubble?'#245886':'#795428';
      if (e.blocked) {
        paint('shield',target.x-8-age*11,target.y-17,1);
        paint('shield',target.x+8+age*11,target.y-20,1);
      } else if (e.kind==='shield'||e.kind==='skate') {
        paint(item,target.x,target.y-29,2);
      } else if (bubble) {
        paint('water',target.x,target.y-13,age<.35?px+1:px);
      }
      for (const [dx,dy] of [[-7,-5],[8,-6],[-5,3],[5,1],[-2,-9]]) {
        const gap=2+Math.round(age*2);
        snap(e.blocked||!banana&&!bubble?'#79cf94':bubble?'#60b2d8':'#e9b544',target.x+dx*gap,target.y-14+dy*gap,age<.55?4:2);
      }
      ctx.font='bold 11px monospace';ctx.textAlign='center';
      const x=Math.max(26,Math.min(width-26,target.x)), y=target.y-31-Math.round(age*8);
      ctx.lineWidth=3;ctx.strokeStyle='#fff5df';ctx.strokeText(outcome,x,y);
      ctx.fillStyle=tone;ctx.fillText(outcome,x,y);
      ctx.restore();
    }
  }
}
function updateRaceFeed() {
  const event = events.filter(e=>MarbleItems.phase(progress,e)).at(-1);
  const phase = event ? MarbleItems.phase(progress,event) : '';
  const key = event ? event.kind + event.hit + phase : '';
  if (key===lastFeed) return;
  lastFeed=key;
  if (!event) return;
  const actor=entrants[event.actor].name, target=entrants[event.target].name;
  const labels={bubble:'물풍선',banana:'바나나껍질',shield:'나뭇잎 방패',skate:'스케이트보드'};
  const label=labels[event.kind], power=event.size==='large'?'큰 ':event.size==='small'?'작은 ':'';
  if (phase==='collect'){
    hud(actor+' · '+power+label+' 획득','collect');
    raceAudio?.cue('collect');
  }
  if (phase==='use') {
    if(event.kind==='bubble'||event.kind==='banana')
      hud(actor+' · '+power+label+' 투척!',event.kind);
    else hud(actor+' · '+label+' 사용!',event.kind);
  }
  if (phase==='hit') {
    raceAudio?.cue(event.blocked?'blocked':event.kind,event.size==='large');
    if(event.blocked) hud(target+' · 방패로 '+label+' 방어!','shield');
    else if(event.kind==='shield') hud(actor+' · 다음 공격 한 번 방어!','shield');
    else if(event.kind==='skate') hud(actor+' · 스케이트보드 타고 슝!','skate');
    else hud(target+' · '+power+label+(event.kind==='bubble'?'에 갇혀 둥실! 감속!':' 밟고 빙글빙글! 감속!'),'hit');
  }
}


function drawMinimap(positions,racers,focus){
  const panel=$('race-minimap');panel.hidden=state==='done'||!entrants.length;
  const map=$('minimap-canvas'),box=map.getBoundingClientRect();
  if(!box.width||!box.height)return;
  const dpr=Math.min(window.devicePixelRatio||1,2);
  if(map.width!==Math.round(box.width*dpr)||map.height!==Math.round(box.height*dpr)){
    map.width=Math.round(box.width*dpr);map.height=Math.round(box.height*dpr);
  }
  const mc=map.getContext('2d');mc.setTransform(dpr,0,0,dpr,0,0);
  const w=box.width,h=box.height,pad=9,span=w-pad*2;
  const data=MarbleSide.minimapState(positions,cameraLeft,width,track.distance,$('draw-mode').value);
  mc.clearRect(0,0,w,h);
  mc.fillStyle='#e9dfc6';mc.fillRect(pad,16,span,39);
  for(let row=0;row<6;row++){
    mc.fillStyle='#d5c9aa';mc.fillRect(pad,20+row*6,span,1);
  }
  const left=pad+data.left*span,right=pad+data.right*span;
  mc.fillStyle='#719acb30';mc.fillRect(left,15,Math.max(2,right-left),41);
  mc.strokeStyle='#4878ae';mc.lineWidth=1.5;mc.strokeRect(left,15,Math.max(2,right-left),41);
  const ordered=data.points.map((p,i)=>({p,i})).sort((a,b)=>(a.i===data.focus)-(b.i===data.focus));
  for(const {p,i} of ordered){
    const x=pad+p*span,y=20+(i%6)*6;
    mc.beginPath();mc.arc(x,y,i===data.focus?3.5:2.3,0,Math.PI*2);
    mc.fillStyle=i===data.focus?'#e66339':palette[i%palette.length];mc.fill();
    mc.lineWidth=i===data.focus?1.5:1;mc.strokeStyle=i===data.focus?'#623c22':'#ffffff';mc.stroke();
  }
  mc.font='9px system-ui';mc.fillStyle='#64705a';mc.textAlign='left';mc.fillText('출발',pad,10);
  mc.textAlign='right';mc.fillText('결승',w-pad,10);
  const mode=$('draw-mode').value==='last'?'꼴찌 추적':'선두 추적';
  const name=focus>=0&&racers[focus]?.name?racers[focus].name:'';
  const title=mode+(name?' · '+name:'');
  if($('minimap-title').textContent!==title)$('minimap-title').textContent=title;
  const text=positions.length?'완주 '+data.finished+'/'+positions.length+'명 · 화면 밖 '+data.offscreen+'명':'참가자를 입력해주세요';
  if($('minimap-status').textContent!==text)$('minimap-status').textContent=text;
  map.setAttribute('aria-label','전체 트랙 위치. 주황색 점은 추적 주자, 파란 테두리는 현재 시야. '+text);
}

function draw(){
  if(!width||!height)return;
  const racers=entrants.length?entrants:MarbleSide.pokemon.map((_,kind)=>({name:'',kind}));
  const positions=racers.map((ball,i)=>state==='ready'?0:MarbleItems.distance(ball,i,progress,events));
  const leader=Math.max(0,...positions);
  const focus=MarbleSide.focusIndex(positions,$('draw-mode').value);
  const view=MarbleSide.camera(focus>=0?positions[focus]:0,width,track.distance,$('draw-mode').value);
  cameraLeft=state==='running'?cameraLeft+(view-cameraLeft)*.28:view;
  MarbleSide.backdrop(ctx,width,height,cameraLeft,leader,track.distance);
  drawItems('track');
  const ordered=racers.map((ball,i)=>({ball,i,point:position(positions[i],i)}))
    .sort((a,b)=>a.point.y-b.point.y);
  for(const {ball,i,point} of ordered){
    if(state==='ready')point.x+=22*(i%3)+Math.floor(i%12/3)*9;
    if(point.x < -50 || point.x > width+50)continue;
    const couple=progress*currentDuration/68+i*.66;
    const impact=state==='running'&&events.find(e=>e.target===i&&!e.blocked&&(e.kind==='bubble'||e.kind==='banana')&&e.hit<=progress&&e.effectEnd>progress);
    const pixels=width<400?(racers.length>14?1.55:2):racers.length>25?1.8:2.55;
    const pose=MarbleSide.impactPose(impact,progress,pixels);
    const riding=state==='running'&&events.some(e=>e.kind==='skate'&&e.actor===i&&e.hit<=progress&&e.effectEnd>progress);
    const stride=state==='running'&&positions[i]<1&&!pose&&!riding?Math.sin(couple):0;
    if(riding)MarbleSide.itemSprite(ctx,'skate',point.x,point.y+2,pixels*.86);
    MarbleSide.sprite(ctx,ball.kind ?? i%MarbleSide.pokemon.length,point,pixels,stride,0,riding?{lift:pixels*2.2}:pose);
    if(pose?.bubble)MarbleSide.captiveBubble(ctx,point.x,point.y-pose.lift-pixels*8,pixels,pose.bubble);
    const named=ball.name&&(state==='done'&&picked.some(pick=>pick.index===i)||racers.length<=12||i===focus);
    if(named){
      ctx.textAlign='center';ctx.font='bold 11px system-ui';
      const name=Array.from(ball.name);
      const label=name.length>9?name.slice(0,8).join('')+'…':ball.name;
      const y=point.y-(pose?.lift||0)-(pose?.bubble?22:16)*pixels,x=Math.max(31,Math.min(width-31,point.x+3));
      ctx.lineWidth=3;ctx.strokeStyle='#fff7de';ctx.strokeText(label,x,y);
      ctx.fillStyle='#314533';ctx.fillText(label,x,y);
    }
  }
  drawItems('overlay');
  drawMinimap(entrants.length?positions:[],racers,entrants.length?focus:-1);
}


function renderFinishReactions(){
  const panel=$('finish-reactions');
  const mode=$('draw-mode').value, selected=new Set(picked.map(row=>row.index));
  const offsets={selected:Math.floor(Math.random()*3),other:Math.floor(Math.random()*6)};
  const counters={selected:0,other:0};
  const title=document.createElement('h3');title.textContent='결승선에서 한마디 · '+entrants.length+'명';
  const help=document.createElement('p');help.className='finish-reaction-help';help.textContent='선정된 포켓몬부터 표시해요. 아래로 내려 모두 볼 수 있어요.';
  const grid=document.createElement('div');grid.className='finish-reaction-grid';
  const finishOrder=MarbleItems.finishOrder(entrants,events);
  const order=[...picked.map(row=>row.index),...finishOrder.filter(index=>!selected.has(index))];
  for(const index of order){
    const rank=finishOrder.indexOf(index);
    const ball=entrants[index],chosen=selected.has(index),group=chosen?'selected':'other';
    const message=MarbleSide.reaction(mode,chosen,offsets[group]+counters[group]++);
    const card=document.createElement('article');
    card.className='finish-reaction '+message.tone;card.dataset.index=String(index);card.dataset.selected=String(chosen);
    const bubble=document.createElement('p');bubble.className='finish-bubble';bubble.textContent=message.text;
    const sprite=document.createElement('canvas');sprite.width=160;sprite.height=100;sprite.setAttribute('aria-hidden','true');
    const context=sprite.getContext('2d');context.scale(2,2);
    MarbleSide.sprite(context,ball.kind,{x:40,y:44},2.4,0,0);
    const label=document.createElement('strong');label.textContent=ball.name;
    const detail=document.createElement('span');detail.textContent=(rank+1)+'등 · 입력 '+(index+1)+'번'+(chosen?' · 선정':'');
    card.append(bubble,sprite,label,detail);grid.append(card);
  }
  panel.replaceChildren(title,help,grid);panel.hidden=false;panel.scrollTop=0;
}

function renderReadyResult(){
  const last=$('draw-mode').value==='last';
  const p=document.createElement('p');p.className='result-placeholder';
  p.textContent=last?'선정 결과를 기다리고 있어요.':'행운의 자리가 비어 있어요.';
  const s=document.createElement('span');
  s.textContent=last
    ? `모두 도착하면 꼴찌부터 ${drawCount}명을 알려드릴게요.`
    : `포켓몬이 도착하면 1등부터 ${drawCount}명의 당첨자를 알려드릴게요.`;
  $('result').replaceChildren(p,s);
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
  pokemonChoices = MarbleSide.reconcileChoices(names, pokemonChoices);
  track=MarbleSide.trackSpec($('race-seconds').value);
  $('track-length-help').textContent='속도는 그대로 · 10초 트랙의 '+(track.duration/10000)+'배 길이';
  $('race-time').textContent='0 / '+track.duration/1000+'초';
  updateOptions();renderPokemonPicker();saveState();
  $('input-error').textContent=names.length>MAX_PARTICIPANTS?'참가자는 최대 100명까지 입력할 수 있어요.':'';
  $('finish-reactions').hidden=true;$('finish-reactions').replaceChildren();
  state='ready';picked=[];progress=0;events=[];lastFeed='';hud('기본 속도는 같아요. 아이템이 순위를 바꿔요!');entrants=names.slice(0,100).map((name,i)=>({name,kind:pokemonChoices[i].kind,color:palette[i%palette.length]}));
  $('empty-note').hidden=names.length>0;$('status').textContent='준비 중';$('status').classList.remove('running');$('again').disabled=true;
  renderReadyResult();draw();
}
function setBusy(busy){$('pokemon-random').disabled=busy || !pokemonChoices.length;$('pokemon-participant').disabled=busy || !pokemonChoices.length;document.querySelectorAll('.pokemon-card').forEach(button=>button.disabled=busy || !pokemonChoices.length);for(const id of ['names','sample','clear','start','draw-mode','draw-count','race-seconds'])$(id).disabled=busy;$('again').disabled=busy;$('skip').hidden=!busy;$('track-note').hidden=busy;}
function start(){
  if(state==='running')return;
  names=parseNames($('names').value);
  if(names.length<2 || names.length>100){$('input-error').textContent=names.length<2?'참가자를 2명 이상 입력해주세요.':'참가자는 최대 100명까지 입력할 수 있어요.';$('names').focus();return;}
  let order;
  try{order=randomOrder(names.length);}catch(error){$('input-error').textContent='이 브라우저에서 안전한 난수를 사용할 수 없어요. 최신 브라우저에서 실행해주세요.';return;}
  const mode = $('draw-mode').value;
  const tieBreaks = [];
  order.forEach((index,rank)=>{tieBreaks[index]=rank;});
  $('input-error').textContent='';entrants=names.map((name,i)=>({name,kind:pokemonChoices[i].kind,color:palette[i%palette.length],tieBreak:tieBreaks[i]}));
  events=MarbleItems.plan(entrants,MarbleItems.uniformUnit,track.duration);
  picked=selectedRanks(MarbleItems.finishOrder(entrants,events),mode,drawCount);
  $('finish-reactions').hidden=true;$('finish-reactions').replaceChildren();lastFeed='';hud('출발! 초반 3초, 아이템이 연달아 나와요.','collect');
  state='running';renderHistory();progress=0;cameraLeft=0;started=performance.now();duration=reducedMotion.matches?0:track.duration;currentDuration=track.duration;setBusy(true);$('empty-note').hidden=true;$('status').textContent='달리는 중';$('status').classList.add('running');
  $('result').textContent=mode==='last'?'포켓몬이 달리고 있어요. 마지막까지 도착 순서를 확인하고 있어요.':'포켓몬이 달리고 있어요. 잠시 후 당첨자를 알려드릴게요.';
  cancelAnimationFrame(frame);if(!duration){finish();return;}
  raceAudio?.start();
  if(window.matchMedia('(max-width:620px)').matches) canvas.scrollIntoView({block:'center',behavior:'smooth'});
  frame=requestAnimationFrame(tick);
}
function tick(now){const elapsed=Math.min(1,(now-started)/duration);
  $('race-time').textContent=Math.floor(elapsed*duration/1000)+' / '+track.duration/1000+'초';
  // Use elapsed race time directly: no catch-up or end-of-race speed correction.
  progress=elapsed;
  updateRaceFeed();draw();if(elapsed>=1)finish();else frame=requestAnimationFrame(tick);}
function finish(){
  if(state!=='running')return;
  raceAudio?.stop();if(duration)raceAudio?.cue('finish');
  $('race-time').textContent=track.duration/1000+' / '+track.duration/1000+'초';
  cancelAnimationFrame(frame);progress=1;state='done';setBusy(false);hud('결승선 도착! 아이템 효과를 반영한 실제 도착 순서예요.');$('status').textContent='도착 완료';$('status').classList.remove('running');
  const mode = $('draw-mode').value;
  const summary=document.createElement('p');summary.className='selection-summary';
  summary.textContent=`${names.length}명 중 ${picked.length}명 선정 · ${mode === 'last' ? '꼴찌부터' : '1등부터'}`;
  const list=document.createElement('ol');list.className='picked-list';list.setAttribute('aria-label','선정된 참가자');
  const picks = picked.map(({index, rank}) => {
    const item=document.createElement('li');
    const badge=document.createElement('span');badge.className='rank-badge';
    badge.textContent=rank===names.length ? `${rank}등 (꼴찌)` : `${rank}등`;
    const label=document.createElement('strong');label.className=pickedClass;label.textContent=names[index];
    const input=document.createElement('span');input.className='input-index';input.textContent=`입력 ${index+1}번 · ${MarbleSide.pokemon[entrants[index].kind]}`;
    item.append(badge,label,input);list.append(item);
    return {name:names[index], rank};
  });
  $('result').replaceChildren(summary,list);
  history = [{ name: picks[0].name, time: Date.now(), mode, picks }, ...history].slice(0, 20); renderHistory(); saveState(); draw();renderFinishReactions();
}

function renderPokemonPicker() {
  const select = $('pokemon-participant');
  const active = Math.max(0, Math.min(Number(select.value) || 0, pokemonChoices.length - 1));
  select.replaceChildren(...pokemonChoices.map((row,i)=>new Option(
    (i+1)+'. '+row.name+' · '+MarbleSide.pokemon[row.kind], String(i))));
  if (!pokemonChoices.length) select.add(new Option('참가자를 먼저 입력해주세요.', ''));
  else select.value=String(active);
  select.disabled=state==='running' || !pokemonChoices.length;
  $('pokemon-random').disabled=select.disabled;
  const selected=pokemonChoices[active];
  document.querySelectorAll('.pokemon-card').forEach((button,kind)=>{
    button.disabled=state==='running' || !selected;
    button.setAttribute('aria-pressed',String(selected?.kind===kind));
  });
  $('pokemon-selection').textContent=selected
    ? (active+1)+'번 '+selected.name+' → '+MarbleSide.pokemon[selected.kind]
    : '참가자를 입력하면 종류별로 자동 배정돼요.';
}
for (const [kind,name] of MarbleSide.pokemon.entries()) {
  const button=document.createElement('button');
  button.type='button';button.className='pokemon-card';button.dataset.kind=String(kind);
  button.setAttribute('aria-label',name);button.setAttribute('aria-pressed','false');
  const preview=document.createElement('canvas');
  preview.width=120;preview.height=96;preview.setAttribute('aria-hidden','true');
  const pc=preview.getContext('2d');pc.scale(2,2);
  MarbleSide.sprite(pc,kind,{x:30,y:39},2,0,0);
  const caption=document.createElement('span');caption.textContent=name;
  button.append(preview,caption);
  button.addEventListener('click',()=>{
    if(state==='running')return;
    const row=pokemonChoices[Number($('pokemon-participant').value)];
    if(!row)return;
    row.kind=kind;updateInput();
  });
  $('pokemon-grid').append(button);
}
$('pokemon-random').addEventListener('click',()=>{
  if(state==='running' || !pokemonChoices.length)return;
  try {
    const next=pokemonChoices.map(row=>({...row,kind:MarbleCore.randomIndex(MarbleSide.pokemon.length)}));
    pokemonChoices=next;
  } catch {
    $('input-error').textContent='무작위 배정에 실패했어요. 최신 브라우저에서 다시 시도해주세요.';
    return;
  }
  updateInput();
  $('pokemon-selection').textContent=pokemonChoices.length+'명의 포켓몬을 랜덤 배정했어요. '+$('pokemon-selection').textContent;
});
$('pokemon-participant').addEventListener('change',renderPokemonPicker);
$('names').addEventListener('input',updateInput);$('start').addEventListener('click',start);$('again').addEventListener('click',start);$('skip').addEventListener('click',finish);
function paintSound(){
  const on=Boolean(raceAudio?.enabled());
  const btn=$('race-sound');
  btn.hidden=!raceAudio;
  btn.setAttribute('aria-pressed',String(on));
  btn.textContent=on?'♪ 소리 켜짐':'♪ 소리 꺼짐';
}
$('race-sound').addEventListener('click',()=>{
  raceAudio?.setEnabled(!raceAudio.enabled());
  paintSound();
});
paintSound();
$('race-seconds').addEventListener('change',updateInput);
$('draw-mode').addEventListener('change',updateInput);
$('draw-count').addEventListener('change',()=>{drawCount=Number($('draw-count').value);updateInput();});
$('sample').addEventListener('click',()=>{$('names').value='김바악\n이행운\n박구슬\n최럭키\n정반짝\n윤두근';updateInput();});
$('clear').addEventListener('click',()=>{$('names').value='';updateInput();$('names').focus();});
$('history-clear').addEventListener('click',()=>{
  if(state==='running' || !history.length || !window.confirm('이 브라우저의 추첨 기록을 모두 지울까요?')) return;
  history=[];renderHistory();saveState();
});
$('names').value = browserState.readOpt(window.location.search) ?? (typeof saved.value?.names === 'string' ? saved.value.names : '');
new ResizeObserver(resize).observe(canvas.parentElement);renderHistory();updateInput();
