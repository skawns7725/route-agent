/* Run with Node and Playwright installed. No external map or routing requests. */
const {chromium,webkit,devices}=require('playwright');
const {handler}=require('./serve.cjs');
const assert=require('node:assert/strict');
const http=require('node:http');
const path=require('node:path');
const fs=require('node:fs');

function fakeSDK(){
  const lines=window.lines=new Set();
  class Overlay {
    constructor(opts){Object.assign(this,opts)}
    setMap(map){this.map=map;if(!map)lines.delete(this)}
    setPosition(pos){this.position=pos}
    setOptions(opts){Object.assign(this,opts)}
    setContent(){}
  }
  window.kakao={maps:{
    load:f=>f(),MapTypeId:{ROADMAP:1,HYBRID:2},
    Map:class {
      relayout(){} setCenter(){} setMapTypeId(){} getCenter(){return {}} setLevel(){}
      getLevel(){return 4} setBounds(){} panTo(){} setDraggable(){} setZoomable(){}
    },
    LatLng:class {},LatLngBounds:class {extend(){}},
    Polyline:class extends Overlay {constructor(opts){super(opts);lines.add(this)}},
    Marker:Overlay,CustomOverlay:Overlay,
    event:{addListener:(o,k,f)=>o[k]=f,removeListener:(o,k)=>delete o[k]}
  }};
}
const results={
  fetchedAt:new Date().toISOString(),
  options:['fast','short','traffic','free'].map((kind,i)=>({
    kind,traffic:{share:.1},route:{
      summary:{duration:24+i,distance:300+i,fare:{toll:i?0:1000}},
      sections:[{roads:[{name:'시험로',distance:300,vertexes:[127.4,36.3,127.401,36.301+(i%2)*.001,127.402,36.302]}]}]
    }
  }))
};
async function run(engine,device,origin){
  const browser=await engine.launch();
  const page=await browser.newPage({...devices[device],locale:'ko-KR'});
  const errors=[];
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  let calls=0,offline=false;
  const capture=async label=>{
    if(!process.env.NAV_SHOTS)return;
    fs.mkdirSync(process.env.NAV_SHOTS,{recursive:true});
    await page.screenshot({path:path.join(process.env.NAV_SHOTS,device+'-'+label+'.png'),scale:'css'});
  };
  try {
    await page.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.hostname==='dapi.kakao.com')return r.fulfill({contentType:'application/javascript',body:'('+fakeSDK.toString()+')()'});
      if(url.origin!==origin)return r.abort();
      if(url.pathname==='/api/map-config')return r.fulfill({json:{javascriptKey:offline?'':'fixture'}});
      if(url.pathname==='/api/places'){
        const name=url.searchParams.get('keyword');
        return r.fulfill({json:{places:[{name,lat:name==='용운동'?36.3:36.302,lng:name==='용운동'?127.4:127.402}]}});
      }
      if(url.pathname==='/api/route-comparison'){
        calls++;
        return r.fulfill({json:results});
      }
      if(url.pathname.startsWith('/api/'))return r.fulfill({json:{}});
      return r.continue();
    });
    await page.goto(origin);
    await page.locator('[data-panel="route"]').tap();
    const pick=async (slot,name)=>{
      await page.fill('#route-'+slot+' input',name);
      await page.locator('#route-'+slot+' .route-place-option').first().tap();
    };
    await pick('start','용운동');
    assert.equal(calls,0);
    await pick('end','충남대');
    const selected='.route-option[aria-pressed="true"]';
    await page.waitForSelector(selected);
    assert.equal(calls,1);
    assert.equal(await page.locator('.route-option').count(),4);
    assert.equal(await page.locator(selected).count(),1);
    assert.equal(await page.evaluate(()=>window.lines.size),2);
    await page.evaluate(()=>[...window.lines].find(l=>l.click).click());
    assert.match(await page.textContent(selected),/짧은 길/);
    await page.locator('.route-option').filter({hasText:'무료도로'}).tap();
    assert.match(await page.textContent('#routeSummaryMetrics'),/무료도로/);
    await capture('routes');
    await page.locator('#routeSimulation').tap();
    await page.locator('#playbackToggle').tap();
    assert.equal(await page.textContent('#playbackState'),'일시정지');
    await page.locator('#playbackToggle').tap();
    await page.locator('[data-rate="8"]').tap();
    await page.waitForFunction(()=>document.querySelector('#playbackProgress').value>0);
    assert.equal(await page.evaluate(()=>[...lines].filter(l=>l.click).length),0);
    await page.waitForFunction(()=>document.querySelector('#playbackProgress').value===1,null,{timeout:32000});
    await capture('arrival');
    assert.equal(await page.locator('#playbackRestart').isVisible(),true);
    assert.doesNotMatch(await page.textContent('#nextSignal'),/undefined|TypeError/);
    await page.locator('[data-navigation-exit]').tap();
    assert.equal(await page.evaluate(()=>lines.size),2);
    await page.evaluate(()=>{document.getElementById('routeSwap').click();document.getElementById('routeSearch').click()});
    await page.waitForSelector(selected);
    await page.waitForTimeout(500);
    assert.equal(calls,2);
    // Hold an old response even if aborted: only the newest request may paint.
    await page.evaluate(()=>{
      const fetch=window.fetch;
      window.fetch=async(url,options)=>{
        if (!url.startsWith('/api/route-comparison')) return fetch(url,options);
        window.fetch=fetch;
        const response=await fetch(url);
        await new Promise(resolve=>window.releaseOld=resolve);
        return response;
      };
      document.getElementById('routeSearch').click();
    });
    await page.waitForFunction(()=>!!window.releaseOld);
    await page.locator('#routeSwap').tap();
    await page.waitForSelector(selected);
    await page.locator('.route-option').filter({hasText:'무료도로'}).tap();
    await page.evaluate(()=>window.releaseOld());
    await page.waitForTimeout(400);
    assert.match(await page.textContent(selected),/무료도로/);
    assert.equal(calls,4);
    await page.evaluate(()=>{document.getElementById('routeSwap').click();document.getElementById('routeVia').click()});
    await page.waitForTimeout(500);
    assert.equal(calls,4);
    assert.equal(await page.locator('.route-option').count(),0);
    offline=true;
    await page.clock.install();
    await page.reload();
    await page.locator('[data-panel="simulation"]').tap();
    await page.locator('#playExample').tap();
    assert.equal(await page.textContent('.drive-goal strong'),'충남대');
    assert.ok(await page.locator('.geo-map').isVisible());
    await page.locator('[data-act="fit"]').tap();
    assert.equal(await page.textContent('[data-act="fit"]'),'내 위치');
    await capture('overview');
    await page.locator('[data-act="fit"]').tap();
    await page.locator('[data-act="in"]').tap();
    await page.locator('[data-act="out"]').tap();
    assert.ok(await page.locator('.drive-landscape').isVisible());
    await page.locator('.drive-banner button').tap();
    assert.ok(!await page.locator('.drive-landscape').isVisible());
    await page.locator('.drive-banner button').tap();
    await page.locator('[data-rate="8"]').tap();
    await page.clock.fastForward(44000);
    await page.waitForFunction(()=>document.querySelector('#playbackProgress').value>.25);
    assert.equal(await page.textContent('[data-navigation-speed]'),'40');
    await capture('offline');
    await page.clock.fastForward(130000);
    await page.waitForFunction(()=>document.querySelector('#playbackProgress').value===1);
    assert.match(await page.textContent('#playbackState'),/도착/);
    assert.equal(await page.textContent('.drive-goal span'),'목적지 도착');
    await capture('offline-arrival');
    await page.locator('.preview-turns').tap();
    assert.equal(await page.locator('.trip-turns div button').count(),16);
    await page.locator('.trip-turns div button').filter({hasText:'한밭대로'}).tap();
    assert.equal(await page.textContent('[data-guide-road]'),'한밭대로');
    await page.locator('#playbackToggle').tap();
    await capture('turn');
    await page.locator('#playbackSeek').focus();
    await page.keyboard.press('Home');
    await page.waitForFunction(()=>document.querySelector('#playbackProgress').value===0);
    assert.equal(await page.textContent('[data-navigation-speed]'),'0');
    assert.ok(await page.locator('#playbackToggle').isVisible());
    await page.locator('#playbackToggle').tap();
    await page.clock.fastForward(1500);
    assert.ok(await page.locator('#playbackProgress').evaluate(el=>el.value>0));
    await page.locator('[data-navigation-exit]').tap();
    assert.ok(!await page.locator('.drive-banner').isVisible());
    assert.deepEqual(errors,[]);
    console.log(device,browser.version(),'PASS',calls,'comparisons, simulation reached arrival');
  } catch(e) {
    console.error(device,e.message.slice(0,650),await page.locator('#routeStatus').textContent().catch(()=>null));
    await capture('failed');
    process.exitCode=1;
  } finally {await browser.close()}
}
const server=http.createServer(handler);
server.listen(0,'127.0.0.1',async()=>{
  const origin='http://127.0.0.1:'+server.address().port;
  try{await Promise.all([run(chromium,'Pixel 7',origin),run(webkit,'iPhone 14',origin)])}
  finally{server.close()}
});
