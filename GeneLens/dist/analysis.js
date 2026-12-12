// Data-only helpers. Expression values stay on the input scale. Never pool probes.
const StudyData=(()=>{
  const mean=values=>values.reduce((sum,x)=>sum+x,0)/values.length;
  function group(values,sizes){
    let offset=0;
    const groups=sizes.map(size=>{
      const slice=values.slice(offset,offset+size);
      offset+=size;
      return {values:slice,avg:mean(slice)};
    });
    return groups.map((g,i)=>({...g,delta:i?g.avg-groups[0].avg:0}));
  }
  function trend(rows){
    const deltas=rows.flatMap(row=>row.stats.slice(1).map(g=>g.delta));
    if(!deltas.length)return '没有可比较的记录';
    if(deltas.every(x=>x>0))return '各组均值都高于对照';
    if(deltas.every(x=>x<0))return '各组均值都低于对照';
    if(deltas.every(x=>x===0))return '各组均值与对照相同';
    return '组间变化方向不一致';
  }
  function indexData(data){
    const ids=new Map(),geo=new Map();
    function add(map,key,val){
      if(!map.has(key))map.set(key,[]);
      map.get(key).push(val);
    }
    for(const [gid,items] of Object.entries(data.ref)){
      for(const pair of items)for(const acc of pair)if(acc)add(ids,acc.split('.')[0],[+gid,acc]);
    }
    for(const [gid,items] of Object.entries(data.uni)){
      for(const [acc] of items)add(ids,acc,[+gid,acc]);
    }
    for(const [id,original,gids,values] of data.rows){
      for(const gid of gids)add(geo,gid,{id,original,values,shared:gids.length>1,gids});
    }
    return {ids,geo};
  }
  function resolve(raw,index,search,byId){
    const key=raw.toUpperCase();
    const cross=index.ids.get(key.split('.')[0]);
    const direct=/^(?:N[MRP]_|\d+$|ENS[GT]\d)/.test(key)?[]:search(key);
    const selected=cross?.filter(([,acc])=>!key.includes('.')||acc===key);
    if(cross&&!selected.length&&!direct.length){
      return {raw,issue:'版本不符，当前收录 '+[...new Set(cross.map(x=>x[1]))].join('、')};
    }
    const matches=selected?[...direct.filter(g=>g.symbol.toUpperCase()===key),...selected.map(([id])=>byId(id)).filter(Boolean)]:direct.length?direct:search(key);
    const unique=[...new Map(matches.map(g=>[g.id,g])).values()];
    if(!unique.length)return {raw,issue:'本地索引未匹配'};
    if(unique.length>1)return {raw,issue:'对应多个基因，请改用 Gene ID',candidates:unique};
    return {raw,g:unique[0],matched:selected?.map(x=>x[1]).join('、')||key};
  }
  // One row per observation, one column per sample. No inference of missing values.
  function parse(text){
    const lines=text.replace(/^\uFEFF/,'').trimEnd().split(/\r?\n/);
    const sep=lines[0].includes('\t')?'\t':',';
    function split(s){
      const cells=[];
      let field='',quoted=false;
      for(let i=0;i<s.length;i++){
        const c=s[i];
        if(c==='"'){
          if(quoted&&s[i+1]==='"'){field+='"';i++}
          else quoted=!quoted;
        }else if(!quoted&&c===sep){cells.push(field.trim());field=''}
        else field+=c;
      }
      if(quoted)throw Error('引号不配对，请检查表格。');
      return [...cells,field.trim()];
    }
    const h=split(lines[0]);
    if(!/^(gene|symbol|基因|基因名)$/i.test(h[0]))throw Error('第一列需要命名为 gene，第二列可选 id。');
    const start=/^(id|记录|探针)$/i.test(h[1])?2:1;
    const samples=h.slice(start);
    if(samples.length<2||samples.length>60||new Set(samples).size!==samples.length)throw Error('需要 2 至 60 个名称互不重复的样本。');
    const names=[],sizes=[];
    for(const label of samples){
      const key=label.match(/^(.{1,40})[_-]\d+$/)?.[1];
      if(!key)throw Error('样本名请用“组名_序号”，例如 control_1。');
      if(names.at(-1)!==key){
        if(names.includes(key))throw Error('请把同一组的样本列放在一起。');
        names.push(key);sizes.push(0);
      }
      sizes[sizes.length-1]++;
    }
    if(names.length<2||names.length>6)throw Error('需要 2 至 6 组，首组作为对照。');
    const records=new Map(),keys=new Set();
    if(lines.length<2||lines.length>50001)throw Error('请提供 1 至 50,000 行数据。');
    lines.slice(1).forEach((line,i)=>{
      const fields=split(line),raw=fields[0].toUpperCase(),id=start===2?fields[1]:String(i+1);
      const fail=reason=>{throw Error('第 '+(i+2)+' 行'+reason)};
      if(fields.length!==h.length)fail('列数与表头不一致。');
      if(!/^[\w.-]{1,64}$/.test(raw)||!id||id.length>100)fail('请检查基因和记录编号。');
      if(keys.has(raw+'|'+id))fail('基因和记录编号重复。');
      keys.add(raw+'|'+id);
      const values=fields.slice(start).map((v,k)=>{
        if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i.test(v)||!Number.isFinite(+v)||Math.abs(+v)>1e100)fail('的 '+samples[k]+' 缺值或不是有效数字。');
        return +v;
      });
      if(!records.has(raw))records.set(raw,[]);
      records.get(raw).push({id,values,original:raw});
    });
    return {samples,names,sizes,records};
  }
  return {group,trend,indexData,resolve,parse};
})();
if(typeof module!=='undefined')module.exports=StudyData;
