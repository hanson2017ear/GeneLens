/* Run offline with node resources/test_questions.cjs. No browser, model or HTTP calls. */
'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm');
const {gunzipSync}=require('node:zlib'), path=require('node:path');
const dist=path.resolve(__dirname,'../GeneLens/dist');
const read=name=>fs.readFileSync(path.join(dist,name));
const data=JSON.parse(gunzipSync(read('study-data.gz')));
const init=require(path.join(dist,'sql-wasm.js'));

async function main(){
  const sql=await init();
  const seed=new sql.Database(gunzipSync(read('genes.gz')));
  const sandbox=vm.createContext({seed,document:{querySelectorAll:()=>[]},location:{hostname:'offline.test'},URL,URLSearchParams});
  const run=code=>vm.runInContext(code,sandbox);
  for(const name of ['analysis','questions','research-chat','assistant','compare','app']){
    run(read(name+'.js').toString().replace(/\bboot\(\);\s*$/,''));
  }
  const {D,Questions,ResearchChat,pairLookup,normalizeQuestion,resolveTargets,planQuestion,collectFacts,explain}=
    run('db=seed;({D:StudyData,Questions,ResearchChat,pairLookup,normalizeQuestion,resolveTargets,planQuestion,collectFacts,explain})');
  const index=D.indexData(data);
  const geo={samples:data.samples,names:['对照','siYAP #1','siYAP #2'],sizes:[4,4,4]};
  function study(symbols,cohort=geo){
    const targets=symbols.split(' ').map(x=>pairLookup(x));
    const results=targets.map(({gene:g,profile})=>{
      const rows=(cohort.records?cohort.records.get(g.symbol):index.geo.get(g.id))||[];
      return {g,label:g.symbol,profile,proteins:data.uni[g.id]||[],ref:data.ref[g.id]||[],
        rows:rows.map(r=>({...r,stats:D.group(r.values,cohort.sizes)}))};
    });
    return {targets:targets.slice(0,1),study:{results,selected:results[0],cohort,custom:!!cohort.records,
      summary:t=>t.label+' '+D.trend(t.rows),sign:x=>(x>0?'+':'')+x.toFixed(3),limits:'不能推断因果。',
      release:data.release,BIRC:'BIRC5',included:[{gid:332,id:'15477601',title:'Cell division and cell survival in the absence of survivin'}]}};
  }
  const expected={
    各组均值:'changes',逐条看方向:'direction',为什么分开看:'conflict',处理组互比:'between',
    差值怎么算:'calculation',变化最大:'rank',升幅最大:'rank',降幅最大:'rank',样本分组:'design',
    原始读数:'values',中位数:'median',最高与最低:'extremes',组内波动:'sd',取值范围:'range',质控线索:'quality',
    写研究结论:'summary',统计显著吗:'significance',判断因果:'limits',修饰与表达:'relation',追溯原表:'source',
    缺少表达值:'missing',哪些有数据:'coverage',变化方向分组:'directions',修饰记录排名:'modrank',
    编号对应:'refseq',审阅蛋白:'protein',结构域坐标:'features',实验结构:'pdb',预测与实验:'prediction',
    检索式:'search',细胞分裂证据:'literature',已选论文:'selectedPapers',
    共同修饰:'matrix',数量差异:'matrix',占比差异:'matrix',排除编辑:'matrix',回到对比:'matrix',
    功能对比:'function',一句话功能:'function',详细解读:'function',功能与修饰:'both',
    基因档案:'identity',注释来源:'source',理解位点数:'meaning',统计口径:'scope',转录本合计:'txsum',
    转录本数量:'transcripts',前五名:'transcripts',记录最少:'transcripts','m6A 排名':'transcripts'
  };
  let total=0;
  async function answer(ctx,input){
    const q=normalizeQuestion(input);
    if(ctx.study){
      const turn=await ResearchChat.answer(q,ctx,{},{});
      if(turn)return {route:turn.kind,text:turn.text};
    }
    const r=resolveTargets(q,ctx);
    const plan=planQuestion(q,ctx,r.targets,r.explicit,r.fromRank,r.pairReference);
    const {parts,rankings}=collectFacts(q,r.targets,plan);
    if(['function','both'].includes(plan.route))parts.unshift((await explain(q,r.targets,ctx,{})).text);
    return {route:plan.route,text:parts.join('\n'),ranking:rankings[0]};
  }
  async function check(name,ctx){
    const items=Questions.catalog(ctx),answers=new Map();
    assert(items.length>0,name);
    assert.equal(new Set(items.map(x=>x.q)).size,items.length,name+' duplicate prompts');
    for(const {label,q} of items){
      const key=name+' / '+q;
      const result=await answer(ctx,q);
      const route=expected[label]||(/含义$/.test(label)?'definition':/^第\d+条记录$/.test(label)?'changes':'sites');
      assert.equal(result.route,route,key);
      assert.ok(result.text.trim(),key);
      assert.doesNotMatch(result.text,/NaN|undefined|Infinity|当前研究台没有选中|请核对序号/,key);
      answers.set(label,result.text);
      total++;
    }
    return label=>answers.get(label);
  }
  const b=study('BIRC5'), result=await check('BIRC5',b);
  assert.match(result('第1条记录'),/8010260/);
  assert.doesNotMatch(result('第1条记录'),/8018860/);
  assert.match(result('第2条记录'),/8018860/);
  assert.doesNotMatch(result('第2条记录'),/8010260/);
  assert.match(result('各组均值'),/-0\.264/);
  assert.match(result('各组均值'),/\+0\.024/);
  assert.match(result('逐条看方向'),/1 次升高，3 次降低/);
  assert.match(result('中位数'),/9\.370/);
  assert.match((await answer(b,'每組標準差是多少？')).text,/样本标准差/);
  assert.match((await answer(b,'取值範圍呢？')).text,/极差/);
  assert.match(result('原始读数'),/GSM1517977/);
  assert.match(result('审阅蛋白'),/O15392/);
  assert.match(result('已选论文'),/Cell division/);
  const second=await answer({...b,route:'study',studyLast:{kind:'changes',targets:[b.study.selected]}},'那第二條呢？');
  assert.match(second.text,/8018860/);
  assert.doesNotMatch(second.text,/8010260/);
  const multi=await check('8 genes',study('BIRC5 AURKB CDCA8 INCENP CCNB1 CDK1 MKI67 YAP1'));
  assert.match(multi('哪些有数据'),/YAP1/);
  const tp=pairLookup('TP53'),brca=pairLookup('BRCA1');
  const single=await check('TP53',{targets:[tp]});
  assert.match(single('修饰分布'),/62 条/);
  assert.match(single('转录本合计'),/1,?053 条.*62 条.*991 条/);
  assert.match(single('m6A 净占比'),/90\.7%/);
  const pair=await check('pair',{targets:[tp,brca]});
  assert.match(pair('数量差异'),/179 条/);
  assert.match(pair('排除编辑'),/5\.9 个百分点/);
  const tx=await check('transcript',{targets:[pairLookup('ENST00000269305.8')]});
  assert.match(tx('与基因比较'),/8 条/);
  const {ranking}=await answer(b,'按总位点数列出排名前五的转录本。');
  const ranked={...b,ranking,route:'transcripts'};
  const follow=await check('after transcript ranking',ranked);
  assert.match(follow('看榜首'),new RegExp(ranking.list[0].acc));
  for(const p of ranking.list.slice(0,2))assert(follow('对比前两条').includes(p.acc));
  assert.match((await answer(ranked,'那第二条呢？')).text,new RegExp(ranking.list[1].acc));
  const custom=D.parse('gene,id,C_1,C_2,T_1\nTP53,r1,1,3,7\nTP53,r2,5,6,5\nTP53,r3,1,1,1');
  const imported=await check('custom',study('TP53',custom));
  assert.match(imported('组内波动'),/无法估计/);
  assert.match(imported('组内波动'),/1\.4142/);
  assert.match(imported('中位数'),/2\.000/);
  assert.match(imported('第3条记录'),/r3/);
  assert.equal(imported('质控线索'),undefined);
  const missing=await check('absent expression',study('BRCA1',custom));
  assert.match(missing('缺少表达值'),/零表达/);
  assert.equal(missing('各组均值'),undefined);
  // Personal updates must be read from the live profile, not the example counts.
  seed.run("UPDATE mods SET m6a=1,m1a=0,m5c=0,m7g=0,psi=0,nm=0,editing=0,other=0,source='local-test' WHERE gid=7157 AND acc LIKE 'ENSG%'");
  const edited=await check('edited TP53',{targets:[pairLookup('TP53')]});
  assert.match(edited('修饰分布'),/1 条位点记录/);
  assert.match(edited('注释来源'),/local-test/);
  assert.equal(edited('不含编辑'),undefined);
  seed.close();
  console.log('PASS: '+total+' suggested questions across search, comparisons, study and imports');
}
main().catch(e=>{console.error(e);process.exitCode=1});
