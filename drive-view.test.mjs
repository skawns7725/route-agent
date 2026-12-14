import assert from 'node:assert/strict';
import test from 'node:test';
import {makeTrack,camera} from './drive-view.mjs';
import {createDrive,exampleRoute} from './simulation.js';

test('perspective keeps the vehicle on axis through corners and the destination',()=>{
  const drive=createDrive(exampleRoute);
  const track=makeTrack(drive.path);
  for(const [width,height] of [[390,664],[844,390],[1366,768]]) {
    for(const p of drive.path) {
      const {project,cx,cy}=camera(track,p.meters,width,height);
      const here=project(track.frame(p.meters));
      assert.equal(here.x,cx);
      assert.ok(Math.abs(here.y-cy)<1e-6);
      assert.ok(project(track.frame(p.meters+5)).y<cy);
    }
  }
});

test('destination projects ahead of the vehicle until arrival even for a short trip',()=>{
  const track=makeTrack([{lat:36,lng:127,meters:0},{lat:36.0001,lng:127,meters:11}]);
  const {project,cy}=camera(track,0,375,667);
  const dest=project(track.frame(track.length));
  assert.ok(dest.depth>0 && dest.y<cy);
  assert.ok(project(track.frame(0),-1).x<project(track.frame(0),1).x);
});
