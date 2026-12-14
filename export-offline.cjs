// Bundle the static local module graph for file:// playback. No server or SDK keys.
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const imports={};
function bundle(file) {
  if(imports[file])return;
  const source=read(file).replace(/from '\.\/([\w.-]+)'/g,(_,name)=>{
    bundle(name);
    return "from '"+name+"'";
  });
  imports[file]='data:text/javascript;base64,'+Buffer.from(source).toString('base64');
}
bundle('app.js');
const html=read('route-agent-demo.html')
  .replace('<html lang="ko">','<html lang="ko" data-offline-trip>')
  .replace('<title>가는 길에 — 지도</title>','<title>가는 길에 · 대전 3D 모의주행</title>')
  .replace('<link rel="stylesheet" href="/map.css">',()=>'<style>'+read('map.css')+'</style>')
  .replace('<script type="module" src="/app.js"></script>',()=>'<script type="importmap">'+JSON.stringify({imports})+'</script><script type="module">import "app.js"</script>');
const target=process.argv[2];
if(!target?.endsWith('.html')||path.resolve(target)===path.join(__dirname,'route-agent-demo.html'))throw Error('새 HTML 파일의 경로를 지정해 주세요.');
fs.writeFileSync(target,html,{flag:'wx'});
