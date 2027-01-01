import * as THREE from 'three';

function faceMap(iris) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffdfbe';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.translate(512, 303);
  function ellipse(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  function ink(path, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(path));
  }
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.scale(side, 1);
    const blush = ctx.createRadialGradient(85, 39, 1, 85, 39, 53);
    blush.addColorStop(0, '#fa826c44');
    blush.addColorStop(1, '#ff987000');
    ellipse(85, 39, 54, 46, blush);
    const eye = new Path2D('M28 5 Q49 -29 106 -16 Q94 28 48 20 Z');
    ctx.fillStyle = '#fffcf4';
    ctx.fill(eye);
    ctx.save();
    ctx.clip(eye);
    ellipse(63, 0, 23, 28, '#281c30');
    ellipse(63, 4, 19, 20, iris);
    ellipse(63, -3, 10, 17, '#180f23');
    ellipse(57, -8, 6, 6, '#ffffff');
    ellipse(75, 10, 3, 3, '#fff5ce');
    ctx.restore();
    ink('M28 5 Q51 -26 102 -17 L117 -24', '#331d27', 8);
    ink('M82 18 L96 10 M26 -40 Q74 -56 112 -46', '#583535', 5);
    ctx.restore();
  }
  ink('M0 46 l-5 9 7 2', '#ba7158', 3);
  ink('M-28 91 Q-6 101 26 87', '#893e39', 4);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export function portrait({ hair, longHair, hero, hat }) {
  const head = new THREE.Group();
  const skin = new THREE.MeshToonMaterial({ map: faceMap(hero ? '#379683' : '#ab6931') });
  const locks = new THREE.MeshToonMaterial({ color: hair });
  const shine = locks.color.clone().multiplyScalar(1.55);
  const highlights = new THREE.MeshToonMaterial({ color: shine });
  function add(shape, material, x, y, z) {
    const mesh = new THREE.Mesh(shape, material);
    mesh.position.set(x, y, z);
    head.add(mesh);
    return mesh;
  }
  // Taper the jaw and project the painted features by height along the face.
  const profile = [[0,0],[.045,.012],[.085,.045],[.112,.085],[.121,.14],
    [.12,.19],[.105,.225],[.074,.253],[0,.268]];
  const face = new THREE.LatheGeometry(profile.map(([x,y]) => new THREE.Vector2(x,y)), 64, -Math.PI);
  const { position, uv } = face.attributes;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const nose = Math.exp(-((position.getX(i) / .015) ** 2) - ((y - .083) / .024) ** 2);
    position.setZ(i, position.getZ(i) * 1.04 + Math.max(0, .09-y) * .83 + (position.getZ(i) > 0 ? nose*.021 : 0));
    uv.setY(i, y / .268);
  }
  face.computeVertexNormals();
  add(face, skin, 0, 0, 0);
  const sphere = new THREE.SphereGeometry(1, 32, 20);
  add(sphere, locks, 0, .169, -.036).scale.set(.138, .139, .133);
  const ear = new THREE.MeshToonMaterial({ color: 0xf0b390 });
  add(new THREE.CylinderGeometry(.059,.073,.157,24), ear, 0,-.017,-.027);
  for (const side of [-1, 1]) {
    add(sphere, ear, side * .116, .092, 0).scale.set(.019,.035,.021);
  }
  // Each lock follows the skull from crown to a pointed, swept tip.
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12;
    const front = Math.cos(angle);
    const fringe = front > .58;
    const end = fringe ? .15 + .026*Math.sin(i*4 + (hero ? 2 : 0)) : (longHair ? -.19 : .064) + .027*Math.sin(i*7);
    const vertices = [];
    const indices = [];
    for (let j = 0; j <= 14; j++) {
      const t = j / 14;
      const a = angle + (fringe ? (hero ? -.48 : .38) : .16) * Math.sin(3.9*t);
      const y = .303 - (.303-end)*t;
      const radius = .146 * Math.sqrt(1 - Math.max(0,(y-.154)/.15)**2) + .009*Math.sin(i*2);
      const width = .041 * Math.sin(Math.PI*t)**.65;
      for (let k = 0; k < 8; k++) {
        const v = k*Math.PI/4;
        const r = radius + width*.42*Math.cos(v);
        const u = width*Math.sin(v);
        vertices.push(r*Math.sin(a)+u*Math.cos(a), y, r*Math.cos(a)-u*Math.sin(a)-.009);
        if (j === 14) continue;
        const p = j*8+k;
        const q = j*8+(k+1)%8;
        indices.push(p,p+8,q,q,p+8,q+8);
      }
    }
    const strand = new THREE.BufferGeometry();
    strand.setAttribute('position', new THREE.Float32BufferAttribute(vertices,3));
    strand.setIndex(indices);
    strand.computeVertexNormals();
    add(strand, i%4 === 1 ? highlights : locks, 0,0,0);
  }
  if (hat) {
    const felt = new THREE.MeshToonMaterial({ color: hat });
    add(new THREE.CylinderGeometry(.207,.206,.012,48),felt,0,.239,0);
    add(new THREE.CylinderGeometry(.142,.155,.111,48),felt,0,.292,0);
    add(new THREE.CylinderGeometry(.154,.157,.026,48),new THREE.MeshToonMaterial({color:0xeab75b}),0,.262,0);
  }
  return head;
}
