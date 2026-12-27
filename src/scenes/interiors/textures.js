import * as THREE from 'three';

// All surfaces are painted once per scene. Keep the grain stable across visits.
export function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function noise(index) {
  const value = Math.sin(index * 37.7 + 6) * 43758.5453;
  return value - Math.floor(value);
}

export function woodTexture(floor = false) {
  const size = floor ? 1024 : 256;
  return paint(size, size, (ctx, w, h) => {
    const rows = floor ? 20 : 1;
    const height = h / rows;
    ctx.fillStyle = '#482a23';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < rows; i++) {
      const y = i * height;
      const offset = floor ? -noise(i) * w * 0.4 : 0;
      const length = floor ? w * 0.47 : w;
      for (let x = offset; x < w; x += length) {
        const seed = x + y;
        ctx.fillStyle = floor ? `hsl(${23 + noise(seed) * 5} 44% ${43 + noise(seed + 1) * 10}%)` : '#ffe6c4';
        ctx.fillRect(x, y, length - (floor ? 2 : 0), height - (floor ? 3 : 0));
        ctx.fillStyle = '#ffe9b845';
        ctx.fillRect(x, y, length, 2);
        for (let j = 0; j < (floor ? 12 : 46); j++) {
          const a = x + noise(seed + j * 6) * length * 0.5;
          const b = y + noise(seed + j * 2) * height;
          ctx.strokeStyle = j % 3 ? '#48222633' : '#fff4c536';
          ctx.lineWidth = 1 + noise(j) * 2;
          ctx.beginPath();
          ctx.moveTo(a, b);
          ctx.bezierCurveTo(a + length * 0.15, b - 7, a + length * 0.25, b + 5, a + length * 0.49, b);
          ctx.stroke();
        }
        ctx.strokeStyle = '#421b123d';
        ctx.beginPath();
        ctx.ellipse(x + length * (0.2 + noise(seed) * 0.6), y + height * 0.6, 15, 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  });
}

export function plasterTexture() {
  return paint(512, 256, (ctx, w, h) => {
    const plaster = ctx.createLinearGradient(0, 0, 0, h);
    plaster.addColorStop(0, '#b79475');
    plaster.addColorStop(0.27, '#fff6e2');
    plaster.addColorStop(0.78, '#efdfca');
    plaster.addColorStop(1, '#ab8069');
    ctx.fillStyle = plaster;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 2800; i++) {
      ctx.fillStyle = i % 3 ? '#a2765215' : '#fffbe43b';
      ctx.fillRect(noise(i) * w, noise(i + 70) * h, 1 + i % 5, 1 + i % 3);
    }
  });
}

export function weaveTexture(blue) {
  return paint(768, 512, (ctx, w, h) => {
    const field = blue ? '#346471' : '#ac4330';
    const trim = blue ? '#992f25' : '#24555a';
    const flax = '#ffdc95';
    function diamond(x, y, radius, color) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(x, y - radius);
      ctx.lineTo(x + radius, y);
      ctx.lineTo(x, y + radius);
      ctx.lineTo(x - radius, y);
      ctx.fill();
    }
    for (const [inset, color] of [[0, trim], [9, flax], [15, field], [24, trim], [62, flax], [68, field]]) {
      ctx.fillStyle = color;
      ctx.fillRect(inset, inset, w - inset * 2, h - inset * 2);
    }
    for (let i = 0; i < 17; i++) {
      for (const y of [43, h - 43]) diamond(44 + i * 42.5, y, 13, flax);
    }
    for (let i = 1; i < 10; i++) {
      for (const x of [43, w - 43]) diamond(x, 43 + i * 42.5, 13, flax);
    }
    for (const x of [181, 384, 587]) {
      for (const [r, color] of [[101, flax], [92, trim], [69, flax], [57, field], [27, flax], [14, trim]]) {
        diamond(x, h / 2, r, color);
      }
      for (const y of [112, h - 112]) diamond(x, y, 21, flax);
    }
    for (let i = 0; i < w; i += 4) {
      ctx.fillStyle = '#27132138';
      ctx.fillRect(0, i, w, 1);
      ctx.fillStyle = '#ffe9b82b';
      ctx.fillRect(i, 0, 1, h);
    }
  });
}

// A little painted landscape beyond the glazing, independent of the outdoor scene.
export function daylightTexture() {
  return paint(512, 384, (ctx, w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#81cef1');
    sky.addColorStop(0.64, '#fff7cb');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = '#ffffedb0';
      ctx.beginPath();
      ctx.ellipse((i % 6) * 35 + (i > 5 ? 300 : 0), (i > 5 ? 80 : 145) - noise(i) * 16, 68, 23, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [i, fill] of ['#98c4b4', '#93ba77', '#ccda73'].entries()) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 4) ctx.lineTo(x, 222 + i * 53 + 31 * Math.sin(x * 0.014 + i * 2));
      ctx.lineTo(w, h);
      ctx.fill();
    }
    for (let i = 0; i < 72; i++) {
      ctx.fillStyle = ['#669960', '#86ae66', '#b8cf68'][i % 3];
      ctx.beginPath();
      ctx.arc(noise(i) * 144 - 42, h - noise(i * 15) * 170, 12 + noise(i * 4) * 29, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function haloTexture() {
  return paint(128, 128, (ctx) => {
    const fade = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    fade.addColorStop(0, '#fff');
    fade.addColorStop(0.52, '#ffffff65');
    fade.addColorStop(1, '#ffffff00');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 128, 128);
  });
}
