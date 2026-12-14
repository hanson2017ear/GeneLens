'use strict';
const modificationLimit='RMBase 收录的位点记录数不等于样本中的 RNA 修饰水平。';
// A report is an immutable snapshot of one answer. No chat history, credentials or scripts are exported.
function reportRecord({gene:g,profile:p}){
  const {groups,total}=breakdown(p);
  const note=(p?.source?'个人更新 · ':'')+modOrigin(p,true);
  const source=g.synced?'MyGene.info · '+esc(g.synced):'NCBI RefSeq';
  const scope=p?.acc.startsWith('ENST')?'转录本':'基因汇总';
  const rows=groups.map(x=>`<tr><th><i style="background:${x.color}"></i>${esc(x.label)}</th><td>${esc(x.full)}</td><td>${fmt(x.count)}</td><td>${percent(x.count,total)}</td></tr>`).join('');
  return `<section class="record"><div class="row"><h2>${esc(g.symbol)}</h2><a href="${ncbi(g)}">NCBI Gene · ${g.id} ↗</a></div>
    <p class="muted">${esc(g.name)}　·　${esc(kinds[g.kind]||g.kind)}${g.locus&&g.locus!=='-'?'　·　'+esc(g.locus):''}</p>
    ${g.zh?`<p><b>中文概述</b>　${esc(g.zh)}</p>`:''}
    <div class="muted">${ensemblURL(g,p)?link(ensemblURL(g,p),isTranscript(p)?'Ensembl 转录本':'Ensembl 基因')+'　':''}${annotationURL(g)?link(annotationURL(g),g.synced?'MyGene.info 同步记录':'RefSeq 注释说明'):''}</div>
    ${summaryOf(g)?`<details><summary>查看 ${source} 功能原文</summary><p lang="en">${esc(summaryOf(g))}</p></details>`:g.zh?'':'<p>当前没有可用的功能摘要。</p>'}
    ${total?`<h3>${scope} · ${esc(p.acc)}</h3><div class="row count"><span><strong>${fmt(total)}</strong> 条位点记录</span><span>${groups.length} 类 · RNA 编辑 ${fmt(p.editing)} 条</span></div>
      <div class="bar" aria-hidden="true">${groups.map(x=>`<span style="width:${100*x.count/total}%;background:${x.color}"></span>`).join('')}</div>
      <table><thead><tr><th>类别</th><th>名称</th><th>位点数</th><th>占比</th></tr></thead><tbody>${rows}</tbody></table>
      <div class="muted">统计来源　${note}</div>`:'<h3>RNA 修饰</h3><p>未匹配到修饰记录，不能据此判断为零。</p>'}</section>`;
}
function reportRanking(r){
  if(!r.visible?.length)return '';
  return `<section><h2>${esc(r.gene.symbol)} 转录本比较</h2><p>${esc(r.title)}，${r.asc?'从少到多':'从多到少'}。在 ${r.rows.length} 条转录本中有 ${r.list.length} 条符合条件，同数按编号排列。</p>
  <table><thead><tr><th>顺序</th><th>转录本编号</th><th>位点数</th><th>来源</th></tr></thead><tbody>${r.visible.map(({p,count},i)=>`<tr><td>${i+1}</td><td>${link(ensemblURL(r.gene,p),p.acc)}</td><td>${fmt(count)}</td><td>${p.source?'个人更新 · ':''}${modOrigin(p,true)}</td></tr>`).join('')}</tbody></table></section>`;
}
function reportSources(targets,rankings){
  const entries=new Map(sourceList(targets,rankings));
  entries.set(refs.geneFile,'NCBI · 下载人类基因信息表（GZ）');
  if(targets.some(({gene:g})=>g.summary&&!g.synced))entries.set(refs.refseqFile,'UCSC · 下载 RefSeq 功能注释表（GZ）');
  const records=[...targets.map(t=>t.profile),...rankings.flatMap(r=>r.rows)].filter(p=>p&&!p.source);
  if(records.some(p=>!isTranscript(p)))entries.set(refs.geneMods,'RMBase · 下载 hg38 基因表（GZ）');
  if(records.some(isTranscript))entries.set(refs.txMods,'RMBase · 下载 hg38 转录本表（GZ）');
  if(records.length)entries.set(refs.paper,'RMBase v3.0 数据库论文 · PMID 37956310 · DOI 10.1093/nar/gkad1070');
  return `<section class="sources"><h2>数据来源链接</h2><ul>${[...entries].map(([url,label])=>`<li>${link(url,label)}</li>`).join('')}</ul><p class="muted">在线数据库可能继续更新。Ensembl 按稳定编号打开当前记录，本次统计采用上文所列版本。外部链接需要联网。</p></section>`;
}
function reportDocument(turn){
  const {targets,question,answer,tags,rankings,date}=turn;
  const label=chatLabel(targets);
  return `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${esc(label)} · GeneLens 查询报告</title><style>
*{box-sizing:border-box}body{margin:0;background:#f1f4f9;color:#17203c;font:15px/1.75 "Segoe UI","Microsoft YaHei",sans-serif;overflow-wrap:anywhere}main{width:min(900px,100%);margin:32px auto;background:white;border-radius:20px;padding:36px 6%;box-shadow:0 3px 20px #14215108}
.row{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px}header{border-bottom:2px solid #232e54;padding-bottom:12px;color:#535f78}header b{color:#484dbe;font-size:20px}h1,h2,h3,p{margin:0}h1{margin:20px 0 8px;font-size:clamp(24px,5vw,35px);line-height:1.35}h2{font-size:21px}h3{margin:18px 0 6px;font-size:15px;color:#465574}p{margin:8px 0}
.answer{background:#f3f5ff;border-left:4px solid #5758cc;padding:15px 20px;border-radius:0 10px 10px 0;white-space:pre-wrap;margin-top:13px}.answer small{display:block;color:#5058a2;margin-top:10px}section{border-top:1px solid #dce2ef;margin-top:20px;padding-top:16px}a,summary{color:#434eb1;text-decoration:none}summary{cursor:pointer;font-size:14px}.muted,footer,header,details p{font-size:13px;color:#546482}.muted{margin-top:4px}details p{line-height:1.6}
.count{font-size:14px}.count strong{font-size:25px}.bar{display:flex;height:11px;border-radius:5px;overflow:hidden;margin:6px 0 10px}table{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0}td,th{padding:7px 9px;text-align:left;border-bottom:1px solid #e3e7f0;font-variant-numeric:tabular-nums}thead{background:#f4f6fa}tr>:nth-child(n+3){text-align:right}th i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:8px}footer{border-top:1px solid #dce2ef;margin-top:20px;padding-top:10px}
@media(max-width:620px){main{margin:0;padding:20px 5%;border-radius:0}table{font-size:12px}td,th{padding:6px 3px}.answer{padding:12px}header{font-size:12px}}
@page{size:A4;margin:15mm}@media print{body{font-size:10.5pt;background:white}main{box-shadow:none;width:100%;max-width:none;padding:0;margin:0}body,h1,h2,table,.bar,.answer{-webkit-print-color-adjust:exact;print-color-adjust:exact}h1{font-size:22pt}h2,h3,thead,summary{break-after:avoid}tr,.count,.bar,.answer,footer{break-inside:avoid}td,th{padding:4px 6px}details:not([open]){display:none}a{color:inherit}}
a svg{width:12px;height:12px;vertical-align:baseline}a:hover{text-decoration:underline}.sources ul{margin:10px 0;padding-left:21px}.sources li{margin:3px 0;break-inside:avoid}@media print{.sources li a:after{content:"　" attr(href);font-size:8pt;color:#566178;overflow-wrap:anywhere}.sources a svg{display:none}}
</style></head><body><main>
<header class="row"><b>GeneLens</b><span>人类基因与 RNA 修饰查询报告　/　${esc(date)}</span></header>
<h1>${esc(label)}</h1><p>${esc(question)}</p>
<p class="muted">${modificationLimit}</p>
<div class="answer">${esc(answer)}<small>${esc(tags.join(' · '))}</small></div>
${turn.matrix?matrixReportHTML(turn.matrix):''}
${rankings.map(reportRanking).join('')}
${targets.map(reportRecord).join('')}
${reportSources(targets,rankings)}
<footer><b>统计说明</b><p>明细表展示该范围的全部收录记录，含 RNA 编辑。回答中另行排除的类别只影响该次计算。不同转录本可以共享位点，不能相加得出基因总数。记录数不能说明单个 RNA 分子上同时存在多种修饰。</p><p>基线整理于 2026 年 12 月 7 日。功能解读以原始注释为准。报告仅供课程学习。</p></footer>
</main></body></html>`;
}
function exportTurn(turn){
  const name=turn.targets.map(t=>t.profile?.acc.startsWith('ENST')?t.profile.acc:t.gene.symbol).join('_').replace(/[^\w.-]/g,'_');
  download(reportDocument(turn),`GeneLens_${name}_${turn.date}.html`,'text/html;charset=utf-8');
}
async function copyTurn(turn){
  const sources=sourceList(turn.targets,turn.rankings,turn.route).map(([url,label])=>label+'　'+url);
  if(turn.route!=='function'&&turn.route!=='identity')for(const t of turn.targets){
    const p=t.profile;
    if(p)sources.push([t.gene.symbol,p.acc,p.source?'个人更新 · '+p.source+' · '+p.changed:modLabel(p),p.source?'':modFile(p)].filter(Boolean).join(' · '));
  }
  const ranks=turn.rankings.flatMap(r=>(r.visible||[]).map(({p,count},i)=>`${r.gene.symbol} · ${i+1}. ${p.acc}　${r.title} ${fmt(count)} 条　${p.source||'RMBase v3.0'}`));
  const text=[turn.question,turn.answer,ranks.join('\n'),turn.tags.join(' · '),...sources].filter(Boolean).join('\n\n');
  try{
    await navigator.clipboard.writeText(text);
    toast('回答和来源已复制。');
  }catch{
    download('\uFEFF'+text,'GeneLens_问答.txt','text/plain;charset=utf-8');
    toast('浏览器未允许复制，已改为导出文本。');
  }
}
