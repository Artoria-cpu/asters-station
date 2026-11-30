import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { createGazeGraph, createGazeState, advanceGazeRoute, sampleGaze, needsGazeBlend } from '../dist/gaze-motion.js';

const arc = JSON.parse(gunzipSync(await readFile(new URL('../dist/character-gaze-arc.json.gz', import.meta.url))));
const continuous = JSON.parse(gunzipSync(await readFile(new URL('../dist/character-gaze-continuous.json.gz', import.meta.url))));
const diagonal = JSON.parse(gunzipSync(await readFile(new URL('../dist/character-diagonal.json.gz', import.meta.url))));
const opposite = JSON.parse(gunzipSync(await readFile(new URL('../dist/character-diagonal-opposite.json.gz', import.meta.url))));
const graph = createGazeGraph(arc, continuous, diagonal, opposite);
const settle = (from, target) => {
  let state = from;
  for (let i = 0; i < 180 && state.node !== target; i++) state = advanceGazeRoute(state, target, 1 / 60, graph);
  assert.equal(state.node, target);
  return state;
};
const held = name => settle(createGazeState(graph), name);
function travel(from, to) {
  let state = held(from), elapsed = 0;
  const samples = [];
  while (state.node !== to && elapsed < 3) {
    const input = state, prior = structuredClone(state);
    state = advanceGazeRoute(input, to, 1 / 120, graph);
    assert.deepEqual(input, prior, 'input states remain available to the caller');
    samples.push(sampleGaze(state, graph)); elapsed += 1 / 120;
  }
  assert.equal(state.node, to);
  return { state, samples, elapsed };
}

test('horizontal turns join the new left take and original right take without a central pause', () => {
  for (const [from, to] of [['left', 'right'], ['right', 'left']]) {
    const result = travel(from, to);
    assert(result.samples.every(sample => sample.source === 'continuous'));
    assert(result.samples.every(sample => !/up|down|lower|upper/.test(sample.route)));
    assert(result.elapsed >= .99 && result.elapsed <= 1.02);
    assert(result.samples.every(sample=>sample.take==='horizontal'));
    const sign = to === 'left' ? -1 : 1;
    result.samples.slice(1).forEach((sample, i) => assert((sample.time - result.samples[i].time) * sign >= -1e-9));
    assert(Math.abs(sampleGaze(result.state, graph).time - continuous.poses[to]) < 1e-6);
    assert(result.samples.filter(sample => sample.pose === 'neutral').length <= 1, 'the neutral junction cannot introduce a held pose');
  }
});

test('right-side adjacent turns use the continuous open-eye arc in either direction', () => {
  for (const [from,to] of [['up','upperright'],['upperright','right'],['right','lowerright'],['lowerright','down']]) {
    for (const [a,b] of [[from,to],[to,from]]) {
      const result=travel(a,b);
      assert(result.samples.every(sample=>sample.source==='arc' && !sample.route.includes('neutral')));
      const route=arc.routes.find(route=>route.from===from && route.to===to);
      assert(result.elapsed>=route.duration && result.elapsed<route.duration+.02);
      assert(new Set(result.samples.map(sample=>sample.time)).size===route.frames.length);
    }
  }
  const sweep=travel('up','lowerright');
  assert(sweep.samples.every(sample=>sample.source==='arc'),'crossing adjacent sectors stays in the same recording');
  sweep.samples.slice(1).forEach((sample,i)=>assert(sample.time>=sweep.samples[i].time));
});

test('all adjacent directions use the new body-following orbit in both directions', () => {
  for (const route of arc.routes) for (const [from,to] of [[route.from,route.to],[route.to,route.from]]) {
    const result=travel(from,to);
    assert(result.samples.every(sample=>sample.source==='arc'&&!sample.route.includes('neutral')));
    assert(result.elapsed>=route.duration && result.elapsed<route.duration+.02);
  }
  for (const [from, to] of [['upperleft', 'up'], ['up', 'upperleft']]) {
    const result = travel(from,to);
    assert(result.samples.every(sample => sample.source === 'arc' && !sample.route.includes('neutral')));
    assert(new Set(result.samples.map(sample=>sample.time)).size >= 7);
    assert(result.elapsed >= .37 && result.elapsed <= .40);
  }
  assert(graph.edges.every(edge=>!edge.snap));
});

test('up/down uses the new vertical sweep instead of circling through left or right', () => {
  for (const [from,to] of [['up','down'],['down','up']]) {
    const result=travel(from,to);
    assert(result.samples.every(sample=>sample.source==='continuous'&&!/left|right/.test(sample.route)));
    assert(result.elapsed>=.61&&result.elapsed<=.64);
    assert(result.samples.every(sample=>sample.take==='vertical'));
    assert(result.samples.filter(sample=>sample.pose==='neutral').length<=1);
  }
  assert(travel('right','up').samples.every(sample=>sample.source==='arc'),'use the new adjacent sweep instead of going through neutral');
});

test('an in-flight reversal keeps the actual source position and does not reset the character', () => {
  let state = advanceGazeRoute(held('right'), 'left', .12, graph);
  const before = sampleGaze(state, graph), input = state, saved = structuredClone(state);
  state = advanceGazeRoute(input, 'right', .01, graph);
  assert.deepEqual(input, saved, 'the old state remains immutable');
  const after = sampleGaze(state, graph);
  assert.equal(after.source, before.source);
  assert(Math.abs(after.time - before.time) < .05);
  assert.equal(state.travel,-1,'reverse the current recording rather than restarting');
  state = advanceGazeRoute(state,'right',.04,graph);
  assert(sampleGaze(state,graph).time > before.time, 'the following native frame moves back toward right');
  assert.equal(settle(state, 'right').node, 'right');
});

test('the diagonal 180-degree route uses its own recording without a ring detour', () => {
  for (const [from, to] of [['upperright', 'lowerleft'], ['lowerleft', 'upperright']]) {
    const result = travel(from, to);
    assert(result.samples.every(sample => sample.source === 'diagonal'));
    assert(result.elapsed >= 1.04 && result.elapsed <= 1.07);
    assert(result.samples.every(sample => !/legacy|snap/.test(sample.route)));
    assert(result.samples.filter(sample => sample.pose === 'neutral').length <= 1);
    const kept=[...new Set(result.samples.map(sample=>diagonal.sourceFrames[Math.floor(sample.time*30)]))];
    assert.deepEqual(kept,Array.from({length:27},(_,i)=>from==='lowerleft'?68+i:94-i),'the correct native direction is kept without skipping the center');
    for(let i=1;i<result.samples.length;i++)assert.equal(needsGazeBlend(result.samples[i-1],result.samples[i]),false);
  }
});

test('lower-right to upper-left uses the new reversed take directly, with no center hold',()=>{
  for(const [from,to,sign] of [['lowerright','upperleft',-1],['upperleft','lowerright',1]]){
    const {samples,elapsed}=travel(from,to);
    assert(samples.every(sample=>sample.source==='opposite'&&sample.take==='diagonal-opposite'));
    assert(samples.every(sample=>!sample.route.includes('neutral')));
    assert(elapsed>=.84&&elapsed<.86);
    const frames=samples.map(sample=>opposite.sourceFrames[Math.floor(sample.time*30)]);
    assert.deepEqual([...new Set(frames)],Array.from({length:25},(_,i)=>sign<0?68-i:44+i));
    let run=1,longest=1;
    for(let i=1;i<samples.length;i++){
      assert.equal(needsGazeBlend(samples[i-1],samples[i]),false,'no frozen crossfade inside the turn');
      run=frames[i]===frames[i-1]?run+1:1;longest=Math.max(longest,run);
    }
    assert(longest/120<.05);
  }
});

test('all targets are reachable, held frames stay still, and pause does not consume a new target', () => {
  for (const from of Object.keys(graph.nodes)) for (const target of Object.keys(graph.nodes)) {
    let state = held(from);
    assert.strictEqual(advanceGazeRoute(state, target, 0, graph), state);
    state = settle(state, target);
    const sample = sampleGaze(state, graph);
    for (let i = 0; i < 120; i++) state = advanceGazeRoute(state, target, 1 / 60, graph);
    assert.deepEqual(sampleGaze(state, graph), sample, 'holding must not ping-pong over a blink');
  }
  let state = advanceGazeRoute(held('left'), 'upperright', .08, graph);
  state = advanceGazeRoute(state, 'down', .04, graph);
  state = advanceGazeRoute(state, 'right', .04, graph);
  assert.equal(settle(state, 'right').target, 'right', 'only the latest pointer target remains');
});

test('invalid recorded poses and clocks cannot produce a route', () => {
  assert.throws(() => createGazeGraph(arc, { ...continuous, poses: { ...continuous.poses, neutral: NaN } }, diagonal, opposite), /Invalid/);
  assert.throws(() => createGazeGraph(arc, { ...continuous, routes: [{from:'left',to:'right',duration:1,frames:[0,-1]}] }, diagonal, opposite), /Invalid/);
  assert.throws(() => createGazeGraph({...arc,poses:{...arc.poses,upperright:NaN}}, continuous, diagonal, opposite), /Invalid/);
  assert.throws(() => createGazeGraph({...arc,routes:[{from:'up',to:'upperright',duration:1,frames:[10,9]}]}, continuous, diagonal, opposite), /Invalid/);
  assert.throws(() => createGazeGraph(arc, continuous, diagonal, {...opposite,routes:[{from:'lowerright',to:'upperleft',duration:.84,frames:[0,9999]}]}), /Invalid/);
  assert.throws(() => createGazeGraph(arc, continuous, {...diagonal,routes:[{from:'upperright',to:'lowerleft',duration:1.05,frames:[4,3]}]}, opposite), /Invalid/);
  assert.throws(() => advanceGazeRoute(createGazeState(graph), 'outside', .1, graph), /Invalid/);
  assert.throws(() => advanceGazeRoute(createGazeState(graph), 'up', NaN, graph), /Invalid/);
});

test('seam blending is limited to entry, exit, material changes and skipped recording gaps', () => {
  const a={source:'continuous',time:2,route:'continuous:left>neutral'};
  assert.equal(needsGazeBlend(null,null),false);
  assert.equal(needsGazeBlend(null,a),true);assert.equal(needsGazeBlend(a,null),true);
  assert.equal(needsGazeBlend(a,{...a,time:2.04}),false);
  assert.equal(needsGazeBlend(a,{...a,time:1.96,route:'continuous:neutral>left'}),false,'reversal must keep the visible frame');
  assert.equal(needsGazeBlend(a,{...a,time:2.65}),true);
  assert.equal(needsGazeBlend(a,{...a,source:'legacy'}),true);
  assert.equal(needsGazeBlend({...a,take:'horizontal'},{...a,take:'vertical'}),true);
  const heldRight=held('right'),reverse=advanceGazeRoute(heldRight,'neutral',1/120,graph);
  assert.equal(needsGazeBlend(sampleGaze(heldRight,graph),sampleGaze(reverse,graph)),false,'reversing the same take must remain continuous');
});

test('opposite turns cross the center without frozen-frame blending or repeated center tails',()=>{
  for(const [from,to]of [['left','right'],['right','left'],['up','down'],['down','up']]) {
    const samples=travel(from,to).samples;
    let run=1,longest=1;
    for(let i=1;i<samples.length;i++) {
      assert.equal(needsGazeBlend(samples[i-1],samples[i]),false,'never crossfade a frozen center inside a straight sweep');
      run=samples[i].time===samples[i-1].time?run+1:1;longest=Math.max(longest,run);
    }
    assert(longest/120<=.059,'no frame may linger for 60 ms during the turn');
  }
});
