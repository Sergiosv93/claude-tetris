'use strict';

// Skins visuales. drawBlock recibe x/y en celdas; el alpha (p. ej. el del ghost)
// y el save()/restore() los pone game.js. Opcionales:
//   cached      pinta cada bloque una sola vez en un sprite (ver blockSprite)
//   glow        shadowBlur del resplandor; game.js también lo usa en la bomba
//   ghostAlpha  opacidad del ghost si el 0.2 por defecto no se distingue

const sprites = new Map();

// Bloque prerenderizado: repetir shadowBlur o la textura en cada frame es caro.
// Además, al aplicar el alpha sobre el sprite ya compuesto, sus capas no se suman.
function blockSprite(skin, color, size) {
  const key = `${skin.label} ${color} ${size}`;
  let sprite = sprites.get(key);
  if (!sprite) {
    const pad = Math.ceil((skin.glow || 0) * 1.5); // sitio para el resplandor
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size + pad * 2;
    const context = canvas.getContext('2d');
    context.translate(pad, pad);
    skin.drawBlock(context, 0, 0, color, size);
    sprite = { canvas, pad };
    sprites.set(key, sprite);
  }
  return sprite;
}

// Mezcla un color #rrggbb con blanco (amount > 0) o negro (amount < 0)
function tone(hex, amount) {
  const target = amount > 0 ? 255 : 0;
  const rgb = [1, 3, 5].map(i => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(v + (target - v) * Math.abs(amount));
  });
  return `rgb(${rgb.join(',')})`;
}

function roundedPath(context, x, y, side, radius) {
  context.moveTo(x + radius, y);
  context.arcTo(x + side, y, x + side, y + side, radius);
  context.arcTo(x + side, y + side, x, y + side, radius);
  context.arcTo(x, y + side, x, y, radius);
  context.arcTo(x, y, x + side, y, radius);
  context.closePath();
}

// Textura 7×7 del skin pixel: + claro, - oscuro, . color base
const PIXEL_TEXTURE = [
  '++++++-',
  '+.....-',
  '+.+.-.-',
  '+..-..-',
  '+.-.+.-',
  '+.....-',
  '-------',
];
const PIXEL_TONES = { '+': 0.4, '.': 0, '-': -0.35 };

const SKINS = {
  retro: {
    label: 'Retro',
    colors: [
      null,
      '#4dd0e1', // I - cyan
      '#ffd54f', // O - yellow
      '#ba68c8', // T - purple
      '#81c784', // S - green
      '#e57373', // Z - red
      '#90caf9', // J - light blue
      '#ffb74d', // L - orange
      '#9e9e9e', // Tuerca - gris metálico
      '#f4511e', // Bomba - rojo anaranjado
    ],
    drawBlock(context, x, y, color, size) {
      context.fillStyle = color;
      context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
      // highlight
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
    },
  },

  neon: {
    label: 'Neon',
    cached: true,
    glow: 10,
    ghostAlpha: 0.45,
    colors: [
      null,
      '#00e5ff', '#fff200', '#d400ff', '#39ff14', '#ff1744',
      '#2979ff', '#ff9100', '#e0e0ff', '#ff3d00',
    ],
    drawBlock(context, x, y, color, size) {
      const px = x * size + 2;
      const py = y * size + 2;
      const side = size - 4;
      const edge = 3;
      // centro
      context.fillStyle = tone(color, -0.6);
      context.fillRect(px + edge, py + edge, side - edge * 2, side - edge * 2);
      // marco luminoso
      context.shadowColor = color;
      context.shadowBlur = this.glow;
      context.fillStyle = color;
      context.beginPath();
      context.rect(px, py, side, side);
      context.rect(px + edge, py + edge, side - edge * 2, side - edge * 2);
      context.fill('evenodd');
    },
  },

  pastel: {
    label: 'Pastel',
    cached: true,
    ghostAlpha: 0.35,
    colors: [
      null,
      '#9be3e8', '#fbe89a', '#d3b5f0', '#b2e5b0', '#f7aab0',
      '#a9c4f7', '#fbcb9f', '#c9c7d1', '#f28b82',
    ],
    drawBlock(context, x, y, color, size) {
      const px = x * size + 1;
      const py = y * size + 1;
      const side = size - 2;
      // borde más oscuro: mantiene visible el ghost sobre fondo claro
      context.fillStyle = tone(color, -0.3);
      context.beginPath();
      roundedPath(context, px, py, side, 8);
      roundedPath(context, px + 2, py + 2, side - 4, 6);
      context.fill('evenodd');
      context.fillStyle = color;
      context.beginPath();
      roundedPath(context, px + 2, py + 2, side - 4, 6);
      context.fill();
    },
  },

  pixel: {
    label: 'Pixel art',
    cached: true,
    ghostAlpha: 0.35,
    colors: [
      null,
      '#3cbcfc', '#f8b800', '#9858f8', '#58b818', '#e03820',
      '#3860e8', '#f87830', '#a0a0a0', '#d82800',
    ],
    drawBlock(context, x, y, color, size) {
      const dot = (size - 2) / PIXEL_TEXTURE.length;
      for (const mark in PIXEL_TONES) {
        context.fillStyle = tone(color, PIXEL_TONES[mark]);
        for (let r = 0; r < PIXEL_TEXTURE.length; r++)
          for (let c = 0; c < PIXEL_TEXTURE[r].length; c++)
            if (PIXEL_TEXTURE[r][c] === mark)
              context.fillRect(x * size + 1 + c * dot, y * size + 1 + r * dot, dot, dot);
      }
    },
  },
};
