/* Offline regressions for free questions. Real data, simulated local token stream. */
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const {gunzipSync}=require('node:zlib');
const dist=path.resolve(__dirname,'../GeneLens/dist');
const read=name=>fs.readFileSync(path.join(dist,name));
const init=require(path.join(dist,'sql-wasm.js'));

function stream(packets){
  const bytes=new TextEncoder().encode(packets.map(x=>JSON.stringify(x)).join('\r\n'));
  return new ReadableStream({start(controller){
    // Split multibyte characters, JSON tokens and line boundaries.
    for(let i=0;i<bytes.length;i+=2)controller.enqueue(bytes.slice(i,i+2));
    controller.close();
  }});
}

async function main(){
  const sql=await init(),seed=new sql.Database(gunzipSync(read('genes.gz')));
  const calls=[],nodes={},doc={getElementById:id=>nodes[id],querySelectorAll:()=>[],querySelector:()=>({})};
  const packets=[{type:'start',label:'Qwen3 4B'},{type:'text',text:'文本🧪'},{type:'done',truncated:false}];
  const fetch=async(url,opts)=>{
    if(url.startsWith('study-data.gz?'))return new Response(read('study-data.gz'));
    assert.equal(url,'/api/chat');
    const input=JSON.parse(opts.body);
    calls.push(input);
    return new Response(stream([{type:'context',pairs:input.history.length},...packets]));
  };
  const sandbox=vm.createContext({seed,document:doc,location:{hostname:'127.0.0.1'},URL,URLSearchParams,
    fetch,Response,Blob,DecompressionStream,TextDecoder,crypto:webcrypto,AbortSignal,AbortController,
    setTimeout,clearTimeout,setInterval,clearInterval});
  const run=code=>vm.runInContext(code,sandbox);
  for(const n of ['analysis','questions','research-chat','assistant','freechat','compare','study','app']){
    run(read(n+'.js').toString().replace(/\bboot\(\);\s*$/,''));
  }
  const {Study,StudyData,FreeChat,pairLookup,ask}=run('db=seed;({Study,StudyData,FreeChat,pairLookup,ask})');
  assert.equal(FreeChat.enabled(),false);
  run('setModelStatus({model:true,freeChat:true})');
  assert.equal(FreeChat.enabled(),true);
  run('apiKey="online"');assert.equal(FreeChat.enabled(),false);run('apiKey=""');
  await Study.load();
  const target=pairLookup('BIRC5');
  const ctx={turns:[],targets:[target],study:Study.referenceContext([Study.chatRecord(target)])};
  const pick=(q,c=ctx)=>FreeChat.references(q,c);
  for(const q of ['帮我给读书会起个名字','How does a hash map work?','什么是 RNA？','什么是 RNA 修饰？',
    '我常听说 m6A，它主要有什么作用？','RNA 编辑到底是什么意思？','m6A 是啥？',
    '用 Python3 写一个简单的程序，结果用 HTML5 展示。','记住我叫 Code77，之后再问你。',
    '帮我解释一下 HTTP2。','Generate a journal title in English.',
    '帮我编辑一段话。','把「這些證據仍不足以下結論」翻成英文，只輸出譯文。',
    '简单解释一下什么是显著性。','给我写一段 Python，用字典统计出现次数。']){
    const r=await pick(q);
    assert.equal(r.text,'',q);
    assert.equal(r.links.length,0);
  }
  const numbers=await pick('算一下这几个数的中位数与均值，1，7，2，10。');
  assert.match(numbers.text,/均值 5，中位数 4\.5/);
  assert.equal(numbers.bucket,'numbers');
  assert.match((await pick('請用三個同學的成績打比方，教我為什麼中位數比均值更不怕極端值。')).text,/虚构/);
  const expr=await pick('BIRC5 的这两条结果怎么跟同学讲？用两句口语，不要念数字。');
  assert.match(expr.text,/8010260/);assert.match(expr.text,/8018860/);
  assert.match(expr.focus,/第一条.*降低/);
  assert.match(expr.focus,/第二条.*降低.*升高/);
  assert.match(expr.directions[0],/8010260.*各处理组均降低/);
  assert.match(expr.directions[1],/8018860.*降低.*升高/);
  const note=run('noteText')({route:'free',reference:expr,answer:'回答示例',tags:['Qwen3']});
  assert.match(note,/原表核对[^]*8010260[^]*8018860[^]*本机模型解读[^]*回答示例[^]*待核对/);
  const categories=await pick('TP53有几种修饰？只用一句。');
  assert.match(categories.focus,/4 种/);
  assert.doesNotMatch(categories.focus,/49|62/);
  assert.match(categories.text,/62 条/);
  assert.match((await pick('TP53 有几种 RNA 修饰？请简明回答。')).focus,/4 种/);
  assert.match((await pick('TP53 总共多少个位点？附上数据来源。')).text,/62 条/);
  assert.match((await pick('TP53 共有多少条修饰位点？')).focus,/62 条/);
  assert.ok(expr.links.some(([url])=>url.includes('GSE61989')));
  assert.doesNotMatch((await pick('第二条表达记录有什么变化？')).text,/8010260/);
  const literature=await pick('BIRC5 与细胞分裂异常有什么关系？');
  assert.ok(literature.links.some(([url])=>url.includes('PMC524069')));
  assert.match((await pick('TP53 和 BRCA1 比 m6A 谁更多，多多少？')).text,/179 条/);
  assert.match((await pick('O15392 对应什么蛋白？')).text,/Survivin/);
  assert.match((await pick('NM_001168.88 对应哪个基因？')).text,/版本不符/);
  assert.match((await pick('XYZFICT9999 有几条修饰？')).text,/未匹配/);
  assert.match((await pick('这个 GeneLens 能用来干嘛？')).text,/导入自己的表达表/);
  assert.equal((await pick('GSE12345 的第一条结果呢？')).bucket,'miss');
  assert.equal((await pick('TP53 有几种修饰？',{...ctx,pageFree:true})).text,'');
  const cohort=StudyData.parse('gene,id,C_1,C_2,T_1,T_2\nBIRC5,x1,1,3,6,8');
  const imported={...ctx.study,cohort,custom:true,results:[]};
  imported.selected=Study.chatRecord(target,imported);
  imported.results.push(imported.selected);
  const custom=await pick('这组数据里处理组均值是多少？',{...ctx,study:imported});
  assert.match(custom.text,/7\.000/);assert.match(custom.text,/5\.000/);
  assert.doesNotMatch(custom.text,/GSE61989|8010260/);assert.equal(custom.links.length,0);
  assert.equal(ctx.study.selected.label,'BIRC5');

  const decoded=[];
  await FreeChat.readStream(stream(packets),x=>decoded.push(x));
  assert.equal(decoded[1].text,'文本🧪');
  await assert.rejects(FreeChat.readStream(stream(packets.slice(0,2)),()=>{}),/未完成/);
  await assert.rejects(FreeChat.readStream(stream([{type:'error',message:'出了问题'}]),()=>{}),/出了问题/);
  assert.doesNotMatch(FreeChat.format('**<img src=x onerror=alert(1)>**'),/<img/);
  assert.match(FreeChat.format('```html\n<b>Hello</b>\n```'),/<pre><code>&lt;b&gt;Hello/);

  // Exercise the same submit path as a manual question. Any attempt to use
  // the old classifier or an external endpoint fails the fetch assertion.
  const send={disabled:false},answer={querySelector:()=>({}),isConnected:false};
  nodes.chatAsk={context:ctx,querySelector:()=>send,q:{style:{}}};
  nodes.messages={insertAdjacentHTML:()=>{},lastElementChild:answer};
  for(const id of ['fc-page','fc-stop','followups'])nodes[id]={};
  async function submit(q){
    const n=calls.length;
    await ask(q,true);
    assert.equal(calls.length,n+1,answer.textContent||q);
    assert.equal(calls.at(-1).question,q);
    assert.equal(ctx.turns.at(-1).answer,'文本🧪');
    assert.equal(send.disabled,false);
    assert.equal(ctx.pending,undefined);
    return calls.at(-1);
  }
  assert.equal((await submit('我可以问什么？')).history.length,0);
  assert.equal((await submit('我的代号是海星 31，记住了吗？')).evidence,'');
  assert.equal((await submit('我的代号是什么？')).history.length,2);
  const first=await submit('TP53 的 m6A 有幾條？');
  assert.equal(first.history.length,0);assert.match(first.evidence,/49 条/);
  const next=await submit('那 BRCA1 呢？');
  assert.equal(next.history.length,1);assert.match(next.evidence,/228 条/);
  const both=await submit('把刚才这两个基因的 m6A 记录数相减是多少？');
  assert.equal(both.history.length,2);assert.match(both.evidence,/179 条/);
  const creative=await submit('換個話題，幫我想兩個讀書會的名字。');
  assert.equal(creative.history.length,0);assert.equal(creative.evidence,'');
  const another=await submit('把第二个名字再改一下。');
  assert.equal(another.history.length,1);assert.equal(another.evidence,'');
  for(let i=0;i<8;i++)await submit('第 '+i+' 次追问，继续。');
  assert.equal(calls.at(-1).history.length,6);assert.equal(ctx.turns.length,12);
  packets[1].text='TP53 共 49 条位点记录。';
  await ask('TP53 有几种修饰？',true);
  const corrected=ctx.turns.at(-1);
  assert.match(corrected.rejected,/49 条/);
  assert.match(corrected.answer,/4 类，共 62 条/);
  assert.match(corrected.html,/模型数字与数据库不符/);
  assert.match(corrected.html,/4 类 · 62 条位点记录/);
  packets[1].text='文本🧪';
  await submit('换个话题，今天适合读什么书？');
  await ask(corrected.question,true,{turn:corrected});
  assert.equal(calls.at(-1).history.length,corrected.history.length);
  assert.equal(calls.at(-1).evidence,corrected.reference.focus);
  seed.close();
  console.log('PASS: free-form input, numeric grounding, gene and paper sources, custom data, topic shifts, isolated streaming and bounded chat history');
}
main().catch(err=>{console.error(err);process.exitCode=1});
