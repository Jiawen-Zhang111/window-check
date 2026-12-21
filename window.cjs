#!/usr/bin/env node
'use strict';
const fs=require('node:fs');
const {check,limits,InputError}=require('./check.js');
const args=process.argv.slice(2),json=args[0]==='--json';
if(json)args.shift();
const emit=line=>process.stdout.write(line+'\n');
const quote=s=>JSON.stringify(s);
function run(){
  if(args.length!==1||args[0]==='--help'){
    emit('Usage  node window.cjs [--json] <path or ->');
    emit('Exit 0 complete, 1 missing links or cycles, 2 input error.');
    return args[0]==='--help'?0:2;
  }
  const path=args[0];
  if(path!=='-'&&!fs.statSync(path).isFile())throw new InputError('regular-file-only');
  const fd=path==='-'?0:fs.openSync(path,'r');
  let text;
  try{
    const bytes=Buffer.alloc(limits.bytes+1);
    let used=0,n;
    while((n=fs.readSync(fd,bytes,used,bytes.length-used,null))>0){
      used+=n;
      if(used>limits.bytes)throw new InputError('too-large');
    }
    try{text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes.subarray(0,used))}
    catch{throw new InputError('invalid-utf8')}
  }finally{
    if(path!=='-')fs.closeSync(fd);
  }
  const report=check(text);
  if(json)emit(JSON.stringify(report));
  else{
    emit((report.complete?'CLEAR':'INCOMPLETE')+'  '+report.clear+'/'+report.records+
         ' records clear, '+report.links+' links, '+report.aliases+' UUID aliases');
    for(const r of report.rows){
      const head='#'+r.row+' '+quote(r.id);
      for(const id of r.missing)emit('MISSING    '+head+' -> '+quote(id)+' outside this window');
      if(r.cycle)emit('CYCLE      '+head+' in loop '+r.cycle);
      if(r.via)emit('DEPENDENT  '+head+' via #'+r.via);
    }
  }
  return report.complete?0:1;
}
try{process.exitCode=run()}
catch(error){
  const {code,row,other}=error instanceof InputError?error:new InputError('read-error');
  if(json)emit(JSON.stringify({error:code,row,other}));
  else process.stderr.write('STOP  '+code+(row?' at '+row:'')+(other?' (first at '+other+')':'')+'\n');
  process.exitCode=2;
}
