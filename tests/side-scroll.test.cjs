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

test('camera focus follows the leader for first and trailer for last, including finishers',()=>{
 assert.equal(side.focusIndex([.4,.8,.2],'first'),1);
 assert.equal(side.focusIndex([.4,.8,.2],'last'),2);
 assert.equal(side.focusIndex([1,.8,.2],'last'),2);
 assert.equal(side.focusIndex([1,.8,.2],'first'),0);
 assert.equal(side.focusIndex([],'last'),-1);
 for(const width of [280,390,1024])for(const seconds of [10,60]){
  const d=side.trackSpec(seconds).distance,positions=[.1,.9,.5];
  const front=side.camera(positions[side.focusIndex(positions,'first')],width,d);
  const rear=side.camera(positions[side.focusIndex(positions,'last')],width,d,'last');
  assert.ok(rear<front);
  for(const [index,cam] of [[1,front],[0,rear]]){
   const x=side.START+d*positions[index]-cam;assert.ok(x>=0&&x<=width);
  }
 }
});
test('minimap shows all racers, offscreen counts and bounded actual viewport',()=>{
 const positions=[0,.1,.2,.7,1],d=side.trackSpec(60).distance;
 const cam=side.START+.1*d,width=d*.15;
 const map=side.minimapState(positions,cam,width,d,'last');
 assert.equal(map.points.length,positions.length);
 assert.equal(map.focus,0);assert.equal(map.finished,1);assert.equal(map.offscreen,3);
 assert.ok(Math.abs(map.left-.1)<1e-9);assert.ok(Math.abs(map.right-.25)<1e-9);
 for(const left of [0,side.camera(1,390,d)]){
  const edge=side.minimapState(Array(100).fill(.5),left,390,d,'first');
  assert.ok(edge.left>=0&&edge.right<=1&&edge.right>=edge.left);assert.equal(edge.points.length,100);
 }
});
