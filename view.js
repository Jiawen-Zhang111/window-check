(function(){
'use strict';
const $=id=>document.getElementById(id);
const translated={
 code:'代码与命令行',title:'哪些记录缺了？',
 intro:'沿着导出文件的每条引用查找来源。某条记录缺失时，相关分支会标出来，其余记录仍可单独核对。',
 open:'打开本地文件',local:'文件留在当前页面',examples:'示例',gap:'收据缺失',cycle:'循环引用',alias:'UUID 别名',
 records:'记录',trail:'引用路径',save:'保存报告',ids:'报告包含标识符，省略消息正文。',
 lesson:'交接练习 · 引用都能找到，怎么还需要跟进？ →',syntax:'支持的格式与限制',bounds:'只检查引用关系，不能验证金额、签名或身份。'
};
const choices=[...document.querySelectorAll('[data-case]')];
const words=[...document.querySelectorAll('[data-t]')].map(e=>[e,e.textContent]);
let zh=new URL(location.href).searchParams.get('lang')==='zh',report=null,selected=0,
    example='',problem=null,only=false,shown=[],page=0,serial=0,busy=false;
const size=40;
const t=(a,b)=>zh?b:a;
const text=(id,v)=>{$(id).textContent=v};
const make=(tag,s,cls='')=>{
 const e=document.createElement(tag);e.textContent=s;if(cls)e.className=cls;return e;
};
const state=k=>({
 missing:t('Missing','引用缺失'),clear:t('Clear','已核对'),dependent:t('Affected','受影响'),cycle:t('Loop','在循环中')
})[k];
const short=n=>'#'+n;
function language(){
 document.documentElement.lang=zh?'zh-CN':'en';
 const linked=document.querySelector('script[src]')?'handover.html':'https://jiawen-zhang111.github.io/window-check/handover.html';
 $('exercise').href=linked+(zh?'?lang=zh':'');
 document.title=zh?'引用核对 · Window Check':'Window Check · Lattice Skiff';
 for(const [e,v] of words)e.textContent=zh?translated[e.dataset.t]:v;
 text('format',t('Use UTF-8 JSON or JSON Lines. Supply an array of objects or one per line. Each needs a unique string id. Put links in a refs array or use parent, parentId, inReplyTo or payload.inReplyTo.',
 '可用 UTF-8 的 JSON 数组或每行一个对象的 JSON Lines。每个对象的 id 要是唯一字符串。用 refs 数组表示多条引用，单条引用可用 parent、parentId、inReplyTo 或 payload.inReplyTo。'));
 text('formats',t('A messages array or a threads array of {post, replies} is also accepted. Bare UUIDs and UUID URNs are equivalent. Other IDs require exact matches. Undeclared fields are ignored.',
 '也接受含 messages 数组或 threads 数组的对象。每个主题要有 post 和 replies。普通 UUID 与带 urn:uuid: 前缀的写法可以匹配。其他 ID 必须完全一致。未列出的字段不参与核对。'));
 text('limits',t('Up to 50,000 records and 200,000 references. An absent record may be outside the export range. A complete file can still omit an entire branch.',
 '最多 50,000 条记录和 200,000 条引用。缺失的记录可能只是在导出范围外。整段分支从未导出的情况无法从文件内推断。'));
 text('lang',zh?'EN':'中文');$('lang').lang=zh?'en':'zh';
 $('samples').setAttribute('aria-label',t('Examples','示例'));
 $('back').setAttribute('aria-label',t('Previous page','上一页'));$('next').setAttribute('aria-label',t('Next page','下一页'));
}
function fault(e){
 const where=e.row?t(' at '+e.row,'，位置 '+e.row):'';
 if(e.code==='identity-conflict')return t(
  'Rows '+e.other+' and '+e.row+' claim the same ID. Resolve the conflict before tracing links.',
  '第 '+e.other+' 和第 '+e.row+' 条记录使用了同一个标识符。请先消除冲突。');
 const pairs={
  'invalid-json':['Check the JSON or JSON Lines syntax','请检查 JSON 或 JSON Lines 语法'],
  'invalid-utf8':['Save the file as UTF-8','请用 UTF-8 保存文件'],
  'too-large':['The file exceeds 8 MiB','文件超过 8 MiB'],
  'duplicate-key':['A JSON object repeats a field name','对象中有重复的字段名'],
  'invalid-id':['Use a nonempty string ID without spaces or control characters','请使用不含空格或控制字符的非空字符串标识符'],
  'invalid-uuid':['Malformed UUID URN','UUID URN 格式错误'],
  empty:['No records to check','没有可检查的记录'],
  'invalid-thread':['Invalid thread or reply','主题或回复格式有误'],
  'misplaced-reply':['Reply refers to a different post','回复指向另一个主题'],
  'parent-conflict':['Multiple parent fields disagree','多处父标识符不一致'],
  'no-id':['Each record needs an id','每条记录都需要 id'],
  'invalid-refs':['Use an array for refs','refs 必须是数组']
 };
 const msg=pairs[e.code]||['Review the accepted formats and limits','请核对格式与限制'];
 return t(...msg)+where+' ('+(e.code||'read-error')+')';
}
function updateSummary(){
 $('error').hidden=!problem&&!busy;
 $('panel').hidden=!report;
 text('error',problem?fault(problem):busy?t('Reading file…','正在读取文件…'):'');
 for(const b of choices)b.setAttribute('aria-pressed',String(example===b.dataset.case));
 if(!report)return;
 const source=example?t('Example','示例'):t('Local file','本地文件');
 text('label',source+' · '+(report.complete?t('All references resolve','全部引用均可找到来源'):t('Review needed','有记录需要复核')));
 $('label').className=report.complete?'clear':'';
 const nums=[report.records,report.links,report.aliases];
 text('total',nums[0]+t(' records',' 条记录')+' · '+nums[1]+t(' links',' 条引用')+' · '+nums[2]+t(' aliases',' 个别名'));
 $('counters').replaceChildren();
 for(const [v,title,cls] of [
  [report.clear,t('Clear rows','已核对记录'),'ok'],[report.missing,t('Missing links','缺失引用'),'bad'],
  [report.dependent,t('Affected rows','受影响记录'),'bad'],[report.cycles,t('Loops','循环'),'bad']
 ]){
   const d=make('div','','count '+(v?cls:''));
   d.append(make('b',String(v)),make('span',title));$('counters').append(d);
 }
}
function rowTitle(r){
 const label=state(r.state);
 return r.cycle&&r.missing.length?label+' + '+state('cycle'):label;
}
function rows(){
 text('filter',only?t('Show all','显示全部'):t('Issues only','只看异常'));
 $('filter').disabled=report.complete;
 const pages=Math.ceil(shown.length/size);
 $('pages').hidden=pages<2;
 $('back').disabled=!page;$('next').disabled=page>=pages-1;text('pg',(page+1)+' / '+pages);
 $('rows').replaceChildren();
 for(const r of shown.slice(page*size,page*size+size)){
  const e=make('button','','record '+r.state),label=make('span',r.id,'id');
  e.setAttribute('aria-pressed',String(selected===r.row));e.title=r.id;
  label.dir='auto';
  e.append(make('span',String(r.row),'idx'),label,make('span',rowTitle(r),'badge'));
  e.onclick=()=>{
   selected=r.row;
   for(const b of $('rows').children)b.setAttribute('aria-pressed',String(b===e));
   details();
   if(innerWidth<=750&&!matchMedia('(prefers-reduced-motion: reduce)').matches)
    $('readout').scrollIntoView({behavior:'smooth',block:'nearest'});
  };
  $('rows').append(e);
 }
}
function point(id,tag,cls=''){
 const line=make('div','','point '+cls),v=make('code',id);
 v.dir='auto';line.append(v,make('span',tag));
 if($('path').childElementCount){
  const arrow=make('div','↓','arrow');arrow.setAttribute('aria-hidden','true');$('path').append(arrow);
 }
 $('path').append(line);
}
function details(){
 let r=report.rows[selected-1];
 $('path').replaceChildren();$('path').scrollTop=0;
 text('row',short(r.row)+' / '+report.records);
 let count=0,total=0;
 if(r.state==='clear'){
  text('readout',r.aliases.length?t('UUID alias resolved','UUID 别名匹配成功'):r.to.length?t('Every link has a source','这条记录的所有引用都能找到来源'):t('No outgoing references','这条记录未列出引用'));
  point(r.id,short(r.row),'found');
  if(r.to.length){
   const j=r.aliases[0]?.row||r.to[0];
   point(report.rows[j-1].id,short(j),'found');
  }
  text('annotation',r.aliases.length?t('The UUID matches after removing the URN prefix and comparing case-insensitively. Original values stay intact.','查找时忽略 UUID 前缀和字母大小写，文件中保留原值。'):
    r.to.length?t('This row has '+r.to.length+' outgoing link(s). The first is shown. The saved report lists them all.','此记录引用了 '+r.to.length+' 条记录。这里只显示第一条，完整清单可以保存。'):
    t('Only declared reference fields are checked. See the formats below.','核对范围只包括指定的引用字段，详见下方格式说明。'));
  return;
 }
 while(r.via){
  if(count<5)point(r.id,short(r.row));
  count++;r=report.rows[r.via-1];
 }
 if(count>5)point('…',t((count-5)+' more hops','另有 '+(count-5)+' 层'));
 point(r.id,short(r.row));
 if(r.missing.length){
  text('readout',count?t('A linked row is missing a source','上游记录有缺失引用'):t('Reference outside this file','文件内找不到这条引用'));
  point(r.missing[0],t('Missing','未找到'),'problem');
  const n=r.missing.length;
  text('annotation',t('Row '+r.row+' has '+n+' missing link'+(n===1?'':'s')+'. Check whether the export starts too late or the source ID changed.',
     '第 '+r.row+' 条记录缺少 '+n+' 条引用。请检查导出起点是否过晚，或来源 ID 是否改变。')+
     (r.cycle?t(' The row also belongs to a loop.',' 此记录也处于循环中。'):''));
 }else{
  text('readout',t('References form a loop','引用形成循环'));
  const j=r.to.find(i=>report.rows[i-1].cycle===r.cycle);
  point(report.rows[j-1].id,t('Same loop','同一循环')+' · '+short(j),'problem');
  total=report.rows.reduce((n,z)=>n+(z.cycle===r.cycle?1:0),0);
  text('annotation',t('Loop '+r.cycle+' contains '+total+' row(s). Follow the outgoing references in the report to decide which link needs attention.',
   '第 '+r.cycle+' 组循环共 '+total+' 条记录。请沿报告中的引用关系检查哪一条需要修正。'));
 }
}

function paint(){
 updateSummary();
 if(report){rows();details()}
}
function fail(e){
 problem=e instanceof WindowCheck.InputError?e:{code:'read-error'};
 busy=false;report=null;shown=[];example='';$('rows').replaceChildren();
 $('path').replaceChildren();text('annotation','');text('readout','');
 paint();
}
function load(text,name=''){
 try{
  report=WindowCheck.check(text);busy=false;problem=null;example=name;page=0;only=false;shown=report.rows;
  selected=(shown.find(v=>v.missing.length)||shown.find(v=>v.cycle)||shown.find(v=>v.aliases.length)||shown[0]).row;
  page=Math.floor((selected-1)/size);
  paint();$('rows').scrollTop=0;
  const item=$('rows').querySelector('[aria-pressed="true"]');
  if(item&&$('rows').scrollHeight>$('rows').clientHeight)
    $('rows').scrollTop=item.getBoundingClientRect().top-$('rows').getBoundingClientRect().top-40;
 }catch(e){fail(e)}
}
function pick(key){
 serial++;load(window.WindowSamples[key],key);
}
function first(){selected=shown[page*size].row;rows();details();$('rows').scrollTop=0}
$('filter').onclick=()=>{only=!only;shown=only?report.rows.filter(n=>n.state!=='clear'):report.rows;page=0;first()};
$('back').onclick=()=>{if(page>0){page--;first()}};
$('next').onclick=()=>{if((page+1)*size<shown.length){page++;first()}};
$('lang').onclick=()=>{zh=!zh;language();paint()};
for(const b of choices)b.onclick=()=>pick(b.dataset.case);
$('open').onclick=()=>{$('file').value='';$('file').click()};
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 const token=++serial;
 $('file').value='';
 busy=true;report=null;shown=[];problem=null;example='';updateSummary();
 try{
  if(f.size>WindowCheck.limits.bytes)throw new WindowCheck.InputError('too-large');
  const bytes=await f.arrayBuffer();
  if(token!==serial)return;
  let source;
  try{source=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes)}
  catch{throw new WindowCheck.InputError('invalid-utf8')}
  load(source);
 }catch(e){if(token===serial)fail(e)}
};
$('save').onclick=()=>{
 if(!report)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json'}));
 const a=make('a','');a.download='window-report.json';a.href=url;a.click();
 setTimeout(()=>URL.revokeObjectURL(url),35000);
};
language();pick('window');
})();
