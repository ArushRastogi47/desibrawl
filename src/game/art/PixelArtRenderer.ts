import type Phaser from 'phaser';

export type PaletteMap = Record<string, string>;

/**
 * Compact 2D pixel grid supporting primitives, ASCII stamps, automatic
 * 1px sprite outlines, and export to Phaser CanvasTextures or data URLs.
 */
export class PixelGrid {
  readonly width: number;
  readonly height: number;
  private readonly _cells: (string | null)[];

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this._cells = new Array<string | null>(width * height).fill(null);
  }

  set(x: number, y: number, token: string | null): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.width || iy < 0 || iy >= this.height) return;
    this._cells[iy * this.width + ix] = token;
  }

  get(x: number, y: number): string | null {
    if (x < 0 || x >= this.width || y < 0 || y >= this.height) return null;
    return this._cells[y * this.width + x];
  }

  rect(x: number, y: number, w: number, h: number, token: string): void {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    for (let dy = 0; dy < rh; dy++) {
      for (let dx = 0; dx < rw; dx++) {
        this.set(x0 + dx, y0 + dy, token);
      }
    }
  }

  ellipse(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    token: string,
  ): void {
    const minX = Math.floor(cx - rx);
    const maxX = Math.ceil(cx + rx);
    const minY = Math.floor(cy - ry);
    const maxY = Math.ceil(cy + ry);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const nx = (x - cx) / Math.max(0.5, rx);
        const ny = (y - cy) / Math.max(0.5, ry);
        if (nx * nx + ny * ny <= 1.0) {
          this.set(x, y, token);
        }
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, token: string, thickness = 1): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = -Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;

    while (true) {
      if (thickness <= 1) {
        this.set(ix0, iy0, token);
      } else {
        this.rect(
          ix0 - Math.floor(thickness / 2),
          iy0 - Math.floor(thickness / 2),
          thickness,
          thickness,
          token,
        );
      }
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ix0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  stamp(
    x: number,
    y: number,
    rows: readonly string[],
    legend: Record<string, string>,
  ): void {
    for (let ry = 0; ry < rows.length; ry++) {
      const row = rows[ry];
      for (let rx = 0; rx < row.length; rx++) {
        const ch = row[rx];
        if (ch === '.' || ch === ' ') continue;
        const token = legend[ch] ?? ch;
        this.set(x + rx, y + ry, token);
      }
    }
  }

  /**
   * Adds a crisp 1px dark outline around all currently filled pixels using
   * 4-connected neighbours. Call before drawing translucent/glowing FX layers.
   */
  applyOutline(outlineToken = 'O'): void {
    const toOutline: [number, number][] = [];
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        if (this.get(x, y) !== null) continue;
        const hasFilledNeighbour =
          this.get(x - 1, y) !== null ||
          this.get(x + 1, y) !== null ||
          this.get(x, y - 1) !== null ||
          this.get(x, y + 1) !== null;
        if (hasFilledNeighbour) {
          toOutline.push([x, y]);
        }
      }
    }
    for (const [x, y] of toOutline) {
      this.set(x, y, outlineToken);
    }
  }

  paintToContext(ctx: CanvasRenderingContext2D, palette: PaletteMap, pixelSize = 1): void {
    ctx.clearRect(0, 0, this.width * pixelSize, this.height * pixelSize);
    for (let y = 0; y < this.height; y++) {
      for (let x = 0; x < this.width; x++) {
        const token = this._cells[y * this.width + x];
        if (!token) continue;
        const color = palette[token];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
      }
    }
  }
}

/** Bakes a PixelGrid into a named Phaser CanvasTexture if not yet cached. */
export function bakePixelTexture(
  scene: Phaser.Scene,
  key: string,
  grid: PixelGrid,
  palette: PaletteMap,
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, grid.width, grid.height);
  if (!tex) return;
  const ctx = tex.getContext();
  grid.paintToContext(ctx, palette, 1);
  tex.refresh();
}

/** Converts a PixelGrid into a crisp data URL for React UI portraits. */
export function gridToDataUrl(
  grid: PixelGrid,
  palette: PaletteMap,
  pixelSize = 3,
): string {
  if (typeof document === 'undefined') return '';
  const canvas = document.createElement('canvas');
  canvas.width = grid.width * pixelSize;
  canvas.height = grid.height * pixelSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  ctx.imageSmoothingEnabled = false;
  grid.paintToContext(ctx, palette, pixelSize);
  return canvas.toDataURL();
}
