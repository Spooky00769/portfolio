// Each point occupies four floats: home x, home y, radius, accent flag.
// Sample at 3x the grid resolution so a curved boundary can end in partial dots.
export const defaults = Object.freeze({
  style: 'dots', density: 100, size: 92, radius: 92, strength: 55
});

const font = '900 180px Archivo, Arial, sans-serif';
const scale = 3;
const tau = 2 * Math.PI;

// Repeatable variation keeps the ink in place when switching themes or styles.
function randomStream() {
  let seed = 1471;
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
}

function measure(ctx, line, signature) {
  ctx.font = font;
  ctx.letterSpacing = '0px';
  const box = ctx.measureText(line);
  // Give the signature explicit optical gaps, including the tight K/A pair.
  // Custom strings keep the browser's shaping for accents and non-Latin scripts.
  const glyphs = [];
  let advance = 0;
  if (signature) {
    for (const letter of line) {
      const glyph = ctx.measureText(letter);
      if (advance) advance += letter === 'A' ? 8 : 11;
      glyphs.push([letter, advance + glyph.actualBoundingBoxLeft]);
      advance += glyph.actualBoundingBoxLeft + glyph.actualBoundingBoxRight;
    }
  } else glyphs.push([line, box.actualBoundingBoxLeft]);
  return {
    glyphs,
    y: box.actualBoundingBoxAscent,
    width: advance || Math.max(1, box.actualBoundingBoxRight + box.actualBoundingBoxLeft),
    height: Math.max(1, box.actualBoundingBoxAscent + box.actualBoundingBoxDescent)
  };
}

// The right edge of the R unwinds into an ordered fan of sinusoidal paths.
// Adjacent paths have slightly different phase, amplitude and point spacing.
function plume(points, end, top, span, height, pitch, rng) {
  const paths = Math.round(Math.min(46, height / pitch * 0.96));
  for (let row = 0; row < paths; row++) {
    const v = row / (paths - 1) - 0.5;
    const length = 0.95 - v * v * 0.63 + rng() * 0.055;
    const step = pitch / span * 1.02;
    for (let t = 0; t < length; t += step) {
      const loose = rng() < 0.06;
      const phase = tau * (t * 1.18 - v * (0.05 + 0.84 * t));
      const y = 0.46 - 0.225 * Math.sin(phase) + v * (0.44 - 0.29 * t)
        + (rng() - 0.5) * (loose ? 0.24 : 0.008);
      const x = t + 0.05 * v * Math.sin(phase) + (rng() - 0.5) * (loose ? 0.06 : 0.003);
      const r = (0.41 - 0.14 * t) * (loose ? rng() : 1);
      if (x > -0.01 && x < 1 && y > -0.02 && y < 1.02) {
        points.push(end + x * span, top + y * height, r, t + rng() * 0.12 > 0.09 ? 1 : 0);
      }
    }
  }
}

export function sampleType(lines, width, height, { density, style, signature }) {
  const mask = document.createElement('canvas');
  const pen = mask.getContext('2d', { willReadFrequently: true });
  if (!pen) throw new Error('2D text sampling unavailable');
  const metrics = lines.map(line => measure(pen, line, signature));
  const maxWidth = Math.max(...metrics.map(item => item.width));
  const maxHeight = Math.max(...metrics.map(item => item.height));
  const rng = randomStream();
  const points = [];
  const contour = style === 'outline';
  // Bound both particle count and the minimum number of samples across a stem.
  const minimum = contour ? 204 : width < 540 ? 136 : 170;
  const target = Math.min(302, Math.max(minimum, width / 5.1));
  const columns = Math.round(Math.min(395, target * density / 100 * (contour ? 1.22 : 1)));
  const pitch = width / columns;
  const rows = Math.round(height / pitch);
  const gap = Math.round(rows * 0.055);
  const available = columns - 4;
  const rowHeight = Math.floor((rows - 4 - gap * (lines.length - 1)) / lines.length);
  const inkHeight = Math.max(1, Math.min(rowHeight,
    Math.round(available * maxHeight / maxWidth * (signature ? 2 : 1.12))));
  const inkWidth = signature ? available : Math.min(available,
    Math.round(inkHeight * maxWidth / maxHeight * 1.08));
  const top = (height - pitch * (inkHeight * lines.length + gap * (lines.length - 1))) / 2;

  mask.width = columns * scale;
  mask.height = (inkHeight + 2) * scale;
  pen.font = font;
  pen.letterSpacing = '0px';
  metrics.forEach((item, index) => {
    const lineWidth = Math.max(1, Math.round(inkWidth * item.width / maxWidth));
    const left = signature ? 2 : (columns - lineWidth) / 2;
    const origin = top + pitch * index * (inkHeight + gap);
    pen.clearRect(0, 0, mask.width, mask.height);
    pen.save();
    pen.translate(scale, scale);
    pen.scale(lineWidth * scale / item.width, inkHeight * scale / maxHeight);
    for (const [text, offset] of item.glyphs) {
      pen.fillText(text, offset, item.y + (maxHeight - item.height) * 0.5);
    }
    pen.restore();
    const pixels = pen.getImageData(0, 0, mask.width, mask.height).data;
    const stride = mask.width * 4;
    const edge = Math.max(1, Math.ceil(inkHeight * 0.054)) * scale;
    const alpha = (x, y) => {
      if (x < 0 || x >= mask.width || y < 0 || y >= mask.height) return 0;
      return pixels[y * stride + x * 4 + 3];
    };
    for (let j = 0; j < inkHeight; j++) {
      for (let i = 0; i < lineWidth; i++) {
        const x = (i + 1) * scale + 1;
        const y = (j + 1) * scale + 1;
        const coverage = (alpha(x, y) * 2 + alpha(x - 1, y) + alpha(x + 1, y)
          + alpha(x, y - 1) + alpha(x, y + 1)) / 1530;
        if (coverage < 0.16) continue;
        if (contour && alpha(x - edge, y) > 170 && alpha(x + edge, y) > 170
          && alpha(x, y - edge) > 170 && alpha(x, y + edge) > 170) continue;
        const taper = signature && !index ? Math.max(0, 1 - (lineWidth - i) / (inkHeight * 0.21)) : 0;
        const shift = taper * taper * rng();
        points.push((left + i + 0.5 + shift * 2.35) * pitch,
          origin + (j + 0.5 + shift * (rng() - 0.5) * 2) * pitch,
          0.5 * Math.sqrt(coverage) * (1 - shift * 0.28), shift > 0.33 ? 1 : 0);
      }
    }
    if (signature && !index) {
      const end = (left + lineWidth - 0.5) * pitch;
      plume(points, end, origin, width - end - pitch, inkHeight * pitch, pitch, rng);
    }
  });
  return { homes: new Float32Array(points), pitch };
}
