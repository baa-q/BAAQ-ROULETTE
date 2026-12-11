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
  assert.equal(new Set(side.pokemon).size,4);
});