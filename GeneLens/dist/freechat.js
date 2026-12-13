'use strict';
// Free text always goes to local Qwen. Lookup rules only choose optional references.
const FreeChat=(()=>{
  let available=false;
  const enabled=()=>available&&isLocal&&hasLocal&&!apiKey;
  const setup=status=>{available=status.freeChat===true};
  const isMessage=q=>/[?？！!。]|[\u4e00-\u9fff]/u.test(q)||/^\s*[\d(][\s()\d.]*[+*/×÷=][+\-*/×÷=()\d.\s]*$/.test(q)||
    /^(please|give|help|summarize|explain|write|why|what|which|how|can|tell|translate|compare|hello|hi|when|could|is|list|do|make|show|describe)\b/i.test(q.trim())||
    /\b[a-z]{3,}\s+[a-z]{3,}\s+[a-z]{2,}\b/.test(q);
  const clip=(s,n)=>s.length>n?s.slice(0,n-1).trimEnd()+'…':s;
  const skip=/^(?:RNA|DNA|MRNA|NCRNA|TRNA|RRNA|SIRNA|LNCRNA|NCBI|REFSEQ|UNIPROT|GENE|ID|GEO|HUVEC|GSE\d+|GPL\d+|GSM\d+|SIYAP|PDB|PMID|DOI|PUBMED|RMBASE|QWEN\d*|GPT\d*|CHATGPT|M[1567][ACG]|NM|LOG2FC|HG38|GRCH38|BIR|CPC|PCR|ATP|GO|AI|HTML|CSV|TSV|PDF|VS|AND|OR|THE|CAN|WHEN|IS|A|B|I|IT|MY|US|AS|OF|TO|IN|AT|ON|FOR|NO|NOT|YES|OK|WHY|HOW|WHAT|THAT|WITH|IF|R|STDEV|SD|CI)$/i;
  const studyKinds=new Set(['design','values','extremes','median','sd','range','between','calculation','changes','conflict','direction','rank','quality','coverage','directions','missing','limits','significance','relation','modrank','structure','features','protein','prediction','pdb','refseq','literature','selectedPapers','search','source']);
  const newTopic=/换(?:个|一个|一下)?(?:话题|主题)|另外一个问题|另起话题|忘掉前面|重新开始|不谈(?:基因|这个)|new topic|change the subject/i;
  const follows=/刚才|刚刚|上一|上面|前面|前文|同样|同上|延续|再来|换成|换个例子|接着|继续|按照刚|照刚|改成|简短点|再短|重写|改写|再解释|没看懂|说人话|前者|后者|the previous|above|make it|rephrase|rewrite|that one/i;
  const geneHint=/基因|蛋白|转录|染色体|修饰|表达量|位点|\b(?:m[1567][acg]|[a-z]{0,4}rna|dna|ucsc|ensembl|genes?|isoforms?|mutations?|transcripts?|proteins?|uniprot|refseq)\b/i;
  const accession=/^(?:ENS[GT]\d+|N[MRP]_\d+|[OPQ]\d[A-Z0-9]{3}\d)(?:\.\d+)?$/;
  const dataHint=/这(?:组|份|些|张|两条|几条|个|批)?(?:表|数据|记录|结果|资料|基因|探针|实验|研究|样本|论文|文章|文献)|本(?:页|表|库|实验|研究)|表格里|导入表|我(?:上传|导入)的|原始数据|对照组|处理组|各组(?:数据|均值|表达)|第[一二三四五六七八九十0-9]+条(?:记录|探针|表达|转录本)|GSM\d|GSE\d|siYAP|HUVEC|选中|选入|勾选|研究台|当前(?:页面|表|数据|结果|样本|基因)|页面上|数据里|我的数据|these (?:numbers|results|data)|this (?:table|gene|study|dataset)/i;
  const generalTask=/翻译|翻成|润色|译文|改写下列|下[面列]这[段句]|(?:编辑|修饰)(?:一下|下|这|一段|文章|文字|文案|句子)|translate|proofread/i;
  const statHint=/平均|均值|中位|标准差|极差|mean\b|median|standard deviation/i;
  const counting=/几[类种个处条]|多少|总[数计共量]|位点数|收录|各类|每种|各有|记录|分布|占比|比例|相差|最多|最少|排名|差值|排行|前[几一二两三四五六七八九十\d]|how many|count|percentage|most|fewest/i;
  const sameQuestion=/^(?:那么?|换成|换做|换作|再看|再来|如果是|还有|那如果是)?\s*(?:[A-Za-z][A-Za-z0-9_.-]*|它|这个|那个)\s*(?:的呢|呢|又如何|怎么样|也一样吗|也是吗)[?？。!！]?$/i;
  const quotedTask=q=>generalTask.test(q)&&(/["“「『]|[:：\n]/.test(q)||!dataHint.test(q));
  const marker=(q,match)=>/(?:gene\s*id|基因编号|基因\s*id)\s*[:：]?\s*$/i.test(q.slice(0,match.index));
  function mentionTokens(q){
    const words=new Map();
    for(const match of q.matchAll(/[A-Za-z][A-Za-z\d_-]*(?:\.\d+)?|\d+/g)){
      if(words.size>=12)break;
      const word=match[0].replace(/-+$/,''),key=word.toUpperCase();
      if(/^\d+$/.test(key)){
        if(marker(q,match))words.set(key,true);
        continue;
      }
      if(skip.test(key)||key==='GENELENS'||key.length<2||key.length>45)continue;
      const code=/\d/.test(key);
      // Ordinary words in an English sentence must not become gene aliases.
      if(!code&&word!==key&&!geneHint.test(q)&&!/^(?:egfr|myc|survivin)$/i.test(word))continue;
      if(!code&&word!==key&&/[a-zA-Z]\s/.test(q)&&!/(?:egfr|myc|survivin)/i.test(word))continue;
      words.set(key,code||geneHint.test(q));
    }
    return [...words];
  }
  function target(g,access){
    const mods=allMods(g.id);
    return {gene:g,profile:access?mods.find(m=>m.acc===access):mods.find(m=>m.acc.startsWith('ENSG'))};
  }
  function identify(q,ctx){
    const matches=[],issues=[];
    for(const [raw,strict] of mentionTokens(q)){
      const hit=Study.resolveForChat(raw);
      if(hit.g){
        const t=target(hit.g,hit.g.acc);
        if(!matches.some(x=>x.gene.id===t.gene.id&&x.profile?.acc===t.profile?.acc))matches.push(t);
      }else if(strict&&(accession.test(raw)||geneHint.test(q)||/^\d+$/.test(raw))){
        issues.push(raw+' · '+hit.issue);
      }
      if(matches.length>=6)break;
    }
    if(matches.length===1&&ctx.targets.length===1&&matches[0].gene.id!==ctx.targets[0].gene.id&&
      /它[和跟与]|[跟和与]它|对比一下|(?:与|跟|和)刚才|相比|compare (?:it|this) (?:and|with)/i.test(q))matches.unshift(ctx.targets[0]);
    return {matches,issues};
  }
  function summaryStats(values){
    const sorted=values.slice().sort((a,b)=>a-b),n=sorted.length;
    const mean=sorted.reduce((s,x)=>s+x,0)/n;
    const median=(sorted[(n-1)>>1]+sorted[n>>1])/2;
    const sd=Math.sqrt(sorted.reduce((s,x)=>s+(x-mean)**2,0)/(n-1));
    const nstr=x=>String(+x.toPrecision(10));
    return '均值 '+nstr(mean)+'，中位数 '+nstr(median)+'，样本标准差 '+nstr(sd)+'，极差 '+nstr(sorted.at(-1)-sorted[0]);
  }
  function numericFacts(q,prior){
    if(!statHint.test(q)&&!(prior&&follows.test(q)))return '';
    const list=q.match(/(?<![\w.])[+-]?\d+(?:\.\d+)?(?:\s*(?:[,，、;；]|\s+)\s*[+-]?\d+(?:\.\d+)?)+(?![\w.])/g);
    if(list){
      return list.slice(0,3).map(series=>{
        const values=series.split(/[,，、;；\s]+/).filter(Boolean).map(Number);
        if(values.length<2||values.length>100||!values.every(v=>Number.isFinite(v)&&Math.abs(v)<1e14))return '';
        return '输入数列 '+clip(series,180)+'。'+summaryStats(values)+'。';
      }).filter(Boolean).join('\n');
    }
    if(!/举例|例子|打比方|比喻|比方|例说明|成绩|房租|举个|example|換成|换成/.test(q))return '';
    if(prior&&!statHint.test(q)&&!/租|成绩|价格|分数|零花钱|收入|工资|薪水|年龄/.test(q))return '';
    if(!prior&&!/中位|median/i.test(q)||/[一二两四五六七八九十124-9]\s*(?:名|个|位|人)/.test(q))return '';
    const step=/租|收入|薪水|工资/.test(q)?500:10;
    const before=[6,7,8].map(v=>v*step),after=[2,7,8].map(v=>v*step);
    const describe=x=>x.join('、')+'，均值 '+Number((x.reduce((sum,v)=>sum+v,0)/x.length).toFixed(2))+'，中位数 '+x[1]+'。';
    return '虚构的计算示例。原始数据从小到大为 '+describe(before)+'仅最小值变小，排序变为 '+describe(after)+'这个例子中中间值不变。';
  }
  function prepareHistory(ctx,question,ref){
    if(newTopic.test(question)||quotedTask(question)&&!follows.test(question)&&/["“「『]|[:：\n]/.test(question))return [];
    const start=ctx.turns.findLastIndex(t=>t.resetHistory&&!t.failed);
    const sameBlock=ctx.turns.slice(Math.max(start,0)).filter(t=>t.question&&t.answer&&!t.failed);
    // A newly named record is a change of subject unless the user links it to previous turns.
    if(ref.named&&!follows.test(question)&&!sameQuestion.test(question)&&!/(比较|对比|相比|和它|与它)/.test(question)){
      const last=sameBlock.at(-1);
      const ids=new Set(ref.targets.map(t=>t.gene.id));
      if(!last?.targets?.some(t=>ids.has(t.gene.id)))return [];
    }
    const parents=sameBlock[0]?.parents||[];
    return [...parents,...sameBlock.slice(-6).map(asPair)].slice(-6);
  }
  function asPair(t){
    return {question:clip(t.question,1100),answer:t.answer.length>1450?'…'+t.answer.slice(-1449):t.answer};
  }
  function empty(){return {text:'',links:[],targets:[],bucket:'general'}}
  // Keep category counts, total site counts and individual modification counts distinct.
  function countReference(q,targets,plan){
    if(targets.length!==1||!['sites','both'].includes(plan.route)||plan.hints.length)return null;
    const t=targets[0],{total,groups}=measured(t.profile,plan);
    if(!total)return null;
    const names=groups.map(g=>g.label).join('、');
    const name=scopeName(t)+(plan.exclude?'（不含 RNA 编辑）':'');
    const categories=/(?:几|多少)[种类]|类别数|有哪[些几]种|types? of|how many kinds/i.test(q);
    const sites=/位点|几条|多少条|几处|记录数|总数|sites?/i.test(q);
    const summary=name+'收录 '+groups.length+' 类修饰，共 '+fmt(total)+' 条位点记录。';
    let focus='';
    if(!/最多|最少|分别|各有|每[种类]|各[种类]|分布|分类|比例|占比/.test(q)){
      if(categories&&!sites)focus=name+'收录的修饰类别数为 '+groups.length+' 种，分别为 '+names+'。';
      if(sites&&!categories)focus=name+'的位点记录总数为 '+fmt(total)+' 条。';
      if(categories&&sites)focus=summary+'类别为 '+names+'。';
    }
    return {focus,types:groups.length,total};
  }
  function disagrees(answer,count){
    if(!count)return false;
    const text=normalizeQuestion(answer).replace(/[\s*,]/g,'');
    const categories=text.match(/(?:收录|包括|共有?|有|涉及|包含|共计|分为)(\d+)(?:种|类)(?:不同)?(?:的)?(?:RNA)?修饰/i);
    const total=text.match(/(?:共计?|总计|总数为?|合计)(?:有|收录)?(\d+)(?:条|个)(?:RNA)?(?:修饰)?位点(?:记录)?/i);
    return !!(categories&&Number(categories[1])!==count.types||total&&Number(total[1])!==count.total);
  }
  function collectMods(q,ctx,targets,explicit){
    const plan=planQuestion(q,ctx,targets,explicit);
    if(plan.route==='source'&&counting.test(q))plan.route='sites';
    if(!['sites','definition','txsum','transcripts','matrix','meaning','scope','source','both'].includes(plan.route))plan.route='sites';
    if(plan.route==='transcripts'&&plan.hints.length>1)plan.hints=[];
    if(plan.route==='matrix'&&targets.length!==2)plan.route='sites';
    const {parts,rankings,matrix}=collectFacts(q,targets,plan);
    const lines=parts.slice();
    for(const r of rankings){
      if(r.visible?.length)lines.push(r.visible.map(({p,count},i)=>'第'+(i+1)+'条 '+p.acc+' '+count+' 条').join('，'));
    }
    if(matrix)lines.push(matrix.rows.filter(r=>r.gap!==null).map(r=>r.label+' 差值 '+r.gap+(plan.share?' 个百分点':' 条')).join('，'));
    return {text:lines.join('\n'),links:sourceList(targets,rankings,plan.route),ranking:rankings.length===1?rankings[0]:null,plan};
  }
  async function references(question,ctx){
    const q=normalizeQuestion(question);
    const blank=empty(),previous=ctx.turns.findLast(t=>!t.failed);
    if(quotedTask(q))return blank;
    const calc=numericFacts(q,previous?.bucket==='numbers'&&!newTopic.test(q));
    if(calc&&!geneHint.test(q)&&(!dataHint.test(q)||calc.startsWith('输入数列')))return {...blank,text:calc,bucket:'numbers'};
    if(ctx.pageFree||ctx.noRecord)return blank;
    const datasets=q.toUpperCase().match(/\bGSE\d+\b/g)||[];
    const unavailable=datasets.filter(id=>id!=='GSE61989');
    if(unavailable.length)return {...blank,bucket:'miss',named:true,
      text:'本地只内置 GSE61989。没有加载 '+unavailable.join('、')+' 的记录，无法从本库核对其数据。'};
    if(/(?:GeneLens|这个网页|这个网站|这个软件|这个工具|研究台).*(?:能做|有什么用|有啥用|能干|怎么用|用来|功能|怎么操作)|(?:怎么用|如何使用|介绍一下)\s*(?:GeneLens|研究台)/i.test(q)&&!geneHint.test(q)){
      return {...blank,bucket:'help',text:'GeneLens 是本机的人类基因研究工具。研究台可输入基因或导入自己的表达表，对比表达记录，选入文献并导出报告。基因查询页可看功能、转录本和 RNA 修饰记录，基因对比页可比较两条记录。用户可以直接向本地千问提问或使用数据库快捷查询。检索论文和更新注释需由用户主动点击并联网。'};
    }
    if(/(?:NM_|NR_|NP_|[A-Z]\d[A-Z\d]{3}\d)/i.test(q))await Study.load();
    const {matches,issues}=identify(q,ctx);
    const named=matches.length>0;
    const style=generalTask.test(q)||/举例|打比方|编个|故事|笑话|天气|诗歌|翻成/.test(q);
    const study=datasets.length&&ctx.study?.custom?null:ctx.study;
    const explicitData=dataHint.test(q)||study?.selected.rows.some(r=>/^\d{5,}$/.test(r.id)&&q.includes(r.id));
    const mod=!!(modHints(q).some(([k])=>k!=='editing')||/修饰|转录本|RNA\s*(?:编辑|editing)|位点|转录产物|ENST|methylation|modification|transcript/i.test(q)||skipEditing(q));
    const inPage=/上调|下调|组间|组内|表达值|表达变化|差异最大|表达量|处理组|升幅|降幅|数据来源|实验证据|实验结构|这两条|这些数|我的结果|老师问.*结果|说说.*它|它.*(作用|功能|结果|蛋白|干嘛|干什么|是做什么)|功能是|有几个样本|查看原值|实验设计|比较组|表达记录|哪个基因.*(高|低|多|少)|哪一组|中位数是多少|平均值是多少|survivin/i.test(q);
    const sourceRequest=/依据|来自哪|哪来的|从哪|数据源|出处|来源|查证|原文|链接|在哪查|怎么核对|引用|source|reference/i.test(q);
    const userWantsData=explicitData||named||mod||inPage||/检索式|结构域|AlphaFold|PMID|PDB|RefSeq|UniProt|这(?:种|个|条)蛋白/i.test(q);
    const referring=!newTopic.test(q)&&!!(previous?.route&&previous.route!=='free'||previous?.bucket==='record')&&
      (sourceRequest||follows.test(q)||sameQuestion.test(q)||/^(?:那|它们|还有|第[二一]|可是|哪条|哪种|不对|确定|怎么得|依据|真的吗|还有吗|它呢|正确吗|怎么理解|是真的吗|为什么[呢?？。]?$)/.test(q));
    if(!userWantsData&&!referring&&!issues.length)return blank;
    if(!named&&!explicitData&&newTopic.test(q))return blank;
    // A term in a general question does not imply a request for the open gene's statistics.
    if(!named&&!issues.length&&!explicitData&&!counting.test(q)&&!referring&&
       /是什么|什么是|是啥|啥是|什么意思|什么叫|含义|概念|如何理解|有什么用|作用|原理|怎么形成|科普|比如|举例|怎么区分|what is|what are|explain|define/i.test(q)&&
       !/这个基因|它的功能|它的作用|这条转录本|它编码|它是做什么|它和|它与/.test(q))return blank;
    if(!named&&!explicitData&&style&&!referring&&!mod)return blank;
    if(issues.length&&!named)return {...blank,text:issues.join('\n')+'\n不要用其他基因代替。当前数据库没有唯一匹配结果。',bucket:'miss',named:true};
    const fromRanking=ctx.ranking&&/第\s*[\d一二三四五六七八九十]+[条名位个]|榜首|前两条/.test(q)&&!/表达|探针/.test(q);
    let targets=named?matches:ctx.targets;
    const both=/(?:这|那|上面|刚才)?两[个条种]?(?:基因|转录本|蛋白)|两者|二者|它俩|回到对比|比一比|它们[之的].*(?:差|对比)|both genes|the two genes/i.test(q);
    if(!named&&both&&!fromRanking){
      if(ctx.lastPair)targets=ctx.lastPair;
      else if(study?.results.length===2&&study.results.every(t=>t.g))targets=study.results.map(t=>target(t.g));
    }else if(!named&&(fromRanking||/前者|后者|[AB]\s*组|回到对比/i.test(q))){
      try{
        targets=referenceTargets(q.replace('榜首','第一条'),ctx);
      }catch(err){
        return {...blank,text:err.message,bucket:'miss'};
      }
    }
    if(/回到基因|基因层面|整个基因|基因汇总/.test(q)&&!/相比|比较|相差/.test(q))targets=targets.map(t=>target(t.gene));
    const lines=issues.slice(),links=[];
    const add=(text,refs=[])=>{if(text)lines.push(text);links.push(...refs)};
    let kind=study?ResearchChat.intent(q,ctx):'';
    const proteins=/结构域|氨基酸|实验结构|蛋白.*(长度|多长|几种)|UniProt|PDB|RefSeq|AlphaFold|BIR\b|预测结构/i.test(q);
    const bioData=!!study||proteins||/GSE61989|siYAP|HUVEC|GSM\d/i.test(q);
    if(bioData&&!study){
      await Study.load();
      kind=ResearchChat.intent(q,{study:{selected:{rows:[]}}});
    }
    const same=sameQuestion.test(q)&&referring;
    if(sourceRequest&&!mod&&(explicitData||referring&&previous?.studyRef))kind='source';
    if(/(?:几|多少)个?样本|样本分组/.test(q))kind='design';
    if(/细胞分裂|胞质分裂|染色体分离/.test(q)&&!mod&&kind!=='limits')kind='literature';
    const metrics=!!(fromRanking||mod||(!named&&ctx.route==='transcripts'&&referring)||
      (previous?.mod&&!explicitData&&referring&&(!named||same))||/有多少种|比例|占比|总数/.test(q));
    const pairScope=ctx.targets.length===2&&!named&&!explicitData;
    const studyData=bioData&&!fromRanking&&(proteins||explicitData&&!mod&&!/这(?:个|条|种)?基因|this gene/i.test(q)||
      /GSE61989|表达值|表达变化|表达量|处理组|差异表达|样本|下调|上调|实验组|记录.*变|两条|升高|下降|样本量|显著|差值|因果|结果|论文|文献|研究设计|组内|组间|升幅|降幅|mRNA.*变/i.test(q)||
      (referring&&previous?.studyRef&&!mod&&(!named||same))||kind==='relation'||kind==='modrank'||kind==='literature'||kind==='search'||
      (!named&&!metrics&&!pairScope&&studyKinds.has(kind)&&inPage));
    let ranking,modPlan,qualitative,count;
    if(studyData){
      if(!studyKinds.has(kind)||kind==='summary')kind=previous?.studyKind&&referring&&(!named||same)?previous.studyKind:'changes';
      if(proteins&&kind==='changes')kind='structure';
      const items=targets.map(t=>Study.chatRecord(t,study)).filter(Boolean);
      if(items.length){
        const s=study||Study.referenceContext(items);
        const result=await ResearchChat.answer(q,{...ctx,study:s},null,null,{kind,targets:items});
        if(result){
          const hasValues=!['protein','refseq','pdb','features','prediction','structure','literature','search','selectedPapers','modrank'].includes(kind);
          const intro=!hasValues?'':s.custom?'当前为用户导入表，首组作对照。':'GSE61989：HUVEC，比较 YAP 干预后 30 h 与对照，三组各 4 个样本。';
          const directions=hasValues&&['changes','direction','conflict','limits','significance'].includes(kind)?
            items.flatMap(t=>t.rows.slice(0,4).map((r,j)=>{
              const pos=q.match(/第([一二三四五六七八九十\d]+)条/);
              if(pos&&ordinal(pos[1])!==j+1)return '';
              if(t.rows.some(x=>/^\d{5,}$/.test(x.id)&&q.includes(x.id))&&!q.includes(r.id))return '';
              const groups=r.stats.slice(1).map(g=>g.delta===0?'持平':g.delta<0?'降低':'升高');
              const trend=new Set(groups).size===1?'各处理组均'+groups[0]:groups.map((v,i)=>s.cohort.names[i+1]+' '+v).join('，');
              return t.label+' 第'+(j+1)+'条记录（'+r.id+'）与首组对比，'+trend+'。';
            })).filter(Boolean):[];
          if(directions.length&&/不(?:要|用|必)?(?:念|报|写|说|列|读|带|出现|提|用|放)?(?:具体)?数[字值]|只(?:讲|说|描述|分析|看)方向|定性|without numbers/i.test(q)){
            qualitative=directions.join('\n').replace(/（[^（）]+）与首组对比/g,'与对照组对比')
              .replace(/第(\d)条/g,(_,n)=>'第'+'零一二三四五六七八九'[+n]+'条')
              .replaceAll('siYAP #1','第一个处理组').replaceAll('siYAP #2','第二个处理组');
          }
          add([intro,...directions,result.text].filter(Boolean).join('\n'),result.links);
        }
      }
    }
    if(metrics){
      const mods=collectMods(q,ctx,targets,named);
      add(mods.text,mods.links);
      ranking=mods.ranking;
      modPlan=mods.plan;
      count=countReference(q,targets,modPlan);
    }
    if(sourceRequest&&!studyData&&modPlan?.route!=='source'){
      for(const t of targets)add(sourceAnswer(t),sourceList([t]));
    }
    if(!lines.length||/别名|全名|编号|全称|名字|功能|作用|关系|染色体|是干|是什么|负责|编码|区别|做什么|有关|干嘛|重要|机制|背景|介绍|原理|多长|function|description|role\b/i.test(q)){
      for(const t of targets){
        const g=t.gene;
        const name=identityAnswer(t).split('\n').slice(0,/别名|名称|又叫|还有什么名字/.test(q)?4:3).join('　');
        const description=annotatedFacts(g,q)||summaryOf(g);
        add(name+(description?'\n'+clip(description,Math.max(200,Math.floor(1000/targets.length))):'\n本地没有功能摘要。'),sourceList([t],[],'function'));
      }
    }
    if(ctx.study&&/选入|选中.*论文|勾选|所选文章|这篇|论文内容|摘要/.test(q)){
      const papers=ctx.study.included.filter(p=>targets.some(t=>t.gene.id===p.gid)).slice(0,2);
      for(const p of papers)add('已选题录 PMID '+p.id+' '+p.title+(p.abstract?'\n摘要节选：'+clip(p.abstract,600):'（没有摘要，不能仅据标题提取研究结论）'),[['https://pubmed.ncbi.nlm.nih.gov/'+p.id+'/','PMID '+p.id]]);
      if(!papers.length)lines.push('当前未勾选相应论文，不能猜测文章内容。');
    }
    const unique=new Map(links.filter(([url])=>/^https?:\/\//.test(url)));
    const focus=lines.length===1&&(qualitative||count?.focus);
    return {text:clip(lines.filter(Boolean).join('\n'),2300),focus,count,links:[...unique].slice(0,12),named,targets,ranking,bucket:'record',
      mod:metrics,modPlan,studyRef:studyData,studyKind:studyData?kind:''};
  }
  async function readStream(stream,onPacket){
    const reader=stream.getReader(),decoder=new TextDecoder();
    let pending='',finished=false;
    try{
      while(true){
        const {value,done}=await reader.read();
        pending+=decoder.decode(value,{stream:!done});
        const lines=pending.split('\n');pending=lines.pop();
        if(done&&pending.trim())lines.push(pending);
        for(const line of lines){
          if(!line.trim())continue;
          const packet=JSON.parse(line);
          if(packet.type==='error')throw Error(packet.message||'本地模型暂时不可用。');
          if(packet.type==='done')finished=true;
          onPacket(packet);
        }
        if(done)break;
      }
    }finally{reader.releaseLock()}
    if(!finished)throw Error('这次生成未完成，请重试。');
  }
  function welcome(ctx){
    const page=ctx.noRecord?'':ctx.study?ctx.study.selected.label+' · '+(ctx.study.custom?'导入表':'GSE61989'):chatLabel(ctx.targets);
    return `<strong>今天想聊什么？</strong>直接提问、粘贴文字，或接着上文聊。${page&&!ctx.pageFree?'需要时我会参考 '+esc(page)+'。':''}`;
  }
  function controls(ctx){
    return `<div class="fc-toolbar"><label title="只使用你输入的内容和之前的对话，不再附带页面数据。"><input type="checkbox" id="fc-page" ${ctx.pageFree?'':'checked'} ${ctx.noRecord?'disabled':''}> 自动参考本页</label>
      <span>对话只在本机处理</span><button type="button" class="plain" id="fc-export">${icon('download')}导出对话</button></div>`;
  }
  function composer(){
    return `<form class="ask fc-compose" id="chatAsk"><textarea name="q" aria-label="提问" placeholder="想问什么都可以…" title="按 Enter 发送，Shift + Enter 换行" maxlength="2000" rows="1" required autocomplete="off"></textarea>
      <button type="submit" class="primary" aria-label="发送">${icon('send')}</button><button type="button" id="fc-stop" hidden>■ 停止</button></form>`;
  }
  function historyFile(ctx){
    const entries=ctx.turns.filter(t=>t.answer).map(t=>{
      const links=t.refLinks||[];
      const sources=links.map(([url,title])=>title+'　'+url).join('\n');
      return ['我\n'+t.question,'助手\n'+t.answer,t.tags?.join(' · '),t.evidence&&'供核对的资料\n'+t.evidence,sources].filter(Boolean).join('\n\n');
    });
    if(!entries.length)return toast('有回答后即可导出对话。');
    download('\uFEFFGeneLens · '+today()+'\n本地对话记录，模型解读需核实。\n\n'+entries.join('\n\n────────────────\n\n'),'GeneLens-对话-'+today()+'.txt','text/plain;charset=utf-8');
  }
  function bind(ctx){
    const form=$('chatAsk'),field=form.q,feed=$('messages');
    const resize=()=>{field.style.height='auto';field.style.height=Math.min(148,field.scrollHeight)+'px'};
    field.addEventListener('input',resize);
    field.addEventListener('paste',event=>{
      const txt=event.clipboardData?.getData('text/plain')||'';
      if(field.value.length+txt.length-(field.selectionEnd-field.selectionStart)>field.maxLength){
        event.preventDefault();
        toast('这段文字超过 2,000 字，请分段粘贴。');
      }
    });
    field.addEventListener('keydown',event=>{
      if(event.key==='Enter'&&!event.isComposing&&event.keyCode!==229&&!event.shiftKey&&!event.altKey){
        event.preventDefault();
        if(!ctx.pending)form.requestSubmit();
      }
    });
    $('fc-page').onchange=e=>{
      ctx.pageFree=!e.target.checked;
      const intro=feed.querySelector('.welcome');
      if(intro)intro.innerHTML=welcome(ctx);
      $('followups').innerHTML=nextPrompts(ctx);
      field.focus();
    };
    $('fc-export').onclick=()=>historyFile(ctx);
    $('fc-stop').onclick=()=>{ctx.pending?.controller.abort()};
    feed.addEventListener('click',async e=>{
      const b=e.target.closest('button[data-fc]');
      if(!b)return;
      const turn=ctx.turns.find(t=>String(t.id)===b.dataset.answer);
      if(!turn)return;
      if(b.dataset.fc==='edit'){
        if(field.value.trim())return toast('输入框里已有草稿，请先保存或发送。');
        field.value=turn.question;resize();field.focus();return;
      }
      if(b.dataset.fc==='retry')return ask(turn.question,true,{turn});
      if(b.dataset.fc==='continue')return ask('从上一条回答的中断处继续，不要重复已经说过的部分。',true,{turn,more:true});
      if(b.dataset.fc==='view-report')return Study.viewReportNotes();
      if(b.dataset.fc==='save'){
        const result=Study.saveNote(turn.answer+'\n（'+turn.tags[0]+'，待核对）');
        const tools=b.closest('.answer-tools');
        tools.querySelector('.fc-note-status').textContent=result.message;
        tools.querySelector('[data-fc="view-report"]').hidden=!result.saved;
        if(result.saved)b.textContent='已加入笔记';
        return;
      }
      try{await navigator.clipboard.writeText(turn.answer);b.textContent='已复制'}
      catch{field.focus();toast('请直接选中回答复制。')}
    });
    // Only the active conversation owns this handler. Closing cancels inference.
    $('panel').onclose=()=>{if(!$('panel').open&&ctx.pending?.local)ctx.pending.controller.abort()};
  }
  function format(text){
    return text.split('```').map((part,i)=>{
      if(i%2)return '<pre><code>'+esc(part.replace(/^[a-z0-9_+#.-]*\r?\n/i,'').trimEnd())+'</code></pre>';
      return esc(part).replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>').replace(/`([^`\n]+)`/g,'<code>$1</code>');
    }).join('');
  }
  function markup(t,canSave){
    const button=(action,label)=>`<button type="button" data-fc="${action}" data-answer="${t.id}">${label}</button>`;
    const details=t.evidence?`<details class="fc-evidence" ${t.failed?'open':''}><summary>${t.bucket==='numbers'?'查看计算依据':'查看参考资料'}${t.stat?' · '+esc(t.stat):''}</summary><p>${esc(t.evidence)}</p>
      <div class="source-links">${t.refLinks.map(([url,label])=>link(url,label)).join('')}</div></details>`:'';
    const warning=t.rejected?`<details class="fc-evidence fc-warning"><summary>模型数字与数据库不符，已显示原始统计。查看模型原文</summary><p>${esc(t.rejected)}</p></details>`:'';
    return `<div class="fc-text">${format(t.answer)}</div>${warning}<div class="answer-meta">${esc(t.tags.join(' · '))}</div>${details}
      <div class="answer-tools">${!t.failed?button('copy',icon('copy')+'复制'):''}${canSave&&!t.failed?button('save',icon('book')+'加入笔记')+`<span class="fc-note-status" role="status"></span><button type="button" data-fc="view-report" data-answer="${t.id}" hidden>查看报告笔记</button>`:''}${t.truncated?button('continue','继续回答'):''}${button('edit','修改问题')}${button('retry',t.failed?'重试':'重新回答')}</div>`;
  }
  function updateContext(ctx,ref,turn){
    if(turn.failed)return;
    if(ref.targets.length&&ref.targets.length<=2){
      const last=ctx.targets;
      const parallel=last.length===1&&ref.targets.length===1&&last[0].gene.id!==ref.targets[0].gene.id&&
        ref.named&&sameQuestion.test(normalizeQuestion(turn.question))&&!turn.resetHistory;
      ctx.targets=ref.targets;
      if(ref.targets.length===2)ctx.lastPair=ref.targets;
      else if(parallel)ctx.lastPair=[last[0],ref.targets[0]];
      else if(ref.named||turn.resetHistory)ctx.lastPair=undefined;
      if(ref.named){ctx.pairFilter=false;ctx.pairShare=false;ctx.hints=[];ctx.exclude=false}
    }
    ctx.ranking=ref.ranking;
    if(ref.modPlan){
      ctx.hints=ref.modPlan.hints;
      ctx.exclude=ref.modPlan.exclude;
      if(ref.modPlan.pair){ctx.pairShare=ref.modPlan.share;ctx.pairFilter=ref.modPlan.exclude}
    }
    ctx.route=ref.ranking?'transcripts':'free';
    ctx.lastQuestion=turn.question;
    ctx.studyLast=undefined;
  }
  async function run(question,ctx,job,box,user,form,replay){
    const feed=$('messages'),send=form.querySelector('button'),stop=$('fc-stop'),scope=$('fc-page');
    const requestId=crypto.randomUUID(),controller=job.controller;
    const since=Date.now();
    job.local=true;
    let label='本地 Qwen3',fallback=false,answer='',ref=empty(),pairs=0,truncated=false,failed=false,submitted=false,timedOut=false,limited=false;
    const active=()=>!job.abandoned&&$('chatAsk')===form;
    const timer=setTimeout(()=>{timedOut=true;controller.abort()},195000);
    const cancel=()=>{
      if(submitted)post('/api/chat/cancel',{requestId},AbortSignal.timeout(3000)).catch(()=>{});
    };
    controller.signal.addEventListener('abort',cancel,{once:true});
    send.hidden=true;stop.hidden=false;scope.disabled=true;if(!replay)form.q.style.height='auto';
    $('followups').hidden=true;
    box.innerHTML='<div class="fc-text"></div><div class="waiting"><i class="spinner"></i><span>正在读取问题…</span></div>';
    const body=box.querySelector('.fc-text'),progress=box.querySelector('.waiting span');
    const clock=setInterval(()=>{
      if(active())progress.textContent=label+(answer?' 正在回答':' 正在准备')+' · '+Math.floor((Date.now()-since)/1000)+' 秒';
    },900);
    let history=[];
    try{
      // An old retry belongs to its original conversation, not to newer turns.
      const original=replay?.turn;
      try{
        if(original?.reference&&original.pageFree===ctx.pageFree)ref=original.reference;
        else ref=await references(original?.question||question,ctx);
      }
      catch{ref={...empty(),text:'本轮未能取得页面记录，不要猜测本地数值。'}}
      if(controller.signal.aborted)throw Error('已停止');
      history=original?original.history:prepareHistory(ctx,normalizeQuestion(question),ref);
      if(replay?.more)history=[...history,asPair(original)].slice(-6);
      const payload={requestId,mode:modelMode,question,history,evidence:ref.focus||ref.text,depth:explanationDepth};
      submitted=true;
      const response=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify(payload),signal:controller.signal,cache:'no-store'});
      if(!response.ok||!response.body)throw Error('本地对话服务连接失败。请重新启动 GeneLens。');
      await readStream(response.body,part=>{
        if(!active()||controller.signal.aborted)return;
        if(part.type==='start'){
          label=part.label;fallback=part.fallback;
          progress.textContent=label+' 正在准备…';
        }else if(part.type==='context'){pairs=part.pairs;limited=part.limited}
        else if(part.type==='text'){
          const nearEnd=feed.scrollHeight-feed.scrollTop-feed.clientHeight<75;
          answer+=part.text;
          body.textContent=answer;
          if(nearEnd)feed.scrollTop=feed.scrollHeight;
        }else if(part.type==='done')truncated=part.truncated;
      });
      if(controller.signal.aborted||!answer.trim())throw Error('未收到完整回答。');
    }catch(err){
      failed=true;
      const msg=timedOut?'等待超时，请缩短问题或换用轻量模型。':controller.signal.aborted?'已停止生成。':err.message||'本地模型暂时不可用。';
      answer=[answer,msg].filter(Boolean).join('\n\n');
    }finally{
      clearInterval(clock);clearTimeout(timer);
      controller.signal.removeEventListener('abort',cancel);
      if(active()){
        send.hidden=false;stop.hidden=true;scope.disabled=!!ctx.noRecord;
        $('followups').hidden=false;
      }
    }
    if(!active())return;
    const rejected=!failed&&disagrees(answer,ref.count)?answer.trim():'';
    if(rejected){answer=ref.text;truncated=false}
    const tags=rejected?['数据库原始统计',label+' 数字核对未通过']:
      [label+(fallback?' · 已切换轻量模型':''),pairs?'参考最近 '+pairs+' 轮':'本机回答',truncated?'达到本次长度上限':failed?'未完成':'内容需核实'];
    if(limited)tags.push('仅参考部分资料');
    const stat=ref.count?.focus?ref.count.types+' 类 · '+fmt(ref.count.total)+' 条位点记录':'';
    const turn={id:++nextTurnId,question,answer:answer.trim(),tags,route:'free',targets:ref.targets,resetHistory:!pairs||!!replay,
      history,parents:replay&&pairs?history.slice(-pairs):undefined,reference:ref,pageFree:ctx.pageFree,stat,
      bucket:ref.bucket,mod:ref.mod,studyRef:ref.studyRef,studyKind:ref.studyKind,refLinks:ref.links,evidence:ref.text,truncated,failed,rejected};
    updateContext(ctx,ref,turn);
    const html=markup(turn,!!ctx.study&&ref.targets.some(t=>t.gene.id===ctx.study.selected.g.id));
    box.innerHTML=html;turn.html=user+'<div class="message answer">'+html+'</div>';
    ctx.turns.push(turn);
    if(ctx.turns.length>12){ctx.turns.shift();feed.innerHTML=ctx.turns.map(t=>t.html).join('')}
    document.querySelector('.chat-title .pill').textContent=ctx.noRecord?'自由对话':chatLabel(ctx.targets);
    $('followups').innerHTML=nextPrompts(ctx);
  }
  return {setup,enabled,isMessage,run,controls,composer,bind,welcome,references,prepareHistory,readStream,format};
})();
