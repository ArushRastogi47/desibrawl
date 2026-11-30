import Phaser from 'phaser';
import type { Fighter } from '../entities/Fighter';
import { SPRITE_SCALE } from './FighterSprites';

function hexToColorInt(hex: string): number {
  return Phaser.Display.Color.HexStringToColor(hex).color;
}

/**
 * Plays the dramatic Super Freeze flash: dims the bazaar backdrop behind the
 * fighters, radiates concentric energy rings & starburst rays around the caster,
 * and sweeps the signature special name banner across the sky.
 */
export function playSuperFreezeFlash(
  scene: Phaser.Scene,
  fighter: Fighter,
  dimRect: Phaser.GameObjects.Rectangle,
  freezeMs: number,
): void {
  const energyCol = hexToColorInt(fighter.profile.palette.energy);
  const coreCol = hexToColorInt(fighter.profile.palette.energyCore);
  const cx = fighter.x;
  const cy = fighter.y - 74;

  // 1. Backdrop dim pulse (sits at depth 5, behind fighters at depth 6+)
  dimRect.setAlpha(0.64);
  scene.tweens.add({
    targets: dimRect,
    alpha: 0,
    delay: freezeMs,
    duration: 240,
    ease: 'Quad.easeOut',
  });

  // 2. Center flash flare behind fighter
  const coreBurst = scene.add
    .circle(cx, cy, 18, coreCol, 0.92)
    .setDepth(5);
  scene.tweens.add({
    targets: coreBurst,
    scale: 3.4,
    alpha: 0,
    duration: freezeMs + 100,
    ease: 'Cubic.easeOut',
    onComplete: () => coreBurst.destroy(),
  });

  // 3. Two expanding concentric aura rings
  for (let i = 0; i < 2; i++) {
    const ring = scene.add
      .circle(cx, cy, 24 + i * 10, energyCol, 0)
      .setStrokeStyle(3 - i, i === 0 ? coreCol : energyCol, 0.95)
      .setDepth(5);

    scene.tweens.add({
      targets: ring,
      scale: 3.2 + i * 0.9,
      alpha: 0,
      delay: i * 55,
      duration: freezeMs + 140,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  // 4. Radial starburst rays
  const rayCount = 12;
  for (let i = 0; i < rayCount; i++) {
    const angle = (Math.PI * 2 * i) / rayCount;
    const ray = scene.add
      .rectangle(cx, cy, 38, i % 2 === 0 ? 4 : 2, i % 2 === 0 ? coreCol : energyCol, 0.95)
      .setRotation(angle)
      .setDepth(5);

    scene.tweens.add({
      targets: ray,
      x: cx + Math.cos(angle) * 78,
      y: cy + Math.sin(angle) * 78,
      scaleX: 1.8,
      alpha: 0,
      duration: freezeMs + 90,
      ease: 'Quad.easeOut',
      onComplete: () => ray.destroy(),
    });
  }

  // 5. Dramatic Special Move Title Banner across upper arena
  const dir = fighter.facingRight ? 1 : -1;
  const banner = scene.add
    .text(
      400 - dir * 70,
      138,
      `★ ${fighter.profile.specialName.toUpperCase()}! ★`,
      {
        fontFamily: '"Courier New", monospace',
        fontSize: '26px',
        fontStyle: 'bold',
        color: fighter.profile.palette.energyCore,
        stroke: fighter.profile.palette.energy,
        strokeThickness: 6,
      },
    )
    .setOrigin(0.5)
    .setShadow(0, 3, '#1a0800', 6)
    .setDepth(29);

  scene.tweens.add({
    targets: banner,
    x: 400,
    scale: { from: 1.25, to: 1 },
    duration: 180,
    ease: 'Back.easeOut',
    onComplete: () => {
      scene.tweens.add({
        targets: banner,
        x: 400 + dir * 40,
        alpha: 0,
        delay: 360,
        duration: 220,
        ease: 'Quad.easeIn',
        onComplete: () => banner.destroy(),
      });
    },
  });
}

/** Spawns a tinted translucent sprite ghost behind a dashing special attacker. */
export function spawnAfterimage(scene: Phaser.Scene, fighter: Fighter): void {
  const ghost = scene.add
    .sprite(fighter.x, fighter.y, fighter.sprite.texture.key)
    .setOrigin(0.5, 1)
    .setScale(SPRITE_SCALE)
    .setFlipX(fighter.sprite.flipX)
    .setTintFill(hexToColorInt(fighter.profile.palette.energy))
    .setAlpha(0.5)
    .setDepth(5);

  scene.tweens.add({
    targets: ghost,
    alpha: 0,
    duration: 220,
    ease: 'Quad.easeOut',
    onComplete: () => ghost.destroy(),
  });
}

/**
 * Triggers character-unique active-phase world VFX choreography when the
 * signature special erupts.
 */
export function playSignatureActiveVfx(
  scene: Phaser.Scene,
  fighter: Fighter,
  groundY: number,
): void {
  const dir = fighter.facingRight ? 1 : -1;
  const energyCol = hexToColorInt(fighter.profile.palette.energy);
  const coreCol = hexToColorInt(fighter.profile.palette.energyCore);

  switch (fighter.profile.id) {
    case 'raju':
      playChaiSteamUpperVfx(scene, fighter, groundY, dir, energyCol, coreCol);
      break;
    case 'shera':
      playDholakSlamVfx(scene, fighter, groundY, dir, energyCol, coreCol);
      break;
    case 'meera':
      playLathiWhirlVfx(scene, fighter, dir, energyCol, coreCol);
      break;
    case 'chacha':
      playKettleCycloneVfx(scene, fighter, groundY, dir, energyCol, coreCol);
      break;
  }
}

function playChaiSteamUpperVfx(
  scene: Phaser.Scene,
  fighter: Fighter,
  groundY: number,
  dir: number,
  energyCol: number,
  coreCol: number,
): void {
  // Ground launch shockwave
  const ring = scene.add
    .ellipse(fighter.x, groundY, 26, 8, energyCol, 0)
    .setStrokeStyle(3, coreCol, 0.95)
    .setDepth(8);
  scene.tweens.add({
    targets: ring,
    scaleX: 4.5,
    scaleY: 2.2,
    alpha: 0,
    duration: 260,
    ease: 'Quad.easeOut',
    onComplete: () => ring.destroy(),
  });

  // Rising blazing dragon pillar + spiralling flame orbs
  const pillar = scene.add
    .rectangle(fighter.x + dir * 26, groundY - 60, 26, 120, energyCol, 0.72)
    .setDepth(8);
  const inner = scene.add
    .rectangle(fighter.x + dir * 26, groundY - 60, 10, 110, coreCol, 0.9)
    .setDepth(8);

  scene.tweens.add({
    targets: [pillar, inner],
    x: fighter.x + dir * 56,
    y: groundY - 125,
    scaleX: 0.35,
    scaleY: 1.35,
    alpha: 0,
    duration: 300,
    ease: 'Cubic.easeOut',
    onComplete: () => {
      pillar.destroy();
      inner.destroy();
    },
  });

  for (let i = 0; i < 8; i++) {
    const orb = scene.add
      .circle(
        fighter.x + dir * (16 + (i % 3) * 14),
        groundY - 24 - i * 12,
        6 - (i % 3),
        i % 2 === 0 ? coreCol : energyCol,
        0.95,
      )
      .setDepth(9);

    scene.tweens.add({
      targets: orb,
      x: orb.x + dir * (28 + (i % 2) * 18),
      y: orb.y - 95,
      alpha: 0,
      scale: 0.3,
      delay: i * 18,
      duration: 290,
      ease: 'Quad.easeOut',
      onComplete: () => orb.destroy(),
    });
  }
}

function playDholakSlamVfx(
  scene: Phaser.Scene,
  fighter: Fighter,
  groundY: number,
  dir: number,
  energyCol: number,
  coreCol: number,
): void {
  scene.cameras.main.shake(170, 0.0085);
  const impactX = fighter.x + dir * 48;

  // Expanding twin seismic ground shockwaves
  for (let i = 0; i < 2; i++) {
    const wave = scene.add
      .ellipse(impactX, groundY, 34, 12, energyCol, 0)
      .setStrokeStyle(4 - i, i === 0 ? coreCol : energyCol, 0.95)
      .setDepth(8);

    scene.tweens.add({
      targets: wave,
      scaleX: 5.2 + i * 1.4,
      scaleY: 2.6 + i * 0.6,
      alpha: 0,
      delay: i * 50,
      duration: 320,
      ease: 'Cubic.easeOut',
      onComplete: () => wave.destroy(),
    });
  }

  // Forward sonic crescent wall
  const blast = scene.add
    .ellipse(impactX + dir * 18, groundY - 56, 36, 92, energyCol, 0.55)
    .setStrokeStyle(3, coreCol, 0.95)
    .setDepth(8);
  scene.tweens.add({
    targets: blast,
    x: impactX + dir * 72,
    scaleX: 1.8,
    scaleY: 1.2,
    alpha: 0,
    duration: 240,
    ease: 'Quad.easeOut',
    onComplete: () => blast.destroy(),
  });

  // Terracotta & gold ground debris shards
  for (let i = 0; i < 10; i++) {
    const spread = (i - 4.5) * 12;
    const shard = scene.add
      .rectangle(impactX + spread * 0.4, groundY - 4, 7, 7, i % 3 === 0 ? coreCol : 0xcc5522)
      .setDepth(9);

    scene.tweens.add({
      targets: shard,
      x: shard.x + dir * 24 + spread * 1.2,
      y: groundY - 44 - (i % 4) * 16,
      rotation: (i % 2 === 0 ? 1 : -1) * 3.5,
      alpha: 0,
      duration: 320,
      ease: 'Quad.easeOut',
      onComplete: () => shard.destroy(),
    });
  }
}

function playLathiWhirlVfx(
  scene: Phaser.Scene,
  fighter: Fighter,
  dir: number,
  energyCol: number,
  coreCol: number,
): void {
  const cx = fighter.x + dir * 32;
  const cy = fighter.y - 68;

  // Twin rotating crescent slash arcs
  for (let i = 0; i < 2; i++) {
    const slash = scene.add.graphics().setPosition(cx, cy).setDepth(9);
    const radius = 58 + i * 14;
    slash.lineStyle(i === 0 ? 5 : 3, i === 0 ? energyCol : coreCol, 0.95);
    slash.beginPath();
    slash.arc(0, 0, radius, -1.1, 1.1, false);
    slash.strokePath();
    slash.setScale(dir, 1);

    scene.tweens.add({
      targets: slash,
      x: cx + dir * 56,
      angle: dir * (160 + i * 45),
      scaleX: dir * 1.25,
      scaleY: 1.25,
      alpha: 0,
      delay: i * 35,
      duration: 260,
      ease: 'Cubic.easeOut',
      onComplete: () => slash.destroy(),
    });
  }

  // Radiant lotus-pink & gold petal sparks
  for (let i = 0; i < 10; i++) {
    const ang = -1.2 + (2.4 * i) / 9;
    const spark = scene.add
      .rectangle(cx, cy, 8, 4, i % 2 === 0 ? coreCol : energyCol, 0.95)
      .setRotation(ang)
      .setDepth(9);

    scene.tweens.add({
      targets: spark,
      x: cx + dir * (40 + Math.cos(ang) * 76),
      y: cy + Math.sin(ang) * 76,
      alpha: 0,
      scale: 0.4,
      duration: 250,
      ease: 'Quad.easeOut',
      onComplete: () => spark.destroy(),
    });
  }
}

function playKettleCycloneVfx(
  scene: Phaser.Scene,
  fighter: Fighter,
  groundY: number,
  dir: number,
  energyCol: number,
  coreCol: number,
): void {
  // 4 stacked swirling cyan-mint steam vortex rings
  for (let i = 0; i < 4; i++) {
    const y = groundY - 24 - i * 28;
    const width = 44 + i * 16;
    const ring = scene.add
      .ellipse(fighter.x, y, width, 14, energyCol, 0)
      .setStrokeStyle(3, i % 2 === 0 ? coreCol : energyCol, 0.92)
      .setDepth(9);

    scene.tweens.add({
      targets: ring,
      x: fighter.x + dir * (46 + i * 10),
      scaleX: 1.55,
      scaleY: 1.25,
      alpha: 0,
      delay: i * 28,
      duration: 280,
      ease: 'Quad.easeOut',
      onComplete: () => ring.destroy(),
    });
  }

  // Orbiting steam puffs erupting outward
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10;
    const puff = scene.add
      .circle(
        fighter.x + Math.cos(angle) * 18,
        groundY - 62 + Math.sin(angle) * 26,
        6,
        i % 2 === 0 ? coreCol : energyCol,
        0.88,
      )
      .setDepth(9);

    scene.tweens.add({
      targets: puff,
      x: puff.x + dir * 55 + Math.cos(angle) * 44,
      y: puff.y - 38 + Math.sin(angle) * 22,
      scale: 1.4,
      alpha: 0,
      duration: 300,
      ease: 'Cubic.easeOut',
      onComplete: () => puff.destroy(),
    });
  }
}
