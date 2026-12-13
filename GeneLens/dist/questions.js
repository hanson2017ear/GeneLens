// Suggestions open a database calculation. Local free text is handled by FreeChat.
const Questions=(()=>{
  const basic='基因功能',rna='RNA 修饰',tx='转录本',compare='对比';
  const expression='表达变化',samples='样本与分组',protein='编号与蛋白',papers='论文与结论';
  function catalog(ctx){
    const items=[];
    const add=(topic,label,q)=>items.push({topic,label,q});
    const [a,b]=ctx.targets,g=a.gene,scope=a.profile;
    const study=ctx.study,t=study?.results.find(x=>x.g?.id===g.id);
    const paired=!!b,same=g.id===b?.gene.id;
    const mods=allMods(g.id),hasTx=mods.some(isTranscript);
    if(study&&t&&!paired){
      const n=t.rows.length;
      if(n){
        add(expression,'各组均值','各组表达均值和相对对照的差值是多少？');
        if(n>1){
          add(expression,'逐条看方向','各条表达记录的变化方向一致吗？');
          add(expression,'为什么分开看','同一基因的多条表达记录为什么不能直接合并？');
          for(let i=0;i<Math.min(n,3);i++)add(expression,'第'+(i+1)+'条记录','第'+(i+1)+'条表达记录在各组怎么变？');
        }
        if(study.cohort.names.length>2)add(expression,'处理组互比','第二个处理组和第一个处理组相比，表达均值差多少？');
        add(expression,'差值怎么算','用第一条表达记录演示均值差怎么算？');
        add(expression,'变化最大','当前选择中，哪些记录的表达变化最大？');
        add(expression,'升幅最大','当前选择中，哪些表达记录升幅最大？');
        add(expression,'降幅最大','当前选择中，哪些表达记录降幅最大？');
        add(samples,'样本分组','本次比较分了几组，各组有几个样本？');
        add(samples,'原始读数','逐组列出每个样本的表达原值。');
        add(samples,'中位数','各组表达值的中位数是多少？');
        add(samples,'最高与最低','哪些样本的表达值最高和最低？');
        add(samples,'组内波动','各组的样本标准差是多少，哪一组波动最大？');
        add(samples,'取值范围','各组表达值的取值范围有多大？');
        if(!study.custom)add(samples,'质控线索','哪些样本值得留意，能直接剔除吗？');
        add(papers,'写研究结论','把当前结果写成一段简洁的研究结论。');
        add(papers,'统计显著吗','均值有差异就代表统计显著吗？');
        add(papers,'判断因果','这个表达结果能证明因果关系吗？');
        add(papers,'修饰与表达','能从这组表达变化推断 RNA 修饰水平吗？');
        add(papers,'追溯原表','这张表达表的原始数据和注释来自哪里？');
      }else add(expression,'缺少表达值','没有匹配的表达记录，代表不表达吗？');
      if(study.results.length>1){
        add(expression,'哪些有数据','选中的基因哪些有表达记录，哪些没匹配？');
        add(expression,'变化方向分组','选中的基因按表达变化方向能分成几类？');
        add(expression,'修饰记录排名','选中的基因按 RNA 修饰总数怎么排名？');
      }
      if(t.ref.length)add(protein,'编号对应','RefSeq 转录本和蛋白编号怎样对应？');
      add(protein,'审阅蛋白','有几个 UniProt 审阅蛋白，各有多长？');
      if(t.proteins.length){
        add(protein,'结构域坐标','蛋白结构域和重复区分别在哪些区间？');
        add(protein,'实验结构','能查到哪些 PDB 实验结构？');
        add(protein,'预测与实验','AlphaFold 预测和实验结构该怎样区分？');
      }
      add(papers,'检索式','怎么在 PubMed 检索这个基因的论文？');
      if(t.g.id===332)add(papers,'细胞分裂证据','哪篇论文支持 BIRC5 与细胞分裂有关？');
      if(study.included.some(p=>p.gid===g.id))add(papers,'已选论文','我选入了哪几篇论文？');
    }
    if(paired){
      add(compare,'共同修饰','两边共同收录哪些修饰类别？');
      add(compare,'总数差值','两者的总位点数差多少条？');
      add(compare,'数量差异','哪类修饰的位点数差异最大？');
      add(compare,'占比差异','哪类修饰的占比差异最大？');
      add(compare,'排除编辑','排除 RNA 编辑后哪类修饰的占比差异最大？');
      add(compare,'只看 A','A 组有多少条修饰记录？');
      add(compare,'只看 B','B 组有多少条修饰记录？');
      if(!same)add(compare,'功能对比','两者的功能有什么区别？');
    }else{
      if(ctx.lastPair)add(compare,'回到对比','回到对比，哪类修饰的位点数差异最大？');
      add(basic,'一句话功能','用一句话概括基因的功能。');
      add(basic,'详细解读','详细讲讲这个基因的功能。');
      add(basic,'功能与修饰','生成一份功能与修饰小结。');
    }
    add(basic,'基因档案','基因全名、别名和染色体位置是什么？');
    add(basic,'注释来源','基因注释和 RNA 修饰的数据来源是什么？');
    add(rna,'修饰分布','有哪些 RNA 修饰，共多少条位点记录？');
    add(rna,'理解位点数','同一个 RNA 分子上都有这些修饰吗？');
    if([scope,b?.profile].some(p=>p?.editing))add(rna,'不含编辑','去掉 RNA 编辑后还剩多少条位点记录？');
    if(!paired&&breakdown(scope).groups.length>1)add(rna,'最少的类别','已收录的修饰中哪类位点最少？');
    for(const [key,label] of types){
      if(!scope?.[key]&&!b?.profile?.[key])continue;
      const name=key==='other'?'其他修饰':label.normalize('NFKC');
      if(paired){
        add(compare,name+' 数量','两者的 '+name+' 位点数差多少？');
        add(compare,name+' 占比','两者的 '+name+' 占比差多少？');
      }else{
        add(rna,name+' 占比',name+' 有多少条记录，占比是多少？');
        add(rna,name+' 含义',name+' 是什么意思？');
        if(key!=='editing'&&scope.editing)add(rna,name+' 净占比','去掉 RNA 编辑后 '+name+' 占比是多少？');
      }
    }
    add(tx,'统计口径','可以把各转录本的位点数相加吗？');
    if(hasTx||paired){
      add(tx,'转录本数量','有几条转录本收录了修饰记录？');
      add(tx,'前五名','按总位点数列出排名前五的转录本。');
      add(tx,'记录最少','哪条转录本的修饰位点最少？');
      if(!paired){
        add(tx,'转录本合计','所有转录本的修饰记录合计与基因汇总相差多少？');
        if(mods.some(p=>isTranscript(p)&&p.m6a))add(tx,'m6A 排名','哪条转录本的 m6A 位点最多？');
        if(isTranscript(scope)){
          add(tx,'与基因比较','这条转录本的总位点数与基因汇总相比差多少？');
          add(tx,'基因汇总','回到基因汇总，总共有多少条位点？');
        }
        if(ctx.ranking?.visible?.length){
          add(tx,'看榜首','第一条转录本有多少个修饰位点？');
          if(ctx.ranking.visible.length>1)add(tx,'对比前两条','比较第一条和第二条的总位点数。');
        }
      }
    }
    return items;
  }

  // Rotate through unasked questions first. Keep follow-ups close to the last subject.
  function quick(ctx){
    const items=catalog(ctx);
    const latest=ctx.turns.at(-1)?.question;
    const topic=items.find(x=>x.q===latest)?.topic;
    const order=ctx.route==='transcripts'&&ctx.ranking?.visible?.length?['看榜首','对比前两条','转录本合计']:
      ctx.route==='study'?({changes:['中位数','逐条看方向','统计显著吗'],rank:['变化方向分组','逐条看方向','组内波动'],summary:['判断因果','追溯原表','细胞分裂证据']}[ctx.studyLast.kind]||[]):
      ctx.route==='function'?['功能与修饰','基因档案','注释来源']:
      ctx.route==='matrix'?['数量差异','占比差异','共同修饰']:
      ctx.route==='sites'||ctx.route==='both'?['前五名','理解位点数','不含编辑']:
      ctx.targets.length===2?['数量差异','共同修饰','功能对比']:
      ctx.study?['各组均值','为什么分开看','写研究结论','审阅蛋白']:
      ['一句话功能','修饰分布','前五名'];
    const asked=new Set(ctx.turns.map(t=>t.question));
    const score=x=>(asked.has(x.q)?100:0)+(order.includes(x.label)?order.indexOf(x.label):x.topic===topic?10:20);
    const sorted=items.slice().sort((a,b)=>score(a)-score(b));
    const offset=ctx.promptOffset||0;
    const show=sorted.slice(offset,offset+3);
    if(show.length<3)show.push(...sorted.slice(0,3-show.length));
    return `<div class="q-tools"><button data-browse type="button" aria-controls="questionMenu">${icon('list')}全部问题 · ${items.length}</button><button type="button" data-rotate>${icon('refresh')}换一批</button></div>`+
      show.map(x=>`<button type="button" title="${esc(x.q)}" data-q="${esc(x.q)}">${esc(x.label)}</button>`).join('');
  }
  function showMenu(ctx){
    const items=catalog(ctx),topics=[...new Set(items.map(x=>x.topic))];
    const menu=$('questionMenu');
    menu.innerHTML=`<div class="q-top"><button class="plain" type="button" id="questionBack">← 返回对话</button><strong>全部问题 · ${items.length}</strong></div>
      <label class="q-search">${icon('search')}<input id="questionFilter" type="search" autocomplete="off" aria-label="搜索问题" placeholder="搜索问题，如 m6A、转录本" maxlength="80"></label>
      <div class="q-tabs">${['全部',...topics].map((x,i)=>`<button type="button" data-topic="${esc(x)}" aria-pressed="${!i}">${esc(x)}</button>`).join('')}</div>
      <div id="questionList"></div>`;
    $('messages').hidden=true;$('followups').hidden=true;menu.hidden=false;
    const input=$('questionFilter'),list=$('questionList'),tabs=menu.querySelectorAll('[data-topic]');
    const clean=v=>normalizeQuestion(v).replace(/\s/g,'').toLowerCase();
    let active='全部';
    function display(){
      const shown=items.filter(x=>(active==='全部'||x.topic===active)&&clean(x.q+x.topic+x.label).includes(clean(input.value)));
      list.innerHTML=shown.map(x=>`<button type="button" data-q="${esc(x.q)}"><small>${esc(x.topic)}</small><span>${esc(x.q)}</span><b aria-hidden="true">↗</b></button>`).join('')||'<p>没有匹配的问题。试试其他关键词，或在下方直接提问。</p>';
      list.scrollTop=0;
    }
    input.oninput=display;
    $('questionBack').onclick=()=>{hideMenu();$('followups').querySelector('[data-browse]').focus()};
    menu.querySelector('.q-tabs').onclick=e=>{
      const btn=e.target.closest('[data-topic]');if(!btn)return;
      active=btn.dataset.topic;
      tabs.forEach(b=>b.setAttribute('aria-pressed',String(btn===b)));
      display();
    };
    display();
  }
  function hideMenu(){
    const menu=$('questionMenu');
    if(!menu||menu.hidden!==false)return;
    menu.hidden=true;menu.innerHTML='';$('messages').hidden=false;$('followups').hidden=false;
  }
  function bind(ctx){
    $('followups').onclick=e=>{
      if(ctx.pending)return;
      if(e.target.closest('[data-browse]'))showMenu(ctx);
      if(e.target.closest('[data-rotate]')){
        const n=catalog(ctx).length;
        ctx.promptOffset=((ctx.promptOffset||0)+3)%n;
        $('followups').innerHTML=quick(ctx);
      }
    };
  }
  return {catalog,quick,showMenu,hideMenu,bind};
})();
