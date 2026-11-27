import * as THREE from 'three';

const desk = [0, .49];
const rounds = [[-1.77, .73], [-1.77, 1.75], [1.55, 1.75], [1.55, .73]];
const strideSpeed = 2.75;

export function createActor(roomGroup, room, box) {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  roomGroup.add(root);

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

  const legs = [-1, 1].map((side) => {
    const leg = limb(side * .115, .52, trousers, .43);
    box(leg, '#251e1a', [.155, .105, .23], [0, -.42, .045]);
    return leg;
  });
  const arms = [-1, 1].map((side) => {
    const arm = limb(side * .285, .865, shirt, .245);
    box(arm, '#cc956d', [.12, .13, .13], [0, -.29, 0]);
    return arm;
  });

  // Keep the patrol in front of the furniture and inside the room.
  let waypoint = room.id === 'orchestrator' ? 0 : 2;
  root.position.set(rounds[waypoint][0], .16, rounds[waypoint][1]);
  let pause = .4;
  let phase = 0;

  return {
    update(delta, working, reducedMotion) {
      const [x, z] = working ? desk : rounds[waypoint];
      const dx = x - root.position.x;
      const dz = z - root.position.z;
      const distance = Math.hypot(dx, dz);
      const moving = !reducedMotion && distance > .025;
      const atDesk = working && (!moving || reducedMotion);
      if (moving) {
        const advance = Math.min(distance, strideSpeed * delta);
        root.position.x += dx / distance * advance;
        root.position.z += dz / distance * advance;
        const turn = Math.atan2(dx, dz) - root.rotation.y;
        root.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 16);
      } else if (atDesk) {
        root.position.set(desk[0], .16, desk[1]);
        root.rotation.y = Math.PI;
      } else if (!reducedMotion) {
        pause -= delta;
        if (pause <= 0) {
          waypoint = (waypoint + 1) % rounds.length;
          pause = .65;
        }
      }

      phase += reducedMotion ? 0 : delta * 13;
      const swing = Math.sin(phase);
      body.position.y = moving ? Math.abs(swing) * .075 : 0;
      body.rotation.x = atDesk ? .15 : 0;
      head.rotation.x = atDesk ? .18 : 0;
      legs[0].rotation.x = moving ? swing * .55 : 0;
      legs[1].rotation.x = -legs[0].rotation.x;
      arms[0].rotation.x = atDesk ? -1.16 + swing * .2 : -legs[0].rotation.x;
      arms[1].rotation.x = atDesk ? -1.16 - swing * .2 : -legs[1].rotation.x;
    },
  };
}
