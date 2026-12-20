import { useId, useState } from "react";
import { t } from "./i18n";
import { WEAPONS, type WeaponId, type AttachmentMap, type PetId } from "./game/engine";
import {
CHARACTERS, CHARACTER_IDS, SKINS, SKIN_IDS, UNLOCK_PRICES, KITS, hexCss,
type CharacterDef, type CharacterId, type SkinId, type WeaponSkinMap,
} from "./game/looks";

// ─── Parametric SVG portrait: same look data the 3D model uses ──────────────
export function CharacterPortrait({ look, size = 96 }: { look: CharacterDef; size?: number }) {
  const skin = hexCss(look.skinTone);
  const hair = hexCss(look.hairColor);
  const outfit = hexCss(look.outfit);
  const dark = hexCss(look.outfitDark);
  const accent = hexCss(look.color);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg width={size} height={size} viewBox="0 0 120 120" role="img" aria-label={look.name}>
      <defs>
        <linearGradient id={`bg${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.55" />
          <stop offset="100%" stopColor="#0f1923" stopOpacity="0.9" />
        </linearGradient>
      </defs>
      <rect width="120" height="120" fill={`url(#bg${uid})`} />
      {/* long hair behind shoulders */}
      {look.hair === "long" && <rect x="34" y="34" width="52" height="62" rx="14" fill={hair} />}
      {look.hair === "ponytail" && <path d="M78 30 q16 22 8 52 l-10 0 q6 -28 -4 -46 Z" fill={hair} />}
      {look.hair === "twintails" && (
        <>
          <path d="M40 32 Q22 48 26 92 L38 92 Q34 56 44 40 Z" fill={hair} />
          <path d="M80 32 Q98 48 94 92 L82 92 Q86 56 76 40 Z" fill={hair} />
          <circle cx="40" cy="34" r="5" fill={accent} />
          <circle cx="80" cy="34" r="5" fill={accent} />
        </>
      )}
      {/* torso / jacket */}
      <path d={`M${60 - 30 * look.build} 120 L${60 - 26 * look.build} 88 Q60 76 ${60 + 26 * look.build} 88 L${60 + 30 * look.build} 120 Z`} fill={outfit} />
      <path d="M46 120 L50 90 L70 90 L74 120 Z" fill={dark} />
      <rect x="38" y="94" width="44" height="6" fill={accent} />
      {/* neck + head */}
      <rect x="53" y="70" width="14" height="16" rx="4" fill={skin} />
      <ellipse cx="38" cy="52" rx="5" ry="7" fill={skin} />
      <ellipse cx="82" cy="52" rx="5" ry="7" fill={skin} />
      <ellipse cx="60" cy="50" rx="22" ry="26" fill={skin} />
      {/* anime face: big sparkling eyes, lashes, blush, tiny nose/mouth */}
      <ellipse cx="50" cy="53" rx="5.2" ry="7.6" fill="#ffffff" />
      <ellipse cx="70" cy="53" rx="5.2" ry="7.6" fill="#ffffff" />
      <ellipse cx="50" cy="54" rx="3.9" ry="6.2" fill={hexCss(look.eyeColor)} />
      <ellipse cx="70" cy="54" rx="3.9" ry="6.2" fill={hexCss(look.eyeColor)} />
      <ellipse cx="50" cy="55" rx="1.8" ry="3.4" fill="#14101c" />
      <ellipse cx="70" cy="55" rx="1.8" ry="3.4" fill="#14101c" />
      <circle cx="48.4" cy="49.5" r="1.7" fill="#ffffff" />
      <circle cx="68.4" cy="49.5" r="1.7" fill="#ffffff" />
      <circle cx="52" cy="58" r="0.9" fill="#ffffff" opacity="0.85" />
      <circle cx="72" cy="58" r="0.9" fill="#ffffff" opacity="0.85" />
      <path d="M44 47 Q50 43.5 56 47" fill="none" stroke="#1c1420" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M64 47 Q70 43.5 76 47" fill="none" stroke="#1c1420" strokeWidth="3.2" strokeLinecap="round" />
      <path d="M44 41 L56 39.5" stroke={hair} strokeWidth="2.6" strokeLinecap="round" />
      <path d="M64 39.5 L76 41" stroke={hair} strokeWidth="2.6" strokeLinecap="round" />
      <ellipse cx="42" cy="63" rx="5" ry="2.8" fill="#ff9eb8" opacity="0.55" />
      <ellipse cx="78" cy="63" rx="5" ry="2.8" fill="#ff9eb8" opacity="0.55" />
      <circle cx="60" cy="62" r="1.3" fill={skin} style={{ filter: "brightness(0.8)" }} />
      {look.accessory !== "mask" && (
        <path d="M56 69 Q60 72 64 69" fill="none" stroke="#c95a6e" strokeWidth="2.4" strokeLinecap="round" />
      )}
      {/* facial hair */}
      {look.facialHair === "beard" && look.accessory !== "mask" && (
        <path d="M40 54 Q40 80 60 81 Q80 80 80 54 Q74 72 60 73 Q46 72 40 54 Z" fill={hair} />
      )}
      {look.facialHair === "mustache" && <rect x="50" y="63" width="20" height="5" rx="2.5" fill={hair} />}
      {look.facialHair === "goatee" && (
        <>
          <rect x="51" y="63" width="18" height="4.5" rx="2" fill={hair} />
          <path d="M53 70 L67 70 L64 81 L56 81 Z" fill={hair} />
        </>
      )}
      {/* hair styles */}
      {look.hair === "spiky" && (
        <path d="M38 44 L42 22 L50 34 L56 16 L63 32 L70 18 L76 34 L82 26 L82 46 Q60 30 38 44 Z" fill={hair} />
      )}
      {look.hair === "long" && <path d="M37 52 Q36 24 60 23 Q84 24 83 52 Q76 34 60 34 Q44 34 37 52 Z" fill={hair} />}
      {look.hair === "mohawk" && (
        <>
          <path d="M39 42 Q42 26 60 25 Q78 26 81 42 Q60 32 39 42 Z" fill={hair} opacity="0.85" />
          <path d="M54 34 L56 10 L62 24 L66 8 L68 34 Q61 29 54 34 Z" fill={hair} />
        </>
      )}
      {look.hair === "ponytail" && <path d="M38 46 Q40 24 60 23 Q80 24 82 46 Q70 32 60 32 Q48 32 38 46 Z" fill={hair} />}
      {look.hair === "buzz" && <path d="M39 44 Q41 25 60 24 Q79 25 81 44 Q60 33 39 44 Z" fill={hair} />}
      {(look.hair === "short" || look.hair === "twintails") && (
        <path d="M37 50 Q36 22 60 21 Q84 22 83 50 Q78 32 60 31 Q42 32 37 50 Z" fill={hair} />
      )}
      {/* anime bangs + ahoge */}
      {look.hair !== "mohawk" && look.accessory !== "cap" && (
        <path d="M39 42 L46 30 L52 41 L60 29 L68 41 L74 30 L81 42 Q60 33 39 42 Z" fill={hair} />
      )}
      {look.ahoge && (
        <path d="M60 22 Q64 8 76 10" fill="none" stroke={hair} strokeWidth="3.4" strokeLinecap="round" />
      )}
      {look.hair === "bun" && (
        <>
          <circle cx="60" cy="18" r="10" fill={hair} />
          <circle cx="60" cy="26" r="4" fill={accent} />
          <path d="M38 46 Q40 24 60 23 Q80 24 82 46 Q70 32 60 32 Q48 32 38 46 Z" fill={hair} />
        </>
      )}
      {look.hair === "curly" && (
        <g fill={hair}>
          <circle cx="42" cy="38" r="9" /><circle cx="50" cy="29" r="10" />
          <circle cx="62" cy="26" r="10" /><circle cx="73" cy="30" r="10" />
          <circle cx="79" cy="40" r="9" /><circle cx="56" cy="34" r="9" />
          <circle cx="68" cy="36" r="9" />
        </g>
      )}
      {/* accessories */}
      {look.accessory === "cap" && (
        <>
          <path d="M37 40 Q40 20 60 19 Q80 20 83 40 Z" fill={accent} />
          <ellipse cx="60" cy="41" rx="27" ry="4.5" fill={accent} />
        </>
      )}
      {look.accessory === "headband" && <path d="M38 40 Q60 30 82 40 L82 47 Q60 37 38 47 Z" fill={accent} />}
      {look.accessory === "headset" && (
        <>
          <path d="M37 52 Q37 22 60 21 Q83 22 83 52" fill="none" stroke={dark} strokeWidth="5" />
          <rect x="31" y="46" width="10" height="16" rx="4" fill={dark} />
          <rect x="79" y="46" width="10" height="16" rx="4" fill={dark} />
          <circle cx="36" cy="54" r="2.6" fill={accent} />
          <path d="M82 62 Q76 72 66 71" fill="none" stroke={dark} strokeWidth="3" strokeLinecap="round" />
        </>
      )}
      {look.accessory === "glasses" && (
        <g fill="none" stroke="#14181f" strokeWidth="2.6">
          <circle cx="51" cy="50" r="8.5" /><circle cx="69" cy="50" r="8.5" />
          <path d="M59.5 49 L60.5 49 M42.5 48 L38 45 M77.5 48 L82 45" />
        </g>
      )}
      {look.accessory === "mask" && (
        <>
          <path d="M42 58 L78 58 L74 78 Q60 84 46 78 Z" fill={dark} />
          <rect x="43" y="61" width="34" height="5" fill={accent} />
        </>
      )}
    </svg>
  );
}

// ─── Stylish gun silhouette painted with the skin ───────────────────────────
export function GunPreview({ skinId, width = 220 }: { skinId: SkinId; width?: number }) {
  const skin = SKINS[skinId];
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const gunPath =
    "M8 30 L52 28 L58 20 L86 20 L92 27 L150 25 L196 22 L212 24 L212 30 L168 33 L164 44 L152 44 L150 34 L118 35 L112 56 L98 57 L94 36 L70 37 L62 50 L48 48 L52 36 L20 38 L10 40 Z";
  return (
    <svg width={width} height={width * 0.32} viewBox="0 0 220 70" role="img" aria-label={skin.name}>
      <defs>
        <linearGradient id={`gun${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={skin.patternColor} />
          <stop offset="55%" stopColor={skin.body} />
          <stop offset="100%" stopColor={skin.dark} />
        </linearGradient>
        <clipPath id={`clip${uid}`}><path d={gunPath} /></clipPath>
      </defs>
      <path d={gunPath} fill={`url(#gun${uid})`} stroke="rgba(0,0,0,0.55)" strokeWidth="1.5" />
      <g clipPath={`url(#clip${uid})`}>
        {skin.pattern === "stripes" && (
          <g stroke={skin.patternColor} strokeWidth="7" opacity="0.85">
            {[-30, 0, 30, 60, 90, 120, 150, 180, 210].map((x) => (
              <line key={x} x1={x} y1="70" x2={x + 34} y2="0" />
            ))}
          </g>
        )}
        {skin.pattern === "flames" && (
          <g fill={skin.patternColor} opacity="0.9">
            {[24, 58, 92, 126, 160, 190].map((x, i) => (
              <path key={x} d={`M${x} 62 Q${x + 4} ${34 - (i % 3) * 6} ${x + 12} ${20 + (i % 2) * 8} Q${x + 15} 44 ${x + 20} 62 Z`} />
            ))}
          </g>
        )}
        {skin.pattern === "camo" && (
          <g fill={skin.patternColor} opacity="0.75">
            {[[30, 32, 15], [66, 26, 12], [98, 40, 16], [132, 28, 13], [168, 36, 15], [196, 26, 11], [52, 44, 10], [148, 46, 10]].map(([cx, cy, r], i) => (
              <ellipse key={i} cx={cx} cy={cy} rx={r} ry={(r ?? 10) * 0.55} transform={`rotate(${i * 37} ${cx} ${cy})`} />
            ))}
          </g>
        )}
        {skin.pattern === "hex" && (
          <g fill="none" stroke={skin.patternColor} strokeWidth="2" opacity="0.8">
            {[26, 52, 78, 104, 130, 156, 182, 204].map((cx) => (
              <circle key={cx} cx={cx} cy={cx % 52 === 0 ? 27 : 38} r="11" />
            ))}
          </g>
        )}
        {skin.pattern === "wave" && (
          <g fill="none" stroke={skin.patternColor} strokeWidth="6" opacity="0.85">
            {[22, 34, 46].map((y) => (
              <path key={y} d={`M0 ${y} Q 36 ${y - 12} 72 ${y} T 144 ${y} T 220 ${y}`} />
            ))}
          </g>
        )}
        <rect x="0" y="20" width="220" height="4" fill={skin.accent} />
      </g>
      <rect x="86" y="12" width="16" height="9" fill={skin.dark} />
      <circle cx="94" cy="16" r="2.4" fill={skin.accent} />
      <rect x="196" y="23" width="16" height="7" fill={skin.accent} opacity="0.9" />
    </svg>
  );
}

const WEAPON_IDS: WeaponId[] = ["pistol", "shotgun", "smg", "rifle", "sniper"];
const DESC_KEY: Record<CharacterId, string> = {
  vex: "vexDesc", sable: "sableDesc", rho: "rhoDesc",
  zayn: "descZayn", mira: "descMira", dante: "descDante",
  yuna: "descYuna", brix: "descBrix", sakura: "descSakura", ren: "descRen",
  hana: "descHana", kai: "descKai",
};

export interface LoadoutProps {
  character: CharacterId;
  setCharacter: (c: CharacterId) => void;
  skins: WeaponSkinMap;
  setSkin: (weapon: WeaponId, skin: SkinId) => void;
  applyAll: (skin: SkinId) => void;
  onClose: () => void;
  coins: number;
  unlocked: string[];
  onUnlock: (item: string) => Promise<boolean>;
  attachments: AttachmentMap;
  onAttachments: (a: AttachmentMap) => void;
  pet: PetId;
  onPet: (pet: PetId) => void;
}

export function LoadoutScreen(p: LoadoutProps) {
  const [tab, setTab] = useState<"characters" | "skins" | "attachments">("characters");
  const [msg, setMsg] = useState("");
  const [genderFilter, setGenderFilter] = useState<"all" | "girl" | "boy">("all");
  const [weapon, setWeapon] = useState<WeaponId>("rifle");
  const look = CHARACTERS[p.character];
  const weaponSkin = p.skins[weapon] ?? "standard";

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end sm:justify-center bg-gradient-to-t from-[#0f1923]/96 via-[#0f1923]/45 to-transparent sm:bg-gradient-to-r sm:from-transparent sm:via-[#0f1923]/35 sm:to-[#0f1923]/94">
      <div className="sm:ml-auto sm:w-[56%] lg:w-[50%] max-h-[60dvh] sm:max-h-full overflow-y-auto px-4 pt-4 pb-safe sm:py-8 sm:pr-8">
        <div className="flex items-center gap-3">
          <button type="button" onClick={p.onClose}
            className="bg-white/12 px-3.5 py-2 font-black tracking-widest text-sm hover:bg-[#ff4655] hover:text-white">
            {t("back")}
          </button>
          <h2 className="text-2xl sm:text-4xl font-black italic tracking-tight drop-shadow">
            {t("charactersSkins")}
          </h2>
        </div>
        <p className="mt-1.5 text-sm text-white/70">{t("loadoutHint")}</p>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="bg-black/55 px-3 py-1 font-black">🪙 {p.coins} {t("coins")}</span>
          {msg && <span role="status" className="font-bold text-[#ffd23c] text-sm">{msg}</span>}
        </div>

        <div className="mt-3 flex" role="tablist" aria-label={t("charactersSkins")}>
          {(["characters", "skins", "attachments"] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={`flex-1 px-3 py-2.5 font-black tracking-widest text-sm sm:text-base ${tab === id ? "bg-[#ff4655] text-white" : "bg-white/10 text-white/70 hover:bg-white/20"}`}
              style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
              {id === "characters" ? `👤 ${t("characters")}` : id === "skins" ? `🔫 ${t("weaponSkins")}` : t("attachments")}
            </button>
          ))}
        </div>

        {tab === "characters" ? (
          <>
            <div className="mt-3 flex items-center gap-3 bg-black/50 border-l-4 p-3"
              style={{ borderColor: hexCss(look.color) }}>
              <CharacterPortrait look={look} size={72} />
              <div className="min-w-0">
                <div className="text-[10px] font-black tracking-widest text-white/55">{t("yourCharacter")}</div>
                <div className="text-3xl font-black italic leading-none">
                  {look.name}{" "}
                  <span className="text-sm not-italic tracking-widest" style={{ color: hexCss(look.color) }}>
                    {t(look.role)}
                  </span>
                </div>
                <div className="text-sm text-white/75 mt-1">{t(DESC_KEY[look.id])}</div>
                <div className="mt-2 space-y-1 text-xs font-bold">
                  <div><span className="bg-[#ece8e1] text-[#0f1923] px-1.5 py-0.5 font-black">Q</span>{" "}
                    <b>{KITS[look.id].q.name}</b>
                    <span className="text-white/50"> · {KITS[look.id].q.charges}× · {KITS[look.id].q.cooldown}s</span></div>
                  <div><span className="bg-[#ece8e1] text-[#0f1923] px-1.5 py-0.5 font-black">E</span>{" "}
                    <b>{KITS[look.id].e.name}</b>
                    <span className="text-white/50"> · {KITS[look.id].e.charges}× · {KITS[look.id].e.cooldown}s</span></div>
                  <div><span className="bg-[#ffb020] text-[#231600] px-1.5 py-0.5 font-black">X</span>{" "}
                    <b className="text-[#ffd23c]">{KITS[look.id].ult.name}</b>
                    <span className="text-white/50"> · {t("ultimate")} {KITS[look.id].ult.cost}☠</span></div>
                </div>
              </div>
            </div>
            <div className="mt-3 flex gap-1.5" role="group" aria-label={t("characters")}>
              {([["all", t("allChars")], ["girl", t("girls")], ["boy", t("boys")]] as const).map(([id, label]) => (
                <button key={id} type="button" onClick={() => setGenderFilter(id)}
                  aria-pressed={genderFilter === id}
                  className={`flex-1 py-2 font-black tracking-widest text-sm ${genderFilter === id ? "bg-[#ece8e1] text-[#0f1923]" : "bg-white/10 text-white/70 hover:bg-white/20"}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-2 grid grid-cols-4 gap-2" role="group" aria-label={t("characters")}>
              {CHARACTER_IDS
                .filter((id) => genderFilter === "all" || CHARACTERS[id].gender === genderFilter)
                .map((id) => {
                const c = CHARACTERS[id];
                const sel = p.character === id;
                const price = UNLOCK_PRICES[`char:${id}`];
                const locked = price !== undefined && !p.unlocked.includes(`char:${id}`) && !sel;
                return (
                  <button key={id} type="button" aria-pressed={sel}
                    onClick={async () => {
                      if (!locked) { p.setCharacter(id); return; }
                      if (p.coins < (price ?? 0)) { setMsg(t("notEnoughCoins")); return; }
                      if (await p.onUnlock(`char:${id}`)) { p.setCharacter(id); setMsg(`✓ ${c.name}`); }
                      else setMsg(t("notEnoughCoins"));
                    }}
                    aria-label={`${c.name} — ${t(c.role)}`}
                    className={`relative text-center border-t-4 pb-1.5 transition-all ${sel ? "bg-white/18 ring-2" : "bg-black/45 hover:bg-white/12"}`}
                    style={{
                      borderColor: hexCss(c.color),
                      ["--tw-ring-color" as string]: hexCss(c.color),
                      clipPath: "polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%)",
                    }}>
                    <span className="block [&>svg]:w-full [&>svg]:h-auto">
                      <CharacterPortrait look={c} size={120} />
                    </span>
                    <span className="block font-black italic leading-tight">{c.name}</span>
                    <span className="block text-[10px] font-black tracking-widest" style={{ color: hexCss(c.color) }}>
                      {c.gender === "girl" ? "👧 " : "👦 "}{sel ? t("equipped") : locked ? t("unlockFor", { n: price ?? 0 }) : t(c.role)}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : tab === "skins" ? (
          <>
            <div className="mt-3 flex gap-1.5 flex-wrap" role="group" aria-label={t("weaponSkins")}>
              {WEAPON_IDS.map((w) => (
                <button key={w} type="button" onClick={() => setWeapon(w)} aria-pressed={weapon === w}
                  className={`flex-1 min-w-[92px] px-2 py-2 text-xs sm:text-sm font-black tracking-wider ${weapon === w ? "bg-[#ece8e1] text-[#0f1923]" : "bg-white/10 text-white/75 hover:bg-white/20"}`}>
                  {WEAPONS[w].name}
                </button>
              ))}
            </div>
            <div className="mt-3 bg-black/55 border-t-4 p-3 text-center"
              style={{ borderColor: SKINS[weaponSkin].accent }}>
              <div className="text-[10px] font-black tracking-widest text-white/55">
                {t("pickSkinFor", { w: WEAPONS[weapon].name })}
              </div>
              <div className="flex justify-center py-1 [&>svg]:max-w-full [&>svg]:h-auto">
                <GunPreview skinId={weaponSkin} width={340} />
              </div>
              <div className="text-xl font-black italic" style={{ color: SKINS[weaponSkin].accent }}>
                {SKINS[weaponSkin].name}
              </div>
              <button type="button" onClick={() => p.applyAll(weaponSkin)}
                className="mt-2 bg-white/12 px-4 py-2 text-sm font-black tracking-widest hover:bg-[#00c4b3] hover:text-[#04211d]">
                {t("applyAll")}
              </button>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label={t("pickSkinFor", { w: WEAPONS[weapon].name })}>
              {SKIN_IDS.map((id) => {
                const skin = SKINS[id];
                const sel = weaponSkin === id;
                const price = UNLOCK_PRICES[`skin:${id}`];
                const locked = price !== undefined && !p.unlocked.includes(`skin:${id}`) && !sel;
                return (
                  <button key={id} type="button" aria-pressed={sel}
                    onClick={async () => {
                      if (!locked) { p.setSkin(weapon, id); return; }
                      if (p.coins < (price ?? 0)) { setMsg(t("notEnoughCoins")); return; }
                      if (await p.onUnlock(`skin:${id}`)) { p.setSkin(weapon, id); setMsg(`✓ ${skin.name}`); }
                      else setMsg(t("notEnoughCoins"));
                    }}
                    aria-label={`${skin.name} — ${WEAPONS[weapon].name}`}
                    className={`text-left p-2 border-t-4 transition-all ${sel ? "bg-white/18 ring-2 ring-white/70" : "bg-black/45 hover:bg-white/12"}`}
                    style={{ borderColor: skin.accent, clipPath: "polygon(0 0,100% 0,100% calc(100% - 10px),calc(100% - 10px) 100%,0 100%)" }}>
                    <span className="block [&>svg]:w-full [&>svg]:h-auto">
                      <GunPreview skinId={id} width={200} />
                    </span>
                    <span className="flex items-center gap-1.5 font-black italic text-sm leading-tight">
                      <span className="inline-block h-3 w-3 shrink-0 rounded-full border border-white/40"
                        style={{ background: `linear-gradient(135deg, ${skin.body} 50%, ${skin.accent} 50%)` }} />
                      {skin.name}
                    </span>
                    {sel
                      ? <span className="block text-[10px] font-black tracking-widest text-[#00c4b3]">{t("equipped")}</span>
                      : locked
                        ? <span className="block text-[10px] font-black tracking-widest text-[#ffd23c]">{t("unlockFor", { n: price ?? 0 })}</span>
                        : null}
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            <div className="mt-3 space-y-2">
              {WEAPON_IDS.map((w) => (
                <div key={w} className="bg-black/50 p-3">
                  <div className="font-black italic">{WEAPONS[w].name}</div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {(["scope", "silencer", "grip"] as const).map((att) => {
                      const on = p.attachments[w][att];
                      return (
                        <button key={att} type="button" aria-pressed={on}
                          aria-label={`${WEAPONS[w].name} ${t(att)}`}
                          onClick={() => p.onAttachments({
                            ...p.attachments,
                            [w]: { ...p.attachments[w], [att]: !on },
                          })}
                          className={`px-3 py-2 text-sm font-black ${on ? "bg-[#00c4b3] text-[#04211d]" : "bg-white/10 text-white/70 hover:bg-white/20"}`}>
                          {att === "scope" ? "🔭" : att === "silencer" ? "🤫" : "✊"} {t(att)} {on ? "✓" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 bg-black/50 p-3">
              <div className="font-black tracking-widest">{t("pet")}</div>
              <div className="mt-2 flex flex-wrap gap-1.5" role="group" aria-label={t("pet")}>
                {([["none", "🚫 —"], ["cat", `🐱 ${t("petCat")}`], ["bunny", `🐰 ${t("petBunny")}`], ["fox", `🦊 ${t("petFox")}`]] as [PetId, string][]).map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={p.pet === id} onClick={() => p.onPet(id)}
                    className={`px-3.5 py-2.5 font-black ${p.pet === id ? "bg-[#ff4655] text-white" : "bg-white/10 text-white/70 hover:bg-white/20"}`}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        <p className="mt-3 mb-2 text-sm font-bold text-[#7fe7dc]">{t("loadoutSaved")}</p>
      </div>
    </div>
  );
}
