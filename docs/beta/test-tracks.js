// Run from the loaded game with (await import('./test-tracks.js')).contacts()
import { Rig } from './js/skier.js';
import { THREE } from './js/core.js';

export function contacts() {
  const result = {};
  for (const [name, count] of Object.entries({ left: 1, right: 1, push: 2, air: 0, ice: 0 })) {
    const rig = new Rig(), group = new THREE.Group(), state = [{}, {}], hits = [];
    const trails = { ski() {}, print(x, z) { hits.push([x, z]); } };
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      rig.pose({ push: name === 'push' ? t : 0, air: name === 'air', tap: [name === 'left' ? -1 : 1, t] }, 1 / 60);
      rig.tracks(trails, state, group, { ice: name === 'ice' ? 1 : 0 });
    }
    if (hits.length !== count || !hits.flat().every(Number.isFinite)) throw Error(name + ' contacts ' + JSON.stringify(hits));
    result[name] = hits.length;
  }
  return result;
}
