// Interactive research page. Only public symbols and the user's keywords go to literature search.
const Study=(()=>{
  const defaults='BIRC5',cycle='BIRC5 AURKB CDCA8 INCENP CCNB1 CDK1 MKI67 YAP1';
  const geoUrl='https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=';
  const pmid=id=>'https://pubmed.ncbi.nlm.nih.gov/'+id+'/';
  const uniprot=acc=>'https://www.uniprot.org/uniprotkb/'+acc+'/entry';
  const pdbUrl=id=>'https://www.rcsb.org/structure/'+id;
  const source='GSE61989 · HUVEC · 30 h';
  const noteLimit=1600;
  const buttons=['表达变化','编号与蛋白','文献与结论'];
  const palette=['#5960ce','#098675','#cc6d27','#974da4','#317bb1','#ac4962'];
  const f=n=>n.toFixed(3).replace(/^-0\.000$/,'0.000');
  const sign=n=>Math.abs(n)<.0005&&n!==0?n.toExponential(1):(n>0?'+':'')+f(n);
  const safeFile=s=>s.replace(/[^\w.-]/g,'_');
  const note=text=>`<p class="s-note">${text}</p>`;
  const geoLinks=()=>[link(geoUrl+'GSE61989','GSE61989'),link(geoUrl+'GPL6244','GPL6244'),link(pmid(25635998),'研究论文'),link(data.urls['GSE61989_series_matrix.txt.gz'],'表达矩阵 ↓'),link(data.urls['GPL6244.annot.gz'],'平台注释 ↓')].join(' · ');
  let data,index,loading,custom,cohort,results=[],entries=[],selected,tab=0,lastHash,version=0,example=false;
  let paperSearch=new Map(),drafts=new Map(),included=new Map(),savedAnswers=new Map();
  const BIRC='BIRC5 编码 Survivin。它是染色体乘客复合体的组成部分，参与染色体分离和胞质分裂。';
  function load(){
    if(!loading)loading=fetch('study-data.gz?v=12').then(async r=>{
      if(!r.ok)throw Error('无法读取研究数据');
      const bytes=new Uint8Array(await r.arrayBuffer());
      const json=bytes[0]===31?new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))):new Response(bytes);
      data=await json.json();
      index=StudyData.indexData(data);
    }).catch(e=>{loading=null;throw e});
    return loading;
  }
  async function open(){
    const id=++version,hash=location.hash;
    document.title='基因研究台 | GeneLens';
    const root=$('study');
    if(!index)root.innerHTML='<div class="loading"><span class="spinner"></span>正在载入表达矩阵和蛋白索引…</div>';
    try{await load()}catch{
      root.innerHTML='<div class="empty">研究数据载入失败。<button data-action="retry">重试</button> 或 <a href="#search">继续查基因与 RNA 修饰</a></div>';
      return;
    }
    if(currentPage!=='study'||id!==version)return;
    root.innerHTML=`<div class="s-hero">
      <h1>基因研究台</h1><p>比较不同组的基因表达变化，结合文献证据整理研究结论。</p>
      <form id="s-lookup" role="search"><div class="s-input">${icon('search')}<input id="s-query" aria-label="基因符号、别名、Gene ID、RefSeq 或 UniProt 编号" placeholder="输入基因、编号或问题" autocomplete="off" spellcheck="false" maxlength="2000" required>
      <button class="primary">开始分析</button><div class="gene-options" id="s-suggest" hidden></div></div><button type="button" data-do="import">${icon('list')}导入表达表</button></form>
      <div id="s-example" class="example-note" hidden><span class="example-badge">示例</span><span>以下为 BIRC5 示例结果，输入基因符号或编号开始查询。</span></div>
      <div class="s-examples">${FreeChat.enabled()?`<button class="fc-entry" data-do="free">${icon('spark')}自由提问</button>`:'试一试'} <button data-set="BIRC5">BIRC5</button><button data-set="${cycle}">细胞分裂 · 8 个基因</button><button data-set="BRCA1 BRCA2 RAD51 TP53">DNA 修复</button><button data-set="O15392 NM_001168.3 332">跨库查编号</button></div>
    </div><div id="s-output" aria-live="polite"></div>`;
    root.onclick=click;
    bindGeneOptions($('s-query'),$('s-suggest'),(g,prefix)=>go(prefix+(g.acc||g.symbol)),true);
    $('s-query').onfocus=e=>{if(example&&e.target.value===defaults)e.target.select()};
    $('s-lookup').onsubmit=e=>{e.preventDefault();submit($('s-query').value)};
    const params=new URLSearchParams(hash.split('?')[1]);
    const q=params.get('q')?.trim().slice(0,2000);
    const preview=!q&&params.get('example')==='1';
    // Explicit links take priority. Bare navigation keeps the active batch and its selected gene.
    const explicit=!!q||preview;
    const keepSelection=example?!recentQuery:selected?.g?.id===recentQuery?.id;
    const resume=explicit?hash===lastHash&&!custom:keepSelection||(custom&&!selected?.g);
    if(resume&&entries.length){
      run(entries.map(e=>e.raw).join(' '),selected?.key);
    }else if(explicit){
      if(custom)clearDrafts();
      custom=null;tab=0;
      example=preview;run(q||defaults);
    }else{
      tab=0;example=!recentQuery;
      run(example?defaults:geneById(recentQuery.id).symbol);
    }
    if(q&&selected?.g)rememberQuery(selected.g,selected.g.acc);
    lastHash=hash;
  }
  function submit(raw){
    closeSuggestions();
    const question=/[\u4e00-\u9fff?？]|^(what|how|why|compare|which)\b/i.test(raw);
    if(FreeChat.enabled()&&(question||FreeChat.isMessage(raw))){
      // A lowercase list such as "egfr myc gapdh" is still a database query.
      const tokens=raw.trim().split(/[\s,，;；、]+/);
      if(!question&&tokens.length<=30&&tokens.every(t=>/^[\w.-]+$/.test(t)&&resolveForChat(t).g))return go(raw);
      $('s-query').value=entries.map(e=>e.raw).join(', ');
      if(selected?.g)showGene(selected.g,selected.g.acc||'',false,false);
      openChat(raw.trim(),false,false,true);
      return;
    }
    if(!question)return go(raw);
    if(raw.length>240)return toast('每个问题最多 240 字，请分开提问。');
    const found=[];
    const words=raw.toUpperCase().match(/[A-Z][A-Z\d_.-]*|\d+/g)||[];
    for(const word of new Set(words.slice(0,20))){
      if(/^(?:RNA|DNA|MRNA|GENE|GEO|YAP|SIYAP|CTRL|HUVEC|PDB|ID|GSM\d+|GSE\d+|M[1567][ACG]|\d{1,2})$/.test(word))continue;
      if(selected?.rows.some(r=>r.id===word))continue;
      const g=StudyData.resolve(word,index,find,geneById).g;
      if(g&&(!custom||custom.records.has(g.symbol.toUpperCase())))found.push(g.symbol);
    }
    if(found.length&&found.some(x=>!results.some(t=>t.label===x)))go(found.join(' '));
    if(!selected?.g)return toast('请先选中已匹配的基因。');
    $('s-query').value=entries.map(e=>e.raw).join(', ');
    showGene(selected.g,'',false,false);
    openChat(raw.trim());
  }
  function go(raw,preview=false){
    const q=raw.trim();
    if(!q)return toast('请输入基因或编号');
    closeSuggestions();
    example=preview;
    if(!custom){
      const hash=example?'#study?example=1':'#study?'+new URLSearchParams({q});
      if(location.hash!==hash)history.pushState(null,'',hash);
      lastHash=hash;
    }
    tab=0;run(q);
    if(!example&&selected?.g)rememberQuery(selected.g,selected.g.acc,!custom);
  }
  function record(entry,source){
    const {raw,g}=entry;
    const lookup=source.records?.has(raw)?raw:g?.symbol.toUpperCase();
    const matches=source.records?source.records.get(lookup):index.geo.get(g?.id);
    if(!g&&!matches)return null;
    const mods=g?allMods(g.id):[];
    return {key:source.records?lookup:g.id,g,label:g?.symbol||raw,mods,profile:mods.find(m=>m.acc.startsWith('ENSG')),
      proteins:data.uni[g?.id]||[],ref:data.ref[g?.id]||[],
      rows:(matches||[]).map(row=>({...row,stats:StudyData.group(row.values,source.sizes)}))};
  }
  // A lookup from chat must not replace the visible study, selected table or notes.
  function resolveForChat(raw){
    if(index)return StudyData.resolve(raw,index,find,geneById);
    const hits=find(raw);
    return hits.length===1?{raw,g:hits[0]}:{raw,issue:hits.length?'对应多个基因':'本地索引未匹配'};
  }
  function chatRecord(target,study){
    const existing=study?.results.find(t=>t.g?.id===target.gene.id);
    if(existing)return existing;
    if(!index)return null;
    const g=target.gene;
    return record({raw:g.symbol.toUpperCase(),g},study?.cohort||{sizes:[4,4,4]});
  }
  function run(raw,keep){
    version++;
    $('s-example').hidden=!example;
    const tokens=[...new Set(raw.toUpperCase().split(/[\s,，;；、]+/).filter(Boolean))];
    if(!tokens.length||tokens.length>30||tokens.some(t=>t.length>64)){
      $('s-query').value=raw;
      document.title='请检查查询内容 · GeneLens';
      $('s-output').innerHTML='<div class="s-panel">每次可比较 1 至 30 个编号，每个最长 64 个字符。请用逗号或空格分开。<div class="empty-actions"><button data-set="BIRC5">返回 BIRC5 示例</button><a href="#search">去基因查询</a></div></div>';
      results=[];entries=[];selected=null;return;
    }
    cohort=custom||{names:['对照','siYAP #1','siYAP #2'],sizes:[4,4,4],samples:data.samples};
    $('s-query').value=tokens.join(', ');
    entries=tokens.map(q=>StudyData.resolve(q,index,find,geneById));
    const byKey=new Map();
    for(const entry of entries){
      const item=record(entry,cohort);
      if(item&&!byKey.has(item.key))byKey.set(item.key,item);
    }
    results=[...byKey.values()];
    selected=byKey.get(keep)||results[0];
    if(selected&&!selected.rows.length)tab=1;
    render();
  }
  function mapping(){
    return entries.map(e=>{
      const possible=e.candidates?.map(g=>`<button data-set="${g.id}">${esc(g.symbol)} · ${g.id}</button>`).join(' ')||'';
      return e.issue?`<div class="s-warn">${esc(e.raw)} · ${esc(e.issue)} ${possible}${custom?.records.has(e.raw)?'，仅比较原表数值':''}</div>`:
        (e.g.symbol.toUpperCase()!==e.raw?`<span class="s-map">${esc(e.raw)} → ${esc(e.g.symbol)} · ${e.g.id}</span>`:'');
    }).join('');
  }
  function modsLabel(t){
    if(!t.profile)return '基因汇总未收录';
    const {groups,total}=breakdown(t.profile);
    return `${groups.length} 类 · ${fmt(total)} 条记录`;
  }
  function limits(){
    return custom?'按导入数值原尺度比较。请先核实分组、单位和归一化方式。未检验显著性，不能据此推断因果。':
      '表达数据仅来自 GSE61989（HUVEC，siYAP 处理 30 h，12 个样本），不代表该基因的普遍表达水平。均值差不代表显著性，也不能证明直接调控或细胞分裂异常。';
  }
  function limitsHTML(){
    return esc(limits()).replace(/均值差不代表显著性|未检验显著性/,'<strong>$&</strong>');
  }
  function summary(t){
    return t.rows.length?`${t.label} · ${t.rows.length} 条记录，${StudyData.trend(t.rows)}`:`${t.label} · 当前数据集未匹配到表达记录`;
  }
  function render(){
    const t=selected,out=$('s-output');
    const sourceBar=`<div class="s-line s-tools"><div>${custom?`<strong>我的表达表</strong> · ${fmt(custom.records.size)} 个标识 · 仅此页面 <button data-do="reset">切回 GEO</button>`:`${link(geoUrl+'GSE61989','GSE61989')} · HUVEC · 30 h`} · ${cohort.samples.length} 个样本</div>
      <div class="s-actions"><button data-do="rank">按均值差筛选</button>${t?`<button data-do="csv">${icon('download')}数据 CSV</button><button class="primary" data-do="report">${icon('book')}导出报告</button>
        <button type="button" id="s-report-notes" class="s-link" data-do="notes" hidden></button>`:''}</div></div>`;
    const head=sourceBar+mapping();
    if(!t){
      document.title='未找到 · GeneLens';
      out.innerHTML=mapping()+`<div class="s-panel"><h2>未找到唯一匹配的基因</h2><p>请核对人类基因符号、别名或编号。</p>
        <div class="empty-actions"><button data-set="BIRC5">返回 BIRC5 示例</button><a href="#search">去基因查询</a><button data-do="csv">${icon('download')}导出未匹配清单</button></div></div>`+sourceBar;
      return;
    }
    document.title=`${t.label} · 基因研究台 | GeneLens`;
    const many=results.length>1;
    out.innerHTML=head+
      (many?`<div class="s-genes">${results.map((x,i)=>`<button data-select="${i}" aria-pressed="${x===t}">${esc(x.label)}${x.rows.length?'':' · 缺表达'}</button>`).join('')}</div>`:'')+
      `<div class="s-tabs">${buttons.map((s,i)=>`<button aria-pressed="${tab===i}" data-view="${i}">${s}</button>`).join('')}</div>
      <div class="s-grid"><div class="s-panel s-main">${tab===0?expression(t):tab===1?identity(t):literature(t)}</div>
      <aside class="s-panel s-side">${facts(t)}</aside></div>${many?table():''}`;
    if(tab===2&&t.g)bindLiterature(t);
    else updateNoteBadge();
  }
  function facts(t){
    if(!t.g)return `<h2>${esc(t.label)}</h2><p>保留了表中的原名。缺少唯一的人类 Gene ID，未关联蛋白、文献或 RNA 修饰。</p>`;
    const {g,profile}=t,tx=t.mods.filter(isTranscript).sort((a,b)=>breakdown(b).total-breakdown(a).total);
    const top=tx[0],description=g.id===332?BIRC:g.zh||g.name;
    return `<div class="s-line"><h2>${esc(g.symbol)}</h2>${link(ncbi(g),'Gene '+g.id)}</div>
      <p>${esc(description)}</p>
      <div class="s-ask-links">${tab!==0?`<button class="s-link" data-do="ask">${icon('spark')}解读这组结果</button>`:''}
      <button data-do="questions">${icon('list')}全部问题 · ${Questions.catalog({study:context(),targets:[{gene:g,profile}]}).length}</button></div>
      <div class="s-mod"><b>RNA 修饰</b><strong>${modsLabel(t)}</strong>
      ${profile?note(esc(profile.acc)+' · '+(profile.source?'个人记录':'RMBase hg38')):''}
      ${top?`<p>${tx.length} 条转录本中，记录最多的为 <a href="${recordHash(g,top)}">${esc(top.acc)}</a>（${fmt(breakdown(top).total)} 条）。</p>`:''}
      ${note('仅统计目前收录的修饰类型。转录本可能共享位点，不能相加作为基因总数。')}<a class="s-link" href="${recordHash(g,profile)}">查看各转录本与修饰类型 →</a></div>
      <div class="s-mod"><b>${t.proteins.length?'审阅蛋白':'蛋白注释'}</b>
      ${t.proteins.length?t.proteins.map(([acc,len])=>`<p>${link(uniprot(acc),acc)} · ${len} aa</p>`).join(''):note('本快照未匹配到审阅蛋白。')}
      <button class="s-link" data-view="1">核对编号与结构 →</button></div>`;
  }
  function plot(r,recordIndex){
    const lo=Math.min(...r.values),hi=Math.max(...r.values);
    const pos=x=>hi===lo?50:4+(x-lo)/(hi-lo)*92;
    let offset=0;
    const lines=r.stats.map((s,i)=>{
      const dots=s.values.map((v,j)=>{
        const sample=cohort.samples[offset++];
        const title=sample+' · '+v;
        const dot=`<span title="${esc(title)}" aria-label="${esc(title)}" class="s-dot" style="left:${pos(v)}%;top:${12.5+(j%4)*25}%"></span>`;
        return custom?dot:`<a href="${geoUrl+sample}" target="_blank" rel="noopener noreferrer" aria-label="${esc(title)}">${dot}</a>`;
      }).join('');
      return `<div class="s-track" data-group="${i}" style="--color:${palette[i]}"><span>${esc(cohort.names[i])}</span><div class="s-axis">${dots}<i style="left:${pos(s.avg)}%"></i></div><strong>${f(s.avg)}</strong><b class="${s.delta>0?'s-plus':s.delta<0?'s-minus':''}">${i?sign(s.delta):'—'}</b></div>`;
    }).join('');
    return `<figure class="s-plot"><figcaption>记录 ${esc(r.id)} ${r.shared?' · 多基因映射':''}</figcaption>
      ${recordIndex===0?note(custom?'编号取自导入表的 id 列，未提供时按数据行编号。':'这是 GPL6244 芯片平台的记录编号，对应表达矩阵中的一行。同一基因可对应多行。'):''}
      <div class="s-track s-scale"><span>分组</span><div><span>${f(lo)}</span><span>${f(hi)}</span></div><span>均值</span><span>均值差</span></div>${lines}</figure>`;
  }
  function samples(t,exporting=false){
    return `<div class="s-scroll" role="region" aria-label="各样本表达值" tabindex="0"><table><thead><tr><th>分组</th><th>样本</th>${t.rows.map(r=>`<th>${esc(r.id)}</th>`).join('')}${custom?'':'<th>全表中位数</th>'}</tr></thead><tbody>${cohort.samples.map((gsm,i)=>{
      let k=0,j=i;
      while(j>=cohort.sizes[k])j-=cohort.sizes[k++];
      return `<tr><td>${esc(cohort.names[k])}</td><td>${custom?esc(gsm):link(geoUrl+gsm,gsm)}</td>${t.rows.map(r=>`<td>${r.values[i]}</td>`).join('')}${custom?'':`<td>${f(data.medians[i])}</td>`}</tr>`;
    }).join('')}</tbody></table></div>${!custom?note('GSM1517977 的全表中位数为 7.163，高于其余样本。保留全部样本，建议结合原始质控信息核查。'):''}`;
  }
  function expression(t){
    const more=t.rows.length>12;
    return `<div class="s-line s-expression-heading"><h2>${esc(summary(t))}</h2>${t.g?`<button type="button" class="primary" data-do="ask">${icon('spark')}解读这组结果</button>`:''}</div>
      <p class="s-limit">${limitsHTML()}</p>${t.rows.length?
      note('每个点代表一个样本，竖线代表组均值。均值差 = 该组均值 − 首组均值。每条记录单独定标。')+t.rows.slice(0,12).map(plot).join('')+
      (more?note('图中显示前 12 条，导出数据包含全部记录。'):'')+
      (t.rows.some(r=>r.shared)?note('多重映射的记录也可能来自其他基因，请结合平台注释判断。'):'')+
      `<details><summary>查看每个样本的原值${custom?'':'与质控线索'}</summary>${t.rows.length>60?note('记录较多，请导出 CSV 查看所有数值。'):samples(t)}</details>`:
      note('没匹配到表达值不能当作零表达。可导入其他表达表或查询基因注释。')}
      <div class="s-line">${custom?note('数据保留在此页面，刷新即清除。'):note(geoLinks())}<button class="s-link" data-view="2">查文献，写结论 →</button></div>`;
  }
  function table(){
    const all=results.flatMap(t=>t.rows),max=all.reduce((a,r)=>Math.max(a,...r.stats.slice(1).map(s=>Math.abs(s.delta))),0)||1;
    return `<div class="s-panel s-matrix"><h2>${results.length} 个基因的表达与 RNA 修饰</h2>
      ${note('横条从零向左右延伸，表示相对首组的均值差。RNA 修饰按基因汇总，来源与表达矩阵不同。')}
      <div class="s-scroll" role="region" aria-label="多基因表达对照表" tabindex="0"><table><thead><tr><th>基因</th><th>记录</th><th>${esc(cohort.names[0])} 均值</th>${cohort.names.slice(1).map(n=>`<th>Δ ${esc(n)}</th>`).join('')}<th>RNA 修饰</th></tr></thead><tbody>
      ${results.map((t,i)=>(t.rows.length?t.rows.slice(0,60):[null]).map(r=>`<tr><td><button class="s-link" data-select="${i}">${esc(t.label)}</button></td><td>${r?esc(r.id)+(r.shared?' *':''):'未匹配'}</td><td>${r?f(r.stats[0].avg):'—'}</td>
        ${r?r.stats.slice(1).map(s=>`<td><span class="s-strip"><i class="${s.delta<0?'s-minus':'s-plus'}" style="${s.delta<0?'right':'left'}:50%;width:${Math.abs(s.delta)/max*50}%"></i></span>${sign(s.delta)}</td>`).join(''):`<td colspan="${cohort.names.length-1}">—</td>`}<td>${modsLabel(t)}</td></tr>`).join('')).join('')}
      </tbody></table></div>${note('* 表示平台记录对应多个基因。每个标识最多展示 60 条记录，CSV 包含全部。')}</div>`;
  }
  function identity(t){
    if(!t.g)return '<h2>原表标识未匹配</h2>'+expression(t);
    const {g}=t;
    return `<h2>${esc(g.symbol)} · 人类</h2><p>${esc(g.name)}</p>
      <p>${link(ncbi(g),'Gene ID '+g.id)}　${esc(g.locus)}　${g.ensg?link(ensemblURL(g,t.profile),g.ensg):''}</p>
      ${g.summary?`<details><summary>展开英文功能注释</summary><p>${esc(g.summary)}</p>${link(annotationURL(g)||ncbi(g),g.synced?'更新来源':'RefSeq 注释表')}</details>`:''}
      <details><summary>RefSeq 转录本和蛋白编号 · ${t.ref.length} 对应记录</summary>
      ${t.ref.map(([nm,np])=>`<p>${link('https://www.ncbi.nlm.nih.gov/nuccore/'+nm,nm)}　${np?link('https://www.ncbi.nlm.nih.gov/protein/'+np,np):'无对应蛋白编号'}</p>`).join('')}
      ${note(link(refs.refseqFile,'UCSC · ncbiRefSeqLink')+' · 不同版本须分别核对。')}</details>
      ${!t.rows.length?note('当前表达表没有匹配记录，不能据此推断基因不表达。'):''}
      ${t.proteins.map(([acc,len,features,pdb])=>`<div class="s-protein"><h3>${link(uniprot(acc),acc)} · ${len} aa</h3>
        ${note('UniProtKB / Swiss-Prot · '+esc(data.release)+' · 结构域与重复区')}
        ${features.length?`<div class="s-ruler"><b>1</b><b>${len}</b>${features.map(([a,b,name],j)=>`<i style="left:${100*(a-1)/len}%;width:${100*(b-a+1)/len}%;background:${palette[j%6]}" title="${esc(name)} ${a}–${b}"></i>`).join('')}</div>
        <p>${features.map(([a,b,name],j)=>`<span style="border-left:4px solid ${palette[j%6]};padding-left:6px">${esc(name)} ${a}–${b}</span>`).join('　')}</p>`:note('当前快照没有带明确边界的结构域或重复区，不能推断不存在。')}
        <p><b>实验结构 · PDB</b>　${pdb.length} 条交叉引用</p>
        <p>${pdb.slice(0,6).map(id=>link(pdbUrl(id),id)).join('　')} ${pdb.length>6?link(uniprot(acc)+'#structure','查看全部'):''}</p>
        ${acc==='O15392'?note('1E31 是 Survivin 二聚体的 X 射线结构（2.71 Å），不能单独证明整个染色体乘客复合体的作用。'):note('核对实验方法、链和覆盖范围。结构条目可能只覆盖部分残基。')}
        <p><b>预测结构</b>　${link('https://alphafold.ebi.ac.uk/entry/'+acc,'前往 AlphaFold DB 核对')} · 预测结果需与实验结构区分。</p></div>`).join('')}
      ${note('UniProt 数据经整理 · '+link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0'))}`;
  }
  function paperExample(t){
    if(t.g?.id!==332)return '';
    return `<div class="s-limit"><b>独立研究 · 细胞分裂</b><p>Yang 等在另一项人细胞研究中观察到，Survivin 减少伴随染色体分离和胞质分裂异常。</p>
      ${link(pmid(15477601),'Yang 等，2004 · PMID 15477601')} · ${link('https://pmc.ncbi.nlm.nih.gov/articles/PMC524069/','查看原文与图表')}</div>`;
  }
  function caution(text){
    // The assistant includes the chart's own disclaimer verbatim. Check the rest of the note.
    text=text.replaceAll(limits(),'');
    if(/显著|顯著|p\s*[=<]|统计学意义|統計學意義|significan/i.test(text))return '请补充检验方法和统计结果，均值差本身不支持显著性判断。';
    if(/导致|導致|引起|证明|證明|直接|调控|調控|caus|prove/i.test(text))return '请核对干预对象和独立实验证据。表达表只支持组间描述。';
    return '';
  }
  function literature(t){
    if(!t.g)return '<h2>请先核对基因标识</h2>';
    const id=t.g.id,state=paperSearch.get(id);
    const dataset=custom?'导入表':'GSE61989';
    const trend=StudyData.trend(t.rows).replace('对照',custom?'首组':'对照');
    const conclusion=t.rows.length?`${dataset} 中，${esc(t.label)} 有 ${t.rows.length} 条表达记录，${trend}。`:
      `${dataset} 未匹配到 ${esc(t.label)} 的表达记录，无法判断其表达变化。`;
    return `<h2>${esc(t.label)} 的研究结论</h2>
      <p class="s-conclusion">${conclusion}</p>
      <h3>核对证据</h3>
      <ul class="s-checks">
        <li>${custom?'各组数值的单位和归一化方式是否一致？':'论文中的细胞、处理和时间点是否与 HUVEC、siYAP 处理 30 h 一致？'}</li>
        <li>${t.rows.length?'原文是否报告了统计检验和支持因果关系的实验？本表只比较组均值，无法判断显著性或直接调控。':'平台注释是否覆盖该基因？缺少记录无法说明基因不表达。'}</li>
        ${t.rows.some(r=>r.shared)?'<li>有记录对应多个基因，表达变化不能只归于当前基因。</li>':''}
      </ul>
      ${paperExample(t)}
      <form id="s-paper"><input aria-label="文献检索关键词" placeholder="英文关键词，可留空" maxlength="100" value="${esc(state?.topic??(id===332?'mitosis':''))}"><button class="primary">查论文</button></form>
      ${note('检索会将标准基因名及关键词发给 Europe PMC，超时或失败时改查 PubMed。勾选题录可加入报告，需自行核对原文。')}
      <div id="s-papers"></div><div class="s-line"><h3>记录你的判断</h3><button type="button" data-do="report">${icon('book')}导出报告</button></div>
      <textarea id="s-draft" maxlength="${noteLimit}" aria-label="个人研究笔记" aria-describedby="s-draft-help s-warning" placeholder="哪条证据支持你的判断？哪些问题还不能回答？">${esc(drafts.get(t.key)||'')}</textarea>
      <div class="s-line s-note" id="s-draft-help"><span>笔记只在本页保留，刷新前请导出报告。</span><span id="s-note-length"></span></div>
      <div class="s-warn" id="s-warning" role="status"></div>`;
  }
  const paperId=(id,p)=>id+'/'+p.id;
  async function pubmedFallback(id,symbol,topic){
    const signal=AbortSignal.timeout(13000);
    async function query(endpoint,args){
      const params=new URLSearchParams({db:'pubmed',retmode:'json',...args});
      const res=await fetch('https://eutils.ncbi.nlm.nih.gov/entrez/eutils/'+endpoint+'.fcgi?'+params,{signal,referrerPolicy:'no-referrer'});
      if(!res.ok)throw Error();
      return res.json();
    }
    const term=symbol+'[Title/Abstract]'+(topic?' AND "'+topic.replaceAll('"','')+'"[Title/Abstract]':'');
    const ids=(await query('esearch',{term,retmax:'5'})).esearchresult.idlist;
    if(!ids.length)return [];
    const papers=(await query('esummary',{id:ids.join(',')})).result;
    return ids.filter(x=>/^\d+$/.test(x)&&papers[x]?.title).map(x=>({
      gid:id,id:x,title:papers[x].title,journal:papers[x].fulljournalname,year:papers[x].pubdate
    }));
  }
  function bindLiterature(t){
    const id=t.g.id,symbol=t.g.symbol;
    const box=$('s-papers'),form=$('s-paper'),input=form.querySelector('input'),draft=$('s-draft');
    draft.oninput=()=>{
      drafts.set(t.key,draft.value);
      $('s-note-length').textContent=`${draft.value.length} / ${noteLimit}`;
      const warning=caution(draft.value);
      $('s-warning').textContent=warning?'用词提示 · '+warning:'';
      updateNoteBadge();
    };
    draft.oninput();
    function display(){
      const state=paperSearch.get(id)||{},topic=state.topic??input.value;
      const pub='https://pubmed.ncbi.nlm.nih.gov/?term='+encodeURIComponent(symbol+'[Title/Abstract]'+(topic?' AND '+topic:''));
      const papers=new Map([...included.values()].filter(p=>p.gid===id).map(p=>[p.id,p]));
      for(const p of state.list||[])papers.set(p.id,p);
      box.innerHTML=note(link(pub,'在 PubMed 核对检索结果 ↗')+'　'+esc(state.message||''))+
        [...papers.values()].map(p=>`<div class="s-paper"><b>${link(pmid(p.id),p.title)}</b>${note(esc([p.journal,p.year,'PMID '+p.id].filter(Boolean).join(' · ')))}
        ${p.abstract?`<details><summary>查看原文摘要</summary><p>${esc(p.abstract)}</p></details>`:''}
        <label><input type="checkbox" value="${p.id}" ${included.has(paperId(id,p))?'checked':''}> 加入报告参考文献</label></div>`).join('');
      box.onchange=e=>{
        const p=papers.get(e.target.value);
        if(p)e.target.checked?included.set(paperId(id,p),p):included.delete(paperId(id,p));
      };
    }
    input.oninput=()=>{paperSearch.set(id,{topic:input.value});display()};
    form.onsubmit=async e=>{
      e.preventDefault();
      const topic=input.value.trim(),state={topic,message:'正在查找有 PMID 的论文…'};
      paperSearch.set(id,state);display();
      try{
        const term='TITLE_ABS:"'+symbol+'" AND SRC:MED'+(topic?' AND TITLE_ABS:"'+topic.replaceAll('"','')+'"':'');
        const params=new URLSearchParams({query:term,format:'json',pageSize:'5',resultType:'core'});
        let origin='Europe PMC';
        try{
          const r=await fetch('https://www.ebi.ac.uk/europepmc/webservices/rest/search?'+params,{signal:AbortSignal.timeout(12500),referrerPolicy:'no-referrer'});
          if(!r.ok)throw Error();
          state.list=(await r.json()).resultList.result.filter(p=>/^\d+$/.test(p.pmid)).map(p=>({gid:id,id:p.pmid,title:p.title,journal:p.journalInfo?.journal?.title,year:p.pubYear,abstract:p.abstractText?.replace(/<[^>]*>/g,' ')}));
        }catch{
          if(paperSearch.get(id)!==state)return;
          origin='PubMed';state.message='正在改用 PubMed 检索…';display();
          state.list=await pubmedFallback(id,symbol,topic);
        }
        state.message=state.list.length?origin+' · 显示前 '+state.list.length+' 篇候选论文，尚未核实关联。':'没有匹配结果，可更换关键词。';
      }catch{state.message='联网检索暂不可用，请用上方 PubMed 链接。'}
      if(paperSearch.get(id)===state&&selected===t&&box.isConnected)display();
      else if(selected?.g?.id===id&&tab===2&&currentPage==='study'&&paperSearch.get(id)===state)render();
    };
    display();
  }
  function csv(){
    const head=['数据','基因','Gene ID','原表注释','记录编号','多基因映射','UniProt','RNA 修饰记录','RNA 来源','组','样本数','均值','均值差（相对首组）',...cohort.samples,'原始数据','输入编号','匹配状态'];
    const lines=[head];
    for(const t of results){
      const base=[custom?'导入表':source,t.label,t.g?.id];
      const mods=[t.proteins.map(p=>p[0]).join('|'),t.profile?breakdown(t.profile).total:'',t.profile?.source|| (t.profile?'RMBase v3.0 hg38':'')];
      if(!t.rows.length)lines.push([...base,'','未匹配','',...mods,...Array(head.length-10).fill(''),'无表达记录']);
      for(const r of t.rows)r.stats.forEach((s,i)=>lines.push([...base,r.original,r.id,r.shared?r.gids.join('|'):'',...mods,cohort.names[i],s.values.length,+s.avg.toPrecision(13),i?+s.delta.toPrecision(13):'',...r.values,custom?'':geoUrl+'GSE61989','','']));
    }
    for(const e of entries)lines.push(['编号核对',e.g?.symbol,e.g?.id,...Array(head.length-5).fill(''),e.raw,e.issue||e.matched]);
    saveCsv(lines,'GeneLens-'+(custom?'import':'GSE61989')+'.csv');
  }
  function report(){
    const rows=t=>t.rows.map(r=>`<tr><td>${esc(r.id)}${r.shared?' *':''}</td>${r.stats.map((s,i)=>`<td>${f(s.avg)}${i?' ('+sign(s.delta)+')':''}</td>`).join('')}</tr>`).join('');
    const noteLinks=[];
    const content=results.map((t,i)=>{
      const id=t.g?.id,notes=drafts.get(t.key)||'',papers=[...included.values()].filter(p=>p.gid===id);
      if(notes.trim())noteLinks.push(`<a href="#notes-${i}">${esc(t.label)} 笔记</a>`);
      return `<section><h2>${esc(summary(t))}</h2>
        ${id?`<p>${link(ncbi(t.g),'Gene '+id)} · ${esc(t.g.locus)} · ${esc(id===332?BIRC:t.g.zh||t.g.name)}</p>
          <p>${t.proteins.map(([a,l,features,pdb])=>link(uniprot(a),a)+' · '+l+' aa · '+features.map(([a,b,n])=>esc(n)+' '+a+'–'+b).join(' / ')+(pdb.length?' · PDB '+pdb.slice(0,3).map(x=>link(pdbUrl(x),x)).join(' '):'')).join('<br>')}</p>
          <p>RNA 修饰 · ${modsLabel(t)} ${esc(t.profile?.acc)} ${t.profile?esc(t.profile.source||'RMBase hg38')+' · '+breakdown(t.profile).groups.map(x=>esc(x.label)+' '+x.count).join(' / '):''}</p>`:''}
        ${t.rows.length?`<table><thead><tr><th>记录</th>${cohort.names.map(n=>`<th>${esc(n)}</th>`).join('')}</tr></thead><tbody>${rows(t)}</tbody></table>
        ${t.rows.some(r=>r.shared)?note('* 多基因映射，不可唯一归因。'):''}
        ${t.rows.slice(0,4).map(plot).join('')}${t.rows.length>4?note('仅绘制前 4 条，均值见上表。'):''}
        ${t.rows.length<=8?samples(t):note('逐样本原值请同时导出 CSV。')}`:''}
        ${paperExample(t)}${notes.trim()?`<h3 id="notes-${i}">个人笔记 · 未核实</h3><p style="white-space:pre-wrap">${esc(notes)}</p><p>${caution(notes)}</p>`:''}
        ${papers.length?'<h3>所选参考文献</h3>'+papers.map(p=>`<p>${link(pmid(p.id),p.title)} · ${esc(p.journal)} ${esc(p.year)} · PMID ${p.id}</p>`).join(''):''}</section>`;
    }).join('');
    const style=[...document.styleSheets].find(s=>s.href?.includes('/study.css'));
    const css=style?[...style.cssRules].map(r=>r.cssText).join('\n'):'';
    const report=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
      <title>GeneLens · 研究报告</title><style>${css}
      :root{--ink:#17223d;--muted:#596880;--border:#dae1ed;--primary:#5155d6}
      body{font:15px/1.65 system-ui;color:var(--ink);max-width:940px;margin:auto;padding:3%;overflow-wrap:anywhere}
      a{color:#3947ba}svg{width:13px;height:13px;vertical-align:middle}h2{margin:26px 0 10px}section{border-top:2px solid var(--border);margin-top:22px}
      table{font-size:12px!important;white-space:normal!important}figure,tr{break-inside:avoid}*{print-color-adjust:exact;-webkit-print-color-adjust:exact}
      @media print{.s-scroll{overflow:visible!important}body{font-size:12px}a{text-decoration:none}td,th{padding:4px!important}}
      </style><body id="study"><h1>GeneLens · 基因研究报告</h1><p>${today()} · ${custom?'个人导入表达表':source} · ${cohort.samples.length} 个样本</p>
      ${noteLinks.length?`<nav aria-label="报告笔记">查看笔记　${noteLinks.join(' · ')}</nav>`:''}
      <p class="s-limit">${limitsHTML()}<br>${modificationLimit}</p>
      ${custom?'':`<p>${geoLinks()}</p>`}
      <p>各组列出原尺度均值，括号为与首组的均值差，均按原值计算再取三位小数。散点表示样本，竖线表示组均值，各记录单独定标。</p>
      <p>${entries.map(e=>esc(e.raw)+' → '+esc(e.issue||e.g.symbol+' ('+e.g.id+')')).join('　')}</p>${content}
      <hr><p>人类注释来源 · ${link(refs.refseqFile,'RefSeq')} · ${link(RM,'RMBase v3.0')} · ${link('https://www.uniprot.org/','UniProtKB '+data.release)}（整理自 ${link('https://creativecommons.org/licenses/by/4.0/','CC BY 4.0')} 数据）。修饰条目与表达值来自不同数据集。</p></body></html>`;
    download(report,'GeneLens-'+safeFile(results[0].label)+'-研究报告.html','text/html;charset=utf-8');
  }
  function importTable(){
    const template='gene,id,control_1,control_2,groupB_1,groupB_2\nBIRC5,row1,5,6,7,6\nAURKB,row2,8,6,5,4';
    dialog('导入自己的表达表',`<div class="s-import"><p>从 Excel 粘贴，或选择 UTF-8 的 CSV / TSV。首列为基因名，第二列可用 id 标记不同记录。其余列按“组名_序号”命名，同组相邻，首组作对照。</p>
      <pre>${template}</pre>
      <button id="s-template">下载示例（模拟值）</button>
      <input type="file" id="s-file" accept=".tsv,.csv,.txt" aria-label="选择本地表达表">
      <textarea id="s-text" placeholder="粘贴表头和数据" aria-label="粘贴表达表"></textarea>
      ${note('最多 5 MB、5 万行、60 个样本和 6 组。无需上传，刷新后清除。请使用已完成归一化的可比数值，勿填写身份信息。')}<p class="s-warn" id="s-error" role="alert"></p>
      <button class="primary" id="s-apply">读取并比较</button></div>`);
    const field=$('s-text'),error=$('s-error'),apply=$('s-apply');
    $('s-template').onclick=()=>download(template,'GeneLens-example.csv','text/csv;charset=utf-8');
    $('s-file').onchange=async e=>{
      const file=e.target.files[0];if(!file)return;
      field.value='';error.textContent='';apply.disabled=true;
      try{
        if(file.size>5000000)throw Error('文件超过 5 MB。');
        field.value=await file.text();
      }catch(ex){error.textContent=ex.message}finally{apply.disabled=false}
    };
    apply.onclick=()=>{
      try{
        if(new Blob([field.value]).size>5000000)throw Error('数据超过 5 MB。');
        custom=StudyData.parse(field.value);
      }catch(ex){error.textContent=ex.message;return}
      clearDrafts();$('panel').close();
      go([...custom.records.keys()].slice(0,12).join(' '));
      if(custom.records.size>12)toast('已载入全表，先展示前 12 个标识，可按均值差筛选或指定基因。');
    };
  }
  function rank(){
    const list=[];
    if(custom){
      for(const [name,records] of custom.records)for(const r of records)list.push({name,id:r.id,stats:StudyData.group(r.values,cohort.sizes)});
    }else{
      for(const [id,symbol,gids,values] of data.rows)if(gids.length===1&&symbol)list.push({name:symbol,id,query:gids[0],stats:StudyData.group(values,cohort.sizes)});
    }
    dialog('按组间均值差筛选',`<div class="s-import"><p>按所选组相对首组的差值排序。每条记录单独比较，${custom?'使用导入数值':'仅纳入单一 Gene ID 的平台记录'}。未检验显著性。</p>
      <select id="s-group" aria-label="选择比较组">${cohort.names.slice(1).map((x,i)=>`<option value="${i+1}">${esc(x)}</option>`).join('')}</select>
      <select id="s-order" aria-label="排序方式"><option>绝对差值最大</option><option>升幅最大</option><option>降幅最大</option></select><div id="s-top"></div>
      <button class="primary" id="s-batch">对比这些基因</button></div>`);
    const group=$('s-group'),order=$('s-order');
    function sort(){
      const delta=r=>r.stats[+group.value].delta;
      const score=r=>[Math.abs(delta(r)),delta(r),-delta(r)][order.selectedIndex];
      const top=list.filter(r=>score(r)>0).sort((a,b)=>score(b)-score(a)).slice(0,12);
      $('s-top').innerHTML=top.map(r=>`<p>${esc(r.name)} · ${esc(r.id)}　<b>${sign(delta(r))}</b></p>`).join('')||'没有符合方向的记录。';
      $('s-batch').disabled=!top.length;
      $('s-batch').onclick=()=>{$('panel').close();go(top.map(r=>r.query||r.name).join(' '))};
    }
    group.onchange=order.onchange=sort;sort();
  }
  function chat(ask=false){
    if(!selected?.g&&FreeChat.enabled())return openChat();
    if(!selected?.g)return toast('请先选择已匹配的基因。');
    showGene(selected.g,selected.g.acc||'',false,false);
    openChat(ask===true?'帮我把这组结果写成一段有依据的结论。':'',false,ask==='browse');
  }
  function click(e){
    const b=e.target.closest('button');if(!b)return;
    const d=b.dataset;
    if(d.set){if(custom)clearDrafts();custom=null;go(d.set,d.set===defaults);return}
    if(d.select!==undefined){
      selected=results[+d.select];tab=selected.rows.length?0:1;
      if(selected.g)rememberQuery(selected.g,selected.g.acc,!custom);
      render();$('s-output').scrollIntoView({block:'start'});return;
    }
    if(d.view!==undefined){tab=+d.view;render();return}
    switch(d.do){
      case 'ask':chat(true);break;
      case 'free':chat();break;
      case 'questions':chat('browse');break;
      case 'import':importTable();break;
      case 'rank':rank();break;
      case 'reset':custom=null;clearDrafts();if(selected?.g)go(selected.g.symbol);else go(defaults,true);break;
      case 'csv':csv();break;
      case 'notes':viewReportNotes();break;
      case 'report':report();break;
    }
  }
  function context(){
    if(!selected?.g)return null;
    return {selected,cohort,results,custom:!!custom,limits:limits(),sign,source,summary,
      included:[...included.values()],release:data.release,BIRC,version,tab};
  }
  function referenceContext(items){
    return {selected:items[0],results:items,cohort:{names:['对照','siYAP #1','siYAP #2'],sizes:[4,4,4],samples:data.samples},
      custom:false,limits:'表达数据来自 GSE61989 的 YAP 干预，不能推断显著性和因果。',sign,source,summary,
      included:[],release:data.release,BIRC};
  }
  function clearDrafts(){drafts.clear();savedAnswers.clear()}
  function savedNotes(){
    if(!selected?.g)return [];
    const draft=drafts.get(selected.key)||'';
    return [...(savedAnswers.get(selected.key)||[])].filter(text=>draft.includes(text));
  }
  function updateNoteBadge(){
    const badge=$('s-report-notes');
    if(!badge||!selected?.g)return;
    const count=savedNotes().length;
    badge.hidden=!drafts.get(selected.key)?.trim();
    badge.textContent=count?`已加入 ${count} 条回答 · 查看笔记`:'查看笔记';
  }
  function viewReportNotes(){
    if(!selected?.g)return;
    if($('panel').open)$('panel').close();
    if(tab!==2){tab=2;render()}
    const editor=$('s-draft');
    editor.focus({preventScroll:true});
    editor.scrollIntoView({block:'center'});
  }
  function saveNote(text){
    if(!selected?.g)return {message:'请先选择基因',saved:false};
    const prev=drafts.get(selected.key)||'';
    const duplicate=prev.includes(text);
    const updated=duplicate?prev:[prev,text].filter(Boolean).join('\n\n');
    if(updated.length>noteLimit)return {message:text.length>noteLimit?'回答超过笔记长度上限，请复制需要的部分。':'剩余空间不足，请先精简笔记。',saved:false};
    if(!savedAnswers.has(selected.key))savedAnswers.set(selected.key,new Set());
    savedAnswers.get(selected.key).add(text);
    drafts.set(selected.key,updated);
    if($('s-draft')){$('s-draft').value=updated;$('s-draft').oninput()}
    else updateNoteBadge();
    return {saved:true};
  }
  return {open,chat,context,saveNote,savedNotes,viewReportNotes,resolveForChat,chatRecord,load,referenceContext};
})();
