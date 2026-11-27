import * as THREE from 'three';

export function createActor(roomGroup, room, box) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  roomGroup.add(root);
  root.position.set(0, .16, .49);
  root.rotation.y = Math.PI;

  const chair = '#76503b';
  box(root, chair, [.57, .09, .52], [0, .41, -.05]);
  box(root, chair, [.54, .29, .08], [0, .62, -.28]);
  for (const x of [-.22, .22]) {
    for (const z of [-.24, .14]) box(root, chair, [.065, .36, .065], [x, .18, z]);
  }

  const shirt = { orchestrator: '#f4b571', content: '#9ab25f', market: '#c67b62', brand: '#b292bd' }[room.id];
  const trousers = '#342823';
  box(body, shirt, [.45, .45, .29], [0, .72, 0]);
  box(body, '#f5e0bc', [.28, .35, .035], [0, .68, .16]);
  const head = new THREE.Group();
  head.position.y = 1.08;
  body.add(head);
  box(head, '#cc956d', [.31, .31, .31], [0, 0, 0]);
  box(head, '#4a2c20', [.36, .12, .35], [0, .15, -.025]);
  for (const side of [-1, 1]) {
    box(head, trousers, [.035, .04, .02], [side * .077, .027, .16]);
  }

  function limb(x, y, color, length) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    body.add(pivot);
    box(pivot, color, [.135, length, .15], [0, -length / 2, 0]);
    return pivot;
  }

  for (const side of [-1, 1]) {
    const x = side * .115;
    box(body, trousers, [.15, .145, .34], [x, .48, .15]);
    box(body, trousers, [.135, .32, .15], [x, .23, .28]);
    box(body, '#251e1a', [.155, .105, .23], [x, .06, .33]);
  }
  const arms = [-1, 1].map((side) => {
    const arm = limb(side * .285, .865, shirt, .245);
    box(arm, '#cc956d', [.12, .13, .13], [0, -.29, 0]);
    return arm;
  });

  for (const arm of arms) arm.rotation.x = -.6;
  let phase = 0;

  return {
    update(delta, working, reducedMotion) {
      phase = working && !reducedMotion ? phase + delta * 13 : 0;
      const swing = Math.sin(phase);
      body.rotation.x = working ? .09 : 0;
      head.rotation.x = working ? .13 : 0;
      arms[0].rotation.x = working ? -1.16 + swing * .14 : -.6;
      arms[1].rotation.x = working ? -1.16 - swing * .14 : -.6;
    },
  };
}
