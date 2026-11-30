const directions = ['up', 'upperright', 'right', 'lowerright', 'down', 'lowerleft', 'left', 'upperleft'];
const frameTime = frame => (frame + 1e-6) / 30;

export function createGazeGraph(arc, continuous, diagonal, opposite) {
  const nodes = Object.fromEntries(['neutral', ...directions].map(name => {
    const source = name !== 'neutral' && Object.hasOwn(arc.poses ?? {}, name) ? 'arc' : 'continuous';
    const clip = source === 'arc' ? arc : continuous, time = clip.poses?.[name];
    if (!Number.isFinite(time) || time < 0 || time >= clip.duration) throw new Error('Invalid gaze pose');
    return [name, { source, time }];
  }));
  const edges = [];
  function connect(source, from, to, start, end, cost, frames = null, take) {
    if (!nodes[from] || !nodes[to] || ![start, end, cost].every(Number.isFinite) || start < 0 || end < 0 || start === end || cost <= 0) throw new Error('Invalid gaze route');
    edges.push({ source, from, to, start, end, cost, frames, take });
    edges.push({ source, from: to, to: from, start: end, end: start, cost, frames: frames && [...frames].reverse(), take });
  }
  for (const [source, clip] of [['arc', arc], ['continuous', continuous], ['diagonal', diagonal], ['opposite', opposite]]) {
    if (clip.fps !== 30 || !Array.isArray(clip.routes) || !clip.routes.length) throw new Error('Invalid continuous gaze recording');
    for (const {from, to, frames, duration, take} of clip.routes) {
      if (!Array.isArray(frames) || frames.length < 2 || !frames.every((frame, i) => Number.isInteger(frame) && frame >= 0 && frame < clip.frames.length && (!i || frame > frames[i - 1]))) throw new Error('Invalid gaze frames');
      // Prefer the new full-body orbit for adjacent directions; retain direct turns through center.
      if (edges.some(edge => edge.from === from && edge.to === to)) continue;
      connect(source, from, to, frameTime(frames[0]), frameTime(frames.at(-1)), duration, frames, take);
    }
  }
  return { nodes, edges };
}

export function needsGazeBlend(previous, next) {
  if (!previous || !next) return !!previous !== !!next;
  return previous.source !== next.source || previous.take !== next.take || Math.abs(previous.time - next.time) > .16;
}

function shortestRoute(graph, from, to) {
  const costs = Object.fromEntries(Object.keys(graph.nodes).map(name => [name, Infinity]));
  const first = {}, visited = new Set();
  costs[from] = 0;
  while (visited.size < Object.keys(graph.nodes).length) {
    const node = Object.keys(graph.nodes).filter(name => !visited.has(name)).reduce((best, name) => best === null || costs[name] < costs[best] ? name : best, null);
    if (node === null || !Number.isFinite(costs[node]) || node === to) break;
    visited.add(node);
    graph.edges.forEach((edge, index) => {
      if (edge.from !== node) return;
      // This take replaces only its opposite endpoints, not part of an adjacent orbit.
      if (edge.source === 'opposite' && (edge.from !== from || edge.to !== to)) return;
      // A quicker direct clip must not replace the body's adjacent orbit with a front-facing detour.
      const cost = costs[node] + edge.cost + (edge.to === 'neutral' && to !== 'neutral' ? .5 : 0);
      if (cost < costs[edge.to] - 1e-9) {
        costs[edge.to] = cost;
        first[edge.to] = node === from ? index : first[node];
      }
    });
  }
  return { cost: costs[to], edge: first[to] };
}

function routeName(edge, travel = 1) {
  return `${edge.source}:${travel > 0 ? edge.from : edge.to}>${travel > 0 ? edge.to : edge.from}`;
}

export function createGazeState(graph) {
  return { node: 'neutral', edge: null, progress: 0, travel: 1, target: 'neutral', held: { ...graph.nodes.neutral, route: 'hold:neutral' } };
}

export function sampleGaze(state, graph) {
  if (state.edge === null) return { ...state.held, pose: state.node };
  const edge = graph.edges[state.edge];
  return {
    source: edge.source,
    take: edge.take,
    time: edge.frames ? frameTime(edge.frames[Math.round(state.progress * (edge.frames.length - 1))]) : edge.start + (edge.end - edge.start) * state.progress,
    route: routeName(edge, state.travel),
    pose: null
  };
}

export function advanceGazeRoute(state, target, delta, graph) {
  if (!Object.hasOwn(graph.nodes, target) || !Number.isFinite(delta)) throw new Error('Invalid gaze target or clock');
  if (delta <= 0) return state;
  const next = { ...state, target };
  let remaining = delta;
  while (remaining > 1e-9) {
    if (next.edge === null) {
      if (next.node === target) break;
      const route = shortestRoute(graph, next.node, target);
      const index = route.edge;
      if (index === undefined) throw new Error('Disconnected gaze route');
      next.edge = index; next.progress = 0; next.travel = 1; next.node = null;
    }
    const edge = graph.edges[next.edge];
    const backward = next.progress * edge.cost + shortestRoute(graph, edge.from, target).cost;
    const forward = (1 - next.progress) * edge.cost + shortestRoute(graph, edge.to, target).cost;
    if (backward < forward - 1e-9) next.travel = -1;
    else if (forward < backward - 1e-9) next.travel = 1;
    const distance = (next.travel > 0 ? 1 - next.progress : next.progress) * edge.cost;
    const step = Math.min(remaining, distance);
    next.progress += next.travel * step / edge.cost;
    remaining -= step;
    if (step >= distance - 1e-9) {
      const end = next.travel > 0;
      next.node = end ? edge.to : edge.from;
      next.held = { source: edge.source, take: edge.take, time: end ? edge.end : edge.start, route: routeName(edge, next.travel) };
      next.edge = null; next.progress = 0;
    } else break;
  }
  return next;
}
