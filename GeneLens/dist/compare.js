'use strict';
// Keep the active comparison separate from the single record on the search page.
let pairView, pairTask, pairInsight;
const pairColors=['#5554d5','#067568'];
function targetFor(g,acc=''){
  const profile=allMods(g.id).find(p=>acc?p.acc===acc:p.acc.startsWith('ENSG'));
  if(acc&&!profile)throw Error('该转录本与选定的基因不匹配。');
  return {gene:geneById(g.id),profile};
}
function pairLookup(term){
  const found=find(term.trim());
  if(!found.length)throw Error('没有匹配到 '+term+'。请核对符号、Gene ID 或转录本版本。');
  if(found.length>1)throw Error('该别名有多个匹配，请输入准确的 Gene ID。可选 '+found.slice(0,3).map(g=>g.symbol+'（'+g.id+'）').join('、')+'。');
  return targetFor(found[0],found[0].acc);
}
const targetID=t=>t.profile?.acc.startsWith('ENST')?t.profile.acc:String(t.gene.id);
const targetText=t=>t.profile?.acc.startsWith('ENST')?t.profile.acc:t.gene.symbol;
// Changing the chart's scale or editing filter does not change the gene annotations.
const pairInsightKey=view=>view.targets.map(targetID).join('/');
function pairHash(view){
  const [a,b]=view.targets;
  return '#compare?'+new URLSearchParams({a:targetID(a),b:targetID(b),by:view.share?'share':'count',edit:view.exclude?'0':'1'});
}
function initialPair(){
  const a=targetFor(gene,profile?.acc);
  const b=pairLookup(a.gene.symbol==='BRCA1'?'BRCA2':'BRCA1');
  return {targets:[a,b],share:false,exclude:false};
}
function examplePair(){
  return {targets:['BRCA1','BRCA2'].map(pairLookup),share:false,exclude:false,example:true};
}
function readPair(hash){
  const params=new URLSearchParams(hash.split('?')[1]||'');
  if(!params.has('a')||!params.has('b'))return {...examplePair(),share:params.get('by')==='share',exclude:params.get('edit')==='0'};
  return {targets:['a','b'].map(k=>pairLookup(params.get(k).slice(0,80))),share:params.get('by')==='share',exclude:params.get('edit')==='0'};
}
function pairData(view){
  const {targets,share,exclude}=view;
  const totals=targets.map(t=>t.profile?measured(t.profile,{exclude}).total:null);
  const duplicate=targetID(targets[0])===targetID(targets[1]);
  const rows=types.filter(([k])=>!(exclude&&k==='editing')).map(([key,label,full])=>{
    const counts=targets.map(t=>t.profile?.[key]||null);
    const values=counts.map((v,i)=>v===null?null:share?v*100/totals[i]:v);
    const gap=duplicate||values.includes(null)?null:values[1]-values[0];
    return {key,label,full,counts,values,gap};
  }).filter(row=>row.counts.some(n=>n!==null));
  const sortByMax=row=>Math.max(...row.values.map(n=>n||0));
  rows.sort((a,b)=>sortByMax(b)-sortByMax(a));
  const scale=share?100:Math.max(1,...rows.map(sortByMax));
  const common=rows.filter(row=>row.gap!==null);
  let headline,summary;
  if(duplicate){
    headline='当前是同一条记录';
    summary='更换任一基因，或选择不同的转录本后即可计算差异。';
  }else if(totals.includes(null)){
    headline='有一方暂无修饰记录';
    summary='可继续查看已有的注释和分布。缺少数据的一方不参与差值计算。';
  }else if(!common.length){
    headline='当前没有共同收录的类别';
    summary='当前范围内缺少可直接对照的类别，不能据此推断两者的修饰差异。';
  }else{
    const max=Math.max(...common.map(row=>Math.abs(row.gap)));
    const leaders=common.filter(row=>Math.abs(Math.abs(row.gap)-max)<1e-9);
    if(max<1e-9){
      headline='共同收录的类别中，'+(share?'占比':'位点数')+'相同';
      summary='本次对比覆盖 '+common.length+' 个共同类别。';
    }else{
      headline=leaders.map(r=>r.label).join('、')+' 的'+(share?'占比':'位点数')+'差异最大';
      const text=share?(max<.05?'不足 0.1':max.toFixed(1))+' 个百分点':fmt(max)+' 条';
      summary=leaders.length===1?targetText(targets[leaders[0].gap>0?1:0])+(share?' 的占比更高':' 的位点记录更多')+'，相差 '+text+'。':'上述类别均相差 '+text+'。';
      summary+='两边共同收录 '+common.length+' 类。';
    }
  }
  return {targets,share,exclude,rows,totals,scale,headline,summary,duplicate};
}
function pairDisplay(value,share){
  if(value===null)return '未收录';
  if(!share)return fmt(value);
  return value>0&&value<.05?'<0.1%':value.toFixed(1)+'%';
}
function gapText(row,share){
  if(row.gap===null)return '—';
  if(Math.abs(row.gap)<1e-9)return '相同';
  const abs=Math.abs(row.gap);
  return (row.gap>0?'B':'A')+(share?' 高 ':' 多 ')+(share?(abs<.05?'不足 0.1':abs.toFixed(1)):fmt(abs));
}
function pairSource(t){
  return t.profile?.source?'个人更新 · '+t.profile.changed+' · '+t.profile.source:t.profile?'RMBase v3.0 · hg38':'暂无修饰数据';
}
function pairCsv(m){
  const head=['组别','基因','Gene ID','统计对象','包含 RNA 编辑','计入总数','来源',...sourceHeaders];
  const lines=m.targets.map((t,i)=>[i?'B':'A',t.gene.symbol,t.gene.id,t.profile?.acc||'未收录',m.exclude?'否':'是',m.totals[i]??'未收录',pairSource(t),...sourceCells(t.gene,t.profile)]);
  const body=m.rows.map(row=>[row.label,row.full,...row.counts.map(n=>n??'未收录'),...row.counts.map((n,i)=>n===null?'未收录':percent(n,m.totals[i])),row.gap===null?'不可比较':Math.abs(row.gap).toFixed(m.share?4:0),row.gap===null?'—':row.gap===0?'相同':row.gap>0?'B':'A']);
  saveCsv([head,...lines,[],['类别','名称','A 位点数','B 位点数','A 占比','B 占比',m.share?'绝对差（百分点）':'绝对差（条）','较高组'],...body],
    'GeneLens_'+m.targets.map(targetText).join('_')+'_对比.csv');
}
function pairReport(m,insight){
  const basis=(m.share?'按占比':'按位点数')+'比较，'+(m.exclude?'排除':'包含')+' RNA 编辑。';
  const totals=m.targets.map((t,i)=>(i?'B':'A')+' · '+scopeName(t)+'　'+(m.totals[i]===null?'未收录':fmt(m.totals[i])+' 条')).join('\n');
  return {question:basis,answer:[m.headline+'。'+m.summary,totals,insight?.text].filter(Boolean).join('\n\n'),
    tags:['数据库对比',insight?.tag].filter(Boolean),targets:m.targets,rankings:[],matrix:m,date:today()};
}
function matrixReportHTML(m){
  if(!m)return '';
  return `<section><h2>修饰分类对照</h2><p>${m.share?'占比按各自范围的总数计算，差值以百分点表示。':'按位点记录数比较，差值单位为条。'}仅计算共同收录类别的差值。</p>
    <table><thead><tr><th>类别</th><th>A · ${esc(targetText(m.targets[0]))}</th><th>B · ${esc(targetText(m.targets[1]))}</th><th>差值</th></tr></thead>
    <tbody>${m.rows.map(r=>`<tr><th>${r.label}</th>${r.values.map((v,i)=>`<td><i style="display:inline-block;vertical-align:middle;height:6px;border-radius:3px;margin-right:6px;background:${pairColors[i]};width:${(v||0)/m.scale*38}%"></i>${esc(pairDisplay(v,m.share))}</td>`).join('')}<td>${esc(gapText(r,m.share))}</td></tr>`).join('')}</tbody></table></section>`;
}

function pairPicker(t,i,m){
  const {gene:g,profile:p}=t;
  const scopes=allMods(g.id);
  const letter=i?'B':'A';
  return `<article class="card pair-pick" style="--series:${pairColors[i]}">
    <div class="pair-label"><b>${letter}</b><button type="button" data-pick="${g.id}" data-acc="${esc(p?.acc||'')}" title="查看基因详情">${esc(g.symbol)} ${icon('external')}</button><small>Gene ID ${g.id}</small></div>
    <form id="pair-form-${i}" class="pair-form" autocomplete="off">
      <div class="pair-input">${icon('search')}<input id="pair-input-${i}" list="pair-options-${i}" aria-label="更换基因 ${letter}" value="${esc(g.symbol)}" maxlength="80" placeholder="基因符号或编号"><datalist id="pair-options-${i}"></datalist><button type="submit" class="plain">确定</button></div>
      <select id="pair-scope-${i}" aria-label="${letter} 组的基因或转录本" ${scopes.length?'':'disabled'}>${scopes.length?scopes.map(row=>`<option value="${esc(row.acc)}" ${row.acc===p?.acc?'selected':''}>${row.acc.startsWith('ENST')?esc(row.acc):'基因汇总'}</option>`).join(''):'<option>暂无修饰记录</option>'}</select>
    </form>
    <div class="pair-error" id="pair-error-${i}" role="alert"></div>
    <div class="pair-number"><strong>${m.totals[i]===null?'—':fmt(m.totals[i])}</strong><span>条位点记录</span><span>${m.totals[i]===null?'未收录':measured(p,m).groups.length+' 类'}</span></div>
    <div class="pair-source source-links"><span>来源</span>${recordLinks(g,p)}${modOrigin(p)}</div></article>`;
}
function pairBar(row,m){
  return `<div class="matrix-row">
    <div class="matrix-name" title="${esc(row.full)}"><strong>${row.label}</strong><small>${row.full}</small></div>
    <div class="matrix-values">${row.values.map((n,i)=>`<div style="--series:${pairColors[i]}"><b>${i?'B':'A'}</b><i aria-hidden="true"><span style="width:${100*(n||0)/m.scale}%"></span></i><span class="${n===null?'missing':''}">${esc(pairDisplay(n,m.share))}</span></div>`).join('')}</div>
    <div class="matrix-gap" style="color:${!row.gap?'#66738b':pairColors[row.gap>0?1:0]}">${esc(gapText(row,m.share))}</div></div>`;
}
function paintPair(){
  stopPairTask();
  const m=pairData(pairView),[left,right]=m.targets;
  const canExplain=m.targets.every(t=>t.gene.zh||summaryOf(t.gene));
  const same=left.gene.id===right.gene.id;
  const selected=pairInsight?.key===pairInsightKey(m)?pairInsight:null;
  document.title=m.targets.map(targetText).join(' 与 ')+' · 基因对比 | GeneLens';
  $('compare').innerHTML=`<div class="libtitle row pair-heading"><h1>基因对比</h1><div class="row"><button class="outline" data-action="share" title="复制对比链接" aria-label="复制对比链接">${icon('link')}分享</button><button class="outline" id="pair-csv">${icon('download')}对比表</button><button class="primary" id="pair-export">${icon('download')}导出报告</button></div></div>
    ${pairView.example?'<div class="example-note"><span class="example-badge">示例</span><span>正在对比 BRCA1 与 BRCA2，替换任一基因即可开始自己的对比。</span></div>':''}
    <p class="libdesc">输入基因符号、别名、Gene ID 或转录本编号，按回车确认。两边可以选择同一基因的不同转录本。</p>
    <div class="pair-examples"><span>快速对比</span>${[['TP53','BRCA1'],['BRCA1','BRCA2'],['EGFR','ERBB2']].map(([a,b])=>`<button class="chip" data-example="${a},${b}">${a} / ${b}</button>`).join('')}<button class="tiny-link" id="pair-swap">${icon('swap')}交换 A / B</button></div>
    <div class="pair-pickers">${pairPicker(left,0,m)}${pairPicker(right,1,m)}</div>
    <article class="card matrix-panel">
      <div class="row matrix-controls"><h2>${icon('compare')}修饰分类对照</h2><div class="row">
      <label><input id="pair-edit" type="checkbox" ${m.exclude?'':'checked'}>包含 RNA 编辑</label>
      <div class="pair-switch" role="group" aria-label="比较方式"><button id="pair-count" aria-pressed="${!m.share}">位点数</button><button id="pair-share" aria-pressed="${m.share}">占比</button></div></div></div>
      <div class="pair-insight" aria-live="polite"><strong>${esc(m.headline)}</strong><span>${esc(m.summary)}</span></div>
      <div class="matrix-head"><span>修饰类别</span><span>${m.share?'各自占比':'位点记录数'} · 上方 A，下方 B</span><span>${m.share?'差值 / 百分点':'差值 / 条'}</span></div>
      ${m.rows.length?m.rows.map(r=>pairBar(r,m)).join(''):'<p class="note">当前范围没有可展示的类别，请换一个基因或调整 RNA 编辑选项。</p>'}
      ${modGlossary(m.rows.map(row=>row.key))}
      <p class="note">未收录的类别不参与差值计算。${m.share?'占比按各组计入的位点总数计算，差值由未四舍五入的占比计算。':'各类别使用同一刻度，按较大一方的记录数从高到低排列。'}记录多不能说明修饰水平更高。</p>
    </article>
    <article class="card pair-ai">
      <div class="row"><h2>${icon('spark')}功能解读</h2><button class="plain model-switch" data-action="config">${esc(modelName())} ${icon('down')}</button></div>
      <p class="note">${same?'功能注释来自同一个基因，不能据此区分转录本的特有功能。':'根据两份基因注释对比功能。完成解读后再导出报告，可以保留本次回答。'}</p>
      <div id="pair-answer" aria-live="polite">${selected?insightText(selected):''}</div>
      <div class="row pair-ai-actions"><button id="pair-explain" class="primary">${icon('spark')}${canExplain&&(hasLocal||apiKey)?same?'解读基因功能':'对比基因功能':'查看已有注释'}</button><button class="outline" id="pair-chat">继续追问</button></div>
      ${evidenceHTML(m.targets)}
    </article>`;
  for(const i of [0,1]){
    const input=$('pair-input-'+i),feedback=$('pair-error-'+i);
    const change=t=>{const targets=m.targets.slice();targets[i]=t;updatePair({targets})};
    input.onfocus=()=>input.select();
    input.oninput=()=>{
      const val=input.value.trim();
      $('pair-options-'+i).innerHTML=(val?suggestions(val):[]).map(g=>`<option value="${esc(g.acc||g.symbol)}">${esc(g.name)}</option>`).join('');
      feedback.textContent=val===m.targets[i].gene.symbol?'':'按回车或点击“确定”更新对比。';
    };
    $('pair-form-'+i).onsubmit=e=>{
      e.preventDefault();
      try{change(pairLookup(input.value))}catch(err){feedback.textContent=err.message;input.focus()}
    };
    $('pair-scope-'+i).onchange=e=>change(targetFor(m.targets[i].gene,e.target.value));
  }
  $('pair-swap').onclick=()=>updatePair({targets:[right,left]});
  $('compare').querySelectorAll('[data-example]').forEach(btn=>btn.onclick=()=>updatePair({targets:btn.dataset.example.split(',').map(pairLookup)}));
  $('pair-edit').onchange=e=>updatePair({exclude:!e.target.checked});
  $('pair-count').onclick=()=>updatePair({share:false});
  $('pair-share').onclick=()=>updatePair({share:true});
  $('pair-csv').onclick=()=>pairCsv(m);
  $('pair-export').onclick=()=>exportTurn(pairReport(m,pairInsight?.key===pairInsightKey(m)?pairInsight:null));
  $('pair-explain').onclick=()=>explainPair(m);
  $('pair-chat').onclick=()=>openChat();
}
function stopPairTask(){
  if(pairTask){pairTask.controller.abort();pairTask=null}
}
function updatePair(changes){
  pairView={...pairView,...changes};
  if(changes.targets)pairView.example=false;
  if(pairInsight?.key!==pairInsightKey(pairView))pairInsight=null;
  const exampleHash=pairView.share||pairView.exclude?'#compare?by='+(pairView.share?'share':'count')+'&edit='+(pairView.exclude?'0':'1'):'#compare';
  history.replaceState(null,'',pairView.example?exampleHash:pairHash(pairView));
  paintPair();
}
function openPairPage(){
  try{pairView=readPair(location.hash)}
  catch(err){pairView=examplePair();history.replaceState(null,'','#compare');toast('对比编号未匹配，已恢复默认示例。')}
  updatePair({});
}
function insightText(result){
  return `<div class="pair-response">${esc(result.text)}<small>${esc(result.tag)}</small></div>`;
}
async function explainPair(m){
  if(pairTask)return;
  const task={controller:new AbortController()},btn=$('pair-explain'),target=$('pair-answer');
  pairTask=task;
  const key=pairInsightKey(m);
  const label=btn.innerHTML;
  btn.disabled=true;$('pair-export').disabled=true;
  target.innerHTML=`<div class="waiting"><i class="spinner"></i><span>正在核对基因注释并整理中文解释…</span><button class="tiny-link" id="pair-original">直接看原文</button></div>`;
  $('pair-original').onclick=()=>task.controller.abort();
  const stopWatching=watchModel(target,task);
  try{
    const result=await explain(functionQuestion('对比基因功能',m.targets),m.targets,{},task);
    if(pairTask!==task||!target.isConnected)return;
    pairInsight={key,...result};
    target.innerHTML=insightText(pairInsight);
  }catch{
    if(pairTask===task)target.textContent='未能完成解读，请展开下方原文核对。';
  }finally{
    stopWatching();
    if(pairTask===task){
      pairTask=null;btn.disabled=false;btn.innerHTML=label;$('pair-export').disabled=false;
    }
  }
}
