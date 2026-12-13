// The model selects a tool. Numeric answers are computed from the active rows.
const ResearchChat=(()=>{
  const geo='https://www.ncbi.nlm.nih.gov/geo/query/acc.cgi?acc=';
  function welcome(s){
    const t=s.selected;
    return `<strong>一起看 ${esc(t.label)} 的证据</strong>已读入${s.custom?'当前表达表':'GSE61989'}，共 ${s.cohort.samples.length} 个样本。${esc(s.summary(t))}。可以问某一条记录、样本差异和结论依据，也可以继续查功能与 RNA 修饰。`;
  }
  function intent(q,ctx){
    const study=ctx.study,follow=ctx.route==='study';
    if(/选中.*修饰.*排名/.test(q))return 'modrank';
    if(/表达.*修饰|修饰.*表达/.test(q))return 'relation';
    if(/RefSeq/i.test(q)&&/编号|转录本|对应/.test(q))return 'refseq';
    if(/修饰|转录本|RNA\s*编辑|m[1567][ACG]|假尿|ENST|基因汇总|位点|功能|基因全名|染色体位置|Gene\s*ID|\bNm\b|Ψ/i.test(q))return '';
    if(ctx.ranking&&/第\s*[一二三四五六七八九十\d]+条|前两条/.test(q)&&!/表达|探针/.test(q))return '';
    if(/哪些.*匹配|哪些.*有表达记录|哪些.*缺.*表达/.test(q))return 'coverage';
    if(/变化方向.*分|按方向分/.test(q))return 'directions';
    if(/缺少表达|没有.*表达记录|未匹配.*表达/.test(q))return 'missing';
    if(/中位数|median/i.test(q)&&!/全表|质控|GSM/i.test(q))return 'median';
    if(/标准差|波动|离散程度/.test(q))return 'sd';
    if(/取值范围|极差|表达范围/.test(q))return 'range';
    if(/最高|最低/.test(q)&&/样本/.test(q))return 'extremes';
    if(/原值|原始读数|每个样本的表达/.test(q))return 'values';
    if(/分了几组|怎么分组|多少组|有几组|各组.*样本|样本量|多少个样本/.test(q))return 'design';
    if(/处理组.*处理组|两(个)?处理组.*相差/.test(q))return 'between';
    if(/均值差.*怎么算|演示.*均值|怎么计算.*均值/.test(q))return 'calculation';
    if(/显著|统计学|p\s*值/i.test(q))return 'significance';
    if(/PubMed|检索式|检索.*论文/i.test(q))return 'search';
    if(/选入|勾选/.test(q)&&/文献|论文/.test(q))return 'selectedPapers';
    if(/结构域|重复区/.test(q))return 'features';
    if(/预测|AlphaFold/i.test(q))return 'prediction';
    if(/PDB|实验结构/i.test(q))return 'pdb';
    if(/UniProt/i.test(q)&&/长|审阅/.test(q))return 'protein';
    if(/哪|最/.test(q)&&/最大|最小|最多|最少|最厉害|最明显|最突出/.test(q)&&/降低|下降|增加|升高|变化|差值|表达|上调|下调|降幅|升幅/.test(q))return 'rank';
    if(/因果|导致|能否证明|说明了什么|直接调控|证明|推断|下结论|代表.*异常|意味着|能说明|一定会/.test(q))return 'limits';
    if(/质控|离群|异常样本|样本.*(留意|异常|偏|不一样)|中位数|GSM\d+/i.test(q))return 'quality';
    if(/矛盾|方向.*不|一致|冲突|不一样|不相同|相反/.test(q))return 'direction';
    if(/合并|合在|为什么.*条|探针/.test(q))return 'conflict';
    if(/分裂|文献|论文|文章|PMID|研究发现|原文|实验证据|报道/i.test(q))return 'literature';
    if(/结构|蛋白.*(多长|长度|氨基酸)|氨基酸|PDB|AlphaFold|UniProt|RefSeq|1E31|O15392|BIR\b/i.test(q))return 'structure';
    if(/来源|哪里来的|来自哪里|原始数据|出处|依据|哪来|在哪查|引用|怎么查|链接/.test(q)&&!(/结论|写成|帮我写/.test(q)))return 'source';
    if(/结论|写一段|怎么写|写进|作业|总结|解读|这组结果|概括.*结果|分析一下|解释.*结果|报告|汇报/.test(q))return 'summary';
    if(/表达|处理组|对照|样本|变化|变了|增加|降低|差异|均值|差值|第[一二三四五六七八九十\d]+[条组]|记录|哪组|涨|升|降|减少|上调|下调|高了|低了|siYAP|GSE\d+|HUVEC|高还是低|fold.?change/i.test(q)||study.selected.rows.some(r=>q===r.id))return 'changes';
    if(follow&&/那.*呢|接着|继续|具体|详细|简单|短点|通俗|白话|没看懂|听不懂|什么意思|再解释/.test(q))return ctx.studyLast.kind;
    if(/功能|干什么|是做|干嘛|是啥|什么用|作用|别名|编号|基因位置|什么是|是什么|染色体位置|位点|比较.*基因/.test(q))return '';
    return 'uncertain';
  }
  function select(q,s,ctx){
    const terms=new Set((q.toUpperCase().match(/[A-Z][A-Z0-9_.-]*/g)||[]));
    const targets=s.results.filter(t=>terms.has(t.label.toUpperCase())||t.proteins.some(([id])=>terms.has(id)));
    const other=[...terms].filter(name=>!(/^(?:S[I]?YAP|GSM\d+|GSE\d+|RNA|HUVEC|GEO|PMID|PUBMED|PDB|YAP|ID|DNA|BIR|SYMBOL|UNIPROT|REFSEQ|ALPHAFOLD|CPC|MRNA|LOG2FC|FC|CTRL|RISC-FREE|MEDIAN|E31)$/.test(name))&&!s.results.some(t=>t.label.toUpperCase()===name||t.proteins.some(([id])=>id===name))&&(/[\d]/.test(name)||one('select id from genes where symbol=?',[name])));
    if(other.length)return {error:'当前研究台没有选中 '+other.join('、')+'。请在首页输入要比较的基因，再问我它们的表达变化。'};
    if(targets.length)return {targets};
    const current=ctx.targets?.length===1?s.results.find(x=>x.g?.id===ctx.targets[0].gene.id):null;
    if(current&&!/这几个|这些基因|每个基因|所有基因|选中的基因/.test(q))return {targets:[current]};
    if(/全部|这几个|这一组基因|这些基因|哪.*基因|每个基因|所有基因/.test(q))return {targets:s.results};
    return {targets:ctx.route==='study'&&ctx.studyLast?.targets?.length?ctx.studyLast.targets:[s.selected]};
  }
  function change(t,s,q){
    if(!t.rows.length)return s.summary(t)+'。不能按零表达处理。';
    const ordinalMatch=q.match(/第([一二三四五六七八九十\d]+)条/);
    const pos=ordinalMatch?ordinal(ordinalMatch[1])-1:-1;
    const byId=t.rows.filter(r=>/^\d{5,}$/.test(r.id)&&q.includes(r.id));
    if(ordinalMatch&&!t.rows[pos])return t.label+' 只有 '+t.rows.length+' 条表达记录，请核对序号。';
    const rows=byId.length?byId:ordinalMatch?[t.rows[pos]]:t.rows;
    const prefix=rows.length===1?`${t.label} 记录 ${rows[0].id}，${StudyData.trend(rows)}。`:s.summary(t)+'。';
    const details=rows.slice(0,5).map(r=>{
      const parts=r.stats.map((g,i)=>s.cohort.names[i]+' '+g.avg.toFixed(3)+(i?'（差值 '+s.sign(g.delta)+'）':''));
      return (rows.length>1?r.id+'　':'')+parts.join('，')+'。'+(r.shared?'该记录对应多个基因。':'');
    });
    return [prefix,...details,rows.length>5?'仅列出前 5 条，完整数值请导出 CSV。':''].filter(Boolean).join('\n');
  }
  const distribution=['median','sd','range','extremes','values','calculation','between'];
  function describe(kind,t,s,q){
    const {names,samples}=s.cohort;
    const index=q.match(/第([一二三四五六七八九十\d]+)条/);
    const rows=index?[t.rows[ordinal(index[1])-1]].filter(Boolean):t.rows;
    if(!rows.length)return t.label+' 没有对应的表达记录。';
    if(kind==='between'&&names.length<3)return '这里只有两个组，无法比较两个非对照组。';
    const limit=kind==='values'?3:5;
    const lines=rows.slice(0,limit).map(row=>{
      const lead=t.label+' · '+row.id+(row.shared?'（多基因映射）':'');
      const stats=row.stats;
      if(kind==='calculation'){
        const base=stats[0].avg;
        return lead+'\n'+names[0]+' 均值 = '+base.toFixed(6)+'。\n'+stats.slice(1).map((x,i)=>
          names[i+1]+' 均值减去首组均值，'+x.avg.toFixed(6)+' − ('+base.toFixed(6)+') ≈ '+s.sign(x.delta)+'。').join('\n');
      }
      if(kind==='between')return lead+'\n'+names[2]+' 的均值为 '+stats[2].avg.toFixed(3)+'，'+names[1]+' 为 '+stats[1].avg.toFixed(3)+'，前者减后者为 '+s.sign(stats[2].avg-stats[1].avg)+'。';
      if(kind==='extremes'){
        const values=stats.flatMap(x=>x.values);
        const item=value=>samples.filter((_,i)=>values[i]===value).join('、')+'（'+value+'）';
        return lead+'\n最高为 '+item(Math.max(...values))+'，最低为 '+item(Math.min(...values))+'。';
      }
      let offset=0;
      const deviations=[];
      const parts=stats.map(({values,avg},i)=>{
        const n=values.length,v=values.slice().sort((a,b)=>a-b),label=names[i]+'　';
        if(kind==='median')return label+((v[Math.floor((n-1)/2)]+v[Math.floor(n/2)])/2).toFixed(3);
        if(kind==='range')return label+v[0]+' 至 '+v.at(-1)+'，极差 '+(v.at(-1)-v[0]).toFixed(3);
        if(kind==='sd'){
          if(n<2)return label+'只有一个样本，无法估计样本标准差';
          const sd=Math.sqrt(values.reduce((sum,x)=>sum+(x-avg)**2,0)/(n-1));
          deviations.push({sd,i});
          return label+sd.toFixed(4);
        }
        return label+values.map(v=>samples[offset++]+' = '+v).join('，');
      });
      if(deviations.length>1){
        const max=Math.max(...deviations.map(x=>x.sd));
        parts.push('样本标准差最大（可计算的组中）　'+deviations.filter(x=>x.sd===max).map(x=>names[x.i]).join('、'));
      }
      return [lead,...parts].join('\n');
    });
    if(rows.length>limit)lines.push('本次列出前 '+limit+' 条记录，全部原值可导出 CSV。');
    if(kind==='median')lines.unshift('各条记录分别计算组内中位数。样本数为偶数时取中间两项的平均值。');
    if(kind==='sd')lines.unshift('组内样本标准差按 n − 1 作分母，表示这组样本的离散程度。');
    if(kind==='calculation')lines.push('先使用原值计算各组算术平均数，相减后再四舍五入。');
    return lines.join('\n\n');
  }
  function batch(kind,s){
    const by=predicate=>s.results.filter(predicate).map(t=>t.label).join('、')||'无';
    if(kind==='coverage')return [
      '匹配一条记录　'+by(t=>t.rows.length===1),
      '匹配多条记录　'+by(t=>t.rows.length>1),
      '未匹配　'+by(t=>!t.rows.length),
      '未匹配不能解释为零表达。'
    ];
    if(kind==='modrank'){
      const sorted=s.results.filter(t=>t.profile).map(t=>({label:t.label,total:breakdown(t.profile).total,edited:t.profile.source})).sort((a,b)=>b.total-a.total);
      return ['按基因汇总比较，含 RNA 编辑。没有基因汇总的条目不记作零。',
        sorted.map(t=>t.label+'　'+fmt(t.total)+' 条'+(t.edited?'（个人更新）':'')).join('\n'),
        '无汇总　'+by(t=>!t.profile)];
    }
    const groups=new Map();
    for(const t of s.results){
      const label=t.rows.some(r=>r.shared)?'有多基因映射，需核对':StudyData.trend(t.rows);
      if(!groups.has(label))groups.set(label,[]);
      groups.get(label).push(t.label);
    }
    return [...groups].map(([label,genes])=>label+'　'+genes.join('、')).concat('逐条记录对照各组均值，未计算统计显著性。');
  }
  const proteins=['features','prediction','pdb','protein','refseq'];
  function proteinDetails(kind,t,links){
    if(kind==='refseq'){
      links.push([refs.refseqFile,'RefSeq 对照表']);
      const pairs=t.ref.slice(0,10).map(([rna,aa])=>rna+' → '+(aa||'未关联蛋白编号'));
      return [t.label+' 收录 '+t.ref.length+' 条 RefSeq 对应记录。转录本与蛋白各有独立的版本号。',pairs.join('\n'),t.ref.length>10?'这里列出前 10 条，完整列表见“编号与蛋白”。':''].filter(Boolean).join('\n');
    }
    if(!t.proteins.length)return t.label+' 未匹配人类审阅蛋白。不能据此判断是否存在蛋白。';
    const lines=t.proteins.map(([id,len,features,pdb])=>{
      const url='https://www.uniprot.org/uniprotkb/'+id+'/entry';
      links.push([url,id]);
      if(kind==='protein')return id+'　'+len+' 个氨基酸';
      if(kind==='features')return id+'　'+(features.length?features.slice(0,12).map(([a,b,label])=>label+' '+a+'–'+b+'（'+(b-a+1)+' 个残基）').join('、')+(features.length>12?' 等，完整列表见“编号与蛋白”。':''):'当前快照没有带明确边界的结构域或重复区。');
      for(const entry of pdb.slice(0,3))links.push(['https://www.rcsb.org/structure/'+entry,entry]);
      if(kind==='prediction'){
        links.push(['https://alphafold.ebi.ac.uk/entry/'+id,'AlphaFold · '+id]);
        return id+'　PDB 条目需核对实验方法、链和覆盖范围。AlphaFold 给出预测模型，应另标为预测并核对置信度，不能把它当作实验结构。';
      }
      return id+' 有 '+pdb.length+' 条 PDB 交叉引用。'+pdb.slice(0,12).join('、')+(pdb.length>12?' 等。完整清单见 UniProt 的 Structure 部分。':'')+(id==='O15392'?'\n例如 1E31 是 Survivin 二聚体的 X 射线结构，分辨率 2.71 Å。':'');
    });
    return [kind==='protein'?t.label+' 匹配到 '+t.proteins.length+' 个 UniProt 审阅蛋白。':t.label,...lines].join('\n');
  }
  async function classify(q,ctx,job){
    if(!isLocal||!hasLocal||apiKey)return null;
    const prompt=`选择与问题最相关的工具名。仅返回英文工具名。
changes 表达量和组间差异
conflict 多条记录为什么不一致
limits 能否推断机制因果或显著性
quality 样本质量
structure 蛋白、结构域和结构
literature 论文证据
summary 解释本研究、写作业结论
source 核对数据出处
general 其他问题或功能和修饰查询
当前主题：${ctx.study.selected.label}。上一问：${ctx.lastQuestion||'无'}。本次提问：${q}`;
    try{
      const result=await model(prompt,'study',job.controller.signal);
      return /^(changes|conflict|limits|quality|structure|literature|summary|source)$/.test(result.text)?result:null;
    }catch{return null}
  }
  async function contextualize(t,s,q,job){
    if(!t.rows.length||!hasLocal||apiKey||!isLocal||t.rows.some(r=>r.shared))return null;
    // Generation is optional. The free text only paraphrases a qualitative observation.
    const trend=StudyData.trend(t.rows);
    const mixed=trend.includes('不一致');
    const facts=mixed?'不同记录或组之间的变化方向不一致，不能用单一的升高或降低概括结果。':trend+'。结果仅反映当前样本的描述性差异。';
    const prompt=`请将下面的观察写成一句通顺的中文报告用语，回答学生的问题。只谈变化方向，不能添加原因或推断，不写数字、符号、基因名、方法或统计学结论。只写一句话。
观察：${facts}
学生的问题：${q}`;
    try{
      const res=await model(prompt,false,job.controller.signal),txt=res.text.trim();
      if(!/^[\u4e00-\u9fff，、。]{10,88}。$/.test(txt)||/[因显病药控效证仅有]|水平改变|影响|可能|实验|多种|无差异|没有差异|机制|意味着|不能排除|不排除|诱导|分裂|凋亡|表达量为/.test(txt))return null;
      if(mixed){
        if(!/不一致|并不相同|方向不同|方向各异/.test(txt)||/均|都|全部|显著|持续/.test(txt))return null;
      }else if(trend.includes('低于')){
        if(!/低于对照|下降|降低/.test(txt)||/不|无|高于|升|增加|相同/.test(txt))return null;
      }else if(trend.includes('高于')){
        if(!/高于对照|升高|上升/.test(txt)||/不|无|低于|降|减少|相同/.test(txt))return null;
      }else return null;
      return {text:txt,label:res.label+(res.cached?' · 缓存':'')};
    }catch{return null}
  }
  async function answer(q,ctx,job,box,reference=null){
    const s=ctx.study,links=[],tags=[];
    let kind=reference?.kind||intent(q,ctx);
    if(!kind)return null;
    if(kind==='uncertain'){
      if(/^[A-Za-z\d._-]+$/.test(q))return null;
      box.textContent='正在结合上一轮问题选择证据…';
      const result=await classify(q,ctx,job);
      if(!result)return null;
      tags.push(result.label+' 识别提问');kind=result.text;
    }
    const chosen=reference||select(q,s,ctx);
    if(chosen.error)return {kind,text:chosen.error,title:s.selected.label,links,tags:[],targets:[s.selected]};
    const multi=['coverage','directions','modrank','rank'].includes(kind);
    const targets=multi?s.results:chosen.targets,t=targets[0];
    const title=(targets.length===1?t.label:targets.length+' 个基因')+' · '+(s.custom?'个人表达表':'GSE61989');
    const lines=[];
    const measurements=['summary','changes','conflict','limits'].includes(kind)?targets.map(t=>change(t,s,q)):[];
    const division=t.g?.id===332;
    const paper='Yang 等在所研究的人细胞中观察到，Survivin 减少伴随染色体分离和胞质分裂异常。这是另一项研究的结果。';
    const studyScope=s.custom?'当前导入表按首组作为对照。':'GSE61989 比较的是 YAP 干预 30 小时后的人脐静脉内皮细胞，每组 4 个样本。';
    if(kind==='direction'){
      for(const x of targets){
        const deltas=x.rows.flatMap(r=>r.stats.slice(1).map(g=>g.delta));
        const counts=[deltas.filter(d=>d>0).length,deltas.filter(d=>d<0).length,deltas.filter(d=>d===0).length];
        lines.push(s.summary(x)+'。'+(deltas.length?'按每条记录与首组分别比较，'+counts[0]+' 次升高，'+counts[1]+' 次降低，'+counts[2]+' 次不变。':''));
        for(const r of x.rows.slice(0,5))lines.push(r.id+'　'+r.stats.slice(1).map((g,i)=>s.cohort.names[i+1]+(g.delta>0?' ↑ ':g.delta<0?' ↓ ':' = ')+s.sign(g.delta)).join('，'));
        if(x.rows.length>5)lines.push('仅展示前 5 条记录，计数包含全部记录。');
      }
    }else if(distribution.includes(kind)){
      lines.push(...targets.map(x=>describe(kind,x,s,q)));
    }else if(['coverage','directions','modrank'].includes(kind)){
      lines.push(...batch(kind,s));
      if(kind==='modrank')links.push([RM,'RMBase · 基因汇总']);
    }else if(proteins.includes(kind)){
      lines.push(...targets.map(x=>proteinDetails(kind,x,links)));
    }else if(kind==='design'){
      lines.push(studyScope,'共 '+s.cohort.names.length+' 组，'+s.cohort.samples.length+' 个样本。首组为比较基准。');
      let offset=0;
      s.cohort.names.forEach((name,i)=>{
        const n=s.cohort.sizes[i];
        lines.push(name+'（'+n+' 个）　'+s.cohort.samples.slice(offset,offset+n).join('、'));
        offset+=n;
      });
    }else if(kind==='missing'){
      lines.push(t.rows.length?t.label+' 在这张表中实际匹配到 '+t.rows.length+' 条记录。':t.label+' 在当前表里没有匹配记录。',s.custom?'请检查基因列是否使用了不同的名称或版本，核对原始表中的行。':'需要核对 GPL6244 的平台覆盖和 Gene ID 对应关系。','没有匹配记录与测得零表达是两种不同情况。');
    }else if(kind==='significance'){
      lines.push('不能把均值差写成“显著上调”或“显著下调”。当前只计算了描述性统计，没有进行假设检验，也没有 P 值。','各组样本量为 '+s.cohort.sizes.join('、')+'。可写为“'+s.summary(t)+'”，并保留每条记录的原值。');
    }else if(kind==='relation'){
      lines.push('不能。当前表记录的是表达值，修饰条目来自另一份按基因或转录本汇总的数据。两者没有逐样本的对应关系。',t.profile?t.label+' 的基因表有 '+fmt(breakdown(t.profile).total)+' 条修饰记录，不能从记录数推算各组修饰水平。':'本库没有匹配的基因修饰汇总。');
      if(t.profile?.source)lines.push('当前修饰来源为个人更新。');else links.push([RM,'RMBase']);
    }else if(kind==='search'){
      const term=t.label+'[Title/Abstract]'+(division?' AND mitosis[Title/Abstract]':'');
      lines.push('在 PubMed 中输入下列检索式。\n'+term,'先核对研究对象和原始结论，再决定是否引用。在“文献与结论”中可以更换关键词并勾选题录。');
      links.push(['https://pubmed.ncbi.nlm.nih.gov/?term='+encodeURIComponent(term),'打开 PubMed 检索']);
    }else if(kind==='rank'){
      const dir=/降低|下降|下调|降幅/.test(q)?-1:/增加|升高|上调|升幅/.test(q)?1:0;
      const entries=s.results.flatMap(t=>t.rows.filter(r=>!r.shared).flatMap(r=>r.stats.slice(1).map((g,i)=>({
        value:g.delta,score:dir?dir*g.delta:Math.abs(g.delta),label:t.label+' · '+r.id+' · '+s.cohort.names[i+1]
      })))).filter(e=>e.score>0).sort((a,b)=>b.score-a.score);
      if(/最小|最少/.test(q))entries.reverse();
      lines.push('仅比较当前选中的 '+s.results.length+' 个标识，按'+(dir<0?'降幅':dir>0?'升幅':'均值差的绝对值')+'排序，排除多基因映射。');
      lines.push(entries.slice(0,5).map((e,i)=>(i+1)+'. '+e.label+'　均值差 '+s.sign(e.value)).join('\n')||'没有符合条件的记录。');
      lines.push('这些条目是描述性排序，未进行显著性检验。');
    }else if(kind==='summary'||kind==='changes'||kind==='conflict'){
      lines.push(...measurements);
      if(kind==='conflict'){
        lines.unshift(t.rows.length>1?'同一基因名下有多个平台或表内编号。合并会掩盖各记录之间的差异。只有编号和表达值，无法判定差异来自特定转录本、测量噪声还是其他原因。':'当前只有 '+t.rows.length+' 条记录，请先核对每组原值。');
      }
      if(kind==='summary'){
        if(box)box.innerText=lines.join('\n\n')+'\n\n正在核对结论的表述…';
        const phrasing=!reference&&targets.length===1?await contextualize(t,s,q,job):null;
        if(phrasing){
          tags.push(phrasing.label+' 整理表述');
          lines[0]=t.label+' 的结果显示，'+phrasing.text+'\n'+lines[0].split('\n').slice(1).join('\n');
        }
        lines.unshift(studyScope);
      }
      lines.push(kind==='changes'?'括号内为各组均值减去首组均值，按原始数值计算，不是倍数或显著性检验。':s.limits);
    }else if(kind==='limits'){
      lines.push('不能仅凭这张表达表得出这个结论。'+s.limits,...measurements);
      if(division&&!s.custom)lines.push('这里改变的是 YAP，表达记录里的 BIRC5 是被观察对象。该表没有直接记录染色体分离或胞质分裂的结果。');
      if(division&&/分裂|机制|论文|因果|证明/.test(q)){lines.push(paper);links.push(['https://pmc.ncbi.nlm.nih.gov/articles/PMC524069/','Yang 等 · 原文'])}
    }else if(kind==='quality'){
      const gsm=q.match(/GSM\d+/i)?.[0].toUpperCase();
      if(gsm&&(!s.cohort.samples.includes(gsm)||s.custom))lines.push('当前表没有匹配的公开样本 '+gsm+'。');
      else if(!s.custom){
        const sample=gsm||'GSM1517977',i=s.cohort.samples.indexOf(sample);
        lines.push('GSM1517977 的全表中位数为 7.163，其余样本在 6.808 到 6.975 之间。这里只能提示复查，不能直接认定为异常或剔除。');
        lines.push(sample+' 属于 '+s.cohort.names[Math.floor(i/4)]+'。'+t.rows.slice(0,5).map(r=>r.id+' 的原值为 '+r.values[i]+'。').join(''));
        links.push([geo+sample,sample]);
      }else lines.push('按组查看原值范围。'+t.rows.slice(0,5).map(r=>r.id+'　'+r.stats.map((st,i)=>s.cohort.names[i]+' '+Math.min(...st.values)+' 至 '+Math.max(...st.values)).join('，')).join('\n')+'。仅凭范围不能认定离群值。');
    }else if(kind==='structure'){
      for(const item of targets){
        lines.push(item.label+'　'+(item.proteins.map(([acc,len,features,pdb])=>{
          links.push(['https://www.uniprot.org/uniprotkb/'+acc+'/entry',acc]);
          if(pdb.length)links.push(['https://www.rcsb.org/structure/'+pdb[0],pdb[0]]);
          return acc+'，'+len+' 个氨基酸。'+features.slice(0,6).map(([start,end,label])=>label+' 区间 '+start+'–'+end+'。').join('')+(pdb.length?'PDB 交叉引用共 '+pdb.length+' 条，例如 '+pdb[0]+'。':'本快照未关联 PDB 条目。');
        }).join('\n')||'未匹配审阅蛋白。'));
        if(item.ref.length)lines.push('RefSeq 对应关系示例　'+item.ref.slice(0,3).map(pair=>pair.filter(Boolean).join(' → ')).join('、')+'。');
      }
      if(division)lines.push('1E31 是 Survivin 二聚体的 X 射线结构，分辨率 2.71 Å。它不覆盖整个染色体乘客复合体。');
      lines.push('PDB 实验结构与 AlphaFold 预测模型应分开标注。');
    }else if(kind==='literature'||kind==='selectedPapers'){
      if(division&&kind==='literature'){
        lines.push(s.BIRC,paper);
        links.push(['https://pmc.ncbi.nlm.nih.gov/articles/PMC524069/','Yang 等 · PMID 15477601'],['https://www.uniprot.org/uniprotkb/O15392/entry','UniProt O15392']);
      }
      const selected=s.included.filter(p=>p.gid===t.g?.id);
      for(const item of selected)links.push(['https://pubmed.ncbi.nlm.nih.gov/'+item.id+'/','PMID '+item.id]);
      if(selected.length)lines.push('你选入的文献有 '+selected.map(p=>p.title).join('、')+'。题名只能用于定位文献，具体结论需要核对原文。');
      if((!division||kind==='selectedPapers')&&!selected.length)lines.push('当前还没有为 '+t.label+' 选入论文。请到“文献与结论”按关键词查找，勾选后再来核对。');
      lines.push(s.limits);
    }else{
      lines.push(studyScope,s.custom?'全部数值来自你在此页面导入的表。':'样本值来自 GEO Series Matrix，记录编号通过 GPL6244 的 Gene ID 对照。均值差取各组均值减去首组均值。');
      for(const item of targets)if(item.g)links.push([ncbi(item.g),'Gene '+item.g.id]);
      links.push([RM,'RNA 修饰 · RMBase']);
    }
    const fromProtein=proteins.includes(kind)||kind==='structure';
    if(!s.custom&&!fromProtein&&!['search','modrank','selectedPapers'].includes(kind)){
      links.push([geo+'GSE61989','GSE61989'],[geo+'GPL6244','GPL6244'],['https://pubmed.ncbi.nlm.nih.gov/25635998/','研究论文']);
    }
    tags.push(kind==='refseq'?'RefSeq':fromProtein?'UniProt '+s.release:kind==='modrank'?'基因汇总':s.custom?'本页数据':'研究台 · 公开记录');
    return {kind,title,targets,text:lines.join('\n\n'),links,tags};
  }
  function markup(turn){
    return esc(turn.text)+`<div class="answer-meta">${esc(turn.tags.join(' · '))}</div><div class="source-links answer-links">${turn.links.map(([url,label])=>link(url,label)).join('')}</div><div class="answer-tools"><button type="button" class="research-copy">${icon('copy')}复制回答与来源</button>${turn.tags.length?`<button type="button" class="research-save">${icon('book')}加入报告笔记</button><span class="research-note-status" role="status"></span><button type="button" class="research-view-report" hidden>查看报告笔记</button>`:''}</div>`;
  }
  return {intent,change,answer,markup,welcome};
})();
