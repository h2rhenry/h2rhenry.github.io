import * as THREE from 'three';

function createCanvas(size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return { canvas, ctx: canvas.getContext('2d') };
}

function makeTexture(canvas, { repeat = [1, 1], isColor = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  return tex;
}

/**
 * Generates lightweight procedural PBR textures as an immediate Stylized Realism baseline.
 * Swap with ambientCG 1K maps in public/assets/textures/pbr/ whenever desired.
 */
export function createProceduralTextures() {
  // Asphalt road with subtle aggregate noise
  const asphalt = createCanvas(512);
  asphalt.ctx.fillStyle = '#383d45';
  asphalt.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 16000; i += 1) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 42 + Math.floor(Math.random() * 34);
    asphalt.ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
    asphalt.ctx.fillRect(x, y, 2, 2);
  }
  // Double yellow center line & white dashed side lines
  asphalt.ctx.fillStyle = '#d9a441';
  asphalt.ctx.fillRect(246, 0, 6, 512);
  asphalt.ctx.fillRect(260, 0, 6, 512);
  asphalt.ctx.fillStyle = '#d8dde3';
  asphalt.ctx.fillRect(24, 0, 8, 512);
  asphalt.ctx.fillRect(480, 0, 8, 512);

  // Sidewalk concrete tiles
  const concrete = createCanvas(512);
  concrete.ctx.fillStyle = '#b9bcc0';
  concrete.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 8000; i += 1) {
    const v = 165 + Math.floor(Math.random() * 32);
    concrete.ctx.fillStyle = `rgba(${v},${v},${v - 2},0.45)`;
    concrete.ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
  }
  concrete.ctx.strokeStyle = 'rgba(70, 74, 80, 0.35)';
  concrete.ctx.lineWidth = 4;
  for (let p = 0; p <= 512; p += 128) {
    concrete.ctx.beginPath();
    concrete.ctx.moveTo(p, 0);
    concrete.ctx.lineTo(p, 512);
    concrete.ctx.stroke();
    concrete.ctx.beginPath();
    concrete.ctx.moveTo(0, p);
    concrete.ctx.lineTo(512, p);
    concrete.ctx.stroke();
  }

  // Park grass with organic variation
  const grass = createCanvas(512);
  grass.ctx.fillStyle = '#4e7346';
  grass.ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i += 1) {
    const g = 92 + Math.floor(Math.random() * 48);
    const r = Math.floor(g * 0.68);
    const b = Math.floor(g * 0.56);
    grass.ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.6)`;
    grass.ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 5);
  }

  // Building facade with stylized glass windows
  const facade = createCanvas(512);
  facade.ctx.fillStyle = '#d4d9de';
  facade.ctx.fillRect(0, 0, 512, 512);
  const cols = 4;
  const rows = 4;
  const cellW = 512 / cols;
  const cellH = 512 / rows;
  for (let r = 0; r < rows; r += 1) {
    // subtle floor ledge
    facade.ctx.fillStyle = 'rgba(40, 50, 62, 0.14)';
    facade.ctx.fillRect(0, r * cellH, 512, 8);
    for (let c = 0; c < cols; c += 1) {
      const wx = c * cellW + 22;
      const wy = r * cellH + 26;
      const ww = cellW - 44;
      const wh = cellH - 46;
      // window frame
      facade.ctx.fillStyle = '#334155';
      facade.ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      // stylized sky reflection gradient
      const grad = facade.ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
      grad.addColorStop(0, '#5a82a6');
      grad.addColorStop(0.55, '#3b5875');
      grad.addColorStop(1, '#25384d');
      facade.ctx.fillStyle = grad;
      facade.ctx.fillRect(wx, wy, ww, wh);
      // warm interior highlight on random windows
      if ((r * 3 + c * 5) % 4 === 0) {
        facade.ctx.fillStyle = 'rgba(255, 214, 153, 0.18)';
        facade.ctx.fillRect(wx, wy, ww, wh);
      }
    }
  }

  return {
    asphaltMap: makeTexture(asphalt.canvas, { repeat: [1, 8] }),
    concreteMap: makeTexture(concrete.canvas, { repeat: [6, 6] }),
    grassMap: makeTexture(grass.canvas, { repeat: [6, 6] }),
    facadeMap: makeTexture(facade.canvas, { repeat: [1, 1] })
  };
}
