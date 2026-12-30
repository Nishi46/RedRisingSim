// Pictures painted at run time: glows, flames, banners and screens. No image files.

import { CanvasTexture, SRGBColorSpace } from 'three';

/** A texture painted by `paint`; it can be painted again. Blank where there is no 2D canvas (tests). */
export function painted(
  width: number,
  height: number,
  paint: (g: CanvasRenderingContext2D) => void,
): { texture: CanvasTexture; repaint: (paint: (g: CanvasRenderingContext2D) => void) => void } {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  const repaint = (then: (g: CanvasRenderingContext2D) => void) => {
    if (!g) return;
    g.clearRect(0, 0, width, height);
    then(g);
    texture.needsUpdate = true;
  };
  repaint(paint);
  return { texture, repaint };
}

/** A soft round light. */
export const glowTexture = (): CanvasTexture =>
  painted(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,.45)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }).texture;

/** A tongue of flame, wide and hot at the foot. */
export const flameTexture = (): CanvasTexture =>
  painted(64, 128, (g) => {
    for (let i = 0; i < 26; i++) {
      const k = i / 25;
      const y = 112 - k * 96;
      const x = 32 + Math.sin(k * 5) * 5 * k;
      const w = 21 * Math.pow(1 - k, 0.75) * (0.8 + 0.2 * Math.sin(k * 9));
      const r = g.createRadialGradient(x, y, 0, x, y, w + 3);
      const [green, blue] = [Math.round(225 - k * 130), Math.round(140 - k * 120)];
      r.addColorStop(0, `rgba(255,${String(green)},${String(blue)},${String(0.3 * (1 - k * 0.6))})`);
      r.addColorStop(1, 'rgba(255,70,10,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 64, 128);
    }
  }).texture;
