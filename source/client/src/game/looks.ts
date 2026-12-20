// VALOGUN characters & weapon skins — original looks, shared by the
// 3D engine (bot/remote/viewmodel rendering) and the loadout section UI.

export type CharacterId =
  | "vex" | "sable" | "rho" | "zayn" | "mira" | "dante" | "yuna" | "brix"
  | "sakura" | "ren" | "hana" | "kai";
export type AbilityKind = "dash" | "smoke" | "armor" | "speed" | "flash" | "heal" | "teleport" | "shock" | "slow" | "scan" | "grenade" | "drain";
export type HairStyle =
  | "spiky" | "long" | "bald" | "mohawk" | "ponytail" | "buzz" | "bun" | "curly"
  | "twintails" | "short";
export type FacialHair = "none" | "beard" | "mustache" | "goatee";
export type Accessory = "none" | "cap" | "headset" | "glasses" | "headband" | "mask";

export interface CharacterDef {
  id: CharacterId;
  name: string;
  role: "duelist" | "controller" | "sentinel";
  ability: AbilityKind;
  color: number;          // signature accent
  skinTone: number;
  hair: HairStyle;
  hairColor: number;
  facialHair: FacialHair;
  accessory: Accessory;
  outfit: number;         // jacket / uniform main color
  outfitDark: number;     // pants / vest color
  build: number;          // shoulder/torso width multiplier
  eyeColor: number;
  gender: "girl" | "boy";
  ahoge?: boolean;        // anime cowlick strand
}

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  vex: {
    id: "vex", name: "VEX", role: "duelist", ability: "dash", color: 0xff4655,
    skinTone: 0xf2c9a4, hair: "spiky", hairColor: 0xd92038, facialHair: "none",
    accessory: "headband", outfit: 0x8c2f39, outfitDark: 0x23262e, build: 1.0,
    eyeColor: 0xd92038, gender: "boy", ahoge: true,
  },
  sable: {
    id: "sable", name: "SABLE", role: "controller", ability: "smoke", color: 0x8b5cf6,
    skinTone: 0xffe3d0, hair: "long", hairColor: 0x7a3ae0, facialHair: "none",
    accessory: "glasses", outfit: 0x3d2b5e, outfitDark: 0x1e1a2e, build: 0.88,
    eyeColor: 0x8b5cf6, gender: "girl",
  },
  rho: {
    id: "rho", name: "RHO", role: "sentinel", ability: "armor", color: 0x00c4b3,
    skinTone: 0xc98a5e, hair: "short", hairColor: 0x1ec8a8, facialHair: "none",
    accessory: "headset", outfit: 0x1f4a4d, outfitDark: 0x1c222b, build: 1.18,
    eyeColor: 0x00a88a, gender: "boy",
  },
  zayn: {
    id: "zayn", name: "ZAYN", role: "duelist", ability: "speed", color: 0xff8a1e,
    skinTone: 0xf0bd90, hair: "mohawk", hairColor: 0xff7a1e, facialHair: "none",
    accessory: "none", outfit: 0x6e3a1a, outfitDark: 0x2a2118, build: 0.96,
    eyeColor: 0xff8a1e, gender: "boy",
  },
  mira: {
    id: "mira", name: "MIRA", role: "controller", ability: "flash", color: 0xff3d8a,
    skinTone: 0xffd9bd, hair: "ponytail", hairColor: 0xe83a8a, facialHair: "none",
    accessory: "cap", outfit: 0x5e1f3d, outfitDark: 0x241a26, build: 0.9,
    eyeColor: 0xff3d8a, gender: "girl", ahoge: true,
  },
  dante: {
    id: "dante", name: "DANTE", role: "sentinel", ability: "heal", color: 0xffb020,
    skinTone: 0xf6cf9e, hair: "spiky", hairColor: 0xffc93c, facialHair: "none",
    accessory: "glasses", outfit: 0x4a4230, outfitDark: 0x26241e, build: 1.12,
    eyeColor: 0x2e7ad9, gender: "boy",
  },
  yuna: {
    id: "yuna", name: "YUNA", role: "duelist", ability: "teleport", color: 0x00b8ff,
    skinTone: 0xffe8d4, hair: "bun", hairColor: 0x2e8aff, facialHair: "none",
    accessory: "headset", outfit: 0x1e3a5e, outfitDark: 0x161e2e, build: 0.86,
    eyeColor: 0x00a8ff, gender: "girl",
  },
  brix: {
    id: "brix", name: "BRIX", role: "controller", ability: "shock", color: 0x7ee83c,
    skinTone: 0xa8703e, hair: "curly", hairColor: 0x3ac93a, facialHair: "none",
    accessory: "mask", outfit: 0x2e4a1e, outfitDark: 0x1e2618, build: 1.14,
    eyeColor: 0x4ac93a, gender: "boy",
  },
  sakura: {
    id: "sakura", name: "SAKURA", role: "controller", ability: "slow", color: 0xff7ab8,
    skinTone: 0xffe9dc, hair: "twintails", hairColor: 0xff9ecb, facialHair: "none",
    accessory: "headband", outfit: 0x8a2e5e, outfitDark: 0x2e1a2e, build: 0.84,
    eyeColor: 0xff4a9e, gender: "girl", ahoge: true,
  },
  ren: {
    id: "ren", name: "REN", role: "duelist", ability: "scan", color: 0x9ed8ff,
    skinTone: 0xf6d7b8, hair: "short", hairColor: 0xd8e6f2, facialHair: "none",
    accessory: "none", outfit: 0x2e4a6e, outfitDark: 0x1a2432, build: 0.92,
    eyeColor: 0x38b8e8, gender: "boy", ahoge: true,
  },
  hana: {
    id: "hana", name: "HANA", role: "sentinel", ability: "grenade", color: 0xffd23c,
    skinTone: 0xffe9dc, hair: "long", hairColor: 0xffd23c, facialHair: "none",
    accessory: "glasses", outfit: 0x6e5a1e, outfitDark: 0x2e2a1a, build: 0.88,
    eyeColor: 0x3ac95e, gender: "girl",
  },
  kai: {
    id: "kai", name: "KAI", role: "controller", ability: "drain", color: 0x7a3ae0,
    skinTone: 0xf2c9a4, hair: "spiky", hairColor: 0x5e2ea8, facialHair: "none",
    accessory: "mask", outfit: 0x2e1e4a, outfitDark: 0x1a1426, build: 0.98,
    eyeColor: 0x9e4aff, gender: "boy", ahoge: true,
  },
};
// Coin prices for locked characters/skins (server enforces the same prices).
export const UNLOCK_PRICES: Record<string, number> = {
  "char:zayn": 500, "char:dante": 500, "char:brix": 800,
  "char:sakura": 1000, "char:ren": 1000, "char:hana": 1200, "char:kai": 1200,
  "skin:royale": 600, "skin:arctic": 400, "skin:void": 900, "skin:solar": 500,
  "skin:toxic": 500, "skin:amethyst": 800, "skin:crimson": 1200, "skin:event": 700,
};
export const BP_REWARDS: { level: number; unlock: string }[] = [
  { level: 2, unlock: "skin:viper" }, { level: 3, unlock: "char:zayn" },
  { level: 4, unlock: "skin:royale" }, { level: 5, unlock: "char:sakura" },
  { level: 6, unlock: "skin:void" }, { level: 8, unlock: "char:ren" },
  { level: 10, unlock: "skin:crimson" },
];
export const CHARACTER_IDS = Object.keys(CHARACTERS) as CharacterId[];
export function isCharacterId(v: unknown): v is CharacterId {
  return typeof v === "string" && v in CHARACTERS;
}

// ─── Weapon skins ────────────────────────────────────────────────────────────
export type SkinId =
  | "standard" | "ember" | "viper" | "royale" | "arctic"
  | "void" | "solar" | "toxic" | "amethyst" | "crimson" | "event";
export type SkinPattern = "plain" | "flames" | "stripes" | "camo" | "hex" | "wave";

export interface SkinDef {
  id: SkinId;
  name: string;
  body: string;      // main paint (CSS hex)
  accent: string;    // glowing trim
  dark: string;      // grip / secondary paint
  pattern: SkinPattern;
  patternColor: string;
  glow: number;      // emissive intensity 0..1
}

export const SKINS: Record<SkinId, SkinDef> = {
  standard: { id: "standard", name: "STANDARD", body: "#232a34", accent: "#ff4655", dark: "#151a21", pattern: "plain", patternColor: "#2e3642", glow: 0.35 },
  ember:    { id: "ember",    name: "EMBER FANG", body: "#2a1210", accent: "#ff6a1e", dark: "#180b09", pattern: "flames", patternColor: "#ff8a2e", glow: 0.9 },
  viper:    { id: "viper",    name: "NEON VIPER", body: "#0e2a1e", accent: "#2effa8", dark: "#081a12", pattern: "stripes", patternColor: "#17c97e", glow: 0.95 },
  royale:   { id: "royale",   name: "GOLDEN ROYALE", body: "#c9a24a", accent: "#ffe9a8", dark: "#6e5518", pattern: "hex", patternColor: "#a8842e", glow: 0.55 },
  arctic:   { id: "arctic",   name: "ARCTIC GHOST", body: "#dcebf5", accent: "#38c8ff", dark: "#7aa2c4", pattern: "camo", patternColor: "#a8c8e2", glow: 0.5 },
  void:     { id: "void",     name: "VOID REAPER", body: "#160e24", accent: "#b04aff", dark: "#0a0614", pattern: "wave", patternColor: "#5e2ea8", glow: 1.0 },
  solar:    { id: "solar",    name: "SOLAR FLARE", body: "#f2f0e6", accent: "#ffb020", dark: "#c96a1e", pattern: "stripes", patternColor: "#ff8a1e", glow: 0.7 },
  toxic:    { id: "toxic",    name: "TOXIC SLIME", body: "#24300e", accent: "#b8ff2e", dark: "#141c08", pattern: "camo", patternColor: "#5e8a1e", glow: 0.85 },
  amethyst: { id: "amethyst", name: "ROYAL AMETHYST", body: "#3d1e5e", accent: "#ff7ae0", dark: "#22103a", pattern: "hex", patternColor: "#6e3aa8", glow: 0.8 },
  crimson:  { id: "crimson",  name: "CRIMSON DRAGON", body: "#5e0e18", accent: "#ffd27a", dark: "#2a060c", pattern: "flames", patternColor: "#c91830", glow: 0.75 },
  event:    { id: "event",    name: "EVENT FESTIVAL", body: "#14532d", accent: "#ffd23c", dark: "#0a2417", pattern: "wave", patternColor: "#ffd23c", glow: 0.8 },
};
export const SKIN_IDS = Object.keys(SKINS) as SkinId[];
export function isSkinId(v: unknown): v is SkinId {
  return typeof v === "string" && v in SKINS;
}

export type WeaponSkinMap = Record<string, SkinId>;
export const DEFAULT_SKINS: WeaponSkinMap = {
  pistol: "standard", shotgun: "standard", smg: "standard",
  rifle: "standard", sniper: "standard",
};
export function sanitizeSkins(raw: unknown): WeaponSkinMap {
  const out = { ...DEFAULT_SKINS };
  if (raw && typeof raw === "object") {
    for (const k of Object.keys(out)) {
      const v = (raw as Record<string, unknown>)[k];
      if (isSkinId(v)) out[k] = v;
    }
  }
  return out;
}
export const hexCss = (n: number) => `#${n.toString(16).padStart(6, "0")}`;

// ─── Per-character kits: unique Q ability, E ability and ultimate ───────────
// Balance: stronger effects = longer cooldown / higher ultimate cost (kills).
export type AbilityKind2 =
  | "dash" | "smoke" | "shield" | "heal" | "flash" | "shock" | "scan"
  | "slow" | "speed" | "grenade" | "teleport" | "drain" | "mine" | "armor";
export type UltKind =
  | "overdrive" | "phantom" | "aegis" | "rage" | "nova" | "revive"
  | "storm" | "barrage" | "frost" | "void" | "sunburst" | "gravity";
export interface AbilityDef { kind: AbilityKind2; name: string; cooldown: number; charges: number; power: number }
export interface KitDef {
  q: AbilityDef; e: AbilityDef;
  ult: { kind: UltKind; name: string; cost: number; duration: number };
}
export const KITS: Record<CharacterId, KitDef> = {
  vex:    { q: { kind: "dash", name: "BLADE DASH", cooldown: 8, charges: 2, power: 15 },
            e: { kind: "speed", name: "ADRENALINE", cooldown: 18, charges: 1, power: 1.45 },
            ult: { kind: "overdrive", name: "OVERDRIVE", cost: 3, duration: 7 } },
  sable:  { q: { kind: "smoke", name: "TWIN SMOKE", cooldown: 16, charges: 2, power: 2 },
            e: { kind: "scan", name: "SHADOW PING", cooldown: 22, charges: 1, power: 5 },
            ult: { kind: "phantom", name: "PHANTOM VEIL", cost: 4, duration: 6 } },
  rho:    { q: { kind: "shield", name: "AEGIS PLATE", cooldown: 18, charges: 1, power: 50 },
            e: { kind: "heal", name: "REPAIR PULSE", cooldown: 24, charges: 1, power: 35 },
            ult: { kind: "aegis", name: "FORTRESS", cost: 4, duration: 8 } },
  zayn:   { q: { kind: "speed", name: "STREET SPRINT", cooldown: 14, charges: 1, power: 1.6 },
            e: { kind: "flash", name: "STUN POP", cooldown: 20, charges: 1, power: 2.2 },
            ult: { kind: "rage", name: "STREET RAGE", cost: 3, duration: 8 } },
  mira:   { q: { kind: "flash", name: "STAR FLASH", cooldown: 18, charges: 1, power: 3 },
            e: { kind: "smoke", name: "PINK VEIL", cooldown: 20, charges: 1, power: 1 },
            ult: { kind: "nova", name: "SUPERNOVA", cost: 5, duration: 0 } },
  dante:  { q: { kind: "heal", name: "FIELD MEDIC", cooldown: 20, charges: 1, power: 45 },
            e: { kind: "shield", name: "GUARDIAN PLATE", cooldown: 22, charges: 1, power: 35 },
            ult: { kind: "revive", name: "SECOND CHANCE", cost: 5, duration: 0 } },
  yuna:   { q: { kind: "teleport", name: "BLINK", cooldown: 12, charges: 2, power: 8 },
            e: { kind: "dash", name: "WAVE DASH", cooldown: 10, charges: 1, power: 12 },
            ult: { kind: "storm", name: "TEMPEST", cost: 4, duration: 7 } },
  brix:   { q: { kind: "shock", name: "SEISMIC PULSE", cooldown: 16, charges: 1, power: 30 },
            e: { kind: "slow", name: "TAR FIELD", cooldown: 20, charges: 1, power: 4 },
            ult: { kind: "barrage", name: "DEMOLITION", cost: 5, duration: 0 } },
  sakura: { q: { kind: "slow", name: "PETAL STORM", cooldown: 18, charges: 1, power: 5 },
            e: { kind: "heal", name: "BLOSSOM MEND", cooldown: 24, charges: 1, power: 30 },
            ult: { kind: "frost", name: "SAKURA FROST", cost: 4, duration: 5 } },
  ren:    { q: { kind: "scan", name: "FROST SIGHT", cooldown: 16, charges: 1, power: 7 },
            e: { kind: "teleport", name: "ICE STEP", cooldown: 16, charges: 1, power: 6 },
            ult: { kind: "void", name: "VOID HUNT", cost: 4, duration: 8 } },
  hana:   { q: { kind: "grenade", name: "SUN GRENADE", cooldown: 14, charges: 2, power: 55 },
            e: { kind: "speed", name: "GOLDEN RUSH", cooldown: 18, charges: 1, power: 1.4 },
            ult: { kind: "sunburst", name: "SUNBURST", cost: 5, duration: 0 } },
  kai:    { q: { kind: "drain", name: "VOID DRAIN", cooldown: 18, charges: 1, power: 28 },
            e: { kind: "mine", name: "VOID MINE", cooldown: 20, charges: 2, power: 50 },
            ult: { kind: "gravity", name: "EVENT HORIZON", cost: 5, duration: 0 } },
};
