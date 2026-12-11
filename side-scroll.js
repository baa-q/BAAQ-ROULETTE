/* Original pixel-style drawings for the unofficial fan race. No external images. */
(function(root){
  'use strict';
  const START=92,DISTANCE=2140,FINISH=START+DISTANCE;
  const pokemon=['피카츄','파이리','꼬부기','이상해씨'];
  const camera=(leader,width)=>Math.max(0,Math.min(FINISH+Math.max(105,width*.27)-width,START+DISTANCE*leader-width*.62));
  function lane(i,n,height){
    const depth=Math.min(6,Math.max(2,n));
    return height*(.54+(.32*(i%depth)/(depth-1)))+Math.floor(i/depth)%3*2;
  }
  function backdrop(c,w,h,cam,leader){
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
    for(const [world,title] of [[START-26,'START'],[FINISH,'GOAL']]){
      const x=world-cam;
      if(x<-35||x>w+35) continue;
      for(let j=0;j<=Math.ceil((h-ground)/8);j++)for(let k=0;k<2;k++){
        if(ground+4+j*8>=h-17)continue;
        rect((j+k)%2?'#fff5e4':'#6e533e',x+k*7,ground+4+j*8,7,8);
      }
      c.font='bold 10px monospace';c.textAlign='center';c.fillStyle='#4e583a';c.fillText(title,x+7,ground-27);
    }
    const trackWidth=Math.min(130,w*.38), x=w-trackWidth-13;
    rect('#f5fff3',x-4,10,trackWidth+8,18);
    rect('#a5c5b4',x,17,trackWidth,4);rect('#398252',x,17,trackWidth*leader,4);
    rect('#e68a37',x+trackWidth*leader-2,15,5,8);
  }
  function sprite(c,kind,point,pixels,stride,stagger,clock){
    const x=point.x,y=point.y;
    c.save();c.globalAlpha=.24;c.fillStyle='#6b573c';c.beginPath();c.ellipse(x+1,y+2,pixels*8,pixels*2,0,0,Math.PI*2);c.fill();c.restore();
    c.save();c.translate(Math.round(x),Math.round(y-Math.abs(stride)*pixels));c.rotate(stagger*.19);c.scale(pixels,pixels);c.translate(-10,-14);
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
    }else{ // Bulbasaur: blue-green body and leaf bulb.
      b('#385f44',5,1,6,7);b('#559952',5,2,7,6);b('#78b958',6,2,4,4);b('#94c76b',7,1,2,3);b('#3c7845',10,4,2,4);
      b('#34756d',3,7,13,5);b('#6bc1ab',4,7,12,4);b('#438b7b',5,8,2,2);b('#438b7b',9,9,2,2);
      b('#3b8479',4-f,11,4,3);b('#62ad9c',12+f,11,4,3);
      b('#4c8974',12,3,2,5);b('#3b8276',16,3,2,4);b('#4a9786',11,5,8,5);b('#7cc6ac',12,5,7,4);b('#cd5366',16,6,2,2);b('#fff4e8',16,6,1,1);
    }
    c.restore();
  }
  // Pixel-art items use the same hard-edged rendering as the racers.
  const itemPixels = {"crate":["....ooooooo....","...owwwwwwoo...","..owllwllwwoo..",".owwllllllwsoo.","owmmmmmmmmwwsso","owmllwwllmmxsso","owmlwwwwlmmxsso","owmmmmwwlmmxsso","owmmmmwlmmmxsso","owmmmmwmmmmxsso","owmmmmmmmmmxsso","owmmmmwmmmmxsso","owmmmmwmmmmxsso","owxxxxxxxxxxsso",".ooooooooooooo."],"balloon":[".....ooooo.....","...oowwwmsoo...","..owwwwmmmmsso.",".owwwmmmmmmssso",".owwmmllmmmssso",".owmmlmmlmmssso",".owmmmmmmsmssso","..ommmmmsmssxo.","..oommmsssxxo..","....oosxxoo....",".....oxxo......",".....owso......","....owwsso.....","....oooooo....."],"gel":[".....ooo.........","....owwoo....oo..","...owwwmoo..owso.",".oowmmwwmmooommo.","owwmmlmlmmmwmmsoo","ommmllmmmmmmsmsso","ooxxxxxsssxxxssxo","..oooooooooooooo."],"water":["...w....w...","w..m....m..w",".m.mw..wm.m.","..owmmmmwo..","...mwwwwm...","..wmmmmmmw..",".m.mw..wm.m.","w..........w"],"goo":[".w.........w.","..m...w...m..","...m..m..m...",".w..wmmmw..w.","..mmmmmwmmm..","...wmmmmmw...",".....www....."]};
  const itemColors = {"crate":["#3a2b55","#fff0a4","#fbcc60","#bd79e4","#69419f","#9250b1"],"balloon":["#214065","#eefcfc","#a1edeb","#50c2df","#357ab2","#275692"],"gel":["#294b3e","#f4f9b1","#bce575","#81c653","#4c8f46","#3e6d48"],"water":["#214065","#f7ffff","#a1edeb","#50c2df","#357ab2","#275692"],"goo":["#294b3e","#f4f9b1","#bce575","#81c653","#4c8f46","#3e6d48"]};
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
  const api={START,DISTANCE,FINISH,pokemon,camera,lane,backdrop,sprite,itemSprite};
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MarbleSide=api;
})(globalThis);