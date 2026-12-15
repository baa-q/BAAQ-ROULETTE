/* Original pixel-style drawings for the unofficial fan race. No external images. */
(function(root){
  'use strict';
  const START=92,DISTANCE=2140,FINISH=START+DISTANCE;
  const RUN_SECONDS=Object.freeze([10,20,30,60]);
  function trackSpec(seconds){
    const value=Number(seconds);
    const duration=(RUN_SECONDS.includes(value)?value:10)*1000;
    return {duration,distance:DISTANCE*duration/8500};
  }
  const pokemon=['피카츄','파이리','꼬부기','이상해씨','이브이','푸린','고라파덕','잠만보','팬텀','나옹','식스테일','망나뇽'];
  // Preserve name/occurrence identity on reorder; reject malformed stored choices.
  function reconcileChoices(names, previous = []) {
    const queues = new Map();
    for (const row of (Array.isArray(previous) ? previous : []).slice(0,100)) {
      if (!row || typeof row.name !== 'string' || !Number.isInteger(row.kind) || row.kind < 0 || row.kind >= pokemon.length) continue;
      if (!queues.has(row.name)) queues.set(row.name, []);
      queues.get(row.name).push(row.kind);
    }
    return names.slice(0,100).map((name,i)=>({name,kind:queues.get(name)?.shift() ?? i%pokemon.length}));
  }

  const camera=(focus,width,distance=DISTANCE,mode='first')=>Math.max(0,Math.min(START+distance+Math.max(105,width*.27)-width,START+distance*focus-width*(mode==='last'?.38:.62)));

  function focusIndex(positions,mode='first'){
    if(!positions.length)return -1;
    const target=mode==='last'?Math.min(...positions):Math.max(...positions);
    return positions.indexOf(target);
  }
  function minimapState(positions,cam,width,distance=DISTANCE,mode='first'){
    const clamp=n=>Math.max(0,Math.min(1,n));
    const points=positions.map(clamp);
    return {
      points,focus:focusIndex(points,mode),
      left:clamp((cam-START)/distance),right:clamp((cam+width-START)/distance),
      finished:points.filter(p=>p>=1).length,
      offscreen:points.filter(p=>START+p*distance<cam || START+p*distance>cam+width).length
    };
  }

  function lane(i,n,height){
    const depth=Math.min(6,Math.max(2,n));
    return height*(.54+(.32*(i%depth)/(depth-1)))+Math.floor(i/depth)%3*2;
  }
  function backdrop(c,w,h,cam,leader,distance=DISTANCE){
    const ground=Math.round(h*.42);
    const rect=(color,x,y,b,t)=>{c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),b,t);};
    rect('#b5e9f8',0,0,w,ground);
    rect('#c8eff9',0,ground*.51,w,ground*.49);
    rect('#fff5c7',w-65,24,26,26);rect('#fff5c7',w-71,30,38,14);
    for(let i=-1;i<=Math.ceil(w/156)+1;i++){
      const x=i*156-(cam*.16)%156,y=26+Math.abs(i%3)*15;
      rect('#fafff7',x,y+8,60,11);rect('#fafff7',x+9,y+2,41,8);rect('#fafff7',x+18,y-3,20,6);
    }
    for(let i=-1;i<=Math.ceil(w/117)+1;i++){
      const x=i*117-(cam*.36)%117;
      for(let j=0;j<8;j++)rect('#88c5ad',x+j*7,ground-14-j*5,118-14*j,17+j*5);
    }
    rect('#77ae57',0,ground-6,w,10);
    for(let i=-1;i<=Math.ceil(w/51)+1;i++){
      const x=i*51-(cam*.7)%51;
      rect('#5c9146',x,ground-17,34,13);rect('#73ad50',x+5,ground-22,24,8);rect('#a6d56b',x+9,ground-20,11,3);
    }
    rect('#dbc18c',0,ground+4,w,h-ground);
    for(let i=0;i<4;i++){
      const y=ground+Math.round((h-ground)*i/4);
      rect(i%2?'#d8b984':'#e2c793',0,y+4,w,(h-ground)/4);
      for(let j=-1;j<=Math.ceil(w/45)+1;j++) rect('#f2dcaf',j*45-cam%45,y+9,16,2);
    }
    rect('#a3c75e',0,h-16,w,16);rect('#74994d',0,h-16,w,3);
    for(let i=-1;i<=Math.ceil(w/42)+1;i++){
      const x=i*42-cam%42;
      rect('#bed979',x,h-11,14,4);rect('#f5e4a1',x+13,h-8,3,3);
    }
    for(const [world,title] of [[START-26,'START'],[START+distance,'GOAL']]){
      const x=world-cam;
      if(x<-35||x>w+35) continue;
      for(let j=0;j<=Math.ceil((h-ground)/8);j++)for(let k=0;k<2;k++){
        if(ground+4+j*8>=h-17)continue;
        rect((j+k)%2?'#fff5e4':'#6e533e',x+k*7,ground+4+j*8,7,8);
      }
      c.font='bold 10px monospace';c.textAlign='center';c.fillStyle='#4e583a';c.fillText(title,x+7,ground-27);
    }
  }
  function impactPose(event,t,pixels){
    if(!event||event.blocked||t<event.hit||t>=event.effectEnd) return null;
    const f=(t-event.hit)/(event.effectEnd-event.hit);
    if(event.kind==='banana')return {angle:Math.PI*2*(event.size==='large'?2:1)*f,lift:pixels*2*Math.sin(Math.PI*f),bubble:0};
    if(event.kind==='bubble'){
      const swell=Math.min(1,f*9,(1-f)*7);
      return {angle:0,lift:pixels*(event.size==='large'?14:10)*Math.sin(Math.PI*f)**.6,bubble:swell};
    }
    return null;
  }
  function captiveBubble(c,x,y,pixels,amount){
    const r=pixels*12, step=Math.max(2,Math.round(pixels)), rings=Math.ceil(r/step);
    c.save();c.globalAlpha=amount;
    for(let i=-rings;i<=rings;i++){
      const h=i*step, w=Math.round(Math.sqrt(Math.max(0,r*r-h*h))/step)*step;
      if(w<=0)continue;
      const left=Math.round(x-w),top=Math.round(y+h);
      c.fillStyle=i<0?'#8beafe5e':'#0c9eda62';c.fillRect(left,top,2*w,step);
      c.fillStyle=i<0?'#d8ffff':'#268dc8';
      if(w<r*.47)c.fillRect(left,top,2*w,step);
      else {c.fillRect(left,top,step,step);c.fillRect(left+2*w-step,top,step,step);}
    }
    c.fillStyle='#f6ffff';c.fillRect(Math.round(x-r*.51),Math.round(y-r*.56),step*3,step);c.fillRect(Math.round(x-r*.56),Math.round(y-r*.40),step,step*2);
    c.restore();
  }
  function sprite(c,kind,point,pixels,stride,stagger,pose){
    const x=point.x,y=point.y;
    c.save();c.globalAlpha=.24*(pose?.bubble ? .52 : 1);c.fillStyle='#6b573c';c.beginPath();c.ellipse(x+1,y+2,pixels*8,pixels*2,0,0,Math.PI*2);c.fill();c.restore();
    c.save();c.translate(Math.round(x),Math.round(y-Math.abs(stride)*pixels-(pose?.lift||0)));
    if(pose?.angle){c.translate(0,-pixels*7);c.rotate(pose.angle);c.translate(0,pixels*7);}
    else if(stagger)c.rotate(stagger*.19);
    c.scale(pixels,pixels);c.translate(-10,-14);
    const b=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
    const f=Math.round(stride*1.5);
    if(kind===0){ // Pikachu: tipped ears, cheek and lightning tail.
      b('#806126',0,5,5,3);b('#e9ad23',0,4,4,3);b('#fde05d',1,3,3,2);b('#a47028',3,7,4,3);b('#fbce46',4,6,3,3);
      b('#5f4828',7,0,3,6);b('#282536',6,0,3,2);b('#f9ce48',8,2,2,4);b('#6a4b2d',13,1,3,5);b('#2b2934',14,1,3,2);b('#f8d347',13,3,2,4);
      b('#9a672b',5,8,12,5);b('#f7c73f',6,8,10,4);b('#80552f',7-f,12,4,2);b('#e8ab32',12+f,12,4,2);
      b('#c68a2b',9,4,9,7);b('#ffda4d',9,4,8,6);b('#fff079',10,4,5,2);b('#342d2c',15,6,2,2);b('#f26052',15,8,3,2);
    }else if(kind===1){ // Charmander: orange, cream belly and flame.
      b('#a14b35',1,6,7,3);b('#ec8452',1,6,6,2);b('#f06147',0,2,4,5);b('#fca343',1,3,3,4);b('#ffe27d',1,4,2,2);
      b('#a14b35',6,6,10,7);b('#ec8654',7,6,8,6);b('#fff0b5',11,9,4,3);b('#a3513d',6-f,12,4,2);b('#e56f47',11+f,12,4,2);
      b('#a3583b',10,2,8,7);b('#f1975c',10,2,7,6);b('#ffd38a',11,2,5,1);b('#eea263',16,6,3,2);b('#3a2d36',15,4,2,2);b('#fff',15,4,1,1);
    }else if(kind===2){ // Squirtle: shell and curled tail.
      b('#2d809e',0,6,4,4);b('#80d5e5',1,6,3,3);b('#2d809e',3,8,4,2);
      b('#87573b',5,5,9,7);b('#b8814f',6,5,6,6);b('#e4ba73',6,6,4,2);b('#f4dfa6',11,7,4,5);
      b('#3489a0',6-f,12,4,2);b('#61bdd0',12+f,12,4,2);b('#2e7e98',11,3,8,6);b('#7bd2df',12,3,7,5);b('#a6e7ed',13,3,4,1);b('#47344e',16,5,2,2);b('#fff',16,5,1,1);
    }else if(kind===3){ // Bulbasaur: blue-green body and leaf bulb.
      b('#385f44',5,1,6,7);b('#559952',5,2,7,6);b('#78b958',6,2,4,4);b('#94c76b',7,1,2,3);b('#3c7845',10,4,2,4);
      b('#34756d',3,7,13,5);b('#6bc1ab',4,7,12,4);b('#438b7b',5,8,2,2);b('#438b7b',9,9,2,2);
      b('#3b8479',4-f,11,4,3);b('#62ad9c',12+f,11,4,3);
      b('#4c8974',12,3,2,5);b('#3b8276',16,3,2,4);b('#4a9786',11,5,8,5);b('#7cc6ac',12,5,7,4);b('#cd5366',16,6,2,2);b('#fff4e8',16,6,1,1);

    }else if(kind===4){ // Eevee: cream ruff, long ears and fluffy tail.
      b('#745037',0,4,6,7);b('#b6814d',1,4,5,6);b('#f3ddaf',0,3,3,4);
      b('#785035',6,7,10,6);b('#b7814d',7,7,8,5);b('#f4dfb1',8,7,8,3);b('#e4c18c',9,10,5,2);
      b('#785035',6-f,12,4,2);b('#ab7549',12+f,12,4,2);
      b('#775137',9,-3,3,8);b('#be8d56',10,-2,2,6);b('#4d3740',10,-1,1,4);b('#775137',15,-2,3,7);b('#b78753',15,-1,2,5);
      b('#785035',9,3,10,6);b('#c39460',10,3,8,5);b('#e8ba7e',11,3,4,1);
      b('#302e36',16,4,2,2);b('#fff5de',16,4,1,1);b('#332d34',18,7,2,1);
    }else if(kind===5){ // Jigglypuff: pink body, curl and teal eyes.
      b('#b57792',4,0,3,5);b('#f1b3ce',5,1,2,4);b('#704953',5,2,1,2);b('#b57792',14,0,3,5);b('#f5c1d5',14,1,2,3);
      b('#b57792',4,4,14,7);b('#b57792',6,2,10,11);b('#f0aec9',5,4,12,7);b('#f8c6d8',7,3,8,9);
      b('#e19ab8',2,7,3,3);b('#f1b1cb',17,7,3,3);b('#b57792',6-f,12,4,2);b('#dd94b3',13+f,12,4,2);
      b('#d98eae',8,2,5,3);b('#fbd0df',9,2,4,2);b('#d98eae',11,3,2,2);
      b('#fff8eb',8,6,3,4);b('#317a8c',9,6,2,3);b('#fff8eb',14,5,3,4);b('#317a8c',15,5,2,3);
      b('#304951',10,7,1,2);b('#304951',16,6,1,2);b('#ba6c89',13,10,2,1);
    }else if(kind===6){ // Psyduck: tuft, bill and webbed feet.
      b('#544739',10,-2,1,4);b('#544739',12,-3,1,4);b('#544739',14,-2,1,4);
      b('#b28a35',5,7,11,6);b('#f0c54e',6,7,9,5);b('#ffe078',8,8,5,3);b('#d5a33e',4,8,3,3);b('#d5a33e',2,10,4,2);
      b('#d0a967',5-f,12,5,2);b('#dfbf7e',12+f,12,5,2);
      b('#b28a35',8,1,10,7);b('#f7d259',9,1,8,6);b('#ffe58b',10,1,5,1);
      b('#fff9de',10,3,3,3);b('#fff9de',15,3,3,3);b('#45403a',11,4,1,1);b('#45403a',16,4,1,1);
      b('#ba945b',12,6,8,3);b('#e9cd91',12,6,8,2);
    }else if(kind===7){ // Snorlax: cream belly, pointed ears and sleepy face.
      b('#244c59',4,-1,3,5);b('#244c59',14,-1,3,5);
      b('#244c59',4,2,14,11);b('#397480',3,5,16,6);b('#397480',5,1,11,11);b('#397480',1,7,4,4);b('#397480',17,7,3,4);
      b('#f0dfb3',7,3,9,4);b('#e6d3a7',6,7,11,6);b('#f4e5c3',7,7,8,4);
      b('#344c4d',8,4,2,1);b('#344c4d',13,4,2,1);b('#344c4d',10,6,3,1);
      b('#c4b487',4-f,12,5,2);b('#e4d5b0',13+f,12,5,2);b('#fff6dd',5-f,12,1,1);b('#fff6dd',15+f,12,1,1);
    }else if(kind===8){ // Gengar: violet spikes, red eyes and grin.
      b('#513b76',3,1,3,7);b('#513b76',13,0,4,7);b('#513b76',7,1,3,4);b('#513b76',1,6,4,4);
      b('#513b76',4,4,14,8);b('#77559f',5,4,12,7);b('#8965ad',7,3,7,4);b('#77559f',2,8,4,3);b('#77559f',17,7,3,3);
      b('#513b76',5-f,11,4,3);b('#6c4c91',13+f,11,4,3);
      b('#e67984',8,5,3,2);b('#e67984',14,5,3,2);b('#422d57',10,5,1,2);b('#422d57',16,5,1,2);
      b('#493459',8,8,9,3);b('#fff0d9',8,8,9,2);b('#fff0d9',10,10,5,1);b('#a59aa7',11,8,1,2);b('#a59aa7',14,8,1,2);
    }else if(kind===9){ // Meowth: coin, whiskers and curled tail.
      b('#a97b4f',0,7,5,4);b('#e5bd78',1,7,3,3);b('#a97b4f',3,9,5,2);
      b('#b58c58',7,7,9,6);b('#f0d39a',8,7,7,5);b('#fff0bc',10,9,4,3);b('#a58254',7-f,12,4,2);b('#d5b27b',13+f,12,4,2);
      b('#654c3e',8,0,4,5);b('#d7968b',9,1,2,3);b('#654c3e',15,0,4,5);b('#d7968b',16,1,2,3);
      b('#b58c58',8,3,11,6);b('#f4dba5',9,3,9,5);b('#bc872c',12,-1,3,5);b('#f8ce56',13,-1,1,5);
      b('#fff9df',10,5,3,2);b('#fff9df',15,5,3,2);b('#40382d',12,5,1,2);b('#40382d',17,5,1,2);
      b('#54483b',6,6,3,1);b('#54483b',18,6,3,1);b('#54483b',7,8,3,1);b('#54483b',18,8,3,1);b('#a77964',14,7,1,1);
    }else if(kind===10){ // Vulpix: six curled tails and a red forelock.
      for(const [tx,ty] of [[0,3],[2,1],[4,2],[0,6],[2,7],[4,5]]){b('#9c5137',tx,ty,4,4);b('#d88750',tx,ty,3,3);b('#efae6b',tx,ty,2,1);}
      b('#904d37',6,7,11,6);b('#be7145',7,7,9,5);b('#e5a06a',10,9,5,3);b('#854936',7-f,12,3,2);b('#a65c3a',14+f,12,3,2);
      b('#834635',10,0,3,5);b('#b86744',11,1,1,3);b('#834635',15,0,3,5);b('#b86744',16,1,1,3);
      b('#99503a',10,3,9,6);b('#d38654',11,3,7,5);b('#edaa69',11,2,5,2);b('#c56b44',13,1,3,2);
      b('#413134',16,4,2,2);b('#fff2d7',16,4,1,1);b('#edbd8b',16,7,4,1);b('#413134',19,6,1,1);
    }else if(kind===11){ // Dragonite: antennae, teal wings and cream belly.
      b('#b77c40',0,10,7,3);b('#efa74e',1,10,6,2);
      b('#a76b3b',3,2,5,7);b('#427f87',4,3,3,4);b('#62a3a1',5,3,2,2);b('#a76b3b',13,2,5,7);b('#427f87',14,3,3,4);
      b('#ad713d',6,5,11,8);b('#ecb260',7,5,9,7);b('#f6de9e',11,7,5,5);b('#dfbf80',11,9,5,1);
      b('#c08a46',6-f,12,5,2);b('#e9b86c',13+f,12,5,2);b('#fff2ca',16+f,12,2,1);
      b('#d8ab64',10,-3,1,5);b('#d8ab64',15,-3,1,5);b('#d8ab64',9,-3,2,1);b('#d8ab64',15,-3,2,1);
      b('#b77c40',9,1,9,6);b('#f3be6b',10,1,7,5);b('#ffda88',11,1,4,1);
      b('#3f514a',15,3,2,2);b('#fff6db',15,3,1,1);b('#f7cf86',15,5,5,2);
    }
    c.restore();
  }
  // Pixel-art items use the same hard-edged rendering as the racers.
  const itemPixels = {"crate":["....ooooooo....","...owwwwwwoo...","..owllwllwwoo..",".owwllllllwsoo.","owmmmmmmmmwwsso","owmllwwllmmxsso","owmlwwwwlmmxsso","owmmmmwwlmmxsso","owmmmmwlmmmxsso","owmmmmwmmmmxsso","owmmmmmmmmmxsso","owmmmmwmmmmxsso","owmmmmwmmmmxsso","owxxxxxxxxxxsso",".ooooooooooooo."],"balloon":[".....ooooo.....","...oowwwmsoo...","..owwwwmmmmsso.",".owwwmmmmmmssso",".owwmmllmmmssso",".owmmlmmlmmssso",".owmmmmmmsmssso","..ommmmmsmssxo.","..oommmsssxxo..","....oosxxoo....",".....oxxo......",".....owso......","....owwsso.....","....oooooo....."],"water":["...w....w...","w..m....m..w",".m.mw..wm.m.","..owmmmmwo..","...mwwwwm...","..wmmmmmmw..",".m.mw..wm.m.","w..........w"]};
  const itemColors = {"crate":["#3a2b55","#fff0a4","#fbcc60","#bd79e4","#69419f","#9250b1"],"balloon":["#214065","#eefcfc","#a1edeb","#50c2df","#357ab2","#275692"],"water":["#214065","#f7ffff","#a1edeb","#50c2df","#357ab2","#275692"]};
  Object.assign(itemPixels, {
    banana: [
      '.........ooo......',
      '.........oxo......',
      '........olmo......',
      '.......olmo.......',
      '.......owlo.......',
      '......owlmmo......',
      '.....owllmmso.....',
      '....owlwmlmsoo....',
      '...olllwommssso...',
      '..olmmo..ommmssoo.',
      '.osso....olmsooxso',
      'ooo......ommso.ooo',
      '.........osoo.....',
      '.........ooo......'
    ],
    shield: [
      '.....oooooo.....','...oolllllloo...','..olwwllllmmlo..','.olwlllmmsssmlo.',
      '.ollllmllmssmlo.','.olllmlwllssmlo.','.olllmwlmlssmlo.','..ollmwmlssmlo..',
      '..ollmmmlssmlo..','...olllssmlo....','....olssmlo.....','.....ollo.......',
      '......oo........'
    ],
    skate: [
      '................',
      '.oo..........oo.',
      'olmoo......oomlo',
      '.olmmmmmmmmmlxo.',
      '..osssssssssxo..',
      '....oo....oo....',
      '...owxo..owxo...',
      '....oo....oo....'
    ]
  });
  Object.assign(itemColors, {
    banana:['#634022','#fffcd1','#ffe77b','#f8c443','#cc8929','#875928'],
    shield:['#285a4b','#e9ffd9','#a3ec9a','#57af72','#338759','#245c49'],
    skate:['#203657','#f4fcff','#b9faf9','#63c9d2','#535c9a','#303c65']
  });
  function itemSprite(c, kind, x, y, size = 2) {
    const rows = itemPixels[kind], colors = itemColors[kind];
    const left = Math.round(x - rows[0].length * size / 2);
    const top = Math.round(y - rows.length * size / 2);
    for (let r = 0; r < rows.length; r++) {
      for (let col = 0; col < rows[r].length;) {
        const cell = rows[r][col], start = col++;
        while (rows[r][col] === cell) col++;
        if (cell === '.') continue;
        c.fillStyle = colors['owlmsx'.indexOf(cell)];
        c.fillRect(left + start * size, top + r * size, (col - start) * size, size);
      }
    }
  }

  const reactions={
    first:{
      selected:['만세!!! 내가 이겼어!','야호! 해냈다!','오늘의 주인공은 나!'],
      other:['안돼~~ 아쉽다!','다음엔 꼭 이길 거야!','조금만 더 빨랐어도!','아깝다, 한 번 더!','내 행운은 다음 판에!','다음엔 내가 1등!']
    },
    last:{
      selected:['이럴수가 ㅠㅠㅠ','앗… 내가 걸렸네!','꼴찌라니, 안돼~!'],
      other:['휴~ 다행이다!','살았다! 안도의 한숨~','이번엔 무사 통과!','아슬아슬했네~','휴, 가슴 쓸어내렸다!','다행이야! 다음에도 무사히!']
    }
  };
  function reaction(mode,selected,variant=0){
    const last=mode==='last', group=selected?'selected':'other';
    const choices=reactions[last?'last':'first'][group];
    return {text:choices[Math.abs(Math.trunc(variant))%choices.length],tone:(last?!selected:selected)?'happy':'sad'};
  }

  const api={START,DISTANCE,FINISH,RUN_SECONDS,trackSpec,focusIndex,minimapState,pokemon,reaction,reconcileChoices,camera,lane,backdrop,sprite,itemSprite,impactPose,captiveBubble};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MarbleSide=api;
})(globalThis);