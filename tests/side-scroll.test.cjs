const test=require('node:test');
const assert=require('node:assert/strict');
const side=require('../side-scroll.js');
test('the camera stays inside the scene and keeps the finish visible on phones and desktops',()=>{
  for(const width of [280,390,1024]){
    assert.equal(side.camera(0,width),0);
    assert.ok(side.camera(.6,width)>side.camera(.3,width));
    const goal=side.FINISH-side.camera(1,width);
    assert.ok(goal>30&&goal<width);
  }
});
test('six depths remain on the track even with one hundred racers',()=>{
  for(const n of [2,4,100])for(let i=0;i<n;i++){
    const y=side.lane(i,n,310);
    assert.ok(y>=310*.53&&y<310*.91);
  }
  assert.equal(new Set(side.pokemon).size,12);
});
test('choices follow names and duplicate occurrences; malformed saved values fall back',()=>{
  assert.deepEqual(side.reconcileChoices(['나','가','가','새'],[
    {name:'가',kind:5},{name:'나',kind:11},{name:'가',kind:8}
  ]).map(row=>row.kind),[11,5,8,3]);
  for(const invalid of [null,{},[{name:'가',kind:99}],[{name:'가',kind:-1}],[{name:'가',kind:'2'}]]){
    assert.equal(side.reconcileChoices(['가'],invalid)[0].kind,0);
  }
  assert.equal(side.reconcileChoices(Array(101).fill('가')).length,100);
});
test('all 12 characters have distinct finite drawings in idle, running and hit poses',()=>{
  const drawings=[];
  for(let kind=0;kind<side.pokemon.length;kind++){
    const pixels=[];
    const ctx={save(){},restore(){},beginPath(){},fill(){},ellipse(){},translate(){},rotate(){},scale(){},
      fillRect(...args){assert.ok(args.every(Number.isFinite));pixels.push([this.fillStyle,...args]);}};
    for(const stride of [0,1,-1])side.sprite(ctx,kind,{x:50,y:40},2,stride,.5);
    assert.ok(pixels.length>30);
    drawings.push(JSON.stringify(pixels));
  }
  assert.equal(new Set(drawings).size,12);
});
