/* Local data and export check, run from the assignment directory with Node 20+. */
const fs=require('node:fs'), zlib=require('node:zlib'), assert=require('node:assert/strict');
const init=require('../GeneLens/dist/sql-wasm.js'), vm=require('node:vm');
const els={}, button={}, box={}, feed={lastElementChild:box,insertAdjacentHTML(){}};
const field=id=>els[id]??={};
const document={getElementById:field,querySelectorAll:()=>[],querySelector:()=>({})};
const ctx=vm.createContext({document,location:{hostname:'127.0.0.1',hash:''},console,clearTimeout,setTimeout,fetch,AbortSignal,AbortController,URL,URLSearchParams,Blob,Response,DecompressionStream,TextDecoder});
const run=code=>vm.runInContext(code,ctx);
(async()=>{
  const SQL=await init();
  const compressed=fs.readFileSync('GeneLens/dist/genes.gz');
  const bytes=zlib.gunzipSync(compressed);
  assert(bytes.equals(fs.readFileSync('GeneLens.sqlite')));
  ctx.seedDb=new SQL.Database(bytes);
  run(fs.readFileSync('GeneLens/dist/report.js','utf8'));
  run(fs.readFileSync('GeneLens/dist/assistant.js','utf8'));
  run(fs.readFileSync('GeneLens/dist/freechat.js','utf8'));
  run(fs.readFileSync('GeneLens/dist/questions.js','utf8'));
  run(fs.readFileSync('GeneLens/dist/compare.js','utf8'));
  run(fs.readFileSync('GeneLens/dist/app.js','utf8').replace(/\bboot\(\);\s*$/,''));
  // The same loader must accept a .gz download and browser-decompressed responses.
  ctx.fetch=async()=>new Response(compressed,{headers:{'Content-Length':String(compressed.length)}});
  assert(bytes.equals(await run('loadDatabase()')));
  assert.equal(els.loadProgress.value,compressed.length);
  ctx.fetch=async()=>new Response(bytes.subarray(0,100));
  assert(bytes.subarray(0,100).equals(await run('loadDatabase()')));
  ctx.fetch=async()=>new Response('<html>not found</html>');
  await assert.rejects(run('loadDatabase()'),/格式不正确/);
  ctx.fetch=async()=>new Response('short',{headers:{'Content-Length':'400'}});
  await assert.rejects(run('loadDatabase()'),/下载不完整/);
  ctx.fetch=fetch;
  run("choose('TP53');choose('BRCA1')");
  assert.equal(run('pendingSearch'),'BRCA1');
  run('pendingSearch=null');
  run("db=seedDb;gene=find('p53')[0];profiles=allMods(gene.id);profile=profiles[0]");
  assert.equal(run('gene.id'),7157);
  assert.equal(run("find('ENSG00000141510')[0].symbol"),'TP53');
  assert.equal(run("find('ENST00000269305.8')[0].id"),7157);
  assert.equal(run("find('ENST00000269305.99').length"),0);
  assert.equal(run('breakdown(profile).total'),62);
  assert.equal(run("geneOptions('TP5')[0].symbol"),'TP53');
  assert(run("geneOptions('P53').some(g=>g.id===7157&&g.reason==='别名')"));
  assert.equal(run("geneOptions('7157')[0].reason"),'编号');
  assert.equal(run('breakdown(profiles[1]).total'),54);
  assert.equal(run("breakdown(allMods(find('PTEN')[0].id)[0]).total"),77);
  assert.equal(run('profiles.length'),30);
  assert.equal(run('shareURL()'),'https://hanson2017ear.github.io/GeneLens/#search?q=7157');
  assert.equal(run("searchParam('#search?q=%42RCA1')"),'BRCA1');
  assert.equal(run("searchParam('#compare?q=TP53')"),'');
  assert.equal(run("searchParam(recordHash(gene,profiles[1]))"),'ENST00000269305.8');
  run("choose(searchParam('#search?q=BRCA1'),true)");
  assert.equal(run('breakdown(profile).total'),276);
  run("choose(searchParam('#search?q=ENST00000269305.8'),true)");
  assert.equal(run('profile.m6a'),44);
  assert.equal(run('shareURL()'),'https://hanson2017ear.github.io/GeneLens/#search?q=ENST00000269305.8');
  run("choose('ENST00000269305.99',true)");
  assert.match(els.result.innerHTML,/没有找到/);
  assert.match(els.result.innerHTML,/未收录 ENST00000269305\.99/);
  assert.match(els.result.innerHTML,/data-acc="ENST00000269305\.8"/);
  assert(!els.result.innerHTML.includes('ringtext'));
  run("choose('ENST00000000000.99',true)");
  assert(!els.result.innerHTML.includes('data-acc='));
  run("choose('TP53 有多少修饰？',true)");
  assert.match(els.result.innerHTML,/没有找到/);
  run("choose('7157',true)");
  assert.equal(run('breakdown(profile).total'),62);
  assert.equal(run('restoreSettings({})'),undefined);
  run('renderSources()');
  const catalog=els.sources.innerHTML;
  assert(catalog.includes('https://doi.org/10.1093/nar/gkad1070')&&catalog.includes('stable_ids/index.html'));
  for(const end of ['Homo_sapiens.gene_info.gz','ncbiRefSeqLink.txt.gz','genes.hg38.tar.gz','trans.hg38.tar.gz','37956310/','annotation_service.html'])assert(catalog.includes(end),end);
  assert.equal(run("personalURL('javascript:alert(1)')"),'');
  assert.equal(run("personalURL('笔记原件')"),'');
  assert.equal(run("personalURL('https://example.org/record?id=7157')"),'https://example.org/record?id=7157');
  assert.equal(run("personalURL('doi:10.1093/nar/gkad1070')"),'https://doi.org/10.1093/nar/gkad1070');
  assert.equal(run("ensemblURL(gene,null)"),'https://www.ensembl.org/Homo_sapiens/Gene/Summary?g=ENSG00000141510');
  assert.equal(run("ensemblURL(gene,profiles[1])"),'https://www.ensembl.org/Homo_sapiens/Transcript/Summary?t=ENST00000269305');
  assert.match(run("annotationURL({...gene,synced:'2026-12-07'})"),/^https:\/\/mygene\.info\/v3\/gene\/7157\?/);
  assert.equal(run("modFile(undefined)"),'');
  assert.equal(run("modFile({...profile,source:'课堂纸质材料'})"),'');
  assert.match(run("modFile(profiles[1])"),/transFiles\/trans\.hg38\.tar\.gz$/);
  run('render()');
  assert.match(els.result.innerHTML,/NCBI Gene/);assert.match(els.result.innerHTML,/37956310/);
  run('profile=profiles[1];render();profile=profiles[0]');
  assert.match(els.result.innerHTML,/Ensembl 转录本/);
  run('let out;download=(data,name)=>{out={data,name}};dialog=()=>{};compare()');
  els.saveComparison.onclick();
  const body=run('out.data'), records=body.trim().split('\r\n');
  assert.equal(records.length,31);
  assert(records.some(x=>x.includes('"ENST00000269305.8","54","44","2","3","0","0","0","5","0"')));
  run("csv()");assert.equal(run('out.data').trim().split('\r\n').length,5);
  run("let dual=initialPair(),matrix=pairData(dual)");
  assert.deepEqual([...run('matrix.totals')],[62,276]);
  assert.equal(run("matrix.rows.find(x=>x.key==='m6a').gap"),179);
  assert.equal(run("matrix.rows.find(x=>x.key==='m1a').gap"),null);
  assert.match(run('matrix.summary'),/179 条/);
  assert.equal(run('pairHash(readPair(pairHash(dual)))'),run('pairHash(dual)'));
  run("currentPage='compare';pairView={...dual,exclude:true,share:true}");
  assert.equal(run('shareURL()'),'https://hanson2017ear.github.io/GeneLens/#compare?a=7157&b=672&by=share&edit=0');
  run("currentPage='search';pairView=undefined");
  assert.equal(run("pairLookup('p53').gene.id"),7157);
  assert.equal(run("pairLookup('7157').gene.symbol"),'TP53');
  assert.throws(()=>run("pairLookup('FAKEGENE1234')"),/没有匹配/);
  run('pairCsv(matrix)');
  assert.match(run('out.data'),/未收录/);
  assert.match(run('out.data'),/不可比较/);
  assert.match(run('out.data'),/"49","228"/);
  assert.match(run('out.data'),/NCBI Gene 链接/);
  assert.match(run('out.data'),/geneFiles\/genes\.hg38\.tar\.gz/);
  assert(!run('out.data').includes('trans.hg38.tar.gz'));
  assert.match(run("reportDocument(pairReport(matrix,null))"),/B 多 179/);
  assert.equal(run("pairData({...dual,share:true}).rows.find(x=>x.key==='m6a').gap.toFixed(1)"),'3.6');
  run("let filtered=pairData({...dual,exclude:true,share:true})");
  assert.equal(run('pairInsightKey(filtered)'),run('pairInsightKey(dual)'));
  assert.notEqual(run('pairInsightKey({...dual,targets:dual.targets.slice().reverse()})'),run('pairInsightKey(dual)'));
  assert.deepEqual([...run('filtered.totals')],[54,236]);
  assert.equal(run("filtered.rows.find(x=>x.key==='m6a').gap.toFixed(1)"),'5.9');
  assert(!run("filtered.rows.some(r=>r.key==='editing')"));
  assert.match(run("pairData({...dual,targets:[gene, gene].map(g=>targetFor(g))}).headline"),/同一条/);
  assert.match(run("pairData({...dual,targets:[pairLookup('NATP'),pairLookup('BRCA1')]}).headline"),/暂无/);
  run("let txView=readPair('#compare?a=ENST00000635293.1&b=ENST00000269305.8&edit=1&by=count')");
  assert.deepEqual([...run('pairData(txView).totals')],[60,54]);
  assert.match(run("reportDocument(pairReport(pairData(txView),null))"),/transFiles\/trans\.hg38\.tar\.gz/);
  assert(!run("reportDocument(pairReport(pairData(txView),null))").includes('geneFiles/genes.hg38.tar.gz'));
  assert.equal(run('pairHash(txView)'),"#compare?a=ENST00000635293.1&b=ENST00000269305.8&by=count&edit=1");
  run("currentPage='data'; filter='BRCA1';refreshTable()");
  assert.match(els.items.innerHTML,/BRCA1/);
  els.chatAsk={q:{},querySelector:()=>button,context:run('({targets:[{gene,profile}],turns:[]})')};els.messages=feed;
  if(process.argv.includes('--local')){
    ctx.server=process.env.GENELENS_TEST_URL||'http://127.0.0.1:8765';
    assert.match(ctx.server,/^http:\/\/127\.0\.0\.1:\d+$/);
    ctx.status=await (await fetch(ctx.server+'/api/status')).json();
    run("setModelStatus(status);const send=post;post=(url,...args)=>send(server+url,...args)");
    run(process.argv.includes('--plus')?"modelMode='plus'":"modelMode='lite'");
    if(process.argv.includes('--trace'))run("const verify=verifyExplanation;verifyExplanation=(raw,...args)=>{const value=verify(raw,...args);if(!value&&args.length>=3)console.log('Rejected model response:',raw);return value}");
  }
  async function query(q,expected){
    box.innerHTML=box.textContent='';
    const previous=els.chatAsk.context.turns.at(-1);
    ctx.q=q;await run('ask(q)');
    const turn=els.chatAsk.context.turns.at(-1);
    const result=previous===turn?box.textContent:turn.answer+' '+turn.tags.join(' · ')+(turn.rankings.length?' '+box.innerHTML.split('<details')[0].replace(/<[^>]+>/g,' '):'');
    if(turn!==previous){
      assert(box.innerHTML.includes('导出报告')&&box.innerHTML.includes('查看依据与原文')&&box.innerHTML.includes('answer-links'));
      const links=box.innerHTML.split('answer-links')[1].split('</div>')[0];
      if(turn.route==='function')assert(!links.includes('RMBase'));
      if(q==='資料來源連結')assert(links.includes('37956310/')&&links.includes('ncbi.nlm.nih.gov/gene/7157'));
    }
    if(/差异最大|共同收录/.test(q)){
      assert(turn!==previous&&turn.matrix&&box.innerHTML.includes('mini-matrix'));
      const rendered=run("reportDocument($('chatAsk').context.turns.at(-1))");
      assert(rendered.includes('修饰分类对照')&&!rendered.includes('<script'));
      assert.equal(rendered.includes('差值以百分点表示'),turn.matrix.share);
    }
    if(q==='比较第一条和第二条的总位点数'){
      const visible=box.innerHTML.split('<details')[0];
      assert(visible.includes('long-ids')&&visible.includes('相差 6 条')&&visible.includes('>60<')&&visible.includes('>54<'));
    }
    if(q==='回到基因汇总有多少条位点？'){
      assert.equal(turn.targets.length,1);
      assert.equal((run("reportDocument($('chatAsk').context.turns.at(-1))").match(/class="record"/g)||[]).length,1);
      assert(!box.innerHTML.includes('stat-viz')&&!result.includes('两者'));
    }
    console.log(q,result.slice(0,250));
    for(const bit of expected)assert(result.includes(bit),q+' => '+result+' missing '+bit);
    return result;
  }
  const initialChat=els.chatAsk.context;
  assert.equal(run("answerDepth(normalizeQuestion('請再詳細說明'))"),'detail');
  assert.equal(run("answerDepth(normalizeQuestion('再講短一點'))"),'brief');
  assert.equal(run("explanationDepth='detail';answerDepth('基因功能')"),'detail');
  assert.equal(run("answerDepth('用一句话说明')"),'brief');
  run("explanationDepth='standard'");
  assert.equal(run("engineState({phase:'loading',mode:'lite',models:{lite:'Qwen3 0.6B'}})"),'正在加载 Qwen3 0.6B');
  assert.match(run("engineState({phase:'generating',mode:'plus',models:{plus:'Qwen3 4B'}})"),/4B 正在生成/);
  assert.equal(run("engineState({phase:'idle',models:{}})"),'按需加载');
  assert.equal(run("verifyExplanation('MALAT1 编码一种蛋白。',[pairLookup('MALAT1')],'MALAT1 产生长链非编码 RNA。')"),'');
  assert.equal(run("verifyExplanation('NEAT1 在细胞核中形成囊泡。',[pairLookup('NEAT1')],'NEAT1 nucleus paraspeckle')"),'');
  assert.equal(run("verifyExplanation('只输出简体中文。',[{gene}],gene.zh)"),'');
  assert.equal(run("verifyExplanation('BRCA1 和 BRCA2 均参与同源重组。',[pairLookup('BRCA1'),pairLookup('BRCA2')],'BRCA1 BRCA2',['DNA 修复','同源重组'])"),'');
  assert.equal(run("oneSentence('BRCA1 参与修复。BRCA2 参与同源重组。',[pairLookup('BRCA1'),pairLookup('BRCA2')])"),'BRCA1 参与修复，BRCA2 参与同源重组。');
  assert.equal(run("oneSentence('TP53 编码 p53。下一句。',[{gene}])"),'TP53 编码 p53。');
  assert(!/mutations? |cancer/i.test(run("annotatedFacts(find('BRAF')[0],'详细介绍')")));
  els.chatAsk.context=run('({targets:dual.targets,turns:[],pairFilter:true,pairShare:true,lastPair:dual.targets})');
  await query('A 组呢？',['TP53','54 条']);
  await query('B 组呢？',['BRCA1','236 条']);
  await query('回到对比',['5.9 个百分点','不含']);
  await query('m6A 有多少条？',['179 条']);
  els.chatAsk.context=initialChat;
  for(const [q,...expected] of [
    ['BRCA1有多少条修饰记录？','276 条'],['去掉 RNA 编辑后还有多少？','236 条'],
    ['P53中有几个m6A位点？','49 条'],['那BRCA1呢？','228 条'],['占比呢？','82.6%'],
    ['TP53 和 BRCA1 哪个 m6A 位点更多？','179 条','228 条','49 条'],
    ['哪类修饰的差异最大？','m⁶A','179 条'],
    ['哪类修饰的占比差异最大？','3.6 个百分点'],
    ['两边共同收录哪些修饰？','3 类','m⁵C'],
    ['排除 RNA 编辑后，哪类修饰的占比差异最大？','5.9 个百分点','不含'],
    ['哪类修饰的差异最大？','5.9 个百分点','不含'],
    ['后者呢？','BRCA1','236 条'],
    ['A 组有多少个 m6A？','TP53','49 条','90.7%'],
    ['那 B 組呢？','BRCA1','228 条','96.6%'],
    ['回到对比','5.9 个百分点','不含'],
    ['兩邊共同收錄哪些修飾？','2 类','m⁵C'],
    ['数量呢？','179 条','不含'],
    ['占比呢？','5.9 个百分点','不含'],
    ['m6A 差多少？','5.9 个百分点'],
    ['哪类修饰的位点数差异最大？','179 条','不含'],
    ['算上 RNA 编辑后，哪类修饰的占比差异最大？','3.6 个百分点','包含'],
    ['BRCA1和BRCA2各有多少条记录？','276 条','216 条','60 条'],
    ['TP53 有几条转录本？','29 条'],['哪条转录本位点最多？','ENST00000635293.1','60 条'],
    ['它有多少个 m6A？','ENST00000635293.1','48 条','80.0%'],
    ['第二条呢？','ENST00000269305.8','44 条'],
    ['它有多少条位点？','ENST00000269305.8','54 条'],
    ['比较第一条和第二条的总位点数','ENST00000635293.1','ENST00000269305.8','6 条'],
    ['前者有多少条 RNA 编辑？','ENST00000635293.1','7 条'],
    ['回到基因汇总有多少条位点？','62 条'],
    ['哪条转录本位点最多？','ENST00000635293.1','60 条'],
    ['比较第一条和第二条的总位点数','6 条'],
    ['回到基因汇总有多少条位点？','62 条','49 条'],
    ['ENST00000269305.8 有多少条位点？','54 条'],
    ['和基因汇总相比，位点总数差多少？','相差 8 条','62 条','54 条'],
    ['回到基因汇总有多少条位点？','62 条'],
    ['TP53 的位点数排在前 3 条的转录本','ENST00000635293.1','ENST00000617185.4'],
    ['第一条有多少个 m6A？','48 条'],
    ['整个基因的 m6A 有多少？','49 条'],
    ['那和 BRCA1 比呢？','228 条','179 条'],
    ['后者呢？','BRCA1','228 条'],
    ['ENST00000269305.8 有几个修饰位点？','54 条'],['去掉 RNA 编辑后还有多少？','49 条'],
    ['基因汇总有多少个位点？','62 条'],['m⁶A 是什么意思？','甲基腺苷','49 条'],
    ['FAKEGENE98765 的功能是什么？','没有匹配'],['ENST00000269305.99 有多少条？','没有匹配'],
    ['数据来源呢？','7157','RMBase'],['資料來源連結','7157','37956310'],['转录本和基因有什么区别？','共享位点'],
    ['Gene ID 7157 有多少条记录？','62 条'],['TP53 的 m5C 和 m1A 分别有多少？','3 条','2 条'],
    ['這個基因有幾類 RNA 修飾？','4 类','62 条'],
    ['TP53 在哪條染色體上？','17p13.1','7157'],['BRCA1 的別名呢？','BRCC1','17q21.31'],
    ['TP53 和 BRCA1 的 m6A 占比差多少？','3.6 个百分点'],
    ['TP53和BRCA1和BRCA2有多少个位点？','只保留两个'],
    ['NATP 有多少条修饰记录？','暂无匹配','判定为零'],
    ['TP53 的 m3C 有几条？','没有将'],
    ['TP53 的 m5A 有几条？','没有将'],
    ['TP53 有多少个 m6A？','49 条'],
    ['去掉 RNA 编辑后 m6A 占比呢？','54 条','90.7%'],
    ['那 BRCA1 呢？','236 条','96.6%'],
    ['算上 RNA 编辑后总共有多少条修饰记录？','276 条','228 条'],
  ]){
    assert.doesNotMatch(await query(q,expected),/Qwen3/);
  }
  const answer=await query('请用一句话通俗解释 TP53 的功能',['TP53']);
  assert.doesNotMatch(answer,/TP53\s*是(?:一种)?肿瘤抑制蛋白/);
  if(process.argv.includes('--local'))assert.match(answer,process.argv.includes('--plus')?/Qwen3 4B/:/Qwen3/);
  assert(box.innerHTML.includes('查看依据与原文')&&box.innerHTML.includes('ncbi.nlm.nih.gov/gene/7157'));
  const compare=await query('BRCA1 和 BRCA2 的功能有什么区别？',['BRCA1','BRCA2']);
  assert.doesNotMatch(compare,/单链/);
  assert(box.innerHTML.includes('ncbi.nlm.nih.gov/gene/672')&&box.innerHTML.includes('ncbi.nlm.nih.gov/gene/675'));
  await query('再用一句话概括',['BRCA1','BRCA2']);
  const summary=await query('TP53 是做什么的？它的 RNA 有多少种修饰和位点？',['TP53','4 类','62 条','49 条']);
  if(process.argv.includes('--local'))assert.match(summary,/Qwen3 (4B|0\.6B) 解读/);
  const report=run("reportDocument($('chatAsk').context.turns.at(-1))");
  for(const html of [report,run("reportDocument(pairReport(matrix,null))")]){
    assert(html.includes(run('modificationLimit'))&&html.indexOf(run('modificationLimit'))<html.indexOf('<div class="answer">'));
  }
  assert(report.includes('ENSG00000141510.17')&&report.includes('人类基因与 RNA 修饰查询报告'));
  assert(!report.includes('再用一句话概括')&&!report.includes('<script')&&!report.includes('API Key'));
  assert(report.includes('数据来源链接')&&report.includes('geneFiles/genes.hg38.tar.gz')&&report.includes('37956310/')&&report.includes('ncbiRefSeqLink.txt.gz'));
  assert(!report.includes('transFiles/trans.hg38.tar.gz'));
  assert.equal(run("$('chatAsk').context.turns.length"),12);
  run("exportTurn($('chatAsk').context.turns.at(-1))");
  assert.equal(run('out.data'),report);
  assert.match(run('out.name'),/TP53.*\.html$/);
  if(process.argv.includes('--demo')){
    assert.match(summary,/Qwen3 4B 解读/);
    fs.writeFileSync('GeneLens-TP53查询报告.html',report);
  }
  if(process.argv.includes('--pair-demo')){
    const insight=await run("explain(functionQuestion('对比基因功能',dual.targets),dual.targets,{}, {controller:new AbortController()})");
    assert.match(insight.tag,/Qwen3 4B 解读/);
    assert.match(insight.text,/BRCA1/);
    assert.match(insight.text,/TP53/);
    ctx.testInsight=insight;
    const paired=run("reportDocument(pairReport(matrix,testInsight))");
    assert(paired.includes('B 多 179')&&paired.includes('Qwen3 4B 解读')&&!paired.includes('<script'));
    console.log('Pair demo:',insight.text);
    fs.writeFileSync('GeneLens-双基因对比报告.html',paired);
  }
  await query('TP53 有多少条记录？',['62 条']);
  const before=run("$('chatAsk').context.turns.at(-1)");
  assert.equal(run("verifyExplanation('TP53 导致 1000 个位点。',[{gene}],gene.zh)"),'');
  assert.equal(run("verifyExplanation('TP53 编码肿瘤抑制蛋白。\\n基因符号：TP53',[{gene}],gene.zh)"),'TP53 编码肿瘤抑制蛋白。');
  assert.equal(run("verifyExplanation('TP53 编码肿瘤抑制蛋白。\\n基因符号：BRCA1',[{gene}],gene.zh)"),'');
  assert.match(run("verifyExplanation('TP53 是一种肿瘤抑制蛋白。',[{gene}],gene.zh)"),/TP53 编码一种肿瘤抑制蛋白/);
  run("applyEdit('m:'+profile.acc,{counts:[1,0,0,0,0,0,0,0],source:'offline test',date:'2026-12-08'})");
  assert.equal(run("pairData(readPair(pairHash(dual))).totals[0]"),1);
  assert.equal(run("matrix.totals[0]"),62);
  assert.match(run("reportDocument(pairReport(pairData(readPair(pairHash(dual))),null))"),/offline test/);
  assert(!run("reportDocument({question:'来源',answer:'个人更新',tags:[],targets:[pairLookup('TP53')],rankings:[],date:today()})").includes('geneFiles/genes.hg38.tar.gz'));
  await query('TP53 有多少条记录？',['共 1 条']);
  assert(box.innerHTML.includes('offline test'));
  assert(before.answer.includes('62 条'));
  const backup=new SQL.Database(run('db.export()'));
  assert.equal(backup.exec("select m6a from mods where acc='ENSG00000141510.17'")[0].values[0][0],1);
  assert.equal(backup.exec("select m6a from mods where acc='ENST00000269305.8'")[0].values[0][0],44);

  // Exercise the public study controls with the same offline data and export callback.
  for(const file of ['analysis','research-chat','study'])run(fs.readFileSync('GeneLens/dist/'+file+'.js','utf8'));
  ctx.fetch=async url=>{
    assert.match(url,/^study-data\.gz/);
    return new Response(fs.readFileSync('GeneLens/dist/study-data.gz'));
  };
  document.styleSheets=[];
  document.getElementById=id=>id==='s-draft'?null:field(id);
  for(const id of ['s-query','s-suggest'])els[id]={id,addEventListener(){},setAttribute(){},removeAttribute(){}};
  const visit=hash=>{ctx.location.hash=hash;return run('Study.open()')};
  const studyAction=action=>els.study.onclick({target:{closest:()=>({dataset:{do:action}})}});
  run("currentPage='study';hasLocal=false;apiKey='';recentQuery=null");
  await visit('#study');
  assert.equal(els['s-example'].hidden,false);
  const chart=els['s-output'].innerHTML;
  assert.match(chart,/s-expression-heading[^]*?解读这组结果/);
  assert.equal(chart.split('解读这组结果').length,2);
  assert.match(chart,/GSE61989[^]*?均值差不代表显著性[^]*?<figure/);
  const turn=await run("ResearchChat.answer(normalizeQuestion('帮我把这组结果写成一段有依据的结论。'),{study:Study.context()},{},{})");
  ctx.saved=run('noteText')({route:'study',answer:turn.text,tags:turn.tags});
  assert.match(ctx.saved,/8010260[^]*8018860/);
  assert(run('Study.saveNote(saved).saved'));
  assert(run('Study.saveNote(saved).saved'));
  assert(!run("Study.saveNote('x'.repeat(1601)).saved"));
  assert.equal(run('Study.savedNotes().length'),1);
  await visit('#study?q=BRCA1');
  assert.equal(run('Study.savedNotes().length'),0);
  assert(els['s-report-notes'].hidden);
  assert(run("Study.saveNote(Study.context().limits+'这证明了直接调控。').saved"));
  studyAction('report');
  assert.match(run('out.data'),/请核对干预对象/);
  await visit('#study?q=BIRC5');
  assert.equal(els['s-example'].hidden,true);
  assert.match(els['s-report-notes'].textContent,/1 条回答/);
  studyAction('report');
  const studyReport=run('out.data');
  assert.match(studyReport,/href="#notes-0"[^]*id="notes-0"/);
  assert.equal(studyReport.split(ctx.saved).length,2);
  assert(studyReport.includes(run('modificationLimit'))&&studyReport.indexOf(run('modificationLimit'))<studyReport.indexOf('<section>'));
  assert.doesNotMatch(studyReport,/请补充检验方法|请核对干预对象/);
  // The built-in limitations must not mask a new claim in the same note.
  assert(run("Study.saveNote('BIRC5 显著降低。').saved"));
  studyAction('report');
  assert.match(run('out.data'),/请补充检验方法/);
  await visit('#study?q=NOTAGENE123');
  assert.match(document.title,/未找到/);
  assert.match(els['s-output'].innerHTML,/返回 BIRC5 示例[^]*导出未匹配清单/);
  console.log('PASS: local suggestions, study warning, per-gene notes, report links, failed search');
  console.log('PASS: database loading, shared links, gene/transcript pairs, exclusions, count and ratio differences, unavailable values, follow-ups, user edits, CSV, SQLite and report exports');
})().catch(e=>{console.error(e);process.exitCode=1});
