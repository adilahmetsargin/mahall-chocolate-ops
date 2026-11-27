import * as THREE from 'three';
import { createActor } from './atelier-actor.js';

export const rooms = [
  { id: 'orchestrator', title: 'Operasyon masası', x: -3.15, z: -2.55, color: '#947660', floor: '#dac2a6' },
  { id: 'content', title: 'Çekim stüdyosu', x: 3.15, z: -2.55, color: '#718052', floor: '#c5caa0' },
  { id: 'market', title: 'Pazar tezgâhı', x: -3.15, z: 2.55, color: '#a16350', floor: '#e0af94' },
  { id: 'brand', title: 'Ambalaj atölyesi', x: 3.15, z: 2.55, color: '#776058', floor: '#d1b4a7' },
];

const cocoa = '#4b3025';
const cream = '#f0dcbd';
const oak = '#a36c47';

function box(group, color, size, position) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshStandardMaterial({ color }));
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

function table(group, x, z) {
  box(group, oak, [2.65, .16, 1.06], [x, .87, z]);
  for (const dx of [-1.11, 1.11]) {
    for (const dz of [-.37, .37]) box(group, cocoa, [.14, .81, .14], [x + dx, .43, z + dz]);
  }
}

function furnish(group, room) {
  table(group, 0, -.43);

  if (room.id === 'orchestrator') {
    box(group, cocoa, [.88, .56, .13], [-.45, 1.26, -.62]);
    box(group, '#b9be96', [.72, .39, .02], [-.45, 1.27, -.54]);
    box(group, cream, [.59, .025, .34], [.66, .97, -.22]);
    box(group, oak, [1.6, .75, .55], [1.72, .41, -1.59]);
  } else if (room.id === 'content') {
    box(group, cream, [1.15, .04, .72], [.35, .98, -.38]);
    for (const x of [0, .32, .64]) box(group, cocoa, [.22, .08, .42], [x, 1.04, -.39]);
    box(group, cocoa, [.1, 1.28, .1], [1.8, .7, .57]);
    box(group, '#242527', [.25, .47, .09], [1.8, 1.44, .57]);
    box(group, cream, [1.04, .75, .12], [-1.57, 1.49, -1.36]);
  } else if (room.id === 'market') {
    for (const x of [-.85, 0, .85]) {
      box(group, cream, [.67, .18, .67], [x, 1.02, -.44]);
      for (const dx of [-.15, .15]) box(group, cocoa, [.18, .1, .39], [x + dx, 1.15, -.44]);
    }
    box(group, oak, [.87, .42, .72], [1.87, .25, .86]);
    box(group, oak, [.72, .34, .64], [1.87, .63, .86]);
  } else {
    box(group, cream, [1.67, .76, .08], [.15, 1.14, -2.12]);
    for (const [index, color] of ['#58643d', '#b28565', '#883e3e', '#51352b'].entries()) {
      box(group, color, [.24, .29, .03], [-.39 + index * .34, 1.15, -2.07]);
      box(group, color, [.29, .12, .54], [-.66 + index * .43, 1.02, -.42]);
    }
  }
}

export function mountAtelier(host, selectRoom, positionLabels) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.append(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera();
  camera.position.set(10, 13.7, 15.9);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  const sun = new THREE.DirectionalLight('#fff0da', 2.8);
  sun.position.set(-7, 13, 5);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.normalBias = .025;
  scene.add(sun, new THREE.HemisphereLight('#fff8e9', '#786051', 2.1));
  box(scene, '#b79370', [13.3, .4, 10.9], [0, -.32, 0]);
  box(scene, '#dec19e', [13.05, .18, 10.65], [0, -.07, 0]);

  const floors = [];
  const actors = new Map();
  for (const room of rooms) {
    const group = new THREE.Group();
    group.position.set(room.x, 0, room.z);
    group.userData.room = room.id;
    scene.add(group);
    floors.push(box(group, room.floor, [5.7, .12, 4.64], [0, .09, 0]));
    box(group, room.color, [5.7, 1.79, .15], [0, .99, -2.25]);
    box(group, room.color, [.15, 1.38, 4.51], [-2.78, .79, .05]);
    box(group, cream, [5.45, .06, .09], [0, .24, 2.26]);
    furnish(group, room);
    if (room.id === 'orchestrator' || room.id === 'content') {
      actors.set(room.id, createActor(group, room, box));
    }
  }

  function render() {
    renderer.render(scene, camera);
  }

  const observer = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = host;
    if (!width || !height) return;
    const aspect = width / height;
    const halfHeight = Math.max(6.65, 8.45 / aspect);
    Object.assign(camera, { left: -halfHeight * aspect, right: halfHeight * aspect, top: halfHeight, bottom: -halfHeight });
    camera.updateProjectionMatrix();
    renderer.setSize(width, height);
    positionLabels(Object.fromEntries(rooms.map((room) => {
      const point = new THREE.Vector3(room.x, .39, room.z + 1.8).project(camera);
      return [room.id, { left: `${(point.x + 1) * 50}%`, top: `${(1 - point.y) * 50}%` }];
    })));
    render();
  });
  observer.observe(host);

  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let activeAgent;
  let visible = false;
  let lastFrame = 0;
  function animate(now) {
    if (!visible || motion.matches || document.hidden) {
      lastFrame = 0;
      return;
    }
    if (lastFrame && now - lastFrame < 30) return;
    const delta = lastFrame ? Math.min((now - lastFrame) / 1000, .05) : 0;
    lastFrame = now;
    actors.forEach((actor, id) => actor.update(delta, id === activeAgent, false));
    render();
  }
  const viewport = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; });
  viewport.observe(host);
  renderer.setAnimationLoop(animate);

  const ray = new THREE.Raycaster();
  function pick(event) {
    const bounds = renderer.domElement.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(
      ((event.clientX - bounds.left) / bounds.width) * 2 - 1,
      1 - ((event.clientY - bounds.top) / bounds.height) * 2,
    ), camera);
    for (const { object } of ray.intersectObjects(scene.children, true)) {
      let group = object;
      while (group && !group.userData.room) group = group.parent;
      if (group) {
        selectRoom(group.userData.room);
        return;
      }
    }
  }
  renderer.domElement.addEventListener('click', pick);

  return {
    highlight(selected, step, working) {
      activeAgent = working && step?.decision === 'allowed' ? step.agent : undefined;
      if (motion.matches) actors.forEach((actor, id) => actor.update(0, id === activeAgent, true));
      floors.forEach((floor) => {
        const id = floor.parent.userData.room;
        floor.material.emissive.set(id === step?.agent ? step.decision === 'denied' ? '#9c3522' : '#607119' : '#ae7338');
        floor.material.emissiveIntensity = id === step?.agent ? .62 : id === selected ? .48 : 0;
      });
      render();
    },
    dispose() {
      observer.disconnect();
      viewport.disconnect();
      renderer.setAnimationLoop(null);
      renderer.domElement.removeEventListener('click', pick);
      scene.traverse((object) => {
        object.geometry?.dispose();
        object.material?.dispose();
      });
      sun.shadow.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
