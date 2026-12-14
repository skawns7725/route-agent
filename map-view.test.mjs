import test from 'node:test';
import assert from 'node:assert/strict';
import {createMap} from './map-view.js';

function mapFixture(t) {
  const overlays = [];
  const lines = [];
  const attributes = new Map();
  const button = {disabled:true,setAttribute:(name,value)=>attributes.set(name,value)};
  const elements = new Map([
    ['exampleMap',{getContext:()=>null,addEventListener(){}}],
    ['mapTrafficToggle',button],
    ['workspace',{classList:{toggle(){},remove(){},add(){}},style:{removeProperty(){},setProperty(){}},append(){}}]
  ]);
  const replaceGlobal = (name,value)=>{
    const descriptor = Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,writable:true,value});
    t.after(()=>{
      if (descriptor) Object.defineProperty(globalThis,name,descriptor);
      else delete globalThis[name];
    });
  };
  replaceGlobal('document',{
    getElementById(id) {
      if (!elements.has(id)) elements.set(id,{getBoundingClientRect:()=>({width:0,height:0})});
      return elements.get(id);
    },
    querySelector:()=>({}),
    createElement:()=>({setAttribute(){}}),
    head:{append:script=>queueMicrotask(()=>script.onload())}
  });
  replaceGlobal('window',{kakao:{maps:{
    load:onReady=>onReady(),
    Map:class {
      relayout() {}
      getCenter() {}
      getLevel() {return 3;}
      setCenter() {}
      setLevel() {}
      setZoomable() {}
      setDraggable() {}
      setBounds(bounds) {this.bounds=bounds;}
      addOverlayMapTypeId(id) {overlays.push(['add',id]);}
      removeOverlayMapTypeId(id) {overlays.push(['remove',id]);}
    },
    LatLng:class {constructor(lat,lng){Object.assign(this,{lat,lng});}},
    LatLngBounds:class {
      points = [];
      extend(point) {this.points.push(point);}
    },
    Polyline:class {
      constructor(opts){Object.assign(this,opts);lines.push(this);}
      setMap(map){this.map=map;}
    },
    event:{
      addListener(target,name,action){target[name]=action;},
      removeListener(target,name,action){assert.equal(target[name],action);delete target[name];}
    },
    MapTypeId:{TRAFFIC:7}
  }}});
  replaceGlobal('ResizeObserver',class {observe(){}});
  replaceGlobal('getComputedStyle',()=>({getPropertyValue:()=>'#3366aa'}));
  replaceGlobal('requestAnimationFrame',()=>1);
  replaceGlobal('matchMedia',()=>({matches:true}));
  t.mock.method(globalThis,'fetch',async()=>({ok:true,json:async()=>({javascriptKey:'test-key'})}));
  const map = createMap([]);
  return {map,lines,button,attributes,overlays};
}

test('enables and removes the Kakao traffic overlay through the map control', async t=>{
  const {map,button,overlays,attributes}=mapFixture(t);
  assert.equal(button.disabled,true);
  button.onclick();
  assert.deepEqual(overlays,[]);
  await map.connect();
  assert.equal(button.disabled,false);
  button.onclick();
  assert.equal(attributes.get('aria-pressed'),'true');
  button.onclick();
  assert.equal(attributes.get('aria-pressed'),'false');
  assert.deepEqual(overlays,[['add',7],['remove',7]]);
});

test('distinct alternatives are selectable under the selected line and fit the comparison bounds',async t=>{
  const {map,lines}=mapFixture(t);
  const path = lat=>[{lat:36,lng:127},{lat,lng:127.5},{lat:36,lng:128}];
  const points = path(36);
  const selected = [];
  map.setRoute({points,alternatives:[36,37,37,38,39,40].map((lat,i)=>({
    points:path(lat),onSelect:()=>selected.push(i)
  }))});
  await map.connect();
  assert.deepEqual(lines.map(line=>line.path[1].lat),[37,38,39,36]);
  assert.deepEqual(lines.map(line=>line.zIndex),[0,0,0,1]);
  map.focusRoute(points);
  assert.deepEqual(lines[0].map.bounds.points.map(p=>p.lat).filter(lat=>lat!==36),[37,38,39]);
  const stale = lines[0].click;
  stale();
  assert.deepEqual(selected,[1]);
  map.setRoute({points,alternatives:[{points:path(36)},{points:[]}]});
  assert.equal(lines.filter(line=>line.map).length,1);
  assert.equal(lines[0].click,undefined);
  stale();
  assert.deepEqual(selected,[1]);
  map.setRoute({points:[]});
  assert.ok(lines.every(line=>line.map===null));
});

test('simulation and GPS hide alternatives and restore the comparison after rerouting',async t=>{
  const {map,lines}=mapFixture(t);
  await map.connect();
  const points = [{lat:36,lng:127},{lat:37,lng:128}];
  const detour = [points[0],{lat:36.1,lng:127.8},points[1]];
  let clicks = 0;
  map.setRoute({points,alternatives:[{points:detour,onSelect:()=>clicks++}]});
  const active = ()=>lines.filter(line=>line.map);
  for (const owner of ['simulation','gps']) {
    const stale = active()[0].click;
    map.setNavigationMode(owner);
    assert.equal(active().length,1);
    stale();
    assert.equal(clicks,0);
    if (owner==='gps') map.setRoute({points:detour});
    map.setNavigationMode(null);
    if (owner==='gps') {
      assert.equal(active().length,1);
      map.setRoute({points});
    }
    assert.equal(active().length,2);
  }
  active()[0].click();
  assert.equal(clicks,1);
});
