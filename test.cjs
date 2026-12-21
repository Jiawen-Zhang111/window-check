'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {spawnSync}=require('node:child_process');
const {check,inspect,InputError}=require('./check.js');
const bad=(s,code)=>assert.throws(()=>check(s),e=>e instanceof InputError&&e.code===code);
const id='5531bd1d-0abc-45b0-a450-934382da4511',urn='urn:uuid:'+id.toUpperCase();
const sample=s=>fs.readFileSync('examples/'+s,'utf8');
const a=check(sample('window.json'));
assert.deepEqual([a.clear,a.records,a.missing,a.missingFrom,a.dependent],[3,6,1,1,2]);
assert.equal(a.rows[2].missing[0],'receipt-17');
assert.equal(a.rows[4].via,1);
assert.equal(a.rows[0].via,3);
const b=check(sample('replies.jsonl'));
assert(b.complete);
assert.equal(b.aliases,1);
assert.equal(b.rows[0].id,urn);
assert.deepEqual(b.rows[1].aliases,[{reference:id,row:1}]);
assert.deepEqual(check(sample('loop.json')).rows.map(n=>n.state),['cycle','cycle','dependent','clear','clear']);
for(const [s,code] of [
 ['','empty'],['[]','empty'],['{}','invalid-shape'],['{"messages":[null]}','no-id'],
 ['{"id":" \\tfoo"}','invalid-id'],['{"id":"a\\u202db"}','invalid-id'],
 ['{"id":12}','invalid-id'],['{"id":"a","refs":"b"}','invalid-refs'],
 ['{"id":"urn:uuid:oops"}','invalid-uuid'],['{"id":null}','invalid-id'],
 ['{"id":"a","\\u0069d":"b"}','duplicate-key'],
 ['{"id":"a","payload":{"inReplyTo":"a","inReplyTo":"b"}}','duplicate-key'],
 ['{"id":"a","parent":"x","payload":{"inReplyTo":"y"}}','parent-conflict'],
 ['{"id":"a","threads":[]}','invalid-shape'],['{"id":"a"}\n123','no-id'],
 ['{"id":"a"}\n{"id":"a"}','identity-conflict'],['[{}','invalid-json'],
 [JSON.stringify([{id},{id:urn}]),'identity-conflict'],
 ['{"threads":[{"post":{"id":"p"},"replies":[{"id":"x","payload":{"inReplyTo":"z"}}]}]}','misplaced-reply'],
 ['{"threads":[{"post":{"id":"p"},"replies":[{"id":"x"}]}]}','invalid-thread'],
 ['['.repeat(129)+'0'+']'.repeat(129),'too-deep'],
 [' '.repeat(8*1024*1024+1),'too-large']
])bad(s,code);
assert.equal(check('{"id":"a","payload":{"x":"} \\" { [ ]"}}').clear,1);
assert.equal(check('\uFEFF{"id":"x"}\n\n{"id":"X","parent":"x"}\r\n').clear,2);
assert.equal(check('{"id":"a","refs":["Z","Z","z"]}').missing,2);
assert.equal(check('{"id":"a","refs":["b","a"]}').cycleMembers,1);
assert.equal(check('{"messages":[{"id":"__proto__"},{"id":"constructor","refs":["__proto__"]}]}').clear,2);
const source={threads:[{post:{id:urn},replies:[{id:'b',payload:{inReplyTo:id}}]}]};
const saved=JSON.stringify(source);
assert.equal(inspect(source).clear,2);
assert.equal(JSON.stringify(source),saved);
const call=text=>spawnSync(process.execPath,['window.cjs','--json','-'],{input:text});
for(const [text,status] of [[sample('window.json'),1],[sample('replies.jsonl'),0],['{"id":"a","id":"b"}',2],[Buffer.of(255),2]]){
  const r=call(text);
  assert.equal(r.status,status);JSON.parse(r.stdout);
}
// Independent reachability oracle. Paths of positive length that return to
// their starting row identify cycle members. The last column is an absent id.
let seed=492043;
const rand=n=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return (seed>>>8)%n};
let total=0;
for(let trial=0;trial<12000;trial++){
  const n=1+rand(13);
  const ids=Array.from({length:n+1},(_,i)=>String(i));
  const matrix=ids.slice(0,n).map(()=>ids.map(()=>rand(7)===0));
  const rows=matrix.map((r,i)=>({id:String(i),refs:ids.filter((_,j)=>r[j])}));
  const out=inspect(rows);
  const closure=matrix.map(r=>r.slice());
  for(let k=0;k<n;k++)for(let i=0;i<n;i++)if(closure[i][k])
    for(let j=0;j<=n;j++)closure[i][j]||=closure[k][j];
  for(let i=0;i<n;i++){
    const reachesCycle=closure.some((r,j)=>r[j]&&closure[i][j]);
    const state=matrix[i][n]?'missing':closure[i][i]?'cycle':closure[i][n]||reachesCycle?'dependent':'clear';
    const row=out.rows[i];
    assert.equal(row.state,state);assert.equal(!!row.cycle,closure[i][i]);
    if(row.via)assert(matrix[i][row.via-1]);
    for(let k=0;k<n;k++)assert.equal(!!row.cycle&&row.cycle===out.rows[k].cycle,closure[k][i]&&closure[i][k]);
  }
  total+=n;
}
const long=Array.from({length:50000},(_,i)=>({id:String(i),parent:String(i+1)}));
assert.equal(inspect(long).dependent,49999);
long[long.length-1].parent='0';
assert.equal(inspect(long).cycleMembers,50000);
console.log('12,000 graphs, '+total+' rows, two 50,000-row stress cases, validation and exit codes passed.');
