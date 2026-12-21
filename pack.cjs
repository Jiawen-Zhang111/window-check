'use strict';
const fs=require('node:fs'),hash=s=>require('node:crypto').createHash('sha256').update(s).digest('base64');
const dict={};
for(const [key,name] of [['window','window.json'],['loop','loop.json'],['replies','replies.jsonl']]){
 dict[key]=fs.readFileSync('examples/'+name,'utf8');
}
fs.writeFileSync('samples.js','window.WindowSamples='+JSON.stringify(dict).replace(/</g,'\\u003c')+';\n');
if(process.argv[2]){
 let html=fs.readFileSync('index.html','utf8');
 const script=[];
 for(const f of ['check.js','samples.js','view.js']){
  const v=fs.readFileSync(f,'utf8');
  if(/<\/script/i.test(v))throw Error('inline script');
  script.push("'sha256-"+hash(v)+"'");
  html=html.replace('<script src="'+f+'"></script>',()=>'<script>'+v+'</script>');
 }
 const css=fs.readFileSync('window.css','utf8');
 html=html.replace('<link rel="stylesheet" href="window.css">',()=>'<style>'+css+'</style>')
  .replace("script-src 'self'; style-src 'self';","script-src "+script.join(' ')+"; style-src 'sha256-"+hash(css)+"';")
  .replace(".get('lang')==='zh'",".get('lang')!=='en'");
 const from=fs.readFileSync('view.js','utf8');
 html=html.replace(hash(from),hash(from.replace(".get('lang')==='zh'",".get('lang')!=='en'")));
 fs.writeFileSync(process.argv[2],html,{mode:0o600,flag:'wx'});
}
