import * as THREE from "three";
import { t } from "../i18n";
import {
CHARACTERS, SKINS, CHARACTER_IDS, DEFAULT_SKINS, sanitizeSkins, KITS,
type CharacterId, type SkinId, type WeaponSkinMap, type AbilityDef,
} from "./looks";
export { CHARACTERS, SKINS, CHARACTER_IDS, SKIN_IDS, isCharacterId, isSkinId, KITS } from "./looks";
export type { CharacterId, SkinId, WeaponSkinMap } from "./looks";

// ─── VALOGUN engine: original tactical FPS ──────────────────────────────

export type Team = "alpha" | "bravo";
export type WeaponId = "pistol" | "shotgun" | "smg" | "rifle" | "sniper";
export type AgentId = CharacterId;
export type Difficulty = "easy" | "medium" | "hard" | "pro";
export type Quality = "low" | "medium" | "high" | "ultra";
export type TeamSize = 1 | 2 | 3 | 4;

export interface WeaponDef {
  id: WeaponId; name: string; price: number; damage: number; headMult: number;
  rpm: number; mag: number; reserve: number; spread: number; auto: boolean;
  pellets: number; reloadMs: number; zoom: number; kick: number; range: number;
}
export const WEAPONS: Record<WeaponId, WeaponDef> = {
  pistol:  { id: "pistol",  name: "P9 PISTOL",  price: 0,    damage: 27,  headMult: 2.4, rpm: 420, mag: 12, reserve: 60,  spread: 0.011, auto: false, pellets: 1, reloadMs: 1100, zoom: 1,   kick: 0.012, range: 90 },
  shotgun: { id: "shotgun", name: "JUDGE-12",   price: 800,  damage: 13,  headMult: 1.6, rpm: 75,  mag: 6,  reserve: 30,  spread: 0.055, auto: false, pellets: 8, reloadMs: 2200, zoom: 1,   kick: 0.05,  range: 40 },
  smg:     { id: "smg",     name: "WASP SMG",   price: 1500, damage: 19,  headMult: 2.0, rpm: 820, mag: 32, reserve: 128, spread: 0.028, auto: true,  pellets: 1, reloadMs: 1600, zoom: 1,   kick: 0.008, range: 80 },
  rifle:   { id: "rifle",   name: "VK-7 RIFLE", price: 2700, damage: 36,  headMult: 2.6, rpm: 620, mag: 30, reserve: 120, spread: 0.016, auto: true,  pellets: 1, reloadMs: 1900, zoom: 1.25, kick: 0.014, range: 120 },
  sniper:  { id: "sniper",  name: "LONGSHOT",   price: 4500, damage: 155, headMult: 2.0, rpm: 42,  mag: 5,  reserve: 25,  spread: 0.0006, auto: false, pellets: 1, reloadMs: 2800, zoom: 3.2, kick: 0.07,  range: 200 },
};
export const AGENTS: Record<AgentId, { name: string; role: string; color: number; desc: string; ability: string }> =
  Object.fromEntries(CHARACTER_IDS.map((id) => {
    const c = CHARACTERS[id];
    const kit = KITS[id];
    return [id, {
      name: c.name, role: c.role.toUpperCase(), color: c.color, desc: "",
      ability: `${kit.q.name} (Q) · ${kit.e.name} (E) · ${kit.ult.name} (X)`,
    }];
  })) as Record<AgentId, { name: string; role: string; color: number; desc: string; ability: string }>;
export const abilityOf = (id: AgentId) => CHARACTERS[id]?.ability ?? "dash";

export interface RemotePlayer {
  id: string; name: string; team: Team; agent: string;
  x: number; y: number; z: number; yaw: number; pitch: number;
  health: number; alive: boolean; kills: number; deaths: number;
  firingSeq: number; weapon: string; skin: string;
}
export interface OnlineHooks {
  code: string; playerId: string; team: Team; teamSize: TeamSize; map?: MapId;
  targetKills?: number; matchMinutes?: number; weaponsPreset?: string;
  sync: (s: { x: number; y: number; z: number; yaw: number; pitch: number; firingSeq: number; weapon: WeaponId; skin: SkinId; respawn: boolean }) =>
    Promise<{ ok: boolean; players: RemotePlayer[]; selfHealth: number; selfAlive: boolean; selfKills: number; selfDeaths: number; banned?: boolean }>;
  hit: (targetId: string, damage: number, weapon: WeaponId) => Promise<{ ok: boolean; killed: boolean; targetHealth: number }>;
  leave?: () => void;
}
export interface KillFeedItem { id: number; killer: string; victim: string; weapon: string; headshot: boolean; mine: boolean; at: number; }
export interface ScoreRow { name: string; team: Team; kills: number; deaths: number; alive: boolean; isMe: boolean; agent: string; }
export interface HudState {
  health: number; shield: number; ammo: number; reserve: number; weaponName: string;
  credits: number; scoreAlpha: number; scoreBravo: number; timer: number; round: number;
  phase: string; alive: boolean; respawnIn: number; killFeed: KillFeedItem[];
  banner: string; bannerSub: string; hitmark: number; hitmarkKill: boolean;
  damageFlash: number; plantProgress: number; spikeState: string; inPlantZone: string;
  smokeCd: number; dashCd: number; ultCharge: number; ultActive: boolean;
  playersOnline: number; scoreboard: ScoreRow[]; kills: number; deaths: number;
  dots: { x: number; z: number; kind: string }[]; playerX: number; playerZ: number; playerYaw: number;
  owned: WeaponId[]; currentWeapon: WeaponId; reloading: boolean; zoomed: boolean;
  matchOver: boolean; victory: boolean; roomCode: string; mode: string; teamSize: TeamSize;
  spreadPx: number; damageDir: number; connWarning: boolean; dashCharges: number; mapId: MapId;
  variant: string; wave: number; headshots: number; shots: number; hits: number;
  killerName: string; killerWeapon: string; deathAt: number; zoneRadius: number; aliveCount: number;
  fps: number; ping: number;
  abilityQName: string; abilityEName: string; ultName: string; ultCost: number;
  qCd: number; eCd: number; qCharges: number; eCharges: number;
  tutorialStep: number; tutorialTotal: number;
  gunLevel: number; hideRole: string; foundCount: number; hideTotal: number;
}
export interface EngineOpts {
  canvas: HTMLCanvasElement;
  onHud: (h: HudState) => void;
  sensitivity: number; volume: number; quality: Quality;
}

interface Box { x: number; z: number; w: number; d: number; h: number; color: number; kind: string; }
export const MAP_BOXES: Box[] = [
  // outer walls
  { x: 0, z: -32, w: 66, d: 2, h: 7, color: 0x27313d, kind: "wall" },
  { x: 0, z: 32, w: 66, d: 2, h: 7, color: 0x27313d, kind: "wall" },
  { x: -32, z: 0, w: 2, d: 66, h: 7, color: 0x27313d, kind: "wall" },
  { x: 32, z: 0, w: 2, d: 66, h: 7, color: 0x27313d, kind: "wall" },
  // mid structure
  { x: 0, z: 0, w: 3, d: 14, h: 4.2, color: 0x3a4656, kind: "wall" },
  { x: 0, z: -13, w: 12, d: 2.4, h: 3.4, color: 0x33404f, kind: "wall" },
  { x: 0, z: 13, w: 12, d: 2.4, h: 3.4, color: 0x33404f, kind: "wall" },
  { x: -9, z: -7, w: 2.4, d: 10, h: 3.2, color: 0x3d4a5a, kind: "wall" },
  { x: 9, z: 7, w: 2.4, d: 10, h: 3.2, color: 0x3d4a5a, kind: "wall" },
  { x: -9, z: 9, w: 8, d: 2.2, h: 2.6, color: 0x46536a, kind: "wall" },
  { x: 9, z: -9, w: 8, d: 2.2, h: 2.6, color: 0x46536a, kind: "wall" },
  // A site (north-east) structures
  { x: 19, z: -24, w: 10, d: 2.4, h: 3.6, color: 0x4a3f4d, kind: "wall" },
  { x: 24, z: -16, w: 2.4, d: 9, h: 3.2, color: 0x4a3f4d, kind: "wall" },
  { x: 15, z: -17, w: 3, d: 3, h: 1.6, color: 0x8a6d3b, kind: "crate" },
  { x: 18.5, z: -19.5, w: 2.4, d: 2.4, h: 2.6, color: 0x77582e, kind: "crate" },
  { x: 21, z: -12, w: 4.5, d: 2, h: 1.3, color: 0x5b4a63, kind: "crate" },
  // B site (south-east)
  { x: 19, z: 24, w: 10, d: 2.4, h: 3.6, color: 0x2f4a4d, kind: "wall" },
  { x: 24, z: 16, w: 2.4, d: 9, h: 3.2, color: 0x2f4a4d, kind: "wall" },
  { x: 15, z: 17, w: 3, d: 3, h: 1.6, color: 0x8a6d3b, kind: "crate" },
  { x: 18.5, z: 19.5, w: 2.4, d: 2.4, h: 2.6, color: 0x77582e, kind: "crate" },
  { x: 21, z: 12, w: 4.5, d: 2, h: 1.3, color: 0x3f5b63, kind: "crate" },
  // alpha side cover
  { x: -19, z: -18, w: 2.4, d: 10, h: 3.2, color: 0x33404f, kind: "wall" },
  { x: -19, z: 18, w: 2.4, d: 10, h: 3.2, color: 0x33404f, kind: "wall" },
  { x: -14, z: 0, w: 5, d: 2.2, h: 1.5, color: 0x5a4a3a, kind: "crate" },
  { x: 14, z: 0, w: 5, d: 2.2, h: 1.5, color: 0x5a4a3a, kind: "crate" },
  { x: -5, z: -21, w: 7, d: 2.2, h: 2.8, color: 0x3d4a5a, kind: "wall" },
  { x: 5, z: 21, w: 7, d: 2.2, h: 2.8, color: 0x3d4a5a, kind: "wall" },
  { x: -5, z: 21, w: 7, d: 2.2, h: 2.8, color: 0x3d4a5a, kind: "wall" },
  { x: 5, z: -21, w: 7, d: 2.2, h: 2.8, color: 0x3d4a5a, kind: "wall" },
  { x: -24, z: -8, w: 2.6, d: 2.6, h: 1.7, color: 0x8a6d3b, kind: "crate" },
  { x: -24, z: 8, w: 2.6, d: 2.6, h: 1.7, color: 0x8a6d3b, kind: "crate" },
  { x: 27, z: 0, w: 2.6, d: 6, h: 2.4, color: 0x46536a, kind: "crate" },
  { x: -27, z: 0, w: 2.6, d: 6, h: 2.4, color: 0x46536a, kind: "crate" },
  { x: -16, z: -4, w: 1.6, d: 1.6, h: 1.5, color: 0x7a4a2e, kind: "crate" },
  { x: 16, z: 4, w: 1.6, d: 1.6, h: 1.5, color: 0x7a4a2e, kind: "crate" },
  { x: -3, z: -26, w: 3.4, d: 1.8, h: 1.4, color: 0x5a4a3a, kind: "crate" },
  { x: 3, z: 26, w: 3.4, d: 1.8, h: 1.4, color: 0x5a4a3a, kind: "crate" },
  { x: 12, z: -6, w: 2, d: 2, h: 2.2, color: 0x46536a, kind: "crate" },
  { x: -12, z: 6, w: 2, d: 2, h: 2.2, color: 0x46536a, kind: "crate" },
];
export const SITES = [
  { id: "A", x: 19, z: -19, r: 6.5, color: 0xff4655 },
  { id: "B", x: 19, z: 19, r: 6.5, color: 0x00c4b3 },
];
const WAYPOINTS: [number, number][] = [
  [-26, 0], [-20, -14], [-20, 14], [-12, -20], [-12, 20], [-12, 0],
  [-4, -17], [-4, 17], [0, -8], [0, 8], [4, -17], [4, 17],
  [12, -20], [12, 20], [12, 0], [19, -19], [19, 19], [26, -8], [26, 8], [26, 0],
  [-16, -26], [16, -26], [-16, 26], [16, 26],
];

const BOT_NAMES = ["Raptor", "Ghost", "Nova", "Blitz", "Kira", "Onyx", "SniperWolf", "Zed"];
export type MapId = "dustyard" | "neonport" | "frostline" | "sakura" | "emberfall";
export type GameVariant = "spike" | "deathmatch" | "training" | "zombie" | "br" | "tdm" | "gungame" | "sniper" | "hideseek" | "tutorial";
export type WeatherId = "clear" | "rain" | "snow" | "night" | "cycle";
export type PetId = "none" | "cat" | "bunny" | "fox";
export interface Attachments { scope: boolean; silencer: boolean; grip: boolean; }
export type AttachmentMap = Record<WeaponId, Attachments>;
export interface MapTheme {
  skyTop: string; skyMid: string; skyBot: string; fog: number; fogNear: number; fogFar: number;
  sun: number; sunI: number; hemiSky: number; hemiGround: number; hemiI: number;
  ground: string; groundSpeck: string; accent: string; lamp: number; city: number; exposure: number;
  props: "desert" | "port" | "snow";
}
export interface MapDef {
  id: MapId; name: string; boxes: Box[]; sites: typeof SITES;
  waypoints: [number, number][]; theme: MapTheme;
}

const OUTER: Box[] = [
  { x: 0, z: -32, w: 66, d: 2, h: 7, color: 0x27313d, kind: "wall" },
  { x: 0, z: 32, w: 66, d: 2, h: 7, color: 0x27313d, kind: "wall" },
  { x: -32, z: 0, w: 2, d: 66, h: 7, color: 0x27313d, kind: "wall" },
  { x: 32, z: 0, w: 2, d: 66, h: 7, color: 0x27313d, kind: "wall" },
];
const NEON_BOXES: Box[] = [
  ...OUTER.map((b) => ({ ...b, color: 0x1d2436 })),
  // container rows mid
  { x: -2, z: -7, w: 14, d: 2.6, h: 2.9, color: 0x8a3b5e, kind: "container" },
  { x: 2, z: 7, w: 14, d: 2.6, h: 2.9, color: 0x2e6e8a, kind: "container" },
  { x: 0, z: 0, w: 2.6, d: 9, h: 3.4, color: 0x3b2e6e, kind: "container" },
  { x: -11, z: 0, w: 2.4, d: 12, h: 3.1, color: 0x245e52, kind: "container" },
  { x: 11, z: 0, w: 2.4, d: 12, h: 3.1, color: 0x6e4a2e, kind: "container" },
  { x: -11, z: -16, w: 9, d: 2.4, h: 2.9, color: 0x2e4a8a, kind: "container" },
  { x: -11, z: 16, w: 9, d: 2.4, h: 2.9, color: 0x8a2e3b, kind: "container" },
  // A site dock
  { x: 19, z: -25, w: 11, d: 2.4, h: 3.6, color: 0x4a2e5e, kind: "container" },
  { x: 25, z: -16, w: 2.4, d: 9, h: 3.2, color: 0x4a2e5e, kind: "container" },
  { x: 15, z: -17, w: 3, d: 3, h: 1.6, color: 0xb5502e, kind: "crate" },
  { x: 20, z: -13, w: 4.5, d: 2, h: 1.4, color: 0x2e8a7a, kind: "crate" },
  { x: 14, z: -23, w: 2.4, d: 2.4, h: 2.6, color: 0x8a6d3b, kind: "crate" },
  // B site dock
  { x: 19, z: 25, w: 11, d: 2.4, h: 3.6, color: 0x1f4a4d, kind: "container" },
  { x: 25, z: 16, w: 2.4, d: 9, h: 3.2, color: 0x1f4a4d, kind: "container" },
  { x: 15, z: 17, w: 3, d: 3, h: 1.6, color: 0xb5502e, kind: "crate" },
  { x: 20, z: 13, w: 4.5, d: 2, h: 1.4, color: 0x2e8a7a, kind: "crate" },
  { x: 14, z: 23, w: 2.4, d: 2.4, h: 2.6, color: 0x8a6d3b, kind: "crate" },
  // alpha side + lanes
  { x: -20, z: -20, w: 2.6, d: 8, h: 3, color: 0x33404f, kind: "container" },
  { x: -20, z: 20, w: 2.6, d: 8, h: 3, color: 0x33404f, kind: "container" },
  { x: -5, z: -22, w: 7, d: 2.2, h: 2.6, color: 0x3d4a6e, kind: "container" },
  { x: 5, z: 22, w: 7, d: 2.2, h: 2.6, color: 0x3d4a6e, kind: "container" },
  { x: -5, z: 22, w: 7, d: 2.2, h: 2.6, color: 0x3d4a6e, kind: "container" },
  { x: 5, z: -22, w: 7, d: 2.2, h: 2.6, color: 0x3d4a6e, kind: "container" },
  { x: -24, z: -7, w: 2.4, d: 2.4, h: 1.6, color: 0x8a6d3b, kind: "crate" },
  { x: -24, z: 7, w: 2.4, d: 2.4, h: 1.6, color: 0x8a6d3b, kind: "crate" },
  { x: 27, z: 0, w: 2.6, d: 6, h: 2.4, color: 0x46536a, kind: "container" },
  { x: -27, z: 0, w: 2.6, d: 6, h: 2.4, color: 0x46536a, kind: "container" },
  { x: 0, z: -14, w: 3, d: 3, h: 1.5, color: 0x7a4a2e, kind: "crate" },
  { x: 0, z: 14, w: 3, d: 3, h: 1.5, color: 0x7a4a2e, kind: "crate" },
];
const FROST_BOXES: Box[] = [
  ...OUTER.map((b) => ({ ...b, color: 0x5d7186 })),
  // central ice cross with gaps
  { x: 0, z: -9, w: 2.6, d: 12, h: 3.6, color: 0xa8c8e2, kind: "ice" },
  { x: 0, z: 9, w: 2.6, d: 12, h: 3.6, color: 0xa8c8e2, kind: "ice" },
  { x: -8, z: 0, w: 10, d: 2.6, h: 3.2, color: 0x8ab4d4, kind: "ice" },
  { x: 8, z: 0, w: 10, d: 2.6, h: 3.2, color: 0x8ab4d4, kind: "ice" },
  { x: -14, z: -12, w: 2.4, d: 10, h: 3, color: 0x7aa2c4, kind: "ice" },
  { x: 14, z: 12, w: 2.4, d: 10, h: 3, color: 0x7aa2c4, kind: "ice" },
  { x: -14, z: 12, w: 8, d: 2.4, h: 2.7, color: 0x8ab4d4, kind: "ice" },
  { x: 14, z: -12, w: 8, d: 2.4, h: 2.7, color: 0x8ab4d4, kind: "ice" },
  // A site
  { x: 19, z: -25, w: 11, d: 2.4, h: 3.6, color: 0x6e8ab0, kind: "ice" },
  { x: 25, z: -16, w: 2.4, d: 9, h: 3.2, color: 0x6e8ab0, kind: "ice" },
  { x: 15, z: -17, w: 3, d: 3, h: 1.7, color: 0xc4e2f4, kind: "ice" },
  { x: 20, z: -13, w: 4.5, d: 2, h: 1.4, color: 0x9cc4e2, kind: "ice" },
  // B site
  { x: 19, z: 25, w: 11, d: 2.4, h: 3.6, color: 0x5e7a9e, kind: "ice" },
  { x: 25, z: 16, w: 2.4, d: 9, h: 3.2, color: 0x5e7a9e, kind: "ice" },
  { x: 15, z: 17, w: 3, d: 3, h: 1.7, color: 0xc4e2f4, kind: "ice" },
  { x: 20, z: 13, w: 4.5, d: 2, h: 1.4, color: 0x9cc4e2, kind: "ice" },
  // cover blocks
  { x: -20, z: -18, w: 2.4, d: 9, h: 3, color: 0x7aa2c4, kind: "ice" },
  { x: -20, z: 18, w: 2.4, d: 9, h: 3, color: 0x7aa2c4, kind: "ice" },
  { x: -6, z: -21, w: 7, d: 2.2, h: 2.6, color: 0x8ab4d4, kind: "ice" },
  { x: 6, z: 21, w: 7, d: 2.2, h: 2.6, color: 0x8ab4d4, kind: "ice" },
  { x: -6, z: 21, w: 7, d: 2.2, h: 2.6, color: 0x8ab4d4, kind: "ice" },
  { x: 6, z: -21, w: 7, d: 2.2, h: 2.6, color: 0x8ab4d4, kind: "ice" },
  { x: -24, z: -8, w: 2.6, d: 2.6, h: 1.7, color: 0xb8d8ee, kind: "ice" },
  { x: -24, z: 8, w: 2.6, d: 2.6, h: 1.7, color: 0xb8d8ee, kind: "ice" },
  { x: 27, z: 0, w: 2.6, d: 6, h: 2.4, color: 0x8ab4d4, kind: "ice" },
  { x: -27, z: 0, w: 2.6, d: 6, h: 2.4, color: 0x8ab4d4, kind: "ice" },
  { x: -4, z: -5, w: 2.2, d: 2.2, h: 1.5, color: 0xc4e2f4, kind: "ice" },
  { x: 4, z: 5, w: 2.2, d: 2.2, h: 1.5, color: 0xc4e2f4, kind: "ice" },
];
const LANE_WAYPOINTS: [number, number][] = [
  [-26, 0], [-20, -13], [-20, 13], [-12, -20], [-12, 20], [-16, 0],
  [-5, -17], [-5, 17], [-4, -4], [4, 4], [5, -17], [5, 17],
  [12, -20], [12, 20], [16, 0], [19, -19], [19, 19], [26, -8], [26, 8], [26, 0],
  [-16, -26], [10, -26], [-16, 26], [10, 26], [0, -26], [0, 26],
];
export const MAPS: Record<MapId, MapDef> = {
  dustyard: {
    id: "dustyard", name: "DUSTYARD", boxes: MAP_BOXES, sites: SITES, waypoints: WAYPOINTS,
    theme: { skyTop: "#3d7fc4", skyMid: "#9ec8ec", skyBot: "#f6e3bc", fog: 0xc4cfd8, fogNear: 62, fogFar: 175,
      sun: 0xfff1d6, sunI: 3.1, hemiSky: 0xd8ecff, hemiGround: 0x8a7350, hemiI: 1.35,
      ground: "#8d8271", groundSpeck: "110,98,74", accent: "rgba(255,70,85,0.9)", lamp: 0xffdf9e, city: 0x93a7ba, exposure: 1.34, props: "desert" },
  },
  neonport: {
    id: "neonport", name: "NEON PORT", boxes: NEON_BOXES, sites: SITES, waypoints: LANE_WAYPOINTS,
    theme: { skyTop: "#141a38", skyMid: "#3a2e5e", skyBot: "#8a4a6e", fog: 0x2a2444, fogNear: 42, fogFar: 135,
      sun: 0xffb3d9, sunI: 1.5, hemiSky: 0x8a9ce8, hemiGround: 0x2a2438, hemiI: 0.95,
      ground: "#343a48", groundSpeck: "40,50,80", accent: "rgba(0,229,255,0.95)", lamp: 0x7ae8ff, city: 0x232a44, exposure: 1.3, props: "port" },
  },
  frostline: {
    id: "frostline", name: "FROSTLINE", boxes: FROST_BOXES, sites: SITES, waypoints: LANE_WAYPOINTS,
    theme: { skyTop: "#7aa8d4", skyMid: "#c4dcee", skyBot: "#eef4fa", fog: 0xd4e4f0, fogNear: 48, fogFar: 150,
      sun: 0xfff6e8, sunI: 2.3, hemiSky: 0xe2eef8, hemiGround: 0x9ab2c4, hemiI: 1.25,
      ground: "#dfe9f2", groundSpeck: "180,200,220", accent: "rgba(0,150,220,0.9)", lamp: 0xbfe8ff, city: 0x9ab2c8, exposure: 1.12, props: "snow" },
  },
  sakura: {
    id: "sakura", name: "SAKURA CITY",
    boxes: NEON_BOXES.map((b) => ({ ...b, color: b.kind === "wall" ? 0x6e4a5e : b.kind === "crate" ? 0xe8a8c0 : [0xf2b8d0, 0xe88ab0, 0xc46e9e, 0xf6d4e2][Math.abs(b.x + b.z) % 4] ?? 0xe88ab0 })),
    sites: SITES, waypoints: LANE_WAYPOINTS,
    theme: { skyTop: "#7ab8e8", skyMid: "#f2c4dc", skyBot: "#fdeef4", fog: 0xf2d4e2, fogNear: 55, fogFar: 165,
      sun: 0xfff0e0, sunI: 2.7, hemiSky: 0xffe8f2, hemiGround: 0x9e7a8a, hemiI: 1.3,
      ground: "#cbb8bc", groundSpeck: "232,168,192", accent: "rgba(255,110,170,0.95)", lamp: 0xffd4e8, city: 0xc49eb2, exposure: 1.25, props: "port" },
  },
  emberfall: {
    id: "emberfall", name: "EMBERFALL",
    boxes: FROST_BOXES.map((b) => ({ ...b, color: b.kind === "wall" ? 0x2e1a14 : [0x4a2418, 0x6e2e14, 0x8a3a16, 0x331c12][Math.abs(b.x + b.z) % 4] ?? 0x4a2418 })),
    sites: SITES, waypoints: LANE_WAYPOINTS,
    theme: { skyTop: "#2a1210", skyMid: "#6e2414", skyBot: "#c45a24", fog: 0x4a2014, fogNear: 40, fogFar: 140,
      sun: 0xff9e5e, sunI: 1.9, hemiSky: 0xe88a5e, hemiGround: 0x2a140c, hemiI: 0.95,
      ground: "#3a2620", groundSpeck: "200,90,40", accent: "rgba(255,130,40,0.95)", lamp: 0xffb36e, city: 0x33201a, exposure: 1.28, props: "desert" },
  },
};


function canvasTexture(draw: (g: CanvasRenderingContext2D, w: number, h: number) => void, w = 256, h = 256): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); if (g) draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

interface Bot {
  name: string; team: Team; agent: AgentId; group: THREE.Group;
  pos: THREE.Vector3; yaw: number; health: number; alive: boolean;
  kills: number; deaths: number; wp: number; wpTimer: number;
  shootCd: number; react: number; strafe: number; strafeTimer: number;
  burst: number; burstPause: number; lastFired: number; speed: number;
  legL: THREE.Mesh; legR: THREE.Mesh; walkPhase: number; deathT: number;
  hpBar: THREE.Sprite; hpBg: THREE.Sprite; targetName: string;
  path: number[]; pathIdx: number; repathAt: number; site: number; idx: number;
  armL: THREE.Mesh; armR: THREE.Mesh; flash: THREE.Sprite; flashAt: number;
  defusing: boolean; planting: boolean; plantT: number; holdPos: THREE.Vector3 | null;
  gunMats: GunMats; skin: SkinId; head: THREE.Mesh; respawnAt: number;
  blindUntil: number; slowUntil: number; revealUntil: number;
  gun: THREE.Group; reloadUntil: number; jumpT: number; abilityAt: number;
  gunLevel: number; hidden: boolean;
}
interface Remote {
  data: RemotePlayer; group: THREE.Group; pos: THREE.Vector3; yaw: number;
  legL: THREE.Mesh; legR: THREE.Mesh; walkPhase: number; lastSeq: number;
  hpBar: THREE.Sprite; seenAt: number; armL: THREE.Mesh; armR: THREE.Mesh;
  flash: THREE.Sprite; flashAt: number; gunMats: GunMats; skin: string;
  gun: THREE.Group; deathT: number; vel: THREE.Vector3; reloadUntil: number;
}
export interface GunMats {
  body: THREE.MeshStandardMaterial; dark: THREE.MeshStandardMaterial;
  accent: THREE.MeshStandardMaterial;
}

export class Engine {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private raf = 0; private disposed = false;
  private opts: EngineOpts;
  sensitivity: number; volume: number;

  mode: "menu" | "offline" | "online" | "spectate" = "menu";
  paused = false;
  private playerName = "Ali";
  private agent: AgentId = "vex";
  private difficulty: Difficulty = "medium";
  private teamSize: TeamSize = 3;
  private online: OnlineHooks | null = null;
  private myTeam: Team = "alpha";

  // player state
  private pos = new THREE.Vector3(-26, 0, 0); // feet
  private vel = new THREE.Vector3();
  private yaw = Math.PI / 2; private pitch = 0;
  private health = 100; private shield = 0; private alive = true;
  private credits = 800; private kills = 0; private deaths = 0;
  private owned = new Set<WeaponId>(["pistol"]);
  private weapon: WeaponId = "pistol";
  private ammo: Record<WeaponId, { mag: number; reserve: number }> = {
    pistol: { mag: 12, reserve: 60 }, shotgun: { mag: 0, reserve: 0 },
    smg: { mag: 0, reserve: 0 }, rifle: { mag: 0, reserve: 0 }, sniper: { mag: 0, reserve: 0 },
  };
  private lastShot = 0; private reloadingUntil = 0; private recoil = 0;
  private grounded = true; private crouch = false;
  input = { f: 0, b: 0, l: 0, r: 0, jump: false, fire: false, zoom: false, plant: false, walk: false };
  private joyX = 0; private joyY = 0;

  // match state
  private scoreAlpha = 0; private scoreBravo = 0; private round = 1;
  private phase: "menu" | "buy" | "live" | "roundEnd" | "matchEnd" = "menu";
  private timer = 100; private phaseTimer = 0;
  private spikeState: "carried" | "planting" | "planted" | "defused" | "detonated" | "none" = "none";
  private plantProgress = 0; private spikeTimer = 0; private spikePos = new THREE.Vector3();
  private spikeMesh: THREE.Group | null = null; private defuseProgress = 0;
  private respawnAt = 0;
  private banner = ""; private bannerSub = ""; private bannerUntil = 0;
  private killFeed: KillFeedItem[] = []; private feedId = 0;
  private hitmarkAt = 0; private hitmarkKill = false; private damageFlashAt = 0;
  private smokeReadyAt = 0; private dashReadyAt = 0; private dashCharges = 2;
  private ultKills = 0; private ultUntil = 0;
  private matchOver = false; private victory = false;
  variant: GameVariant = "spike";
  private weather: WeatherId = "clear";
  private weatherPts: THREE.Points | null = null;
  private wave = 0; private statHeadshots = 0; private statShots = 0; private statHits = 0;
  private killerName = ""; private killerWeapon = ""; private deathAt = 0;
  private zoneRadius = 60; private zoneMesh: THREE.Mesh | null = null; private zoneTickAt = 0;
  private emoteUntil = 0;
  private petKind: PetId = "none"; private petGroup: THREE.Group | null = null; private petHop = 0;
  private attachments: AttachmentMap | null = null;
  private onlineTarget = 20; private onlinePreset = "all";
  spectating = false; private spectateIdx = 0;

  private bots: Bot[] = [];
  private remotes = new Map<string, Remote>();
  private colliders: THREE.Mesh[] = [];
  private hitMeshes: THREE.Object3D[] = [];
  private tracers: { line: THREE.Line; until: number }[] = [];
  private particles: { pts: THREE.Points; vel: Float32Array; until: number }[] = [];
  private smokes: { mesh: THREE.Mesh; until: number }[] = [];
  private viewmodel = new THREE.Group();
  private muzzle: THREE.PointLight;
  private muzzleFlash: THREE.Mesh;
  private audio: AudioContext | null = null;
  private hudTimer = 0;
  private syncTimer: ReturnType<typeof setInterval> | null = null;
  private lastSyncAt = 0;
  private firingSeq = 0;
  private lastSelfHealth = 100;
  private menuAngle = 0;
  private bobPhase = 0;
  private viewKick = 0;
  private siteRings: THREE.Mesh[] = [];
  private markers: THREE.Mesh[] = [];
  private spikeCore: THREE.Object3D | null = null;
  private sun: THREE.DirectionalLight | null = null;
  private syncInFlight = false; private syncFails = 0;
  private damageDirAt = 0; private damageDirAngle = -999;
  private drawUntil = 0; private pitchDebt = 0;
  private stepAcc = 0; private wasGrounded = true; private fallSpeed = 0;
  private lastShotPos: THREE.Vector3 | null = null; private lastShotAt = 0;
  private vmScope: THREE.Mesh | null = null;
  private vmAccent: THREE.MeshStandardMaterial | null = null;
  private vmBody: THREE.MeshStandardMaterial | null = null;
  private vmDark: THREE.MeshStandardMaterial | null = null;
  private vmGloves: THREE.MeshStandardMaterial[] = [];
  private vmSkinKey = "";
  private skinTexCache = new Map<SkinId, THREE.CanvasTexture>();
  skins: WeaponSkinMap = { ...DEFAULT_SKINS };
  private previewGroup: THREE.Group | null = null;
  private previewOn = false;
  private previewKey = "";
  quality: Quality = "high";
  aimAssist = false;
  dataSaver = false;
  musicOn = true;
  private fps = 60; private ping = 0;
  private qReadyAt = 0; private eReadyAt = 0; private qCharges = 1; private eCharges = 1;
  private speedUntil = 0; private speedMult = 1; private invisUntil = 0; private scanUntil = 0;
  private mines: { mesh: THREE.Mesh; pos: THREE.Vector3; until: number; power: number }[] = [];
  private fires: { sprite: THREE.Sprite; light: THREE.PointLight | null; phase: number }[] = [];
  private waterMesh: THREE.Mesh | null = null; private waterTex: THREE.CanvasTexture | null = null;
  private cycleStart = 0;
  private musicTimer: ReturnType<typeof setInterval> | null = null; private musicStep = 0;
  private tutorialStep = 0; private tutMoved = 0; private tutLooked = 0; private tutFlags = new Set<string>();
  private gunLevel = 0;
  private static GUN_LADDER: WeaponId[] = ["pistol", "pistol", "smg", "smg", "shotgun", "shotgun", "rifle", "rifle", "sniper", "sniper"];
  private hideRole: "seeker" | "hider" | "" = ""; private foundCount = 0;
  private previewParts: { legL: THREE.Mesh; legR: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh } | null = null;
  private vmMag: THREE.Mesh | null = null;
  private map: MapDef = MAPS.dustyard;
  private mapGroup = new THREE.Group();
  private skyMat: THREE.MeshBasicMaterial | null = null;
  private hemi: THREE.HemisphereLight | null = null;
  private cityMat: THREE.MeshStandardMaterial | null = null;
  private ambientPts: THREE.Points | null = null;
  private decals: { mesh: THREE.Mesh; until: number }[] = [];
  private casings: { mesh: THREE.Mesh; vel: THREE.Vector3; rot: THREE.Vector3; until: number }[] = [];
  private lookVelX = 0; private lookVelY = 0; private camDip = 0;
  private master: GainNode | null = null;
  private reverb: ConvolverNode | null = null;
  private ambientStarted = false;

  constructor(opts: EngineOpts) {
    this.opts = opts;
    this.sensitivity = opts.sensitivity; this.volume = opts.volume; this.quality = opts.quality;
    this.renderer = new THREE.WebGLRenderer({ canvas: opts.canvas, antialias: opts.quality !== "low" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,
      opts.quality === "ultra" ? 2 : opts.quality === "high" ? 1.75 : opts.quality === "medium" ? 1.25 : 0.8));
    this.renderer.shadowMap.enabled = opts.quality !== "low";
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.22;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(74, 1, 0.08, 220);
    this.muzzle = new THREE.PointLight(0xffb36b, 0, 9);
    this.muzzleFlash = new THREE.Mesh(
      new THREE.PlaneGeometry(0.34, 0.34),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.buildWorld();
    this.buildViewmodel();
    this.resize();
    window.addEventListener("resize", this.resize);
    this.loop();
  }

  private resize = () => {
    const c = this.opts.canvas;
    const w = c.clientWidth || window.innerWidth, h = c.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  };

  setQuality(q: Quality) {
    this.quality = q;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio,
      q === "ultra" ? 2 : q === "high" ? 1.75 : q === "medium" ? 1.25 : 0.8));
    this.renderer.shadowMap.enabled = q !== "low";
    if (this.sun) {
      this.sun.castShadow = q !== "low";
      const size = q === "medium" ? 1024 : 2048;
      if (this.sun.shadow.mapSize.x !== size) {
        this.sun.shadow.mapSize.set(size, size);
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
      }
    }
    if (this.ambientPts) this.ambientPts.visible = q !== "low";
    for (const f of this.fires) if (f.light) f.light.visible = q === "high" || q === "ultra";
    this.scene.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(m)) m.forEach((x) => { x.needsUpdate = true; });
      else if (m) m.needsUpdate = true;
    });
    this.resize();
  }
  setAimAssist(on: boolean) { this.aimAssist = on; }
  setDataSaver(on: boolean) { this.dataSaver = on; }
  /** Tutorial "Next" button: force-advance one step. */
  tutorialNext() {
    if (this.variant !== "tutorial") return;
    this.tutorialStep = Math.min(7, this.tutorialStep + 1);
    if (this.tutorialStep === 4) this.ammo[this.weapon].mag = Math.min(2, this.ammo[this.weapon].mag);
    if (this.tutorialStep === 6) this.ultKills = this.kit().ult.cost;
    if (this.tutorialStep >= 7) this.endVariantMatch(true, t("tutDone"), t("tutorialSub"));
    this.pushHud();
  }
  clearInput() {
    this.input = { f: 0, b: 0, l: 0, r: 0, jump: false, fire: false, zoom: false, plant: false, walk: false };
    this.joyX = 0; this.joyY = 0;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    if (this.syncTimer) clearInterval(this.syncTimer);
    window.removeEventListener("resize", this.resize);
    this.renderer.dispose();
  }

  // ─── world ────────────────────────────────────────────────────────────────
  private buildWorld() {
    const s = this.scene;
    const th = this.map.theme;
    s.background = new THREE.Color(th.fog);
    s.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    this.hemi = new THREE.HemisphereLight(th.hemiSky, th.hemiGround, th.hemiI); s.add(this.hemi);
    const sun = new THREE.DirectionalLight(th.sun, th.sunI);
    sun.position.set(38, 52, -24); sun.castShadow = this.quality !== "low"; this.sun = sun;
    sun.shadow.mapSize.set(this.quality === "ultra" ? 2048 : this.quality === "high" ? 2048 : 1024,
      this.quality === "ultra" ? 2048 : this.quality === "high" ? 2048 : 1024);
    sun.shadow.camera.left = -45; sun.shadow.camera.right = 45;
    sun.shadow.camera.top = 45; sun.shadow.camera.bottom = -45;
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
    s.add(sun);
    const fill = new THREE.DirectionalLight(0x9fc0ff, 0.35); fill.position.set(-30, 20, 30); s.add(fill);

    this.skyMat = new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(180, 24, 16), this.skyMat);
    s.add(sky);
    const sunTex = canvasTexture((g, w, h) => {
      const grad = g.createRadialGradient(w/2, h/2, 4, w/2, h/2, w/2);
      grad.addColorStop(0, "rgba(255,250,230,1)");
      grad.addColorStop(0.18, "rgba(255,236,190,0.85)");
      grad.addColorStop(0.5, "rgba(255,214,150,0.25)");
      grad.addColorStop(1, "rgba(255,214,150,0)");
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
    }, 256, 256);
    const sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: sunTex, transparent: true, fog: false, depthWrite: false }));
    sunSprite.position.set(95, 128, -60); sunSprite.scale.set(90, 90, 1);
    s.add(sunSprite);
    this.applySky();

    // distant city silhouettes with lit windows
    const cityTex = canvasTexture((g, w, h) => {
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, w, h);
      for (let y = 10; y < h - 10; y += 18) for (let x = 8; x < w - 8; x += 16) {
        g.fillStyle = Math.random() < 0.42 ? "rgba(255,214,140,0.95)" : "rgba(20,28,40,0.55)";
        g.fillRect(x, y, 9, 11);
      }
    }, 128, 256);
    this.cityMat = new THREE.MeshStandardMaterial({ color: th.city, roughness: 0.9, map: cityTex, emissive: 0x000000, emissiveIntensity: 0 });
    for (let i = 0; i < 30; i++) {
      const ang = (i / 30) * Math.PI * 2 + Math.random() * 0.14;
      const dist = 88 + Math.random() * 52;
      const bh = 12 + Math.random() * 26;
      const b = new THREE.Mesh(new THREE.BoxGeometry(9 + Math.random() * 11, bh, 9), this.cityMat);
      b.position.set(Math.cos(ang) * dist, bh / 2, Math.sin(ang) * dist);
      b.rotation.y = Math.random() * Math.PI;
      s.add(b);
    }
    const cloudTex = canvasTexture((g, w, h) => {
      for (let i = 0; i < 22; i++) {
        const cx = w * (0.2 + Math.random() * 0.6), cy = h * (0.35 + Math.random() * 0.3), r = 18 + Math.random() * 34;
        const grad = g.createRadialGradient(cx, cy, 2, cx, cy, r);
        grad.addColorStop(0, "rgba(255,255,255,0.5)"); grad.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = grad; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
      }
    }, 256, 128);
    for (let i = 0; i < 14; i++) {
      const cloud = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.75, fog: false, depthWrite: false }));
      const ang = Math.random() * Math.PI * 2, dist = 95 + Math.random() * 55;
      cloud.position.set(Math.cos(ang) * dist, 42 + Math.random() * 26, Math.sin(ang) * dist);
      cloud.scale.set(46 + Math.random() * 30, 15 + Math.random() * 8, 1);
      s.add(cloud);
    }
    const mtnMat = new THREE.MeshStandardMaterial({ color: 0x6d7f92, roughness: 1, flatShading: true });
    for (let i = 0; i < 9; i++) {
      const ang = (i / 9) * Math.PI * 2 + 0.35;
      const mh = 26 + Math.random() * 22;
      const mtn = new THREE.Mesh(new THREE.ConeGeometry(24 + Math.random() * 14, mh, 6), mtnMat);
      mtn.position.set(Math.cos(ang) * 145, mh / 2 - 2, Math.sin(ang) * 145);
      s.add(mtn);
    }
    s.add(this.mapGroup);
    this.buildMap();
    s.add(this.muzzle);
  }

  private applySky() {
    const th = this.map.theme;
    if (this.skyMat) {
      this.skyMat.map?.dispose();
      this.skyMat.map = canvasTexture((g, w, h) => {
        const grad = g.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, th.skyTop); grad.addColorStop(0.55, th.skyMid); grad.addColorStop(1, th.skyBot);
        g.fillStyle = grad; g.fillRect(0, 0, w, h);
        if (this.map.id === "neonport") {
          g.fillStyle = "rgba(255,255,255,0.9)";
          for (let i = 0; i < 130; i++) g.fillRect(Math.random() * w, Math.random() * h * 0.45, 1.6, 1.6);
        }
      }, 512, 512);
      this.skyMat.needsUpdate = true;
    }
    this.scene.background = new THREE.Color(th.fog);
    this.scene.fog = new THREE.Fog(th.fog, th.fogNear, th.fogFar);
    if (this.hemi) { this.hemi.color.setHex(th.hemiSky); this.hemi.groundColor.setHex(th.hemiGround); this.hemi.intensity = th.hemiI; }
    if (this.sun) { this.sun.color.setHex(th.sun); this.sun.intensity = th.sunI; }
    if (this.cityMat) this.cityMat.color.setHex(th.city);
    this.renderer.toneMappingExposure = th.exposure;
  }

  setMap(id: MapId) {
    if (this.map.id === id && this.mapGroup.children.length > 0) return;
    this.map = MAPS[id] ?? MAPS.dustyard;
    this.wpGraph = null;
    this.applySky();
    this.buildMap();
  }
  get mapId(): MapId { return this.map.id; }

  private buildMap() {
    const g = this.mapGroup;
    for (const child of [...g.children]) { g.remove(child); this.disposeGroup(child); }
    this.colliders = []; this.markers = []; this.siteRings = [];
    const th = this.map.theme;

    const groundTex = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = th.ground; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 4200; i++) {
        ctx.fillStyle = `rgba(${th.groundSpeck},${0.08 + Math.random() * 0.22})`;
        ctx.fillRect(Math.random() * w, Math.random() * h, 3, 3);
      }
      ctx.strokeStyle = "rgba(20,24,32,0.32)"; ctx.lineWidth = 2;
      for (let i = 0; i <= 8; i++) {
        ctx.beginPath(); ctx.moveTo((w / 8) * i, 0); ctx.lineTo((w / 8) * i, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, (h / 8) * i); ctx.lineTo(w, (h / 8) * i); ctx.stroke();
      }
      if (th.props === "port") {
        ctx.strokeStyle = "rgba(0,229,255,0.35)"; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2); ctx.stroke();
      }
      if (th.props === "snow") {
        ctx.fillStyle = "rgba(255,255,255,0.5)";
        for (let i = 0; i < 60; i++) { ctx.beginPath(); ctx.arc(Math.random() * w, Math.random() * h, 12 + Math.random() * 36, 0, Math.PI * 2); ctx.fill(); }
      }
    }, 1024, 1024);
    groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping; groundTex.repeat.set(4, 4);
    groundTex.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(66, 66),
      new THREE.MeshStandardMaterial({ map: groundTex, bumpMap: groundTex, bumpScale: 0.6, roughness: th.props === "snow" ? 0.5 : 0.92, metalness: th.props === "port" ? 0.22 : 0.02 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
    ground.userData.solid = true;
    g.add(ground); this.colliders.push(ground);
    // outer apron so the world doesn't end at the walls
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(340, 340),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(th.ground).multiplyScalar(0.82), roughness: 1 }));
    apron.rotation.x = -Math.PI / 2; apron.position.y = -0.06; apron.receiveShadow = true;
    g.add(apron);

    for (const box of this.map.boxes) {
      const tex = canvasTexture((ctx, w, h) => {
        const base = `#${box.color.toString(16).padStart(6, "0")}`;
        ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, "rgba(255,255,255,0.16)"); grad.addColorStop(0.5, "rgba(255,255,255,0)");
        grad.addColorStop(1, "rgba(0,0,0,0.34)");
        ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = "rgba(255,244,220,0.10)"; ctx.fillRect(0, 0, w, h * 0.55);
        if (box.kind === "crate") {
          ctx.strokeStyle = "rgba(40,26,10,0.65)"; ctx.lineWidth = 10;
          ctx.strokeRect(6, 6, w - 12, h - 12);
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, h); ctx.moveTo(w, 0); ctx.lineTo(0, h); ctx.stroke();
          ctx.fillStyle = "rgba(255,255,255,0.75)"; ctx.font = "900 34px Arial"; ctx.textAlign = "center";
          ctx.fillText("SP", w / 2, h / 2 + 12);
        } else if (box.kind === "container") {
          ctx.fillStyle = "rgba(0,0,0,0.28)";
          for (let x = 8; x < w; x += 26) ctx.fillRect(x, 0, 9, h);
          ctx.fillStyle = "rgba(255,255,255,0.14)";
          for (let x = 20; x < w; x += 26) ctx.fillRect(x, 0, 3, h);
          ctx.fillStyle = th.accent; ctx.fillRect(0, 22, w, 8);
          ctx.fillStyle = "rgba(255,255,255,0.8)"; ctx.font = "900 30px Arial"; ctx.textAlign = "left";
          ctx.fillText("VALOGUN", 16, h - 22);
        } else if (box.kind === "ice") {
          ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = 2;
          for (let i = 0; i < 14; i++) {
            ctx.beginPath();
            let x = Math.random() * w, y = Math.random() * h;
            ctx.moveTo(x, y);
            for (let j = 0; j < 4; j++) { x += (Math.random() - 0.5) * 90; y += (Math.random() - 0.5) * 90; ctx.lineTo(x, y); }
            ctx.stroke();
          }
          ctx.fillStyle = "rgba(255,255,255,0.85)"; ctx.fillRect(0, 0, w, 16);
        } else {
          ctx.fillStyle = th.accent; ctx.fillRect(0, 30, w, 7);
          ctx.fillStyle = "rgba(0,0,0,0.18)";
          for (let x = 0; x < w; x += 64) ctx.fillRect(x, 0, 3, h);
          for (let y = 64; y < h; y += 64) ctx.fillRect(0, y, w, 2);
          ctx.fillStyle = "rgba(255,255,255,0.10)";
          for (let i = 0; i < 26; i++) ctx.fillRect(Math.random() * w, Math.random() * h, 22, 5);
        }
      });
      tex.anisotropy = 4;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(box.w, box.h, box.d),
        new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: 0.35, roughness: box.kind === "ice" ? 0.24 : box.kind === "crate" ? 0.85 : 0.6, metalness: box.kind === "container" ? 0.4 : 0.1 }),
      );
      mesh.position.set(box.x, box.h / 2, box.z);
      mesh.castShadow = true; mesh.receiveShadow = true;
      mesh.userData.solid = true;
      g.add(mesh); this.colliders.push(mesh);
      // glowing edge trim on tall structures — reads as designed architecture
      if (box.h >= 2.6 && box.w >= 2) {
        const trimMat = new THREE.MeshStandardMaterial({ color: 0x11161f, emissive: new THREE.Color(th.accent.startsWith("rgba(0,229") ? 0x00c8e8 : th.props === "snow" ? 0x4ab2e8 : 0xff4655), emissiveIntensity: 0.9, roughness: 0.4 });
        const longX = box.w >= box.d;
        for (const side of [-1, 1]) {
          const trim = new THREE.Mesh(
            longX ? new THREE.BoxGeometry(box.w + 0.05, 0.07, 0.09) : new THREE.BoxGeometry(0.09, 0.07, box.d + 0.05),
            trimMat);
          trim.position.set(
            box.x + (longX ? 0 : side * (box.w / 2)),
            box.h + 0.035,
            box.z + (longX ? side * (box.d / 2) : 0));
          g.add(trim);
        }
      }
    }

    for (const site of this.map.sites) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(site.r - 0.35, site.r, 48),
        new THREE.MeshBasicMaterial({ color: site.color, transparent: true, opacity: 0.75, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2; ring.position.set(site.x, 0.03, site.z);
      g.add(ring); this.siteRings.push(ring);
      const disc = new THREE.Mesh(
        new THREE.CircleGeometry(site.r - 0.35, 48),
        new THREE.MeshBasicMaterial({ color: site.color, transparent: true, opacity: 0.10 }),
      );
      disc.rotation.x = -Math.PI / 2; disc.position.set(site.x, 0.02, site.z);
      g.add(disc);
      const letterTex = canvasTexture((ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.font = "900 190px Arial"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillStyle = "rgba(255,255,255,0.5)"; ctx.fillText(site.id, w / 2, h / 2);
      });
      const letter = new THREE.Mesh(new THREE.PlaneGeometry(6, 6),
        new THREE.MeshBasicMaterial({ map: letterTex, transparent: true, depthWrite: false }));
      letter.rotation.x = -Math.PI / 2; letter.position.set(site.x, 0.04, site.z);
      g.add(letter);
      const marker = new THREE.Mesh(new THREE.OctahedronGeometry(0.55),
        new THREE.MeshStandardMaterial({ color: site.color, emissive: site.color, emissiveIntensity: 0.9 }));
      marker.position.set(site.x, 6.2, site.z);
      g.add(marker); this.markers.push(marker);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.5, 6.2, 10),
        new THREE.MeshBasicMaterial({ color: site.color, transparent: true, opacity: 0.16, depthWrite: false }));
      beam.position.set(site.x, 3.1, site.z);
      g.add(beam);
    }

    // spawn pads + lamps
    for (const [sx, col] of [[-26, 0x00c4b3], [26, 0xff4655]] as [number, number][]) {
      const pad = new THREE.Mesh(new THREE.CircleGeometry(4.6, 36),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.14 }));
      pad.rotation.x = -Math.PI / 2; pad.position.set(sx, 0.025, 0); g.add(pad);
      const ring = new THREE.Mesh(new THREE.RingGeometry(4.3, 4.6, 36),
        new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.7, side: THREE.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(sx, 0.03, 0); g.add(ring);
    }
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a333f, roughness: 0.5, metalness: 0.5 });
    const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff2cf, emissive: th.lamp, emissiveIntensity: 1.9 });
    for (const [lx, lz] of [[-20, -20], [20, -20], [-20, 20], [20, 20], [0, -26], [0, 26]] as [number, number][]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.4, 8), poleMat);
      pole.position.set(lx, 2.7, lz); pole.castShadow = true; g.add(pole);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.34), lampMat);
      lamp.position.set(lx, 5.45, lz); g.add(lamp);
      if (th.props === "port") {
        const glow = new THREE.PointLight(th.lamp, 12, 17, 1.8);
        glow.position.set(lx, 5.2, lz); g.add(glow);
      }
    }

    if (th.props === "desert") {
      const barrelCols = [0xb5502e, 0x2e6e8a, 0x8a7a2e];
      [[-17.5, -4.6], [17.5, 4.6], [-13, -13], [13, 13], [-6, 15], [6, -15]].forEach(([bx = 0, bz = 0], i) => {
        const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 14),
          new THREE.MeshStandardMaterial({ color: barrelCols[i % 3] ?? 0xb5502e, roughness: 0.55, metalness: 0.35 }));
        barrel.position.set(bx, 0.53, bz); barrel.castShadow = true; barrel.receiveShadow = true; g.add(barrel);
      });
      // watch towers outside the walls
      for (const [tx, tz] of [[-38, -20], [38, 20]] as [number, number][]) {
        const legMat = new THREE.MeshStandardMaterial({ color: 0x5a4a3a, roughness: 0.85 });
        for (const [ox, oz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]] as [number, number][]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 9, 0.28), legMat);
          leg.position.set(tx + ox, 4.5, tz + oz); g.add(leg);
        }
        const hut = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.6, 4.2),
          new THREE.MeshStandardMaterial({ color: 0x8a6d4b, roughness: 0.8 }));
        hut.position.set(tx, 10.2, tz); hut.castShadow = true; g.add(hut);
        const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 1.6, 4),
          new THREE.MeshStandardMaterial({ color: 0xb5502e, roughness: 0.8, flatShading: true }));
        roof.position.set(tx, 12.3, tz); roof.rotation.y = Math.PI / 4; g.add(roof);
      }
    } else if (th.props === "port") {
      // gantry crane over mid
      const craneMat = new THREE.MeshStandardMaterial({ color: 0xd4882e, roughness: 0.5, metalness: 0.55 });
      for (const cx of [-14, 14]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.7, 13, 0.7), craneMat);
        leg.position.set(cx, 6.5, 0); leg.castShadow = true; g.add(leg);
      }
      const beamTop = new THREE.Mesh(new THREE.BoxGeometry(30, 0.9, 1.1), craneMat);
      beamTop.position.set(0, 13.2, 0); beamTop.castShadow = true; g.add(beamTop);
      const trolley = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 1.6), craneMat);
      trolley.position.set(4, 12.4, 0); g.add(trolley);
      const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 5.4, 6), poleMat);
      cable.position.set(4, 9.2, 0); g.add(cable);
      const hanging = new THREE.Mesh(new THREE.BoxGeometry(4.6, 2.2, 2.2),
        new THREE.MeshStandardMaterial({ color: 0x2e8a7a, roughness: 0.55, metalness: 0.35 }));
      hanging.position.set(4, 5.4, 0); hanging.castShadow = true; g.add(hanging);
      // neon signs on outer walls
      for (const [nx, nz, col] of [[-16, -30.8, 0x00e5ff], [16, 30.8, 0xff3d8a], [16, -30.8, 0xffb020]] as [number, number, number][]) {
        const sign = new THREE.Mesh(new THREE.BoxGeometry(7, 1.1, 0.18),
          new THREE.MeshStandardMaterial({ color: 0x10131f, emissive: col, emissiveIntensity: 1.5 }));
        sign.position.set(nx, 4.6, nz); g.add(sign);
      }
    } else {
      // snow pines + ice crystals
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3826, roughness: 0.9 });
      const pineMat = new THREE.MeshStandardMaterial({ color: 0x2e5e4a, roughness: 0.9, flatShading: true });
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xf2f7fc, roughness: 0.7, flatShading: true });
      const treeAt = (tx: number, tz: number, sc: number) => {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sc, 0.22 * sc, 1.2 * sc, 7), trunkMat);
        trunk.position.set(tx, 0.6 * sc, tz); g.add(trunk);
        for (let i = 0; i < 3; i++) {
          const cone = new THREE.Mesh(new THREE.ConeGeometry((1.5 - i * 0.38) * sc, 1.9 * sc, 8), i === 2 ? snowMat : pineMat);
          cone.position.set(tx, (1.6 + i * 1.05) * sc, tz); cone.castShadow = true; g.add(cone);
        }
      };
      [[-29, -14], [-29, 14], [29, -26], [29, 26], [-16, -29], [16, 29], [-38, 0], [38, -12], [38, 12], [-38, -24]].forEach(([tx = 0, tz = 0], i) => treeAt(tx, tz, 1 + (i % 3) * 0.35));
      const crystalMat = new THREE.MeshStandardMaterial({ color: 0x9ed8f4, emissive: 0x3a9ed8, emissiveIntensity: 0.55, roughness: 0.2, flatShading: true });
      [[-17, -6], [17, 6], [-8, 16], [8, -16]].forEach(([cx = 0, cz = 0]) => {
        for (let i = 0; i < 3; i++) {
          const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.34 + i * 0.16), crystalMat);
          cr.position.set(cx + (i - 1) * 0.55, 0.55 + i * 0.3, cz + (i % 2) * 0.4);
          cr.scale.y = 2.1; cr.rotation.z = (i - 1) * 0.24; g.add(cr);
        }
      });
    }

    // ── water / lava pool (animated) + fire barrels + ground scatter ──
    this.fires = [];
    const isLava = this.map.id === "emberfall";
    const isIce = this.map.id === "frostline";
    this.waterTex = canvasTexture((ctx, w, h) => {
      ctx.fillStyle = isLava ? "#7a2408" : isIce ? "#bfe2f4" : "#14506e";
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 90; i++) {
        ctx.strokeStyle = isLava
          ? `rgba(255,${120 + (i * 37) % 100},40,${0.35 + (i % 5) * 0.1})`
          : `rgba(190,235,255,${0.18 + (i % 5) * 0.08})`;
        ctx.lineWidth = 2 + (i % 3);
        ctx.beginPath();
        const y = (i / 90) * h;
        for (let x = 0; x <= w; x += 16) ctx.lineTo(x, y + Math.sin(x / 28 + i) * 5);
        ctx.stroke();
      }
    }, 256, 256);
    this.waterTex.wrapS = this.waterTex.wrapT = THREE.RepeatWrapping;
    this.waterTex.repeat.set(2, 2);
    const water = new THREE.Mesh(new THREE.CircleGeometry(5.2, 36),
      new THREE.MeshStandardMaterial({
        map: this.waterTex, transparent: true, opacity: isIce ? 0.92 : 0.85,
        roughness: isIce ? 0.12 : 0.18, metalness: 0.35,
        emissive: isLava ? 0xff5a14 : 0x0a2e44, emissiveIntensity: isLava ? 0.85 : 0.25,
      }));
    water.rotation.x = -Math.PI / 2;
    water.position.set(-24, 0.045, -24);
    g.add(water); this.waterMesh = water;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.28, 8, 36),
      new THREE.MeshStandardMaterial({ color: isLava ? 0x331c12 : 0x5a6a72, roughness: 0.95, flatShading: true }));
    rim.rotation.x = Math.PI / 2; rim.position.set(-24, 0.1, -24); rim.scale.z = 0.5;
    g.add(rim);
    // fire barrels / torches with flickering flames + light
    const flameTex = canvasTexture((ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h * 0.72, 4, w / 2, h * 0.55, w * 0.52);
      grad.addColorStop(0, "rgba(255,246,200,1)");
      grad.addColorStop(0.35, "rgba(255,170,60,0.9)");
      grad.addColorStop(0.7, "rgba(255,90,30,0.45)");
      grad.addColorStop(1, "rgba(255,60,20,0)");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    }, 128, 128);
    const fireSpots: [number, number][] = this.map.id === "emberfall"
      ? [[-14, -14], [14, 14], [0, -24], [24, -6], [-24, 18]]
      : [[-14, -14], [14, 14], [24, 24]];
    fireSpots.forEach(([fx, fz], i) => {
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 1.05, 14),
        new THREE.MeshStandardMaterial({ color: 0x4a3428, roughness: 0.6, metalness: 0.4 }));
      barrel.position.set(fx, 0.53, fz); barrel.castShadow = true; g.add(barrel);
      const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
        map: flameTex, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0.95,
      }));
      sprite.position.set(fx, 1.55, fz); sprite.scale.set(1.15, 1.7, 1);
      g.add(sprite);
      let light: THREE.PointLight | null = null;
      if (this.quality === "high" || this.quality === "ultra") {
        light = new THREE.PointLight(0xff8a3c, 14, 15, 1.9);
        light.position.set(fx, 1.9, fz); g.add(light);
      }
      this.fires.push({ sprite, light, phase: i * 1.7 });
    });
    // rocks / grass tufts scatter for a less empty arena floor
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x6a7682, roughness: 1, flatShading: true });
    const grassMat = new THREE.MeshStandardMaterial({
      color: th.props === "snow" ? 0xdcecf6 : th.props === "port" ? 0x2e6e5e : 0x7a8a4a,
      roughness: 1, flatShading: true,
    });
    for (let i = 0; i < 46; i++) {
      const rx = (Math.random() - 0.5) * 58, rz = (Math.random() - 0.5) * 58;
      if (Math.hypot(rx + 24, rz + 24) < 6.5) continue; // keep pool clear
      if (i % 2 === 0) {
        const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + Math.random() * 0.3), rockMat);
        rock.position.set(rx, 0.12, rz); rock.rotation.set(Math.random() * 3, Math.random() * 3, 0);
        rock.castShadow = true; g.add(rock);
      } else {
        const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 6), grassMat);
        tuft.position.set(rx, 0.27, rz); g.add(tuft);
      }
    }

    // drifting ambient particles (dust / sparks / snow)
    const N = 340;
    const pos = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 68;
      pos[i * 3 + 1] = Math.random() * 13;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 68;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.ambientPts = new THREE.Points(geo, new THREE.PointsMaterial({
      color: th.props === "snow" ? 0xffffff : th.props === "port" ? 0x9ed8ff : 0xffe2b0,
      size: th.props === "snow" ? 0.14 : 0.08, transparent: true, opacity: 0.65, depthWrite: false,
    }));
    g.add(this.ambientPts);
  }

  // ─── weapon skin painting ─────────────────────────────────────────────────
  private skinTexture(skinId: SkinId): THREE.CanvasTexture {
    const cached = this.skinTexCache.get(skinId);
    if (cached) return cached;
    const skin = SKINS[skinId] ?? SKINS.standard;
    const tex = canvasTexture((g, w, h) => {
      g.fillStyle = skin.body; g.fillRect(0, 0, w, h);
      g.fillStyle = skin.patternColor;
      if (skin.pattern === "flames") {
        for (let i = 0; i < 9; i++) {
          const x = (i / 9) * w + 8, fh = h * (0.45 + ((i * 37) % 40) / 100);
          g.beginPath();
          g.moveTo(x - 16, h); g.quadraticCurveTo(x - 4, h - fh * 0.6, x + 6, h - fh);
          g.quadraticCurveTo(x + 10, h - fh * 0.45, x + 18, h);
          g.closePath(); g.fill();
        }
        g.fillStyle = skin.accent;
        for (let i = 0; i < 9; i++) {
          const x = (i / 9) * w + 12, fh = h * (0.3 + ((i * 53) % 30) / 100);
          g.beginPath();
          g.moveTo(x - 8, h); g.quadraticCurveTo(x, h - fh * 0.6, x + 5, h - fh);
          g.quadraticCurveTo(x + 8, h - fh * 0.4, x + 11, h);
          g.closePath(); g.fill();
        }
      } else if (skin.pattern === "stripes") {
        g.save(); g.translate(w / 2, h / 2); g.rotate(-0.6);
        for (let x = -w; x < w; x += 52) g.fillRect(x, -h, 24, h * 2);
        g.restore();
      } else if (skin.pattern === "camo") {
        for (let i = 0; i < 46; i++) {
          const x = ((i * 67) % w), y = ((i * 41) % h), r = 14 + ((i * 29) % 30);
          g.beginPath(); g.ellipse(x, y, r, r * 0.55, i, 0, Math.PI * 2); g.fill();
        }
      } else if (skin.pattern === "hex") {
        g.strokeStyle = skin.patternColor; g.lineWidth = 4;
        const r = 22;
        for (let row = 0; row < h / (r * 1.5) + 1; row++) {
          for (let col = 0; col < w / (r * 1.74) + 1; col++) {
            const cx = col * r * 1.74 + (row % 2 ? r * 0.87 : 0), cy = row * r * 1.5;
            g.beginPath();
            for (let k = 0; k < 6; k++) {
              const a = (k / 6) * Math.PI * 2 + Math.PI / 6;
              const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
              if (k === 0) g.moveTo(px, py); else g.lineTo(px, py);
            }
            g.closePath(); g.stroke();
          }
        }
      } else if (skin.pattern === "wave") {
        for (let band = 0; band < 5; band++) {
          g.beginPath();
          for (let x = 0; x <= w; x += 8) {
            const y = (band / 5) * h + Math.sin(x / 34 + band * 1.7) * 16 + 18;
            if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
          }
          g.lineTo(w, h); g.lineTo(0, h); g.closePath();
          g.globalAlpha = 0.35 + band * 0.13; g.fill(); g.globalAlpha = 1;
        }
      }
      // glowing accent pinstripe along the top edge
      g.fillStyle = skin.accent; g.fillRect(0, 0, w, 9);
      g.globalAlpha = 0.5; g.fillRect(0, h - 7, w, 7); g.globalAlpha = 1;
    }, 256, 256);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    this.skinTexCache.set(skinId, tex);
    return tex;
  }
  private applySkin(mats: GunMats, skinId: SkinId) {
    const skin = SKINS[skinId] ?? SKINS.standard;
    mats.body.map = this.skinTexture(skinId);
    mats.body.color.set("#ffffff");
    mats.body.metalness = skinId === "royale" ? 0.75 : 0.45;
    mats.body.roughness = skinId === "royale" ? 0.28 : 0.42;
    mats.body.needsUpdate = true;
    mats.dark.color.set(skin.dark);
    mats.accent.color.set(skin.accent);
    mats.accent.emissive.set(skin.accent);
    mats.accent.emissiveIntensity = skin.glow;
  }
  private makeGunMats(skinId: SkinId): GunMats {
    const mats: GunMats = {
      body: new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.45 }),
      dark: new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.3 }),
      accent: new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.2 }),
    };
    this.applySkin(mats, skinId);
    return mats;
  }

  /** Human-like character model: face, hair, outfit and accessory per look. */
  private makeCharacter(team: Team, characterId: CharacterId, name: string, friendly = false, skinId: SkinId = "standard") {
    const look = CHARACTERS[characterId] ?? CHARACTERS.vex;
    const g = new THREE.Group();
    const teamColor = team === "alpha" ? 0x00c4b3 : 0xff4655;
    const matOutfit = new THREE.MeshStandardMaterial({ color: look.outfit, roughness: 0.78 });
    const matDark = new THREE.MeshStandardMaterial({ color: look.outfitDark, roughness: 0.68, metalness: 0.15 });
    const matAccent = new THREE.MeshStandardMaterial({
      color: look.color, roughness: 0.45, emissive: look.color, emissiveIntensity: 0.3,
    });
    const matTeam = new THREE.MeshStandardMaterial({
      color: teamColor, roughness: 0.5, emissive: teamColor, emissiveIntensity: 0.55,
    });
    const matSkin = new THREE.MeshStandardMaterial({ color: look.skinTone, roughness: 0.62 });
    const matHair = new THREE.MeshStandardMaterial({ color: look.hairColor, roughness: 0.85 });
    const build = look.build;
    const add = (parent: THREE.Object3D, mesh: THREE.Mesh) => {
      mesh.castShadow = true; parent.add(mesh); return mesh;
    };
    const box = (w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z); return m;
    };
    const ball = (r: number, mat: THREE.Material, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat);
      m.position.set(x, y, z); m.scale.set(sx, sy, sz); return m;
    };
    const limb = (from: THREE.Vector3, to: THREE.Vector3, r: number, mat: THREE.Material) => {
      const dir = to.clone().sub(from);
      const len = dir.length();
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.85, r, len, 10), mat);
      m.position.copy(from).add(to).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      return m;
    };

    // legs (pivot at hip; boot + knee pad ride along with the swing)
    const mkLeg = (side: number) => {
      const geo = new THREE.BoxGeometry(0.185, 0.86, 0.21);
      geo.translate(0, -0.43, 0);
      const leg = new THREE.Mesh(geo, matDark);
      leg.position.set(side * 0.135, 0.9, 0);
      add(leg, box(0.2, 0.34, 0.23, matOutfit, 0, -0.2, 0));       // thigh cover
      add(leg, box(0.21, 0.2, 0.07, matAccent, 0, -0.47, 0.12));  // knee pad
      add(leg, box(0.2, 0.13, 0.36, matDark, 0, -0.845, 0.06));   // boot
      add(leg, box(0.21, 0.05, 0.37, matTeam, 0, -0.9, 0.06));    // boot sole stripe
      return leg;
    };
    const legL = mkLeg(-1), legR = mkLeg(1);
    add(g, legL); add(g, legR);
    add(g, box(0.42 * build, 0.24, 0.3, matDark, 0, 0.94, 0));    // hips
    add(g, box(0.46 * build, 0.1, 0.33, matDark, 0, 1.04, 0));    // belt
    for (const px of [-0.16, 0, 0.16]) add(g, box(0.13, 0.17, 0.08, matOutfit, px * build, 1.0, 0.2));

    // torso: tapered jacket + vest + team chest stripe
    const torso = new THREE.Mesh(
      new THREE.CylinderGeometry(0.27 * build, 0.21 * build, 0.62, 12), matOutfit);
    torso.position.y = 1.34; torso.scale.z = 0.72;
    add(g, torso);
    const vest = box(0.5 * build, 0.44, 0.38, matDark, 0, 1.34, 0.01);
    add(g, vest);
    add(g, box(0.52 * build, 0.08, 0.4, matTeam, 0, 1.5, 0.01));  // team stripe
    add(g, box(0.1, 0.3, 0.03, matAccent, 0, 1.3, 0.21));         // zip accent
    for (const px of [-0.14, 0.14]) add(g, box(0.15, 0.18, 0.06, matOutfit, px * build, 1.22, 0.21));
    const pack = box(0.42 * build, 0.52, 0.18, matDark, 0, 1.34, -0.27);
    add(g, pack);
    add(g, box(0.44 * build, 0.09, 0.19, matAccent, 0, 1.56, -0.27));

    // shoulders + arms holding the gun forward (+Z facing)
    const gunMats = this.makeGunMats(skinId);
    const mkArm = (side: number, hand: THREE.Vector3) => {
      const shoulder = new THREE.Vector3(side * 0.31 * build, 1.52, 0);
      const pivot = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 10), matOutfit);
      pivot.position.copy(shoulder);
      add(pivot, ball(0.115, matAccent, side * 0.03, 0.05, 0, 1, 0.55, 1.15)); // shoulder pad
      const elbow = new THREE.Vector3(side * 0.1, -0.3, 0.2);
      const handRel = hand.clone().sub(shoulder);
      add(pivot, limb(new THREE.Vector3(0, 0, 0), elbow, 0.082, matOutfit));
      add(pivot, limb(elbow, handRel, 0.068, matSkin));
      add(pivot, ball(0.075, matSkin, handRel.x, handRel.y, handRel.z, 0.9, 0.8, 1.15)); // hand
      if (side < 0) { // team armband on the left arm
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.098, 0.11, 12), matTeam);
        band.position.set(side * 0.05, -0.15, 0.1);
        band.rotation.x = 0.6; band.rotation.z = side * 0.35;
        add(pivot, band);
      }
      return pivot;
    };
    const armL = mkArm(-1, new THREE.Vector3(-0.02, 1.36, 0.68)); // foregrip hand
    const armR = mkArm(1, new THREE.Vector3(0.14, 1.3, 0.42));    // trigger hand
    add(g, armL); add(g, armR);

    // gun with the equipped skin
    const gun = new THREE.Group();
    add(gun, box(0.09, 0.15, 0.82, gunMats.body, 0, 0, 0));
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.42, 10), gunMats.dark);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.03, 0.6); add(gun, barrel);
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.1, 10), gunMats.accent);
    brake.rotation.x = Math.PI / 2; brake.position.set(0, 0.03, 0.82); add(gun, brake);
    const mag = box(0.07, 0.3, 0.12, gunMats.dark, 0, -0.2, 0.1); mag.rotation.x = 0.22; add(gun, mag);
    add(gun, box(0.07, 0.12, 0.26, gunMats.dark, 0, -0.02, -0.5));       // stock
    add(gun, box(0.1, 0.045, 0.55, gunMats.accent, 0, 0.1, 0.05));       // glowing rail
    add(gun, box(0.05, 0.09, 0.06, gunMats.dark, 0, 0.16, -0.12));       // sight
    add(gun, box(0.06, 0.14, 0.07, gunMats.dark, 0, -0.13, 0.34));       // foregrip
    gun.position.set(0.1, 1.42, 0.42);
    g.add(gun);
    const flashTex = canvasTexture((ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      grad.addColorStop(0, "rgba(255,255,240,1)");
      grad.addColorStop(0.35, "rgba(255,190,90,0.9)");
      grad.addColorStop(1, "rgba(255,120,40,0)");
      ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
    }, 128, 128);
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, opacity: 0, depthWrite: false }));
    flash.scale.set(0.85, 0.85, 1); flash.position.set(0.1, 1.45, 1.32);
    g.add(flash);

    // neck + human head with face
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.18, 10), matSkin);
    neck.position.y = 1.66; add(g, neck);
    add(g, box(0.3 * build, 0.09, 0.24, matOutfit, 0, 1.6, 0));   // collar
    const headG = new THREE.Group();
    headG.position.y = 1.82;
    g.add(headG);
    const head = ball(0.155, matSkin, 0, 0, 0, 0.92, 1.1, 0.98); // skull (headshot mesh)
    add(headG, head);
    add(headG, ball(0.095, matSkin, 0, -0.105, 0.035, 0.8, 0.78, 0.85)); // pointy anime chin
    const matBlush = new THREE.MeshStandardMaterial({
      color: 0xff9eb8, roughness: 0.9, transparent: true, opacity: 0.55,
    });
    for (const side of [-1, 1]) {
      add(headG, ball(0.034, matSkin, side * 0.142, -0.01, 0, 0.55, 0.9, 0.75)); // ears
      // big anime eye: tall white, large colored iris, pupil, highlight, lash line
      add(headG, ball(0.03, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.25 }),
        side * 0.057, 0.012, 0.128, 0.92, 1.45, 0.5));
      add(headG, ball(0.021, new THREE.MeshStandardMaterial({
          color: look.eyeColor, roughness: 0.2, emissive: look.eyeColor, emissiveIntensity: 0.35,
        }), side * 0.057, 0.008, 0.144, 0.9, 1.35, 0.45));
      add(headG, ball(0.009, new THREE.MeshStandardMaterial({ color: 0x14101c, roughness: 0.2 }),
        side * 0.057, 0.008, 0.156, 0.85, 1.3, 0.4));
      add(headG, ball(0.006, new THREE.MeshBasicMaterial({ color: 0xffffff }),
        side * 0.05, 0.032, 0.16, 1, 1, 0.4));
      const lash = box(0.062, 0.016, 0.014,
        new THREE.MeshStandardMaterial({ color: 0x1c1420, roughness: 0.6 }),
        side * 0.057, 0.058, 0.138);
      lash.rotation.z = side * -0.1; add(headG, lash);
      const brow = box(0.05, 0.011, 0.012, matHair, side * 0.058, 0.088, 0.132);
      brow.rotation.z = side * -0.12; add(headG, brow);
      add(headG, ball(0.026, matBlush, side * 0.095, -0.045, 0.115, 1.15, 0.62, 0.4)); // blush
    }
    add(headG, ball(0.011, matSkin, 0, -0.04, 0.152, 0.8, 1.1, 0.7)); // tiny anime nose
    add(headG, box(0.034, 0.011, 0.01,
      new THREE.MeshStandardMaterial({ color: 0xc95a6e, roughness: 0.55 }), 0, -0.092, 0.14));

    // hair styles
    const hairCap = (r: number, theta: number, y = 0.025) => {
      const cap = new THREE.Mesh(
        new THREE.SphereGeometry(r, 20, 14, 0, Math.PI * 2, 0, theta), matHair);
      cap.position.y = y; cap.scale.set(0.95, 1.08, 1.0);
      cap.rotation.x = -0.16;
      return add(headG, cap);
    };
    switch (look.hair) {
      case "spiky": {
        hairCap(0.163, Math.PI * 0.52);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.15, 7), matHair);
          spike.position.set(Math.cos(a) * 0.085, 0.17, Math.sin(a) * 0.085 - 0.01);
          spike.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
          add(headG, spike);
        }
        break;
      }
      case "long": {
        hairCap(0.168, Math.PI * 0.58);
        add(headG, box(0.3, 0.58, 0.09, matHair, 0, -0.24, -0.135));
        for (const side of [-1, 1]) add(headG, box(0.07, 0.44, 0.1, matHair, side * 0.145, -0.16, 0.02));
        break;
      }
      case "mohawk": {
        hairCap(0.16, Math.PI * 0.42, 0.015);
        const hawk = box(0.065, 0.19, 0.36, matHair, 0, 0.2, -0.01);
        add(headG, hawk);
        for (let i = 0; i < 5; i++) {
          const spike = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 6), matHair);
          spike.position.set(0, 0.3, -0.14 + i * 0.07);
          spike.rotation.x = -0.25 + i * 0.1;
          add(headG, spike);
        }
        break;
      }
      case "ponytail": {
        hairCap(0.165, Math.PI * 0.55);
        add(headG, ball(0.045, matAccent, 0, 0.13, -0.14));
        const tail = limb(new THREE.Vector3(0, 0.13, -0.15), new THREE.Vector3(0, -0.42, -0.24), 0.052, matHair);
        add(headG, tail);
        break;
      }
      case "buzz": hairCap(0.159, Math.PI * 0.5, 0.012); break;
      case "bun": {
        hairCap(0.164, Math.PI * 0.55);
        add(headG, ball(0.085, matHair, 0, 0.17, -0.08));
        add(headG, ball(0.04, matAccent, 0, 0.13, -0.05));
        break;
      }
      case "curly": {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const ring = i % 2 === 0 ? 0.1 : 0.13;
          add(headG, ball(0.058, matHair, Math.cos(a) * ring, 0.1 + (i % 3) * 0.035, Math.sin(a) * ring - 0.01));
        }
        add(headG, ball(0.075, matHair, 0, 0.17, 0));
        break;
      }
      case "twintails": {
        hairCap(0.166, Math.PI * 0.56);
        for (const side of [-1, 1]) {
          add(headG, ball(0.042, matAccent, side * 0.15, 0.1, -0.02)); // hair tie
          const tail = limb(
            new THREE.Vector3(side * 0.16, 0.08, -0.03),
            new THREE.Vector3(side * 0.24, -0.52, -0.08), 0.062, matHair);
          add(headG, tail);
          const tip = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.18, 8), matHair);
          tip.position.set(side * 0.245, -0.58, -0.085);
          tip.rotation.x = Math.PI;
          add(headG, tip);
        }
        break;
      }
      case "short": {
        hairCap(0.164, Math.PI * 0.54);
        add(headG, box(0.28, 0.2, 0.08, matHair, 0, -0.02, -0.13));
        break;
      }
      case "bald": break;
    }
    // anime bangs: zigzag fringe across the forehead (not for mohawk/buzz/cap)
    if (!["mohawk", "buzz"].includes(look.hair) && look.accessory !== "cap") {
      for (let i = 0; i < 5; i++) {
        const bx = -0.096 + i * 0.048;
        const bang = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.11, 6), matHair);
        bang.position.set(bx, 0.085, 0.128);
        bang.rotation.x = Math.PI + 0.18;
        bang.scale.z = 0.55;
        add(headG, bang);
      }
    }
    if (look.ahoge) {
      const strand = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 6, 14, Math.PI * 0.95), matHair);
      strand.position.set(0.01, 0.185, 0.01);
      strand.rotation.z = -0.5;
      add(headG, strand);
    }
    // facial hair
    if (look.facialHair === "beard") {
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(0.148, 18, 12, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.48), matHair);
      beard.position.set(0, -0.045, 0.018); beard.scale.set(0.94, 1.02, 0.98);
      add(headG, beard);
    } else if (look.facialHair === "mustache") {
      add(headG, box(0.095, 0.028, 0.022, matHair, 0, -0.062, 0.148));
    } else if (look.facialHair === "goatee") {
      add(headG, box(0.085, 0.024, 0.02, matHair, 0, -0.062, 0.146));
      add(headG, box(0.062, 0.1, 0.035, matHair, 0, -0.14, 0.115));
    }
    // accessories
    switch (look.accessory) {
      case "cap": {
        const capTop = new THREE.Mesh(
          new THREE.SphereGeometry(0.172, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.46), matAccent);
        capTop.position.y = 0.045; capTop.scale.set(0.96, 1.0, 1.02);
        add(headG, capTop);
        const brim = box(0.21, 0.018, 0.17, matAccent, 0, 0.085, 0.21);
        brim.rotation.x = 0.1; add(headG, brim);
        break;
      }
      case "headband": {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.163, 0.163, 0.075, 20, 1, true), matAccent);
        band.position.y = 0.085; band.scale.z = 0.96; band.rotation.x = -0.08;
        add(headG, band);
        break;
      }
      case "headset": {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.018, 8, 24, Math.PI), matDark);
        arc.position.y = 0.03; arc.rotation.z = 0; add(headG, arc);
        for (const side of [-1, 1]) {
          const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.045, 14), matDark);
          cup.rotation.z = Math.PI / 2; cup.position.set(side * 0.16, 0.0, 0);
          add(headG, cup);
          add(headG, ball(0.018, matAccent, side * 0.185, 0.0, 0));
        }
        add(headG, limb(new THREE.Vector3(0.16, -0.03, 0.02), new THREE.Vector3(0.07, -0.09, 0.13), 0.011, matDark));
        break;
      }
      case "glasses": {
        const matFrame = new THREE.MeshStandardMaterial({ color: 0x14181f, roughness: 0.35, metalness: 0.4 });
        for (const side of [-1, 1]) {
          const rim = new THREE.Mesh(new THREE.TorusGeometry(0.043, 0.008, 8, 20), matFrame);
          rim.position.set(side * 0.058, 0.028, 0.145); add(headG, rim);
          add(headG, limb(new THREE.Vector3(side * 0.1, 0.04, 0.14), new THREE.Vector3(side * 0.145, 0.03, -0.02), 0.007, matFrame));
        }
        add(headG, box(0.03, 0.01, 0.01, matFrame, 0, 0.04, 0.148));
        break;
      }
      case "mask": {
        add(headG, box(0.235, 0.17, 0.07, matDark, 0, -0.095, 0.105));
        add(headG, box(0.24, 0.035, 0.075, matAccent, 0, -0.045, 0.105));
        break;
      }
      case "none": break;
    }

    // name plate + health bar
    const nameTex = canvasTexture((ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.font = "700 44px Arial"; ctx.textAlign = "center";
      ctx.fillStyle = "rgba(8,12,18,0.55)";
      const tw = ctx.measureText(name).width + 36;
      ctx.fillRect((w - tw) / 2, 18, tw, 58);
      ctx.fillStyle = team === "alpha" ? "#7fe7dc" : "#ffb3ba";
      ctx.fillText(name, w / 2, 62);
    }, 512, 96);
    const nameSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex, transparent: true, depthTest: !friendly }));
    nameSprite.scale.set(1.9, 0.36, 1); nameSprite.position.y = 2.42;
    g.add(nameSprite);
    const hpBg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x10151c, transparent: true, opacity: 0.75, depthTest: !friendly }));
    hpBg.scale.set(1.05, 0.11, 1); hpBg.position.y = 2.2; g.add(hpBg);
    const hpBar = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x3ddc84, transparent: true, depthTest: !friendly }));
    hpBar.scale.set(1.0, 0.075, 1); hpBar.position.y = 2.2; g.add(hpBar);
    return { group: g, legL, legR, head, torso, vest, hpBar, hpBg, armL, armR, flash, gunMats, gun };
  }

  private buildViewmodel() {
    const matDark = new THREE.MeshStandardMaterial({ color: 0x232a34, roughness: 0.4, metalness: 0.55 });
    const matAccent = new THREE.MeshStandardMaterial({ color: 0xff4655, roughness: 0.4, emissive: 0xff4655, emissiveIntensity: 0.35 });
    const matGrip = new THREE.MeshStandardMaterial({ color: 0x151a21, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.13, 0.62), matDark);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.34, 10), matDark);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(0, 0.03, -0.46);
    const muzzleBrake = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.09, 10), matGrip);
    muzzleBrake.rotation.x = Math.PI / 2; muzzleBrake.position.set(0, 0.03, -0.64);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.24, 0.1), matGrip);
    mag.position.set(0, -0.17, -0.08); mag.rotation.x = 0.22;
    this.vmMag = mag;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.17, 0.08), matGrip);
    grip.position.set(0, -0.14, 0.17); grip.rotation.x = 0.5;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.11, 0.24), matGrip);
    stock.position.set(0, -0.01, 0.4);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.5), matAccent);
    rail.position.set(0, 0.085, -0.05);
    const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.09, 0.05), matDark);
    sight.position.set(0, 0.14, -0.28);
    const sightDot = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xff2233 }));
    sightDot.position.set(0, 0.185, -0.28);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.3), matDark);
    handguard.position.set(0, 0, -0.34);
    const glove = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x2e5f6e, roughness: 0.8 }));
    glove.position.set(0.01, -0.07, -0.34);
    const glove2 = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.1, 0.13),
      new THREE.MeshStandardMaterial({ color: 0x2e5f6e, roughness: 0.8 }));
    glove2.position.set(0.005, -0.19, 0.17); glove2.rotation.x = 0.5;
    const fingerMat = new THREE.MeshStandardMaterial({ color: 0xc9a07a, roughness: 0.65 });
    for (let i = 0; i < 4; i++) {
      const finger = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.07, 0.03), fingerMat);
      finger.position.set(-0.045, -0.045, -0.4 + i * 0.04);
      finger.rotation.z = 0.5;
      this.viewmodel.add(finger);
    }
    for (let i = 0; i < 6; i++) { // rail slots
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.02), matGrip);
      slot.position.set(0, 0.108, -0.24 + i * 0.07);
      this.viewmodel.add(slot);
    }
    this.viewmodel.add(glove2);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 12), matDark);
    scope.rotation.x = Math.PI / 2; scope.position.set(0, 0.16, -0.05);
    this.vmScope = scope; this.vmAccent = matAccent;
    this.vmBody = matDark; this.vmDark = matGrip;
    this.vmGloves = [glove.material as THREE.MeshStandardMaterial,
      glove2.material as THREE.MeshStandardMaterial, fingerMat];
    this.viewmodel.add(body, barrel, muzzleBrake, mag, grip, stock, rail, sight, sightDot, handguard, glove, scope);
    this.muzzleFlash.position.set(0, 0.03, -0.72);
    this.viewmodel.add(this.muzzleFlash);
    this.viewmodel.position.set(0.24, -0.24, -0.45);
    this.camera.add(this.viewmodel);
    this.scene.add(this.camera);
  }

  // ─── audio (synthesized) ──────────────────────────────────────────────────
  private ensureAudio() {
    if (!this.audio) {
      try {
        this.audio = new AudioContext();
        const comp = this.audio.createDynamicsCompressor();
        comp.threshold.value = -18; comp.ratio.value = 6;
        comp.connect(this.audio.destination);
        this.master = this.audio.createGain();
        this.master.gain.value = 0.9;
        this.master.connect(comp);
        // generated impulse reverb for gunshot tails / arena echo
        const len = Math.floor(this.audio.sampleRate * 1.1);
        const impulse = this.audio.createBuffer(2, len, this.audio.sampleRate);
        for (let ch = 0; ch < 2; ch++) {
          const d = impulse.getChannelData(ch);
          for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
        }
        this.reverb = this.audio.createConvolver();
        this.reverb.buffer = impulse;
        const wet = this.audio.createGain(); wet.gain.value = 0.32;
        this.reverb.connect(wet).connect(this.master);
      } catch { this.audio = null; }
    }
    if (this.audio?.state === "suspended") void this.audio.resume();
    this.startAmbient();
    this.startMusic();
  }
  private out(): AudioNode | null { return this.master ?? this.audio?.destination ?? null; }
  private startAmbient() {
    if (!this.audio || this.ambientStarted) return;
    this.ambientStarted = true;
    // looping filtered wind — quiet arena atmosphere
    const len = this.audio.sampleRate * 3;
    const buf = this.audio.createBuffer(1, len, this.audio.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.2; }
    const src = this.audio.createBufferSource(); src.buffer = buf; src.loop = true;
    const filter = this.audio.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 420;
    const g = this.audio.createGain(); g.gain.value = 0.05;
    const lfo = this.audio.createOscillator(); lfo.frequency.value = 0.09;
    const lfoGain = this.audio.createGain(); lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain).connect(g.gain);
    src.connect(filter).connect(g).connect(this.out() as AudioNode);
    src.start(); lfo.start();
  }
  private tone(freq: number, dur: number, type: OscillatorType, gain: number, slide = 0) {
    if (!this.audio || this.volume <= 0) return;
    const t = this.audio.currentTime;
    const o = this.audio.createOscillator(); const g = this.audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(gain * this.volume, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out() as AudioNode); o.start(t); o.stop(t + dur);
  }
  private noise(dur: number, gain: number, freq: number) {
    if (!this.audio || this.volume <= 0) return;
    const t = this.audio.currentTime;
    const len = Math.floor(this.audio.sampleRate * dur);
    const buf = this.audio.createBuffer(1, len, this.audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.audio.createBufferSource(); src.buffer = buf;
    const filter = this.audio.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = freq;
    const g = this.audio.createGain(); g.gain.value = gain * this.volume;
    src.connect(filter).connect(g).connect(this.out() as AudioNode);
    if (this.reverb && gain > 0.14) { // loud sounds echo off the arena
      const send = this.audio.createGain(); send.gain.value = 0.5;
      filter.connect(send).connect(this.reverb);
    }
    src.start(t);
  }
  setMusic(on: boolean) {
    this.musicOn = on;
    if (on) this.startMusic();
    else if (this.musicTimer) { clearInterval(this.musicTimer); this.musicTimer = null; }
  }
  /** Background music: synthesized bass + arp + hats. Calm in menu, driving in match. */
  private startMusic() {
    if (!this.audio || !this.musicOn || this.musicTimer) return;
    const roots = [110, 87.3, 130.8, 98]; // Am F C G
    this.musicTimer = setInterval(() => {
      if (!this.audio || !this.musicOn || this.volume <= 0 || document.hidden) return;
      const step = this.musicStep++;
      const bar = Math.floor(step / 8) % 4;
      const root = roots[bar] ?? 110;
      const inMatch = this.mode !== "menu" && !this.matchOver;
      const vol = inMatch ? 0.16 : 0.1;
      if (step % 8 === 0) { // pad chord
        this.tone(root * 2, 1.9, "triangle", vol * 0.5);
        this.tone(root * 3, 1.9, "sine", vol * 0.32);
      }
      if (step % 2 === 0) this.tone(root, 0.24, "sawtooth", vol * 0.55, -root * 0.12); // bass
      if (inMatch && step % 4 === 2) this.noise(0.05, vol * 0.5, 7000); // hat
      if (inMatch && step % 8 === 4) this.noise(0.12, vol * 0.8, 1600); // snare-ish
      const arpNotes = [2, 3, 4, 3, 2, 4, 6, 4];
      if (step % 2 === 1) this.tone(root * (arpNotes[step % 8] ?? 2), 0.16, "square", vol * 0.2);
    }, 240);
  }
  /** Distinct synthesized sound per weapon. */
  private weaponSfx(weapon: WeaponId, dist = 0) {
    const att = Math.max(0.08, 1 - dist / 55);
    switch (weapon) {
      case "pistol":
        this.noise(0.09, 0.42 * att, 4200); this.tone(210, 0.07, "square", 0.16 * att, -130); break;
      case "shotgun":
        this.noise(0.3, 0.72 * att, 1250); this.tone(68, 0.24, "sine", 0.4 * att, -34);
        setTimeout(() => { this.noise(0.06, 0.16 * att, 900); }, 260); // pump
        setTimeout(() => { this.noise(0.05, 0.13 * att, 1100); }, 430);
        break;
      case "smg":
        this.noise(0.06, 0.34 * att, 5200); this.tone(320, 0.045, "square", 0.12 * att, -190); break;
      case "rifle":
        this.noise(0.14, 0.52 * att, 3000); this.noise(0.05, 0.3 * att, 6800);
        this.tone(132, 0.11, "square", 0.2 * att, -82); this.tone(64, 0.15, "sine", 0.28 * att, -28); break;
      case "sniper":
        this.noise(0.42, 0.78 * att, 1650); this.tone(84, 0.34, "square", 0.32 * att, -46);
        this.tone(52, 0.5, "sine", 0.42 * att, -20);
        setTimeout(() => { this.tone(700, 0.05, "square", 0.1 * att); }, 520); // bolt
        setTimeout(() => { this.tone(520, 0.05, "square", 0.1 * att); }, 700);
        break;
    }
  }
  private sfx(kind: string, dist = 0) {
    const att = Math.max(0.08, 1 - dist / 55);
    switch (kind) {
      case "shot": this.noise(0.13, 0.5 * att, 3400); this.noise(0.05, 0.32 * att, 6500); this.tone(150, 0.1, "square", 0.2 * att, -95); this.tone(72, 0.14, "sine", 0.26 * att, -30); break;
      case "sniper": this.noise(0.35, 0.7 * att, 1800); this.tone(90, 0.3, "square", 0.3 * att, -50); break;
      case "shotgun": this.noise(0.28, 0.65 * att, 1400); break;
      case "dry": this.tone(900, 0.04, "square", 0.08); break;
      case "reload": {
        const base = this.weapon === "sniper" ? 380 : this.weapon === "shotgun" ? 440 : 560;
        this.tone(base, 0.06, "square", 0.1);
        setTimeout(() => this.noise(0.07, 0.12, 1800), 240);
        setTimeout(() => this.tone(base + 240, 0.06, "square", 0.13), 480);
        break;
      }
      case "flash": this.tone(2400, 0.28, "sine", 0.2, -1400); this.noise(0.18, 0.24, 6000); break;
      case "heal": this.tone(660, 0.2, "sine", 0.16, 330); break;
      case "shield": this.tone(440, 0.22, "triangle", 0.18, 220); break;
      case "scan": this.tone(1560, 0.12, "sine", 0.16); setTimeout(() => this.tone(1560, 0.12, "sine", 0.12), 180); break;
      case "grenade": this.noise(0.5, 0.7, 700); this.tone(58, 0.45, "sine", 0.5, -24); break;
      case "teleport": this.tone(300, 0.22, "sine", 0.18, 900); break;
      case "caught": this.tone(880, 0.14, "triangle", 0.22); setTimeout(() => this.tone(1174, 0.2, "triangle", 0.22), 110); break;
      case "hit": this.tone(1400, 0.05, "sine", 0.16); break;
      case "headshot": this.tone(1900, 0.09, "sine", 0.22); this.tone(950, 0.09, "sine", 0.14); break;
      case "kill": this.tone(880, 0.12, "triangle", 0.22); setTimeout(() => this.tone(1320, 0.18, "triangle", 0.22), 90); break;
      case "hurt": this.tone(220, 0.12, "sawtooth", 0.16, -80); break;
      case "dash": this.noise(0.22, 0.2, 2400); break;
      case "smoke": this.noise(0.4, 0.18, 900); break;
      case "plant": this.tone(660, 0.15, "sine", 0.2); setTimeout(() => this.tone(990, 0.2, "sine", 0.2), 160); break;
      case "beep": this.tone(1560, 0.07, "sine", 0.14); break;
      case "boom": this.noise(1.1, 0.9, 500); this.tone(55, 1.0, "sine", 0.6, -25); break;
      case "round": this.tone(523, 0.16, "triangle", 0.2); setTimeout(() => this.tone(784, 0.22, "triangle", 0.2), 140); break;
      case "buy": this.tone(1180, 0.08, "sine", 0.16); break;
      case "ult": this.tone(392, 0.3, "sawtooth", 0.14, 400); break;
      case "step": this.noise(0.06, 0.055, this.map.theme.props === "snow" ? 1500 : 650); break;
      case "land": this.noise(0.11, 0.16, 500); break;
      case "jump": this.noise(0.09, 0.07, 1200); break;
      case "switch": this.tone(640, 0.05, "square", 0.07); setTimeout(() => this.tone(920, 0.05, "square", 0.07), 60); break;
      case "win": [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.28, "triangle", 0.2), i * 150)); break;
      case "lose": [392, 330, 262].forEach((f, i) => setTimeout(() => this.tone(f, 0.34, "triangle", 0.18), i * 190)); break;
    }
  }

  // ─── public controls ──────────────────────────────────────────────────────
  setLook(dx: number, dy: number) {
    if (this.mode === "menu" || this.paused) return;
    if (this.variant === "tutorial") this.tutLooked += Math.abs(dx) + Math.abs(dy);
    this.lookVelX = Math.max(-1, Math.min(1, this.lookVelX + dx * 0.004));
    this.lookVelY = Math.max(-1, Math.min(1, this.lookVelY + dy * 0.004));
    const zoomF = this.input.zoom ? 0.45 : 1;
    this.yaw -= dx * 0.0021 * this.sensitivity * zoomF;
    this.pitch -= dy * 0.0021 * this.sensitivity * zoomF;
    this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
  }
  setJoystick(x: number, y: number) { this.joyX = x; this.joyY = y; }
  setCrouch(v: boolean) { this.crouch = v; }
  unlockAudio() { this.ensureAudio(); }

  /** Equipped character + per-weapon skins (from the loadout section). */
  setLoadout(character: AgentId, skins: WeaponSkinMap) {
    this.agent = character;
    this.skins = sanitizeSkins(skins);
    this.vmSkinKey = "";
    if (this.previewOn) this.buildPreview();
  }
  /** 3D character preview shown behind the loadout section. */
  setPreview(on: boolean) {
    this.previewOn = on;
    if (on) this.buildPreview();
    else if (this.previewGroup) {
      this.scene.remove(this.previewGroup);
      this.disposeGroup(this.previewGroup);
      this.previewGroup = null;
      this.previewKey = "";
    }
  }
  private buildPreview() {
    const skin = this.skins.rifle ?? "standard";
    const key = `${this.agent}:${skin}`;
    if (this.previewGroup && key === this.previewKey) return;
    this.previewKey = key;
    if (this.previewGroup) {
      this.scene.remove(this.previewGroup);
      this.disposeGroup(this.previewGroup);
    }
    const c = this.makeCharacter("alpha", this.agent, CHARACTERS[this.agent].name, true, skin);
    this.previewParts = { legL: c.legL, legR: c.legR, armL: c.armL, armR: c.armR };
    c.group.traverse((o) => { if (o instanceof THREE.Sprite) o.visible = false; });
    c.group.position.set(-21, 0, 0); // open lane (spawn pad has a crate on it)
    this.previewGroup = c.group;
    this.scene.add(c.group);
  }
  startOffline(name: string, agent: AgentId, difficulty: Difficulty, teamSize: TeamSize = 3, mapId: MapId = "dustyard", skins?: WeaponSkinMap, variant: GameVariant = "spike") {
    this.setMap(mapId);
    this.ensureAudio();
    this.mode = "offline"; this.spectating = false;
    this.playerName = name; this.agent = agent; this.difficulty = difficulty;
    this.variant = variant;
    if (skins) this.skins = sanitizeSkins(skins);
    this.setPreview(false);
    this.teamSize = teamSize;
    this.myTeam = "alpha"; this.online = null;
    this.clearEntities();
    this.resetMatch(variant === "spike" ? 800 : 9000);
    this.spawnBots();
    if (variant === "spike") {
      this.startRound(true);
    } else {
      // variant modes: straight into action, no buy phase / spike
      this.phase = "live"; this.spikeState = "none"; this.clearInput();
      this.owned = new Set<WeaponId>(["pistol", "shotgun", "smg", "rifle", "sniper"]);
      for (const id of this.owned) this.ammo[id] = { mag: WEAPONS[id].mag, reserve: WEAPONS[id].reserve * 4 };
      this.weapon = "rifle";
      this.timer = variant === "deathmatch" ? 180
        : variant === "tdm" ? 300
        : variant === "gungame" ? 300
        : variant === "sniper" ? 240
        : variant === "hideseek" ? 150 : 0;
      if (variant === "sniper") {
        this.owned = new Set<WeaponId>(["sniper"]);
        this.weapon = "sniper";
        this.ammo.sniper = { mag: WEAPONS.sniper.mag, reserve: 999 };
      }
      if (variant === "gungame") {
        this.gunLevel = 0;
        this.owned = new Set<WeaponId>(["pistol"]);
        this.weapon = "pistol";
        this.ammo.pistol = { mag: WEAPONS.pistol.mag, reserve: 999 };
      }
      if (variant === "hideseek" || variant === "tutorial") {
        this.weapon = variant === "tutorial" ? "rifle" : "pistol";
        this.ammo[this.weapon].reserve = 999;
      }
      this.respawnPlayer();
      const scatter = () => {
        this.bots.forEach((bot, i) => {
          bot.pos.copy(this.spawnPoint(bot.team, i % this.teamSize));
          bot.alive = true; bot.health = 100; bot.group.visible = true;
          bot.group.rotation.set(0, 0, 0); bot.deathT = 0;
          this.syncBotMesh(bot);
        });
      };
      if (variant === "training" || variant === "tutorial") {
        const spots: [number, number][] = variant === "tutorial"
          ? [[6, -6], [10, 6]] : [[19, -19], [19, 19], [0, -20], [0, 20]];
        this.bots.forEach((bot, i) => {
          const sp = spots[i % spots.length] ?? [19, -19];
          bot.pos.set(sp[0], 0, sp[1]); bot.yaw = Math.PI / 2; bot.alive = true;
          bot.health = 100; bot.group.visible = true; this.syncBotMesh(bot);
        });
        if (variant === "tutorial") {
          this.tutorialStep = 0; this.tutFlags.clear(); this.tutMoved = 0; this.tutLooked = 0;
          this.pos.set(-14, 0, 0); this.yaw = -Math.PI / 2;
          this.showBanner(t("tutorial"), t("tutorialSub"));
        } else this.showBanner(t("training"), t("trainingSub"));
      } else if (variant === "zombie") {
        this.wave = 0; this.nextWave();
      } else if (variant === "br" || variant === "gungame") {
        if (variant === "br") this.zoneRadius = 46;
        const wps = this.map.waypoints;
        this.bots.forEach((bot, i) => {
          const wp = wps[(i * 2 + 3) % wps.length] ?? [20, 0];
          bot.pos.set(wp[0], 0, wp[1]); bot.alive = true; bot.health = 100;
          bot.group.visible = true; bot.gunLevel = 0;
          this.syncBotMesh(bot);
        });
        this.showBanner(variant === "br" ? t("battleRoyale") : t("gunGame"),
          variant === "br" ? t("brSub") : t("gunGameSub"));
      } else if (variant === "hideseek") {
        this.hideRole = Math.random() < 0.5 ? "seeker" : "hider";
        this.foundCount = 0;
        const hideSpots: [number, number][] = [
          [19, -19], [19, 19], [-19, -18], [-19, 18], [0, -24], [24, 0], [-8, 12], [12, -8],
        ];
        this.bots.forEach((bot, i) => {
          const sp = hideSpots[i % hideSpots.length] ?? [19, -19];
          bot.alive = true; bot.health = 100; bot.group.visible = true;
          bot.hidden = this.hideRole === "seeker" || i >= 3;
          if (bot.hidden) {
            bot.pos.set(sp[0] + (Math.random() - 0.5) * 3, 0, sp[1] + (Math.random() - 0.5) * 3);
            bot.group.scale.y = 0.72; // crouched hiding
            bot.hpBar.visible = false; bot.hpBg.visible = false;
          } else {
            bot.pos.set(24, 0, (i - 1) * 5);
            bot.group.scale.y = 1;
          }
          this.syncBotMesh(bot);
          if (bot.hidden) { bot.hpBar.visible = false; bot.hpBg.visible = false; }
        });
        if (this.hideRole === "hider") this.pos.set(-24, 0, -20);
        this.showBanner(t("hideSeek"),
          `${this.hideRole === "seeker" ? t("seeker") : t("hider")} — ${t("hideSeekSub")}`);
      } else {
        scatter();
        this.showBanner(
          variant === "tdm" ? t("tdm") : variant === "sniper" ? t("sniperOnly") : t("deathmatch"),
          variant === "tdm" ? t("tdmSub") : variant === "sniper" ? t("sniperSub") : t("deathmatchSub"));
      }
    }
    this.applyWeather();
    this.pushHud();
  }
  private nextWave() {
    this.wave += 1;
    const count = Math.min(3 + this.wave, 14);
    let placed = 0;
    for (const bot of this.bots) {
      if (placed >= count) break;
      if (bot.alive) continue;
      placed += 1;
      bot.alive = true; bot.deathT = 0;
      bot.health = 60 + this.wave * 18;
      bot.speed = 3.1 + Math.min(1.6, this.wave * 0.16);
      bot.group.rotation.set(0, 0, 0); bot.group.visible = true;
      bot.pos.set(24 - Math.random() * 6, 0, (Math.random() - 0.5) * 44);
      bot.yaw = Math.PI / 2; bot.path = []; bot.repathAt = 0;
      this.syncBotMesh(bot);
    }
    this.health = Math.min(100, this.health + 40);
    this.showBanner(t("waveN", { n: this.wave }), t("zombieSub"));
    this.sfx("round");
    this.pushHud();
  }
  private endVariantMatch(won: boolean, title: string, sub: string) {
    if (this.matchOver) return;
    this.phase = "matchEnd"; this.matchOver = true; this.victory = won;
    this.showBanner(title, sub);
    this.sfx(won ? "win" : "lose");
    this.pushHud();
  }
  setWeather(w: WeatherId) {
    this.weather = w;
    if (w === "cycle") this.cycleStart = performance.now();
    this.applyWeather();
  }
  private applyWeather() {
    if (this.weatherPts) {
      this.scene.remove(this.weatherPts);
      this.weatherPts.geometry.dispose(); this.weatherPts = null;
    }
    const theme = this.map.theme;
    if (this.scene.fog) {
      (this.scene.fog as THREE.Fog).color.setHex(this.weather === "night" ? 0x0c1220 : theme.fog);
    }
    this.renderer.toneMappingExposure = this.weather === "night" ? theme.exposure * 0.62 : theme.exposure;
    if (this.weather !== "cycle") {
      if (this.sun) { this.sun.intensity = theme.sunI; this.sun.position.set(38, 52, -24); }
      if (this.hemi) this.hemi.intensity = theme.hemiI;
      if (this.skyMat) this.skyMat.color.setHex(0xffffff);
    }
    if (this.weather === "rain" || this.weather === "snow") {
      const N = 900;
      const pos = new Float32Array(N * 3);
      for (let i = 0; i < N; i++) {
        pos[i * 3] = (Math.random() - 0.5) * 70;
        pos[i * 3 + 1] = Math.random() * 22;
        pos[i * 3 + 2] = (Math.random() - 0.5) * 70;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
      const mat = new THREE.PointsMaterial({
        color: this.weather === "rain" ? 0x9ec8ec : 0xffffff,
        size: this.weather === "rain" ? 0.09 : 0.16, transparent: true, opacity: 0.75,
      });
      this.weatherPts = new THREE.Points(geo, mat);
      this.scene.add(this.weatherPts);
    }
  }
  setAttachments(map: AttachmentMap | null) { this.attachments = map; }
  private att(): Attachments {
    return this.attachments?.[this.weapon] ?? { scope: false, silencer: false, grip: false };
  }
  emote() { this.emoteUntil = performance.now() + 1600; this.sfx("buy"); }
  setPet(pet: PetId) {
    this.petKind = pet;
    if (this.petGroup) { this.scene.remove(this.petGroup); this.disposeGroup(this.petGroup); this.petGroup = null; }
    if (this.petKind === "none") return;
    const colors: Record<string, number> = { cat: 0xf2a65e, bunny: 0xf6e8f2, fox: 0xe86a2e };
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: colors[pet] ?? 0xffffff, roughness: 0.85 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.21, 14, 12), mat);
    body.position.y = 0.24; body.scale.set(1, 0.9, 1.15);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), mat);
    head.position.set(0, 0.46, 0.1);
    g.add(body, head);
    const earGeo = pet === "bunny"
      ? new THREE.CapsuleGeometry(0.045, 0.24, 3, 8)
      : new THREE.ConeGeometry(0.07, 0.16, 8);
    for (const sx of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, mat);
      ear.position.set(sx * 0.09, pet === "bunny" ? 0.78 : 0.63, 0.08);
      ear.rotation.z = sx * -0.18;
      g.add(ear);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x1a1420 }));
      eye.position.set(sx * 0.065, 0.5, 0.255);
      g.add(eye);
    }
    const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.22, 3, 8), mat);
    tail.position.set(0, 0.34, -0.26); tail.rotation.x = -0.8;
    g.add(tail);
    this.petGroup = g;
    this.scene.add(g);
  }
  startSpectate(mapId: MapId) {
    this.setMap(mapId);
    this.mode = "spectate"; this.spectating = true; this.variant = "spike";
    this.setPreview(false);
    this.clearEntities();
    this.resetMatch(0);
    this.phase = "live"; this.spikeState = "none"; this.alive = false; this.timer = 3600;
    this.showBanner(t("spectate"), t("spectateSub"));
    this.applyWeather();
    this.pushHud();
  }
  nextSpectate() { this.spectateIdx += 1; }
  setSpectatePlayers(players: RemotePlayer[]) { this.updateRemotes(players); this.pushHud(); }
  startOnline(name: string, agent: AgentId, hooks: OnlineHooks, skins?: WeaponSkinMap) {
    this.setMap(hooks.map ?? "dustyard");
    this.ensureAudio();
    this.mode = "online"; this.playerName = name; this.agent = agent; this.online = hooks;
    if (skins) this.skins = sanitizeSkins(skins);
    this.setPreview(false);
    this.myTeam = hooks.team; this.teamSize = hooks.teamSize;
    this.clearEntities();
    this.resetMatch(2700);
    this.variant = "spike"; this.spectating = false;
    this.onlineTarget = hooks.targetKills ?? 20;
    this.onlinePreset = hooks.weaponsPreset ?? "all";
    this.phase = "live"; this.timer = (hooks.matchMinutes ?? 5) * 60; this.spikeState = "none";
    this.respawnPlayer();
    this.showBanner(t("onlineTitle",{n:hooks.teamSize}), t("onlineSub",{code:hooks.code,m:hooks.teamSize*2}));
    if (this.syncTimer) clearInterval(this.syncTimer);
    // lower-lag sync: ~9x/sec normally, slower on data saver / bad ping
    this.syncTimer = setInterval(() => { void this.doSync(); }, 110);
    void this.doSync();
    this.pushHud();
  }
  stopToMenu() {
    try { this.online?.leave?.(); } catch { /* best effort */ }
    this.mode = "menu"; this.phase = "menu"; this.paused = false; this.spectating = false; this.variant = "spike";
    this.clearInput();
    if (this.syncTimer) { clearInterval(this.syncTimer); this.syncTimer = null; }
    this.clearEntities();
    this.online = null;
    this.pushHud();
  }
  private disposeGroup(g: THREE.Object3D) {
    g.traverse((o) => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      const m = mesh.material as THREE.Material | THREE.Material[] | undefined;
      const kill = (x: THREE.Material) => { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); };
      if (Array.isArray(m)) m.forEach(kill); else if (m) kill(m);
    });
  }
  private clearEntities() {
    for (const b of this.bots) { this.scene.remove(b.group); this.disposeGroup(b.group); }
    this.bots = [];
    for (const r of this.remotes.values()) { this.scene.remove(r.group); this.disposeGroup(r.group); }
    this.remotes.clear();
    // CRITICAL: stale hit meshes from a previous match are invisible
    // shootable ghosts — always clear them with the entities.
    this.hitMeshes = [];
    if (this.spikeMesh) { this.scene.remove(this.spikeMesh); this.disposeGroup(this.spikeMesh); this.spikeMesh = null; this.spikeCore = null; }
    for (const sm of this.smokes) { this.scene.remove(sm.mesh); this.disposeGroup(sm.mesh); }
    this.smokes = [];
    for (const tr of this.tracers) { this.scene.remove(tr.line); tr.line.geometry.dispose(); }
    this.tracers = [];
    for (const pt of this.particles) { this.scene.remove(pt.pts); pt.pts.geometry.dispose(); }
    this.particles = [];
    this.syncFails = 0; this.syncInFlight = false;
  }
  private resetMatch(credits: number) {
    this.scoreAlpha = 0; this.scoreBravo = 0; this.round = 1;
    this.kills = 0; this.deaths = 0; this.credits = credits;
    this.owned = new Set<WeaponId>(["pistol"]); this.weapon = "pistol";
    this.shield = 0; this.ultKills = 0; this.matchOver = false; this.victory = false;
    this.killFeed = []; this.dashCharges = 2; this.dashReadyAt = 0; this.smokeReadyAt = 0;
    this.qCharges = this.kit().q.charges; this.eCharges = this.kit().e.charges;
    this.qReadyAt = 0; this.eReadyAt = 0;
    this.speedUntil = 0; this.invisUntil = 0; this.scanUntil = 0;
    for (const m of this.mines) this.scene.remove(m.mesh);
    this.mines = []; this.gunLevel = 0; this.foundCount = 0; this.hideRole = "";
    this.tutorialStep = 0; this.tutMoved = 0; this.tutLooked = 0; this.tutFlags.clear();
    this.ultUntil = 0; this.reloadingUntil = 0; this.drawUntil = 0; this.pitchDebt = 0;
    this.defuseProgress = 0; this.plantProgress = 0; this.clearInput();
    this.statHeadshots = 0; this.statShots = 0; this.statHits = 0;
    this.killerName = ""; this.killerWeapon = ""; this.deathAt = 0; this.wave = 0; this.zoneRadius = 60;
    for (const id of Object.keys(this.ammo) as WeaponId[]) {
      this.ammo[id] = { mag: id === "pistol" ? WEAPONS.pistol.mag : 0, reserve: id === "pistol" ? WEAPONS.pistol.reserve : 0 };
    }
  }

  private spawnBots() {
    // every bot gets a different character look + a stylish weapon skin
    const girls = CHARACTER_IDS.filter((id) => CHARACTERS[id].gender === "girl")
      .sort(() => Math.random() - 0.5);
    const boys = CHARACTER_IDS.filter((id) => CHARACTERS[id].gender === "boy")
      .sort(() => Math.random() - 0.5);
    const looks: CharacterId[] = [];
    while (girls.length || boys.length) {
      const g = girls.shift(); if (g) looks.push(g);
      const b = boys.shift(); if (b) looks.push(b);
    }
    if (Math.random() < 0.5) looks.reverse();
    const skinPool: SkinId[] = ["ember", "viper", "royale", "arctic", "void", "solar", "toxic", "amethyst", "crimson"];
    let lookIdx = 0;
    const mk = (name: string, team: Team, i: number): Bot => {
      const agent = looks[lookIdx % looks.length] ?? "vex";
      const skin = skinPool[(lookIdx * 3 + i) % skinPool.length] ?? "ember";
      lookIdx += 1;
      const c = this.makeCharacter(team, agent, name, team === this.myTeam, skin);
      this.scene.add(c.group);
      const bot: Bot = {
        name, team, agent, group: c.group, pos: new THREE.Vector3(), yaw: 0,
        health: 100, alive: true, kills: 0, deaths: 0, wp: 0, wpTimer: 0,
        shootCd: 0, react: 0, strafe: 1, strafeTimer: 0, burst: 0, burstPause: 0,
        lastFired: -99, speed: 4.4, legL: c.legL, legR: c.legR, walkPhase: 0,
        deathT: 0, hpBar: c.hpBar, hpBg: c.hpBg, targetName: "",
        path: [], pathIdx: 0, repathAt: 0, site: i % 2, idx: i,
        defusing: false, planting: false, plantT: 0, holdPos: null,
        armL: c.armL, armR: c.armR, flash: c.flash, flashAt: 0,
        gunMats: c.gunMats, skin, head: c.head, respawnAt: 0,
        blindUntil: 0, slowUntil: 0, revealUntil: 0,
        gun: c.gun, reloadUntil: 0, jumpT: 0, abilityAt: 0, gunLevel: 0, hidden: false,
      };
      c.head.userData.hit = { kind: "bot", bot, part: "head" };
      for (const part of [c.torso, c.vest, c.legL, c.legR]) part.userData.hit = { kind: "bot", bot, part: "body" };
      this.hitMeshes.push(c.head, c.torso, c.vest, c.legL, c.legR);
      return bot;
    };
    const solo = ["training", "zombie", "br", "gungame", "tutorial", "hideseek"].includes(this.variant);
    const allyNames = solo ? [] : ["Nova", "Blitz", "Echo"].slice(0, this.teamSize - 1);
    allyNames.forEach((n, i) => this.bots.push(mk(n, "alpha", i + 1)));
    const enemyCount = this.variant === "training" ? 4
      : this.variant === "tutorial" ? 2
      : this.variant === "hideseek" ? 5
      : this.variant === "gungame" ? 7
      : this.variant === "zombie" ? 14
      : this.variant === "br" ? 11 : this.teamSize;
    const namePool = [...BOT_NAMES, "Vortex", "Pixel", "Sakura", "Ren", "Hana", "Kai", "Mochi", "Yuki"];
    const enemyNames = namePool
      .filter((n) => !allyNames.includes(n))
      .sort(() => Math.random() - 0.5)
      .slice(0, enemyCount);
    enemyNames.forEach((n, i) => {
      const bot = mk(this.variant === "zombie" ? `Zombie ${i + 1}` : n, "bravo", i);
      if (this.variant === "zombie") { bot.alive = false; bot.group.visible = false; }
      this.bots.push(bot);
    });
  }

  private spawnPoint(team: Team, slot: number): THREE.Vector3 {
    const x = team === "alpha" ? -26 : 26;
    return new THREE.Vector3(x, 0, (slot - (this.teamSize - 1) / 2) * 4.5);
  }
  private playerSlot(): number {
    return Math.floor((this.teamSize - 1) / 2);
  }
  private respawnPlayer() {
    const slot = this.mode === "online" ? Math.floor(Math.random() * this.teamSize) : this.playerSlot();
    this.pos.copy(this.spawnPoint(this.myTeam, slot));
    this.vel.set(0, 0, 0);
    // camera looks along -Z rotated by yaw; alpha (west) faces +X, bravo faces -X
    this.yaw = this.myTeam === "alpha" ? -Math.PI / 2 : Math.PI / 2;
    this.pitch = 0; this.health = 100; this.alive = true; this.lastSelfHealth = 100;
    if (abilityOf(this.agent) === "armor") this.shield = Math.max(this.shield, 25);
  }

  private startRound(first = false) {
    this.phase = "buy"; this.phaseTimer = first ? 6 : 4.5;
    this.timer = 100; this.spikeState = "carried"; this.clearInput();
    this.plantProgress = 0; this.defuseProgress = 0;
    if (this.spikeMesh) { this.scene.remove(this.spikeMesh); this.spikeMesh = null; }
    this.respawnPlayer();
    // refill ammo for owned weapons
    for (const id of this.owned) this.ammo[id] = { mag: WEAPONS[id].mag, reserve: WEAPONS[id].reserve };
    const alphaSlots = Array.from({ length: this.teamSize }, (_, i) => i)
      .filter((i) => i !== this.playerSlot());
    let aIdx = 0, bSlot = 0;
    for (const bot of this.bots) {
      bot.health = 100; bot.alive = true; bot.deathT = 0;
      bot.group.rotation.set(0, 0, 0); bot.group.visible = true;
      const slot = bot.team === "alpha" ? (alphaSlots[aIdx++] ?? 0) : bSlot++;
      bot.pos.copy(this.spawnPoint(bot.team, slot));
      bot.yaw = bot.team === "alpha" ? -Math.PI / 2 : Math.PI / 2;
      bot.wp = this.nearestWaypoint(bot.pos);
      bot.react = 0; bot.burst = 0; bot.path = []; bot.pathIdx = 0; bot.repathAt = 0;
      bot.defusing = false; bot.planting = false; bot.plantT = 0; bot.holdPos = null;
      bot.site = (bot.idx + this.round) % 2;
      this.syncBotMesh(bot);
    }
    this.qCharges = this.kit().q.charges; this.eCharges = this.kit().e.charges;
    this.qReadyAt = 0; this.eReadyAt = 0;
    this.showBanner(first ? t("matchStart", { n: this.teamSize }) : t("roundN", { n: this.round }),
      t("buyPhaseSub", { n: Math.ceil(this.phaseTimer) }));
    this.sfx("round");
  }

  private showBanner(title: string, sub: string) {
    this.banner = title; this.bannerSub = sub;
    this.bannerUntil = performance.now() + 3400;
  }
  private addFeed(killer: string, victim: string, weapon: string, headshot: boolean, mine: boolean) {
    this.killFeed.unshift({ id: ++this.feedId, killer, victim, weapon, headshot, mine, at: performance.now() });
    this.killFeed = this.killFeed.slice(0, 6);
  }

  // ─── economy / weapons ────────────────────────────────────────────────────
  buy(id: WeaponId | "armor"): boolean {
    this.ensureAudio();
    if (id === "armor") {
      if (this.credits < 1000 || this.shield >= 50) return false;
      this.credits -= 1000; this.shield = 50; this.sfx("buy"); this.pushHud(); return true;
    }
    if (this.mode === "online" && this.onlinePreset === "pistol" && id !== "pistol") return false;
    if (this.mode === "online" && this.onlinePreset === "nosniper" && id === "sniper") return false;
    const def = WEAPONS[id];
    if (this.owned.has(id)) { this.switchWeapon(id); return true; }
    if (this.credits < def.price) return false;
    this.credits -= def.price;
    this.owned.add(id);
    this.ammo[id] = { mag: def.mag, reserve: def.reserve };
    this.switchWeapon(id);
    this.sfx("buy"); this.pushHud();
    return true;
  }
  switchWeapon(id: WeaponId) {
    if (!this.owned.has(id) || this.weapon === id) return;
    this.weapon = id; this.reloadingUntil = 0; this.viewKick = 0.12;
    this.drawUntil = performance.now() + 260; this.sfx("switch");
    this.pushHud();
  }
  cycleWeapon() {
    const list = (Object.keys(WEAPONS) as WeaponId[]).filter((w) => this.owned.has(w));
    const idx = list.indexOf(this.weapon);
    const next = list[(idx + 1) % list.length];
    if (next) this.switchWeapon(next);
  }
  reload() {
    const def = WEAPONS[this.weapon]; const a = this.ammo[this.weapon];
    if (a.mag >= def.mag || a.reserve <= 0 || performance.now() < this.reloadingUntil) return;
    if (this.variant === "tutorial") this.tutFlags.add("reload");
    this.reloadingUntil = performance.now() + def.reloadMs;
    this.sfx("reload"); this.pushHud();
  }

  // ─── abilities: unique Q + E + ultimate per character (see KITS) ─────────
  private kit() { return KITS[this.agent]; }
  useAbilityQ() { this.useAbilitySlot("q"); }
  useAbilityE() { this.useAbilitySlot("e"); }
  /** Back-compat aliases (old Q=smoke / E=dash buttons). */
  useSmoke() { this.useAbilityQ(); }
  useDash() { this.useAbilityE(); }
  private useAbilitySlot(slot: "q" | "e") {
    const now = performance.now();
    if (!this.alive || this.mode === "menu" || this.phase === "buy") return;
    const def = this.kit()[slot];
    const charges = slot === "q" ? this.qCharges : this.eCharges;
    const readyAt = slot === "q" ? this.qReadyAt : this.eReadyAt;
    if (charges <= 0 || now < readyAt) return;
    if (slot === "q") { this.qCharges -= 1; if (this.qCharges <= 0) this.qReadyAt = now + def.cooldown * 1000; }
    else { this.eCharges -= 1; if (this.eCharges <= 0) this.eReadyAt = now + def.cooldown * 1000; }
    this.applyAbility(def);
    if (this.variant === "tutorial" && this.tutorialStep === 5) this.tutFlags.add("ability");
    this.pushHud();
  }
  private enemiesNear(pos: THREE.Vector3, radius: number): Bot[] {
    return this.bots.filter((b) => b.alive && b.team !== this.myTeam
      && b.pos.distanceTo(pos) <= radius);
  }
  private applyAbility(def: AbilityDef) {
    const now = performance.now();
    const dir = this.lookDir();
    switch (def.kind) {
      case "dash": {
        const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
        const move = fwd.multiplyScalar(this.input.f - this.input.b - this.joyY)
          .add(right.multiplyScalar(this.input.r - this.input.l + this.joyX));
        if (move.lengthSq() < 0.01) move.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        move.normalize().multiplyScalar(def.power);
        this.vel.x += move.x; this.vel.z += move.z;
        this.burst(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), CHARACTERS[this.agent].color, 16, 3);
        this.sfx("dash"); break;
      }
      case "smoke": {
        const target = this.eyePos().add(dir.multiplyScalar(11));
        target.y = Math.max(1.6, Math.min(3, target.y));
        const count = Math.round(def.power);
        for (let i = 0; i < count; i++) {
          const mesh = new THREE.Mesh(
            new THREE.SphereGeometry(3.1, 20, 16),
            new THREE.MeshStandardMaterial({ color: 0x9aa7b8, transparent: true, opacity: 0.88, roughness: 1, depthWrite: false }),
          );
          mesh.position.copy(target).add(new THREE.Vector3(i * 3.4 - (count - 1) * 1.7, 0, 0));
          mesh.renderOrder = 5;
          this.scene.add(mesh);
          this.smokes.push({ mesh, until: now + 11000 });
        }
        this.sfx("smoke"); break;
      }
      case "shield": case "armor":
        this.shield = Math.min(75, this.shield + def.power);
        this.burst(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x00c4b3, 18, 2.4);
        this.sfx("shield"); break;
      case "heal": {
        this.health = Math.min(100, this.health + def.power);
        for (const b of this.bots) {
          if (b.alive && b.team === this.myTeam && b.pos.distanceTo(this.pos) < 12) {
            b.health = Math.min(100, b.health + def.power * 0.7);
          }
        }
        this.burst(this.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x3ddc84, 20, 2.2);
        this.sfx("heal"); break;
      }
      case "flash": {
        const target = this.eyePos().add(dir.multiplyScalar(12));
        this.burst(target, 0xfff2b0, 42, 6);
        for (const b of this.enemiesNear(target, 13)) {
          if (this.hasLOS(target, this.botEye(b))) b.blindUntil = now + def.power * 1000;
        }
        this.sfx("flash"); break;
      }
      case "shock": {
        this.burst(this.pos.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffb020, 40, 7);
        for (const b of this.enemiesNear(this.pos, 7.5)) {
          this.damageBot(b, def.power, this.playerName, def.name, false, true);
        }
        this.sfx("grenade"); break;
      }
      case "scan":
        this.scanUntil = now + def.power * 1000;
        for (const b of this.bots) if (b.team !== this.myTeam) b.revealUntil = this.scanUntil;
        this.sfx("scan"); break;
      case "slow": {
        const target = this.eyePos().add(dir.multiplyScalar(10));
        target.y = 0.4;
        const mesh = new THREE.Mesh(new THREE.CircleGeometry(5, 28),
          new THREE.MeshBasicMaterial({ color: 0xff7ab8, transparent: true, opacity: 0.32, depthWrite: false }));
        mesh.rotation.x = -Math.PI / 2; mesh.position.copy(target);
        this.scene.add(mesh);
        this.smokes.push({ mesh: mesh as unknown as THREE.Mesh, until: now + def.power * 1000 });
        for (const b of this.enemiesNear(target, 6)) b.slowUntil = now + def.power * 1000;
        this.sfx("smoke"); break;
      }
      case "speed":
        this.speedUntil = now + 4000; this.speedMult = def.power;
        this.sfx("dash"); break;
      case "grenade": {
        const target = this.eyePos().add(dir.multiplyScalar(13));
        target.y = Math.max(0.5, target.y - 1.5);
        this.burst(target, 0xffd23c, 52, 8);
        this.burst(target, 0xff7a3c, 36, 6);
        for (const b of this.enemiesNear(target, 5.5)) {
          const fall = 1 - b.pos.distanceTo(target) / 7;
          this.damageBot(b, Math.round(def.power * Math.max(0.35, fall)), this.playerName, def.name, false, true);
        }
        if (this.online) {
          for (const r of this.remotes.values()) {
            if (r.data.alive && r.data.team !== this.myTeam && r.pos.distanceTo(target) < 5.5) {
              void this.online.hit(r.data.id, 40, "rifle").catch(() => undefined);
            }
          }
        }
        this.sfx("grenade"); break;
      }
      case "teleport": {
        const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
        this.burst(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0x00b8ff, 22, 3);
        this.pos.add(fwd.multiplyScalar(def.power));
        this.collide(this.pos, 0.42);
        this.burst(this.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0x00b8ff, 22, 3);
        this.sfx("teleport"); break;
      }
      case "drain": {
        let healed = 0;
        for (const b of this.enemiesNear(this.pos, 9)) {
          this.damageBot(b, def.power, this.playerName, def.name, false, true);
          healed += 12;
          this.tracer(this.botEye(b), this.eyePos(), 0xb04aff);
        }
        if (healed) this.health = Math.min(100, this.health + Math.min(36, healed));
        this.sfx("ult"); break;
      }
      case "mine": {
        const pos = this.pos.clone().add(new THREE.Vector3(-Math.sin(this.yaw) * 1.6, 0, -Math.cos(this.yaw) * 1.6));
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.16, 12),
          new THREE.MeshStandardMaterial({ color: 0x241a36, emissive: 0xb04aff, emissiveIntensity: 0.8, roughness: 0.4 }));
        mesh.position.set(pos.x, 0.09, pos.z);
        this.scene.add(mesh);
        this.mines.push({ mesh, pos, until: now + 45000, power: def.power });
        this.sfx("plant"); break;
      }
    }
  }
  useUlt() {
    const now = performance.now();
    const ult = this.kit().ult;
    if (!this.alive || this.ultKills < ult.cost || now < this.ultUntil) return;
    this.ultKills = 0;
    this.ultUntil = now + Math.max(2500, ult.duration * 1000);
    const color = CHARACTERS[this.agent].color;
    this.burst(this.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), color, 46, 6);
    switch (ult.kind) {
      case "overdrive":
        this.health = Math.min(100, this.health + 35);
        this.speedUntil = this.ultUntil; this.speedMult = 1.35; break;
      case "phantom":
        this.invisUntil = this.ultUntil;
        this.speedUntil = this.ultUntil; this.speedMult = 1.3; break;
      case "aegis":
        this.shield = 75; this.health = Math.min(100, this.health + 50);
        for (const b of this.bots) if (b.alive && b.team === this.myTeam) b.health = Math.min(100, b.health + 40);
        break;
      case "rage":
        this.speedUntil = this.ultUntil; this.speedMult = 1.45;
        this.health = Math.min(100, this.health + 25); break;
      case "nova": {
        const target = this.eyePos().add(this.lookDir().multiplyScalar(11));
        this.burst(target, 0xff3d8a, 80, 10);
        for (const b of this.enemiesNear(target, 9)) {
          b.blindUntil = now + 3500;
          this.damageBot(b, 55, this.playerName, ult.name, false, true);
        }
        this.sfx("grenade"); break;
      }
      case "revive": {
        this.health = 100; this.shield = 50;
        let revived = 0;
        for (const b of this.bots) {
          if (!b.alive && b.team === this.myTeam && revived < 2 && this.variant === "spike") {
            b.alive = true; b.health = 70; b.deathT = 0;
            b.group.rotation.set(0, 0, 0); b.group.visible = true;
            b.pos.copy(this.pos).add(new THREE.Vector3(revived * 2 - 1, 0, 2));
            this.syncBotMesh(b); revived += 1;
          } else if (b.alive && b.team === this.myTeam) b.health = 100;
        }
        this.sfx("heal"); break;
      }
      case "storm":
        this.qCharges = this.kit().q.charges; this.eCharges = this.kit().e.charges;
        this.qReadyAt = 0; this.eReadyAt = 0;
        this.speedUntil = this.ultUntil; this.speedMult = 1.4; break;
      case "barrage": case "sunburst": {
        for (let i = 0; i < 5; i++) {
          const target = this.eyePos().add(this.lookDir().multiplyScalar(8 + i * 3.2));
          target.y = 0.6;
          setTimeout(() => {
            this.burst(target, 0xffd23c, 46, 8);
            for (const b of this.enemiesNear(target, 5)) {
              this.damageBot(b, 48, this.playerName, ult.name, false, true);
            }
            this.sfx("grenade");
          }, i * 220);
        }
        if (ult.kind === "sunburst") this.health = Math.min(100, this.health + 40);
        break;
      }
      case "frost":
        for (const b of this.bots) {
          if (b.alive && b.team !== this.myTeam) {
            b.slowUntil = now + ult.duration * 1000;
            b.blindUntil = now + 1200;
            this.damageBot(b, 18, this.playerName, ult.name, false, true);
          }
        }
        this.sfx("flash"); break;
      case "void":
        this.scanUntil = this.ultUntil;
        for (const b of this.bots) if (b.team !== this.myTeam) {
          b.revealUntil = this.ultUntil; b.slowUntil = now + 3000;
        }
        this.speedUntil = this.ultUntil; this.speedMult = 1.3;
        this.sfx("scan"); break;
      case "gravity": {
        for (const b of this.enemiesNear(this.pos, 14)) {
          const pull = this.pos.clone().sub(b.pos); pull.y = 0;
          b.pos.add(pull.normalize().multiplyScalar(4.5));
          this.collide(b.pos, 0.42);
          this.damageBot(b, 42, this.playerName, ult.name, false, true);
        }
        this.burst(this.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xb04aff, 70, 9);
        this.sfx("boom"); break;
      }
    }
    this.showBanner(ult.name, t("overdriveSub"));
    this.sfx("ult");
    if (this.variant === "tutorial" && this.tutorialStep === 6) this.tutFlags.add("ult");
    this.pushHud();
  }

  // ─── helpers ──────────────────────────────────────────────────────────────
  private eyePos(): THREE.Vector3 {
    return new THREE.Vector3(this.pos.x, this.pos.y + (this.crouch ? 1.08 : 1.62), this.pos.z);
  }
  private lookDir(): THREE.Vector3 {
    return new THREE.Vector3(
      -Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      -Math.cos(this.yaw) * Math.cos(this.pitch),
    ).normalize();
  }
  private nearestWaypoint(p: THREE.Vector3): number {
    let best = 0, bd = 1e9;
    this.map.waypoints.forEach(([x, z], i) => {
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }
  private groundHeightAt(x: number, z: number, feetY: number): number {
    let g = 0;
    for (const b of this.map.boxes) {
      if (Math.abs(x - b.x) <= b.w / 2 && Math.abs(z - b.z) <= b.d / 2) {
        if (b.h <= feetY + 0.62 && b.h > g) g = b.h;
      }
    }
    return g;
  }
  private collide(pos: THREE.Vector3, radius: number) {
    for (const b of this.map.boxes) {
      if (b.h <= pos.y + 0.62) continue; // can stand on it
      const dx = pos.x - Math.max(b.x - b.w / 2, Math.min(pos.x, b.x + b.w / 2));
      const dz = pos.z - Math.max(b.z - b.d / 2, Math.min(pos.z, b.z + b.d / 2));
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        if (d2 < 0.0001) { pos.x = b.x + (pos.x >= b.x ? b.w / 2 + radius : -b.w / 2 - radius); continue; }
        const d = Math.sqrt(d2);
        pos.x += (dx / d) * (radius - d);
        pos.z += (dz / d) * (radius - d);
      }
    }
    pos.x = Math.max(-30.4, Math.min(30.4, pos.x));
    pos.z = Math.max(-30.4, Math.min(30.4, pos.z));
  }
  private hasLOS(a: THREE.Vector3, b: THREE.Vector3): boolean {
    const dir = b.clone().sub(a);
    const dist = dir.length();
    const ray = new THREE.Raycaster(a, dir.normalize(), 0.1, dist - 0.3);
    const hits = ray.intersectObjects(this.colliders, false);
    if (hits.length > 0) return false;
    // smoke blocks vision
    for (const sm of this.smokes) {
      const c = sm.mesh.position;
      const toC = c.clone().sub(a);
      const t = Math.max(0, Math.min(dist, toC.dot(dir)));
      const closest = a.clone().add(dir.clone().multiplyScalar(t));
      if (closest.distanceTo(c) < 3.0) return false;
    }
    return true;
  }
  private tracer(from: THREE.Vector3, to: THREE.Vector3, color = 0xffd27a) {
    const geo = new THREE.BufferGeometry().setFromPoints([from, to]);
    const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.85 }));
    this.scene.add(line);
    this.tracers.push({ line, until: performance.now() + 70 });
  }
  private burst(at: THREE.Vector3, color: number, n = 14, speed = 3.2) {
    const positions = new Float32Array(n * 3);
    const vel = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      positions[i * 3] = at.x; positions[i * 3 + 1] = at.y; positions[i * 3 + 2] = at.z;
      vel[i * 3] = (Math.random() - 0.5) * speed;
      vel[i * 3 + 1] = Math.random() * speed * 0.8;
      vel[i * 3 + 2] = (Math.random() - 0.5) * speed;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const tex = canvasTexture((g, w, h) => {
      const grad = g.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
      grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
    }, 64, 64);
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({
      color, size: 0.14, map: tex, transparent: true, depthWrite: false,
    }));
    this.scene.add(pts);
    this.particles.push({ pts, vel, until: performance.now() + 550 });
  }

  // ─── shooting ─────────────────────────────────────────────────────────────
  private tryShoot(now: number) {
    if (!this.alive || this.phase !== "live" || this.paused) return;
    const def = WEAPONS[this.weapon];
    const fireBoost = now < this.ultUntil
      && ["overdrive", "rage", "storm"].includes(this.kit().ult.kind) ? 1.4 : 1;
    const interval = 60000 / (def.rpm * fireBoost);
    if (now - this.lastShot < interval || now < this.reloadingUntil || now < this.drawUntil) return;
    const a = this.ammo[this.weapon];
    if (a.mag <= 0) {
      this.sfx("dry"); this.lastShot = now;
      if (!def.auto) this.input.fire = false;
      this.reload();
      return;
    }
    this.lastShot = now;
    a.mag -= 1;
    this.statShots += 1;
    if (!def.auto) this.input.fire = false;
    this.firingSeq += 1;
    this.weaponSfx(this.weapon, this.att().silencer ? 22 : 0);
    this.viewKick = Math.min(0.16, this.viewKick + def.kick * 4);
    this.recoil = Math.min(0.09, this.recoil + def.kick * (this.att().grip ? 0.55 : 1));
    const climb = def.kick * 0.55;
    this.pitch = Math.min(1.45, this.pitch + climb);
    this.pitchDebt = Math.min(0.22, this.pitchDebt + climb * 0.55); // ~55% recovers
    this.lastShotPos = this.pos.clone(); this.lastShotAt = now;
    (this.muzzleFlash.material as THREE.MeshBasicMaterial).opacity = 0.95;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI;
    const eye = this.eyePos();
    this.muzzle.position.copy(eye).add(this.lookDir().multiplyScalar(0.8));
    this.muzzle.intensity = 14;

    const moving = Math.hypot(this.vel.x, this.vel.z) > 1.2;
    const spread = def.spread * (this.input.zoom ? 0.35 : 1) * (moving ? 1.9 : 1) * (this.crouch ? 0.7 : 1) * (this.att().grip ? 0.65 : 1);
    for (let p = 0; p < def.pellets; p++) {
      const dir = this.lookDir();
      if (this.aimAssist && p === 0) {
        // gentle magnetism toward the closest enemy near the crosshair
        let bestDot = 0.985; let bestDir: THREE.Vector3 | null = null;
        const considerAim = (pos: THREE.Vector3) => {
          const to = pos.clone().add(new THREE.Vector3(0, 1.35, 0)).sub(eye);
          const d = to.length();
          if (d < 3 || d > 55) return;
          const nd = to.normalize();
          const dot = nd.dot(dir);
          if (dot > bestDot) { bestDot = dot; bestDir = nd; }
        };
        for (const b of this.bots) if (b.alive && b.team !== this.myTeam) considerAim(b.pos);
        for (const r of this.remotes.values()) {
          if (r.data.alive && r.data.team !== this.myTeam) considerAim(r.pos);
        }
        if (bestDir) dir.lerp(bestDir, 0.55).normalize();
      }
      dir.x += (Math.random() - 0.5) * 2 * spread;
      dir.y += (Math.random() - 0.5) * 2 * spread;
      dir.z += (Math.random() - 0.5) * 2 * spread;
      dir.normalize();
      const ray = new THREE.Raycaster(eye, dir, 0.1, def.range);
      const targets = [...this.colliders, ...this.hitMeshes.filter((m) => {
        const hit = m.userData.hit as { kind: string; bot?: Bot; remote?: Remote } | undefined;
        if (hit?.kind === "bot") return hit.bot?.alive && hit.bot.team !== this.myTeam;
        if (hit?.kind === "remote") return hit.remote?.data.alive && hit.remote.data.team !== this.myTeam;
        return false;
      })];
      const hits = ray.intersectObjects(targets, false);
      const first = hits[0];
      const end = first ? first.point : eye.clone().add(dir.multiplyScalar(def.range));
      const muzzleWorld = new THREE.Vector3();
      this.muzzleFlash.getWorldPosition(muzzleWorld);
      this.tracer(muzzleWorld, end);
      if (!first) continue;
      const hit = first.object.userData.hit as
        | { kind: "bot"; bot: Bot; part: string }
        | { kind: "remote"; remote: Remote; part: string }
        | undefined;
      if (!hit) {
        this.burst(first.point, this.map.theme.props === "snow" ? 0xe8f2fa : 0xcbb98a, 9, 2.3);
        if (first.face) {
          const decal = new THREE.Mesh(new THREE.CircleGeometry(0.055, 10),
            new THREE.MeshBasicMaterial({ color: 0x14181f, transparent: true, opacity: 0.75, depthWrite: false }));
          const n = first.face.normal.clone().transformDirection(first.object.matrixWorld);
          decal.position.copy(first.point).add(n.clone().multiplyScalar(0.012));
          decal.lookAt(first.point.clone().add(n));
          this.scene.add(decal);
          this.decals.push({ mesh: decal, until: now + 9000 });
          if (this.decals.length > 90) {
            const old = this.decals.shift();
            if (old) { this.scene.remove(old.mesh); old.mesh.geometry.dispose(); }
          }
        }
        continue;
      }
      const headshot = hit.part === "head";
      this.statHits += 1;
      if (headshot) this.statHeadshots += 1;
      const dist = eye.distanceTo(first.point);
      let dmg = def.damage * (headshot ? def.headMult : 1);
      if (this.weapon === "shotgun") dmg *= Math.max(0.25, 1 - dist / 34);
      if (this.weapon === "smg" && dist > 26) dmg *= 0.65;
      dmg = Math.round(dmg);
      this.hitmarkAt = now; this.hitmarkKill = false;
      this.sfx(headshot ? "headshot" : "hit");
      this.burst(first.point, 0xff4655, headshot ? 20 : 12, 3.6);
      if (hit.kind === "bot") {
        this.damageBot(hit.bot, dmg, this.playerName, def.name, headshot, true);
      } else if (this.online) {
        const targetId = hit.remote.data.id;
        const targetName = hit.remote.data.name;
        void this.online.hit(targetId, dmg, def.id).then((res) => {
          if (res.killed) {
            this.hitmarkAt = performance.now(); this.hitmarkKill = true;
            this.sfx("kill");
            this.credits += 300; this.ultKills = Math.min(this.kit().ult.cost, this.ultKills + 1);
            this.addFeed(this.playerName, targetName, def.name, headshot, true);
            this.pushHud();
          }
        }).catch(() => undefined);
      }
    }
    // eject a brass casing
    {
      const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.045, 6),
        new THREE.MeshStandardMaterial({ color: 0xc9a24a, metalness: 0.85, roughness: 0.3 }));
      const eye2 = this.eyePos();
      const right2 = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      casing.position.copy(eye2).add(right2.clone().multiplyScalar(0.24)).add(new THREE.Vector3(0, -0.14, 0));
      this.scene.add(casing);
      this.casings.push({
        mesh: casing,
        vel: right2.multiplyScalar(1.5 + Math.random() * 0.7).add(new THREE.Vector3(0, 1.9, 0)),
        rot: new THREE.Vector3(Math.random() * 14, Math.random() * 14, 0),
        until: now + 1400,
      });
    }
    if (a.mag === 0) setTimeout(() => this.reload(), 260);
    this.pushHud();
  }

  private damageBot(bot: Bot, dmg: number, killer: string, weapon: string, headshot: boolean, mine: boolean) {
    if (!bot.alive) return;
    bot.health -= dmg;
    if (bot.health > 0) return;
    bot.health = 0; bot.alive = false; bot.deaths += 1; bot.deathT = 0.0001;
    const killerBot = this.bots.find((b) => b.name === killer);
    if (killerBot) killerBot.kills += 1;
    this.addFeed(killer, bot.name, weapon, headshot, mine);
    this.burst(bot.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xff4655, 26, 4.5);
    if (mine) {
      this.kills += 1; this.credits += 200;
      this.ultKills = Math.min(this.kit().ult.cost, this.ultKills + 1);
      this.hitmarkKill = true; this.hitmarkAt = performance.now();
      this.sfx("kill");
    }
    const respawnVariants = ["deathmatch", "training", "tdm", "gungame", "sniper", "tutorial"];
    if (respawnVariants.includes(this.variant)) {
      bot.respawnAt = performance.now() + (this.variant === "training" || this.variant === "tutorial" ? 1200 : 2500);
    }
    if (this.variant === "tutorial" && mine) this.tutFlags.add("shot");
    if (this.variant === "hideseek" && this.hideRole === "seeker" && mine) {
      this.foundCount += 1;
      this.sfx("caught");
      this.showBanner(t("caught"), `${this.foundCount}/${this.bots.length}`);
      if (this.foundCount >= this.bots.length) {
        this.endVariantMatch(true, t("victory"), t("hideSeekSub"));
      }
    }
    if (this.variant === "gungame") {
      // killer climbs the weapon ladder; finishing it wins the match
      if (mine) {
        this.gunLevel += 1;
        if (this.gunLevel >= Engine.GUN_LADDER.length) {
          this.endVariantMatch(true, t("victory"), t("gunGameSub"));
        } else {
          const next = Engine.GUN_LADDER[this.gunLevel] ?? "pistol";
          this.owned = new Set<WeaponId>([next]);
          this.weapon = next;
          this.ammo[next] = { mag: WEAPONS[next].mag, reserve: 999 };
          this.showBanner(t("gunLevel", { n: this.gunLevel + 1 }), WEAPONS[next].name);
          this.sfx("buy");
        }
      } else if (killerBot) {
        killerBot.gunLevel += 1;
        if (killerBot.gunLevel >= Engine.GUN_LADDER.length) {
          this.endVariantMatch(false, t("defeat"), `${killerBot.name} 🏆`);
        }
      }
      this.scoreAlpha = this.gunLevel;
      this.scoreBravo = Math.max(0, ...this.bots.map((b) => b.gunLevel));
    }
    if (["deathmatch", "tdm", "sniper"].includes(this.variant)) {
      const target = this.variant === "tdm" ? 30 : this.variant === "sniper" ? 15 : 20;
      this.scoreAlpha = this.kills + this.bots.filter((b) => b.team === "alpha").reduce((x, b) => x + b.kills, 0);
      this.scoreBravo = this.bots.filter((b) => b.team === "bravo").reduce((x, b) => x + b.kills, 0);
      if (this.scoreAlpha >= target || this.scoreBravo >= target) {
        this.endVariantMatch(this.scoreAlpha >= target, this.scoreAlpha >= target ? t("victory") : t("defeat"),
          t("finalScore", { a: this.scoreAlpha, b: this.scoreBravo }));
      }
    }
    if (this.variant === "zombie" && this.bots.every((b) => !b.alive)) {
      if (this.wave >= 10) {
        this.endVariantMatch(true, t("victory"), t("zombieWinSub"));
      } else {
        this.scoreAlpha = this.wave;
        setTimeout(() => { if (this.mode === "offline" && this.variant === "zombie" && !this.matchOver) this.nextWave(); }, 1600);
      }
    }
    if (this.variant === "br" && this.alive && this.bots.every((b) => !b.alive)) {
      this.endVariantMatch(true, t("victory"), t("brWinSub"));
    }
    this.checkRoundEnd();
    this.pushHud();
  }

  private damagePlayer(dmg: number, killer: string, weapon: string, fromPos?: THREE.Vector3) {
    if (!this.alive || this.phase !== "live") return;
    let remaining = dmg;
    if (this.shield > 0) {
      const absorbed = Math.min(this.shield, Math.ceil(dmg * 0.66));
      this.shield -= absorbed; remaining = dmg - absorbed;
    }
    this.health -= remaining;
    this.damageFlashAt = performance.now();
    if (fromPos) {
      const yawTo = Math.atan2(-(fromPos.x - this.pos.x), -(fromPos.z - this.pos.z));
      let rel = yawTo - this.yaw;
      while (rel > Math.PI) rel -= Math.PI * 2;
      while (rel < -Math.PI) rel += Math.PI * 2;
      this.damageDirAngle = rel; this.damageDirAt = performance.now();
    }
    this.sfx("hurt");
    if (this.health <= 0) {
      this.health = 0; this.alive = false; this.deaths += 1;
      this.killerName = killer; this.killerWeapon = weapon; this.deathAt = performance.now();
      const killerBot = this.bots.find((b) => b.name === killer);
      if (killerBot) killerBot.kills += 1;
      this.addFeed(killer, this.playerName, weapon, false, false);
      if (this.mode === "offline") {
        if (["deathmatch", "tdm", "gungame", "sniper"].includes(this.variant)) {
          // gun game: killer bot climbs too
          if (this.variant === "gungame" && killerBot) {
            killerBot.gunLevel += 1;
            if (killerBot.gunLevel >= Engine.GUN_LADDER.length) {
              this.endVariantMatch(false, t("defeat"), `${killerBot.name} 🏆`);
            }
          }
          this.respawnAt = performance.now() + 2000;
          this.showBanner(t("eliminated"), t("respawnSub"));
        } else if (this.variant === "zombie") {
          this.endVariantMatch(false, t("defeat"), t("zombieLoseSub", { n: this.wave }));
        } else if (this.variant === "br") {
          const left = this.bots.filter((b) => b.alive).length + 1;
          this.endVariantMatch(false, t("defeat"), t("brLoseSub", { n: left }));
        } else if (this.variant === "training" || this.variant === "tutorial") {
          this.respawnAt = performance.now() + 1000;
        } else {
          this.showBanner(t("eliminated"), t("eliminatedSub"));
          this.checkRoundEnd();
        }
      }
    }
    this.pushHud();
  }

  // ─── rounds / spike ───────────────────────────────────────────────────────
  private checkRoundEnd() {
    if (this.mode !== "offline" || this.phase !== "live" || this.variant !== "spike") return;
    const alphaAlive = (this.alive ? 1 : 0) + this.bots.filter((b) => b.team === "alpha" && b.alive).length;
    const bravoAlive = this.bots.filter((b) => b.team === "bravo" && b.alive).length;
    if (bravoAlive === 0) this.endRound("alpha", t("reasonWipe"));
    else if (alphaAlive === 0 && this.spikeState !== "planted") this.endRound("bravo", t("reasonTeamWipe"));
  }
  private endRound(winner: Team, reason: string) {
    if (this.phase !== "live") return;
    this.phase = "roundEnd"; this.phaseTimer = 4.2;
    if (winner === "alpha") { this.scoreAlpha += 1; this.credits += 2500; }
    else { this.scoreBravo += 1; this.credits += 1500; }
    this.credits = Math.min(9000, this.credits);
    const won = winner === this.myTeam;
    this.showBanner(won ? t("roundWon") : t("roundLost"), reason);
    this.sfx(won ? "win" : "lose");
    this.sfx("round");
    this.pushHud();
  }
  private plantSpike(at?: THREE.Vector3, planter?: string) {
    this.spikeState = "planted"; this.spikeTimer = 35; this.plantProgress = 0; this.defuseProgress = 0;
    this.spikePos.copy(at ?? this.pos);
    if (!planter) this.credits += 300;
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.5, 10),
      new THREE.MeshStandardMaterial({ color: 0x1c222b, roughness: 0.4, metalness: 0.6 }));
    base.position.y = 0.25;
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.26),
      new THREE.MeshStandardMaterial({ color: 0xff4655, emissive: 0xff4655, emissiveIntensity: 1.6 }));
    core.position.y = 0.78; core.name = "spikeCore"; this.spikeCore = core;
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 14, 8),
      new THREE.MeshBasicMaterial({ color: 0xff4655, transparent: true, opacity: 0.35, depthWrite: false }));
    beam.position.y = 7;
    g.add(base, core, beam);
    g.position.copy(this.spikePos);
    this.scene.add(g); this.spikeMesh = g;
    if (planter) this.showBanner(t("allyPlanted", { name: planter }), t("allyPlantedSub"));
    else this.showBanner(t("spikePlanted"), t("spikePlantedSub"));
    this.sfx("plant");
    this.pushHud();
  }

  // ─── bots AI ──────────────────────────────────────────────────────────────
  private syncBotMesh(bot: Bot) {
    bot.group.position.copy(bot.pos);
    bot.group.rotation.y = bot.yaw + Math.PI;
    const frac = Math.max(0, bot.health / 100);
    bot.hpBar.scale.x = Math.max(0.001, frac);
    (bot.hpBar.material as THREE.SpriteMaterial).color.setHex(frac > 0.5 ? 0x3ddc84 : frac > 0.25 ? 0xffb020 : 0xff4655);
    bot.hpBar.visible = bot.alive; bot.hpBg.visible = bot.alive;
  }
  private botEye(bot: Bot) { return bot.pos.clone().add(new THREE.Vector3(0, 1.62, 0)); }

  private segBlocked(x1: number, z1: number, x2: number, z2: number): boolean {
    const dist = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(2, Math.ceil(dist / 0.7));
    for (let i = 1; i < steps; i++) {
      const x = x1 + ((x2 - x1) * i) / steps, z = z1 + ((z2 - z1) * i) / steps;
      for (const b of this.map.boxes) {
        if (b.h < 1.05) continue;
        if (Math.abs(x - b.x) <= b.w / 2 + 0.45 && Math.abs(z - b.z) <= b.d / 2 + 0.45) return true;
      }
    }
    return false;
  }
  private wpGraph: number[][] | null = null;
  private graph(): number[][] {
    if (this.wpGraph) return this.wpGraph;
    this.wpGraph = this.map.waypoints.map(([x, z], i) => {
      const edges: number[] = [];
      this.map.waypoints.forEach(([ox, oz], j) => {
        if (i === j) return;
        const d = Math.hypot(ox - x, oz - z);
        if (d < 25 && !this.segBlocked(x, z, ox, oz)) edges.push(j);
      });
      return edges;
    });
    return this.wpGraph;
  }
  private pathTo(from: THREE.Vector3, goal: THREE.Vector3): number[] {
    const start = this.nearestWaypoint(from);
    const end = this.nearestWaypoint(goal);
    if (start === end) return [end];
    const g = this.graph();
    const prev = new Map<number, number>([[start, -1]]);
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift() as number;
      if (cur === end) break;
      for (const nxt of g[cur] ?? []) {
        if (!prev.has(nxt)) { prev.set(nxt, cur); queue.push(nxt); }
      }
    }
    if (!prev.has(end)) return [end];
    const path: number[] = [];
    let cur = end;
    while (cur !== -1) { path.unshift(cur); cur = prev.get(cur) ?? -1; }
    return path;
  }
  /** Direction for a bot to reach goal, routing around walls via waypoints. */
  private navDir(bot: Bot, goal: THREE.Vector3, now: number): THREE.Vector3 {
    const direct = goal.clone().sub(bot.pos); direct.y = 0;
    if (direct.length() < 2.4 || !this.segBlocked(bot.pos.x, bot.pos.z, goal.x, goal.z)) {
      bot.path = []; return direct.normalize();
    }
    if (now > bot.repathAt || bot.pathIdx >= bot.path.length) {
      bot.path = this.pathTo(bot.pos, goal);
      bot.pathIdx = 0; bot.repathAt = now + 2600;
      // skip waypoints already behind us
      while (bot.pathIdx < bot.path.length - 1) {
        const wp = this.map.waypoints[bot.path[bot.pathIdx] ?? 0] ?? [0, 0];
        if (Math.hypot(wp[0] - bot.pos.x, wp[1] - bot.pos.z) > 2.0) break;
        bot.pathIdx += 1;
      }
    }
    const wp = this.map.waypoints[bot.path[bot.pathIdx] ?? 0];
    if (!wp) return direct.normalize();
    const toWp = new THREE.Vector3(wp[0] - bot.pos.x, 0, wp[1] - bot.pos.z);
    if (toWp.length() < 1.7 && bot.pathIdx < bot.path.length - 1) bot.pathIdx += 1;
    return toWp.normalize();
  }

  private updateBot(bot: Bot, dt: number, now: number) {
    if (!bot.alive) {
      if (bot.deathT > 0 && bot.deathT < 1) {
        bot.deathT = Math.min(1, bot.deathT + dt * 2.4);
        bot.group.rotation.x = -Math.PI / 2 * bot.deathT;
        bot.group.position.y = 0.25 * bot.deathT;
      }
      return;
    }
    if (this.phase === "buy") { this.syncBotMesh(bot); return; }
    if (this.variant === "training" || this.variant === "tutorial") {
      bot.walkPhase += dt * 1.2; // idle sway
      bot.armL.rotation.x = Math.sin(bot.walkPhase) * 0.06;
      bot.armR.rotation.x = -Math.sin(bot.walkPhase) * 0.06;
      this.syncBotMesh(bot); return;
    }
    const diff = { easy: { react: 0.95, acc: 0.14, dmg: 6, burst: 3, speed: 3.6 },
                   medium: { react: 0.55, acc: 0.3, dmg: 10, burst: 5, speed: 4.4 },
                   hard: { react: 0.3, acc: 0.46, dmg: 13, burst: 7, speed: 4.9 },
                   pro: { react: 0.16, acc: 0.6, dmg: 15, burst: 9, speed: 5.4 } }[this.difficulty];
    if (this.variant !== "zombie") bot.speed = diff.speed;
    const blinded = now < bot.blindUntil;
    const slowed = now < bot.slowUntil;
    // Hide & Seek behaviour: hiders stay crouched (flee if seeker close),
    // seekers hunt without shooting — catch by touch.
    if (this.variant === "hideseek") {
      const playerSeeker = this.hideRole === "seeker";
      if (bot.hidden) {
        const threat = playerSeeker ? this.pos : null;
        if (threat && bot.pos.distanceTo(threat) < 7 && this.hasLOS(this.botEye(bot), this.eyePos())) {
          const away = bot.pos.clone().sub(threat); away.y = 0;
          bot.pos.add(away.normalize().multiplyScalar(bot.speed * 0.85 * dt));
          bot.yaw = Math.atan2(-away.x, -away.z);
          bot.walkPhase += dt * 10;
          this.collide(bot.pos, 0.42);
        }
        bot.legL.rotation.x = -0.9; bot.legR.rotation.x = -0.9; // crouch pose
        this.syncBotMesh(bot);
        bot.hpBar.visible = false; bot.hpBg.visible = false;
        return;
      }
      // seeker bot hunts the player (and fellow hiders are just scenery)
      const goal = this.pos;
      const dir = this.navDir(bot, goal, now);
      bot.yaw = Math.atan2(-dir.x, -dir.z);
      bot.pos.add(dir.multiplyScalar(bot.speed * (slowed ? 0.45 : 1.05) * dt));
      bot.walkPhase += dt * 10;
      bot.legL.rotation.x = Math.sin(bot.walkPhase) * 0.7;
      bot.legR.rotation.x = -Math.sin(bot.walkPhase) * 0.7;
      this.collide(bot.pos, 0.42);
      this.syncBotMesh(bot);
      return;
    }

    // find visible enemy (player or opposing bot)
    type Target = { pos: THREE.Vector3; eye: THREE.Vector3; name: string; isPlayer: boolean; bot?: Bot };
    let target: Target | null = null; let bestDist = 46;
    const consider = (pos: THREE.Vector3, name: string, isPlayer: boolean, tb?: Bot) => {
      const eye = pos.clone().add(new THREE.Vector3(0, 1.45, 0));
      const dist = bot.pos.distanceTo(pos);
      if (dist < bestDist && this.hasLOS(this.botEye(bot), eye)) {
        // FOV check unless very close
        const toT = pos.clone().sub(bot.pos).normalize();
        const facing = new THREE.Vector3(-Math.sin(bot.yaw), 0, -Math.cos(bot.yaw));
        if (dist < 7 || facing.dot(toT) > 0.05) {
          target = { pos, eye, name, isPlayer, bot: tb }; bestDist = dist;
        }
      }
    };
    const ffa = this.variant === "br" || this.variant === "gungame";
    if (!blinded && (bot.team !== this.myTeam || ffa) && this.alive && now >= this.invisUntil) {
      consider(this.pos, this.playerName, true);
    }
    for (const other of this.bots) {
      if (!blinded && other !== bot && other.alive && (other.team !== bot.team || ffa) && this.variant !== "zombie") {
        consider(other.pos, other.name, false, other);
      }
    }
    // zombies always hunt the player, even without line of sight
    if (this.variant === "zombie" && this.alive && !target) {
      target = { pos: this.pos, eye: this.pos.clone().add(new THREE.Vector3(0, 1.45, 0)), name: this.playerName, isPlayer: true };
      bestDist = bot.pos.distanceTo(this.pos);
    }

    let moveDir = new THREE.Vector3();
    if (target) {
      const t: Target = target;
      const desiredYaw = Math.atan2(-(t.pos.x - bot.pos.x), -(t.pos.z - bot.pos.z));
      let dy = desiredYaw - bot.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      bot.yaw += dy * Math.min(1, dt * 7);
      bot.react += dt;
      // strafe + keep range
      bot.strafeTimer -= dt;
      if (bot.strafeTimer <= 0) { bot.strafe = Math.random() < 0.5 ? -1 : 1; bot.strafeTimer = 0.7 + Math.random() * 0.9; }
      const right = new THREE.Vector3(Math.cos(bot.yaw), 0, -Math.sin(bot.yaw));
      if (this.variant === "zombie") {
        if (bestDist > 1.7) moveDir.add(new THREE.Vector3(-Math.sin(bot.yaw), 0, -Math.cos(bot.yaw)));
        bot.shootCd -= dt;
        if (bestDist <= 2.1 && bot.shootCd <= 0) {
          bot.shootCd = 0.85;
          this.damagePlayer(11 + this.wave, bot.name, "🧟", bot.pos);
        }
      } else {
        moveDir.add(right.multiplyScalar(bot.strafe * 0.75));
        if (bestDist > 20) moveDir.add(new THREE.Vector3(-Math.sin(bot.yaw), 0, -Math.cos(bot.yaw)).multiplyScalar(0.8));
        else if (bestDist < 7) moveDir.add(new THREE.Vector3(Math.sin(bot.yaw), 0, Math.cos(bot.yaw)).multiplyScalar(0.6));
      }

      // shooting
      bot.shootCd -= dt;
      if (this.variant === "zombie") { /* melee only */ }
      else
      if (bot.react > diff.react && bot.shootCd <= 0) {
        if (bot.burstPause > 0) { bot.burstPause -= dt; }
        else {
          bot.shootCd = this.variant === "sniper" ? 1.5 : 0.115;
          if (bot.burst === 0 && Math.random() < 0.3) bot.reloadUntil = now + 1100;
          bot.burst += 1;
          bot.lastFired = now / 1000; bot.flashAt = now;
          const from = this.botEye(bot).add(new THREE.Vector3(Math.cos(bot.yaw) * 0.25, -0.15, -Math.sin(bot.yaw) * 0.25));
          const aimErr = (1 - diff.acc) * 0.09 * (bestDist / 22);
          const aim = t.eye.clone().add(new THREE.Vector3(
            (Math.random() - 0.5) * aimErr * bestDist,
            (Math.random() - 0.5) * aimErr * bestDist * 0.7,
            (Math.random() - 0.5) * aimErr * bestDist,
          ));
          const hitChance = diff.acc * (bestDist < 10 ? 1.35 : bestDist > 30 ? 0.55 : 1);
          const willHit = Math.random() < hitChance;
          this.tracer(from, willHit ? t.eye : aim, bot.team === "alpha" ? 0x7fe7dc : 0xff8a94);
          this.weaponSfx(this.variant === "sniper" ? "sniper" : "rifle", bot.pos.distanceTo(this.pos));
          if (willHit) {
            const dmg = this.variant === "sniper"
              ? Math.round(70 + Math.random() * 50)
              : Math.round(diff.dmg * (0.75 + Math.random() * 0.6));
            const wname = this.variant === "sniper" ? "LONGSHOT"
              : this.variant === "gungame" ? (WEAPONS[Engine.GUN_LADDER[bot.gunLevel] ?? "pistol"]?.name ?? "VK-7 RIFLE")
              : "VK-7 RIFLE";
            if (t.isPlayer) this.damagePlayer(dmg, bot.name, wname, bot.pos);
            else if (t.bot) this.damageBot(t.bot, dmg, bot.name, wname, false, false);
          }
          if (bot.burst >= diff.burst) { bot.burst = 0; bot.burstPause = 0.55 + Math.random() * 0.5; }
        }
      }
    } else {
      bot.react = 0; bot.burst = 0;
      // objective movement — attack/defend sites, plant, defuse, investigate shots
      bot.defusing = false; bot.planting = false;
      const site = this.map.sites[bot.site] ?? this.map.sites[0] as (typeof SITES)[number];
      let goal: THREE.Vector3 | null = null;
      let holdRadius = 0;
      if (["deathmatch", "tdm", "sniper", "gungame"].includes(this.variant)) {
        goal = this.variant === "gungame"
          ? (this.bots.find((b) => b !== bot && b.alive)?.pos.clone() ?? this.pos.clone())
          : bot.team === "bravo" ? this.pos.clone()
          : (this.bots.find((b) => b.team === "bravo" && b.alive)?.pos.clone() ?? new THREE.Vector3(0, 0, 0));
        holdRadius = this.variant === "sniper" ? 14 : 4;
      } else if (this.variant === "br") {
        const wp = this.map.waypoints[(bot.idx * 5 + Math.floor(now / 9000)) % this.map.waypoints.length] ?? [0, 0];
        const r = Math.hypot(wp[0], wp[1]);
        const lim = Math.max(4, this.zoneRadius - 3);
        goal = r > lim
          ? new THREE.Vector3(wp[0] * lim / r, 0, wp[1] * lim / r)
          : new THREE.Vector3(wp[0], 0, wp[1]);
        holdRadius = 2;
      } else if (this.spikeState === "planted") {
        if (bot.team === "bravo") {
          goal = this.spikePos.clone();
          if (bot.pos.distanceTo(this.spikePos) < 2.3 && this.phase === "live") {
            bot.defusing = true; goal = null; // stand still and defuse
          }
        } else {
          const ang = (bot.idx / Math.max(1, this.teamSize)) * Math.PI * 2 + 0.6;
          goal = this.spikePos.clone().add(new THREE.Vector3(Math.cos(ang) * 6.5, 0, Math.sin(ang) * 6.5));
          holdRadius = 1.6;
        }
      } else if (bot.team === "alpha" && !this.alive && this.spikeState === "carried") {
        // Player is down: nearest ally takes over spike duty so the round
        // never stalls spectating until the timer dies.
        const allies = this.bots.filter((b) => b.team === "alpha" && b.alive);
        const carrier = allies.sort((a, b) =>
          Math.hypot(a.pos.x - site.x, a.pos.z - site.z) - Math.hypot(b.pos.x - site.x, b.pos.z - site.z))[0];
        if (carrier === bot) {
          goal = new THREE.Vector3(site.x, 0, site.z);
          if (Math.hypot(bot.pos.x - site.x, bot.pos.z - site.z) < site.r - 1 && this.phase === "live") {
            bot.planting = true; goal = null;
            bot.plantT += dt;
            if (bot.plantT >= 3.5) { bot.plantT = 0; this.plantSpike(bot.pos.clone(), bot.name); }
          }
        } else {
          goal = new THREE.Vector3(site.x, 0, site.z); holdRadius = 5;
        }
      } else if (
        bot.team === "bravo" && this.lastShotPos && now - this.lastShotAt < 4200 &&
        bot.pos.distanceTo(this.lastShotPos) < 30
      ) {
        goal = this.lastShotPos.clone(); holdRadius = 3; // heard gunfire — investigate
      } else {
        // alpha pushes its site, bravo holds its site
        goal = new THREE.Vector3(site.x, 0, site.z);
        holdRadius = bot.team === "bravo" ? 6.5 : 4.5;
      }
      if (goal) {
        const distGoal = Math.hypot(goal.x - bot.pos.x, goal.z - bot.pos.z);
        if (distGoal > holdRadius) {
          moveDir = this.navDir(bot, goal, now);
          const desiredYaw = Math.atan2(-moveDir.x, -moveDir.z);
          let dy = desiredYaw - bot.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          bot.yaw += dy * Math.min(1, dt * 5);
        } else {
          // holding: slow scan toward likely entry
          bot.yaw += Math.sin(now / 1400 + bot.idx * 2.1) * dt * 0.55;
        }
      }
    }
    // bots use their character ability now and then (dash / heal / smoke)
    if (target && now > bot.abilityAt && this.variant !== "zombie") {
      bot.abilityAt = now + 9000 + Math.random() * 9000;
      const kind = KITS[bot.agent].q.kind;
      if (kind === "dash" || kind === "teleport" || kind === "speed") {
        const side = new THREE.Vector3(Math.cos(bot.yaw), 0, -Math.sin(bot.yaw))
          .multiplyScalar((Math.random() < 0.5 ? -1 : 1) * 3.2);
        bot.pos.add(side); this.collide(bot.pos, 0.42); bot.jumpT = 0.45;
        this.burst(bot.pos.clone().add(new THREE.Vector3(0, 1, 0)), CHARACTERS[bot.agent].color, 12, 2.6);
      } else if ((kind === "heal" || kind === "shield") && bot.health < 55) {
        bot.health = Math.min(100, bot.health + 35);
        this.burst(bot.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x3ddc84, 14, 2.2);
      } else if (kind === "smoke" || kind === "flash" || kind === "slow") {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(2.8, 16, 12),
          new THREE.MeshStandardMaterial({ color: 0x9aa7b8, transparent: true, opacity: 0.85, roughness: 1, depthWrite: false }));
        mesh.position.copy(bot.pos).add(new THREE.Vector3(0, 1.6, 0));
        mesh.renderOrder = 5;
        this.scene.add(mesh);
        this.smokes.push({ mesh, until: now + 7000 });
      }
    }
    if (moveDir.lengthSq() > 0.01) {
      moveDir.normalize();
      const sp = bot.speed * (target ? 0.72 : 1) * (slowed ? 0.45 : 1);
      bot.pos.add(moveDir.multiplyScalar(sp * dt));
      bot.walkPhase += dt * (target ? 11 : 9);
      // occasional hop while strafing in a fight (hard/pro)
      if (target && bot.jumpT <= 0 && Math.random() < dt * (this.difficulty === "pro" ? 0.5 : 0.18)) {
        bot.jumpT = 0.5;
      }
    }
    if (bot.jumpT > 0) bot.jumpT = Math.max(0, bot.jumpT - dt);
    for (const other of this.bots) {
      if (other === bot || !other.alive) continue;
      const dx = bot.pos.x - other.pos.x, dz = bot.pos.z - other.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < 0.95) { bot.pos.x += (dx / d) * (0.95 - d) * 0.5; bot.pos.z += (dz / d) * (0.95 - d) * 0.5; }
    }
    bot.pos.y = this.groundHeightAt(bot.pos.x, bot.pos.z, bot.pos.y + 0.1)
      + (bot.jumpT > 0 ? Math.sin((0.5 - bot.jumpT) / 0.5 * Math.PI) * 0.55 : 0);
    this.collide(bot.pos, 0.42);
    const runAmp = target ? 0.8 : 0.65;
    bot.legL.rotation.x = bot.jumpT > 0 ? -0.7 : Math.sin(bot.walkPhase) * runAmp;
    bot.legR.rotation.x = bot.jumpT > 0 ? 0.45 : -Math.sin(bot.walkPhase) * runAmp;
    const aiming = !!target;
    const reloading = now < bot.reloadUntil;
    bot.armL.rotation.x = reloading ? -0.9 : aiming ? 0 : Math.sin(bot.walkPhase) * 0.14;
    bot.armR.rotation.x = reloading ? 0.35 : aiming ? 0 : -Math.sin(bot.walkPhase) * 0.14;
    bot.gun.rotation.x = reloading ? Math.sin(now / 130) * 0.35 - 0.3 : 0;
    bot.group.position.y = bot.pos.y + (moveDir.lengthSq() > 0.01 ? Math.abs(Math.sin(bot.walkPhase)) * 0.045 : 0);
    (bot.flash.material as THREE.SpriteMaterial).opacity =
      Math.max(0, 1 - (now - bot.flashAt) / 65);
    const bobY = bot.group.position.y;
    this.syncBotMesh(bot);
    bot.group.position.y = bobY;
  }

  // ─── online sync ──────────────────────────────────────────────────────────
  private async doSync() {
    if (!this.online || this.mode !== "online" || this.syncInFlight) return;
    if (this.dataSaver && performance.now() - this.lastSyncAt < 300) return;
    this.syncInFlight = true;
    const now = performance.now();
    const wantRespawn = !this.alive && now >= this.respawnAt && this.respawnAt > 0;
    if (wantRespawn) this.respawnPlayer();
    this.lastSyncAt = now;
    const sentAt = performance.now();
    try {
      const r2 = (v: number) => Math.round(v * 100) / 100;
      const res = await this.online.sync({
        x: r2(this.pos.x), y: r2(this.pos.y), z: r2(this.pos.z),
        yaw: r2(this.yaw), pitch: r2(this.pitch),
        firingSeq: this.firingSeq, weapon: this.weapon,
        skin: this.skins[this.weapon] ?? "standard",
        respawn: wantRespawn,
      });
      const rtt = performance.now() - sentAt;
      this.ping = this.ping === 0 ? rtt : this.ping * 0.75 + rtt * 0.25;
      if (res.banned) {
        this.online = null;
        this.endVariantMatch(false, t("errBanned"), "🚫");
        return;
      }
      if (!res.ok) { this.syncFails += 1; return; }
      this.syncFails = 0;
      // self state from server
      if (this.alive && res.selfHealth < this.lastSelfHealth) {
        this.damageFlashAt = now; this.sfx("hurt");
      }
      this.lastSelfHealth = res.selfHealth;
      if (!wantRespawn) {
        this.health = res.selfHealth;
        if (!res.selfAlive && this.alive) {
          this.alive = false; this.deaths = res.selfDeaths;
          this.respawnAt = now + 3000;
          this.killerName = t("enemy"); this.killerWeapon = ""; this.deathAt = now;
          this.showBanner(t("eliminated"), t("eliminatedOnlineSub"));
          this.addFeed(t("enemy"), this.playerName, "", false, false);
        }
      }
      this.kills = res.selfKills; this.deaths = res.selfDeaths;
      this.scoreAlpha = res.players.filter((p) => p.team === "alpha").reduce((s, p) => s + p.kills, 0);
      this.scoreBravo = res.players.filter((p) => p.team === "bravo").reduce((s, p) => s + p.kills, 0);
      if (!this.matchOver && (this.scoreAlpha >= this.onlineTarget || this.scoreBravo >= this.onlineTarget)) {
        const won = (this.myTeam === "alpha" ? this.scoreAlpha : this.scoreBravo) >= this.onlineTarget;
        this.endVariantMatch(won, won ? t("victory") : t("defeat"),
          t("finalScore", { a: this.scoreAlpha, b: this.scoreBravo }));
      }

      this.updateRemotes(res.players, this.online.playerId);
      this.pushHud();
    } catch { this.syncFails += 1; /* network hiccup — next tick retries */ }
    finally { this.syncInFlight = false; }
  }

  private updateRemotes(players: RemotePlayer[], skipId?: string) {
    const now = performance.now();
    const seen = new Set<string>();
    for (const p of players) {
      if (skipId && p.id === skipId) continue;
      seen.add(p.id);
      let remote = this.remotes.get(p.id);
      if (!remote) {
        const charId = (p.agent.toLowerCase() in CHARACTERS
          ? p.agent.toLowerCase() : "vex") as AgentId;
        const skinId = (p.skin in SKINS ? p.skin : "standard") as SkinId;
        const c = this.makeCharacter(p.team, charId, p.name, p.team === this.myTeam, skinId);
        this.scene.add(c.group);
        remote = {
          data: p, group: c.group, pos: new THREE.Vector3(p.x, p.y, p.z), yaw: p.yaw,
          legL: c.legL, legR: c.legR, walkPhase: 0, lastSeq: p.firingSeq,
          hpBar: c.hpBar, seenAt: now, armL: c.armL, armR: c.armR,
          flash: c.flash, flashAt: 0, gunMats: c.gunMats, skin: p.skin,
          gun: c.gun, deathT: 0, vel: new THREE.Vector3(), reloadUntil: 0,
        };
        c.head.userData.hit = { kind: "remote", remote, part: "head" };
        for (const part of [c.torso, c.vest, c.legL, c.legR]) part.userData.hit = { kind: "remote", remote, part: "body" };
        this.hitMeshes.push(c.head, c.torso, c.vest, c.legL, c.legR);
        this.remotes.set(p.id, remote);
        if (this.mode === "online") this.showBanner(t("joined", { name: p.name }), p.team === this.myTeam ? t("joinedAlly") : t("joinedEnemy"));
      }
      if (p.firingSeq > remote.lastSeq && p.alive) {
        const from = new THREE.Vector3(p.x, p.y + 1.45, p.z);
        const dir = new THREE.Vector3(-Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), -Math.cos(p.yaw) * Math.cos(p.pitch));
        this.tracer(from, from.clone().add(dir.multiplyScalar(40)), 0xff8a94);
        remote.flashAt = now;
        this.weaponSfx((["pistol", "shotgun", "smg", "rifle", "sniper"].includes(p.weapon)
          ? p.weapon : "rifle") as WeaponId, from.distanceTo(this.pos));
        remote.reloadUntil = now + 900;
      }
      if (remote.skin !== p.skin && p.skin in SKINS) {
        remote.skin = p.skin;
        this.applySkin(remote.gunMats, p.skin as SkinId);
      }
      remote.lastSeq = p.firingSeq;
      // velocity estimate for lag extrapolation between syncs
      const dtSync = Math.max(0.05, (now - remote.seenAt) / 1000);
      remote.vel.set(
        (p.x - remote.data.x) / dtSync, 0, (p.z - remote.data.z) / dtSync);
      if (remote.vel.length() > 9) remote.vel.setLength(9);
      remote.data = p; remote.seenAt = now;
    }
    for (const [id, remote] of this.remotes) {
      if (!seen.has(id) && now - remote.seenAt > 4000) {
        this.scene.remove(remote.group); this.disposeGroup(remote.group);
        this.hitMeshes = this.hitMeshes.filter((m) => (m.userData.hit as { remote?: Remote } | undefined)?.remote !== remote);
        this.remotes.delete(id);
      }
    }
  }

  // ─── main loop ────────────────────────────────────────────────────────────
  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    try {
      const dt = Math.min(0.05, this.clock.getDelta());
      const now = performance.now();
      if (!this.paused) this.update(dt, now);
      this.renderer.render(this.scene, this.camera);
    } catch (err) {
      console.error("engine frame error", err);
    }
  };

  private update(dt: number, now: number) {
    if (dt > 0) this.fps = this.fps * 0.92 + (1 / Math.max(dt, 0.001)) * 0.08;
    // animated water / lava
    if (this.waterTex) {
      this.waterTex.offset.x = (now / 9000) % 1;
      this.waterTex.offset.y = (now / 14000) % 1;
    }
    if (this.waterMesh) this.waterMesh.position.y = 0.045 + Math.sin(now / 700) * 0.012;
    // flickering fire
    for (const f of this.fires) {
      const fl = 0.85 + Math.sin(now / 90 + f.phase) * 0.14 + Math.sin(now / 37 + f.phase * 2) * 0.08;
      f.sprite.scale.set(1.15 * fl, 1.7 * (2 - fl) * 0.92, 1);
      (f.sprite.material as THREE.SpriteMaterial).opacity = 0.8 + fl * 0.18;
      if (f.light) f.light.intensity = 11 + fl * 6;
    }
    // day/night cycle: full loop every 4 minutes
    if (this.weather === "cycle" && this.sun && this.hemi) {
      const phase = ((now - this.cycleStart) / 240000) % 1;
      const sunAng = phase * Math.PI * 2;
      const day = Math.max(0, Math.sin(sunAng));
      const th = this.map.theme;
      this.sun.position.set(Math.cos(sunAng) * 55, 8 + day * 48, -24);
      this.sun.intensity = 0.25 + day * th.sunI;
      this.sun.color.setHSL(0.09 + day * 0.04, 0.75 - day * 0.35, 0.62);
      this.hemi.intensity = 0.35 + day * th.hemiI * 0.85;
      this.renderer.toneMappingExposure = th.exposure * (0.55 + day * 0.5);
      if (this.skyMat) {
        const c = 0.32 + day * 0.68;
        this.skyMat.color.setRGB(c, c * (0.92 + day * 0.08), Math.min(1, c * 1.12));
      }
      if (this.scene.fog) {
        (this.scene.fog as THREE.Fog).color.setHex(th.fog)
          .multiplyScalar(0.35 + day * 0.65);
      }
    }
    // mines
    this.mines = this.mines.filter((m) => {
      if (now > m.until) { this.scene.remove(m.mesh); return false; }
      (m.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.5 + Math.abs(Math.sin(now / 220)) * 1.1;
      const victim = this.bots.find((b) => b.alive && b.team !== this.myTeam
        && b.pos.distanceTo(m.pos) < 2.1);
      if (victim) {
        this.burst(m.pos.clone().add(new THREE.Vector3(0, 0.7, 0)), 0xb04aff, 44, 8);
        this.sfx("grenade");
        for (const b of this.enemiesNear(m.pos, 4.5)) {
          this.damageBot(b, m.power, this.playerName, "VOID MINE", false, true);
        }
        this.scene.remove(m.mesh);
        return false;
      }
      return true;
    });
    // site markers spin/bob
    for (const m of this.markers) { m.rotation.y += dt * 1.6; m.position.y = 6.2 + Math.sin(now / 600) * 0.35; }
    if (this.spikeCore) this.spikeCore.rotation.y += dt * 3;
    if (this.ambientPts) {
      const attr = this.ambientPts.geometry.getAttribute("position") as THREE.BufferAttribute;
      const fall = this.map.theme.props === "snow" ? 1.15 : 0.32;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - fall * dt;
        let x = attr.getX(i) + Math.sin(now / 1600 + i) * dt * 0.55;
        if (y < 0) y = 13;
        if (x > 34) x = -34;
        attr.setXYZ(i, x, y, attr.getZ(i));
      }
      attr.needsUpdate = true;
    }
    for (const ring of this.siteRings) {
      (ring.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(now / 380) * 0.25;
    }
    // fx cleanup
    this.tracers = this.tracers.filter((t) => {
      if (now > t.until) { this.scene.remove(t.line); return false; }
      (t.line.material as THREE.LineBasicMaterial).opacity = Math.max(0, (t.until - now) / 70) * 0.85;
      return true;
    });
    this.particles = this.particles.filter((p) => {
      if (now > p.until) { this.scene.remove(p.pts); return false; }
      const attr = p.pts.geometry.getAttribute("position") as THREE.BufferAttribute;
      for (let i = 0; i < attr.count; i++) {
        attr.setXYZ(i,
          attr.getX(i) + (p.vel[i * 3] ?? 0) * dt,
          attr.getY(i) + (p.vel[i * 3 + 1] ?? 0) * dt,
          attr.getZ(i) + (p.vel[i * 3 + 2] ?? 0) * dt);
        p.vel[i * 3 + 1] = (p.vel[i * 3 + 1] ?? 0) - 6 * dt;
      }
      attr.needsUpdate = true;
      return true;
    });
    this.smokes = this.smokes.filter((sm) => {
      if (now > sm.until) { this.scene.remove(sm.mesh); return false; }
      const remain = sm.until - now;
      (sm.mesh.material as THREE.MeshStandardMaterial).opacity = remain < 1500 ? 0.88 * (remain / 1500) : 0.88;
      sm.mesh.rotation.y += dt * 0.15;
      return true;
    });
    this.decals = this.decals.filter((d) => {
      if (now > d.until) { this.scene.remove(d.mesh); d.mesh.geometry.dispose(); return false; }
      return true;
    });
    this.casings = this.casings.filter((c) => {
      if (now > c.until) { this.scene.remove(c.mesh); c.mesh.geometry.dispose(); return false; }
      c.vel.y -= 9.5 * dt;
      c.mesh.position.add(c.vel.clone().multiplyScalar(dt));
      if (c.mesh.position.y < 0.03) { c.mesh.position.y = 0.03; c.vel.set(0, 0, 0); }
      c.mesh.rotation.x += c.rot.x * dt; c.mesh.rotation.y += c.rot.y * dt;
      return true;
    });
    (this.muzzleFlash.material as THREE.MeshBasicMaterial).opacity *= Math.pow(0.0001, dt * 3);
    this.muzzle.intensity *= Math.pow(0.0001, dt * 3);

    if (this.mode === "menu") {
      this.viewmodel.visible = false;
      if (this.previewOn && this.previewGroup) {
        // loadout preview: character on the alpha pad, slow turntable + idle life
        this.previewGroup.rotation.y += dt * 0.55;
        this.previewGroup.position.y = Math.abs(Math.sin(now / 480)) * 0.035;
        if (this.previewParts) {
          const sway = Math.sin(now / 480);
          this.previewParts.armL.rotation.x = sway * 0.12;
          this.previewParts.armR.rotation.x = -sway * 0.12;
          this.previewParts.legL.rotation.x = sway * 0.07;
          this.previewParts.legR.rotation.x = -sway * 0.07;
        }
        if (this.petGroup) {
          this.petHop += dt * 3;
          this.petGroup.position.set(-21, Math.abs(Math.sin(this.petHop)) * 0.05, 1.15);
          this.petGroup.rotation.y = Math.PI / 2;
        }
        const wide = this.camera.aspect > 1.05;
        this.camera.position.set(-21 + 2.9, 1.65, 3.8);
        this.camera.lookAt(-21, 0.95, 0);
        // shift the frustum so the character sits in the free area:
        // left third on wide screens, top area above the bottom sheet
        const cw = this.opts.canvas.clientWidth || window.innerWidth;
        const ch = this.opts.canvas.clientHeight || window.innerHeight;
        if (wide) this.camera.setViewOffset(cw, ch, cw * 0.28, 0, cw, ch);
        else this.camera.setViewOffset(cw, ch, 0, ch * 0.255, cw, ch);
        if (Math.abs(this.camera.fov - 55) > 0.1) {
          this.camera.fov += (55 - this.camera.fov) * Math.min(1, dt * 8);
          this.camera.updateProjectionMatrix();
        }
      } else {
        this.camera.clearViewOffset();
        this.menuAngle += dt * 0.07;
        this.camera.position.set(Math.cos(this.menuAngle) * 34, 17, Math.sin(this.menuAngle) * 34);
        this.camera.lookAt(0, 1.5, 0);
        if (Math.abs(this.camera.fov - 74) > 0.1) {
          this.camera.fov = 74; this.camera.updateProjectionMatrix();
        }
      }
      return;
    }
    this.viewmodel.visible = this.alive;
    if (this.camera.view) this.camera.clearViewOffset();

    // timers / phases
    if (this.phase === "buy") {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = "live";
        this.showBanner(t("fight"), t("roundStartSub"));
        this.sfx("round");
        this.pushHud();
      }
    } else if (this.phase === "live") {
      // defuse: one progress bar no matter how many bots stand on it
      if (this.spikeState === "planted") {
        const anyDefusing = this.bots.some((b) => b.alive && b.defusing);
        if (anyDefusing) {
          this.defuseProgress += dt;
          if (Math.floor(this.defuseProgress * 2) !== Math.floor((this.defuseProgress - dt) * 2)) this.sfx("beep");
          if (this.defuseProgress >= 4) {
            this.spikeState = "defused";
            this.endRound("bravo", t("reasonDefused"));
          }
        } else {
          this.defuseProgress = Math.max(0, this.defuseProgress - dt * 0.6);
        }
      }
      if (this.spikeState === "planted") {
        this.spikeTimer -= dt;
        const beepEvery = this.spikeTimer < 8 ? 0.28 : this.spikeTimer < 18 ? 0.55 : 1;
        if (Math.floor(this.spikeTimer / beepEvery) !== Math.floor((this.spikeTimer + dt) / beepEvery)) this.sfx("beep");
        if (this.spikeTimer <= 0) {
          this.spikeState = "detonated";
          this.sfx("boom");
          this.burst(this.spikePos.clone().add(new THREE.Vector3(0, 1, 0)), 0xff7a3c, 90, 11);
          this.burst(this.spikePos.clone().add(new THREE.Vector3(0, 2, 0)), 0xffd27a, 60, 8);
          this.endRound("alpha", t("reasonDetonated"));
        }
      } else if (this.mode === "offline" && this.variant === "spike") {
        this.timer -= dt;
        if (this.timer <= 0) this.endRound("bravo", t("reasonTime"));
      }
    } else if (this.phase === "roundEnd") {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.scoreAlpha >= 5 || this.scoreBravo >= 5) {
          this.phase = "matchEnd"; this.matchOver = true;
          this.victory = this.scoreAlpha > this.scoreBravo;
          this.showBanner(this.victory ? t("victory") : t("defeat"),
            t("finalScore", { a: this.scoreAlpha, b: this.scoreBravo }));
          this.sfx(this.victory ? "win" : "lose");
          this.pushHud();
        } else {
          this.round += 1;
          this.startRound();
        }
      }
    }

    // player movement
    if (this.alive && this.phase !== "matchEnd" && this.phase !== "buy") {
      const ultBoost = (now < this.ultUntil ? 1.15 : 1) * (now < this.speedUntil ? this.speedMult : 1);
      const speed = (this.crouch ? 2.6 : this.input.walk ? 3.1 : this.input.zoom ? 3.4 : 5.6) * ultBoost;
      const fwd = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw));
      const right = new THREE.Vector3(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
      const wish = fwd.multiplyScalar(this.input.f - this.input.b - this.joyY)
        .add(right.multiplyScalar(this.input.r - this.input.l + this.joyX));
      if (wish.lengthSq() > 1) wish.normalize();
      const accel = this.grounded ? 14 : 3.2;
      this.vel.x += (wish.x * speed - this.vel.x) * Math.min(1, dt * accel * 0.55);
      this.vel.z += (wish.z * speed - this.vel.z) * Math.min(1, dt * accel * 0.55);
      if (this.input.jump && this.grounded) { this.vel.y = 6.4; this.grounded = false; this.sfx("jump"); }
      this.vel.y -= 17.5 * dt;
      this.pos.add(this.vel.clone().multiplyScalar(dt));
      const groundY = this.groundHeightAt(this.pos.x, this.pos.z, this.pos.y);
      if (this.pos.y <= groundY) {
        if (!this.wasGrounded && this.fallSpeed < -4) { this.sfx("land"); this.camDip = Math.min(0.16, -this.fallSpeed * 0.014); }
        this.pos.y = groundY; this.vel.y = 0; this.grounded = true;
      } else if (this.pos.y > groundY + 0.05) this.grounded = false;
      this.wasGrounded = this.grounded; this.fallSpeed = this.vel.y;
      // footsteps (silent while walking / crouching)
      const hSpeed = Math.hypot(this.vel.x, this.vel.z);
      if (this.grounded && hSpeed > 1.4 && !this.input.walk && !this.crouch) {
        this.stepAcc += hSpeed * dt;
        if (this.stepAcc > 2.6) { this.stepAcc = 0; this.sfx("step"); }
      }
      // soft collision with bots / remotes so you can't stand inside people
      for (const b of this.bots) {
        if (!b.alive) continue;
        const dx = this.pos.x - b.pos.x, dz = this.pos.z - b.pos.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.001 && d < 0.8) { this.pos.x += (dx / d) * (0.8 - d); this.pos.z += (dz / d) * (0.8 - d); }
      }
      this.collide(this.pos, 0.42);
      if (this.agent === "rho" && this.shield < 25) this.shield = Math.min(25, this.shield + dt * 2.2);
      if (this.qCharges < this.kit().q.charges && this.qReadyAt > 0 && now >= this.qReadyAt) {
        this.qCharges = this.kit().q.charges; this.qReadyAt = 0;
      }
      if (this.eCharges < this.kit().e.charges && this.eReadyAt > 0 && now >= this.eReadyAt) {
        this.eCharges = this.kit().e.charges; this.eReadyAt = 0;
      }
      // planting
      const zone = this.map.sites.find((s) => Math.hypot(this.pos.x - s.x, this.pos.z - s.z) < s.r);
      if (this.mode === "offline" && this.spikeState === "carried" && zone && this.input.plant && this.grounded) {
        this.plantProgress += dt / 3.5;
        if (this.plantProgress >= 1) this.plantSpike();
      } else {
        this.plantProgress = Math.max(0, this.plantProgress - dt * 0.8);
      }
      if (this.input.fire) this.tryShoot(now);
      // reload finish
      if (this.reloadingUntil > 0 && now >= this.reloadingUntil) {
        const def = WEAPONS[this.weapon]; const a = this.ammo[this.weapon];
        if (this.variant === "training") a.reserve = Math.max(a.reserve, def.reserve);
        const take = Math.min(def.mag - a.mag, a.reserve);
        a.mag += take; a.reserve -= take;
        this.reloadingUntil = 0;
        this.pushHud();
      }
    }

    // variant logic: respawns, clocks, hide & seek, tutorial, BR zone
    if (this.mode === "offline" && this.phase === "live" && !this.matchOver) {
      const respawnVariants = ["deathmatch", "training", "tdm", "gungame", "sniper", "tutorial"];
      if (!this.alive && respawnVariants.includes(this.variant)
        && this.respawnAt > 0 && now >= this.respawnAt) {
        this.respawnPlayer();
        if (this.variant === "gungame") {
          const w = Engine.GUN_LADDER[this.gunLevel] ?? "pistol";
          this.owned = new Set<WeaponId>([w]); this.weapon = w;
          this.ammo[w] = { mag: WEAPONS[w].mag, reserve: 999 };
        }
        if (this.variant === "sniper") {
          this.owned = new Set<WeaponId>(["sniper"]); this.weapon = "sniper";
          this.ammo.sniper = { mag: WEAPONS.sniper.mag, reserve: 999 };
        }
        this.respawnAt = 0; this.pushHud();
      }
      for (const bot of this.bots) {
        if (!bot.alive && bot.respawnAt > 0 && now >= bot.respawnAt
          && respawnVariants.includes(this.variant)) {
          bot.respawnAt = 0; bot.alive = true; bot.health = 100; bot.deathT = 0;
          bot.group.rotation.set(0, 0, 0); bot.group.visible = true; bot.group.scale.y = 1;
          if (this.variant === "training" || this.variant === "tutorial") {
            const spots: [number, number][] = this.variant === "tutorial"
              ? [[6, -6], [10, 6]] : [[19, -19], [19, 19], [0, -20], [0, 20]];
            const sp = spots[bot.idx % spots.length] ?? [19, -19];
            bot.pos.set(sp[0], 0, sp[1]);
          } else if (this.variant === "gungame") {
            const wp = this.map.waypoints[Math.floor(Math.random() * this.map.waypoints.length)] ?? [20, 0];
            bot.pos.set(wp[0], 0, wp[1]);
          } else {
            bot.pos.copy(this.spawnPoint(bot.team, Math.floor(Math.random() * this.teamSize)));
          }
          bot.path = []; bot.repathAt = 0;
          this.syncBotMesh(bot);
        }
      }
      if (["zombie", "training", "br", "tutorial"].includes(this.variant)) {
        this.timer += dt;
      }
      if (["deathmatch", "tdm", "gungame", "sniper", "hideseek"].includes(this.variant)) {
        this.timer -= dt;
        if (this.timer <= 0) {
          if (this.variant === "hideseek") {
            const won = this.hideRole === "hider";
            this.endVariantMatch(won, won ? t("victory") : t("defeat"),
              won ? t("escaped") : `${this.foundCount}/${this.bots.length}`);
          } else if (this.variant === "gungame") {
            const won = this.gunLevel >= this.scoreBravo;
            this.endVariantMatch(won, won ? t("victory") : t("defeat"),
              t("gunLevel", { n: this.gunLevel + 1 }));
          } else {
            this.endVariantMatch(this.scoreAlpha >= this.scoreBravo,
              this.scoreAlpha >= this.scoreBravo ? t("victory") : t("defeat"),
              t("finalScore", { a: this.scoreAlpha, b: this.scoreBravo }));
          }
        }
      }
      // Hide & Seek: seeker bots catch the hider player by touch; seeker
      // player also catches hiders by touch.
      if (this.variant === "hideseek" && this.alive) {
        if (this.hideRole === "hider") {
          const catcher = this.bots.find((b) => b.alive && !b.hidden
            && b.pos.distanceTo(this.pos) < 1.9);
          if (catcher) {
            this.sfx("caught");
            this.endVariantMatch(false, t("caught"), catcher.name);
          }
        } else {
          for (const b of this.bots) {
            if (b.alive && b.hidden && b.pos.distanceTo(this.pos) < 1.7) {
              this.damageBot(b, 999, this.playerName, t("seeker"), false, true);
            }
          }
        }
      }
      // Tutorial step progression (auto-advance; UI also offers Skip/Next)
      if (this.variant === "tutorial") {
        const hSpeed = Math.hypot(this.vel.x, this.vel.z);
        if (hSpeed > 1) this.tutMoved += hSpeed * dt;
        if (!this.grounded && this.vel.y > 2) this.tutFlags.add("jump");
        const stepDone = [
          this.tutMoved > 7,
          this.tutLooked > 260,
          this.tutFlags.has("jump"),
          this.tutFlags.has("shot"),
          this.tutFlags.has("reload"),
          this.tutFlags.has("ability"),
          this.tutFlags.has("ult"),
        ];
        if (this.tutorialStep < stepDone.length && stepDone[this.tutorialStep]) {
          this.tutorialStep += 1;
          this.sfx("buy");
          if (this.tutorialStep === 4) {
            // force a reload: nearly-empty magazine
            this.ammo[this.weapon].mag = Math.min(2, this.ammo[this.weapon].mag);
          }
          if (this.tutorialStep === 6) this.ultKills = this.kit().ult.cost;
          if (this.tutorialStep >= 7) {
            this.endVariantMatch(true, t("tutDone"), t("tutorialSub"));
          }
          this.pushHud();
        }
      }
      if (this.variant === "br") {
        this.zoneRadius = Math.max(6, this.zoneRadius - dt * 0.16);
        if (!this.zoneMesh) {
          this.zoneMesh = new THREE.Mesh(
            new THREE.CylinderGeometry(1, 1, 26, 48, 1, true),
            new THREE.MeshBasicMaterial({ color: 0x3aa0ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false }));
          this.zoneMesh.position.y = 13;
          this.scene.add(this.zoneMesh);
        }
        this.zoneMesh.scale.set(this.zoneRadius, 1, this.zoneRadius);
        if (now > this.zoneTickAt) {
          this.zoneTickAt = now + 1000;
          if (this.alive && Math.hypot(this.pos.x, this.pos.z) > this.zoneRadius) {
            this.damagePlayer(6, t("zone"), "⚡", undefined);
          }
          for (const bot of this.bots) {
            if (bot.alive && Math.hypot(bot.pos.x, bot.pos.z) > this.zoneRadius) {
              this.damageBot(bot, 7, t("zone"), "⚡", false, false);
            }
          }
        }
      }
    }
    if (this.weatherPts) {
      const attr = this.weatherPts.geometry.getAttribute("position") as THREE.BufferAttribute;
      const fall = this.weather === "rain" ? 17 : 3.2;
      for (let i = 0; i < attr.count; i++) {
        let y = attr.getY(i) - fall * dt;
        if (y < 0) y = 22;
        attr.setY(i, y);
        if (this.weather === "snow") attr.setX(i, attr.getX(i) + Math.sin(now / 900 + i) * dt * 0.8);
      }
      attr.needsUpdate = true;
    }
    if (this.petGroup) {
      const anchor = this.pos.clone().add(new THREE.Vector3(
            Math.cos(this.yaw) * 0.85 - Math.sin(this.yaw) * 0.4, 0,
            -Math.sin(this.yaw) * 0.85 - Math.cos(this.yaw) * 0.4));
      const dist = this.petGroup.position.distanceTo(anchor);
      this.petHop += dt * (dist > 0.4 ? 11 : 3);
      this.petGroup.position.lerp(anchor, Math.min(1, dt * 5));
      this.petGroup.position.y = Math.abs(Math.sin(this.petHop)) * (dist > 0.4 ? 0.16 : 0.05);
      this.petGroup.rotation.y = this.yaw + Math.PI;
    }

    // bots
    if (this.mode === "offline" && (this.phase === "live" || this.phase === "roundEnd" || this.phase === "buy")) {
      for (const bot of this.bots) this.updateBot(bot, dt, now);
    }
    // remotes interpolation
    for (const remote of this.remotes.values()) {
      const predict = Math.min(0.09, this.ping / 2000);
      const target = new THREE.Vector3(
        remote.data.x + remote.vel.x * predict,
        remote.data.y,
        remote.data.z + remote.vel.z * predict);
      const before = remote.pos.clone();
      remote.pos.lerp(target, Math.min(1, dt * 11));
      let dy = remote.data.yaw - remote.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      remote.yaw += dy * Math.min(1, dt * 11);
      const moved = remote.pos.distanceTo(before);
      remote.walkPhase += moved * 2.6;
      remote.group.position.copy(remote.pos);
      remote.group.rotation.y = remote.yaw + Math.PI;
      if (!remote.data.alive) {
        // death animation: fall backwards, then sink away
        remote.deathT = Math.min(1.6, remote.deathT + dt * 1.6);
        remote.group.visible = remote.deathT < 1.45;
        remote.group.rotation.x = -Math.PI / 2 * Math.min(1, remote.deathT);
        remote.group.position.y = remote.pos.y + 0.22 * Math.min(1, remote.deathT)
          - Math.max(0, remote.deathT - 1.1) * 1.4;
        remote.armL.rotation.x = -2.4 * Math.min(1, remote.deathT);
        remote.armR.rotation.x = -2.0 * Math.min(1, remote.deathT);
      } else {
        remote.deathT = 0;
        remote.group.visible = true;
        remote.group.rotation.x = 0;
        const air = remote.pos.y > 0.35;
        remote.legL.rotation.x = air ? -0.75 : Math.sin(remote.walkPhase) * 0.72;
        remote.legR.rotation.x = air ? 0.5 : -Math.sin(remote.walkPhase) * 0.72;
        const reloading = now < remote.reloadUntil;
        remote.armL.rotation.x = reloading ? -0.9 : Math.sin(remote.walkPhase) * 0.12;
        remote.armR.rotation.x = reloading ? 0.35 : -Math.sin(remote.walkPhase) * 0.12;
        remote.gun.rotation.x = reloading ? Math.sin(now / 130) * 0.35 - 0.3 : 0;
        remote.group.position.y = remote.pos.y
          + (moved > 0.002 ? Math.abs(Math.sin(remote.walkPhase)) * 0.04 : 0);
      }
      (remote.flash.material as THREE.SpriteMaterial).opacity =
        Math.max(0, 1 - (now - remote.flashAt) / 65);
      const frac = Math.max(0, remote.data.health / 100);
      remote.hpBar.scale.x = Math.max(0.001, frac);
      (remote.hpBar.material as THREE.SpriteMaterial).color.setHex(frac > 0.5 ? 0x3ddc84 : frac > 0.25 ? 0xffb020 : 0xff4655);
    }

    // camera
    const speed2d = Math.hypot(this.vel.x, this.vel.z);
    this.bobPhase += dt * speed2d * 1.55;
    const bobY = this.grounded && speed2d > 0.6 ? Math.sin(this.bobPhase * 2) * 0.028 : 0;
    let camPos = this.eyePos(); camPos.y += bobY;
    if (this.mode === "spectate") {
      const list = [...this.remotes.values()].filter((r) => r.data.alive);
      const focus = list.length ? list[this.spectateIdx % list.length] : undefined;
      if (focus) {
        this.camera.position.copy(focus.pos.clone().add(new THREE.Vector3(
          Math.sin(focus.yaw) * 5, 3.4, Math.cos(focus.yaw) * 5)));
        this.camera.lookAt(focus.pos.clone().add(new THREE.Vector3(0, 1.4, 0)));
      } else {
        this.menuAngle += dt * 0.12;
        this.camera.position.set(Math.cos(this.menuAngle) * 30, 16, Math.sin(this.menuAngle) * 30);
        this.camera.lookAt(0, 1.5, 0);
      }
    } else if (!this.alive && this.mode === "offline" && now - this.deathAt < 3200 && this.deathAt > 0) {
      // killcam: orbit the killer for a moment
      const killerBot = this.bots.find((b) => b.name === this.killerName && b.alive);
      if (killerBot) {
        const ang = now / 700;
        this.camera.position.set(
          killerBot.pos.x + Math.cos(ang) * 4.2, 2.6, killerBot.pos.z + Math.sin(ang) * 4.2);
        this.camera.lookAt(killerBot.pos.x, 1.3, killerBot.pos.z);
      } else {
        this.camera.position.set(this.pos.x, this.pos.y + 6, this.pos.z + 7);
        this.camera.lookAt(this.pos.x, 1, this.pos.z);
      }
    } else if (!this.alive && this.mode === "offline") {
      const ally = this.bots.find((b) => b.team === "alpha" && b.alive);
      if (ally) {
        camPos = ally.pos.clone().add(new THREE.Vector3(Math.sin(ally.yaw) * 4.5, 3.2, Math.cos(ally.yaw) * 4.5));
        this.camera.position.copy(camPos);
        this.camera.lookAt(ally.pos.clone().add(new THREE.Vector3(0, 1.4, 0)));
      } else {
        this.camera.position.set(this.pos.x, this.pos.y + 6, this.pos.z + 7);
        this.camera.lookAt(this.pos.x, 1, this.pos.z);
      }
    } else if (!this.alive && this.mode === "online") {
      this.camera.position.set(this.pos.x, this.pos.y + 5, this.pos.z + 6);
      this.camera.lookAt(this.pos.x, 1, this.pos.z);
    } else {
      this.camera.position.copy(camPos);
      this.camera.rotation.order = "YXZ";
      this.recoil *= Math.pow(0.001, dt * 2.2);
      if (this.pitchDebt > 0 && !this.input.fire) {
        const rec = Math.min(this.pitchDebt, dt * 0.14);
        this.pitch -= rec; this.pitchDebt -= rec;
      }
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch + this.recoil;
      this.camera.rotation.z = (this.input.l - this.input.r) * 0.012;
    }
    const targetFov = this.input.zoom && this.alive ? 74 / (WEAPONS[this.weapon].zoom * (this.att().scope ? 1.7 : 1)) : 74;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 14);
      this.camera.updateProjectionMatrix();
    }
    // viewmodel sway / kick / reload dip
    this.viewKick *= Math.pow(0.0005, dt * 2.4);
    const reloadDip = now < this.reloadingUntil ? Math.sin(Math.min(1, 1 - (this.reloadingUntil - now) / WEAPONS[this.weapon].reloadMs) * Math.PI) * 0.16 : 0;
    const zoomPos = this.input.zoom && this.alive;
    const vmScale = this.weapon === "pistol" ? 0.5 : this.weapon === "sniper" ? 1.05 : 0.88;
    this.viewmodel.scale.set(vmScale, vmScale, vmScale * (this.weapon === "sniper" ? 1.35 : this.weapon === "shotgun" ? 1.12 : this.weapon === "pistol" ? 0.62 : 1));
    if (this.vmScope) this.vmScope.visible = this.weapon === "sniper" || this.att().scope;
    const vmKey = `${this.weapon}:${this.skins[this.weapon] ?? "standard"}:${this.agent}`;
    if (vmKey !== this.vmSkinKey && this.vmBody && this.vmDark && this.vmAccent) {
      this.vmSkinKey = vmKey;
      this.applySkin(
        { body: this.vmBody, dark: this.vmDark, accent: this.vmAccent },
        this.skins[this.weapon] ?? "standard");
      const look = CHARACTERS[this.agent];
      if (look) {
        this.vmGloves[0]?.color.setHex(look.outfit);
        this.vmGloves[1]?.color.setHex(look.outfit);
        this.vmGloves[2]?.color.setHex(look.skinTone);
      }
    }
    this.viewmodel.visible = this.alive && !(zoomPos && this.weapon === "sniper");
    this.lookVelX *= Math.pow(0.0001, dt * 1.6);
    this.lookVelY *= Math.pow(0.0001, dt * 1.6);
    this.camDip *= Math.pow(0.0005, dt * 1.8);
    this.viewmodel.position.set(
      (zoomPos ? 0 : 0.16 + Math.sin(this.bobPhase) * 0.008) - this.lookVelX * 0.035,
      (zoomPos ? -0.145 : -0.2) + Math.abs(Math.cos(this.bobPhase)) * 0.01 - reloadDip + this.lookVelY * 0.025 - this.camDip * 0.4,
      -0.5 + this.viewKick,
    );
    this.viewmodel.rotation.x = this.viewKick * 1.6 - reloadDip * 1.4 + this.lookVelY * 0.06;
    this.viewmodel.rotation.y = -this.lookVelX * 0.09;
    this.viewmodel.rotation.z = this.lookVelX * 0.05 - reloadDip * 0.7 + (now < this.emoteUntil ? Math.sin(now / 90) * 0.55 : 0);
    if (this.vmMag) {
      // magazine drops out and slams back during reload
      const rp = now < this.reloadingUntil
        ? 1 - (this.reloadingUntil - now) / WEAPONS[this.weapon].reloadMs : 0;
      this.vmMag.position.y = -0.17 - Math.sin(Math.min(1, rp) * Math.PI) * 0.17;
      this.vmMag.rotation.x = 0.22 + Math.sin(Math.min(1, rp) * Math.PI) * 0.5;
    }

    this.hudTimer -= dt;
    if (this.hudTimer <= 0) { this.hudTimer = 0.05; this.pushHud(); }
  }

  pushHudPublic() { this.pushHud(); }
  private pushHud() {
    const now = performance.now();
    const zone = this.map.sites.find((s) => Math.hypot(this.pos.x - s.x, this.pos.z - s.z) < s.r);
    const dots: HudState["dots"] = [];
    for (const bot of this.bots) {
      if (!bot.alive) continue;
      if (bot.team === this.myTeam) dots.push({ x: bot.pos.x, z: bot.pos.z, kind: "ally" });
      else if (now / 1000 - bot.lastFired < 1.6 || now < bot.revealUntil) dots.push({ x: bot.pos.x, z: bot.pos.z, kind: "enemy" });
    }
    for (const remote of this.remotes.values()) {
      if (remote.data.alive && remote.data.team === this.myTeam) {
        dots.push({ x: remote.pos.x, z: remote.pos.z, kind: "ally" });
      }
    }
    if (this.spikeState === "planted") dots.push({ x: this.spikePos.x, z: this.spikePos.z, kind: "spike" });

    const scoreboard: ScoreRow[] = [{
      name: this.playerName, team: this.myTeam, kills: this.kills, deaths: this.deaths,
      alive: this.alive, isMe: true, agent: AGENTS[this.agent].name,
    }];
    for (const bot of this.bots) {
      scoreboard.push({ name: bot.name, team: bot.team, kills: bot.kills, deaths: bot.deaths, alive: bot.alive, isMe: false, agent: AGENTS[bot.agent].name });
    }
    for (const remote of this.remotes.values()) {
      scoreboard.push({ name: remote.data.name, team: remote.data.team, kills: remote.data.kills, deaths: remote.data.deaths, alive: remote.data.alive, isMe: false, agent: remote.data.agent });
    }
    scoreboard.sort((a, b) => b.kills - a.kills);

    this.killFeed = this.killFeed.filter((k) => now - k.at < 6000);
    const movingNow = Math.hypot(this.vel.x, this.vel.z) > 1.2;
    const spreadNow = WEAPONS[this.weapon].spread * (this.input.zoom ? 0.35 : 1) * (movingNow ? 1.9 : 1) * (this.crouch ? 0.7 : 1);
    this.opts.onHud({
      health: Math.max(0, Math.round(this.health)), shield: Math.round(this.shield),
      ammo: this.ammo[this.weapon].mag, reserve: this.ammo[this.weapon].reserve,
      weaponName: WEAPONS[this.weapon].name, credits: this.credits,
      scoreAlpha: this.scoreAlpha, scoreBravo: this.scoreBravo,
      timer: this.phase === "buy" ? Math.max(0, this.phaseTimer) : this.spikeState === "planted" ? Math.max(0, this.spikeTimer) : Math.max(0, this.timer),
      round: this.round, phase: this.phase, alive: this.alive,
      respawnIn: this.alive ? 0 : Math.max(0, (this.respawnAt - now) / 1000),
      killFeed: [...this.killFeed],
      banner: now < this.bannerUntil ? this.banner : "",
      bannerSub: now < this.bannerUntil ? this.bannerSub : "",
      hitmark: now - this.hitmarkAt < 220 ? 1 : 0, hitmarkKill: this.hitmarkKill,
      damageFlash: Math.max(0, 1 - (now - this.damageFlashAt) / 650),
      plantProgress: this.plantProgress,
      spikeState: this.spikeState, inPlantZone: zone && this.spikeState === "carried" ? zone.id : "",
      smokeCd: this.qCharges > 0 ? 0 : Math.max(0, (this.qReadyAt - now) / 1000),
      dashCd: this.eCharges > 0 ? 0 : Math.max(0, (this.eReadyAt - now) / 1000),
      ultCharge: this.ultKills, ultActive: now < this.ultUntil,
      playersOnline: this.mode === "online" ? this.remotes.size + 1 : 0,
      scoreboard, kills: this.kills, deaths: this.deaths,
      dots, playerX: this.pos.x, playerZ: this.pos.z, playerYaw: this.yaw,
      owned: [...this.owned], currentWeapon: this.weapon,
      reloading: now < this.reloadingUntil, zoomed: this.input.zoom,
      matchOver: this.matchOver, victory: this.victory,
      roomCode: this.online?.code ?? "", mode: this.mode, teamSize: this.teamSize,
      spreadPx: Math.min(46, 7 + spreadNow * 900),
      damageDir: now - this.damageDirAt < 1000 ? this.damageDirAngle : -999,
      connWarning: this.mode === "online" && this.syncFails >= 3,
      dashCharges: this.eCharges, mapId: this.map.id,
      variant: this.variant, wave: this.wave,
      headshots: this.statHeadshots, shots: this.statShots, hits: this.statHits,
      killerName: this.killerName, killerWeapon: this.killerWeapon, deathAt: this.deathAt,
      zoneRadius: Math.round(this.zoneRadius),
      aliveCount: (this.alive ? 1 : 0) + this.bots.filter((b) => b.alive).length
        + [...this.remotes.values()].filter((r) => r.data.alive).length,
      fps: Math.round(this.fps), ping: Math.round(this.ping),
      abilityQName: this.kit().q.name, abilityEName: this.kit().e.name, ultName: this.kit().ult.name,
      ultCost: this.kit().ult.cost,
      qCd: this.qCharges > 0 ? 0 : Math.max(0, (this.qReadyAt - now) / 1000),
      eCd: this.eCharges > 0 ? 0 : Math.max(0, (this.eReadyAt - now) / 1000),
      qCharges: this.qCharges, eCharges: this.eCharges,
      tutorialStep: this.tutorialStep, tutorialTotal: 7,
      gunLevel: this.gunLevel + 1,
      hideRole: this.hideRole, foundCount: this.foundCount,
      hideTotal: this.variant === "hideseek" ? this.bots.length : 0,
    });
  }
}
