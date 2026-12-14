'use strict';
// Only the page keeps the dialogue. A change of record starts a fresh conversation.
let modelMode='auto', localModels={}, conversation, recommended='';
let explanationDepth='standard';
const depthLabels={brief:'一句话',standard:'标准',detail:'详细'};
function setModelStatus(status){
  FreeChat.setup(status);
  hasLocal=!!status.model;
  localModels=status.models||{};
  recommended=status.recommended||'';
  try{
    const saved=localStorage.getItem('genelens-model');
    modelMode=localModels[saved]?saved:'auto';
    const depth=localStorage.getItem('genelens-depth');
    if(isLocal&&Object.hasOwn(depthLabels,depth))explanationDepth=depth;
  }catch{}
}
function engineState(status){
  const name=status.models?.[status.mode||status.loaded]||'Qwen3';
  if(status.phase==='loading')return '正在加载 '+name;
  if(status.phase==='generating')return name+' 正在生成';
  return status.loaded?name+' 已就绪':'按需加载';
}
async function engineStatus(){
  const res=await fetch('/api/model/status',{cache:'no-store',signal:AbortSignal.timeout(3500)});
  if(!res.ok)throw Error('无法读取模型状态。');
  return res.json();
}
async function showEngineStatus(){
  const statusLine=$('engineState'),stop=$('stopModel');
  if(!statusLine||!stop)return;
  const paint=status=>{
    statusLine.textContent=engineState(status);
    stop.disabled=status.phase!=='idle';
    stop.textContent=status.loaded?'释放内存':'清空缓存';
  };
  stop.onclick=async()=>{
    stop.disabled=true;
    try{
      paint(await post('/api/model/stop',{}));
      toast('已卸载模型并清空本次运行的解读缓存。');
    }catch(e){toast(e.message);stop.disabled=false}
  };
  try{
    const status=await engineStatus();
    if(!statusLine.isConnected)return;
    paint(status);
    if(status.recommended)$('autoTip').textContent='按可用内存选择，当前建议使用 '+status.models[status.recommended]+'。';
    if(status.phase!=='idle')setTimeout(()=>{
      if(statusLine.isConnected&&$('panel').open)showEngineStatus();
    },1500);
  }catch{statusLine.textContent='状态暂不可用';stop.hidden=true}
}
// Only monitor local requests while their answer is still on screen.
function watchModel(box,job){
  if(!isLocal||apiKey||!hasLocal||!box.isConnected)return ()=>{};
  let active=true,timer;
  const start=Date.now();
  const tick=async()=>{
    if(!active||job.controller.signal.aborted||!box.isConnected)return;
    const line=box.querySelector('.waiting span');
    if(!line)return;
    try{
      const state=await engineStatus();
      if(!active||!line.isConnected)return;
      const seconds=Math.floor((Date.now()-start)/1000);
      line.textContent=(state.phase==='idle'?'正在核对回答':engineState(state))+' · '+seconds+' 秒';
    }catch{return}
    timer=setTimeout(tick,1200);
  };
  timer=setTimeout(tick,900);
  return ()=>{active=false;clearTimeout(timer)};
}
const assistantTitle=()=>hasLocal||apiKey?'AI 助手':'查询助手';
function modelName(){
  if(apiKey)return 'DeepSeek · 在线';
  if(!isLocal)return '数据库直查';
  if(!hasLocal)return '数据库直查 · 设置模型';
  return modelMode==='auto'?'Qwen3 · 本地模型':localModels[modelMode]+' · 本地';
}
function config(){
  abandonPending();
  if(currentPage==='compare'&&pairTask)paintPair();
  const options=[
    ['auto','自动选择',hasLocal?'根据内存选择模型。页面载入时建议使用 '+(localModels[recommended]||'本地千问')+'。':'没有找到已安装的模型，仍可直接查询数据库。'],
    ['plus','增强 · Qwen3 4B',localModels.plus?'适合比较两个基因、解读英文摘要。首次回答需要加载模型。':'在作业文件夹中运行“下载增强模型.cmd”（约 2.5 GB）。'],
    ['lite','轻量 · Qwen3 0.6B',localModels.lite?'适合快速概述和内存紧张时使用。':'运行“下载本地模型.cmd”（约 640 MB）。']
  ];
  const primaryMode=isLocal?`<h3>Qwen3 · 本地模型</h3>
    ${hasLocal?`<div class="engine-bar"><span id="engineState" role="status">正在读取状态…</span><button id="stopModel" type="button" class="tiny-link" disabled>释放内存</button></div>`:''}
    <p class="engine-note">${FreeChat.enabled()?'手动输入的问题由本机千问直接回答。可参考最近 6 轮对话，自动选择相关页面数据。取消“自动参考本页”后，仅使用问题和对话内容。':'点击问题可以直接核对数据库记录。'}自动模式优先使用 4B，内存紧张时使用轻量版。闲置两分钟后卸载。</p>
    <form id="localModel">${options.map(([key,title,tip])=>`<label class="model-option"><input type="radio" name="mode" value="${key}" ${modelMode===key?'checked':''} ${key!=='auto'&&!localModels[key]?'disabled':''}><span><b>${title}</b><small ${key==='auto'?'id="autoTip"':''}>${tip}</small></span></label>`).join('')}
      ${hasLocal?`<fieldset class="depth"><legend>默认解读长度</legend><div>${Object.entries(depthLabels).map(([key,label])=>`<label><input type="radio" name="depth" value="${key}" ${key===explanationDepth?'checked':''}><span>${label}</span></label>`).join('')}</div></fieldset><small class="note">也可以直接追问“用一句话概括”或“详细讲讲”。</small>`:''}
      <div class="actions"><button class="primary">${hasLocal?'使用本地千问':'使用数据库直查'}</button></div></form>`:
    `<h3>网页版 · 数据库直查</h3>
    <p>在浏览器里直接查询，无需登录或密钥。可以问“TP53 有哪些修饰？”或“哪条转录本位点最多？”。数量和占比由数据库计算。</p>
    <p>想用 Qwen3 自由提问，请${link(releases,'下载含模型的 Windows 离线版')}。合并、解压后双击“一键启动”，进入研究台点“自由提问”。</p>
    <p>也可以${link(litePackage,'下载精简版（不含模型）')}，解压后先双击“下载增强模型”，再双击“一键启动”。</p>
    <h3>本地 Qwen3 4B 示例报告</h3>
    <div class="source-links">${link(publicSite+'examples/TP53.html','TP53 功能与修饰')}${link(publicSite+'examples/compare.html','TP53 与 BRCA1 对比')}</div>
    <form id="localModel"><div class="actions"><button class="primary">${apiKey?'切回数据库直查':'开始提问'}</button></div></form>`;
  dialog('助手设置',`<div class="article preferences">${primaryMode}
    <details ${apiKey?'open':''}><summary>在线模型 · DeepSeek（可选）</summary>
    <form id="settings"><label>DeepSeek API Key<input name="key" class="field wide" type="password" maxlength="300" autocomplete="off" placeholder="仅保存在本次打开的页面中"></label>
    <p class="note">连接后，解释问题和所需注释将发送到 DeepSeek，按你的账户计费。切换模式或刷新页面即清除密钥。</p>
    <div class="actions"><button class="outline">连接 DeepSeek</button></div></form></details></div>`);
  if(isLocal&&hasLocal)showEngineStatus();
  $('localModel').onsubmit=e=>{
    e.preventDefault();apiKey='';
    if(isLocal){
      modelMode=e.target.elements.mode.value;
      explanationDepth=e.target.elements.depth?.value||'standard';
      try{
        localStorage.setItem('genelens-model',modelMode);
        localStorage.setItem('genelens-depth',explanationDepth);
      }catch{}
    }
    modelChanged()
  };
  $('settings').onsubmit=e=>{
    e.preventDefault();const key=e.target.elements.key.value.trim();
    if(!/^sk-[\w-]{10,}$/.test(key))return toast('请检查 API Key 格式。');
    apiKey=key;modelChanged()
  }
}
function modelChanged(){
  render();
  if(currentPage==='study'){
    const entry=document.querySelector('#study .fc-entry');
    if(entry)entry.hidden=!FreeChat.enabled();
  }
  if(currentPage==='compare'){pairInsight=null;paintPair();$('panel').close();toast('已切换到'+modelName())}
  else openChat();
}
async function model(prompt,route=false,interrupt){
  const timeout=AbortSignal.timeout(apiKey?40000:125000);
  const signal=interrupt&&AbortSignal.any?AbortSignal.any([interrupt,timeout]):timeout;
  if(apiKey){
    const res=await fetch('https://api.deepseek.com/chat/completions',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},
      body:JSON.stringify({model:'deepseek-flash',messages:[{role:'user',content:prompt}],temperature:0,max_tokens:route?12:320,thinking:{type:'disabled'}}),signal});
    if(!res.ok)throw Error('在线模型连接失败，请在设置中检查密钥或余额。');
    return {text:(await res.json()).choices[0].message.content.trim(),label:'DeepSeek 在线'};
  }
  return post('/api/model',{prompt,route,mode:modelMode},signal);
}
function chatLabel(targets){
  const oneGene=targets.every(t=>t.gene.id===targets[0].gene.id);
  if(oneGene)return targets[0].gene.symbol+' · '+targets.map(t=>t.profile?.acc.startsWith('ENST')?t.profile.acc:'基因汇总').join(' / ');
  return targets.map(({gene:g,profile:p})=>g.symbol+(p?.acc.startsWith('ENST')?' · '+p.acc:'')).join(' / ');
}
function nextPrompts(ctx){
  if(ctx.noRecord)return '';
  if(FreeChat.enabled()&&(ctx.pageFree||!ctx.turns.length||ctx.turns.at(-1)?.route==='free')){
    return `<div class="q-tools"><button data-browse type="button" aria-controls="questionMenu">${icon('list')}数据库快捷查询</button><span>Shift + Enter 换行</span></div>`;
  }
  return Questions.quick(ctx);
}
function abandonPending(){
  const job=conversation?.pending;
  if(job){job.abandoned=true;job.controller.abort()}
}
function answerBasis(){
  if(FreeChat.enabled())return '手动提问由本机 Qwen3 生成回答，可参考本页数据。快捷查询按规则查库计算。';
  if(apiKey||hasLocal)return `统计按规则查库计算，部分解读由${apiKey?'在线 DeepSeek':'本机 Qwen3'} 生成。`;
  return '按问题中的关键词和规则检索本站数据，统计结果由浏览器计算。';
}
// Study answers and local model answers share the same per-gene report draft.
function noteActions(id){
  return `<button type="button" class="research-save" data-note-id="${id}">${icon('book')}加入报告笔记</button>
    <span class="research-note-status" role="status"></span>
    <button type="button" class="research-view-report" hidden>查看报告笔记</button>`;
}
function noteText(turn){
  const source=turn.route==='free'?turn.tags[0]:turn.tags.join(' · ');
  const rows=turn.reference?.directions;
  const check=rows?.length?'原表核对\n'+rows.join('\n')+'\n\n本机模型解读\n':'';
  return check+turn.answer.replace(/\r\n?/g,'\n')+'\n（'+source+'，待核对）';
}
function refreshNoteActions(ctx,clicked,error=''){
  if(!ctx.study||!$('messages')?.querySelectorAll)return;
  const notes=Study.savedNotes();
  for(const button of $('messages').querySelectorAll('[data-note-id]')){
    const turn=ctx.turns.find(t=>t.id===Number(button.dataset.noteId));
    if(!turn)continue;
    const saved=notes.includes(noteText(turn)),tools=button.closest('.answer-tools');
    const status=tools.querySelector('.research-note-status'),view=tools.querySelector('.research-view-report');
    const text=saved?`已加入 · 共 ${notes.length} 条回答`:button===clicked?error:'';
    if(status.textContent!==text)status.textContent=text;
    view.hidden=!text;
    if(button===clicked&&saved&&document.activeElement===button)view.focus({preventScroll:true});
    button.hidden=saved;
  }
}
function appendTurn(ctx,feed,turn){
  ctx.turns.push(turn);
  if(ctx.turns.length>12){
    ctx.turns.shift();
    if(feed.querySelectorAll)feed.innerHTML=ctx.turns.map(t=>t.html).join('');
  }
  if(ctx.study&&feed===$('messages'))refreshNoteActions(ctx);
}
function openChat(q='',reset=false,browse=false,typed=false){
  abandonPending();
  const paired=currentPage==='compare'&&pairView;
  const study=currentPage==='study'?Study.context():null;
  const free=FreeChat.enabled(),noRecord=free&&currentPage==='study'&&!study;
  const key=(apiKey?'online/':free?'local/':'db/')+(noRecord?'none':study?'study/'+study.version+'/'+study.selected.g.id+'/'+(study.custom?'mine':'geo')+'/'+study.results.map(t=>t.key).join(','):paired?pairHash(pairView):gene.id+'/'+(profile?.acc||''));
  const home=paired?pairView.targets.filter((t,i,list)=>list.findIndex(x=>targetID(x)===targetID(t))===i):[{gene,profile}];
  if(reset||conversation?.key!==key||q&&!typed&&chatLabel(conversation.targets)!==chatLabel(home))conversation={key,targets:home,turns:[],lastPair:home.length===2?home:undefined,pairFilter:!!paired&&pairView.exclude,pairShare:!!paired&&pairView.share,pageFree:noRecord,noRecord};
  const ctx=conversation;
  if(study)ctx.study=study;
  const welcome=paired?`<strong>${home.length===2?'继续对比':'继续查询'} ${esc(home.map(targetText).join(' 和 '))}</strong>已带入当前统计范围，${pairView.exclude?'不含':'包含'} RNA 编辑。可以问“功能有什么区别？”或“m6A 占比差多少？”`:`<strong>想了解 ${esc(gene.symbol)} 的什么信息？</strong>可以问基因功能、比较两个基因，或按位点数查看转录本排名。每条回答都能展开原文，单独导出报告。`;
  dialog(free?'和 Qwen3 对话':assistantTitle(),`<div class="chat-title"><span class="pill">${noRecord?'自由对话':esc(chatLabel(ctx.targets))}</span>
    <button data-action="config" class="plain">${esc(modelName())}</button><button data-action="newChat" class="plain">新对话</button></div>
    <p class="answer-basis">${answerBasis()}回答不能替代文献核查。</p>
    ${free?FreeChat.controls(ctx):''}
    <div id="messages" aria-live="polite">${ctx.turns.length?ctx.turns.map(t=>t.html).join(''):`<div class="message answer welcome">${free?FreeChat.welcome(ctx):study?ResearchChat.welcome(study):welcome}</div>`}</div>
    <div class="quick" id="followups">${nextPrompts(ctx)}</div>
    <div id="questionMenu" hidden></div>
    ${free?FreeChat.composer():`<form class="ask" id="chatAsk"><input name="q" placeholder="输入问题，或接着上一条追问…" aria-label="提问" maxlength="240" required autocomplete="off"><button class="primary" aria-label="发送">${icon('send')}</button></form>`}`,free?'chat free-chat':'chat');
  $('chatAsk').context=ctx;
  Questions.bind(ctx);
  if(free)FreeChat.bind(ctx);
  if(study)refreshNoteActions(ctx);
  if(study)$('messages').onclick=async e=>{
    const button=e.target.closest('.research-copy,.research-save,.research-view-report');
    if(!button)return;
    if(button.classList.contains('research-view-report')){Study.viewReportNotes();return;}
    if(button.classList.contains('research-save')){
      const turn=ctx.turns.find(t=>t.id===Number(button.dataset.noteId));
      if(!turn)return;
      const result=Study.saveNote(noteText(turn));
      refreshNoteActions(ctx,button,result.message);
      return;
    }
    const item=button.closest('.answer');
    const text=[item.firstChild.textContent,...[...item.querySelectorAll('a')].map(a=>a.textContent+' '+a.href)].join('\n');
    try{await navigator.clipboard.writeText(text);button.textContent='已复制'}catch{button.textContent='请选中回答复制'}
  };
  $('chatAsk').onsubmit=e=>{e.preventDefault();ask(e.target.q.value,true)};
  $('messages').scrollTop=$('messages').scrollHeight;
  if(browse)Questions.showMenu(ctx);
  else if(q)ask(q,typed);else $('chatAsk').q.focus()
}


// Normalize common traditional spellings in questions without changing displayed input.
const variants={這:'这',個:'个',轉:'转',錄:'录',幾:'几',條:'条',點:'点',飾:'饰',類:'类',別:'别',幹:'干',麼:'么',數:'数',講:'讲',嗎:'吗',從:'从',來:'来',與:'与',裡:'里',兩:'两',釋:'释',對:'对',較:'较',區:'区',單:'单',簡:'简',請:'请',說:'说',佔:'占',種:'种',總:'总',還:'还',編:'编',輯:'辑',體:'体',複:'复',異:'异',後:'后',樣:'样',資:'资',庫:'库',勢:'势',據:'据',隻:'只',為:'为',幫:'帮',見:'见',們:'们',機:'机',組:'组',碼:'码',號:'号',處:'处',結:'结',難:'难',話:'话',變:'变',關:'关',係:'系',統:'统',長:'长',細:'细',寫:'写'};
Object.assign(variants,{問:'问',題:'题',極:'极',範:'范',圍:'围',實:'实',預:'预',測:'测',審:'审',閱:'阅',應:'应',層:'层',驗:'验',動:'动',準:'准',樣:'样',對:'对',漲:'涨',僅:'仅',換:'换',選:'选',擇:'择',裡:'里',併:'并',況:'况',個:'个',義:'义',麼:'么'});
Object.assign(variants,{剛:'刚',稱:'称',學:'学',績:'绩',觸:'触',臨:'临',書:'书',會:'会',譯:'译',語:'语',進:'进',腫:'肿',聯:'联',擾:'扰',舉:'举',證:'证',斷:'断',運:'运',淨:'净',潤:'润',縮:'缩',輸:'输',給:'给',補:'补',讓:'让',遺:'遗',傳:'传'});
const normalizeQuestion=q=>q.trim().normalize('NFKC').replace(/[\u4e00-\u9fff]/g,s=>variants[s]||s).replace(/什麽/g,'什么').replace(/甚么/g,'什么')
  .replace(/[證顯導達構該當讀併檢質義調別標響針顆減驗]/g,c=>({'證':'证','顯':'显','導':'导','達':'达','構':'构','該':'该','當':'当','讀':'读','併':'并','檢':'检','質':'质','義':'义','調':'调','別':'别','標':'标','響':'响','針':'针','顆':'颗','減':'减','驗':'验'}[c]))
  .replaceAll('邊','边').replaceAll('計','计').replaceAll('雙','双').replaceAll('減','减').replaceAll('項','项')
  .replaceAll('細','细').replaceAll('詳','详').replaceAll('說','说').replaceAll('開','开').replaceAll('話','话').replaceAll('編','编').replaceAll('碼','码').replaceAll('產','产')
  .replaceAll('連','连').replaceAll('鏈','链').replaceAll('網','网').replaceAll('獻','献').replaceAll('論','论')
  .replaceAll('報','报').replaceAll('彙','汇').replaceAll('讓','让').replaceAll('優','优').replaceAll('選','选')
  .replace(/(\btop)\s*(\d+)/ig,'前$2').replace(/m\s*([1567])\s*([acg])\b/ig,'m$1$2');
function ordinal(value){
  return Number(value)||'零一二三四五六七八九十'.indexOf(value.replace('两','二'));
}
function referenceTargets(q,ctx){
  const before=ctx.targets;
  const pair=before.length===2?before:ctx.lastPair;
  const a=/前者|前一个|\bA\s*组/i.test(q),b=/后者|后一个|\bB\s*组/i.test(q);
  if(pair&&(a||b))return a&&b?pair:[pair[b?1:0]];
  if(pair&&/两边|两组|两者|双[方边]|回到对比|继续对比/.test(q))return pair;
  if(!pair&&/\b[AB]\s*组/i.test(q))throw Error('请先选两个基因或转录本，再用 A 组和 B 组追问。');
  const first=/第[一1]条/.test(q),second=/第[二2]条/.test(q);
  if(before.length===2&&first!==second)return [before[second?1:0]];
  const ranking=ctx.ranking;
  if(!ranking||/基因汇总|整个基因|基因层面|回到基因|哪[条个些].*转录本|转录本.*(?:最多|最少|排名)/.test(q))return before;
  const matches=[...q.matchAll(/第\s*(\d+|[一二两三四五六七八九十])\s*(?:条|个|名|位)?/g)];
  const ordinals=matches.map(m=>ordinal(m[1]));
  if(/前两条|前2条/.test(q)&&!/转录本.*前|前[两2]条转录本/.test(q))ordinals.push(1,2);
  if(!ordinals.length&&ctx.route==='transcripts'&&/它|这条|该转录本|这一条|这个转录本|刚才那条|该条/.test(q)){
    if(ranking.winners.length>1)throw Error('有多条转录本并列，请用“第一条”“第二条”或输入具体的 ENST 编号。');
    ordinals.push(1);
  }
  if(!ordinals.length)return before;
  const items=[...new Set(ordinals)].map(n=>ranking.list[n-1]);
  if(items.length>2||items.some(p=>!p))throw Error('请按上次列表的顺序选择一到两条转录本，或直接输入 ENST 编号。');
  return items.map(p=>({gene:ranking.gene,profile:p}));
}
// Resolve identifiers first. A failed match never falls through to the previous gene.
function resolveTargets(q,ctx){
  const names=[];
  for(const match of q.replace(/ensembl|mygene\.info|hg38|grch38|v3\.0/gi,s=>' '.repeat(s.length)).matchAll(/[A-Za-z][A-Za-z0-9_-]*(?:\.\d+)?|\d+/g)){
    const word=match[0].replace(/-+$/,'');
    if(/^(doi|pmid|url)$/i.test(word))continue;
    if(/^[AB]$/i.test(word)&&/^\s*组/.test(q.slice(match.index+1)))continue;
    if(/^\d+$/.test(word)){
      if(/(?:gene\s*id|基因编号|基因\s*id)\s*[:：]?\s*$/i.test(q.slice(0,match.index))||match.index===0&&!/^\d+\s*(?:条|个|种|类|位点)/.test(q))names.push(word);
      continue;
    }
    if(/^(?:RNA|DNA|MRNA|TRNA|RRNA|NCRNA|LNCRNA|GENE|ID|NM|PSI|M[16]A|M5C|M7G|RNA-EDITING|NCBI|REFSEQ|RMBASE|ENSG|ENST|VS|OR|AND|WHAT|WHICH|IS|THE|OF|FUNCTION|HOW|MANY|SITES?|IN|DOES|DO|WHY|COMPARE|TO|WITH|FOR|ARE|A|AN|IT|I|CAN|YOU|HAS|MORE|LESS|EDITING|MODIFICATIONS?|TRANSCRIPTS?)$/i.test(word))continue;
    if(/^[Mm]\d+[a-zA-Z]+$/.test(word)&&/^m\d+(?:a|c|u|g|ac|am|cm)$/i.test(word))throw Error('本库没有将 '+word+' 单独列为统计类别，不能从“其他”推算它的数量。');
    if(/\d/.test(word)||/^[A-Z][A-Z_-]+$/.test(word)||one('SELECT id FROM genes WHERE symbol=?',[word.toUpperCase()])||
      /^[a-z]{2,}$/i.test(word)&&/[\u4e00-\u9fff]/.test(q)&&!/\b(?:protein|alias|name|human|please|type|data|total|percent)\b/i.test(word))names.push(word);
  }
  const hits=[];
  for(const name of new Set(names)){
    const matches=find(name);
    if(matches.length!==1)throw Error(matches.length?name+' 对应多条记录，请用 Gene ID 指定其中一条。':'没有匹配到 '+name+'。请核对人类基因符号或转录本版本号。');
    const g=matches[0],ac=g.acc||'';
    const other=hits.find(t=>t.gene.id===g.id&&(!ac||!t.acc||t.acc===ac));
    if(other){if(ac)other.acc=ac;continue}
    hits.push({gene:g,acc:ac});
  }
  const before=hits.length?ctx.targets:referenceTargets(q,ctx);
  if(hits.length===1&&/和它|跟它|和这个|与它|它和|它与|和刚才|与刚才|跟刚才|相比|对比一下|比它|(?:和|与|跟).{1,35}(?:比|哪个|哪种|谁多|谁少|差多少)/.test(q)&&before.length===1&&
    (hits[0].gene.id!==before[0].gene.id||hits[0].acc&&hits[0].acc!==before[0].profile?.acc)){
    hits.unshift({gene:before[0].gene,acc:before[0].profile?.acc||''});
  }
  if(hits.length>2)throw Error('一次可以比较两条记录，请只保留两个基因或转录本编号。');
  const forceGene=/基因汇总|整个基因|基因层面|回到基因|全基因/.test(q);
  const selected=hits.length?hits:before.map(t=>({gene:t.gene,acc:t.profile?.acc}));
  const compareScope=forceGene&&selected.length===1&&selected[0].acc?.startsWith('ENST')&&!/转录本.*(?:合计|加起来|总和|相加后)/.test(q)&&
    /相比|对比|比较|比一比|差多少|相差|哪个多|哪个少/.test(q)&&!/回到|切回/.test(q);
  if(compareScope)selected.push({gene:selected[0].gene,acc:''});
  const targets=selected.map(({gene:g,acc})=>{
    const previous=before.find(t=>t.gene.id===g.id);
    if(forceGene&&!compareScope)acc='';
    else if(!acc&&hits.length===1&&before.length===1&&!forceGene)acc=previous?.profile?.acc;
    const p=allMods(g.id).find(x=>acc?x.acc===acc:x.acc.startsWith('ENSG'));
    return {gene:geneById(g.id),profile:p};
  }).filter((t,i,items)=>items.findIndex(other=>other.gene.id===t.gene.id&&other.profile?.acc===t.profile?.acc)===i);
  return {targets,explicit:hits.length>0||before!==ctx.targets,fromRank:before!==ctx.targets&&!!ctx.ranking,
    pairReference:!hits.length&&before!==ctx.targets&&!ctx.ranking};
}
function modHints(q){
  const text=q.normalize('NFKC').toLowerCase();
  return types.filter(([k,n,f])=>{
    if(k==='other')return /其他修饰|其他类/.test(q);
    if(k==='editing')return /编辑|editing/i.test(q);
    if(k==='psi')return /假尿|ψ|psi/i.test(text);
    if(k==='nm')return /\bnm\b|核糖.*甲基化/i.test(text);
    return text.includes(n.normalize('NFKC').toLowerCase())||text.includes(f.normalize('NFKC').toLowerCase());
  })
}
const skipEditing=q=>/(不含|排除|去掉|不算|除去|不包括|扣除|去除|不计|减去|除开|不考虑).{0,10}编辑|编辑.{0,4}(不算|除外)/.test(q);
function planQuestion(q,ctx,targets,explicit,fromRank=false,pairReference=false){
  const hints=modHints(q);
  const pair=targets.length===2;
  let route='';
  const fx=/功能|什么用|干[什甚]么|做什么|作用|介绍|解释.*基因|干嘛|通俗|做啥|负责|干啥|一句话|简单|白话|详细|好懂|举例|再讲|解释一下|讲讲|翻译|机制|表达什么|编码什么|function|what does|讲短|更短|简短|展开说|展开讲|说人话|再短|再具体|简明|细说|讲细/i.test(q);
  const counts=/位点|最多|最少|更多|哪个多|哪个少|多少|几种|几类|数量|几[个条]|排行|占比|比例|修饰|编辑|modifications?|sites?|how many/i.test(q)||hints.length>0;
  const rankRequest=/哪(?:一个|一条|个|条|些)(?:RNA\s*)?转录本|几条转录本|多少[条个]?(?:转录本|种转录本)|转录本数|有几种转录本|how many transcripts|转录本.{0,16}(?:排行|排名|位点最多|位点最少)|(?:最多|最少).{0,10}转录本|排名|排行|前\s*(?:\d+|[一二两三四五六七八九十几])\s*(?:条|名|个)?(?:转录本)?/i.test(q);
  const matrixFollowup=ctx.route==='matrix'&&/^(?:那|再|改成|改为|看|比较|按|只看)?\s*(?:占比|比例|百分比|数量|位点数|记录数|(?:算上|包含|排除|去掉|不含)\s*(?:RNA\s*)?编辑)\s*(?:后|比较)?(?:呢|吗|看看)?[？?。!！]?$/i.test(q);
  if(/转录本.*(?:合计|加起来|总和|相加后)/.test(q)&&/相差|差多少|几条|多少条/.test(q))route='txsum';
  else if(pair&&!hints.some(t=>t[0]!=='editing')&&(matrixFollowup||/差异最大|差距最大|差别最大|相差最大|差得最多|共同收录|共同.{0,5}修饰|都有哪[些几]|两边.*都有|对比表|对照表|每种修饰.*差|各类修饰.*差|回到对比|继续对比/.test(q)))route='matrix';
  else if(/查询报告|整理.{0,6}报告|汇总.{0,8}(功能|修饰)|做个报告|生成.{0,8}(报告|小结)|综合介绍|功能和修饰概览/.test(q))route='both';
  else if(/来源|出处|出自|依据|哪[个里]数据库|数据从|文献|可信|参考资料|证据|链接|连结|网址|原始数据|参考论文|\b(?:DOI|PMID|URL)\b/i.test(q))route='source';
  else if(/别名|又叫|染色体|位于哪里|基因位置|全名|全称|基因类型|编号是什么|gene\s*id\s*(是多少|是什么)|ensembl\s*(编号|id|是什么)/i.test(q))route='identity';
  else if(/统计范围|统计口径|怎么统计|如何统计|怎么计算|怎么算|相加|重复计|为什么.*不同|基因.*转录本.*(?:区别|差别|不同)|转录本.*基因.*(?:区别|差别|不同)/.test(q))route='scope';
  else if(!hints.length&&/什么是\s*RNA\s*修饰|RNA\s*修饰.{0,2}(?:是什么|什么意思)|是同时|同一[个条].{0,8}(?:同时|都有)|每[个条].{0,8}都有/i.test(q))route='meaning';
  else if(!fromRank&&rankRequest&&(/转录本|transcripts?/i.test(q)||ctx.route==='transcripts'))route='transcripts';
  else if(fromRank&&!fx)route='sites';
  else if(hints.length&&/是什么|什么意思|什么是|代表什么|怎么读|指什么/.test(q)&&!/(基因功能|它的功能)/.test(q))route='definition';
  else if(fx&&counts)route='both';
  else if(counts)route='sites';
  else if(!fx&&pair&&ctx.route==='sites'&&/比|差距|更高|更多|有何不同/.test(q))route='sites';
  else if(fx||/是什么|有何不同|相同点|参与什么|为什么重要|有什么关系|有何关系|和.{1,15}有关|发挥什么|正常长度|标准解读/.test(q)||pair&&/比较|对比|区别|差别|一样|共同/.test(q))route='function';
  else if((explicit||/它呢|那呢|还有呢|换一个说法|再说说|再来一次|继续/.test(q))&&ctx.route)route=ctx.route;
  else if(pairReference)route='sites';
  else if(explicit&&q.length<55)route='function';
  if(route==='matrix'&&!pair)route='sites';
  const carry=/占比|比例|差多少|哪[个条]多|也一样|呢[？?]?$|那它|还有多少|再比较|比一比|相比|还是|前[一二两三四五六七八九十\d]/.test(q)||explicit&&!counts&&!fx;
  const reset=/总[数共量]|合计|所有|全部|几种|几类|修饰|查询报告|生成.{0,5}(报告|小结)|包含编辑|算上|加回|算入/.test(q);
  const sameSelection=!explicit||pairReference;
  const exclude=skipEditing(q)||!!(ctx.pairFilter&&sameSelection&&!/编辑/.test(q))||!!(ctx.exclude&&carry&&!reset&&!/编辑/.test(q));
  const editingAsFilter=exclude||/(算上|包含|加回|算入|包括|含)\s*(?:RNA\s*)?编辑/i.test(q);
  const relevant=editingAsFilter?hints.filter(t=>t[0]!=='editing'):hints;
  const keys=!relevant.length&&carry&&!reset&&!skipEditing(q)&&ctx.hints?ctx.hints:relevant;
  const share=/占比|比例|百分比/.test(q)||(!/数量|位点数|记录数|几条|多少条|多少个|更多|更少/.test(q)&&sameSelection&&!!ctx.pairShare);
  return {route,hints:route==='matrix'?[]:keys,exclude,pair,share};
}
function scopeName({gene:g,profile:p}){
  return p?.acc.startsWith('ENST')?g.symbol+' · '+p.acc:g.symbol+' 基因汇总';
}
function measured(p,plan){
  const {groups,total}=breakdown(p);
  return {groups:groups.filter(x=>!plan.exclude||x.key!=='editing'),total:total-(plan.exclude?p?.editing||0:0),raw:total};
}
const percent=(n,total)=>total?(n/total*100).toFixed(1)+'%':'无可用分母';
function countAnswer(q,target,plan){
  const p=target.profile,scope=scopeName(target);
  const {total,groups,raw}=measured(p,plan);
  if(!raw)return scope+' 暂无匹配的修饰记录，不能据此判定为零。';
  const lead=plan.exclude?`${scope}共 ${fmt(raw)} 条位点记录，扣除 ${fmt(p.editing)} 条 RNA 编辑后，剩余 ${fmt(total)} 条，涉及 ${groups.length} 类。`:'';
  if(plan.hints.length){
    const lines=plan.hints.map(([key,n])=>p[key]?`${n} 有 ${fmt(p[key])} 条，占 ${fmt(total)} 条记录的 ${percent(p[key],total)}。`:n+' 暂未收录，不能据此断定不存在。');
    return (lead||scope+' 中，')+lines.join(' ');
  }
  if(lead)return lead;
  if(plan.pair)return `${scope} · ${fmt(total)} 条记录，${groups.length} 类。`;
  const top=/最少/.test(q)?groups.at(-1):groups[0];
  const winners=groups.filter(x=>x.count===top.count).map(x=>x.label);
  return `${scope} · 收录 ${groups.length} 类，共 ${fmt(total)} 条位点记录。${winners.join('、')} ${/最少/.test(q)?'最少':'最多'}，${winners.length>1?'各有':'有'} ${fmt(top.count)} 条（${percent(top.count,total)}）。\n${groups.map(x=>x.label+' '+fmt(x.count)+' 条').join('，')}。${p.editing?'总数包含 RNA 编辑。':''}`;
}

function difference(q,targets,plan){
  if(!plan.pair||targets.some(t=>!t.profile)||plan.hints.length>1)return '';
  const label=t=>targets[0].gene.id===targets[1].gene.id?(t.profile.acc.startsWith('ENST')?t.profile.acc:'基因汇总'):t.gene.symbol;
  const key=plan.hints[0]?.[0],ratio=key&&plan.share;
  const values=targets.map(t=>{
    const {total}=measured(t.profile,plan);
    return !key?total:ratio?100*t.profile[key]/total:t.profile[key];
  });
  if(values.some(v=>!Number.isFinite(v))||key&&values.some(v=>v===0))return '有一方缺少该类别记录，无法可靠比较。';
  const diff=Math.abs(values[0]-values[1]),metric=(plan.hints[0]?.[1]||'位点')+(ratio?' 占比':'记录数');
  if(!diff)return '两者的'+metric+'相同。';
  const [more,less]=values[0]>values[1]?targets:[targets[1],targets[0]];
  return `${metric}相差 ${ratio?diff.toFixed(1)+' 个百分点':fmt(diff)+' 条'}，${label(more)} ${ratio?'占比更高':'更多'}。`;
}
function comparisonChart(q,targets,plan){
  if(!plan.pair||plan.hints.length>1||!['sites','both'].includes(plan.route)||targets.some(t=>!t.profile))return '';
  const [key,label]=plan.hints[0]||[];
  const ratio=key&&plan.share;
  const numbers=targets.map(t=>{
    const {total}=measured(t.profile,plan);
    return ratio?100*t.profile[key]/total:key?t.profile[key]:total;
  });
  if(!numbers.every(v=>Number.isFinite(v)&&v>0))return '';
  const max=ratio?100:Math.max(...numbers);
  return `<div class="stat-viz ${targets.some(t=>t.profile.acc.startsWith('ENST'))?'long-ids':''}"><b>${esc(label||'位点')}${ratio?'占比':'记录数'}${plan.exclude?'（不含 RNA 编辑）':''}</b>${targets.map((t,i)=>`<div><span>${esc(t.profile.acc.startsWith('ENST')?t.profile.acc:t.gene.symbol)}</span><i aria-hidden="true"><em style="width:${100*numbers[i]/max}%"></em></i><strong>${ratio?numbers[i].toFixed(1)+'%':fmt(numbers[i])}</strong></div>`).join('')}</div>`;
}
function transcriptAnswer(q,target,plan){
  const g=target.gene,rows=allMods(g.id).filter(p=>p.acc.startsWith('ENST'));
  if(!rows.length)return {text:g.symbol+' 暂无可比较的转录本修饰记录。',winners:[],list:[],rows,gene:g};
  if(plan.hints.length>1)throw Error('请选一种修饰进行转录本排名，例如“哪条转录本的 m6A 位点最多？”');
  const [key,label]=plan.hints[0]||[],asc=/最少|从少到多/.test(q);
  const metric=p=>key?p[key]:measured(p,plan).total;
  const list=rows.filter(p=>metric(p)>0).sort((a,b)=>(asc?1:-1)*(metric(a)-metric(b))||a.acc.localeCompare(b.acc));
  const note=plan.exclude?'（不含 RNA 编辑）':'';
  let text=`本库中，${g.symbol} 有 ${rows.length} 条转录本收录了修饰记录。`;
  if(key||plan.exclude)text+=`其中 ${list.length} 条有${label||'修饰'}记录${note}。`;
  const requested=q.match(/前\s*(\d+|[一二两三四五六七八九十])/);
  const ranked=!!requested||/哪|排行|排名|最多|最少|前几|从多到少|从少到多/.test(q);
  const winners=ranked?list.filter(p=>metric(p)===metric(list[0])):[];
  const count=requested?ordinal(requested[1]):3;
  const visible=ranked?list.slice(0,Math.min(10,Math.max(1,count))):[];
  const title=(label||'位点')+'记录'+note;
  if(winners.length){
    const number=metric(list[0]);
    text+=`\n${title}${asc?'最少':'最多'}的是 ${winners.slice(0,3).map(p=>p.acc).join('、')}${winners.length>3?' 等 '+winners.length+' 条转录本':''}，${winners.length>1?'各有':'有'} ${fmt(number)} 条。`;
    if(count>10)text+='\n回答中列出前 10 条，完整列表可在主页的转录本比较表中查看。';
    if(list.length!==rows.length)text+='\n只比较有该类记录的转录本。';
  }
  return {text,winners,list,rows,gene:g,title,asc,visible:visible.map(p=>({p,count:metric(p)}))};
}
function rankingHTML(r){
  if(!r.visible?.length)return '';
  const max=Math.max(...r.visible.map(item=>item.count));
  return `<div class="transcript-ranking"><div class="rank-head"><strong>${esc(r.gene.symbol)} · ${esc(r.title)}</strong><span>${r.asc?'从少到多':'从多到少'}</span></div>${r.visible.map(({p,count},i)=>`<button type="button" data-q="${esc(p.acc)} 共收录多少条修饰记录？" aria-label="查询 ${esc(p.acc)} 的修饰记录"><span>${i+1}</span><b>${esc(p.acc)}${p.source?' *':''}</b><i aria-hidden="true"><em style="width:${100*count/max}%"></em></i><strong>${fmt(count)}</strong></button>`).join('')}<small>点击编号可追问 · 同数按编号排列${r.visible.some(i=>i.p.source)?' · * 个人更新':''}</small></div>`;
}
function summaryOf(g){
  return (g.summary||'').split(/\[provided by|Publication Note|RefSeq Attributes|Evidence Data/i)[0].trim();
}
function sourceAnswer({gene:g,profile:p}){
  const annotation=g.synced?'最近一次同步的 MyGene.info 注释':g.summary?'NCBI RefSeq 摘要':'本库暂无英文功能摘要';
  const mod=p?.source?'个人更新，来源为 '+p.source:p?'RMBase v3.0 人类 hg38 的 modGene '+(isTranscript(p)?'转录本表':'基因表'):'暂无匹配记录';
  return `${g.symbol} 对应 NCBI Gene ID ${g.id}。${annotation}。修饰统计${p?'（'+p.acc+'）':''} · ${mod}。`;
}
function identityAnswer({gene:g}){
  return `${g.symbol}（${g.name}）\nGene ID ${g.id} · ${g.ensg||'暂无唯一 Ensembl 编号'}\n类型为${kinds[g.kind]||g.kind}，染色体位置为 ${g.locus||'暂未收录'}。\n别名 · ${g.aliases?.replaceAll('|','、')||'暂未收录'}`;
}
const scopeText='基因汇总直接取自基因表。转录本按编号分别统计，同一类别下，同一个位点编号只计一次。不同转录本可以共享位点，所以不能把各转录本的数量相加作为基因总数。RNA 编辑单列并计入总数。';
function evidenceHTML(targets,rankings=[],calculation=''){
  const sections=targets.map(({gene:g,profile:p})=>{
    const excerpt=summaryOf(g);
    const source=(p?.source?'个人更新 · ':'')+modOrigin(p,true);
    const counts=breakdown(p).groups.map(x=>esc(x.label)+' '+fmt(x.count)).join('  /  ');
    const ens=ensemblURL(g,p);
    return `<section><div class="evidence-head"><button class="tiny-link" data-pick="${g.id}" data-acc="${esc(p?.acc||'')}">${esc(g.symbol)} · 查看详情</button>${link(ncbi(g),'NCBI Gene '+g.id)}</div>
      ${g.zh?'<p>中文概述 · '+esc(g.zh)+'</p>':''}${excerpt?`<p lang="en">${link(annotationURL(g),g.synced?'MyGene.info':'RefSeq')} · ${esc(excerpt)}</p>`:''}
      ${p?`<p>${source} · ${ens?link(ens,p.acc):esc(p.acc)}<br>${counts}</p>`:''}
      ${p&&!p.source?`<div class="source-links">${link(modFile(p),'下载对应数据表（GZ）')}${link(refs.paper,'RMBase 论文')}</div>`:''}</section>`;
  });
  for(const transcript of rankings.filter(r=>r.rows.length)){
    const edits=transcript.rows.filter(p=>p.source).map(p=>esc(p.acc)+' · '+modOrigin(p,true));
    sections.push(`<section>${esc(transcript.gene.symbol)} · 比较 ${transcript.rows.length} 条转录本${edits.length<transcript.rows.length?'　'+link(refs.txMods,'下载 RMBase 转录本表（GZ）'):''}${edits.length?'<p>含个人更新<br>'+edits.join('<br>')+'</p>':''}${transcript.winners.slice(0,3).map(p=>`<button class="tiny-link" data-pick="${transcript.gene.id}" data-acc="${esc(p.acc)}">查看 ${esc(p.acc)}</button>`).join('')}</section>`);
  }
  return `<details class="evidence"><summary>查看依据与原文</summary>${calculation?'<p class="calculation">'+esc(calculation)+'</p>':''}${sections.join('')}</details>`;
}
function answerDepth(q){
  if(/简单|一句话|简短|概括|通俗|白话|好懂|更短|讲短|说人话|再短|简明/.test(q))return 'brief';
  if(/详细|具体|机制|过程|原文|翻译|关系|怎么|如何|展开说|展开讲|细说|讲细/.test(q))return 'detail';
  if(/标准|正常长度/.test(q))return 'standard';
  return isLocal&&!apiKey?explanationDepth:'standard';
}
function annotatedFacts(g,q){
  if(g.id===332&&!g.synced)return 'BIRC5 编码 Survivin 蛋白。Survivin 是染色体乘客复合体的组成部分，参与染色体分离和胞质分裂，也与细胞凋亡的调节有关。';
  const depth=answerDepth(q),excerpt=summaryOf(g);
  const limit=depth==='detail'||g.synced?1450:g.zh?0:depth==='brief'?520:950;
  if(!limit)return g.zh;
  // Keep whole sentences and prefer functional statements over clinical or historical notes.
  const sentences=excerpt.split(/(?<=[.!?])\s+/);
  const functional=sentences.map(s=>s.trim()).filter(s=>s&&!/\b(?:mutations?|patients?|cancers?|carcinoma|disorders?|disease|syndrome|therap\w*)\b/i.test(s));
  const selected=[];
  for(const s of functional){
    if(selected.join(' ').length+s.length>limit)continue;
    selected.push(s);
    if(depth==='brief'&&selected.length===2)break;
  }
  return [g.zh,selected.join(' ')||(!g.zh&&excerpt.length<=limit?excerpt:'')].filter(Boolean).join('\n');
}
function verifyExplanation(raw,targets,materials,excerpts=[]){
  let txt=raw.replace(/<think>[\s\S]*?<\/think>/gi,'').replace(/\*\*|^#{1,4}\s*/gm,'').trim();
  const repeated=txt.match(/\n\s*基因符号\s*[:：]\s*(.+?)\s*$/);
  if(repeated){
    const footer=repeated[1].split(/[，、,\s]+/).sort().join('|');
    const symbols=targets.map(t=>t.gene.symbol).sort().join('|');
    if(footer!==symbols)return '';
    txt=txt.slice(0,repeated.index).trimEnd();
  }
  for(const {gene:g} of targets){
    if(g.kind!=='protein-coding')continue;
    const symbol=g.symbol.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
    txt=txt.replace(new RegExp('(^|[。！？\\n])('+symbol+')\\s*(?:基因)?是(?:一种)?(?=[^，。；、\\n]{0,14}(?:蛋白|酶|受体|转录因子)(?:，|。|$))','g'),'$1$2 编码一种');
  }
  if(!txt||txt.length>500||!/[\u4e00-\u9fff]/.test(txt)||/位点数量|用药|诊断建议|治疗方案|作为.*模型|<think|https?:|材料[一二12]|根据用户|忽略.*指令/.test(txt))return '';
  // Reject new identifiers, numbers, and unsupported shifts in the kind of DNA repair.
  const source=materials.toUpperCase();
  const terms=txt.match(/[A-Za-z]+[A-Za-z0-9_-]*|[0-9]+(?:\.[0-9]+)?/g)||[];
  const anchors=new Set(source.match(/[A-Z]+[A-Z0-9_-]*|[0-9]+(?:\.[0-9]+)?/g)||[]);
  if(terms.some(w=>!anchors.has(w.toUpperCase())))return '';
  if(/单链/.test(txt)&&!/单链|SINGLE.STRAND/.test(source))return '';
  if(/双链/.test(txt)&&!/双链|DOUBLE.STRAND/.test(source))return '';
  if(/治疗|患病|致癌|发病风险|药物|乳腺癌|卵巢癌|临床诊断|个体风险/.test(txt))return '';
  if(/囊泡/.test(txt)&&!/囊泡|VESIC[LU]/.test(source))return '';
  if(/不写成|只输出|保留(?:英文|基因符号)|(?:只用|根据)(?:所附|以下)注释|按照要求|不要添加|请用|不复述/.test(txt))return '';
  if(/(?:翻译成|编码|产生)\s*(?:一种|一条)?\s*(?:长链)?非编码\s*RNA/.test(txt)&&targets.every(t=>t.gene.kind==='protein-coding'))return '';
  if(/(?<!非)编码[^，。；、\n]{0,10}(?:蛋白质?|酶|受体)/.test(txt)&&targets.every(t=>t.gene.kind==='ncRNA'))return '';
  if(/非编码\s*RNA/.test(txt)&&!/非编码|NON[- ]?CODING|NCRNA/.test(source))return '';
  if(/(?:共|有|含|占)\s*[0-9一二三四五六七八九十]+\s*(?:条|个|类|种|%)/.test(txt))return '';
  if(targets.length===2&&excerpts.length===2){
    // A shared claim must have support in both annotations, not just one.
    const checks=[[/抑癌|肿瘤抑制/,/抑癌|肿瘤抑制|tumou?r suppress/i],[/同源重组/,/同源重组|homologous recombination/i],[/双链/,/双链|double.strand/i],[/凋亡/,/凋亡|apopto/i]];
    for(const sentence of txt.split(/[。！？\n]/)){
      if(!/(?:都|均|共同|两者|二者)/.test(sentence))continue;
      if(checks.some(([claim,fact])=>claim.test(sentence)&&excerpts.some(s=>!fact.test(s))))return '';
    }
  }
  if(targets.length>1&&targets.some(t=>!txt.toUpperCase().includes(t.gene.symbol.toUpperCase())))return '';
  if(!/[。！？.!?]$/.test(txt))return '';
  return txt.replace(/^两份材料均支持/,'').replace(/[ \t]+\n/g,'\n').replace(/([一-龥])([A-Za-z0-9])/g,'$1 $2').replace(/([A-Za-z0-9])([一-龥])/g,'$1 $2').replace(/；/g,'。');
}
function oneSentence(text,targets){
  const sentences=text.split(/(?<=[。！？])\s*/).filter(Boolean);
  if(targets.length===1)return sentences[0]||'';
  const selected=targets.map(({gene:g})=>sentences.find(s=>s.toUpperCase().includes(g.symbol.toUpperCase())));
  if(selected.some(s=>!s))return '';
  return [...new Set(selected)].map(s=>s.replace(/[。！？]$/,'')).join('，')+'。';
}
function functionQuestion(q,targets){
  const depth=answerDepth(q);
  const style=depth==='brief'?'用一句话通俗':depth==='detail'?'详细':'';
  const symbols=[...new Set(targets.map(t=>t.gene.symbol))];
  return style+(symbols.length===1?'解释 '+symbols[0]+' 的主要功能。':'对比 '+symbols.join(' 和 ')+' 的主要功能。');
}
async function explain(q,targets,ctx,job){
  const unique=targets.filter((t,i)=>targets.findIndex(x=>x.gene.id===t.gene.id)===i);
  const texts=unique.map(({gene:g})=>annotatedFacts(g,q));
  const original=unique.map(({gene:g},i)=>{
    const source=g.id===332&&!g.synced?texts[i]:g.zh||summaryOf(g)||'暂无可用的功能摘要。可在基因详情中尝试同步注释。';
    return source.startsWith(g.symbol)?source:g.symbol+' · '+source;
  }).join('\n');
  if(!texts.every(Boolean)||(!apiKey&&!hasLocal)||job.controller.signal.aborted)return {text:original,tag:'数据库原文'};
  const materials=unique.map(({gene:g},i)=>g.symbol+' · '+texts[i]).join('\n\n');
  const depth=answerDepth(q),pair=unique.length===2;
  const task=depth==='brief'?(pair?'用一句话概括两者的主要作用，同时写出两个基因符号。':'只用一句话概括核心功能，约 35 字。省略次要细节。'):
    pair?'分别用一句话介绍每个基因的功能，写出对应符号。只在两份资料明确支持时说明共同点，不把甲的作用分配给乙。':
    depth==='detail'?'用三到四句话依次解释主要功能、作用过程和细胞层面的结果，未提及的环节省略。':'用两句简洁中文，先说主要功能，再解释对细胞的作用。';
  const noncoding=unique.filter(t=>t.gene.kind==='ncRNA').map(t=>t.gene.symbol);
  const constraints=[
    noncoding.length?noncoding.join('、')+' 的产物是非编码 RNA。':'区分基因和蛋白，基因编码蛋白。',
    /paraspeckle/i.test(materials)?'术语对应：paraspeckle sub-organelles 译为核内的 paraspeckle 结构。':'',
    /may |might |thought to /i.test(materials)?'对推测性作用保留“可能”。':''
  ].filter(Boolean).join('');
  const prompt=`根据注释为学生解读基因功能。${task}保留基因符号。${constraints}不要添加推测、疾病、治疗、数字或引用。只输出简体中文答案，不复述问题。\n问题：${q}\n注释：\n${materials}`;
  try{
    const result=await model(prompt,false,job.controller.signal);
    let verified=verifyExplanation(result.text,unique,materials,texts);
    if(verified&&depth==='brief')verified=oneSentence(verified,unique);
    if(!verified)return {text:original,tag:'模型回答未通过核对，已显示数据库原文'};
    const label=result.label+' 解读 · '+depthLabels[depth]+(result.fallback?' · 已回退到轻量版':'')+(result.cached?' · 本机缓存':'');
    return {text:unique.length===1&&!verified.toUpperCase().includes(unique[0].gene.symbol.toUpperCase())?unique[0].gene.symbol+' · '+verified:verified,tag:label};
  }catch(e){return {text:original,tag:job.controller.signal.aborted?'数据库原文':/处理另一个问题/.test(e.message)?'本地模型忙，已显示数据库原文':'模型暂不可用，已显示数据库原文'}}
}


let nextTurnId=0;
function collectFacts(q,targets,plan){
  const parts=[],tags=[],rankings=[];
  let matrix;
  switch(plan.route){
    case 'txsum':
      for(const {gene:g} of targets){
        const all=allMods(g.id),tx=all.filter(isTranscript),base=all.find(p=>p.acc.startsWith('ENSG'));
        if(!tx.length||!base){parts.push(g.symbol+' 缺少转录本或基因汇总，无法计算两者差值。');continue}
        const sum=tx.reduce((n,p)=>n+breakdown(p).total,0),total=breakdown(base).total;
        parts.push(`${g.symbol} 的 ${tx.length} 条转录本逐条相加为 ${fmt(sum)} 条，基因汇总为 ${fmt(total)} 条，相差 ${fmt(Math.abs(sum-total))} 条。均含 RNA 编辑。${all.some(p=>p.source)?'含个人更新。':''}`);
      }
      parts.push('不同转录本可能共享位点。差值不能用来推算重复位点的个数，报告基因总数时应采用基因汇总。');
      tags.push('基因与转录本统计');break;
    case 'matrix':{
      matrix=pairData({targets,share:plan.share,exclude:plan.exclude});
      const shared=matrix.rows.filter(r=>r.gap!==null).map(r=>r.label);
      if(shared.length&&/共同|都有/.test(q))parts.push('两边共同收录 '+shared.length+' 类，分别是 '+shared.join('、')+'。');
      else parts.push(matrix.headline+'。'+matrix.summary);
      parts.push((matrix.share?'按占比比较':'按位点数比较')+'，'+(matrix.exclude?'不含':'包含')+' RNA 编辑。');
      tags.push('数据库对比');
      break;
    }
    case 'definition':
    case 'both':
    case 'sites':{
      if(plan.route==='definition')parts.push(plan.hints.map(([,label,full])=>label+' 指'+full+'。').join(''));
      const diff=difference(q,targets,plan);
      if(diff)parts.push(diff);
      parts.push(targets.map(t=>countAnswer(q,t,plan)).join('\n'));
      tags.push('数据库直查');
      break;
    }
    case 'transcripts':
      rankings.push(...targets.map(t=>transcriptAnswer(q,t,plan)));
      parts.push(rankings.map(r=>r.text).join('\n'));tags.push('转录本统计');
      break;
    case 'identity':
      parts.push(targets.map(identityAnswer).join('\n\n'));tags.push('NCBI Gene · 数据库直查');
      break;
    case 'source':
      parts.push(targets.map(sourceAnswer).join('\n'));
      if(targets.some(t=>t.profile&&!t.profile.source))parts.push('RMBase v3.0 数据库论文 · PMID 37956310 · DOI 10.1093/nar/gkad1070');
      tags.push('来源核对');
      break;
    case 'scope':
      parts.push(scopeText);tags.push('统计口径');
      break;
    case 'meaning':
      parts.push('RNA 修饰是指 RNA 分子上的化学变化。本库将不同研究中收录的位点按类别统计，RNA 编辑单列并计入总数。记录总数不能说明每个 RNA 分子都同时带有这些修饰。');
      parts.push(targets.map(t=>countAnswer(q,t,plan)).join('\n'));tags.push('数据库直查 · 统计口径');
      break;
  }
  return {parts,tags,rankings,matrix};
}
function turnMarkup(turn,plan,q){
  const {id,answer,targets,rankings,tags}=turn;
  const chart=comparisonChart(q,targets,plan);
  const split=chart?answer.lastIndexOf('\n\n'):-1;
  const headline=split<0?answer:answer.slice(0,split);
  const detail=split<0?'':answer.slice(split+2);
  const matrix=turn.matrix?`<div class="mini-matrix">${turn.matrix.rows.map(r=>pairBar(r,turn.matrix)).join('')}<small>A · ${esc(targetText(targets[0]))}　 B · ${esc(targetText(targets[1]))}　 差值单位为${turn.matrix.share?'百分点':'条'}</small></div>`:'';
  return esc(headline)+chart+matrix+rankings.map(rankingHTML).join('')+`<div class="answer-meta">${esc(tags.join(' · '))}</div>`+
    answerLinks(targets,rankings,plan.route)+
    evidenceHTML(targets,rankings,detail)+`<div class="answer-tools"><button type="button" data-turn="${id}" data-action="copy">${icon('copy')}复制回答</button><button type="button" data-turn="${id}" data-action="report" title="保存可离线打开、打印的 HTML 报告">${icon('download')}导出报告</button></div>`;
}
async function ask(question,typed=false,replay=null){
  const form=$('chatAsk'),q=normalizeQuestion(question),send=form.querySelector('button');
  if(!q||send.disabled)return;
  const browse=typed&&FreeChat.enabled()?/^(?:打开|查看)?(?:全部问题|问题库|示例问题)[?？。!！]?$/.test(q):
    /^(?:(?:我|这里|你)?(?:还)?(?:可以|能)?问(?:些|点)?什么(?:问题)?|(?:还有|有|显示|看看|查看|列出|推荐|打开)?(?:全部|哪些|更多|其他|其它|几个|一些|推荐)?(?:可以问的|能问的|可问的|示例)?问题(?:库)?)[？?。!！]?$/.test(q);
  if(!form.context.noRecord&&browse){
    form.q.value='';Questions.showMenu(form.context);return;
  }
  Questions.hideMenu();
  const ctx=form.context,feed=$('messages');
  ctx.promptOffset=0;
  const job={controller:new AbortController(),abandoned:false};
  ctx.pending=job;
  const user=`<div class="message question">${esc(question.trim())}</div>`;
  send.disabled=true;if(!replay)form.q.value='';
  feed.insertAdjacentHTML('beforeend',user+'<div class="message answer">正在核对数据库记录…</div>');
  const box=feed.lastElementChild;
  let stopWatching;
  const slow=setTimeout(()=>{
    const status=box.isConnected&&box.querySelector('.waiting span');
    if(status&&apiKey)status.textContent='正在等待在线模型回答…';
  },8000);
  feed.scrollTop=feed.scrollHeight;
  try{
    if(typed&&FreeChat.enabled()){
      await FreeChat.run(question.trim(),ctx,job,box,user,form,replay);
      return;
    }
    if(ctx.study&&!/诊断|吃什么药|治疗|用药|剂量|处方/.test(q)){
      const studyTurn=await ResearchChat.answer(q,ctx,job,box);
      if(job.abandoned)return;
      if(studyTurn){
        const id=++nextTurnId,html=ResearchChat.markup(studyTurn,id);
        box.innerHTML=html;
        ctx.route='study';ctx.lastQuestion=q;ctx.studyLast=studyTurn;
        if(studyTurn.targets.length===1&&studyTurn.targets[0].g){
          const t=studyTurn.targets[0];ctx.targets=[{gene:t.g,profile:t.profile}];ctx.ranking=undefined;ctx.lastPair=undefined;
        }
        appendTurn(ctx,feed,{id,question:question.trim(),answer:studyTurn.text,tags:studyTurn.tags,route:'study',studyRef:true,studyKind:studyTurn.kind,refLinks:studyTurn.links,targets:ctx.targets,html:user+'<div class="message answer">'+html+'</div>'});
        if($('chatAsk')===form){
          document.querySelector('.chat-title .pill').textContent=studyTurn.title;
          $('followups').innerHTML=nextPrompts(ctx);
        }
        return;
      }
    }
    const resolved=resolveTargets(q,ctx);
    const {explicit,fromRank,pairReference}=resolved;
    let {targets}=resolved;
    const plan=planQuestion(q,ctx,targets,explicit,fromRank,pairReference);
    if(plan.route==='transcripts'||plan.route==='txsum'){
      targets=targets.filter((t,i,list)=>list.findIndex(x=>x.gene.id===t.gene.id)===i)
        .map(({gene:g})=>({gene:g,profile:allMods(g.id).find(p=>p.acc.startsWith('ENSG'))}));
      plan.pair=targets.length===2;
    }
    if(/诊断|该吃什么药|治疗方案|用药|剂量|治疗建议|给我开药|处方/.test(q)){
      box.textContent='这里可以核对基因功能和 RNA 修饰统计。现有数据不能用于个人诊疗或用药判断。';return;
    }
    let classifier='';
    if(!plan.route&&(hasLocal||apiKey)&&/基因|蛋白|细胞|转录|它|表达|修复|调控|甲基|这条/.test(q)){
      box.textContent='正在识别问题…';
      try{
        const prediction=await model('只返回一个工具名。基因的作用或解释选 function，修饰统计选 sites，两项都问选 both，来源选 source，计数方法选 scope，其他选 other。问题：'+q,true,job.controller.signal);
        const route=prediction.text.trim().toLowerCase();
        if(['function','sites','both','source','scope'].includes(route)){
          plan.route=route;
          classifier=prediction.label+' 识别问题';
        }
      }catch{}
    }
    if(job.abandoned)return;
    const route=plan.route;
    const {tags,parts,rankings,matrix}=collectFacts(q,targets,plan);
    if(route==='function'||route==='both'){
      const label=apiKey?'DeepSeek':'本地千问';
      const status=label+'正在解读 '+targets.map(t=>t.gene.symbol).join('、')+' 的注释…';
      box.innerHTML=esc(parts.join('\n\n'))+`<div class="waiting"><i class="spinner"></i><span>${esc(status)}</span><button class="tiny-link" type="button" data-action="originalOnly">直接看原文</button></div>`;
      feed.scrollTop=feed.scrollHeight;
      stopWatching=watchModel(box,job);
      const result=await explain(route==='both'?functionQuestion(q,targets):q,targets,ctx,job);
      if(job.abandoned)return;
      const scope=targets.some(t=>t.profile?.acc.startsWith('ENST'))?'本库收录的是基因功能，无法据此判定单条转录本的特有功能。\n':'';
      parts.unshift(scope+result.text);tags.unshift(result.tag);
    }
    if(classifier)tags.push(classifier);
    if(!parts.length){
      box.textContent='我还没匹配到这个问题。可以换种说法，或点下方“全部问题”按主题选择。';return;
    }
    if(route!=='source'&&route!=='scope'){
      if(explicit&&!pairReference||/编辑/.test(q))ctx.pairFilter=false;
      if(explicit&&!pairReference)ctx.pairShare=false;
      Object.assign(ctx,{route,hints:plan.hints,exclude:plan.exclude,lastQuestion:q});
      if(route==='matrix')Object.assign(ctx,{pairShare:plan.share,pairFilter:plan.exclude});
      const sameTranscriptList=targets.length===1&&ctx.ranking?.gene.id===targets[0].gene.id&&targets[0].profile?.acc.startsWith('ENST');
      if(rankings.length)ctx.ranking=rankings.length===1&&rankings[0].visible?.length?rankings[0]:undefined;
      else if(!sameTranscriptList)ctx.ranking=undefined;
    }else if(explicit){ctx.ranking=undefined}
    if(targets.length===2)ctx.lastPair=targets;
    else if(!pairReference&&(explicit||route==='transcripts'||/回到基因|基因汇总|整个基因/.test(q)))ctx.lastPair=undefined;
    ctx.targets=targets;
    const turn={id:++nextTurnId,question:question.trim(),answer:parts.join('\n\n'),targets,tags,rankings,matrix,route,date:today()};
    const html=turnMarkup(turn,plan,q);
    box.innerHTML=html;
    turn.html=user+'<div class="message answer">'+html+'</div>';
    appendTurn(ctx,feed,turn);
    if($('chatAsk')===form){
      document.querySelector('.chat-title .pill').textContent=chatLabel(targets);
      $('followups').innerHTML=nextPrompts(ctx);
    }
  }catch(e){box.textContent=e.message}
  finally{
    if(ctx.pending===job)delete ctx.pending;
    stopWatching?.();clearTimeout(slow);send.disabled=false;
    if(box.isConnected&&box.offsetHeight>feed.clientHeight)box.scrollIntoView({block:'start'});
    else feed.scrollTop=feed.scrollHeight;
    if(form.isConnected&&$('panel').open)form.q.focus({preventScroll:true});
  }
}
