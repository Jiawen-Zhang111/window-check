/* Window Check · MIT · Lattice Skiff. No network, I/O or mutation of source records. */
(function(root,build){
  const api=build();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.WindowCheck=api;
})(globalThis,function(){
'use strict';
const limits=Object.freeze({bytes:8*1024*1024,nodes:50000,links:200000,depth:128,id:256});
class InputError extends Error {
  constructor(code,row=0,other=0){
    super(code);
    Object.assign(this,{name:'InputError',code,row,other});
  }
}
function requireInput(value,code,row,other){
  if(!value)throw new InputError(code,row,other);
}
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const has=(v,k)=>Object.prototype.hasOwnProperty.call(v,k);

// Only UUIDs compare case-insensitively. A URN prefix is stripped at lookup time.
const uuid=/^(?:urn:uuid:)?([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})$/i;
function key(s,row){
  requireInput(typeof s==='string'&&s.length>0&&s.length<=limits.id&&
    !/[\s\p{Cc}\p{Cf}\p{Cs}]/u.test(s),'invalid-id',row);
  const m=uuid.exec(s);
  requireInput(m||!/^urn:uuid:/i.test(s),'invalid-uuid',row);
  return m?m[1].toLowerCase():s;
}
// Called only after JSON.parse has accepted the syntax. Walk the punctuation
// outside strings. Duplicate object keys must fail before selecting a record.
function inspectKeys(text,row){
  const stack=[];
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='{'||c==='['){
      stack.push(c==='{'?new Set():null);
      requireInput(stack.length<=limits.depth,'too-deep',row);
    }else if(c==='}'||c===']')stack.pop();
    else if(c==='"'){
      const a=i;
      while(text[++i]!=='"')if(text[i]==='\\')i++;
      let n=i+1;
      while(n<text.length&&/\s/.test(text[n]))n++;
      if(text[n]!==':')continue;
      const k=JSON.parse(text.slice(a,i+1)),names=stack[stack.length-1];
      requireInput(!names.has(k),'duplicate-key',row);
      names.add(k);
    }
  }
}
function parse(text){
  requireInput(typeof text==='string'&&text.length<=limits.bytes&&
    new TextEncoder().encode(text).length<=limits.bytes,'too-large');
  text=text.replace(/^\uFEFF/,'');
  requireInput(text.trim(),'empty');
  let root;
  try{root=JSON.parse(text)}
  catch{
    const rows=[];
    let n=0;
    for(const line of text.split('\n')){
      n++;
      if(!line.trim())continue;
      let r;
      try{r=JSON.parse(line)}catch{throw new InputError('invalid-json',n)}
      inspectKeys(line,n);
      rows.push(r);
      requireInput(rows.length<=limits.nodes,'too-many-rows',n);
    }
    return rows;
  }
  inspectKeys(text,0);
  return root;
}
function unpack(v){
  if(Array.isArray(v))return v;
  requireInput(object(v),'invalid-shape');
  const kinds=['id','messages','threads'].filter(k=>has(v,k));
  requireInput(kinds.length===1,'invalid-shape');
  if('id' in v)return [v];
  if('messages' in v){
    requireInput(Array.isArray(v.messages),'invalid-shape');
    return v.messages;
  }
  requireInput(Array.isArray(v.threads),'invalid-shape');
  const rows=[];
  for(const t of v.threads){
    requireInput(object(t)&&object(t.post)&&Array.isArray(t.replies),'invalid-thread',rows.length+1);
    rows.push(t.post);
    for(const r of t.replies){
      requireInput(object(r)&&object(r.payload)&&has(r.payload,'inReplyTo')&&
        typeof r.payload.inReplyTo==='string','invalid-thread',rows.length+1);
      requireInput(key(r.payload.inReplyTo,rows.length+1)===key(t.post.id,rows.length),
                   'misplaced-reply',rows.length+1);
      rows.push(r);
    }
    requireInput(rows.length<=limits.nodes,'too-many-rows');
  }
  return rows;
}
function dependencies(r,row){
  const v=[];
  for(const k of ['parent','parentId','inReplyTo']){
    if(has(r,k)&&r[k]!==null)v.push(r[k]);
  }
  if(object(r.payload)&&has(r.payload,'inReplyTo')&&r.payload.inReplyTo!==null)v.push(r.payload.inReplyTo);
  requireInput(v.length<=1||v.every(t=>key(t,row)===key(v[0],row)),'parent-conflict',row);
  const list=has(r,'refs')?r.refs:[];
  requireInput(Array.isArray(list),'invalid-refs',row);
  return v.concat(list);
}
// Iterative Kosaraju, including self-loops. Components select the exact cycle
// members. A separate reverse walk propagates uncertainty to their callers.
function cycles(nodes,uses){
  const seen=new Uint8Array(nodes.length),finished=[];
  for(let i=0;i<nodes.length;i++){
    if(seen[i])continue;
    seen[i]=1;
    const stack=[{i,n:0}];
    while(stack.length){
      const top=stack[stack.length-1],deps=nodes[top.i].to;
      if(top.n===deps.length){
        finished.push(top.i);
        stack.pop();
        continue;
      }
      const j=deps[top.n++];
      if(!seen[j]){seen[j]=1;stack.push({i:j,n:0})}
    }
  }
  seen.fill(0);
  let count=0;
  while(finished.length){
    const i=finished.pop();
    if(seen[i])continue;
    const stack=[i],group=[];
    seen[i]=1;
    while(stack.length){
      const v=stack.pop();
      group.push(v);
      for(const j of uses[v])if(!seen[j]){seen[j]=1;stack.push(j)}
    }
    if(group.length>1||nodes[i].to.includes(i)){
      count++;
      for(const j of group)nodes[j].cycle=count;
    }
  }
  return count;
}
function inspect(input){
  const rows=unpack(input);
  requireInput(rows.length,'empty');
  requireInput(rows.length<=limits.nodes,'too-many-rows');
  const lookup=new Map(),nodes=[],uses=[];
  for(const [i,r] of rows.entries()){
    const row=i+1;
    requireInput(object(r)&&has(r,'id'),'no-id',row);
    const id=key(r.id,row);
    if(lookup.has(id))throw new InputError('identity-conflict',row,lookup.get(id)+1);
    lookup.set(id,i);
    nodes.push({row,id:r.id,to:[],missing:[],aliases:[],cycle:0,via:null});
    uses.push([]);
  }
  let links=0,absent=0,aliases=0,rawLinks=0;
  for(const [i,r] of rows.entries()){
    const node=nodes[i],refs=dependencies(r,i+1),unique=new Set();
    rawLinks+=refs.length;
    requireInput(rawLinks<=limits.links,'too-many-links',i+1);
    for(const reference of refs){
      const k=key(reference,i+1);
      if(unique.has(k))continue;
      unique.add(k);links++;
      const j=lookup.get(k);
      if(j===undefined){
        node.missing.push(reference);absent++;
      }else{
        node.to.push(j);
        uses[j].push(i);
        if(nodes[j].id!==reference){node.aliases.push({reference,row:j+1});aliases++}
      }
    }
  }
  const components=cycles(nodes,uses),queue=[];
  let loops=0,gaps=0;
  for(const [i,r] of nodes.entries()){
    if(r.cycle)loops++;
    if(r.missing.length)gaps++;
    if(r.cycle||r.missing.length)queue.push(i);
  }
  const direct=queue.length;
  for(let q=0;q<queue.length;q++){
    const i=queue[q];
    for(const j of uses[i]){
      const r=nodes[j];
      if(r.via||r.cycle||r.missing.length)continue;
      r.via=i+1;queue.push(j);
    }
  }
  for(const n of nodes){
    n.state=n.missing.length?'missing':n.cycle?'cycle':n.via?'dependent':'clear';
    n.to=n.to.map(j=>j+1);
  }
  return {
    complete:!queue.length,records:nodes.length,links,aliases,missing:absent,
    missingFrom:gaps,cycles:components,cycleMembers:loops,dependent:queue.length-direct,
    clear:nodes.length-queue.length,rows:nodes
  };
}
const check=text=>inspect(parse(text));
return Object.freeze({check,parse,inspect,InputError,limits});
});
