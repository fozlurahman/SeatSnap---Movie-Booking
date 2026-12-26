const test=require('node:test'),assert=require('node:assert/strict');
const {rank,signature}=require('../rank.js');
const layout=require('./layout.cjs');
const row=[10,11,12,13,14,15,16,17,18,19,20];
const map=layout({F:row,G:row,H:row});
function prefs(groups,count=3){
  return {count,layoutKey:'hall-1',template:{layoutKey:'hall-1',
    signature:signature(map),marks:groups.flat()}};
}
const ids=(p,m=map,skip=[])=>rank(m,p,new Set(skip)).map(s=>s.id);
test('only marked seats, even with other complete blocks available',()=>{
  assert.deepEqual(ids(prefs([['F11','F12','F13']])),['F13','F12','F11']);
  assert.deepEqual(ids(prefs([['F11','F12']])),[]);
});
test('single group before split anywhere in the set',()=>{
  const p=prefs([['F10','F11','G11'],['H12','H13','H14']]);
  assert.deepEqual(ids(p),['H14','H13','H12']);
  assert.deepEqual(ids(p,map,['F10']),['H14','H13','H12']);
});
test('live changes and unavailable seats',()=>{
  const p=prefs([['G10','G11'],['G12'],['F12','F13','F14']]);
  assert.deepEqual(ids(p),['F14','F13','F12']);
  const changed=map.map(s=>s.id==='G11'?{...s,available:false}:s);
  assert.deepEqual(ids(p,changed),['F14','F13','F12']);
  assert.deepEqual(ids(p,changed,['F14']),[]);
  assert.deepEqual(chooseTemplate(changed,p,new Set(['F14'])).proposal.alone.map(s=>s.id),['G12']);
  assert.deepEqual(ids(p,changed,['F14','F13','F12']),[]);
});
test('changed layout or different hall stops',()=>{
  const p=prefs([['G11','G12','G13']]);
  assert.throws(()=>ids(p,map.slice(1)),/differs/);
  assert.throws(()=>ids({...p,layoutKey:'hall-2'}),/differs/);
});
test('custom respects aisles and gaps',()=>{
  assert.deepEqual(ids(prefs([['G10','G11','G13']])),[]);
  assert.deepEqual(ids(prefs([['G10','G11','G12']]),map.map(s=>s.id==='G10'?{...s,x:s.x+3}:s)),[]);
});

const {chooseTemplate}=require('../rank.js');
test('first fitting template wins in saved order',()=>{
  const p=prefs([['G10','G11','G12']]);
  p.template.name='First';
  p.backups=[{name:'Second',marks:['F11','F12','F13']},{name:'Third',marks:['H11','H12','H13']}];
  assert.equal(chooseTemplate(map,p).name,'First');
  assert.equal(chooseTemplate(map,p,new Set(['G10'])).name,'Second');
  assert.equal(chooseTemplate(map,p,new Set(['G10','F12'])).name,'Third');
});
test('different templates never combine to fill a group',()=>{
  const p=prefs([['G10','G11']]);
  p.backups=[{name:'Backup',marks:['G12','G13']}];
  assert.deepEqual(chooseTemplate(map,p).group,[]);
});
test('nine get seven plus two instead of eight plus one',()=>{
  const p=prefs([['F10','F11','F12','F13','F14','F15','F16','F17','G13','G14']],9);
  const result=ids(p);
  assert.equal(result.length,9);
  assert.equal(result.filter(id=>id.startsWith('G')).length,2);
});
test('pair plus one requires permission and a safe backup wins first',()=>{
  const p=prefs([['F11','F12','G12']]);
  const plan=chooseTemplate(map,p);
  assert.deepEqual(plan.group,[]);
  assert.deepEqual(plan.proposal.alone.map(s=>s.id),['G12']);
  p.backups=[{name:'Together',marks:['H11','H12','H13']}];
  assert.equal(chooseTemplate(map,p).name,'Together');
});
test('one ticket needs no exception, two singles do',()=>{
  assert.deepEqual(ids(prefs([['F11']],1)),['F11']);
  assert.equal(chooseTemplate(map,prefs([['F11','G11']],2)).proposal.alone.length,2);
});
test('three pairs work when two rows cannot fit the group',()=>{
  const p=prefs([['F10','F11','G10','G11','H10','H11']],6);
  assert.equal(ids(p).length,6);
});
