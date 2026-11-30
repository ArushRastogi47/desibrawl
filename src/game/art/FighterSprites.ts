import type Phaser from 'phaser';
import { FighterProfile } from '../data/fighters';
import {
  bakePixelTexture,
  gridToDataUrl,
  PaletteMap,
  PixelGrid,
} from './PixelArtRenderer';

export const SPRITE_GRID_W = 54;
export const SPRITE_GRID_H = 52;
export const SPRITE_SCALE = 3; // 54×52 -> 162×156 px on screen

export type FighterPose =
  | 'idle1'
  | 'idle2'
  | 'walk1'
  | 'walk2'
  | 'walk3'
  | 'walk4'
  | 'jump'
  | 'crouch'
  | 'punch_startup'
  | 'punch_active'
  | 'kick_startup'
  | 'kick_active'
  | 'sweep_startup'
  | 'sweep_active'
  | 'special_startup'
  | 'special_active'
  | 'block'
  | 'crouch_block'
  | 'hit'
  | 'ko1'
  | 'ko2';

export const ALL_FIGHTER_POSES: readonly FighterPose[] = [
  'idle1',
  'idle2',
  'walk1',
  'walk2',
  'walk3',
  'walk4',
  'jump',
  'crouch',
  'punch_startup',
  'punch_active',
  'kick_startup',
  'kick_active',
  'sweep_startup',
  'sweep_active',
  'special_startup',
  'special_active',
  'block',
  'crouch_block',
  'hit',
  'ko1',
  'ko2',
];

const portraitCache = new Map<string, string>();

export function buildPaletteMap(profile: FighterProfile): PaletteMap {
  const p = profile.palette;
  return {
    O: '#140804',
    W: '#ffffff',
    E_EYE: '#100c0c',
    S: p.skin,
    s: p.skinShade,
    H: p.skinHi,
    K: p.kurta,
    k: p.kurtaShade,
    L: p.kurtaHi,
    D: p.dhoti,
    d: p.dhotiShade,
    B: p.belt,
    T: p.headgear,
    t: p.headgearAccent,
    R: p.hair,
    F: p.facialHair ?? p.skinShade,
    G: p.guardAura,
    E: p.energy,
    C: p.energyCore,
    SH: '#3b2110',
    GL: '#e6f7ff',
  };
}

export function getFighterTextureKey(
  fighterId: string,
  pose: FighterPose,
): string {
  return `fighter_v2_${fighterId}_${pose}`;
}

export function ensureFighterTextures(
  scene: Phaser.Scene,
  profile: FighterProfile,
): void {
  const palette = buildPaletteMap(profile);
  for (const pose of ALL_FIGHTER_POSES) {
    const key = getFighterTextureKey(profile.id, pose);
    if (scene.textures.exists(key)) continue;
    const grid = buildPoseGrid(profile, pose);
    bakePixelTexture(scene, key, grid, palette);
  }
}

export function getFighterPortraitUrl(profile: FighterProfile): string {
  const cached = portraitCache.get(profile.id);
  if (cached) return cached;
  const grid = buildPoseGrid(profile, 'idle1');
  const url = gridToDataUrl(grid, buildPaletteMap(profile), 3);
  if (url) portraitCache.set(profile.id, url);
  return url;
}

function buildPoseGrid(profile: FighterProfile, pose: FighterPose): PixelGrid {
  const g = new PixelGrid(SPRITE_GRID_W, SPRITE_GRID_H);

  if (pose === 'ko2') {
    drawKoFloorPose(g, profile);
    g.applyOutline('O');
    return g;
  }

  if (pose === 'ko1') {
    drawKoTumblePose(g, profile);
    g.applyOutline('O');
    return g;
  }

  const isCrouching =
    pose === 'crouch' ||
    pose === 'crouch_block' ||
    pose === 'sweep_startup' ||
    pose === 'sweep_active';

  // Anchor offsets (base centre x = 27, feet touch y = 50)
  let shiftX = 0;
  let shiftY = 0;

  if (pose === 'idle2') shiftY = 1;
  if (pose === 'walk2' || pose === 'walk4') shiftY = -1;
  if (pose === 'jump') shiftY = -4;
  if (isCrouching) shiftY = 11;
  if (pose === 'punch_startup') shiftX = -2;
  if (pose === 'punch_active') shiftX = 3;
  if (pose === 'kick_startup') shiftX = -2;
  if (pose === 'kick_active') shiftX = -3;
  if (pose === 'special_startup') {
    shiftX = -2;
    shiftY = 3;
  }
  if (pose === 'special_active') shiftX = 3;
  if (pose === 'hit') {
    shiftX = -4;
    shiftY = 1;
  }

  const cx = 27 + shiftX;
  const hipY = (isCrouching ? 39 : 33) + shiftY - (isCrouching ? 11 : 0);
  const torsoTopY = (isCrouching ? 27 : 18) + (isCrouching ? 0 : shiftY);
  const headY = (isCrouching ? 15 : 5) + (isCrouching ? 0 : shiftY);

  // 1. Legs / Dhoti
  drawLegs(g, pose, cx, hipY, isCrouching);

  // 2. Back arm (behind torso)
  drawBackArm(g, profile, pose, cx, torsoTopY);

  // 3. Kurta torso + shading + belt + sash
  drawTorso(g, profile, pose, cx, torsoTopY, isCrouching);

  // 4. Head + headgear + face
  const headTiltX =
    pose === 'hit' ? -2 : pose === 'kick_active' ? -2 : pose === 'punch_active' ? 1 : 0;
  drawHead(g, profile, pose, cx + headTiltX, headY);

  // 5. Front arm (in front of torso)
  drawFrontArm(g, profile, pose, cx, torsoTopY);

  // 6. Crisp 1px sprite outline around body before glowing FX
  g.applyOutline('O');

  // 7. Translucent / glowing combat FX streaks & aura barriers
  drawPostOutlineEffects(g, profile, pose, cx, torsoTopY, hipY);

  return g;
}

function drawLegs(
  g: PixelGrid,
  pose: FighterPose,
  cx: number,
  hipY: number,
  isCrouching: boolean,
): void {
  // Draped dhoti skirt/pelvis
  g.rect(cx - 7, hipY, 15, isCrouching ? 5 : 6, 'D');
  g.rect(cx - 7, hipY, 5, isCrouching ? 5 : 6, 'd');

  const sandal = (sx: number, sy: number, w = 5) => {
    g.rect(sx, sy, w, 2, 'SH');
    g.set(sx + 1, sy, 'B');
  };

  switch (pose) {
    case 'walk1':
      // Wide stride: back leg trailing left, front leg forward right
      g.line(cx - 4, hipY + 4, cx - 9, 48, 'D', 4);
      g.line(cx - 5, hipY + 4, cx - 10, 48, 'd', 2);
      sandal(cx - 11, 49, 5);
      g.line(cx + 3, hipY + 4, cx + 8, 48, 'D', 4);
      sandal(cx + 6, 49, 5);
      break;
    case 'walk2':
      g.rect(cx - 5, hipY + 4, 4, 13, 'd');
      sandal(cx - 5, 49, 5);
      g.line(cx + 2, hipY + 4, cx + 4, 44, 'D', 4);
      sandal(cx + 3, 45, 5);
      break;
    case 'walk3':
      g.line(cx - 3, hipY + 4, cx + 7, 48, 'D', 4);
      sandal(cx + 5, 49, 5);
      g.line(cx + 3, hipY + 4, cx - 8, 48, 'd', 4);
      sandal(cx - 10, 49, 5);
      break;
    case 'walk4':
      g.line(cx - 3, hipY + 4, cx - 4, 44, 'd', 4);
      sandal(cx - 5, 45, 5);
      g.rect(cx + 2, hipY + 4, 4, 13, 'D');
      sandal(cx + 2, 49, 5);
      break;
    case 'jump':
      // Knees tucked energetically
      g.rect(cx - 7, hipY + 3, 5, 7, 'd');
      g.rect(cx + 2, hipY + 2, 6, 6, 'D');
      sandal(cx - 7, hipY + 10, 5);
      sandal(cx + 3, hipY + 8, 5);
      break;
    case 'crouch':
    case 'crouch_block':
      g.rect(cx - 8, hipY + 3, 6, 8, 'd');
      g.rect(cx + 2, hipY + 3, 6, 8, 'D');
      sandal(cx - 8, 49, 6);
      sandal(cx + 2, 49, 6);
      break;
    case 'sweep_startup':
      g.rect(cx - 7, hipY + 3, 6, 8, 'd');
      g.rect(cx + 2, hipY + 2, 5, 6, 'D');
      sandal(cx - 7, 49, 5);
      break;
    case 'sweep_active':
      // Planted back knee + long ground sweep leg out right
      g.rect(cx - 8, hipY + 4, 6, 7, 'd');
      sandal(cx - 8, 49, 5);
      g.line(cx + 1, hipY + 6, cx + 21, 47, 'D', 4);
      g.rect(cx + 20, 46, 4, 3, 'S');
      g.rect(cx + 21, 47, 3, 2, 'SH');
      break;
    case 'kick_startup':
      g.rect(cx - 6, hipY + 4, 5, 13, 'd');
      sandal(cx - 6, 49, 5);
      // Raised front knee
      g.rect(cx + 2, hipY - 1, 7, 5, 'D');
      g.rect(cx + 6, hipY + 3, 4, 5, 'S');
      break;
    case 'kick_active':
      // Solid planted back leg
      g.line(cx - 4, hipY + 4, cx - 6, 48, 'd', 5);
      sandal(cx - 7, 49, 6);
      // High snapped kick to right
      g.line(cx + 2, hipY + 1, cx + 21, hipY - 4, 'D', 4);
      g.rect(cx + 20, hipY - 6, 4, 4, 'S');
      g.rect(cx + 21, hipY - 5, 3, 3, 'SH');
      break;
    case 'punch_active':
    case 'special_active':
      // Forward lunge stance
      g.line(cx - 4, hipY + 4, cx - 9, 48, 'd', 4);
      sandal(cx - 11, 49, 5);
      g.line(cx + 3, hipY + 4, cx + 8, 48, 'D', 4);
      sandal(cx + 6, 49, 6);
      break;
    case 'hit':
      g.line(cx - 4, hipY + 4, cx - 7, 48, 'd', 4);
      sandal(cx - 9, 49, 5);
      g.line(cx + 3, hipY + 4, cx + 7, 48, 'D', 4);
      sandal(cx + 5, 49, 5);
      break;
    default:
      // Grounded fighting stance
      g.rect(cx - 6, hipY + 4, 5, 13, 'd');
      g.rect(cx + 2, hipY + 4, 5, 13, 'D');
      g.rect(cx + 4, hipY + 5, 2, 10, 'd');
      sandal(cx - 7, 49, 6);
      sandal(cx + 2, 49, 6);
      break;
  }
}

function drawTorso(
  g: PixelGrid,
  profile: FighterProfile,
  pose: FighterPose,
  cx: number,
  topY: number,
  isCrouching: boolean,
): void {
  const height = isCrouching ? 13 : 16;
  // Main torso block
  g.rect(cx - 7, topY, 15, height, 'K');
  // Back shading & front rim highlight
  g.rect(cx - 7, topY, 4, height, 'k');
  g.rect(cx + 5, topY + 1, 3, height - 3, 'L');
  // Broad shoulders
  g.rect(cx - 8, topY + 1, 17, 4, 'K');
  g.rect(cx - 8, topY + 1, 4, 4, 'k');
  g.rect(cx + 6, topY + 1, 3, 4, 'L');

  // Collar / chest trim
  g.rect(cx - 1, topY, 4, 4, 'B');
  if (profile.palette.headStyle === 'cap') {
    // Waistcoat lapel look for Chacha
    g.rect(cx - 2, topY, 6, 5, 'W');
  }

  // Waist belt
  const beltY = topY + height - 2;
  g.rect(cx - 7, beltY, 15, 2, 'B');

  // Flowing sash tail on back hip (adds subtle idle/walk motion)
  const tailSwing =
    pose === 'idle2' || pose === 'walk1' || pose === 'punch_active' ? -2 : 0;
  g.line(cx - 7, beltY + 1, cx - 10 + tailSwing, beltY + 7, 'B', 1);
}

function drawHead(
  g: PixelGrid,
  profile: FighterProfile,
  pose: FighterPose,
  cx: number,
  topY: number,
): void {
  const style = profile.palette.headStyle;

  // Neck
  g.rect(cx - 3, topY + 10, 6, 4, 's');

  // Rounded head block
  g.rect(cx - 5, topY + 2, 10, 10, 'S');
  g.rect(cx - 4, topY + 1, 8, 1, 'S');
  // Face shading on left/back + cheekbone highlight
  g.rect(cx - 5, topY + 2, 2, 9, 's');
  g.rect(cx + 1, topY + 4, 2, 2, 'H');

  // Headgear & hair by fighter archetype
  if (style === 'turban') {
    g.ellipse(cx, topY + 2, 6, 4, 'T');
    g.rect(cx - 6, topY + 1, 12, 2, 't');
    g.rect(cx - 5, topY + 3, 10, 1, 't');
    // Turban tail draping down back side
    const tailOffset = pose === 'idle2' || pose === 'walk2' ? -1 : 0;
    g.rect(cx - 8 + tailOffset, topY + 2, 3, 7, 'T');
    g.set(cx - 7 + tailOffset, topY + 3, 't');
  } else if (style === 'braid') {
    g.rect(cx - 5, topY, 10, 4, 'R');
    g.rect(cx - 6, topY + 2, 2, 6, 'R');
    // Golden hair ornament
    g.rect(cx + 1, topY + 2, 2, 2, 'T');
    // Long flowing braid trailing left
    const braidOffset = pose === 'walk1' || pose === 'punch_active' ? -2 : 0;
    g.line(cx - 5, topY + 5, cx - 10 + braidOffset, topY + 14, 'R', 2);
    g.set(cx - 10 + braidOffset, topY + 14, 't');
  } else if (style === 'cap') {
    // Classic white Nehru cap
    g.rect(cx - 5, topY - 1, 10, 4, 'T');
    g.rect(cx - 4, topY - 2, 8, 1, 'T');
    g.rect(cx - 5, topY + 2, 10, 1, 't');
    g.rect(cx - 6, topY + 3, 2, 4, 'R'); // white sideburn
  } else {
    // Spiky hair + bright headband with trailing tails
    g.rect(cx - 5, topY, 10, 4, 'R');
    g.set(cx - 4, topY - 1, 'R');
    g.set(cx - 1, topY - 1, 'R');
    g.set(cx + 2, topY - 1, 'R');
    g.rect(cx - 6, topY + 2, 11, 2, 'T');
    const tailOffset = pose === 'idle2' || pose === 'walk1' ? -2 : 0;
    g.line(cx - 6, topY + 3, cx - 10 + tailOffset, topY + 6, 'T', 1);
  }

  const eyeY = topY + 6;
  // Eyes & brow
  if (pose === 'hit') {
    g.rect(cx + 1, eyeY, 3, 2, 'W');
    g.set(cx + 2, eyeY, 'E_EYE');
  } else {
    g.rect(cx - 1, eyeY - 1, 5, 1, 'R');
    g.rect(cx, eyeY, 2, 2, 'E_EYE');
    g.set(cx, eyeY, 'W');
    g.rect(cx + 3, eyeY, 2, 2, 'E_EYE');
    g.set(cx + 3, eyeY, 'W');
  }

  // Spectacles for Chacha
  if (profile.palette.glasses) {
    g.rect(cx - 1, eyeY, 3, 2, 'GL');
    g.rect(cx + 3, eyeY, 2, 2, 'GL');
    g.set(cx + 2, eyeY, 'B');
  }

  // Facial hair (moustache / full beard)
  if (profile.palette.facialHair) {
    if (style === 'turban') {
      g.rect(cx - 3, topY + 9, 8, 3, 'F');
    } else {
      g.rect(cx - 1, topY + 9, 6, 2, 'F');
    }
  }
}

function drawBackArm(
  g: PixelGrid,
  profile: FighterProfile,
  pose: FighterPose,
  cx: number,
  torsoTopY: number,
): void {
  const style = profile.palette.headStyle;

  switch (pose) {
    case 'walk1':
    case 'punch_active':
      // Trailing back arm
      g.line(cx - 7, torsoTopY + 3, cx - 12, torsoTopY + 10, 's', 3);
      g.rect(cx - 14, torsoTopY + 9, 3, 3, 's');
      break;
    case 'jump':
    case 'hit':
      g.line(cx - 7, torsoTopY + 2, cx - 12, torsoTopY - 4, 's', 3);
      g.rect(cx - 13, torsoTopY - 6, 3, 3, 's');
      break;
    case 'block':
    case 'crouch_block':
      g.line(cx + 3, torsoTopY + 5, cx + 6, torsoTopY - 2, 's', 3);
      break;
    case 'special_startup':
      if (style === 'turban') {
        // Shera raises giant back fist overhead
        g.line(cx - 7, torsoTopY + 2, cx - 8, torsoTopY - 9, 's', 4);
        g.rect(cx - 10, torsoTopY - 12, 5, 4, 'H');
      } else {
        g.line(cx - 7, torsoTopY + 4, cx - 11, torsoTopY + 9, 's', 3);
        g.rect(cx - 13, torsoTopY + 8, 4, 4, 's');
      }
      break;
    case 'special_active':
      if (style === 'cap') {
        // Chacha spins wide with twin arms flung out
        g.rect(cx - 18, torsoTopY + 3, 12, 3, 's');
        g.rect(cx - 21, torsoTopY + 2, 4, 5, 'H');
      } else if (style === 'turban') {
        // Shera's double-palm forward crash
        g.rect(cx - 2, torsoTopY + 5, 16, 4, 's');
        g.rect(cx + 13, torsoTopY + 4, 5, 5, 's');
      } else {
        g.line(cx - 6, torsoTopY + 3, cx - 11, torsoTopY + 8, 's', 3);
      }
      break;
    default:
      // Guarding back fist held near chin/chest
      g.line(cx - 7, torsoTopY + 3, cx - 5, torsoTopY + 10, 'k', 3);
      g.rect(cx - 4, torsoTopY + 8, 4, 4, 's');
      break;
  }
}

function drawFrontArm(
  g: PixelGrid,
  profile: FighterProfile,
  pose: FighterPose,
  cx: number,
  torsoTopY: number,
): void {
  const style = profile.palette.headStyle;

  switch (pose) {
    case 'punch_startup':
      // Fist chambered tightly at hip
      g.line(cx + 4, torsoTopY + 3, cx - 2, torsoTopY + 9, 'S', 3);
      g.rect(cx - 4, torsoTopY + 8, 4, 4, 'H');
      break;
    case 'punch_active':
      // Straight heavy jab reaching out right
      g.rect(cx + 5, torsoTopY + 3, 14, 3, 'S');
      g.rect(cx + 6, torsoTopY + 3, 6, 3, 'L');
      g.rect(cx + 18, torsoTopY + 2, 5, 5, 'H'); // big fist
      break;
    case 'special_startup':
      if (style === 'turban') {
        // Shera raises heavy front fist overhead for Dholak Slam
        g.line(cx + 6, torsoTopY + 2, cx + 9, torsoTopY - 9, 'S', 4);
        g.rect(cx + 7, torsoTopY - 12, 5, 4, 'H');
      } else if (style === 'braid') {
        // Meera holds golden lathi across chest
        g.rect(cx + 2, torsoTopY + 5, 8, 3, 'S');
        g.rect(cx - 8, torsoTopY + 8, 22, 2, 'B');
        g.rect(cx + 7, torsoTopY + 5, 4, 4, 'H');
      } else if (style === 'cap') {
        // Chacha coiled cyclone stance
        g.rect(cx + 3, torsoTopY + 5, 8, 3, 'S');
        g.rect(cx + 9, torsoTopY + 4, 4, 4, 'H');
      } else {
        // Raju coiled low right fist ready for uppercut
        g.line(cx + 4, torsoTopY + 4, cx + 2, torsoTopY + 12, 'S', 3);
        g.rect(cx + 1, torsoTopY + 11, 5, 4, 'H');
      }
      break;
    case 'special_active':
      if (style === 'headband') {
        // Raju: soaring dragon uppercut
        g.line(cx + 6, torsoTopY + 5, cx + 11, torsoTopY - 11, 'S', 4);
        g.rect(cx + 9, torsoTopY - 14, 5, 5, 'H');
      } else if (style === 'braid') {
        // Meera: extended golden lathi staff thrust
        g.rect(cx + 4, torsoTopY + 4, 8, 3, 'S');
        g.rect(cx - 4, torsoTopY + 5, 25, 2, 'B');
        g.rect(cx + 19, torsoTopY + 4, 4, 4, 'H');
      } else if (style === 'cap') {
        // Chacha: spinning whirlwind front arm
        g.rect(cx + 5, torsoTopY + 3, 13, 3, 'S');
        g.rect(cx + 17, torsoTopY + 2, 4, 5, 'H');
      } else {
        // Shera: crashing double-palm forward thrust
        g.rect(cx + 5, torsoTopY + 2, 14, 4, 'S');
        g.rect(cx + 17, torsoTopY + 1, 5, 6, 'H');
      }
      break;
    case 'block':
    case 'crouch_block':
      // Vertical forearm guard directly in front of face/chest
      g.rect(cx + 3, torsoTopY + 4, 6, 4, 'K');
      g.rect(cx + 7, torsoTopY - 3, 4, 11, 'S');
      g.rect(cx + 7, torsoTopY - 4, 4, 4, 'H');
      break;
    case 'jump':
    case 'hit':
      g.line(cx + 6, torsoTopY + 2, cx + 11, torsoTopY - 4, 'S', 3);
      g.rect(cx + 10, torsoTopY - 6, 3, 3, 'H');
      break;
    case 'kick_active':
    case 'sweep_active':
      // Counter-balance guard arm tucked near chest
      g.line(cx + 5, torsoTopY + 3, cx + 9, torsoTopY + 6, 'S', 3);
      g.rect(cx + 8, torsoTopY + 5, 4, 4, 'H');
      break;
    default:
      // Active arcade fighting guard
      g.line(cx + 5, torsoTopY + 3, cx + 10, torsoTopY + 8, 'K', 3);
      g.rect(cx + 8, torsoTopY + 5, 4, 4, 'S');
      g.rect(cx + 9, torsoTopY + 3, 4, 4, 'H');
      break;
  }
}

function drawPostOutlineEffects(
  g: PixelGrid,
  profile: FighterProfile,
  pose: FighterPose,
  cx: number,
  torsoTopY: number,
  hipY: number,
): void {
  if (pose === 'punch_active') {
    g.line(cx + 15, torsoTopY + 1, cx + 22, torsoTopY + 2, 'E', 1);
    g.line(cx + 18, torsoTopY + 4, cx + 23, torsoTopY + 4, 'C', 1);
    g.line(cx + 15, torsoTopY + 8, cx + 21, torsoTopY + 7, 'E', 1);
  } else if (pose === 'kick_active') {
    g.line(cx + 14, hipY - 7, cx + 22, hipY - 6, 'E', 1);
    g.line(cx + 17, hipY - 4, cx + 23, hipY - 4, 'C', 1);
  } else if (pose === 'sweep_active') {
    g.line(cx + 14, 45, cx + 23, 46, 'E', 1);
    g.line(cx + 18, 48, cx + 24, 48, 'C', 1);
  } else if (pose === 'special_startup') {
    // Crackling outer power-up flares around the coiled fighter
    g.line(cx - 14, torsoTopY + 12, cx - 18, torsoTopY + 2, 'E', 1);
    g.line(cx + 14, torsoTopY + 12, cx + 18, torsoTopY + 2, 'E', 1);
    g.line(cx - 12, torsoTopY - 4, cx - 16, torsoTopY - 11, 'C', 1);
    g.line(cx + 12, torsoTopY - 4, cx + 16, torsoTopY - 11, 'C', 1);
    g.rect(cx - 14, 47, 4, 2, 'E');
    g.rect(cx + 11, 47, 4, 2, 'E');
  } else if (pose === 'special_active') {
    const style = profile.palette.headStyle;
    if (style === 'headband') {
      // Blazing rising saffron-gold uppercut flame pillar
      g.line(cx + 12, torsoTopY + 9, cx + 12, torsoTopY - 16, 'E', 5);
      g.line(cx + 12, torsoTopY + 6, cx + 12, torsoTopY - 14, 'C', 2);
      g.line(cx + 7, torsoTopY + 4, cx + 16, torsoTopY - 8, 'E', 1);
      g.line(cx + 17, torsoTopY + 4, cx + 8, torsoTopY - 8, 'E', 1);
    } else if (style === 'braid') {
      // Twin crescent lathi energy slashes
      g.line(cx + 12, torsoTopY - 5, cx + 23, torsoTopY + 6, 'E', 2);
      g.line(cx + 12, torsoTopY + 16, cx + 23, torsoTopY + 6, 'E', 2);
      g.line(cx + 15, torsoTopY - 2, cx + 22, torsoTopY + 6, 'C', 1);
      g.line(cx + 15, torsoTopY + 13, cx + 22, torsoTopY + 6, 'C', 1);
    } else if (style === 'cap') {
      // Swirling twin cyan cyclone arcs
      g.line(cx - 21, torsoTopY, cx + 21, torsoTopY, 'E', 1);
      g.line(cx - 19, torsoTopY + 9, cx + 21, torsoTopY + 9, 'C', 1);
      g.ellipse(cx + 20, torsoTopY + 4, 3, 6, 'E');
      g.ellipse(cx + 20, torsoTopY + 4, 1, 3, 'C');
    } else {
      // Shera: crushing crimson-gold forward shockwave cone
      g.ellipse(cx + 20, torsoTopY + 4, 4, 9, 'E');
      g.ellipse(cx + 19, torsoTopY + 4, 2, 5, 'C');
      g.line(cx + 14, torsoTopY - 6, cx + 23, torsoTopY - 9, 'E', 1);
      g.line(cx + 14, torsoTopY + 14, cx + 23, torsoTopY + 17, 'E', 1);
    }
  } else if (pose === 'block' || pose === 'crouch_block') {
    const top = pose === 'crouch_block' ? torsoTopY - 2 : torsoTopY - 5;
    const len = pose === 'crouch_block' ? 17 : 24;
    g.rect(cx + 12, top, 2, len, 'G');
    g.rect(cx + 13, top + 2, 1, len - 4, 'W');
  }
}

function drawKoTumblePose(g: PixelGrid, profile: FighterProfile): void {
  // Diagonal backward fall before hitting the ground
  g.line(18, 30, 32, 38, 'K', 7);
  g.line(30, 37, 42, 46, 'D', 6);
  g.rect(12, 22, 9, 9, 'S');
  g.rect(11, 20, 9, 4, profile.palette.headStyle === 'turban' ? 'T' : 'R');
  g.line(16, 26, 20, 17, 'S', 3);
}

function drawKoFloorPose(g: PixelGrid, profile: FighterProfile): void {
  // Collapsed horizontally on the arena floor (y = 40..50)
  g.rect(28, 42, 17, 7, 'D');
  g.rect(31, 46, 14, 3, 'd');
  g.rect(44, 43, 3, 6, 'SH');
  g.rect(16, 41, 13, 8, 'K');
  g.rect(16, 46, 13, 3, 'k');
  g.rect(27, 41, 2, 8, 'B');
  g.rect(20, 46, 8, 3, 'S');
  // Head on the left
  g.rect(8, 41, 9, 8, 'S');
  g.rect(6, 40, 6, 9, profile.palette.headStyle === 'turban' ? 'T' : 'R');
  // Closed KO eyes
  g.rect(12, 44, 3, 1, 'E_EYE');
}
