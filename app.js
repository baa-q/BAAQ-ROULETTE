'use strict';
const $ = id => document.getElementById(id);
const { parseNames, randomIndex, MAX_PARTICIPANTS } = MarbleCore;
const canvas = $('track'), ctx = canvas.getContext('2d');
const palette = ['#e77850', '#8d9f73', '#deb65b', '#87aaa6', '#b298b1', '#7395b7', '#cc9470', '#a1a76a'];
let names = [], entrants = [], winner = -1, state = 'ready', started = 0, duration = 8500, frame = 0, progress = 0;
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
function draw(){
  if(!route.length)return;
  ctx.clearRect(0,0,width,height);
  ctx.fillStyle='#d8ddce';for(let x=10;x<width;x+=18)for(let y=15;y<height;y+=18){ctx.beginPath();ctx.arc(x,y,.65,0,Math.PI*2);ctx.fill();}
  ctx.lineCap='round';ctx.lineJoin='round';path();ctx.strokeStyle='#d4dac8';ctx.lineWidth=39;ctx.stroke();path();ctx.strokeStyle='#fafbf3';ctx.lineWidth=35;ctx.stroke();path();ctx.strokeStyle='#e6e9db';ctx.lineWidth=1;ctx.setLineDash([3,7]);ctx.stroke();ctx.setLineDash([]);
  const first=route[0],last=route[route.length-1];ctx.font='9px Arial';ctx.fillStyle='#939e83';ctx.textAlign='left';ctx.fillText('START',first.x-16,first.y-29);ctx.textAlign='right';ctx.fillText('FINISH',last.x+16,last.y+36);
  for(let x=0;x<2;x++)for(let y=0;y<6;y++){ctx.fillStyle=(x+y)%2?'#f8f9f0':'#899777';ctx.fillRect(last.x-6+x*6,last.y-18+y*6,6,6);}
  const balls=entrants.length?entrants:Array.from({length:5},(_,i)=>({name:'',color:palette[i],finish:.9,phase:i}));
  const ordered=balls.map((ball,i)=>({ball,i}));if(winner>=0)ordered.sort((a,b)=>(a.i===winner)-(b.i===winner));
  for(const {ball,i} of ordered){
    let p=state==='ready'?i*Math.min(.028,.8/Math.max(1,balls.length-1)):Math.pow(progress,ball.power)*ball.finish;
    const point=position(p),offset=entrants.length>8?((i%3)-1)*6:0;
    const r=entrants.length>30?6:9;
    ctx.beginPath();ctx.arc(point.x,point.y+offset+2,r,0,Math.PI*2);ctx.fillStyle='#38422a20';ctx.fill();
    ctx.beginPath();ctx.arc(point.x,point.y+offset,r,0,Math.PI*2);ctx.fillStyle=ball.color;ctx.fill();ctx.strokeStyle='#ffffffbd';ctx.lineWidth=1.5;ctx.stroke();
    ctx.beginPath();ctx.arc(point.x-2.5,point.y+offset-3,r*.22,0,Math.PI*2);ctx.fillStyle='#ffffff80';ctx.fill();
    if(ball.name && (balls.length<=12 || (state==='done' && i===winner))){ctx.font=(i===winner && state==='done'?'bold ':'')+'10px Arial';ctx.textAlign='center';ctx.fillStyle='#4d5943';const label=ball.name.length>9?ball.name.slice(0,8)+'…':ball.name;ctx.fillText(label,Math.max(32,Math.min(width-32,point.x)),point.y+offset-16-(i%2)*12);}
  }
}
function updateInput(){
  if(state==='running')return;
  saveState();
  names=parseNames($('names').value);$('count').textContent=names.length+'명';
  $('input-error').textContent=names.length>MAX_PARTICIPANTS?'참가자는 최대 100명까지 입력할 수 있어요.':'';
  state='ready';winner=-1;progress=0;entrants=names.slice(0,100).map((name,i)=>({name,color:palette[i%palette.length]}));
  $('empty-note').hidden=names.length>0;$('status').textContent='준비 중';$('status').classList.remove('running');$('again').disabled=true;
  $('result').replaceChildren();const p=document.createElement('p');p.className='result-placeholder';p.textContent='행운의 자리가 비어 있어요.';const s=document.createElement('span');s.textContent='구슬이 도착하면 당첨자를 알려드릴게요.';$('result').append(p,s);draw();
}
function setBusy(busy){for(const id of ['names','sample','clear','start'])$(id).disabled=busy;$('again').disabled=busy;$('skip').hidden=!busy;$('track-note').hidden=busy;}
function start(){
  names=parseNames($('names').value);
  if(names.length<2 || names.length>100){$('input-error').textContent=names.length<2?'참가자를 2명 이상 입력해주세요.':'참가자는 최대 100명까지 입력할 수 있어요.';$('names').focus();return;}
  try{winner=randomIndex(names.length);}catch(error){$('input-error').textContent='이 브라우저에서 안전한 난수를 사용할 수 없어요. 최신 브라우저에서 실행해주세요.';return;}
  $('input-error').textContent='';entrants=names.map((name,i)=>({name,color:palette[i%palette.length],finish:i===winner?1:.72+Math.random()*.23,power:.8+Math.random()*.7}));
  state='running';renderHistory();progress=0;started=performance.now();duration=reducedMotion.matches?0:8500;setBusy(true);$('empty-note').hidden=true;$('status').textContent='구르는 중';$('status').classList.add('running');
  $('result').textContent='구슬이 달리고 있어요. 잠시 후 당첨자를 알려드릴게요.';
  cancelAnimationFrame(frame);if(!duration){finish();return;}frame=requestAnimationFrame(tick);
}
function tick(now){progress=Math.min(1,(now-started)/duration);draw();if(progress>=1)finish();else frame=requestAnimationFrame(tick);}
function finish(){
  if(state!=='running')return;
  cancelAnimationFrame(frame);progress=1;state='done';setBusy(false);$('status').textContent='도착 완료';$('status').classList.remove('running');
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
