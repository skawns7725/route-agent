import test from 'node:test';
import assert from 'node:assert/strict';
import {createDrive,exampleRoute,sampleDrive,timeAtDistance} from './simulation.js';
import {buildNavigationPlan,readNavigation} from './navigation-guide.mjs';
import {along,localPoint} from './geo-map.mjs';
import {regions,buildings,streets} from './daejeon-data.mjs';

const drive=createDrive(exampleRoute);
const plan=buildNavigationPlan(drive);
const path=drive.path.map(p=>[...localPoint(p),p.meters]);
test('Daejeon: geometry, building and street layers cover an offline trip',()=>{
  assert.ok(path.length>250);
  assert.ok(drive.distanceMeters>13600&&drive.distanceMeters<13700);
  assert.ok(buildings.length>2000&&streets.length>7000&&regions.length>1000);
  for(const layer of [buildings,streets,regions])for(const row of layer){
    assert.ok(row.every(Number.isFinite));
    assert.ok(row.length%2===1);
  }
});
test('all 16 preview jumps select the requested instruction, including arrival',()=>{
  assert.equal(plan.steps.length,16);
  assert.equal(plan.steps[7].road,'한밭대로');
  for(const [i,step] of plan.steps.entries()){
    const target=step.meters-Math.min(100,(step.meters-(plan.steps[i-1]?.meters??0))*.85);
    const sample=sampleDrive(drive,timeAtDistance(drive,target));
    assert.equal(readNavigation(plan,sample.distanceProgress).index,i);
    const [x,y]=along(path,target),[east,north]=localPoint(sample.position);
    assert.ok(Math.hypot(x-east,y-north)<1e-5);
    assert.ok(Number.isFinite(sample.heading));
  }
  assert.equal(plan.steps.at(-1).type,101);
  assert.equal(sampleDrive(drive,timeAtDistance(drive,path.at(-1)[2])).stage,'arrived');
});
test('route progress holds during each illustrative red light',()=>{
  for(const stop of drive.checkpoints){
    const at=sampleDrive(drive,stop.arrival);
    const end=sampleDrive(drive,stop.departure);
    assert.ok(Math.abs(end.distanceProgress-at.distanceProgress)<1e-9);
  }
});
