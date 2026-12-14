'use strict';
const $ = id => document.getElementById(id);
const esc = v => String(v ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icons = {
  link:'<path d="m10 13 4-4m-5 1 4-4a4.25 4.25 0 1 1 6 6l-3 3M8 9l-3 3a4.25 4.25 0 1 0 6 6l4-4"/>',
  compare:'<path d="M3 4v16M7 6h12v4H7zM7 14h8v4H7z"/>',
  swap:'<path d="M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  search:'<circle cx="10.5" cy="10.5" r="7.4"/><path d="m16 16 5 5"/>',
  database:'<ellipse cx="12" cy="5" rx="8.5" ry="3"/><path d="M3.5 5v14c0 4 17 4 17 0V5m-17 7c0 4 17 4 17 0"/>',
  star:'<path d="m12 2 3.1 6.4 7 1-5.1 4.9 1.2 7L12 18l-6.2 3.3 1.2-7-5.1-4.9 7-1Z"/>',
  help:'<circle cx="12" cy="12" r="9.5"/><path d="M9.3 9a2.75 2.75 0 1 1 4.4 2.1c-1 .8-1.7 1.1-1.7 2.5M12 17h.01"/>',
  spark:'<path d="m10 4 2.2 6.7L19 13l-6.8 2.2L10 22l-2.3-6.8L1 13l6.7-2.3ZM19 2v6m-3-3h6"/>',
  dna:'<path d="M6 2c0 10 12 10 12 20M18 2C18 12 6 12 6 22M7 5h10M9 9h6m-6 6h6m-8 4h10" transform="rotate(35 12 12)"/>',
  pie:'<path d="M10 3a9 9 0 1 0 11 11H10Z"/><path d="M14 2v8h8a9 9 0 0 0-8-8Z"/>',
  external:'<path d="M13 5H5c-1 0-2 1-2 2v12c0 1 1 2 2 2h12c1 0 2-1 2-2v-8M15 3h6v6m0-6L10 14"/>',
  x:'<path d="m6 6 12 12M6 18 18 6"/>',
  download:'<path d="M12 3v12m-5-5 5 5 5-5M4 15v4c0 1 .7 2 2 2h12a2 2 0 0 0 2-2v-4"/>',
  refresh:'<path d="M20 5v6h-6m6 0a8 8 0 1 0-1 6"/>',
  send:'<path d="m3 4 18 8-18 8 3-8Z M6 12h15"/>',
  edit:'<path d="M14 5 19 10M4 20l5-1L21 7q-1-3-5-5L4 14Z"/>',
  list:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M3 9h18M3 14h18M10 9v11"/>',
  book:'<path d="M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v14"/>',
  copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5V3H3v12h2"/>'
};
const icon = key => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${icons[key]}</svg>`;
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i));
const types = [
 ['m6a','m⁶A','N⁶-甲基腺苷','#5b59d9','m6A'],
 ['m1a','m¹A','N¹-甲基腺苷','#f7ae55','m1A'],
 ['m5c','m⁵C','5-甲基胞苷','#78a8fa','m5C'],
 ['m7g','m⁷G','N⁷-甲基鸟苷','#e37eae','m7G'],
 ['psi','Ψ','假尿苷','#936fe4','Pseudo'],
 ['nm','Nm','核糖 2′-O-甲基化','#48a7ba','Nm'],
 ['editing','RNA 编辑','RNA 序列编辑','#1dc1af','RNA-editing'],
 ['other','其他','其他修饰的合并类别','#8b96ae','otherMod']
];
const modNotes={
  m6a:'腺苷的 N⁶ 位带有一个甲基，也写作 m6A。',
  m1a:'腺苷的 N¹ 位带有一个甲基，位置与 m⁶A 不同。',
  m5c:'胞苷碱基的第 5 位碳上带有一个甲基。',
  m7g:'鸟苷的 N⁷ 位带有一个甲基。',
  psi:'尿苷的异构体，碱基与核糖的连接位置发生了变化。',
  nm:'甲基连在核糖的 2′ 位氧原子上，N 代表不同的核苷。',
  editing:'例如 A-to-I 编辑会把腺苷（A）转为肌苷（I），本库的 RNA 编辑总数未区分具体类型。',
  other:'原表将多种修饰归在这一栏，统计时合计为一类。'
};
function modGlossary(keys){
  const included=types.filter(([k])=>keys.includes(k));
  if(!included.length)return '';
  return `<details class="mod-key"><summary>查看修饰名称与含义</summary>${included.map(([k,name,full])=>`<p><b>${name} · ${full}</b>　${modNotes[k]}</p>`).join('')}</details>`;
}
const kinds={'protein-coding':'蛋白质编码',ncRNA:'非编码 RNA',pseudo:'假基因',unknown:'类型未定',other:'其他',miscRNA:'其他 RNA'};
const fmt=n=>Number(n).toLocaleString('zh-CN');
const link=(url,text)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(text)} ${icon('external')}</a>`;
const ncbi=g=>`https://www.ncbi.nlm.nih.gov/gene/${g.id}`;
// These links describe the local snapshot. External pages are opened only on a click.
const RM='https://bioinformaticsscience.cn/rmbase/download.php#downloadModGenesID';
const refs={
  gene:'https://www.ncbi.nlm.nih.gov/datasets/docs/v2/data-processing/gene-processing/geneftp/',
  geneFile:'https://ftp.ncbi.nlm.nih.gov/gene/DATA/GENE_INFO/Mammalia/Homo_sapiens.gene_info.gz',
  refseq:'https://genome.ucsc.edu/cgi-bin/hgTrackUi?db=hg38&g=refSeqComposite',
  refseqFile:'https://hgdownload.soe.ucsc.edu/goldenPath/hg38/database/ncbiRefSeqLink.txt.gz',
  modGene:'https://bioinformaticsscience.cn/rmbase/modgene.php',
  geneMods:'https://bioinformaticsscience.cn/rmbase/download/modGene/geneFiles/genes.hg38.tar.gz',
  txMods:'https://bioinformaticsscience.cn/rmbase/download/modGene/transFiles/trans.hg38.tar.gz',
  paper:'https://pubmed.ncbi.nlm.nih.gov/37956310/',
  sync:'https://docs.mygene.info/en/latest/doc/annotation_service.html',
  ensembl:'https://www.ensembl.org/Homo_sapiens/Info/Index'
};
const isTranscript=p=>!!p?.acc?.startsWith('ENST');
const myGeneURL=g=>`https://mygene.info/v3/gene/${g.id}?fields=taxid,symbol,entrezgene,name,summary`;
const annotationURL=g=>g.synced?myGeneURL(g):g.summary?refs.refseq:'';
function ensemblURL(g,p){
  const id=(p?.acc||g.ensg||'').split('.')[0];
  if(!/^ENS[GT]\d{11}$/.test(id))return '';
  return 'https://www.ensembl.org/Homo_sapiens/'+(id.startsWith('ENST')?'Transcript/Summary?t=':'Gene/Summary?g=')+id;
}
function personalURL(source){
  const text=String(source||'').trim();
  const doi=text.match(/^(?:doi\s*[:：]?\s*)?(10\.\d{4,9}\/[-._;()/:a-z0-9]+)$/i);
  if(doi)return 'https://doi.org/'+doi[1];
  if(!/^https?:\/\/[^\s<>"']+$/i.test(text))return '';
  try{
    const url=new URL(text);
    return url.hostname&&!url.username&&!url.password?url.href:'';
  }catch{return ''}
}
const modFile=p=>!p?'':p.source?personalURL(p.source):isTranscript(p)?refs.txMods:refs.geneMods;
const modLabel=p=>isTranscript(p)?'RMBase · 转录本表':'RMBase · 基因表';
function modOrigin(p,full=false){
  if(!p)return '暂无修饰数据';
  if(!p.source)return link(RM,modLabel(p));
  const url=personalURL(p.source);
  return (url?link(url,full?p.source:'个人来源'):full?esc(p.source):'个人更新')+' · '+esc(p.changed);
}
function recordLinks(g,p){
  const entries=[[ncbi(g),'NCBI Gene'],[ensemblURL(g,p),isTranscript(p)?'Ensembl 转录本':'Ensembl 基因']];
  if(g.synced)entries.push([myGeneURL(g),'MyGene.info']);
  return entries.filter(([url])=>url).map(([url,label])=>link(url,label)).join('');
}
const sourceHeaders=['NCBI Gene 链接','Ensembl 链接','功能注释链接','修饰数据链接（原始表或个人来源）'];
const sourceCells=(g,p)=>[ncbi(g),ensemblURL(g,p),annotationURL(g),modFile(p)];
function sourceList(targets,rankings=[],route='source'){
  const entries=new Map();
  const add=(url,title)=>{if(url&&!entries.has(url))entries.set(url,title)};
  const functions=['source','function','both'].includes(route);
  const mods=!['function','identity'].includes(route);
  for(const {gene:g,profile:p} of targets){
    add(ncbi(g),'NCBI · '+g.symbol);
    if(functions&&g.synced)add(myGeneURL(g),'MyGene · '+g.symbol);
    if(isTranscript(p))add(ensemblURL(g,p),p.acc);
    if(mods&&route!=='transcripts'&&p?.source)add(personalURL(p.source),'个人来源 · '+(isTranscript(p)?p.acc:g.symbol));
  }
  const records=route==='transcripts'?rankings.flatMap(r=>r.rows):targets.map(t=>t.profile);
  if(route==='txsum'){
    add(refs.geneMods,'RMBase · 基因表');add(refs.txMods,'RMBase · 转录本表');
    for(const {gene:g} of targets)for(const p of allMods(g.id))if(p.source)add(personalURL(p.source),'个人来源 · '+p.acc);
  }
  for(const r of rankings)for(const {p} of r.visible)if(p.source)add(personalURL(p.source),'个人来源 · '+p.acc);
  if(functions&&targets.some(({gene:g})=>g.summary&&!g.synced))add(refs.refseq,'RefSeq');
  if(functions&&targets.some(({gene:g})=>g.id===332&&!g.synced))add('https://www.uniprot.org/uniprotkb/O15392/entry','UniProt O15392');
  if(mods&&records.some(p=>p&&!p.source)){
    add(RM,'RMBase v3.0');
    if(route==='source')add(refs.paper,'RMBase 论文');
  }
  return [...entries];
}
function answerLinks(targets,rankings,route){
  return `<div class="source-links answer-links"><span>数据来源</span>${sourceList(targets,rankings,route).map(([url,label])=>link(url,label)).join('')}</div>`;
}
const sqlCols='m6a+m1a+m5c+m7g+psi+nm+editing+other';
const isLocal=location.hostname==='127.0.0.1';
const publicSite='https://hanson2017ear.github.io/GeneLens/';
const releases='https://github.com/hanson2017ear/GeneLens/releases/tag/v1.2.0';
const litePackage='https://github.com/hanson2017ear/GeneLens/releases/download/v1.2.0/GeneLens-lite-win64.zip';
let pendingSearch=null;
// Keep only a confirmed record in this tab. The initial preview and chat lookups are not searches.
let recentQuery=null,closeSuggestions=()=>{};
function rememberQuery(g,acc='',persist=true){
  recentQuery={id:g.id,acc:acc?.startsWith('ENST')?acc:''};
  if(persist)try{sessionStorage.setItem('genelens-query',JSON.stringify(recentQuery))}catch{}
}
function restoreQuery(){
  try{
    const saved=JSON.parse(sessionStorage.getItem('genelens-query'));
    if(!Number.isSafeInteger(saved?.id)||!geneById(saved.id))return;
    const acc=allMods(saved.id).find(p=>isTranscript(p)&&p.acc===saved.acc)?.acc;
    recentQuery={id:saved.id,acc:acc||''};
  }catch{}
}
let db, gene, profiles=[], profile, currentPage='search', stars=[], edits={}, apiKey='',hasLocal=false, toastTimer, queryTimer;
let filter='', page=0, onlyMods=false, onlyEdit=false;
function rows(sql,params=[]){
  const st=db.prepare(sql);
  try{st.bind(params);const result=[];while(st.step())result.push(st.getAsObject());return result}
  finally{st.free()}
}
const one=(sql,params)=>rows(sql,params)[0];
const allMods=id=>rows("SELECT * FROM mods WHERE gid=? ORDER BY acc",[id]);
const geneById=id=>one('SELECT * FROM genes WHERE id=?',[id]);
function breakdown(p){
  const groups=types.map(([key,label,full,color,prefix],idx)=>({key,label,full,color,prefix,idx,count:p?.[key]||0})).filter(a=>a.count>0).sort((a,b)=>b.count-a.count);
  return {groups,total:groups.reduce((sum,x)=>sum+x.count,0)}
}
function toast(msg){
  ($('panel').open?$('panel'):document.body).append($('toast'));
  clearTimeout(toastTimer); $('toast').textContent=msg;$('toast').hidden=false;
  toastTimer=setTimeout(()=>$('toast').hidden=true,3700)
}
function dialog(title,html,mode=''){
  $('panel').className=mode;$('panelTitle').textContent=title;$('panelBody').innerHTML=html;
  if(!$('panel').open)$('panel').showModal();
  $('panelBody').scrollTop=0;
}
function find(t){
  const q=t.trim().toUpperCase();
  if(!q) return [];
  if(/^\d+$/.test(q))return rows('SELECT * FROM genes WHERE id=?',[q]);
  if(/^ENS[GT]\d+(\.\d+)?$/.test(q)){
    const access=one("SELECT acc,gid FROM mods WHERE acc=? OR acc LIKE ? LIMIT 1",[q,q.includes('.')?q:q+'.%']);
    if(access)return [{...geneById(access.gid),acc:access.acc}];
    if(q.startsWith('ENSG')&&!q.includes('.'))return rows('SELECT * FROM genes WHERE ensg=?',[q]);
    return [];
  }
  const exact=rows('SELECT * FROM genes WHERE symbol=?',[q]);
  if(exact.length)return exact;
  if(!/^[A-Z0-9._-]+$/.test(q))return [];
  return rows("SELECT * FROM genes WHERE instr('|'||upper(aliases)||'|',?)>0 LIMIT 15",['|'+q+'|']);
}
function suggestions(t){
  if(!/^[\w.-]{1,60}$/.test(t))return [];
  if(/^\d+$|^ENS[GT]\d{11}/i.test(t))return find(t);
  return rows("SELECT id,symbol,name FROM genes WHERE symbol LIKE ? ESCAPE '!' ORDER BY length(symbol),symbol LIMIT 6",[t.replaceAll('_','!_')+'%']);
}
// Alias fields do not change when the user edits a summary or a modification count.
let aliasIndex;
function geneOptions(term){
  const q=term.toUpperCase();
  if(!/^[\w.-]{1,60}$/.test(q))return [];
  if(/^\d+$/.test(q))return rows('SELECT id,symbol FROM genes WHERE id LIKE ? ORDER BY length(id),id LIMIT 6',[q+'%']).map(g=>({...g,reason:'编号'}));
  if(/^ENS[GT]\d{11}/.test(q))return find(q).map(g=>({...g,reason:'编号',match:g.acc||g.ensg}));
  const symbols=suggestions(q).map(g=>({...g,reason:'符号'}));
  if(q.length<2&&symbols.length===6)return symbols;
  if(!aliasIndex){
    aliasIndex=(db.exec("SELECT id,symbol,aliases FROM genes WHERE aliases!=''")[0]?.values||[])
      .map(([id,symbol,aliases])=>[id,symbol,aliases.toUpperCase().split('|')]);
  }
  const ids=new Set(symbols.map(g=>g.id)),exact=[],prefix=[];
  for(const [id,symbol,names] of aliasIndex){
    if(ids.has(id))continue;
    const match=names.includes(q)?q:names.find(a=>a.startsWith(q));
    if(!match)continue;
    const target=match===q?exact:prefix;
    if(target.length<6)target.push({id,symbol,reason:'别名',match});
  }
  const split=symbols[0]?.symbol.toUpperCase()===q?1:0;
  return [...symbols.slice(0,split),...exact,...symbols.slice(split),...prefix].slice(0,6);
}
function bindGeneOptions(input,list,onPick,multiple=false){
  let items=[],active=-1,timer,prefix='';
  input.setAttribute('role','combobox');
  input.setAttribute('aria-autocomplete','list');
  input.setAttribute('aria-controls',list.id);
  list.setAttribute('role','listbox');
  list.setAttribute('aria-label','基因建议');
  function close(){
    clearTimeout(timer);active=-1;list.hidden=true;
    input.setAttribute('aria-expanded','false');
    input.removeAttribute('aria-activedescendant');
  }
  function pick(i){
    const item=items[i];
    if(!item)return;
    close();onPick(item,prefix);
  }
  function suggest(){
    close();
    const value=input.value.trimStart();
    const q=multiple?value.split(/[\s,，;；、]+/).at(-1):value.trim();
    prefix=multiple?value.slice(0,value.length-q.length):'';
    if(!db||!q||!/^[-\w.\s,，;；、]*$/.test(prefix)||/^(what|how|why|compare|which)\b/i.test(prefix))return;
    closeSuggestions=close;
    timer=setTimeout(()=>{
      if(document.activeElement!==input)return;
      items=geneOptions(q);
      if(!items.length)return;
      list.innerHTML=items.map((g,i)=>`<div role="option" id="${list.id}-${i}" data-index="${i}" aria-selected="false"><b>${esc(g.symbol)}</b><span>${g.reason}${g.match?' · '+esc(g.match):''}</span><span>Gene ID ${g.id}</span></div>`).join('');
      list.hidden=false;list.scrollTop=0;input.setAttribute('aria-expanded','true');
    },110);
  }
  close();
  input.addEventListener('input',e=>e.isComposing?close():suggest());
  input.addEventListener('compositionend',suggest);
  input.addEventListener('blur',close);
  input.addEventListener('keydown',e=>{
    if(e.isComposing||e.keyCode===229)return;
    if(e.key==='Escape'){if(!list.hidden)e.preventDefault();close();return}
    if(e.key==='Tab'){close();return}
    if(list.hidden)return;
    if(e.key==='Enter'&&active>=0){e.preventDefault();pick(active);return}
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    if(active>=0)list.children[active].setAttribute('aria-selected','false');
    active=e.key==='ArrowDown'?(active+1)%items.length:active<=0?items.length-1:active-1;
    const option=list.children[active];
    option.setAttribute('aria-selected','true');
    input.setAttribute('aria-activedescendant',option.id);
    option.scrollIntoView({block:'nearest'});
  });
  list.onmousedown=e=>e.preventDefault();
  list.onclick=e=>{const option=e.target.closest('[role=option]');if(option)pick(+option.dataset.index)};
}
// URLs identify records only. Never put questions, edited values or keys in a link.
const recordHash=(g,p)=>'#search?'+new URLSearchParams({q:targetID({gene:g,profile:p})});
function searchParam(hash){
  if(!hash.startsWith('#search?'))return '';
  return (new URLSearchParams(hash.slice(8)).get('q')||'').trim().slice(0,80);
}
function shareURL(){
  return publicSite+(currentPage==='compare'?pairHash(pairView):recordHash(gene,profile));
}
async function shareResult(){
  const url=shareURL(),note='链接仅定位公开记录，个人更新和对话不会随链接分享。';
  try{
    await navigator.clipboard.writeText(url);
    toast('已复制查询链接。'+(Object.keys(edits).length?note:''));
  }catch{
    dialog('复制查询链接',`<div class="article"><p>请复制下方网址。</p><input id="shareURL" aria-label="查询链接" class="field wide" readonly value="${esc(url)}"><p class="note">${note}</p></div>`);
    $('shareURL').select();
  }
}
function showGene(g,acc='',updateInput=true,writeLink=true){
  const hash=recordHash(g,acc?{acc}:null);
  if(writeLink&&currentPage!=='search'){location.hash=hash;return}
  if(writeLink&&location.hash!==hash)history.pushState(null,'',hash);
  gene=g;profiles=allMods(g.id);profile=profiles.find(x=>x.acc===acc)||profiles.find(x=>x.acc.startsWith('ENSG'));
  closeSuggestions();
  if(currentPage==='search'&&updateInput)rememberQuery(g,profile?.acc);
  if(updateInput)$('term').value=acc.startsWith('ENST')?acc:g.symbol;
  clearTimeout(queryTimer);
  render();
}
function choose(q,fromLink=false){
  if(!db){
    if(!$('loadHint'))return;
    pendingSearch=q;
    if(q)$('term').value=q;
    $('loadHint').textContent=q?'加载完成后将自动查询“'+q.slice(0,48)+(q.length>48?'…':'')+'”。':'加载完成后将打开查询助手。';
    return;
  }
  clearTimeout(queryTimer);
  const question=normalizeQuestion(q);
  closeSuggestions();
  if(!fromLink&&(/[？?]|[\u4e00-\u9fff]|(?:what is|how many|compare |what does|function of|sites in)/i.test(question)||FreeChat.enabled()&&FreeChat.isMessage(q))){
    openChat(q,!FreeChat.enabled(),false,true);return;
  }
  const hits=find(q);
  if(hits.length===1){showGene(hits[0],hits[0].acc,true,!fromLink);return}
  $('term').value=q;
  document.title=hits.length?'选择查询记录 | GeneLens':'未找到 · GeneLens';
  if(!fromLink&&location.hash!=='#search')history.pushState(null,'','#search');
  // An unmatched version can offer a choice, but may never supply another version's counts.
  const stem=!hits.length&&/^(ENST\d{11})\.\d+$/i.exec(q)?.[1];
  const opts=hits.length?hits:stem?find(stem):suggestions(q);
  const hint=stem&&opts.length?`本库未收录 ${esc(q)}。同一转录本的不同版本可能有差异，可选择下方已收录的版本单独查看。`:
    opts.length?'请根据名称和 Gene ID 选择一条记录。':'请检查人类基因符号或编号。也可以试试 TP53、7157 或 P53。';
  $('result').innerHTML=`<div class="empty">${icon('search')}<h2>${hits.length?'有多个匹配的基因':'没有找到完全匹配的记录'} · ${esc(q)}</h2>
    <p>${hint}</p>${opts.map(g=>`<button class="outline" data-pick="${g.id}" data-acc="${esc(g.acc||'')}">${esc(g.symbol)} · ${g.acc?esc(g.acc):g.id+' · '+esc(g.name)}</button>`).join(' ')}
    <div class="empty-actions"><button class="outline" data-action="back">返回 ${esc(gene.symbol)}</button><a href="#study?example=1">查看 BIRC5 示例</a></div></div>`;
}
function chart({groups,total}){
  if(!total)return '<div class="no-chart"><p>暂未收录修饰位点</p><span class="note">未匹配到位点记录，无法判断 RNA 是否存在修饰。</span></div>';
  let at=0;
  const arcs=groups.map(x=>{
    const size=x.count/total*100, gap=groups.length===1?0:Math.min(0.65,size*.2);
    const s=`<circle cx="100" cy="100" r="84" pathLength="100" stroke="${x.color}" stroke-width="28" fill="none" stroke-dasharray="${size-gap} ${100-size+gap}" stroke-dashoffset="${-at}"><title>${x.label} · ${x.count} 条</title></circle>`;
    at+=size;return s;
  }).join('');
  return `<div class="chartarea"><div class="ring"><svg viewBox="0 0 200 200" aria-hidden="true">${arcs}</svg><div class="ringtext"><strong>${fmt(total)}</strong>位点记录</div></div>
    <div class="legend">${groups.map(x=>`<details class="mod-info"><summary class="legend-line" title="${x.full}"><span><i class="dot" style="background:${x.color}"></i>${x.label}${icon('down')}</span><b>${fmt(x.count)}</b><em>${(x.count/total*100).toFixed(1)}%</em></summary><p><b>${x.full}</b>　${modNotes[x.key]}</p></details>`).join('')}
    <div class="legend-line total"><span>收录类别</span><b>${groups.length} 类</b></div></div></div>`;
}
let summaryLanguage='zh-CN';
function summaryPreview(text,lang){
  const limit=lang==='en'?220:104;
  if(text.length<=limit)return text;
  // Keep the first sentence whole even when it alone exceeds the target length.
  const parts=typeof Intl.Segmenter==='function'?
    new Intl.Segmenter(lang,{granularity:'sentence'}).segment(text):
    text.matchAll(/.+?(?:[。！？]|[.!?](?=\s|$)|$)/gs);
  let end=0;
  for(const part of parts){
    const next=part.index+(part.segment??part[0]).length;
    if(end&&next>limit)break;
    end=next;
  }
  return text.slice(0,end||text.length).trimEnd();
}
function summaryHTML(g){
  const bilingual=g.zh&&g.summary;
  const lang=bilingual?summaryLanguage:g.summary?'en':'zh-CN';
  const text=(lang==='en'?g.summary:g.zh)||'暂未收录功能摘要。可在基因详情中联网更新注释，或查看 NCBI Gene 原始记录。';
  const preview=summaryPreview(text,lang),more=text.slice(preview.length);
  const switcher=`<div class="summary-switch" role="group" aria-label="功能摘要语言"><span>仅限本页摘要</span>
    <button data-lang="zh-CN" aria-pressed="${lang==='zh-CN'}">中文</button><button data-lang="en" aria-pressed="${lang==='en'}">英文</button></div>`;
  return `<div class="row summary-head"><h3>基因功能</h3>${bilingual?switcher:lang==='en'?'<span class="note">英文原文</span>':''}</div>
    <p lang="${lang}">${esc(preview)}${more?`<span id="summaryMore" hidden>${esc(more)}</span>`:''}</p>
    ${more?'<button class="tiny-link" data-action="expandSummary" aria-expanded="false" aria-controls="summaryMore">展开全文</button>':''}`;
}
function render(){
  const g=gene,saved=stars.includes(g.id),stats=breakdown(profile);
  $('assistantLabel').textContent=FreeChat.enabled()?'问 Qwen3':assistantTitle();
  $('term').maxLength=FreeChat.enabled()?2000:240;
  if(currentPage==='search')document.title=`${targetText({gene:g,profile})} · 基因功能与 RNA 修饰 | GeneLens`;
  const scope=`<select id="scope" aria-label="选择基因或转录本">${profiles.map(p=>`<option value="${p.acc}" ${profile?.acc===p.acc?'selected':''}>${p.acc.startsWith('ENSG')?'基因汇总':p.acc}</option>`).join('')}</select>`;
  $('result').innerHTML=`<div class="grid">
    <article class="card">
      <div class="heading"><h2>${icon('dna')}基因概览</h2><div class="row record-actions">
        <button data-action="toCompare" class="tiny-link" title="与其他基因对比">${icon('compare')}对比</button>
        <button data-action="share" class="tiny-link" title="复制当前查询链接" aria-label="复制当前查询链接">${icon('link')}分享</button>
        <button data-action="csv" class="icon-btn" title="导出查询结果" aria-label="导出查询结果">${icon('download')}</button>
        <button data-action="star" class="icon-btn ${saved?'saved':''}" aria-pressed="${saved}" title="${saved?'取消收藏':'收藏基因'}" aria-label="${saved?'取消收藏':'收藏基因'}">${icon('star')}</button></div></div>
      <div class="gene-title"><strong>${esc(g.symbol)}</strong>${!recentQuery?'<span class="example-badge">示例</span>':''}<span class="badge">${esc(kinds[g.kind]||g.kind)}</span></div>
      <div class="gene-name">${esc(g.name)}</div>
      <div class="meta"><span>Gene ID <b>${g.id}</b></span><span>染色体位置 <b>${esc(g.locus==='-'?'暂无':g.locus)}</b></span></div>
      <button type="button" class="scope-jump" data-action="jump" aria-controls="modifications">
        ${icon('pie')}<span>${isTranscript(profile)?'当前转录本':'基因汇总'}</span>
        <strong>${stats.total?`${stats.groups.length} 类 · ${fmt(stats.total)} 条位点记录`:'暂未收录修饰记录'}</strong>${icon('down')}
      </button>
      <div class="summary">${summaryHTML(g)}</div>
      <div class="foot"><div class="source-links">${recordLinks(g)}</div><button class="plain" data-action="detail">${icon('book')}基因详情</button></div>
    </article>
    <article class="card" id="modifications" tabindex="-1" aria-label="RNA 修饰分布">
      <div class="heading scope-heading"><h2>${icon('pie')}RNA 修饰分布</h2>${profiles.length?scope:''}</div>
      ${chart(stats)}
      ${stats.total?'<p class="mod-note">这里只列出目前收录的修饰类型，实际可能还有其他类型。点名称查看解释。</p>':''}
      ${profile?`<div class="scope-line"><span>${profile.editing?'含 RNA 编辑 '+fmt(profile.editing)+' 条':'当前记录未含 RNA 编辑'}</span>${profiles.length>1?`<button class="tiny-link" data-action="compare">比较 ${profiles.length-1} 条转录本</button>`:''}</div>`:''}
      <div class="foot"><div class="source-links">${modOrigin(profile)}${isTranscript(profile)?link(ensemblURL(g,profile),'Ensembl 转录本（当前版）'):profile&&!profile.source?link(refs.paper,'来源论文'):''}</div><button class="plain" data-action="evidence">${icon('list')}位点明细</button></div>
    </article>
    </div>
    <section class="card assistant">
      <div class="row"><h2>${icon('spark')}${assistantTitle()}</h2><button class="plain model-switch" data-action="config" title="助手设置">${modelName()} ${icon('down')}</button></div>
      <form class="ask" id="inlineAsk"><input name="q" aria-label="向${assistantTitle()}提问" placeholder="${FreeChat.enabled()?'自由提问，或让我解释这页数据…':'想了解 '+esc(g.symbol)+' 的哪些信息？'}" required maxlength="${FreeChat.enabled()?2000:240}"><button class="primary" aria-label="发送问题">${icon('send')}</button></form>
      ${quickQuestions()}
    </section>`;
  if($('scope'))$('scope').onchange=e=>{
    profile=profiles.find(p=>p.acc===e.target.value);
    rememberQuery(gene,profile?.acc);
    history.replaceState(null,'',recordHash(gene,profile));
    $('term').value=targetText({gene,profile});
    render();
    $('scope').focus({preventScroll:true});
  };
  $('inlineAsk').onsubmit=e=>{e.preventDefault();openChat(e.target.q.value,false,false,true)};
}
function compare(){
  const ordered=profiles.map(p=>({p,...breakdown(p)})).sort((a,b)=>Number(b.p.acc.startsWith('ENSG'))-Number(a.p.acc.startsWith('ENSG'))||b.total-a.total);
  const present=types.filter(([k])=>profiles.some(p=>p[k]));
  dialog(gene.symbol+' 转录本比较',`<div class="article">
    <p class="note">共 ${profiles.length-1} 条有记录的转录本，按位点总数排序。点击编号查看对应分布。不同转录本可能共享位点，不能直接相加。</p>
    <span class="scroll-hint">表格较宽时可左右滑动，第一列固定显示编号。</span>
    <div class="table-box comparison" role="region" aria-label="转录本比较表" tabindex="0"><table><thead><tr><th>统计范围</th><th>总数</th>${present.map(([,n])=>'<th>'+n+'</th>').join('')}</tr></thead>
    <tbody>${ordered.map(({p,total})=>`<tr class="${profile.acc===p.acc?'selected':''}"><td><button class="tiny-link" data-pick="${gene.id}" data-acc="${p.acc}">${p.acc.startsWith('ENSG')?'基因汇总':p.acc}</button>${p.changed?' *':''}</td><td><b>${fmt(total)}</b></td>${present.map(([k])=>'<td>'+fmt(p[k])+'</td>').join('')}</tr>`).join('')}</tbody></table></div>
    ${modGlossary(present.map(([k])=>k))}
    <p class="note">浅紫色表示当前选择。星号表示个人更新，其余来自 ${link(RM,'RMBase v3.0 · hg38')}。${link(refs.txMods,'下载转录本表（GZ）')}</p>
    <div class="actions"><button class="primary" id="saveComparison">${icon('download')}导出比较表</button></div></div>`,'compare');
  $('saveComparison').onclick=()=>saveCsv([['基因','Gene ID','范围编号','位点总数',...types.map(t=>t[1]),'来源',...sourceHeaders],...ordered.map(({p,total})=>[gene.symbol,gene.id,p.acc,total,...types.map(([k])=>p[k]),p.source||'RMBase v3.0 hg38',...sourceCells(gene,p)])],gene.symbol+'_转录本比较.csv')
}
function quickQuestions(){
  return `<div class="quick"><button data-q="生成一份功能与修饰小结。">功能与修饰</button><button data-q="哪条转录本的修饰位点最多？">转录本排名</button><button data-action="browseQuestions">${icon('list')}全部问题</button></div>`
}
function detail(){
  dialog('基因详情',`<div class="article">
    <h3>${esc(gene.symbol)} <span class="badge">${esc(kinds[gene.kind]||gene.kind)}</span></h3>
    <p>${esc(gene.name)}</p><dl>
    <dt>Gene ID</dt><dd>${link(ncbi(gene),gene.id)}</dd>
    <dt>Ensembl</dt><dd>${ensemblURL(gene)?link(ensemblURL(gene),gene.ensg):'无唯一对应编号'}</dd>
    <dt>别名</dt><dd>${esc(gene.aliases.replaceAll('|','、')||'暂未收录')}</dd>
    <dt>染色体位置</dt><dd>${esc(gene.locus)}</dd></dl>
    ${gene.zh?'<h3>中文概述</h3><p>'+esc(gene.zh)+'</p>':''}
    <h3>原始功能注释</h3><p class="english">${esc(gene.summary||'暂无功能摘要。')}</p>
    <div class="note">${gene.synced?link(myGeneURL(gene),'MyGene.info 原始记录')+' · 同步于 '+esc(gene.synced):gene.summary?link(refs.refseq,'NCBI RefSeq · UCSC hg38')+'　'+link(refs.refseqFile,'下载注释表（GZ）'):link(ncbi(gene),'查看 NCBI Gene 记录')}</div>
    <div class="actions">${undoButton('g:'+gene.id)}<button class="outline" data-action="sync">${icon('refresh')}联网更新注释</button><button class="primary" data-action="chat">${icon('spark')}提问</button></div></div>`);
}
function evidence(){
  const {total,groups}=breakdown(profile);
  const isGene=profile?.acc.startsWith('ENSG');
  const ids=isGene&&!profile.source ? JSON.parse(one('SELECT sites FROM evidence WHERE gid=?',[gene.id])?.sites||'null'):null;
  dialog('RNA 修饰位点明细',`<div class="article"><h3>${esc(gene.symbol)} <span class="tag">${esc(profile?.acc||'基因汇总')}</span></h3>
    <p>${total?`共 ${groups.length} 类，合计 ${fmt(total)} 条位点记录。`:'暂未收录修饰记录。'}${profile&&!isGene?'当前只统计这条转录本，按类别和位点编号去重。':'基因汇总可包含内含子等区域。同一位点可能落在多条转录本上。'}</p>
    ${total?`<div class="table-box" role="region" aria-label="修饰位点明细表" tabindex="0"><table><thead><tr><th>类别</th><th>名称</th><th>位点数</th><th>占比</th></tr></thead><tbody>${groups.map(x=>`<tr><td><span class="swatch"><i class="dot" style="background:${x.color}"></i>${x.label}</span></td><td>${x.full}</td><td>${fmt(x.count)}</td><td>${(x.count/total*100).toFixed(1)}%</td></tr>`).join('')}</tbody></table></div>`:''}
    ${modGlossary(groups.map(x=>x.key))}
    <p class="note">统计沿用 RMBase 分类，包含 RNA 编辑。“其他”合并了多种修饰。总数为各类记录之和，不代表单个 RNA 分子上同时存在的修饰数。</p>
    ${ids?`<details><summary>查看 RMBase 原始位点编号</summary>${groups.map(x=>`<h4>${x.label}（${x.count}）</h4><div class="idlist">${ids[x.idx].map(n=>x.prefix+'_site_'+n).join('　')}</div>`).join('')}</details>`:''}
    <div class="note">${profile?.source?'个人更新':'数据来源'}　${modOrigin(profile,true)}</div>
    ${isTranscript(profile)?`<p class="note">本页使用 ${esc(profile.acc)}。Ensembl 链接指向官网当前版本，核对统计时请按完整版本号查阅来源数据表。</p>`:''}
    <div class="source-links">${ensemblURL(gene,profile)?link(ensemblURL(gene,profile),isTranscript(profile)?'Ensembl 转录本':'Ensembl 基因'):''}${profile&&!profile.source?link(modFile(profile),'下载对应数据表（GZ）')+link(refs.paper,'RMBase 论文'):''}</div>
    <div class="actions">${profile?undoButton('m:'+profile.acc):''}<button class="outline" data-action="csv">${icon('download')}导出结果</button>${profile?`<button class="primary" data-action="edit">${icon('edit')}更新位点数</button>`:''}</div></div>`);
}
const editKey='genelens-edits-v1';
function applyEdit(key,entry){
  if(key.startsWith('g:')){
    db.run('UPDATE genes SET name=?,summary=?,synced=? WHERE id=?',[entry.name,entry.summary,entry.date,Number(key.slice(2))]);
  }else{
    db.run('UPDATE mods SET m6a=?,m1a=?,m5c=?,m7g=?,psi=?,nm=?,editing=?,other=?,source=?,changed=? WHERE acc=?',[...entry.counts,entry.source,entry.date,key.slice(2)]);
  }
}
const undoButton=key=>edits[key]?`<button class="tiny-link" data-action="undo" data-key="${key}">恢复原始记录</button>`:'';
function undo(key){
  dialog('恢复原始记录',`<div class="article"><p>将撤销 ${esc(gene.symbol)} 的${key.startsWith('g:')?'功能注释更新':' '+esc(key.slice(2))+' 修饰统计更新'}，恢复到随作业提供的版本。</p><div class="actions"><button class="outline" data-action="${key.startsWith('g:')?'detail':'evidence'}">取消</button><button class="primary" data-action="confirmUndo" data-key="${esc(key)}">确认恢复</button></div></div>`)
}
async function restore(key){
  try{
    if(isLocal)await post('/api/change',{key,value:null});
    else {const next={...edits};delete next[key];localStorage.setItem(editKey,JSON.stringify(next))}
    sessionStorage.setItem('restoreGene',JSON.stringify([gene.id,profile?.acc]));
    location.reload()
  }catch(e){toast('未能恢复，请检查存储权限。')}
}
async function saveEdit(key,entry){
  const next={...edits,[key]:entry};
  if(isLocal)await post('/api/change',{key,value:entry});
  db.run('BEGIN');
  try{
    applyEdit(key,entry);
    if(db.getRowsModified()!==1)throw Error('没有找到唯一记录。');
    if(!isLocal)localStorage.setItem(editKey,JSON.stringify(next));
    db.run('COMMIT');edits=next;
  }catch(e){db.run('ROLLBACK');throw Error('更新失败，请检查浏览器存储空间。')}
  const acc=profile?.acc;gene=geneById(gene.id);profiles=allMods(gene.id);profile=profiles.find(p=>p.acc===acc);
  conversation=undefined;pairInsight=null;render();
  if(currentPage==='compare')openPairPage();
  else if(currentPage==='data'||currentPage==='stars')library();
}
const today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'});
function edit(){
  dialog('更新修饰统计',`<form id="editForm" class="article"><h3>${esc(gene.symbol)} · ${esc(profile.acc)}</h3>
    <p class="note">仅替换当前范围的统计。请填写同一来源的完整计数，其他转录本和基因汇总各自独立。原始编号只对应原始计数。${storageNote()}。</p>
    <div class="edit-grid">${types.map(([k,n])=>`<label>${n}<input class="field" required name="${k}" type="number" step="1" min="0" max="10000000" value="${profile[k]}"></label>`).join('')}</div>
    <label>数据来源<input class="field wide" required name="src" maxlength="200" minlength="3" placeholder="文献 DOI、数据库版本或数据表名" value="${esc(profile.source)}"></label>
    <div class="actions"><button type="button" class="outline" data-action="evidence">取消</button><button class="primary">保存更新</button></div></form>`);
  $('editForm').onsubmit=async e=>{
    e.preventDefault();const f=new FormData(e.target);
    const counts=types.map(([k])=>Number(f.get(k))),source=String(f.get('src')).trim();
    if(source.length<3||!counts.some(Boolean)||counts.some(n=>!Number.isSafeInteger(n)||n<0||n>1e7))return toast('请输入完整来源与有效计数，不能全部为零。');
    try{
      await saveEdit('m:'+profile.acc,{counts,source,date:today(),id:gene.id});evidence();toast('修饰统计已保存。')
    }catch(err){toast(err.message)}
  }
}
async function post(url,data,signal){
  const res=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:signal||AbortSignal.timeout(100000)});
  const json=await res.json();
  if(!res.ok)throw Error(json.error||'服务暂时不可用。');
  return json;
}
async function sync(btn){
  const g=gene;
  btn.disabled=true;btn.textContent='正在核对 NCBI 编号…';
  try{
    const doc=isLocal?await post('/api/gene',{id:g.id}):await (await fetch(myGeneURL(g),{signal:AbortSignal.timeout(20000)})).json();
    if(Number(doc.taxid)!==9606||Number(doc.entrezgene)!==g.id||doc.symbol?.toUpperCase()!==g.symbol.toUpperCase()||!doc.summary?.trim())throw Error('没有取得与物种、编号和符号一致的完整注释，已保留原记录。');
    if(!btn.isConnected||!$('panel').open||gene.id!==g.id)return;
    await saveEdit('g:'+g.id,{name:doc.name||g.name,summary:doc.summary.trim(),date:today(),id:g.id});
    detail();toast('已同步 MyGene.info 原文。中文概述和修饰统计独立保存。');
  }catch(err){toast(/[一-龥]/.test(err.message)?err.message:'无法访问 MyGene.info，已保留原记录。')}
  finally{btn.disabled=false;btn.textContent='联网更新注释'}
}
function coverageText(){
  const total=one('SELECT count(*) n FROM genes').n;
  const matched=one('SELECT count(*) n FROM genes WHERE id IN (SELECT gid FROM evidence)').n;
  return `人类 · GRCh38　共收录 <b>${fmt(total)}</b> 个基因，其中 <b>${fmt(matched)}</b> 个有 RNA 修饰记录。`;
}
function library(){
  const star=currentPage==='stars', target=$(currentPage);
  // The two views use the same filter and results IDs. Only mount the active one.
  $(star?'data':'stars').replaceChildren();
  target.innerHTML=`<div class="libtitle row"><h1>${star?'我的收藏':'基因数据库'}</h1><button class="outline" data-action="${star?'search':'backup'}">${icon(star?'search':'download')}${star?'查询基因':'导出 SQLite'}</button></div>
    <p class="libdesc">${star?'保存在此浏览器中的基因，共 <b id="starCount">'+stars.length+'</b> 条。':coverageText()}</p>
    <div class="card library">
      <div class="row filters"><div class="searchbar">${icon('search')}<input id="filter" type="search" value="${esc(filter)}" maxlength="60" aria-label="筛选基因" placeholder="按基因名或编号筛选"></div>
      <label><input type="checkbox" id="onlyMods" ${onlyMods?'checked':''}> 有修饰记录</label>
      <label><input type="checkbox" id="onlyEdit" ${onlyEdit?'checked':''}> 已更新</label></div>
      <div id="items"></div>
    </div><p class="note libdesc">${storageNote()}。点击基因名打开查询结果，在“基因详情”同步功能注释，在“位点明细”更新修饰统计。</p>`;
  $('filter').oninput=e=>{filter=e.target.value;page=0;clearTimeout(queryTimer);queryTimer=setTimeout(refreshTable,140)};
  $('onlyMods').onchange=e=>{onlyMods=e.target.checked;page=0;refreshTable()};
  $('onlyEdit').onchange=e=>{onlyEdit=e.target.checked;page=0;refreshTable()};
  refreshTable();
}
function refreshTable(){
  if(!['data','stars'].includes(currentPage))return;
  let where=[],args=[];
  if(filter.trim()){
    const q=filter.trim().replaceAll('!','!!').replaceAll('%','!%').replaceAll('_','!_')+'%';
    where.push("(symbol LIKE ? ESCAPE '!' OR ensg LIKE ? ESCAPE '!' OR id=?)");args.push(q,q,filter.trim());
  }
  function ids(list){where.push(list.length?'id IN ('+list.map(()=>'?').join(',')+')':'0');args.push(...list)}
  if(currentPage==='stars'){$('starCount').textContent=stars.length;ids(stars)}
  if(onlyEdit)ids([...new Set(Object.values(edits).map(x=>x.id))]);
  if(onlyMods)where.push("id IN (SELECT gid FROM evidence)");
  const from=' FROM genes '+(where.length?'WHERE '+where.join(' AND '):'');
  const count=one('SELECT count(*) n'+from,args).n;
  const limit=12;
  if(page*limit>=count)page=0;
  const items=rows('SELECT id,symbol,name,locus,kind,synced'+from+' ORDER BY symbol,id LIMIT ? OFFSET ?',[...args,limit,page*limit]);
  $('items').innerHTML=items.length?`<span class="scroll-hint">左右滑动表格可查看位点总数和收藏按钮。</span><div class="table-box" role="region" aria-label="基因列表" tabindex="0"><table><thead><tr><th>基因</th><th>Gene ID</th><th>名称</th><th>染色体位置</th><th>位点总数</th><th>收藏</th></tr></thead><tbody>
    ${items.map(g=>{
    const p=one(`SELECT (${sqlCols}) n FROM mods WHERE gid=? AND acc LIKE 'ENSG%'`,[g.id]);
    const isStar=stars.includes(g.id);
    return `<tr><td><button class="tiny-link" data-pick="${g.id}">${esc(g.symbol)}</button></td><td class="gene-id" title="在 NCBI Gene 查看 ${esc(g.symbol)}">${link(ncbi(g),g.id)}</td><td><div class="cut" title="${esc(g.name)}">${esc(g.name)}</div></td><td>${esc(g.locus)}</td><td>${p?fmt(p.n):'暂未收录'}</td><td><button class="icon-btn ${isStar?'saved':''}" aria-label="${isStar?'取消收藏':'收藏'} ${esc(g.symbol)}" data-star="${g.id}">${icon('star')}</button></td></tr>`}).join('')}
    </tbody></table></div><div class="pager row"><span>共 ${fmt(count)} 条</span><div class="row"><button class="outline" data-delta="-1" ${page?'':'disabled'}>上一页</button> ${page+1} / ${fmt(Math.ceil(count/limit))} <button class="outline" data-delta="1" ${(page+1)*limit<count?'':'disabled'}>下一页</button></div></div>`:
    `<div class="empty"><h2>${currentPage==='stars'&&!stars.length?'还没有收藏的基因':'暂无匹配记录'}</h2><p>${currentPage==='stars'&&!stars.length?'在基因概览中点星标即可收藏。收藏只保存在本机当前浏览器，不会跨设备同步，清除网站数据后会丢失。':'请尝试其他关键词或取消筛选。'}</p></div>`;
}
function toggleStar(id){
  const was=stars.includes(id),next=was?stars.filter(x=>x!==id):[id,...stars];
  try{localStorage.setItem('genelens-stars',JSON.stringify(next))}catch{return toast('保存失败，请检查浏览器存储设置。')}
  stars=next;toast(was?'已取消收藏':'已添加到我的收藏');render();refreshTable()
}
function download(data,filename,type){
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
}
function csv(){
  const {groups,total}=breakdown(profile);
  const head=['基因','Gene ID','统计对象','修饰类别','名称','位点数','来源','更新日期',...sourceHeaders];
  const lines=(total?groups:[{label:'暂未收录'}]).map(x=>[gene.symbol,gene.id,profile?.acc||gene.ensg,x.label,x.full,x.count,profile?.source||(profile?'RMBase v3.0 hg38':'暂未收录'),profile?.changed||'',...sourceCells(gene,profile)]);
  saveCsv([head,...lines],gene.symbol+'_'+(profile?.acc||'gene')+'.csv')
}
function saveCsv(lines,name){
  const cell=v=>'"'+(typeof v==='number'?String(v):String(v??'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""'))+'"';
  download('\uFEFF'+lines.map(r=>r.map(cell).join(',')).join('\r\n'),name,'text/csv;charset=utf-8')
}
async function copyCitation(){
  const content=$('citationText');
  try{
    await navigator.clipboard.writeText(content.textContent);
    toast('引用格式已复制，请填写实际访问日期。');
  }catch{
    const selection=window.getSelection(),range=document.createRange();
    range.selectNodeContents(content);
    selection.removeAllRanges();selection.addRange(range);
    toast('浏览器未允许自动复制，已选中引用文字，请手动复制。');
  }
}
function renderSources(){
  const citation=`GeneLens · 人类基因功能与 RNA 修饰查询工具 [DB/OL]。${publicSite} 数据来自 NCBI Gene、NCBI RefSeq（UCSC hg38）、RMBase v3.0（hg38）、Ensembl、UniProtKB/Swiss-Prot 2026_04、GEO GSE61989（GPL6244）。访问日期 [YYYY-MM-DD]。`;
  const catalog=[
    ['GEO · GSE61989','表达比较','系列更新于 2018-07-26','人脐静脉内皮细胞（HUVEC），siYAP 处理 30 h，共 12 个样本。按记录展示矩阵原值与组间均值差。',[['https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GSE61989','样本与设计'],['https://pubmed.ncbi.nlm.nih.gov/25635998/','研究论文']]],
    ['GEO · GPL6244','平台注释','注释日期 2016-08-09','按平台记录编号和 Gene ID 关联 GSE61989 与基因。一个基因可能对应多条记录。',[['https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=GPL6244','平台注释']]],
    ['UniProtKB / Swiss-Prot','蛋白与结构','版本 2026_04','人类审阅条目按 Gene ID 关联，提取蛋白长度、带明确边界的结构域和重复区及 PDB 交叉引用。数据经整理，遵循 CC BY 4.0。',[['https://www.uniprot.org/','UniProt'],['https://creativecommons.org/licenses/by/4.0/','许可'],['https://www.rcsb.org/','RCSB PDB']]],
    ['NCBI Gene','基因信息','Homo_sapiens.gene_info','人类基因的标准符号、别名、Gene ID、染色体位置和 Ensembl 编号。',[[refs.gene,'数据说明'],[refs.geneFile,'下载人类基因表（GZ）']]],
    ['NCBI RefSeq','功能注释','UCSC hg38 · ncbiRefSeqLink','英文功能摘要和 RefSeq 编号按 Gene ID 匹配。中文概述由本项目整理。',[[refs.refseq,'UCSC 注释说明'],[refs.refseqFile,'下载注释表（GZ）']]],
    ['RMBase v3.0','RNA 修饰','版本 v3.0 · hg38','使用 modGene 人类数据。基因汇总选 Gene Case，单条转录本选 Transcript Case。',[[refs.modGene,'查询 modGene'],[RM,'字段说明'],[refs.geneMods,'下载基因表（GZ）'],[refs.txMods,'下载转录本表（GZ）']]],
    ['Ensembl','编号核对','GRCh38 · RMBase hg38 编号','ENSG 和 ENST 链接分别打开基因和转录本。官网可能已更新，核对本库记录时请保留编号末尾的版本号。',[[refs.ensembl,'人类基因组'],['https://www.ensembl.org/info/genome/stable_ids/index.html','编号与版本说明']]],
    ['MyGene.info','联网更新','接口 v3 · 按需查询','手动更新成功后，基因详情显示对应的返回记录和同步日期。',[[refs.sync,'注释服务说明']]],
    ['Europe PMC / PubMed','文献检索','按需联网检索','在研究台查论文时检索 Europe PMC，失败时改查 PubMed。引用所选文献时请另列原文题录。',[]]
  ];
  $('sources').innerHTML=`<div class="libtitle row"><h1>数据来源</h1><a href="#search" class="tiny-link">${icon('search')}查询基因</a></div>
    <p class="libdesc">人类 · GRCh38 / hg38　基因与修饰基线整理于 2026 年 12 月 7 日。各来源的版本和更新日期见下表。${isLocal?'查询可离线使用':'数据载入后，查询在当前浏览器中完成'}，打开外部链接需要联网。</p>
    <section class="card citation"><div class="row"><h2>引用格式</h2><button class="outline" data-action="citation">${icon('copy')}复制引用</button></div>
      <p id="citationText">${esc(citation)}</p><p class="note">填写访问日期，保留实际使用的数据来源。</p></section>
    <div class="card source-catalog">${catalog.map(([name,topic,version,desc,links])=>`<div class="source-item"><div><h2>${name}</h2><span>${topic}</span></div><div><p class="source-version">${version} · 快照日期未记录</p><p>${desc}</p>${links.length?`<div class="source-links">${links.map(([url,label])=>link(url,label)).join('')}</div>`:''}</div></div>`).join('')}</div>
    <div class="card source-paper">${icon('book')}<div><h2>RMBase 数据库论文</h2>
      <p>${link(refs.paper,'RMBase v3.0: decode the landscape, mechanisms and functions of RNA modifications')}</p>
      <div class="note">Nucleic Acids Research, 2024, 52(D1), D273–D284. ${link('https://doi.org/10.1093/nar/gkad1070','DOI 10.1093/nar/gkad1070')}　·　PMID 37956310</div></div></div>
    <details class="card source-method"><summary>统计方法与使用说明</summary><div class="article"><h3>本库收录了什么</h3>
    <p>人类参考基因组 GRCh38（hg38）。基线数据包含 65,881 条基因记录，15,053 条有 RefSeq 功能摘要。21,389 个基因和 147,419 条转录本匹配到修饰记录。</p>
    <h3>基因功能</h3>
    <p>24 个常用基因附有中文概述。其余有英文摘要的基因可在连接模型后解读。在基因详情中可以通过 MyGene.info 联网更新英文原文。</p>
    <h3>RNA 修饰怎样计数</h3>
    <p>使用 ${link(RM,'RMBase v3.0')} 的人类 modGene 数据表。按唯一对应的 Ensembl 基因编号连接两库。基因汇总来自基因表，转录本按类别和位点编号去重，同一个位点可能对应多条转录本。</p>
    <p>按原表分为 m⁶A、m¹A、m⁵C、m⁷G、Ψ、Nm、RNA 编辑和其他八类。“其他”可能包含多种修饰。不同类别的记录相加得到总数，不能推断这些修饰在一个分子或同一组织内同时出现。暂未收录也可能是编号没有唯一匹配。</p>
    <h3>模型与更新</h3>
    <p>助手可以对照两个基因或两条转录本，记住当前对话的对象和修饰类别。数量与比例直接查库计算。模型根据已有注释解释功能，并协助理解不明确的问题。点击回答下方的“查看依据与原文”可核对来源。模型解读可能有误。未连接模型时仍可查库。</p>
    <p>搜索框也能直接提问。试试“TP53 哪条转录本位点最多？”，再追问“第一条有多少个 m6A？”。点“导出报告”保存本轮回答和数据明细，浏览器打开后可以打印。</p>
    <p>“基因对比”可以选择两组基因或转录本，分别比较记录数和占比。排除 RNA 编辑后，两组的总数和分母都会重新计算。两边都收录的类别才计算差值。位点收录数量不反映样本内的修饰水平。</p>
    <p>${storageNote()}。“数据库”可导出当前 SQLite 文件，位点明细可导出分类统计。个人更新的计数以用户填写的出处为准。</p></div></details>`;
}
function storageNote(){return isLocal?'个人更新存入本机作业文件夹，收藏仅保存在此浏览器':'个人更新和收藏仅保存在当前浏览器，清除网站数据会丢失修改'}
function navigate(initial=false){
  const route=location.hash.slice(1).split('?')[0];
  currentPage=route==='sources'?'sources':db&&['data','stars','compare','study'].includes(route)?route:db&&!route&&pendingSearch===null?'study':'search';
  clearTimeout(queryTimer);
  if($('panel').open)$('panel').close();
  closeSuggestions();
  if(currentPage!=='compare')stopPairTask();
  document.querySelectorAll('main>section').forEach(s=>s.hidden=s.id!==currentPage);
  document.querySelectorAll('a[data-page]').forEach(a=>{
    const active=a.dataset.page===currentPage;
    a.classList.toggle('active',active);
    if(active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
  });
  if(currentPage==='search'&&db){
    const q=searchParam(location.hash);
    if(q)choose(q,true);
    else if(!initial){
      if(!recentQuery)$('term').value='';
      showGene(geneById(recentQuery?.id||7157),recentQuery?.acc,!!recentQuery,false);
      if(route==='assistant')openChat();
    }
  }else if(currentPage==='study')Study.open();
  else if(currentPage==='compare')openPairPage();
  else if(currentPage==='sources')renderSources();
  else if(currentPage!=='search'){filter='';page=0;onlyMods=onlyEdit=false;library()}
  const titles={data:'数据库',stars:'我的收藏',sources:'数据来源'};
  if(titles[currentPage])document.title=titles[currentPage]+' | GeneLens';
  window.scrollTo(0,0);
}
function bind(){
  $('footerSources').innerHTML=`<a href="#sources">数据来源</a>${link(refs.gene,'NCBI Gene')}${link(refs.refseq,'RefSeq')}${link(RM,'RMBase v3.0')}`;
  if(!isLocal)$('footerSources').insertAdjacentHTML('afterend',`<div class="windows-download">
    <div class="source-links">${link(releases,'下载 Windows 本地版')}<span>v1.2.0 · 2026-12-13 更新 · 64 位</span></div>
    <p>网页版可直接查库。本地版可离线查询，并能在本机运行 Qwen3。</p>
    <div class="source-links">${link(litePackage,'精简版 · 48.54 MB（不含模型）')}${link(releases,'完整离线版 · 合并后 3.26 GB（含两款模型）')}</div>
  </div>`);
  $('searchBtn').disabled=false;
  $('lookup').onsubmit=e=>{e.preventDefault();if($('term').value.trim())choose($('term').value.trim())};
  bindGeneOptions($('term'),$('suggest'),g=>showGene(geneById(g.id),g.acc));
  $('term').oninput=()=>{
    if(!db&&pendingSearch!==null&&$('loadHint')){
      pendingSearch=null;
      $('loadHint').textContent='可先提交查询，数据加载完成后将自动显示结果。';
    }
  };
  document.addEventListener('click',e=>{
    if(e.target===$('panel')){const box=$('panel').getBoundingClientRect();if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)$('panel').close()}
    const btn=e.target.closest('button');
    if(!btn)return;
    const d=btn.dataset;
    if(d.action==='close')return $('panel').close();
    if(d.action==='citation')return copyCitation();
    if(d.lang){
      summaryLanguage=d.lang;
      const box=btn.closest('.summary');
      box.innerHTML=summaryHTML(gene);
      box.querySelector('[aria-pressed=true]').focus({preventScroll:true});
      return;
    }
    if(d.action==='expandSummary'){
      const more=$('summaryMore');
      more.hidden=!more.hidden;
      btn.setAttribute('aria-expanded',String(!more.hidden));
      btn.textContent=more.hidden?'展开全文':'收起全文';
      return;
    }
    if(d.action==='retry')return location.reload();
    if(btn.closest('.examples'))return choose(btn.textContent);
    if(!db){if(d.action==='chat')choose('');return}
    if(d.pick){if($('panel').open)$('panel').close();return showGene(geneById(+d.pick),d.acc||'')}
    if(d.star)return toggleStar(+d.star);
    if(d.delta){page+=Number(d.delta);refreshTable();return}
    if(d.turn){
      const turn=conversation?.turns.find(item=>item.id===Number(d.turn));
      if(!turn)return toast('请重新查询这条记录。');
      return d.action==='report'?exportTurn(turn):copyTurn(turn);
    }
    if(d.q)return btn.closest('dialog')?ask(d.q):openChat(d.q);
    const actions={
      chat:()=>currentPage==='study'?Study.chat():openChat(),browseQuestions:()=>openChat('',false,true),config,newChat:()=>openChat('',true),originalOnly:()=>conversation?.pending?.controller.abort(),
      toCompare:()=>location.hash=pairHash(initialPair()),
      jump:()=>{$('modifications').focus({preventScroll:true});$('modifications').scrollIntoView({block:'start'})},
      search:()=>location.hash='search',back:()=>showGene(gene,profile?.acc),
      detail,star:()=>toggleStar(gene.id),evidence,edit,sync:()=>sync(btn),csv,compare,share:shareResult,
      backup:()=>download(db.export(),`GeneLens-${today()}.sqlite`,'application/vnd.sqlite3'),
      undo:()=>undo(d.key),confirmUndo:()=>restore(d.key)
    };
    if(Object.hasOwn(actions,d.action))actions[d.action]();
  });
  window.addEventListener('hashchange',()=>{
    if(!db)pendingSearch=null;
    navigate();
  });
}
async function loadDatabase(){
  const r=await fetch('genes.gz');
  if(!r.ok)throw Error('数据库文件未加载成功（HTTP '+r.status+'）。');
  const total=Number(r.headers.get('Content-Length')),bar=$('loadProgress'),label=$('loadState');
  let file;
  if(r.body&&total>0&&!r.headers.get('Content-Encoding')){
    const reader=r.body.getReader(),chunks=[];
    let received=0,percent=-1;
    bar.max=total;
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      chunks.push(value);
      received+=value.length;
      const next=Math.floor(100*received/total);
      if(next!==percent){
        percent=next;bar.value=received;
        label.textContent='正在载入人类基因数据库 · '+percent+'%';
      }
    }
    if(received!==total)throw Error('数据库下载不完整，请重新载入。');
    file=new Blob(chunks);
  }else file=await r.blob();
  label.textContent='正在打开基因和转录本数据…';
  const header=new Uint8Array(await file.slice(0,2).arrayBuffer());
  let data=file;
  if(header[0]===0x1f&&header[1]===0x8b){
    data=new Response(file.stream().pipeThrough(new DecompressionStream('gzip')));
  }
  const bytes=new Uint8Array(await data.arrayBuffer());
  if(new TextDecoder().decode(bytes.subarray(0,16))!=='SQLite format 3\0')throw Error('数据库文件格式不正确。');
  return bytes;
}
function restoreSettings(status){
  try{
    const saved=JSON.parse(localStorage.getItem('genelens-stars'));
    if(Array.isArray(saved))stars=saved.filter(Number.isSafeInteger);
  }catch{}
  let records=status.edits,skipped=false;
  if(!isLocal){
    let raw;
    try{raw=localStorage.getItem(editKey)}catch{}
    if(raw)try{records=JSON.parse(raw)}catch{skipped=true}
  }
  for(const [key,entry] of Object.entries(records||{})){
    try{
      const valid=/^g:\d+$/.test(key)?typeof entry?.name==='string'&&typeof entry.summary==='string':
        /^m:ENS[GT]\d+(\.\d+)?$/.test(key)&&Array.isArray(entry?.counts)&&entry.counts.length===types.length&&
        entry.counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=1e7)&&entry.counts.some(Boolean)&&typeof entry.source==='string';
      if(!valid||typeof entry.date!=='string'){skipped=true;continue}
      applyEdit(key,entry);
      if(db.getRowsModified()===1)edits[key]=entry;else skipped=true;
    }catch{skipped=true}
  }
  if(skipped)toast('个人更新未能全部读取，仍可查询原始记录。');
  try{
    const saved=JSON.parse(sessionStorage.getItem('restoreGene'));
    sessionStorage.removeItem('restoreGene');
    if(Array.isArray(saved)&&Number.isSafeInteger(saved[0])&&geneById(saved[0]))return saved;
  }catch{}
}
async function boot(){
  bind();
  if(location.hash==='#sources')navigate();
  try{
    const [SQL,bytes,status]=await Promise.all([initSqlJs(),loadDatabase(),isLocal?fetch('/api/status').then(r=>r.json()):{}]);
    setModelStatus(status);
    db=new SQL.Database(bytes);
    const typed=$('term').value,previous=restoreSettings(status);
    restoreQuery();
    if(previous)rememberQuery(geneById(previous[0]),typeof previous[1]==='string'?previous[1]:'');
    showGene(geneById(recentQuery?.id||7157),recentQuery?.acc,!!recentQuery,false);
    if(typed.trim()&&!location.hash&&document.activeElement===$('term'))history.replaceState(null,'','#search');
    navigate(true);
    if(typed&&currentPage==='search'){
      $('term').value=typed;
      if(pendingSearch===null&&document.activeElement===$('term'))$('term').dispatchEvent(new Event('input'));
    }
    if(pendingSearch&&currentPage==='search')choose(pendingSearch);
    else if(pendingSearch===''||location.hash==='#assistant')openChat();
    pendingSearch=null;
    if(previous)toast('已恢复原始记录。');
  }catch(e){
    db=null;
    $('searchBtn').disabled=true;
    const help=isLocal?'请使用新版 Chrome 或 Edge，通过作业包的“一键启动”打开网页。':
      '请检查网络并用新版浏览器重试。首次访问需加载约 12 MB 数据，也可以'+link(releases,'下载 Windows 版')+'。';
    $('result').innerHTML=`<div class="empty"><h2>未能载入数据库</h2><p>${help}</p><p class="note">${esc(e.message)}</p><button class="primary" data-action="retry">重新载入</button></div>`;
  }
}
boot();
