/* Public-data integrity, grouping, import and conversational regression checks. */
const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm');
const data=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync('GeneLens/dist/study-data.gz')));
const D=require('../GeneLens/dist/analysis.js'),index=D.indexData(data);
assert.equal(data.rows.length,28549);
assert.equal(new Set(data.samples).size,12);
assert(data.rows.every(r=>r[3].length===12&&r[3].every(Number.isFinite)));
assert.equal(data.samples[data.medians.indexOf(Math.max(...data.medians))],'GSM1517977');
assert.deepEqual(data.uni[332][0].slice(0,3),['O15392',142,[[18,88,'BIR']]]);
assert(data.uni[332][0][3].includes('1E31'));
assert(data.ref[332].some(p=>p.join('/')==='NM_001168.3/NP_001159.2'));
const byId=id=>({id,symbol:'BIRC5'});
for(const key of ['NM_001168','NM_001168.3','NP_001159.2','O15392']){
  assert.equal(D.resolve(key,index,()=>[],byId).g.id,332);
}
assert.match(D.resolve('NM_001168.2',index,()=>[],byId).issue,/版本不符/);
const rows=index.geo.get(332).map(r=>({...r,stats:D.group(r.values,[4,4,4])}));
assert.deepEqual(rows.map(r=>r.id),['8010260','8018860']);
assert.deepEqual(rows.map(r=>r.stats.map(g=>g.avg.toFixed(3))),[['9.388','9.124','9.024'],['5.415','5.352','5.439']]);
assert.deepEqual(rows.map(r=>r.stats.slice(1).map(g=>g.delta.toFixed(3))),[['-0.264','-0.363'],['-0.063','0.024']]);
assert.match(D.trend(rows),/不一致/);
const imported=D.parse('\uFEFFgene,id,CTR_1,CTR_2,Case_1\nBRCA1,"a,1",1,2,2e-2\nBRCA1,r2,-5,2,7');
assert.equal(imported.records.get('BRCA1')[0].id,'a,1');
assert.deepEqual(imported.sizes,[2,1]);
assert.equal(D.group(imported.records.get('BRCA1')[0].values,imported.sizes)[1].delta,-1.48);
assert.equal(D.parse('gene\t对照_1\t处理_1\nABC\t1\t2').records.size,1);
for(const bad of ['gene,a_1,b_1\nx,,3','gene,a_1,a_2\nx,1,2','gene,a_1,a_1\nx,1,2','gene,a_1,b_1\nx,0x40,2','gene,id,a_1,b_1\nx,y,1,2\nx,y,3,4'])assert.throws(()=>D.parse(bad));
const ctx=vm.createContext({StudyData:D,isLocal:false,one:()=>null});
for(const file of ['assistant','research-chat'])vm.runInContext(fs.readFileSync('GeneLens/dist/'+file+'.js','utf8'),ctx);
const ask=vm.runInContext('(q,c)=>ResearchChat.answer(normalizeQuestion(q),c,{},{});',ctx);
const t={label:'BIRC5',rows,g:byId(332),proteins:data.uni[332],ref:data.ref[332]};
const dialog={study:{selected:t,results:[t],limits:'不支持因果推断',cohort:{names:['ctrl','A','B']},summary:t=>D.trend(t.rows),sign:x=>x.toFixed(3)}};
(async()=>{
  dialog.studyLast=await ask('BIRC5 降了吗？',dialog);dialog.route='study';
  assert.match(dialog.studyLast.text,/不一致/);
  const second=await ask('那第二條呢？',dialog);
  assert.match(second.text,/8018860/);assert(!second.text.includes('8010260'));
  assert.match((await ask('這能證明它導致分裂異常嗎？',dialog)).text,/不能/);
  assert.match((await ask('蛋白多長？',dialog)).text,/142/);
  assert.equal(await ask('m6A 有多少？',dialog),null);
  console.log('PASS: GEO, grouping, ID versions, import and study questions');
})().catch(e=>{console.error(e);process.exitCode=1});
