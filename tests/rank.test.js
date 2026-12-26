const test=require('node:test'),assert=require('node:assert/strict');
const {rank,signature}=require('../rank.js');
const layout=require('./layout.cjs');
const map=layout({F:[12,13,14,15],G:[11,12,13,14,15],H:[10,11,12,13,14,15,16]});
const all=map.filter(s=>s.available).map(s=>s.id);
function pick(count,marks=all,skip=[]){
  return rank(map,{count,layoutKey:'hall',template:{layoutKey:'hall',signature:signature(map),marks}},new Set(skip));
}
test('nine across adjacent rows in just the marked area',()=>{
  const result=pick(9,all.filter(id=>!id.startsWith('H')));
  assert.equal(result.length,9);
  assert.equal(result.filter(s=>s.row==='F').length,4);
});
test('cannot jump over a row',()=>assert.equal(pick(9,all.filter(id=>!id.startsWith('G'))).length,0));
test('never fill with unmarked seats',()=>assert.equal(pick(9,all.slice(0,8)).length,0));
test('exclude rejected seats',()=>assert.ok(pick(5,all,['G13']).every(s=>s.id!=='G13')));
test('unavailable and sold seats are ignored',()=>assert.equal(pick(2,['F16','F17']).length,0));
test('one complete row wins',()=>assert.ok(pick(7).every(s=>s.row==='H')));
test('no automatic hall fallback',()=>assert.throws(()=>rank(map,{count:1}),/layout/));
test('invalid counts',()=>{for(const n of [0,-1,1.5,11])assert.deepEqual(pick(n),[])});
