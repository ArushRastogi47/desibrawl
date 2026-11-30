import Phaser from 'phaser';
import { ArenaId } from '../types';

const W = 800;
const H = 450;
const GROUND_Y = 390;

export interface ArenaVisualHandles {
  onBigHit: () => void;
  update: (delta: number) => void;
  destroy: () => void;
}

interface FloatingParticle {
  node: Phaser.GameObjects.Rectangle;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  resetX: number;
  resetY: number;
  bobPhase: number;
  kind: 'steam' | 'ember';
}

/**
 * Renders either the Chandni Bazaar evening market or the Jaipur Rooftop
 * sunset arena with parallax depth, warm lighting pools, and ambient life.
 */
export function renderArena(
  scene: Phaser.Scene,
  arenaId: ArenaId,
): ArenaVisualHandles {
  if (arenaId === 'rooftop') {
    return renderRooftopArena(scene);
  }
  return renderBazaarArena(scene);
}

// ─── Arena 1: Chandni Bazaar ─────────────────────────────────────────────────

function renderBazaarArena(scene: Phaser.Scene): ArenaVisualHandles {
  const sky = scene.add.graphics();
  sky.fillGradientStyle(0x16073d, 0x16073d, 0xe84d0e, 0xff942e, 1);
  sky.fillRect(0, 0, W, GROUND_Y);

  drawDistantCity(scene, 0x2a1458, 0xffdd88);

  const wallTop = GROUND_Y - 222;
  const g = scene.add.graphics();

  // Sandstone market facade
  g.fillStyle(0xc8aa74, 1);
  g.fillRect(0, wallTop, W, 222);
  g.fillStyle(0xb5945d, 1);
  g.fillRect(0, wallTop, W, 14);

  // Terracotta parapet & merlons
  g.fillStyle(0xa82420, 1);
  g.fillRect(0, wallTop - 18, W, 18);
  g.fillStyle(0x821916, 1);
  g.fillRect(0, wallTop - 30, W, 12);
  g.fillStyle(0xcc3630, 1);
  for (let rx = 18; rx < W; rx += 36) {
    g.fillRect(rx, wallTop - 44, 20, 14);
  }

  // Pilasters
  g.fillStyle(0x8b704e, 1);
  for (const px of [60, 240, 400, 560, 740]) {
    g.fillRect(px - 8, wallTop, 16, 222);
  }

  // Central shop sign ("CHAI & MITHAI")
  g.fillStyle(0xe8d0a0, 1);
  g.fillRect(290, wallTop + 10, 220, 24);
  g.fillStyle(0xcc2200, 1);
  g.fillRect(300, wallTop + 34, 200, 52);
  g.lineStyle(2, 0xffcc44, 1);
  g.strokeRect(302, wallTop + 36, 196, 48);
  scene.add
    .text(388, wallTop + 60, 'CHAI STALL', {
      fontFamily: '"Courier New", monospace',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#ffeeaa',
      stroke: '#550a00',
      strokeThickness: 3,
    })
    .setOrigin(0.5);
  // Chai cup emblem
  g.fillStyle(0xffcc44, 1);
  g.fillRect(462, wallTop + 48, 18, 16);
  g.fillRect(465, wallTop + 65, 12, 3);

  // Side shopfronts & awnings
  g.fillStyle(0x1a6b24, 1);
  g.fillRect(92, wallTop + 56, 114, 40);
  g.fillStyle(0xffeeaa, 1);
  g.fillRect(104, wallTop + 68, 90, 5);
  g.fillRect(104, wallTop + 79, 64, 5);

  g.fillStyle(0x2255cc, 1);
  g.fillRect(594, wallTop + 56, 114, 40);
  g.fillStyle(0xffeeaa, 1);
  g.fillRect(606, wallTop + 68, 90, 5);
  g.fillRect(606, wallTop + 79, 64, 5);

  drawShopAwning(g, 86, wallTop + 50, 126, 0xcc3300, 0xffcc00);
  drawShopAwning(g, 588, wallTop + 50, 126, 0x1b2496, 0xffcc00);

  drawWindow(g, 108, wallTop + 118, 70, 68);
  drawWindow(g, 622, wallTop + 118, 70, 68);

  // Warm interior doorway + cheering onlooker silhouettes
  g.fillStyle(0x6b3f10, 1);
  g.fillRect(354, GROUND_Y - 128, 92, 128);
  g.fillStyle(0x3a1c06, 1);
  g.fillRect(360, GROUND_Y - 122, 80, 122);
  g.fillStyle(0xff9933, 0.22);
  g.fillRect(364, GROUND_Y - 118, 72, 118);

  const onlookers = createOnlookers(scene, [378, 400, 422], GROUND_Y - 4);

  // Festival bunting & marigold garlands
  drawBunting(scene, [60, 240, 400, 560, 740], GROUND_Y - 222);

  // Lamp posts + warm flickering halos + ground light pools
  const lampXs = [60, 240, 400, 560, 740];
  lampXs.forEach((lx, idx) => {
    g.fillStyle(0x7d5c3a, 1);
    g.fillRect(lx - 3, GROUND_Y - 222, 6, 222);
    g.fillStyle(0xffdd88, 1);
    g.fillRect(lx - 10, GROUND_Y - 228, 20, 8);

    const halo = scene.add
      .circle(lx, GROUND_Y - 226, 30, 0xffdd44, 0.2)
      .setDepth(2);
    scene.tweens.add({
      targets: halo,
      alpha: { from: 0.14, to: 0.28 },
      scale: { from: 0.94, to: 1.08 },
      duration: 850 + idx * 140,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Subtle warm floor pool
    g.fillStyle(0xffaa33, 0.08);
    g.fillEllipse(lx, GROUND_Y + 14, 110, 18);
  });

  // Floor & perspective brick tiles
  drawFloor(g, 0x4a2800, 0x7d4b1d, 0x6b3a1f, 0x8f5634);

  // Auto-rickshaw nose parked on far left edge + chai kettle & clay pots on right
  drawAutoRickshawNose(g, 2, GROUND_Y);
  drawClayPot(g, 704, GROUND_Y, 1.35);
  drawClayPot(g, 728, GROUND_Y, 1.05);
  drawClayPot(g, 748, GROUND_Y, 1.25);

  // Chai kettle table on right side of stall
  g.fillStyle(0x6b3f10, 1);
  g.fillRect(460, GROUND_Y - 34, 44, 34);
  g.fillStyle(0x9b6226, 1);
  g.fillRect(456, GROUND_Y - 38, 52, 6);
  // Brass kettle
  g.fillStyle(0xe0a82e, 1);
  g.fillRect(474, GROUND_Y - 52, 18, 14);
  g.fillRect(490, GROUND_Y - 50, 7, 4);
  g.fillStyle(0xfff0aa, 1);
  g.fillRect(478, GROUND_Y - 55, 10, 3);

  // Ambient rising chai steam & drifting evening embers
  const particles: FloatingParticle[] = [];
  for (let i = 0; i < 6; i++) {
    const node = scene.add
      .rectangle(494, GROUND_Y - 54 - i * 8, 4, 4, 0xfff5e0, 0.45)
      .setDepth(3);
    particles.push({
      node,
      vx: 6,
      vy: -22 - (i % 3) * 5,
      life: i * 0.25,
      maxLife: 1.5,
      resetX: 494,
      resetY: GROUND_Y - 54,
      bobPhase: i * 1.1,
      kind: 'steam',
    });
  }

  for (let i = 0; i < 8; i++) {
    const rx = 80 + i * 90;
    const ry = 120 + (i % 4) * 55;
    const node = scene.add
      .rectangle(rx, ry, 3, 3, 0xffdd77, 0.55)
      .setDepth(3);
    particles.push({
      node,
      vx: (i % 2 === 0 ? 1 : -1) * 8,
      vy: -8,
      life: (i * 0.37) % 2.4,
      maxLife: 2.4,
      resetX: rx,
      resetY: ry,
      bobPhase: i * 0.9,
      kind: 'ember',
    });
  }

  return createArenaHandles(scene, onlookers, particles);
}

// ─── Arena 2: Jaipur Rooftop ─────────────────────────────────────────────────

function renderRooftopArena(scene: Phaser.Scene): ArenaVisualHandles {
  const sky = scene.add.graphics();
  sky.fillGradientStyle(0x1d0f4a, 0x1d0f4a, 0xd84654, 0xff9a3c, 1);
  sky.fillRect(0, 0, W, GROUND_Y);

  // Retro sunset disk with horizontal scanline cutouts
  const sun = scene.add.graphics();
  sun.fillStyle(0xffb838, 0.9);
  sun.fillCircle(W / 2, 175, 76);
  sun.fillStyle(0xff7733, 0.45);
  sun.fillCircle(W / 2, 175, 92);
  for (let sy = 152; sy < 252; sy += 11) {
    sun.fillStyle(0xd84654, 0.85);
    sun.fillRect(W / 2 - 84, sy, 168, 3);
  }

  // Distant Aravalli hills & Amber Fort silhouette
  const hills = scene.add.graphics();
  hills.fillStyle(0x4b1c48, 1);
  hills.fillTriangle(-20, GROUND_Y - 90, 140, GROUND_Y - 195, 310, GROUND_Y - 90);
  hills.fillTriangle(210, GROUND_Y - 90, 410, GROUND_Y - 175, 620, GROUND_Y - 90);
  hills.fillTriangle(490, GROUND_Y - 90, 680, GROUND_Y - 210, 840, GROUND_Y - 90);
  hills.fillRect(0, GROUND_Y - 115, W, 115);

  // Fort ramparts & battlements
  hills.fillStyle(0x632543, 1);
  hills.fillRect(110, GROUND_Y - 145, 580, 40);
  for (let bx = 114; bx < 686; bx += 22) {
    hills.fillRect(bx, GROUND_Y - 157, 12, 12);
  }

  // Rooftop sandstone parapet & side chhatri domes
  const g = scene.add.graphics();
  const parapetY = GROUND_Y - 82;
  g.fillStyle(0xd99b72, 1);
  g.fillRect(0, parapetY, W, 82);
  g.fillStyle(0xb56d53, 1);
  g.fillRect(0, parapetY, W, 10);
  g.fillStyle(0xe8b994, 1);
  g.fillRect(0, parapetY - 8, W, 8);

  // Jharokha arched cutouts along parapet
  for (let ax = 68; ax < W - 40; ax += 88) {
    g.fillStyle(0x7c3e32, 1);
    g.fillRect(ax, parapetY + 20, 44, 52);
    g.fillStyle(0x3a1829, 0.75);
    g.fillRect(ax + 4, parapetY + 24, 36, 48);
  }

  // Left & right rooftop chhatri pillars + domes
  for (const cx of [52, 748]) {
    g.fillStyle(0xc87a5b, 1);
    g.fillRect(cx - 34, parapetY - 108, 10, 108);
    g.fillRect(cx + 24, parapetY - 108, 10, 108);
    g.fillStyle(0xe09675, 1);
    g.fillRect(cx - 42, parapetY - 118, 84, 12);
    g.fillStyle(0xb84638, 1);
    g.fillEllipse(cx, parapetY - 132, 74, 34);
    g.fillStyle(0xffd066, 1);
    g.fillRect(cx - 3, parapetY - 156, 6, 10);
  }

  // Glowing clay diyas lined along the parapet ledge
  for (let dx = 110; dx <= 690; dx += 116) {
    g.fillStyle(0x994418, 1);
    g.fillRect(dx - 8, parapetY - 12, 16, 6);
    g.fillStyle(0xffdd55, 1);
    g.fillRect(dx - 2, parapetY - 18, 4, 6);
    const glow = scene.add
      .circle(dx, parapetY - 16, 18, 0xffaa22, 0.22)
      .setDepth(2);
    scene.tweens.add({
      targets: glow,
      alpha: { from: 0.14, to: 0.3 },
      duration: 600 + (dx % 300),
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  // Pink sandstone rooftop tiles
  drawFloor(g, 0x5c271c, 0xa85842, 0x8d4433, 0xb86a52);

  // Flying kites (patang) bobbing gently in the sunset sky
  const kiteSpecs = [
    { x: 170, y: 118, color: 0x33ddff },
    { x: 625, y: 105, color: 0xffee33 },
    { x: 520, y: 148, color: 0xff44aa },
  ];
  for (const ks of kiteSpecs) {
    const kite = scene.add.container(ks.x, ks.y).setDepth(1);
    const kg = scene.add.graphics();
    kg.fillStyle(ks.color, 1);
    kg.fillTriangle(0, -12, 12, 0, 0, 12);
    kg.fillTriangle(0, -12, -12, 0, 0, 12);
    kg.lineStyle(1, 0x1a0800, 0.8);
    kg.lineBetween(-12, 0, 12, 0);
    kg.lineBetween(0, -12, 0, 12);
    kg.fillTriangle(-4, 12, 4, 12, 0, 20);
    kite.add(kg);

    scene.tweens.add({
      targets: kite,
      y: ks.y - 10,
      angle: { from: -6, to: 6 },
      duration: 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  const onlookers = createOnlookers(scene, [200, 400, 600], parapetY + 6);

  const particles: FloatingParticle[] = [];
  for (let i = 0; i < 8; i++) {
    const rx = 90 + i * 88;
    const ry = 130 + (i % 3) * 52;
    const node = scene.add
      .rectangle(rx, ry, 3, 3, 0xffcc66, 0.5)
      .setDepth(2);
    particles.push({
      node,
      vx: 10,
      vy: -7,
      life: (i * 0.4) % 2.4,
      maxLife: 2.4,
      resetX: rx,
      resetY: ry,
      bobPhase: i,
      kind: 'ember',
    });
  }

  return createArenaHandles(scene, onlookers, particles);
}

// ─── Shared Arena Helpers ────────────────────────────────────────────────────

function drawDistantCity(
  scene: Phaser.Scene,
  buildingColor: number,
  windowColor: number,
): void {
  const g = scene.add.graphics();
  const slabs = [
    { x: 0, w: 110, h: 190 },
    { x: 90, w: 80, h: 230 },
    { x: 160, w: 130, h: 165 },
    { x: 270, w: 70, h: 250 },
    { x: 330, w: 110, h: 195 },
    { x: 420, w: 120, h: 215 },
    { x: 530, w: 90, h: 170 },
    { x: 610, w: 100, h: 240 },
    { x: 700, w: 100, h: 185 },
  ];

  for (const s of slabs) {
    g.fillStyle(buildingColor, 1);
    g.fillRect(s.x, GROUND_Y - s.h, s.w, s.h);
    g.fillStyle(windowColor, 0.4);
    for (let wy = GROUND_Y - s.h + 20; wy < GROUND_Y - 30; wy += 28) {
      for (let wx = s.x + 10; wx < s.x + s.w - 10; wx += 20) {
        g.fillRect(wx, wy, 8, 12);
      }
    }
  }
}

function drawShopAwning(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  primary: number,
  accent: number,
): void {
  g.fillStyle(primary, 1);
  g.fillRect(x, y, w, 10);
  for (let ax = x; ax < x + w; ax += 16) {
    g.fillStyle(accent, 1);
    g.fillTriangle(ax, y + 10, ax + 8, y + 20, ax + 16, y + 10);
  }
}

function drawWindow(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  g.fillStyle(0x8b7355, 1);
  g.fillRect(x, y, w, h);
  g.fillStyle(0x88aacc, 0.55);
  g.fillRect(x + 4, y + 4, (w - 14) / 2, h - 8);
  g.fillRect(x + 4 + (w - 14) / 2 + 6, y + 4, (w - 14) / 2, h - 8);
  g.fillStyle(0x8b7355, 1);
  g.fillRect(x + w / 2 - 2, y, 4, h);
  g.fillRect(x, y + h / 2 - 2, w, 4);
}

function drawBunting(
  scene: Phaser.Scene,
  posts: readonly number[],
  hangY: number,
): void {
  const g = scene.add.graphics();
  const colours = [0xff4444, 0xffdd00, 0x44ff44, 0x4488ff, 0xff9900];

  for (let pi = 0; pi < posts.length - 1; pi++) {
    const x1 = posts[pi];
    const x2 = posts[pi + 1];
    const steps = 8;

    g.fillStyle(0x1a0a00, 0.7);
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const rx = x1 + (x2 - x1) * t;
      const sag = Math.sin(t * Math.PI) * 20;
      g.fillRect(rx, hangY + sag, 2, 2);
    }

    for (let s = 0; s < steps; s++) {
      const t = (s + 0.5) / steps;
      const fx = x1 + (x2 - x1) * t;
      const fy = hangY + Math.sin(t * Math.PI) * 20;
      const col = colours[(pi * steps + s) % colours.length];
      g.fillStyle(col, 1);
      g.fillTriangle(fx - 6, fy, fx + 6, fy, fx, fy + 14);
      // Tiny marigold pom-pom at post junctions
      if (s === 0) {
        g.fillStyle(0xffaa00, 1);
        g.fillCircle(x1, hangY + 4, 5);
      }
    }
  }
}

function drawFloor(
  g: Phaser.GameObjects.Graphics,
  baseColor: number,
  edgeColor: number,
  tileColor: number,
  tileHighlight: number,
): void {
  g.fillStyle(baseColor, 1);
  g.fillRect(0, GROUND_Y, W, H - GROUND_Y);
  g.fillStyle(edgeColor, 1);
  g.fillRect(0, GROUND_Y, W, 6);

  const tileW = 50;
  const tileH = 20;
  for (let ty = GROUND_Y + 6; ty < H; ty += tileH) {
    const offset = (ty / tileH) % 2 === 0 ? 0 : tileW / 2;
    for (let tx = -tileW + offset; tx < W + tileW; tx += tileW) {
      g.fillStyle(tileColor, 1);
      g.fillRect(tx + 1, ty + 1, tileW - 2, tileH - 2);
      g.fillStyle(tileHighlight, 0.5);
      g.fillRect(tx + 1, ty + 1, tileW - 2, 4);
    }
  }
}

function drawAutoRickshawNose(
  g: Phaser.GameObjects.Graphics,
  x: number,
  groundY: number,
): void {
  // Iconic green/yellow auto-rickshaw silhouette parked at arena edge
  g.fillStyle(0x111111, 1);
  g.fillCircle(x + 26, groundY - 12, 12);
  g.fillStyle(0x555555, 1);
  g.fillCircle(x + 26, groundY - 12, 5);
  // Green lower body
  g.fillStyle(0x166e2e, 1);
  g.fillRect(x, groundY - 52, 44, 38);
  // Yellow canopy & windshield frame
  g.fillStyle(0xf2b705, 1);
  g.fillRect(x, groundY - 94, 40, 42);
  g.fillStyle(0x1a0a00, 1);
  g.fillRect(x + 26, groundY - 86, 12, 26); // windshield
  g.fillStyle(0x88ccff, 0.5);
  g.fillRect(x + 28, groundY - 84, 8, 22);
  // Headlight
  g.fillStyle(0xffee99, 1);
  g.fillRect(x + 42, groundY - 40, 6, 8);
}

function drawClayPot(
  g: Phaser.GameObjects.Graphics,
  cx: number,
  by: number,
  scale = 1,
): void {
  const pw = Math.round(20 * scale);
  const ph = Math.round(28 * scale);
  g.fillStyle(0xcc5522, 1);
  g.fillEllipse(cx, by - ph / 2, pw, ph);
  g.fillStyle(0x993311, 1);
  g.fillRect(cx - pw / 2 + 2, by - ph, pw - 4, 6);
  g.fillStyle(0xdd7744, 0.45);
  g.fillEllipse(cx - pw / 6, by - ph * 0.7, pw / 4, ph / 4);
}

function createOnlookers(
  scene: Phaser.Scene,
  xs: readonly number[],
  baseY: number,
): Phaser.GameObjects.Container[] {
  const colors = [0x3d2448, 0x2f1d38, 0x4b2638];
  return xs.map((x, idx) => {
    const c = scene.add.container(x, baseY).setDepth(2);
    const g = scene.add.graphics();
    g.fillStyle(colors[idx % colors.length], 0.9);
    g.fillRect(-7, -36, 14, 36);
    g.fillCircle(0, -42, 6);
    c.add(g);

    scene.tweens.add({
      targets: c,
      y: baseY - 3,
      duration: 620 + idx * 110,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    return c;
  });
}

function createArenaHandles(
  scene: Phaser.Scene,
  onlookers: Phaser.GameObjects.Container[],
  particles: FloatingParticle[],
): ArenaVisualHandles {
  return {
    onBigHit: () => {
      onlookers.forEach((person, idx) => {
        scene.tweens.add({
          targets: person,
          scaleY: 1.15,
          y: person.y - 8,
          duration: 120 + idx * 20,
          yoyo: true,
          ease: 'Quad.easeOut',
        });
      });
    },
    update: (delta: number) => {
      const dtSec = delta / 1000;
      for (const p of particles) {
        p.life += dtSec;
        if (p.life >= p.maxLife) {
          p.life = 0;
          p.node.setPosition(p.resetX, p.resetY);
        } else {
          const sway =
            Math.sin(p.life * 4 + p.bobPhase) *
            (p.kind === 'steam' ? 14 : 18);
          p.node.x += (p.vx + sway) * dtSec;
          p.node.y += p.vy * dtSec;
        }
        const progress = p.life / p.maxLife;
        const alpha =
          p.kind === 'steam'
            ? (1 - progress) * 0.45
            : Math.sin(progress * Math.PI) * 0.65;
        p.node.setAlpha(Math.max(0, alpha));
      }
    },
    destroy: () => {
      for (const p of particles) {
        p.node.destroy();
      }
      for (const o of onlookers) {
        o.destroy();
      }
    },
  };
}
