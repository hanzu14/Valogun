import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { t, setLang, isLang, LANG_OPTIONS, type Lang } from "./i18n";
import {
Engine, WEAPONS, MAPS,
type HudState, type WeaponId, type AgentId, type Difficulty, type TeamSize, type MapId,
type GameVariant, type WeatherId, type PetId, type AttachmentMap, type RemotePlayer, type Quality,
} from "./game/engine";
import {
CHARACTERS, SKINS, isCharacterId, sanitizeSkins, hexCss,
type CharacterId, type SkinId, type WeaponSkinMap,
} from "./game/looks";
import { LoadoutScreen, CharacterPortrait, GunPreview } from "./Loadout";
import { Hub, parseProfile, rankName, EMPTY_PROFILE, saveReplay, type Profile } from "./Hub";
import { UNLOCK_PRICES } from "./game/looks";

const FIELDS = actionFields<typeof Actions>();

const DEFAULT_ATTACHMENTS: AttachmentMap = {
  pistol: { scope: false, silencer: false, grip: false },
  shotgun: { scope: false, silencer: false, grip: false },
  smg: { scope: false, silencer: false, grip: false },
  rifle: { scope: false, silencer: false, grip: false },
  sniper: { scope: false, silencer: false, grip: false },
};
function parseAttachments(raw: Record<string, unknown> | undefined): { map: AttachmentMap; pet: PetId } {
  const map = structuredClone(DEFAULT_ATTACHMENTS);
  if (raw) {
    for (const w of Object.keys(map) as WeaponId[]) {
      const v = raw[w] as Record<string, unknown> | undefined;
      if (v) map[w] = { scope: v.scope === true, silencer: v.silencer === true, grip: v.grip === true };
    }
  }
  const pet = raw?.pet;
  return { map, pet: pet === "cat" || pet === "bunny" || pet === "fox" ? pet : "none" };
}
function guestProfile(): Profile {
  try {
    const raw = localStorage.getItem("sp-guest-profile");
    if (raw) return parseProfile(raw);
  } catch { /* fresh */ }
  return { ...EMPTY_PROFILE };
}
function currentEvent(): string | null {
  const now = new Date();
  const m = now.getMonth() + 1; const d = now.getDate();
  if ((m === 12 && d >= 25) || (m === 1 && d <= 5)) return "🎆 New Year Event";
  if (m === 3 && d >= 18 && d <= 24) return "🌙 Eid Event";
  if (m === 8 && d >= 10 && d <= 16) return "🇵🇰 Independence Event";
  return null;
}

// Touch controls only when touch is the PRIMARY pointer. The old check
// (maxTouchPoints > 0) also matched touchscreen laptops, which disabled
// pointer lock entirely — that is why the mouse would not look around.
function initialTouchMode(): boolean {
  if (typeof window === "undefined") return false;
  const coarse = window.matchMedia?.("(pointer: coarse)").matches ?? false;
  const fine = window.matchMedia?.("(pointer: fine)").matches ?? false;
  return coarse && !fine;
}

interface Identity { kind: "account" | "guest"; name: string }

function fmtTime(s: number) {
  const m = Math.floor(s / 60); const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, "0")}`;
}
function clampNum(v: number, lo: number, hi: number, fallback: number) {
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : fallback;
}
// Language is remembered per account (and once for guests) so the picker
// shows right after login only until a choice exists for that identity.
function langKey(id: Identity): string {
  return id.kind === "account" ? `sp-lang:account:${id.name.toLowerCase()}` : "sp-lang:guest";
}
function savedLangFor(id: Identity): Lang | null {
  const v = localStorage.getItem(langKey(id));
  return isLang(v) ? v : null;
}
function initialLang(): Lang {
  const v = localStorage.getItem("sp-lang:last");
  return isLang(v) ? v : "roman";
}

// Character + weapon skins are saved per account (server + local cache)
// and once for guests (local), like the language choice.
function loadoutKey(id: Identity): string {
  return id.kind === "account" ? `sp-loadout:account:${id.name.toLowerCase()}` : "sp-loadout:guest";
}
interface Loadout { character: CharacterId; skins: WeaponSkinMap }
function parseLoadout(character: unknown, skinsRaw: unknown): Loadout | null {
  if (!isCharacterId(character)) return null;
  let skins: unknown = skinsRaw;
  if (typeof skinsRaw === "string") {
    try { skins = JSON.parse(skinsRaw || "{}"); } catch { skins = {}; }
  }
  return { character, skins: sanitizeSkins(skins) };
}
function savedLoadoutFor(id: Identity): Loadout | null {
  try {
    const raw = JSON.parse(localStorage.getItem(loadoutKey(id)) || "null") as
      { character?: unknown; skins?: unknown } | null;
    return raw ? parseLoadout(raw.character, raw.skins) : null;
  } catch { return null; }
}

interface Stats { matches: number; wins: number; kills: number }
function loadStats(): Stats {
  try {
    const raw = JSON.parse(localStorage.getItem("sp-stats") || "{}") as Partial<Stats>;
    return { matches: raw.matches ?? 0, wins: raw.wins ?? 0, kills: raw.kills ?? 0 };
  } catch { return { matches: 0, wins: 0, kills: 0 }; }
}

interface StoredSession { code: string; playerId: string; token: string; at: number }
function loadStoredSession(): StoredSession | null {
  try {
    const raw = JSON.parse(localStorage.getItem("sp-last-match") || "null") as StoredSession | null;
    if (raw && raw.code && raw.playerId && raw.token && Date.now() - raw.at < 30 * 60_000) return raw;
  } catch { /* none */ }
  return null;
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const minimapRef = useRef<HTMLCanvasElement>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [screen, setScreen] = useState<"login" | "language" | "menu" | "loadout" | "hub" | "playing">("login");
  const [overlay, setOverlay] = useState<"" | "buy" | "pause" | "score" | "controls">("");
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [lang, setLangState] = useState<Lang>(() => { const l = initialLang(); setLang(l); return l; });
  const [authChecking, setAuthChecking] = useState(() => !!localStorage.getItem("sp-token"));
  const [touchMode, setTouchMode] = useState(initialTouchMode);
  const [pointerLocked, setPointerLocked] = useState(false);
  const [lockUnavailable, setLockUnavailable] = useState(false);
  const name = identity?.name ?? "Ali";
  const [agent, setAgent] = useState<AgentId>(() => {
    const v = localStorage.getItem("sp-agent");
    return isCharacterId(v) ? v : "vex";
  });
  const [skins, setSkins] = useState<WeaponSkinMap>(() => {
    try { return sanitizeSkins(JSON.parse(localStorage.getItem("sp-skins") || "{}")); }
    catch { return sanitizeSkins(null); }
  });
  const [difficulty, setDifficulty] = useState<Difficulty>(() => {
    const v = localStorage.getItem("sp-diff");
    if (v === "normal") return "medium"; // renamed difficulty
    return v === "easy" || v === "medium" || v === "hard" || v === "pro" ? v : "medium";
  });
  const [teamSize, setTeamSize] = useState<TeamSize>(() => {
    const saved = Number(localStorage.getItem("sp-teamsize"));
    return ([1, 2, 3, 4] as TeamSize[]).includes(saved as TeamSize) ? (saved as TeamSize) : 3;
  });
  const [mapId, setMapId] = useState<MapId>(() => {
    const v = localStorage.getItem("sp-map");
    return v === "dustyard" || v === "neonport" || v === "frostline" || v === "sakura" || v === "emberfall" ? v : "dustyard";
  });
  const [variant, setVariant] = useState<GameVariant>("spike");
  const [ranked, setRanked] = useState(false);
  const [weather, setWeather] = useState<WeatherId>(() => {
    const v = localStorage.getItem("sp-weather");
    return v === "rain" || v === "snow" || v === "night" || v === "cycle" ? v : "clear";
  });
  const [profile, setProfileState] = useState<Profile>(() => guestProfile());
  const [attachments, setAttachments] = useState<AttachmentMap>(DEFAULT_ATTACHMENTS);
  const [pet, setPet] = useState<PetId>("none");
  const [roomSettings, setRoomSettings] = useState({ targetKills: 20, matchMinutes: 5, weaponsPreset: "all" as "all" | "pistol" | "nosniper" });
  const [lastRoomCode, setLastRoomCode] = useState("");
  const [tournament, setTournament] = useState<{ stage: number; alive: boolean; champion: boolean } | null>(null);
  const [rewardMsg, setRewardMsg] = useState("");
  const onlineInfo = useRef<{ code: string; playerId: string; token: string; players: RemotePlayer[] } | null>(null);
  const spectateTimer = useRef<number | null>(null);
  const matchModeRef = useRef<string>("spike");
  const reportedRef = useRef(false);
  const [modeTab, setModeTab] = useState<"offline" | "online">("offline");
  const [joinCode, setJoinCode] = useState("");
  const [onlineError, setOnlineError] = useState("");
  const [sensitivity, setSensitivity] = useState(() =>
    clampNum(Number(localStorage.getItem("sp-sens") || 1), 0.3, 2.5, 1));
  const [volume, setVolume] = useState(() =>
    clampNum(Number(localStorage.getItem("sp-vol") || 0.8), 0, 1, 0.8));
  const [quality, setQuality] = useState<Quality>(() => {
    const v = localStorage.getItem("sp-quality");
    if (v === "low" || v === "medium" || v === "high" || v === "ultra") return v;
    return initialTouchMode() ? "low" : "high"; // phones start smooth
  });
  const [musicOn, setMusicOn] = useState(() => localStorage.getItem("sp-music") !== "0");
  const [aimAssist, setAimAssist] = useState(() => {
    const v = localStorage.getItem("sp-aim");
    return v === null ? initialTouchMode() : v === "1";
  });
  const [dataSaver, setDataSaver] = useState(() => localStorage.getItem("sp-data") === "1");
  const [streamer, setStreamer] = useState(() => localStorage.getItem("sp-streamer") === "1");
  const [showTutorialPrompt, setShowTutorialPrompt] = useState(
    () => localStorage.getItem("sp-tutorial-done") !== "1");
  const [rejoinSession, setRejoinSession] = useState<StoredSession | null>(() => loadStoredSession());
  const weekly = useQuery({
    queryKey: ["weeklyEvent"], queryFn: () => api.weeklyEvent({}),
    enabled: screen === "menu", refetchInterval: 120000,
  });
  const [stats, setStats] = useState<Stats>(loadStats);
  const statsRecorded = useRef(false);
  const scoreReturn = useRef<"" | "pause">("");
  const intentionalUnlock = useRef(false);
  const screenRef = useRef(screen); screenRef.current = screen;
  const overlayRef = useRef(overlay); overlayRef.current = overlay;

  const setProfile = useCallback((next: Profile) => {
    setProfileState(next);
    const { map, pet: nextPet } = parseAttachments(next.attachments);
    setAttachments(map); setPet(nextPet);
    engineRef.current?.setAttachments(map);
    engineRef.current?.setPet(nextPet);
  }, []);

  const rooms = useQuery({
    queryKey: ["rooms"], queryFn: () => api.listRooms({}),
    enabled: screen === "menu" && modeTab === "online", refetchInterval: 6000,
  });

  useEffect(() => {
    if (!canvasRef.current) return;
    const engine = new Engine({
      canvas: canvasRef.current,
      onHud: (h) => setHud(h),
      sensitivity, volume, quality,
    });
    engine.setMap(mapId);
    engine.setWeather(weather);
    engine.setMusic(musicOn);
    engine.setAimAssist(aimAssist);
    engine.setDataSaver(dataSaver);
    engineRef.current = engine;
    return () => { engine.dispose(); engineRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { if (engineRef.current) engineRef.current.sensitivity = sensitivity; localStorage.setItem("sp-sens", String(sensitivity)); }, [sensitivity]);
  useEffect(() => { if (engineRef.current) engineRef.current.volume = volume; localStorage.setItem("sp-vol", String(volume)); }, [volume]);
  useEffect(() => { localStorage.setItem("sp-agent", agent); }, [agent]);
  useEffect(() => { localStorage.setItem("sp-skins", JSON.stringify(skins)); }, [skins]);
  // keep the 3D engine (viewmodel, preview) in sync with the loadout
  useEffect(() => { engineRef.current?.setLoadout(agent, skins); }, [agent, skins]);
  useEffect(() => {
    engineRef.current?.setWeather(weather);
    localStorage.setItem("sp-weather", weather);
  }, [weather]);
  useEffect(() => { engineRef.current?.setAttachments(attachments); }, [attachments]);
  useEffect(() => { engineRef.current?.setPet(pet); }, [pet]);
  useEffect(() => {
    engineRef.current?.setPreview(screen === "loadout");
  }, [screen]);
  useEffect(() => { localStorage.setItem("sp-diff", difficulty); }, [difficulty]);
  useEffect(() => {
    localStorage.setItem("sp-quality", quality);
    engineRef.current?.setQuality(quality);
  }, [quality]);
  useEffect(() => {
    localStorage.setItem("sp-music", musicOn ? "1" : "0");
    engineRef.current?.setMusic(musicOn);
  }, [musicOn]);
  useEffect(() => {
    localStorage.setItem("sp-aim", aimAssist ? "1" : "0");
    engineRef.current?.setAimAssist(aimAssist);
  }, [aimAssist]);
  useEffect(() => {
    localStorage.setItem("sp-data", dataSaver ? "1" : "0");
    engineRef.current?.setDataSaver(dataSaver);
  }, [dataSaver]);
  useEffect(() => { localStorage.setItem("sp-streamer", streamer ? "1" : "0"); }, [streamer]);
  useEffect(() => {
    localStorage.setItem("sp-map", mapId);
    if (screenRef.current !== "playing") engineRef.current?.setMap(mapId); // live menu preview
  }, [mapId]);

  const applyLang = useCallback((l: Lang, id?: Identity | null) => {
    setLang(l); setLangState(l);
    localStorage.setItem("sp-lang:last", l);
    if (id) localStorage.setItem(langKey(id), l);
    engineRef.current?.pushHudPublic();
  }, []);

  const persistLoadout = useCallback((id: Identity | null, next: Loadout) => {
    if (id) localStorage.setItem(loadoutKey(id), JSON.stringify(next));
    if (id?.kind === "account") {
      const token = localStorage.getItem("sp-token");
      if (token) {
        void api.saveLoadout({
          token, character: next.character,
          skins: next.skins as Record<WeaponId, SkinId>,
        }).catch(() => undefined);
      }
    }
  }, []);
  const applyLoadout = useCallback((next: Loadout, id: Identity | null) => {
    setAgent(next.character);
    setSkins(next.skins);
    engineRef.current?.setLoadout(next.character, next.skins);
    if (id) localStorage.setItem(loadoutKey(id), JSON.stringify(next));
  }, []);
  const changeCharacter = useCallback((character: CharacterId) => {
    setAgent(character);
    setSkins((prev) => { persistLoadout(identity, { character, skins: prev }); return prev; });
  }, [identity, persistLoadout]);
  const changeSkin = useCallback((weapon: WeaponId, skin: SkinId) => {
    setSkins((prev) => {
      const next = { ...prev, [weapon]: skin };
      persistLoadout(identity, { character: agent, skins: next });
      return next;
    });
  }, [identity, agent, persistLoadout]);
  const applySkinAll = useCallback((skin: SkinId) => {
    const next: WeaponSkinMap = {
      pistol: skin, shotgun: skin, smg: skin, rifle: skin, sniper: skin,
    };
    setSkins(next);
    persistLoadout(identity, { character: agent, skins: next });
  }, [identity, agent, persistLoadout]);

  // After login/register/guest: language picker first, unless this
  // account/guest already chose one before.
  const enterAs = useCallback((id: Identity, token?: string, serverLoadout?: Loadout | null, serverProfile?: string) => {
    if (token) localStorage.setItem("sp-token", token);
    else localStorage.removeItem("sp-token");
    localStorage.setItem("sp-name", id.name);
    setIdentity(id);
    // account loadout from the server wins; otherwise the saved local one
    const loadout = serverLoadout ?? savedLoadoutFor(id);
    if (loadout) applyLoadout(loadout, id);
    if (id.kind === "account" && serverProfile) setProfile(parseProfile(serverProfile));
    else if (id.kind === "guest") setProfile(guestProfile());
    setOverlay("");
    const saved = savedLangFor(id);
    if (saved) {
      applyLang(saved, id);
      setScreen("menu");
    } else {
      setScreen("language");
    }
  }, [applyLang, applyLoadout, setProfile]);

  // Restore a saved login session; without one the login screen comes first.
  useEffect(() => {
    const token = localStorage.getItem("sp-token");
    if (!token) { setAuthChecking(false); return; }
    let cancelled = false;
    api.me({ token })
      .then((res) => {
        if (cancelled) return;
        if (res.ok) {
          const id: Identity = { kind: "account", name: res.displayName };
          setIdentity(id);
          const loadout = parseLoadout(res.character, res.skins) ?? savedLoadoutFor(id);
          if (loadout) applyLoadout(loadout, id);
          setProfile(parseProfile(res.profile));
          const saved = savedLangFor(id);
          if (saved) { applyLang(saved, id); setScreen((s) => (s === "login" ? "menu" : s)); }
          else setScreen((s) => (s === "login" ? "language" : s));
        } else {
          localStorage.removeItem("sp-token");
        }
      })
      .catch(() => { /* stay on login screen */ })
      .finally(() => { if (!cancelled) setAuthChecking(false); });
    return () => { cancelled = true; };
  }, [applyLang, applyLoadout, setProfile]);

  const logout = useCallback(() => {
    const token = localStorage.getItem("sp-token");
    if (token) void api.logout({ token }).catch(() => undefined);
    localStorage.removeItem("sp-token");
    engineRef.current?.stopToMenu();
    if (document.pointerLockElement) document.exitPointerLock();
    setIdentity(null);
    setScreen("login");
    setOverlay("");
  }, []);

  // Record local career stats once per finished match + report to server
  // (coins / rank / missions / battle pass / profile stats) or guest profile.
  useEffect(() => {
    if (hud?.matchOver && screen === "playing" && !statsRecorded.current) {
      statsRecorded.current = true;
      const mode = matchModeRef.current;
      if (mode === "tournament") {
        setTournament((prev) => {
          if (!prev || !prev.alive) return prev;
          if (!hud.victory) return { ...prev, alive: false };
          if (prev.stage >= 2) return { stage: 3, alive: true, champion: true };
          return { stage: prev.stage + 1, alive: true, champion: false };
        });
      }
      if (mode === "tutorial") {
        localStorage.setItem("sp-tutorial-done", "1");
        setShowTutorialPrompt(false);
      }
      if (mode !== "spectate") {
        saveReplay({
          at: Date.now(), mode, map: hud.mapId, won: hud.victory,
          kills: hud.kills, deaths: hud.deaths, headshots: hud.headshots,
          scoreA: hud.scoreAlpha, scoreB: hud.scoreBravo,
        });
      }
      if (mode !== "training" && mode !== "tutorial" && mode !== "spectate" && !reportedRef.current) {
        reportedRef.current = true;
        const payload = {
          won: hud.victory, kills: Math.min(hud.kills, 60), deaths: Math.min(hud.deaths, 60),
          headshots: Math.min(hud.headshots, 60), shots: Math.min(hud.shots, 2000),
          hits: Math.min(hud.hits, 2000),
        };
        const token = identity?.kind === "account" ? localStorage.getItem("sp-token") : null;
        if (token) {
          void api.reportMatch({
            token,
            mode: mode as "spike" | "deathmatch" | "ranked" | "online" | "tournament" | "zombie" | "br"
              | "tdm" | "gungame" | "sniper" | "hideseek" | "clanwar" | "party",
            ...payload,
          }).then((res) => {
            if (res.ok) {
              setProfile(parseProfile(res.profile));
              setRewardMsg(t("coinsEarned", { n: res.coinsEarned })
                + (res.rankDelta ? ` · ${res.rankDelta > 0 ? "+" : ""}${res.rankDelta} ⭐` : ""));
            }
          }).catch(() => undefined);
        } else {
          // guest: local coins + missions so unlocks still work offline
          setProfileState((prev) => {
            const earned = (payload.won ? 100 : 40) + payload.kills * 5 + payload.headshots * 3;
            const today = new Date().toISOString().slice(0, 10);
            const m = prev.missions.date === today ? { ...prev.missions } : { date: today, kills: 0, wins: 0, headshots: 0, matches: 0, claimed: [] as string[] };
            m.kills = (m.kills ?? 0) + payload.kills;
            m.wins = (m.wins ?? 0) + (payload.won ? 1 : 0);
            m.headshots = (m.headshots ?? 0) + payload.headshots;
            m.matches = (m.matches ?? 0) + 1;
            const next: Profile = {
              ...prev, coins: prev.coins + earned, missions: m,
              wins: prev.wins + (payload.won ? 1 : 0),
              losses: prev.losses + (payload.won ? 0 : 1),
              kills: prev.kills + payload.kills, deaths: prev.deaths + payload.deaths,
              headshots: prev.headshots + payload.headshots,
              shots: prev.shots + payload.shots, hits: prev.hits + payload.hits,
              bpXp: prev.bpXp + 60 + payload.kills * 6 + (payload.won ? 60 : 0),
            };
            try { localStorage.setItem("sp-guest-profile", JSON.stringify(next)); } catch { /* full */ }
            setRewardMsg(t("coinsEarned", { n: earned }));
            return next;
          });
        }
      }
      setStats((prev) => {
        const next = {
          matches: prev.matches + 1,
          wins: prev.wins + (hud.victory ? 1 : 0),
          kills: prev.kills + hud.kills,
        };
        localStorage.setItem("sp-stats", JSON.stringify(next));
        return next;
      });
    }
  }, [hud, screen, identity, setProfile]);

  const lastMouse = useRef<{ x: number; y: number } | null>(null);
  const dragStart = useRef<{ x: number; y: number; moved: number } | null>(null);
  const touchModeRef = useRef(touchMode); touchModeRef.current = touchMode;
  const lockUnavailableRef = useRef(lockUnavailable); lockUnavailableRef.current = lockUnavailable;

  // Pointer lock must be requested synchronously inside the click/keypress
  // that starts/resumes play — a setTimeout loses the user gesture and the
  // browser silently refuses, leaving mouse look dead.
  const lockPointer = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || document.pointerLockElement === canvas || touchModeRef.current) return;
    if (typeof canvas.requestPointerLock !== "function") {
      setLockUnavailable(true);
      return;
    }
    try {
      const result = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
      result?.catch(() => setLockUnavailable(true));
    } catch {
      setLockUnavailable(true);
      return;
    }
    // Some webviews silently ignore pointer lock (no error, no lock).
    // If it has not engaged shortly, enable the drag/move-look fallback
    // so the mouse still turns the view instead of doing nothing.
    window.setTimeout(() => {
      if (!document.pointerLockElement && screenRef.current === "playing" && !overlayRef.current) {
        setLockUnavailable(true);
      }
    }, 700);
  }, []);
  const unlockPointer = useCallback(() => {
    intentionalUnlock.current = true;
    if (document.pointerLockElement) document.exitPointerLock();
  }, []);

  const resume = useCallback(() => {
    setOverlay("");
    const e = engineRef.current; if (e) e.paused = false;
    lockPointer();
  }, [lockPointer]);
  const openPause = useCallback(() => {
    const e = engineRef.current;
    e?.clearInput();
    if (e) e.paused = true;
    setOverlay("pause");
    unlockPointer();
  }, [unlockPointer]);
  const openBuy = useCallback(() => {
    const e = engineRef.current;
    e?.clearInput();
    // Offline the world waits while you shop; online it cannot pause.
    if (e && hud?.mode === "offline") e.paused = true;
    setOverlay("buy");
    unlockPointer();
  }, [unlockPointer, hud?.mode]);
  const openScore = useCallback((fromPause = false) => {
    scoreReturn.current = fromPause ? "pause" : "";
    setOverlay("score");
  }, []);
  const closeScore = useCallback(() => {
    if (scoreReturn.current === "pause") { scoreReturn.current = ""; setOverlay("pause"); }
    else setOverlay("");
  }, []);
  const overlayFns = useRef({ resume, openBuy, openScore, closeScore, openPause });
  overlayFns.current = { resume, openBuy, openScore, closeScore, openPause };

  const startOffline = (variantOverride?: GameVariant, teamOverride?: TeamSize, modeOverride?: string) => {
    const e = engineRef.current; if (!e) return;
    statsRecorded.current = false;
    reportedRef.current = false;
    setRewardMsg("");
    const v = variantOverride ?? variant;
    matchModeRef.current = modeOverride ?? (ranked && v === "spike" ? "ranked" : v);
    e.setWeather(weather);
    e.setAttachments(attachments);
    e.setPet(pet);
    e.setMusic(musicOn); e.setAimAssist(aimAssist); e.setDataSaver(dataSaver);
    e.startOffline(name.trim() || "Ali", agent,
      modeOverride === "tournament" ? "pro"
        : matchModeRef.current === "ranked" ? "hard" : difficulty,
      teamOverride ?? teamSize, mapId, skins, v);
    setScreen("playing"); setOverlay("");
    lockPointer();
  };
  const startTournamentMatch = () => startOffline("spike", 1, "tournament");

  const startSpectate = async (code: string) => {
    const e = engineRef.current; if (!e) return;
    try {
      const snap = await api.roomSnapshot({ code });
      if (!snap.ok) { setOnlineError(t("errRoomNotFound")); return; }
      matchModeRef.current = "spectate";
      statsRecorded.current = true; reportedRef.current = true;
      const roomMap: MapId = (["dustyard", "neonport", "frostline", "sakura", "emberfall"] as MapId[])
        .includes(snap.map as MapId) ? (snap.map as MapId) : "dustyard";
      e.startSpectate(roomMap);
      e.setSpectatePlayers(snap.players as RemotePlayer[]);
      setScreen("playing"); setOverlay("");
      if (spectateTimer.current) window.clearInterval(spectateTimer.current);
      spectateTimer.current = window.setInterval(() => {
        void api.roomSnapshot({ code }).then((s2) => {
          if (s2.ok) engineRef.current?.setSpectatePlayers(s2.players as RemotePlayer[]);
        }).catch(() => undefined);
      }, 600);
    } catch {
      setOnlineError(t("errServer"));
    }
  };

  const unlockItem = useCallback(async (item: string): Promise<boolean> => {
    const price = UNLOCK_PRICES[item];
    if (price === undefined) return false;
    if (identity?.kind === "account") {
      const token = localStorage.getItem("sp-token");
      if (!token) return false;
      const res = await api.unlockItem({ token, item }).catch(() => null);
      if (res?.ok) { setProfile(parseProfile(res.profile)); return true; }
      if (res) setProfile(parseProfile(res.profile));
      return false;
    }
    let ok = false;
    setProfileState((prev) => {
      if (prev.coins < price || prev.unlocked.includes(item)) return prev;
      ok = true;
      const next = { ...prev, coins: prev.coins - price, unlocked: [...prev.unlocked, item] };
      try { localStorage.setItem("sp-guest-profile", JSON.stringify(next)); } catch { /* full */ }
      return next;
    });
    return ok;
  }, [identity, setProfile]);

  const changeAttachments = useCallback((next: AttachmentMap) => {
    setAttachments(next);
    engineRef.current?.setAttachments(next);
    const stored = { ...next, pet };
    if (identity?.kind === "account") {
      const token = localStorage.getItem("sp-token");
      if (token) void api.saveAttachments({ token, attachments: JSON.stringify(stored) }).catch(() => undefined);
    } else {
      setProfileState((prev) => {
        const nextProfile = { ...prev, attachments: stored as unknown as Record<string, unknown> };
        try { localStorage.setItem("sp-guest-profile", JSON.stringify(nextProfile)); } catch { /* full */ }
        return nextProfile;
      });
    }
  }, [identity, pet]);
  const changePet = useCallback((nextPet: PetId) => {
    setPet(nextPet);
    engineRef.current?.setPet(nextPet);
    const stored = { ...attachments, pet: nextPet };
    if (identity?.kind === "account") {
      const token = localStorage.getItem("sp-token");
      if (token) void api.saveAttachments({ token, attachments: JSON.stringify(stored) }).catch(() => undefined);
    } else {
      setProfileState((prev) => {
        const nextProfile = { ...prev, attachments: stored as unknown as Record<string, unknown> };
        try { localStorage.setItem("sp-guest-profile", JSON.stringify(nextProfile)); } catch { /* full */ }
        return nextProfile;
      });
    }
  }, [identity, attachments]);

  const onlineMut = useMutation({
    mutationFn: async ({ kind, code }: {
      kind: "create" | "join" | "quick" | "party" | "clanwar" | "rejoin"; code?: string;
    }) => {
      const playerName = name.trim() || "Ali";
      const sessionToken = identity?.kind === "account"
        ? localStorage.getItem("sp-token") ?? undefined
        : undefined;
      const agentName = CHARACTERS[agent].name as
        "VEX" | "SABLE" | "RHO" | "ZAYN" | "MIRA" | "DANTE" | "YUNA" | "BRIX" | "SAKURA" | "REN" | "HANA" | "KAI";
      const startSkin = skins.pistol ?? "standard";
      let res;
      if (kind === "quick") {
        res = await api.quickMatch({ name: playerName, agent: agentName, skin: startSkin, sessionToken, teamSize, map: mapId });
      } else if (kind === "rejoin") {
        const stored = loadStoredSession();
        if (!stored) throw new Error("no-session");
        res = await api.rejoinMatch({ code: stored.code, playerId: stored.playerId, token: stored.token });
      } else if (kind === "create" || kind === "party" || kind === "clanwar") {
        res = await api.createRoom({
          name: playerName, agent: agentName, skin: startSkin, sessionToken, teamSize, map: mapId,
          ...roomSettings,
          kind: kind === "party" ? "party" : kind === "clanwar" ? "clanwar" : "normal",
        });
      } else {
        res = await api.joinRoom({
          code: (code ?? joinCode).trim().toUpperCase(), name: playerName,
          agent: agentName, skin: startSkin, sessionToken,
          party: code !== undefined && code === lastRoomCode,
        });
      }
      return { res, kind };
    },
    onSuccess: ({ res, kind }) => {
      if (!res.ok) { setOnlineError(res.errorCode ? t(res.errorCode) : res.error ?? t("errGeneric")); return; }
      setOnlineError("");
      const e = engineRef.current; if (!e) return;
      const roomMap: MapId = (["dustyard", "neonport", "frostline", "sakura", "emberfall"] as MapId[])
        .includes(res.map as MapId) ? (res.map as MapId) : "dustyard";
      statsRecorded.current = false; reportedRef.current = false; setRewardMsg("");
      matchModeRef.current = kind === "clanwar" ? "clanwar" : kind === "party" ? "party" : "online";
      setLastRoomCode(res.code);
      const stored: StoredSession = { code: res.code, playerId: res.playerId, token: res.token, at: Date.now() };
      try { localStorage.setItem("sp-last-match", JSON.stringify(stored)); } catch { /* full */ }
      setRejoinSession(stored);
      onlineInfo.current = { code: res.code, playerId: res.playerId, token: res.token, players: [] };
      e.setWeather(weather); e.setAttachments(attachments); e.setPet(pet);
      e.setMusic(musicOn); e.setAimAssist(aimAssist); e.setDataSaver(dataSaver);
      e.startOnline(name.trim() || "Ali", agent, {
        code: res.code, playerId: res.playerId, team: res.team, map: roomMap,
        targetKills: res.targetKills, matchMinutes: res.matchMinutes, weaponsPreset: res.weaponsPreset,
        teamSize: ([1, 2, 3, 4] as TeamSize[]).includes(res.teamSize as TeamSize) ? (res.teamSize as TeamSize) : 3,
        sync: async (s) => {
          const r = await api.sync({ code: res.code, playerId: res.playerId, token: res.token, ...s });
          if (onlineInfo.current) onlineInfo.current.players = r.players as RemotePlayer[];
          return r;
        },
        hit: (targetId, damage, weapon) => api.reportHit({ code: res.code, shooterId: res.playerId, token: res.token, targetId, damage, weapon }),
        leave: () => { void api.leaveRoom({ playerId: res.playerId, token: res.token }).catch(() => undefined); },
      }, skins);
      setScreen("playing"); setOverlay("");
      lockPointer();
    },
    onError: () => setOnlineError(t("errServer")),
  });

  const toMenu = () => {
    if (spectateTimer.current) { window.clearInterval(spectateTimer.current); spectateTimer.current = null; }
    onlineInfo.current = null;
    try { localStorage.removeItem("sp-last-match"); } catch { /* ignore */ }
    setRejoinSession(null);
    engineRef.current?.stopToMenu(); // also leaves the online room server-side
    unlockPointer();
    setScreen("menu"); setOverlay("");
    engineRef.current?.setMap(mapId);
  };

  // keyboard + mouse
  useEffect(() => {
    const e = () => engineRef.current;
    const down = (ev: KeyboardEvent) => {
      if (screenRef.current !== "playing") return;
      const eng = e(); if (!eng) return;
      const k = ev.key.toLowerCase();
      const fns = overlayFns.current;
      if (k === "b") {
        if (overlayRef.current === "buy") fns.resume();
        else if (!overlayRef.current) fns.openBuy();
        return;
      }
      if (k === "tab") { ev.preventDefault(); if (!overlayRef.current) fns.openScore(false); return; }
      if (k === "escape" && overlayRef.current) {
        if (overlayRef.current === "controls") setOverlay("pause");
        else if (overlayRef.current === "score") fns.closeScore();
        else fns.resume();
        return;
      }
      if (overlayRef.current) return; // no game keys while a menu is open
      if (k === "w" || k === "arrowup") eng.input.f = 1;
      if (k === "s" || k === "arrowdown") eng.input.b = 1;
      if (k === "a" || k === "arrowleft") eng.input.l = 1;
      if (k === "d" || k === "arrowright") eng.input.r = 1;
      if (k === " ") { eng.input.jump = true; ev.preventDefault(); }
      if (k === "shift") eng.input.walk = true;
      if (k === "c") eng.setCrouch(true);
      if (k === "f") eng.input.plant = true;
      if (k === "r") eng.reload();
      if (k === "q") eng.useSmoke();
      if (k === "e") eng.useDash();
      if (k === "x") eng.useUlt();
      if (k === "1") eng.switchWeapon("pistol");
      if (k === "2") eng.switchWeapon("shotgun");
      if (k === "3") eng.switchWeapon("smg");
      if (k === "4") eng.switchWeapon("rifle");
      if (k === "5") eng.switchWeapon("sniper");
    };
    const up = (ev: KeyboardEvent) => {
      const eng = e(); if (!eng) return;
      const k = ev.key.toLowerCase();
      if (k === "w" || k === "arrowup") eng.input.f = 0;
      if (k === "s" || k === "arrowdown") eng.input.b = 0;
      if (k === "a" || k === "arrowleft") eng.input.l = 0;
      if (k === "d" || k === "arrowright") eng.input.r = 0;
      if (k === " ") eng.input.jump = false;
      if (k === "shift") eng.input.walk = false;
      if (k === "c") eng.setCrouch(false);
      if (k === "f") eng.input.plant = false;
      if (k === "tab" && overlayRef.current === "score") overlayFns.current.closeScore();
    };
    const onInteractive = (ev: Event) =>
      ev.target instanceof Element &&
      !!ev.target.closest("button, input, select, textarea, a, [data-no-lock]");
    const move = (ev: MouseEvent) => {
      if (screenRef.current !== "playing" || overlayRef.current) {
        lastMouse.current = { x: ev.clientX, y: ev.clientY };
        return;
      }
      if (document.pointerLockElement) {
        const last = lastMouse.current;
        const clamp = (v: number) => Math.max(-70, Math.min(70, v));
        const dx = ev.movementX || (last ? clamp(ev.clientX - last.x) : 0);
        const dy = ev.movementY || (last ? clamp(ev.clientY - last.y) : 0);
        if (dx || dy) e()?.setLook(dx, dy);
        lastMouse.current = { x: ev.clientX, y: ev.clientY };
        return;
      }
      if (lockUnavailableRef.current && !touchModeRef.current) {
        const last = lastMouse.current;
        if (last) {
          const clamp = (v: number) => Math.max(-70, Math.min(70, v));
          const dx = clamp(ev.clientX - last.x);
          const dy = clamp(ev.clientY - last.y);
          if (dx || dy) {
            e()?.setLook(dx, dy);
            if (dragStart.current) dragStart.current.moved += Math.abs(dx) + Math.abs(dy);
          }
        }
      }
      lastMouse.current = { x: ev.clientX, y: ev.clientY };
    };
    const mdown = (ev: MouseEvent) => {
      if (screenRef.current !== "playing" || overlayRef.current) return;
      if (onInteractive(ev)) return;
      const eng = e(); if (!eng) return;
      eng.unlockAudio();
      if (!document.pointerLockElement && !touchModeRef.current) {
        if (lockUnavailableRef.current) {
          lockPointer();
          if (ev.button === 0) dragStart.current = { x: ev.clientX, y: ev.clientY, moved: 0 };
          if (ev.button === 2) eng.input.zoom = true;
          return;
        }
        lockPointer();
        return;
      }
      if (ev.button === 0) eng.input.fire = true;
      if (ev.button === 2) eng.input.zoom = true;
    };
    const mup = (ev: MouseEvent) => {
      const eng = e(); if (!eng) return;
      if (ev.button === 0) {
        eng.input.fire = false;
        const drag = dragStart.current;
        dragStart.current = null;
        if (drag && drag.moved < 6 && screenRef.current === "playing" && !overlayRef.current) {
          eng.input.fire = true;
          setTimeout(() => { eng.input.fire = false; }, 90);
        }
      }
      if (ev.button === 2) eng.input.zoom = false;
    };
    const pointerType = (ev: PointerEvent) => {
      if (ev.pointerType === "touch") setTouchMode(true);
      else if (ev.pointerType === "mouse") setTouchMode(false);
    };
    const ctxMenu = (ev: Event) => {
      if (screenRef.current === "playing") ev.preventDefault();
    };
    const lockChange = () => {
      const locked = !!document.pointerLockElement;
      setPointerLocked(locked);
      lastMouse.current = null;
      if (locked) { setLockUnavailable(false); dragStart.current = null; }
      if (!locked && screenRef.current === "playing" && !overlayRef.current && !intentionalUnlock.current && !touchModeRef.current) {
        overlayFns.current.openPause();
      }
      intentionalUnlock.current = false;
    };
    const lockError = () => setLockUnavailable(true);
    const onBlur = () => { e()?.clearInput(); };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("mousemove", move);
    window.addEventListener("mousedown", mdown);
    window.addEventListener("mouseup", mup);
    window.addEventListener("pointerdown", pointerType);
    window.addEventListener("contextmenu", ctxMenu);
    window.addEventListener("blur", onBlur);
    document.addEventListener("pointerlockchange", lockChange);
    document.addEventListener("pointerlockerror", lockError);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mousedown", mdown);
      window.removeEventListener("mouseup", mup);
      window.removeEventListener("pointerdown", pointerType);
      window.removeEventListener("contextmenu", ctxMenu);
      window.removeEventListener("blur", onBlur);
      document.removeEventListener("pointerlockchange", lockChange);
      document.removeEventListener("pointerlockerror", lockError);
    };
  }, [lockPointer]);

  // minimap (boxes/sites follow the current map)
  useEffect(() => {
    const c = minimapRef.current; if (!c || !hud || screen !== "playing") return;
    const g = c.getContext("2d"); if (!g) return;
    const S = c.width; const scale = S / 68;
    const px = (x: number) => (x + 34) * scale;
    const pz = (z: number) => (z + 34) * scale;
    const map = MAPS[hud.mapId];
    g.clearRect(0, 0, S, S);
    g.fillStyle = "rgba(10,16,24,0.82)"; g.fillRect(0, 0, S, S);
    g.fillStyle = "rgba(140,160,185,0.5)";
    for (const b of map.boxes) {
      g.fillRect(px(b.x - b.w / 2), pz(b.z - b.d / 2), b.w * scale, b.d * scale);
    }
    g.font = `900 ${S * 0.11}px Arial`; g.textAlign = "center";
    for (const site of map.sites) {
      g.fillStyle = site.id === "A" ? "rgba(255,70,85,0.9)" : "rgba(0,196,179,0.9)";
      g.fillText(site.id, px(site.x), pz(site.z) + S * 0.04);
    }
    for (const d of hud.dots) {
      g.beginPath();
      g.fillStyle = d.kind === "ally" ? "#00c4b3" : d.kind === "spike" ? "#ffb020" : "#ff4655";
      g.arc(px(d.x), pz(d.z), d.kind === "spike" ? 4 : 3.4, 0, Math.PI * 2); g.fill();
    }
    const x = px(hud.playerX), y = pz(hud.playerZ);
    const ang = Math.atan2(-Math.cos(hud.playerYaw), -Math.sin(hud.playerYaw));
    g.save(); g.translate(x, y); g.rotate(ang);
    g.fillStyle = "#ffffff";
    g.beginPath(); g.moveTo(7, 0); g.lineTo(-5, -4.5); g.lineTo(-5, 4.5); g.closePath(); g.fill();
    g.restore();
  }, [hud, screen]);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0f1923] text-[#ece8e1] select-none" style={{ fontFamily: "'Arial Narrow', 'Helvetica Neue Condensed', system-ui, sans-serif" }}>
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full touch-none" aria-label="VALOGUN game view" />
      {/* cinematic vignette */}
      {screen === "playing" && (
        <div className="pointer-events-none absolute inset-0 z-10"
          style={{ background: "radial-gradient(ellipse at center, transparent 58%, rgba(4,8,14,0.42) 100%)" }} />
      )}

      {screen === "playing" && hud && (
        <Hud hud={hud} minimapRef={minimapRef} isTouch={touchMode}
          engineRef={engineRef} openPause={openPause} streamer={streamer}
          onSkipTutorial={() => {
            localStorage.setItem("sp-tutorial-done", "1");
            setShowTutorialPrompt(false);
            toMenu();
          }}
          openBuy={openBuy} openScore={() => openScore(false)} />
      )}

      {screen === "playing" && !overlay && !touchMode && !pointerLocked && (
        <div className="pointer-events-none absolute inset-x-0 bottom-[18%] z-30 flex justify-center px-4">
          <div className="bg-black/70 border border-[#ff4655]/70 px-5 py-3 text-center shadow-xl">
            {lockUnavailable ? (
              <>
                <div className="text-lg font-black tracking-widest">{t("dragAim")}</div>
                <div className="text-sm text-white/70">{t("dragAimSub")}</div>
              </>
            ) : (
              <>
                <div className="text-lg font-black tracking-widest">{t("clickAim")}</div>
                <div className="text-sm text-white/70">{t("clickAimSub")}</div>
              </>
            )}
          </div>
        </div>
      )}

      {screen === "login" && (
        <LoginScreen checking={authChecking} onEnter={enterAs} />
      )}

      {screen === "language" && identity && (
        <LanguageScreen
          current={lang}
          onPick={(l) => { applyLang(l, identity); setScreen("menu"); }}
        />
      )}

      {screen === "loadout" && identity && (
        <LoadoutScreen
          character={agent} setCharacter={changeCharacter}
          skins={skins} setSkin={changeSkin} applyAll={applySkinAll}
          onClose={() => setScreen("menu")}
          coins={profile.coins} unlocked={profile.unlocked} onUnlock={unlockItem}
          attachments={attachments} onAttachments={changeAttachments}
          pet={pet} onPet={changePet}
        />
      )}

      {screen === "hub" && identity && (
        <Hub
          isAccount={identity.kind === "account"} myName={identity.name}
          profile={profile} setProfile={setProfile}
          lastRoomCode={lastRoomCode}
          onJoinCode={(code) => { setModeTab("online"); onlineMut.mutate({ kind: "join", code }); }}
          onSpectate={(code) => void startSpectate(code)}
          tournament={tournament}
          onStartTournament={() => setTournament({ stage: 0, alive: true, champion: false })}
          onPlayTournamentMatch={startTournamentMatch}
          onParty={() => onlineMut.mutate({ kind: "party" })}
          onClanWar={() => onlineMut.mutate({ kind: "clanwar" })}
          onClose={() => setScreen("menu")}
        />
      )}

      {screen === "playing" && hud && (
        <ChatVoice hud={hud} engineRef={engineRef} onlineInfo={onlineInfo}
          blocked={profile.blocked} myName={name} />
      )}
      {screen === "playing" && hud && !hud.alive && hud.killerName && hud.deathAt > 0
        && hud.mode !== "spectate" && (
        <KillcamBanner hud={hud} />
      )}
      {screen === "playing" && hud?.mode === "spectate" && (
        <div className="absolute inset-x-0 bottom-24 z-30 flex justify-center gap-2 px-4 pb-safe">
          <button type="button" onClick={() => engineRef.current?.nextSpectate()}
            className="bg-black/70 border border-[#00c4b3] px-5 py-3 font-black tracking-widest">
            👁️ {t("nextPlayer")}
          </button>
          <button type="button" onClick={toMenu}
            className="bg-[#ff4655] px-5 py-3 font-black tracking-widest text-white">
            {t("menu")}
          </button>
        </div>
      )}

      {screen === "menu" && identity && (
        <Menu
          identity={identity} onLogout={logout} agent={agent} skins={skins}
          onOpenLoadout={() => setScreen("loadout")}
          difficulty={difficulty} setDifficulty={setDifficulty}
          teamSize={teamSize} setTeamSize={(v) => { setTeamSize(v); localStorage.setItem("sp-teamsize", String(v)); }}
          mapId={mapId} setMapId={setMapId}
          modeTab={modeTab} setModeTab={(m) => { setModeTab(m); setOnlineError(""); }}
          joinCode={joinCode} setJoinCode={(v) => { setJoinCode(v); setOnlineError(""); }}
          onlineError={onlineError} rooms={rooms.data?.rooms ?? []}
          roomsLoading={rooms.isPending}
          onOffline={() => startOffline()}
          onCreate={() => onlineMut.mutate({ kind: "create" })}
          onJoin={(code) => onlineMut.mutate({ kind: "join", code })}
          onQuickMatch={() => onlineMut.mutate({ kind: "quick" })}
          onParty={() => onlineMut.mutate({ kind: "party" })}
          onClanWar={() => onlineMut.mutate({ kind: "clanwar" })}
          onRejoin={rejoinSession ? () => onlineMut.mutate({ kind: "rejoin" }) : null}
          onTutorial={() => startOffline("tutorial", 1, "tutorial")}
          showTutorialPrompt={showTutorialPrompt}
          onSkipTutorialPrompt={() => {
            localStorage.setItem("sp-tutorial-done", "1");
            setShowTutorialPrompt(false);
          }}
          weeklyEvent={weekly.data ? {
            event: `${weekly.data.icon} ${weekly.data.name} — ${weekly.data.desc}`,
            nextEvent: `${weekly.data.nextIcon} ${weekly.data.nextName}`,
            entrants: weekly.data.entrants, prizePool: weekly.data.prizePool,
          } : null}
          musicOn={musicOn} setMusicOn={setMusicOn}
          aimAssist={aimAssist} setAimAssist={setAimAssist}
          dataSaver={dataSaver} setDataSaver={setDataSaver}
          streamer={streamer} setStreamer={setStreamer}
          joining={onlineMut.isPending}
          sensitivity={sensitivity} setSensitivity={setSensitivity}
          volume={volume} setVolume={setVolume}
          quality={quality} setQuality={setQuality}
          lang={lang} setLang={(l) => applyLang(l, identity)}
          stats={stats}
          variant={variant} setVariant={setVariant}
          ranked={ranked} setRanked={setRanked}
          weather={weather} setWeather={setWeather}
          profile={profile}
          onOpenHub={() => setScreen("hub")}
          roomSettings={roomSettings} setRoomSettings={setRoomSettings}
        />
      )}

      {screen === "playing" && overlay === "buy" && hud && (
        <BuyMenu hud={hud} engineRef={engineRef} close={resume} />
      )}
      {screen === "playing" && overlay === "pause" && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-xs my-auto bg-[#0f1923]/95 border-t-4 border-[#ff4655] p-6" style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%)" }}>
            <h2 className="text-3xl font-black tracking-widest">{t("paused")}</h2>
            <div className="mt-5 space-y-2">
              <MenuButton label={t("resume")} primary onClick={resume} />
              <MenuButton label={t("buyMenuBtn")} onClick={() => setOverlay("buy")} />
              <MenuButton label={t("controls")} onClick={() => setOverlay("controls")} />
              <MenuButton label={t("scoreboardBtn")} onClick={() => openScore(true)} />
              <MenuButton label={t("quitMenu")} onClick={toMenu} />
            </div>
            <label className="mt-5 block text-xs tracking-widest text-white/60">
              {t("sensitivity")} {sensitivity.toFixed(2)}
              <input aria-label={t("sensitivity")} type="range" min={0.3} max={2.5} step={0.05} value={sensitivity}
                onChange={(e) => setSensitivity(Number(e.target.value))} className="w-full accent-[#ff4655]" />
            </label>
            <label className="block text-xs tracking-widest text-white/60">
              {t("volume")} {Math.round(volume * 100)}%
              <input aria-label={t("volume")} type="range" min={0} max={1} step={0.05} value={volume}
                onChange={(e) => setVolume(Number(e.target.value))} className="w-full accent-[#ff4655]" />
            </label>
            <div className="mt-3">
              <div className="text-xs font-black tracking-widest text-white/60 mb-1.5">{t("graphics")}</div>
              <div className="flex flex-wrap gap-1.5">
                {(["low", "medium", "high", "ultra"] as Quality[]).map((q) => (
                  <button key={q} type="button" onClick={() => setQuality(q)} aria-pressed={quality === q}
                    className={`px-3 py-1 text-sm font-black ${quality === q ? "bg-[#ece8e1] text-[#0f1923]" : "bg-white/10 text-white/70"}`}>
                    {t(q)}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {([
                [t("music"), musicOn, setMusicOn],
                [t("aimAssist"), aimAssist, setAimAssist],
                [t("dataSaver"), dataSaver, setDataSaver],
                [t("streamerMode"), streamer, setStreamer],
              ] as [string, boolean, (v: boolean) => void][]).map(([label, value, setter]) => (
                <button key={label} type="button" aria-pressed={value} aria-label={label}
                  onClick={() => setter(!value)}
                  className={`px-3 py-1.5 text-sm font-black ${value ? "bg-[#00c4b3] text-[#04211d]" : "bg-white/10 text-white/70"}`}>
                  {label} {value ? "✓" : ""}
                </button>
              ))}
            </div>
            <div className="mt-3">
              <div className="text-xs font-black tracking-widest text-white/60 mb-1.5">{t("language")}</div>
              <LanguageSelect lang={lang} onChange={(l) => applyLang(l, identity)} />
            </div>
          </div>
        </div>
      )}
      {screen === "playing" && overlay === "score" && hud && (
        <Scoreboard hud={hud} close={closeScore} streamer={streamer} />
      )}
      {screen === "playing" && overlay === "controls" && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg my-auto">
            <ControlsPanel sensitivity={sensitivity} setSensitivity={setSensitivity}
              lang={lang} setLang={(l) => applyLang(l, identity)} />
            <button type="button" onClick={() => setOverlay("pause")}
              className="mt-3 w-full bg-[#ff4655] py-3 font-black tracking-widest text-white hover:bg-[#ff5c6a]">
              {t("back")}
            </button>
          </div>
        </div>
      )}
      {screen === "playing" && hud?.matchOver && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
          <div className="text-center">
            <div className={`text-6xl sm:text-8xl font-black italic tracking-tight ${hud.victory ? "text-[#00c4b3]" : "text-[#ff4655]"}`}>
              {hud.victory ? t("victory") : t("defeat")}
            </div>
            <div className="mt-2 text-2xl font-bold tracking-widest">{hud.scoreAlpha} — {hud.scoreBravo}</div>
            <div className="mt-1 text-white/70 tracking-wider">{t("killsDeaths", { k: hud.kills, d: hud.deaths })}</div>
            {rewardMsg && <div className="mt-1 font-black text-[#ffd23c] tracking-wider">{rewardMsg}</div>}
            {matchModeRef.current === "tournament" && tournament?.champion && (
              <div className="mt-1 text-2xl font-black text-[#ffd23c]">{t("champion")}</div>
            )}
            <div className="mt-6 flex gap-3 justify-center">
              {matchModeRef.current === "tournament" && tournament?.alive && !tournament.champion ? (
                <button type="button" onClick={startTournamentMatch}
                  className="bg-[#ffd23c] px-8 py-3 font-black tracking-widest text-[#3a2a00] hover:bg-[#ffe27a]"
                  style={{ clipPath: "polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%)" }}>
                  {t("playNextMatch")}
                </button>
              ) : null}
              <button type="button" onClick={() => {
                if (["online", "party", "clanwar"].includes(matchModeRef.current)) {
                  onlineMut.mutate({ kind: "quick" });
                } else startOffline();
              }}
                className="bg-[#ff4655] px-8 py-3 font-black tracking-widest text-white hover:bg-[#ff5c6a]"
                style={{ clipPath: "polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%)" }}>
                {t("playAgain")}
              </button>
              <button type="button" onClick={toMenu}
                className="bg-white/10 px-8 py-3 font-black tracking-widest hover:bg-white/20"
                style={{ clipPath: "polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%)" }}>
                {t("menu")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MenuButton({ label, onClick, primary }: { label: string; onClick: () => void; primary?: boolean }) {
  return (
    <button type="button" onClick={onClick}
      className={`block w-full px-5 py-3 text-left font-black tracking-widest transition-colors ${primary ? "bg-[#ff4655] text-white hover:bg-[#ff5c6a]" : "bg-white/10 text-white hover:bg-white/15"}`}
      style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
      {label}
    </button>
  );
}

function Title() {
  return (
    <div className="flex items-center gap-3">
      <div className="h-10 w-2.5 bg-[#ff4655] -skew-x-12 shrink-0" />
      <div>
        <h1 className="text-5xl sm:text-7xl font-black italic leading-none tracking-tight">
          STRIKE<span className="text-[#ff4655]">POINT</span>
        </h1>
        <p className="mt-1 text-sm sm:text-base tracking-[0.3em] text-white/70 font-bold">{t("tagline")}</p>
      </div>
    </div>
  );
}

// ─── Register / Login / Guest (first screen) ────────────────────────────────
function LoginScreen({ checking, onEnter }: {
  checking: boolean;
  onEnter: (id: Identity, token?: string, loadout?: Loadout | null, profile?: string) => void;
}) {
  const [mode, setMode] = useState<"register" | "login" | "guest">("register");
  const [username, setUsername] = useState(() => localStorage.getItem("sp-name") || "");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [guestName, setGuestName] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (mode === "guest") {
      const typed = guestName.trim().replace(/[^\p{L}\p{N} _.\-]/gu, "").slice(0, 16);
      onEnter({ kind: "guest", name: typed || `Guest-${Math.floor(1000 + Math.random() * 9000)}` });
      return;
    }
    const u = username.trim();
    if (!/^[A-Za-z0-9_]{3,16}$/.test(u)) { setError(t("errUsername")); return; }
    if (password.length < 6) { setError(t("errPassword")); return; }
    if (mode === "register" && password !== confirm) { setError(t("errPasswordMatch")); return; }
    setBusy(true); setError("");
    try {
      const res = mode === "login"
        ? await api.login({ username: u, password })
        : await api.register({ username: u, password, inviteCode: inviteCode.trim() || undefined });
      if (!res.ok) { setError(res.errorCode ? t(res.errorCode) : t("errGeneric")); return; }
      onEnter({ kind: "account", name: res.displayName }, res.token,
        parseLoadout(res.character, res.skins), res.profile);
    } catch {
      setError(t("errServer"));
    } finally {
      setBusy(false);
    }
  };

  const tabs = [
    { id: "register" as const, label: t("register") },
    { id: "login" as const, label: t("login") },
    { id: "guest" as const, label: t("guestTab") },
  ];
  const inputCls = "mt-1 block w-full bg-white/10 border-b-2 border-[#ff4655] px-3 py-2.5 text-lg font-bold outline-none focus:bg-white/15 placeholder:text-white/30";

  return (
    <div className="absolute inset-0 z-30 overflow-y-auto bg-gradient-to-r from-[#0f1923]/94 via-[#0f1923]/75 to-[#0f1923]/35">
      <div className="min-h-full flex flex-col justify-center px-5 py-8 sm:px-12 max-w-xl">
        <Title />
        {checking ? (
          <p className="mt-8 text-lg font-bold tracking-widest text-white/80">{t("checkingLogin")}</p>
        ) : (
          <form noValidate onSubmit={submit} className="mt-7 w-full max-w-md bg-black/45 border-t-4 border-[#ff4655] p-5"
            style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%)" }}>
            <div className="flex" role="tablist" aria-label="Register, login ya guest">
              {tabs.map((tab) => (
                <button key={tab.id} type="button" role="tab" aria-selected={mode === tab.id}
                  onClick={() => { setMode(tab.id); setError(""); }}
                  className={`flex-1 px-2 py-2.5 font-black tracking-wider text-sm sm:text-base ${mode === tab.id ? "bg-[#ff4655] text-white" : "bg-white/10 text-white/70 hover:bg-white/20"}`}>
                  {tab.label}
                </button>
              ))}
            </div>

            {mode === "guest" ? (
              <>
                <label className="mt-4 block">
                  <span className="text-xs font-black tracking-widest text-white/60">{t("guestName")}</span>
                  <input aria-label={t("guestName")} value={guestName} maxLength={16}
                    onChange={(e) => setGuestName(e.target.value)} placeholder="e.g. AliPro"
                    className={inputCls} />
                </label>
                <p className="mt-2 text-xs text-white/50">{t("guestNameHint")} {t("guestHint")}</p>
                <button type="submit"
                  className="mt-4 w-full bg-[#00c4b3] py-3.5 text-xl font-black italic tracking-widest text-[#04211d] hover:bg-[#2ad8c6]"
                  style={{ clipPath: "polygon(12px 0,100% 0,calc(100% - 12px) 100%,0 100%)" }}>
                  {t("playGuest")}
                </button>
              </>
            ) : (
              <>
                <label className="mt-4 block">
                  <span className="text-xs font-black tracking-widest text-white/60">{t("username")}</span>
                  <input {...FIELDS.login.username} aria-label={t("username")} value={username} autoComplete="username"
                    onChange={(e) => setUsername(e.target.value)} placeholder="e.g. AliPro"
                    className={inputCls} />
                </label>
                <label className="mt-3 block">
                  <span className="text-xs font-black tracking-widest text-white/60">{t("password")}</span>
                  <span className="mt-1 flex items-stretch gap-2">
                    <input {...FIELDS.login.password} aria-label={t("password")} type={showPw ? "text" : "password"} value={password}
                      autoComplete={mode === "login" ? "current-password" : "new-password"}
                      onChange={(e) => setPassword(e.target.value)} placeholder="••••••"
                      className="block w-full bg-white/10 border-b-2 border-[#ff4655] px-3 py-2.5 text-lg font-bold outline-none focus:bg-white/15 placeholder:text-white/30" />
                    <button type="button" aria-label={showPw ? t("hidePassword") : t("showPassword")}
                      onClick={() => setShowPw(!showPw)}
                      className="shrink-0 bg-white/10 px-3 font-black hover:bg-white/20">{showPw ? "🙈" : "👁"}</button>
                  </span>
                </label>
                {mode === "register" && (
                  <label className="mt-3 block">
                    <span className="text-xs font-black tracking-widest text-white/60">{t("inviteCode")}</span>
                    <input {...FIELDS.register.inviteCode} aria-label={t("inviteCode")} value={inviteCode}
                      onChange={(e) => setInviteCode(e.target.value)} placeholder="🎁 +🪙500"
                      className={inputCls} />
                  </label>
                )}
                {mode === "register" && (
                  <label className="mt-3 block">
                    <span className="text-xs font-black tracking-widest text-white/60">{t("confirmPassword")}</span>
                    <input aria-label={t("confirmPassword")} type={showPw ? "text" : "password"} value={confirm}
                      autoComplete="new-password" maxLength={64}
                      onChange={(e) => setConfirm(e.target.value)} placeholder="••••••"
                      className={inputCls} />
                  </label>
                )}
                {error && <p role="alert" className="mt-3 font-bold text-[#ff8a94]">{error}</p>}
                <button type="submit" disabled={busy}
                  className="mt-4 w-full bg-[#ff4655] py-3.5 text-xl font-black italic tracking-widest text-white hover:bg-[#ff5c6a] disabled:opacity-50"
                  style={{ clipPath: "polygon(12px 0,100% 0,calc(100% - 12px) 100%,0 100%)" }}>
                  {busy ? t("wait") : mode === "login" ? t("loginGo") : t("registerGo")}
                </button>
                <p className="mt-2 text-xs text-white/50">
                  {mode === "login" ? t("loginHint") : t("registerHint")}
                </p>
              </>
            )}
          </form>
        )}
      </div>
    </div>
  );
}

// ─── Language picker (right after login/register/guest) ─────────────────────
function LanguageScreen({ current, onPick }: { current: Lang; onPick: (l: Lang) => void }) {
  return (
    <div className="absolute inset-0 z-30 overflow-y-auto bg-gradient-to-r from-[#0f1923]/95 via-[#0f1923]/82 to-[#0f1923]/45">
      <div className="min-h-full flex flex-col justify-center px-5 py-8 sm:px-12 max-w-3xl">
        <Title />
        <h2 className="mt-7 text-3xl sm:text-4xl font-black italic tracking-tight">
          Game konsi language mein ho?
        </h2>
        <p className="mt-1 text-lg font-bold text-white/85">
          Which language should the game be in?
        </p>
        <p className="mt-1 text-sm text-white/55">{t("langSaved")}</p>
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2" role="listbox" aria-label="Language">
          {LANG_OPTIONS.map((opt) => (
            <button key={opt.id} type="button" role="option" aria-selected={current === opt.id}
              dir={opt.dir} onClick={() => onPick(opt.id)}
              className={`p-3 text-left border-t-4 transition-colors ${current === opt.id
                ? "bg-[#ff4655] text-white border-white"
                : "bg-black/45 text-white border-[#00c4b3]/70 hover:bg-white/15"}`}
              style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%)" }}>
              <span className="block text-xl font-black leading-tight">{opt.label}</span>
              <span className="block text-xs opacity-75 mt-0.5">{opt.sub}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function LanguageSelect({ lang, onChange }: { lang: Lang; onChange: (l: Lang) => void }) {
  return (
    <select aria-label={t("language")} value={lang}
      onChange={(e) => { if (isLang(e.target.value)) onChange(e.target.value); }}
      className="w-full bg-white/10 border-b-2 border-[#00c4b3] px-3 py-2.5 font-bold outline-none text-white [&>option]:text-black">
      {LANG_OPTIONS.map((opt) => (
        <option key={opt.id} value={opt.id}>{opt.label} — {opt.sub}</option>
      ))}
    </select>
  );
}

// ─── Controls panel (menu + pause) ──────────────────────────────────────────
function ControlsPanel({ sensitivity, setSensitivity, lang, setLang }: {
  sensitivity: number; setSensitivity: (v: number) => void;
  lang: Lang; setLang: (l: Lang) => void;
}) {
  const rows: [string, string][] = [
    ["W A S D", t("cMove")],
    ["🖱 Mouse", t("cMouse")],
    ["Left Click", t("cShoot")],
    [`Right Click (${t("hold")})`, t("cZoom")],
    ["R", t("cReload")],
    ["B", t("cBuy")],
    ["Q", t("cSmoke")],
    ["E", t("cDash")],
    ["X", t("cUlt")],
    [`F (${t("hold")})`, t("cPlant")],
    [`Shift (${t("hold")})`, t("cWalk")],
    ["Space", t("cJump")],
    [`C (${t("hold")})`, t("cCrouch")],
    ["1 – 5", t("cWeapons")],
    [`Tab (${t("hold")})`, t("cScore")],
    ["ESC", t("cPause")],
  ];
  return (
    <div className="bg-[#0f1923]/96 border-t-4 border-[#00c4b3] p-5 text-left"
      style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 18px),calc(100% - 18px) 100%,0 100%)" }}>
      <h2 className="text-3xl font-black italic tracking-wider">{t("controls")}</h2>
      <div className="mt-3 space-y-1.5">
        {rows.map(([key, desc]) => (
          <div key={key} className="flex items-baseline gap-3 text-sm">
            <span className="w-36 shrink-0 bg-white/10 px-2 py-1 text-center font-black tracking-wider">{key}</span>
            <span className="text-white/85">{desc}</span>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-white/70">
        <b className="text-white">{t("mobileControls")}</b> {t("mobileControlsText")}
      </p>
      <label className="mt-4 block text-xs font-black tracking-widest text-white/60">
        {t("sensitivity")} {sensitivity.toFixed(2)}
        <input aria-label={t("sensitivity")} type="range" min={0.3} max={2.5} step={0.05} value={sensitivity}
          onChange={(e) => setSensitivity(Number(e.target.value))} className="w-full accent-[#ff4655]" />
      </label>
      <div className="mt-3">
        <div className="text-xs font-black tracking-widest text-white/60 mb-1.5">{t("language")}</div>
        <LanguageSelect lang={lang} onChange={setLang} />
      </div>
    </div>
  );
}

// ─── Menu ───────────────────────────────────────────────────────────────────
interface MenuProps {
  identity: Identity; onLogout: () => void;
  agent: AgentId; skins: WeaponSkinMap; onOpenLoadout: () => void;
  difficulty: Difficulty; setDifficulty: (v: Difficulty) => void;
  teamSize: TeamSize; setTeamSize: (v: TeamSize) => void;
  mapId: MapId; setMapId: (v: MapId) => void;
  modeTab: "offline" | "online"; setModeTab: (v: "offline" | "online") => void;
  joinCode: string; setJoinCode: (v: string) => void;
  onlineError: string;
  rooms: { code: string; hostName: string; players: number; teamSize: number; map: string }[];
  roomsLoading: boolean;
  onOffline: () => void; onCreate: () => void; onJoin: (code?: string) => void;
  onQuickMatch: () => void; onParty: () => void; onClanWar: () => void;
  onRejoin: (() => void) | null; onTutorial: () => void;
  showTutorialPrompt: boolean; onSkipTutorialPrompt: () => void;
  weeklyEvent: { event: string; nextEvent: string; entrants: number; prizePool: number } | null;
  musicOn: boolean; setMusicOn: (v: boolean) => void;
  aimAssist: boolean; setAimAssist: (v: boolean) => void;
  dataSaver: boolean; setDataSaver: (v: boolean) => void;
  streamer: boolean; setStreamer: (v: boolean) => void;
  joining: boolean;
  sensitivity: number; setSensitivity: (v: number) => void;
  volume: number; setVolume: (v: number) => void;
  quality: Quality; setQuality: (v: Quality) => void;
  lang: Lang; setLang: (l: Lang) => void;
  stats: Stats;
  variant: GameVariant; setVariant: (v: GameVariant) => void;
  ranked: boolean; setRanked: (v: boolean) => void;
  weather: WeatherId; setWeather: (v: WeatherId) => void;
  profile: Profile; onOpenHub: () => void;
  roomSettings: { targetKills: number; matchMinutes: number; weaponsPreset: "all" | "pistol" | "nosniper" };
  setRoomSettings: (v: { targetKills: number; matchMinutes: number; weaponsPreset: "all" | "pistol" | "nosniper" }) => void;
}
const MAP_CARDS: { id: MapId; descKey: string; gradient: string }[] = [
  { id: "dustyard", descKey: "mapDustDesc", gradient: "linear-gradient(160deg,#7fb2dd 0%,#d9c9a3 55%,#8a6d4b 100%)" },
  { id: "neonport", descKey: "mapNeonDesc", gradient: "linear-gradient(160deg,#141a38 0%,#4a2e6e 55%,#0e5e6e 100%)" },
  { id: "frostline", descKey: "mapFrostDesc", gradient: "linear-gradient(160deg,#a8c8e2 0%,#e8f2fa 55%,#7aa2c4 100%)" },
  { id: "sakura", descKey: "mapSakuraDesc", gradient: "linear-gradient(160deg,#f2b8d0 0%,#fdeef4 55%,#c46e9e 100%)" },
  { id: "emberfall", descKey: "mapEmberDesc", gradient: "linear-gradient(160deg,#2a1210 0%,#8a3a16 55%,#ff7a3c 100%)" },
];
function Menu(p: MenuProps) {
  const [showHelp, setShowHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  return (
    <>
    <div className="absolute inset-0 z-30 overflow-y-auto bg-gradient-to-r from-[#0f1923]/92 via-[#0f1923]/68 to-transparent">
      <div className="min-h-full flex flex-col justify-center px-5 pt-8 pb-28 sm:px-12 max-w-2xl">
        <Title />
        {p.weeklyEvent && (
          <div className="mt-4 bg-gradient-to-r from-[#ffb020]/25 to-transparent border-l-4 border-[#ffb020] px-3.5 py-2">
            <span className="block text-[10px] font-black tracking-widest text-[#ffb020]">{t("weeklyEvent")}</span>
            <span className="font-black">{p.weeklyEvent.event}</span>
            <span className="text-sm text-white/65"> · {t("prizePool")}: 🪙{p.weeklyEvent.prizePool}</span>
          </div>
        )}
        {p.showTutorialPrompt && (
          <div className="mt-3 flex flex-wrap items-center gap-2 bg-black/50 border-l-4 border-[#00c4b3] px-3.5 py-2.5">
            <span className="font-black">{t("newPlayer")}</span>
            <button type="button" onClick={p.onTutorial}
              className="bg-[#00c4b3] px-4 py-1.5 font-black tracking-wider text-[#04211d] hover:bg-[#2ad8c6]">
              {t("tutorial")}
            </button>
            <button type="button" onClick={p.onSkipTutorialPrompt}
              className="bg-white/10 px-4 py-1.5 font-black tracking-wider hover:bg-white/20">
              {t("skip")}
            </button>
          </div>
        )}
        {p.onRejoin && (
          <button type="button" disabled={p.joining} onClick={p.onRejoin}
            className="mt-3 self-start bg-[#ffb020] px-5 py-2.5 font-black tracking-widest text-[#231600] hover:bg-[#ffc14d] disabled:opacity-50"
            style={{ clipPath: "polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%)" }}>
            {t("rejoin")} <span className="text-xs font-bold">{t("rejoinSub")}</span>
          </button>
        )}

        <div className="mt-6 flex flex-wrap items-end gap-3">
          <div className="bg-black/45 border-l-4 border-[#00c4b3] px-3.5 py-2">
            <span className="block text-[10px] font-black tracking-widest text-white/55">
              {p.identity.kind === "account" ? t("loggedIn") : t("guestMode")}
            </span>
            <span className="flex items-center gap-3">
              <span className="text-xl font-black leading-tight">{p.identity.name}</span>
              <button type="button" onClick={p.onLogout}
                className="bg-white/10 px-2.5 py-1 text-xs font-black tracking-widest hover:bg-[#ff4655] hover:text-white">
                {p.identity.kind === "account" ? t("logout") : t("loginNow")}
              </button>
            </span>
            <span className="block text-xs font-black text-[#ffd23c] mt-0.5">
              {p.profile.avatar || "🦊"} 🪙 {p.profile.coins} · {rankName(p.profile.rankPoints)} {p.profile.rankPoints}⭐
              {p.profile.title ? ` · ${p.profile.title}` : ""}
              {p.profile.clan ? ` · 🛡️ ${p.profile.clan}` : ""}
            </span>
            {p.stats.matches > 0 && (
              <span className="block text-xs font-bold text-white/55 mt-0.5">
                {t("statsLine", { m: p.stats.matches, w: p.stats.wins, k: p.stats.kills })}
              </span>
            )}
          </div>
          <div className="flex" role="tablist" aria-label="Game mode">
            {(["offline", "online"] as const).map((m) => (
              <button key={m} type="button" role="tab" aria-selected={p.modeTab === m}
                onClick={() => p.setModeTab(m)}
                className={`px-5 py-2.5 font-black tracking-widest ${p.modeTab === m ? "bg-[#ff4655] text-white" : "bg-white/10 text-white/70 hover:bg-white/20"}`}
                style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
                {m === "offline" ? t("offlineBots") : t("onlineReal")}
              </button>
            ))}
          </div>
        </div>

        {currentEvent() && (
          <div className="mt-4 bg-gradient-to-r from-[#14532d]/85 to-[#ffd23c]/35 border-l-4 border-[#ffd23c] px-3.5 py-2 font-black tracking-wider">
            {t("eventNow")} · {currentEvent()} · EVENT FESTIVAL 🪙700
          </div>
        )}
        <button type="button" onClick={p.onOpenHub}
          className="mt-4 w-full bg-gradient-to-r from-[#3a2e6e]/90 to-[#ff4655]/70 px-4 py-3.5 text-left font-black italic tracking-widest text-lg hover:brightness-125"
          style={{ clipPath: "polygon(10px 0,100% 0,calc(100% - 10px) 100%,0 100%)" }}>
          {t("hubTitle")} · {t("leaderboard")} · {t("friends")} · {t("missions")} · {t("clan")} · {t("tournament")}
        </button>

        <div className="mt-5">
          <div className="text-xs font-black tracking-widest text-white/60 mb-2">{t("pickMap")}</div>
          <div className="flex gap-2 flex-wrap" role="group" aria-label={t("pickMap")}>
            {MAP_CARDS.map((card) => {
              const sel = p.mapId === card.id;
              return (
                <button key={card.id} type="button" onClick={() => p.setMapId(card.id)} aria-pressed={sel}
                  className={`flex-1 min-w-[140px] text-left overflow-hidden border-t-4 transition-all ${sel ? "border-[#ff4655] ring-2 ring-[#ff4655]/70" : "border-white/25 hover:border-white/60"}`}
                  style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 12px),calc(100% - 12px) 100%,0 100%)" }}>
                  <span className="block h-14 sm:h-16 relative" style={{ background: card.gradient }}>
                    <span className="absolute bottom-1 left-2 text-lg font-black italic text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.7)]">
                      {MAPS[card.id].name}
                    </span>
                    {sel && <span className="absolute top-1 right-2 bg-[#ff4655] text-white text-[10px] font-black px-1.5 py-0.5 tracking-widest">✓</span>}
                  </span>
                  <span className="block bg-black/55 px-2.5 py-1.5 text-xs text-white/75">{t(card.descKey)}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5">
          <div className="text-xs font-black tracking-widest text-white/60 mb-2">{t("charactersSkins")}</div>
          <button type="button" onClick={p.onOpenLoadout}
            aria-label={`${t("charactersSkins")} — ${CHARACTERS[p.agent].name}`}
            className="flex w-full items-center gap-3 bg-black/50 border-t-4 p-3 text-left hover:bg-white/12 transition-colors"
            style={{ borderColor: hexCss(CHARACTERS[p.agent].color), clipPath: "polygon(0 0,100% 0,100% calc(100% - 14px),calc(100% - 14px) 100%,0 100%)" }}>
            <span className="shrink-0 [&>svg]:block">
              <CharacterPortrait look={CHARACTERS[p.agent]} size={64} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-2xl font-black italic leading-none">
                {CHARACTERS[p.agent].name}{" "}
                <span className="text-xs not-italic tracking-widest" style={{ color: hexCss(CHARACTERS[p.agent].color) }}>
                  {t(CHARACTERS[p.agent].role)}
                </span>
              </span>
              <span className="mt-1 flex items-center gap-2">
                <GunPreview skinId={p.skins.rifle ?? "standard"} width={130} />
                <span className="text-xs font-black italic" style={{ color: SKINS[p.skins.rifle ?? "standard"].accent }}>
                  {SKINS[p.skins.rifle ?? "standard"].name}
                </span>
              </span>
              <span className="block text-xs text-white/60 mt-0.5">{t("customizeLook")}</span>
            </span>
            <span className="shrink-0 bg-[#ff4655] px-3 py-2.5 font-black tracking-widest text-white text-sm"
              style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
              🎨 {t("characters")}
            </span>
          </button>
        </div>

        <div className="mt-5">
          <div className="text-xs font-black tracking-widest text-white/60 mb-2">
            {t("teamSize")} — {p.modeTab === "offline" ? t("teamSizeBots") : t("teamSizeRoom", { n: p.teamSize * 2 })}
          </div>
          <div className="flex gap-2" role="group" aria-label={t("teamSize")}>
            {([1, 2, 3, 4] as TeamSize[]).map((n) => (
              <button key={n} type="button" onClick={() => p.setTeamSize(n)} aria-pressed={p.teamSize === n}
                className={`flex-1 py-3 text-xl font-black italic tracking-wider transition-colors ${p.teamSize === n ? "bg-[#ff4655] text-white" : "bg-black/40 text-white/70 hover:bg-white/15"}`}
                style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
                {n}v{n}
              </button>
            ))}
          </div>
        </div>

        {p.modeTab === "offline" ? (
          <div className="mt-6">
            <div className="text-xs font-black tracking-widest text-white/60 mb-2">{t("modeSelect")}</div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-3" role="group" aria-label={t("modeSelect")}>
              {([
                ["spike", `💣 ${t("spikeMode")}`],
                ["tdm", t("tdm")],
                ["gungame", t("gunGame")],
                ["sniper", t("sniperOnly")],
                ["hideseek", t("hideSeek")],
                ["deathmatch", t("deathmatch")],
                ["training", t("training")],
                ["tutorial", t("tutorial")],
                ["zombie", t("zombie")],
                ["br", t("battleRoyale")],
              ] as [GameVariant, string][]).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={p.variant === id}
                  onClick={() => p.setVariant(id)}
                  className={`px-2 py-2.5 font-black tracking-wider text-sm ${p.variant === id ? "bg-[#ff4655] text-white" : "bg-black/45 text-white/75 hover:bg-white/15"}`}
                  style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
                  {label}
                </button>
              ))}
              <button type="button" aria-pressed={p.ranked}
                onClick={() => { p.setRanked(!p.ranked); p.setVariant("spike"); }}
                className={`px-2 py-2.5 font-black tracking-wider text-sm ${p.ranked ? "bg-[#ffd23c] text-[#3a2a00]" : "bg-black/45 text-white/75 hover:bg-white/15"}`}
                style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
                {t("ranked")} {p.ranked ? "✓" : ""}
              </button>
            </div>
            {p.ranked && <p className="-mt-1 mb-3 text-sm font-bold text-[#ffd23c]">{t("rankedSub")}</p>}
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="text-xs font-black tracking-widest text-white/60">{t("weather")}</span>
              {([
                ["clear", t("weatherClear")], ["rain", t("weatherRain")],
                ["snow", t("weatherSnow")], ["night", t("weatherNight")], ["cycle", t("weatherCycle")],
              ] as [WeatherId, string][]).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={p.weather === id}
                  onClick={() => p.setWeather(id)}
                  className={`px-3 py-1 text-sm font-black tracking-wider ${p.weather === id ? "bg-[#ece8e1] text-[#0f1923]" : "bg-white/10 text-white/70"}`}>
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              <span className="text-xs font-black tracking-widest text-white/60">{t("botDifficulty")}</span>
              {(["easy", "medium", "hard", "pro"] as Difficulty[]).map((d) => (
                <button key={d} type="button" onClick={() => p.setDifficulty(d)} aria-pressed={p.difficulty === d}
                  className={`px-3 py-1 text-sm font-black tracking-wider ${p.difficulty === d ? "bg-[#ece8e1] text-[#0f1923]" : "bg-white/10 text-white/70"}`}>
                  {t(d)}
                </button>
              ))}
            </div>
            <button type="button" onClick={p.onOffline}
              className="group relative bg-[#ff4655] px-12 py-4 text-2xl font-black italic tracking-widest text-white hover:bg-[#ff5c6a] transition-colors"
              style={{ clipPath: "polygon(14px 0,100% 0,calc(100% - 14px) 100%,0 100%)" }}>
              {t("play", { n: p.teamSize })}
            </button>
            <p className="mt-2 text-sm text-white/60">{t("playHint")}</p>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            <div className="bg-black/45 p-3 space-y-2">
              <div className="text-xs font-black tracking-widest text-white/60">{t("customRoom")}</div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("targetKills", { n: p.roomSettings.targetKills })}>
                {[10, 20, 30].map((n) => (
                  <button key={n} type="button" aria-pressed={p.roomSettings.targetKills === n}
                    onClick={() => p.setRoomSettings({ ...p.roomSettings, targetKills: n })}
                    className={`px-3 py-1.5 text-sm font-black ${p.roomSettings.targetKills === n ? "bg-[#00c4b3] text-[#04211d]" : "bg-white/10 text-white/70"}`}>
                    {t("targetKills", { n })}
                  </button>
                ))}
                {[3, 5, 10].map((n) => (
                  <button key={n} type="button" aria-pressed={p.roomSettings.matchMinutes === n}
                    onClick={() => p.setRoomSettings({ ...p.roomSettings, matchMinutes: n })}
                    className={`px-3 py-1.5 text-sm font-black ${p.roomSettings.matchMinutes === n ? "bg-[#00c4b3] text-[#04211d]" : "bg-white/10 text-white/70"}`}>
                    {t("matchMinutes", { n })}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("weaponsPreset")}>
                {([
                  ["all", t("allWeapons")], ["pistol", t("pistolOnly")], ["nosniper", t("noSniper")],
                ] as const).map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={p.roomSettings.weaponsPreset === id}
                    onClick={() => p.setRoomSettings({ ...p.roomSettings, weaponsPreset: id })}
                    className={`px-3 py-1.5 text-sm font-black ${p.roomSettings.weaponsPreset === id ? "bg-[#ece8e1] text-[#0f1923]" : "bg-white/10 text-white/70"}`}>
                    {label}
                  </button>
                ))}
                <span className="flex items-center gap-1.5 ml-1">
                  <span className="text-xs font-black tracking-widest text-white/60">{t("weather")}</span>
                  {([
                    ["clear", "☀️"], ["rain", "🌧️"], ["snow", "❄️"], ["night", "🌙"], ["cycle", "🌗"],
                  ] as [WeatherId, string][]).map(([id, label]) => (
                    <button key={id} type="button" aria-label={`${t("weather")} ${id}`} aria-pressed={p.weather === id}
                      onClick={() => p.setWeather(id)}
                      className={`px-2 py-1 text-sm ${p.weather === id ? "bg-[#ece8e1]" : "bg-white/10"}`}>
                      {label}
                    </button>
                  ))}
                </span>
              </div>
            </div>
            <button type="button" disabled={p.joining} onClick={p.onQuickMatch}
              className="block w-full bg-[#ff4655] px-10 py-4 text-2xl font-black italic tracking-widest text-white hover:bg-[#ff5c6a] disabled:opacity-50"
              style={{ clipPath: "polygon(14px 0,100% 0,calc(100% - 14px) 100%,0 100%)" }}>
              {p.joining ? t("searching") : t("quickMatch")}
              <span className="block text-xs font-bold tracking-wider opacity-80">{t("quickMatchSub")}</span>
            </button>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={p.joining} onClick={p.onParty}
                className="bg-[#7b4aff] px-5 py-2.5 font-black tracking-widest text-white hover:bg-[#8f66ff] disabled:opacity-50"
                style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
                {t("createParty")}
              </button>
              <button type="button" disabled={p.joining} onClick={p.onClanWar}
                className="bg-[#ffb020] px-5 py-2.5 font-black tracking-widest text-[#231600] hover:bg-[#ffc14d] disabled:opacity-50"
                style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
                {t("clanWars")}
              </button>
            </div>
            <p className="text-xs text-white/55">{t("partySub")}</p>
            <button type="button" disabled={p.joining} onClick={p.onCreate}
              className="bg-[#00c4b3] px-10 py-4 text-2xl font-black italic tracking-widest text-[#04211d] hover:bg-[#2ad8c6] disabled:opacity-50"
              style={{ clipPath: "polygon(14px 0,100% 0,calc(100% - 14px) 100%,0 100%)" }}>
              {p.joining ? t("connecting") : t("createRoom", { n: p.teamSize })}
            </button>
            <div className="flex gap-2 items-stretch">
              <input aria-label={t("roomCode")} value={p.joinCode} maxLength={5} placeholder={t("roomCode")}
                onChange={(e) => p.setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                onKeyDown={(e) => { if (e.key === "Enter" && p.joinCode.trim().length === 5) p.onJoin(); }}
                className="w-44 bg-white/10 border-b-2 border-[#00c4b3] px-3 py-2 text-lg font-black tracking-[0.25em] outline-none placeholder:text-white/35" />
              <button type="button" disabled={p.joining || p.joinCode.trim().length !== 5}
                onClick={() => p.onJoin()}
                className="bg-white/15 px-6 font-black tracking-widest hover:bg-white/25 disabled:opacity-40"
                style={{ clipPath: "polygon(8px 0,100% 0,calc(100% - 8px) 100%,0 100%)" }}>
                {t("join")}
              </button>
            </div>
            {p.onlineError && <p role="alert" className="text-[#ff8a94] font-bold">{p.onlineError}</p>}
            <div>
              <div className="text-xs font-black tracking-widest text-white/60 mb-1.5">{t("liveRooms")}</div>
              {p.roomsLoading && <p className="text-white/50 text-sm">{t("findingRooms")}</p>}
              {!p.roomsLoading && p.rooms.length === 0 && (
                <p className="text-white/50 text-sm">{t("noRooms")}</p>
              )}
              <div className="flex flex-wrap gap-2">
                {p.rooms.map((r) => (
                  <button key={r.code} type="button" onClick={() => p.onJoin(r.code)}
                    className="bg-black/40 border border-[#00c4b3]/50 px-3 py-2 text-left hover:bg-[#00c4b3]/20">
                    <span className="font-black tracking-widest text-[#00c4b3]">{r.code}</span>
                    <span className="ml-2 text-sm text-white/70">
                      {r.hostName} · {r.teamSize}v{r.teamSize} · {MAPS[(r.map as MapId)]?.name ?? r.map} · {r.players}/{r.teamSize * 2} {t("players")}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <p className="text-sm text-white/60">{t("onlineHint", { n: p.teamSize, m: p.teamSize * 2 })}</p>
          </div>
        )}

        <div className="mt-6 flex gap-2">
          <button type="button" aria-expanded={showHelp} onClick={() => { setShowHelp(!showHelp); setShowSettings(false); }}
            className={`px-5 py-2.5 font-black tracking-widest text-sm ${showHelp ? "bg-[#00c4b3] text-[#04211d]" : "bg-white/10 hover:bg-white/20"}`}>{t("controls")}</button>
          <button type="button" aria-expanded={showSettings} onClick={() => { setShowSettings(!showSettings); setShowHelp(false); }}
            className={`px-5 py-2.5 font-black tracking-widest text-sm ${showSettings ? "bg-[#00c4b3] text-[#04211d]" : "bg-white/10 hover:bg-white/20"}`}>{t("settings")}</button>
        </div>
        {showHelp && (
          <div className="mt-3 max-w-lg">
            <ControlsPanel sensitivity={p.sensitivity} setSensitivity={p.setSensitivity} lang={p.lang} setLang={p.setLang} />
            <p className="mt-2 text-sm text-white/70">
              <b className="text-white">{t("objective")}</b> {t("objectiveText")}
            </p>
          </div>
        )}
        {showSettings && (
          <div className="mt-3 bg-black/45 p-4 max-w-lg space-y-3">
            <div>
              <div className="text-xs font-black tracking-widest text-white/60 mb-1.5">{t("language")}</div>
              <LanguageSelect lang={p.lang} onChange={p.setLang} />
            </div>
            <label className="block text-xs font-black tracking-widest text-white/60">
              {t("sensitivity")} {p.sensitivity.toFixed(2)}
              <input aria-label={t("sensitivity")} type="range" min={0.3} max={2.5} step={0.05} value={p.sensitivity}
                onChange={(e) => p.setSensitivity(Number(e.target.value))} className="w-full accent-[#ff4655]" />
            </label>
            <label className="block text-xs font-black tracking-widest text-white/60">
              {t("volume")} {Math.round(p.volume * 100)}%
              <input aria-label={t("volume")} type="range" min={0} max={1} step={0.05} value={p.volume}
                onChange={(e) => p.setVolume(Number(e.target.value))} className="w-full accent-[#ff4655]" />
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black tracking-widest text-white/60">{t("graphics")}</span>
              {(["low", "medium", "high", "ultra"] as Quality[]).map((q) => (
                <button key={q} type="button" onClick={() => p.setQuality(q)} aria-pressed={p.quality === q}
                  className={`px-3 py-1 text-sm font-black ${p.quality === q ? "bg-[#ece8e1] text-[#0f1923]" : "bg-white/10 text-white/70"}`}>
                  {t(q)}
                </button>
              ))}
              <span className="text-xs text-white/45">{t("graphicsHint")}</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {([
                [t("music"), p.musicOn, p.setMusicOn],
                [t("aimAssist"), p.aimAssist, p.setAimAssist],
                [t("dataSaver"), p.dataSaver, p.setDataSaver],
                [t("streamerMode"), p.streamer, p.setStreamer],
              ] as [string, boolean, (v: boolean) => void][]).map(([label, value, setter]) => (
                <button key={label} type="button" aria-pressed={value} aria-label={label}
                  onClick={() => setter(!value)}
                  className={`px-3 py-1.5 text-sm font-black ${value ? "bg-[#00c4b3] text-[#04211d]" : "bg-white/10 text-white/70"}`}>
                  {label} {value ? "✓" : ""}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
    {/* sticky primary action — PLAY is always in thumb reach */}
    <div className="absolute inset-x-0 bottom-0 z-40 pb-safe bg-gradient-to-t from-[#0f1923] via-[#0f1923]/92 to-transparent px-5 pt-6 pb-3 sm:px-12">
      <div className="max-w-2xl flex items-center gap-3">
        <div className="hidden sm:block text-sm font-black tracking-widest text-white/70">
          {MAPS[p.mapId].name} · {p.teamSize}v{p.teamSize}
        </div>
        {p.modeTab === "offline" ? (
          <button type="button" onClick={p.onOffline}
            className="flex-1 bg-[#ff4655] px-8 py-3.5 text-xl sm:text-2xl font-black italic tracking-widest text-white hover:bg-[#ff5c6a] shadow-xl"
            style={{ clipPath: "polygon(14px 0,100% 0,calc(100% - 14px) 100%,0 100%)" }}>
            {t("play", { n: p.teamSize })}
          </button>
        ) : (
          <button type="button" disabled={p.joining} onClick={p.onCreate}
            className="flex-1 bg-[#00c4b3] px-8 py-3.5 text-xl sm:text-2xl font-black italic tracking-widest text-[#04211d] hover:bg-[#2ad8c6] disabled:opacity-50 shadow-xl"
            style={{ clipPath: "polygon(14px 0,100% 0,calc(100% - 14px) 100%,0 100%)" }}>
            {p.joining ? t("connecting") : t("createRoom", { n: p.teamSize })}
          </button>
        )}
      </div>
    </div>
    </>
  );
}

// ─── Buy menu ───────────────────────────────────────────────────────────────
function BuyMenu({ hud, engineRef, close }: { hud: HudState; engineRef: React.RefObject<Engine | null>; close: () => void }) {
  const items: { id: WeaponId | "armor"; name: string; price: number; desc: string }[] = [
    { id: "shotgun", name: WEAPONS.shotgun.name, price: WEAPONS.shotgun.price, desc: t("shotgunDesc") },
    { id: "smg", name: WEAPONS.smg.name, price: WEAPONS.smg.price, desc: t("smgDesc") },
    { id: "rifle", name: WEAPONS.rifle.name, price: WEAPONS.rifle.price, desc: t("rifleDesc") },
    { id: "sniper", name: WEAPONS.sniper.name, price: WEAPONS.sniper.price, desc: t("sniperDesc") },
    { id: "armor", name: t("armor"), price: 1000, desc: t("armorDesc") },
  ];
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg my-auto max-h-[94dvh] overflow-y-auto bg-[#0f1923]/96 border-t-4 border-[#ff4655] p-5"
        style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 20px),calc(100% - 20px) 100%,0 100%)" }}>
        <div className="flex items-baseline justify-between">
          <h2 className="text-3xl font-black italic tracking-wider">{t("buyMenu")}</h2>
          <div className="text-xl font-black text-[#ffb020]">◈ {hud.credits}</div>
        </div>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {items.map((it) => {
            const owned = it.id !== "armor" && hud.owned.includes(it.id as WeaponId);
            const afford = hud.credits >= it.price;
            return (
              <button key={it.id} type="button" disabled={!owned && !afford}
                onClick={() => engineRef.current?.buy(it.id)}
                className={`text-left p-3 transition-colors ${owned ? "bg-[#00c4b3]/20 border border-[#00c4b3]/60" : afford ? "bg-white/10 hover:bg-[#ff4655]/30" : "bg-white/5 opacity-45"}`}>
                <div className="flex justify-between items-baseline">
                  <span className="font-black tracking-wider">{it.name}</span>
                  <span className={`font-black ${owned ? "text-[#00c4b3]" : "text-[#ffb020]"}`}>{owned ? t("owned") : `◈ ${it.price}`}</span>
                </div>
                <div className="text-xs text-white/60 mt-0.5">{it.desc}</div>
              </button>
            );
          })}
          <button type="button" onClick={close}
            className="bg-[#ff4655] p-3 font-black tracking-widest text-white hover:bg-[#ff5c6a]">
            {t("doneFight")}
          </button>
        </div>
        <p className="mt-3 text-xs text-white/45 tracking-wider">{t("buyHint")}</p>
      </div>
    </div>
  );
}

function Scoreboard({ hud, close, streamer }: { hud: HudState; close: () => void; streamer?: boolean }) {
  const teams = (["alpha", "bravo"] as const).map((team) => ({
    team, rows: hud.scoreboard.filter((r) => r.team === team),
  }));
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4 overflow-y-auto" onClick={close}>
      <div className="w-full max-w-md my-auto bg-[#0f1923]/95 border-t-4 border-[#ece8e1] p-5" onClick={(e) => e.stopPropagation()}>
        <h2 className="text-2xl font-black italic tracking-wider">{t("scoreboard")}</h2>
        <div className="mt-1 text-sm tracking-widest text-white/60">
          ALPHA <span className="text-[#00c4b3] font-black">{hud.scoreAlpha}</span>
          {" — "}<span className="text-[#ff4655] font-black">{hud.scoreBravo}</span> BRAVO
          <span className="ml-2 text-white/40">{MAPS[hud.mapId].name}</span>
        </div>
        {teams.map(({ team, rows }) => (
          <table key={team} className="mt-3 w-full text-left">
            <thead>
              <tr className="text-xs tracking-widest text-white/45 border-b border-white/15">
                <th className="py-1.5">{team === "alpha" ? "ALPHA" : "BRAVO"} · {t("player")}</th>
                <th>{t("agent")}</th><th className="text-right">K</th><th className="text-right">D</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.name}-${i}`} className={`border-b border-white/10 ${r.isMe ? "text-white font-black" : "text-white/75"} ${!r.alive ? "opacity-45" : ""}`}>
                  <td className="py-1.5">
                    <span className={`inline-block h-2.5 w-2.5 mr-2 ${r.team === "alpha" ? "bg-[#00c4b3]" : "bg-[#ff4655]"}`} />
                    {streamer && !r.isMe ? "PLAYER" : r.name}{r.isMe ? ` (${t("you")})` : ""}{!r.alive ? " ✕" : ""}
                  </td>
                  <td className="text-sm">{r.agent}</td>
                  <td className="text-right font-bold">{r.kills}</td>
                  <td className="text-right">{r.deaths}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ))}
        <button type="button" onClick={close} className="mt-4 w-full bg-white/10 py-2.5 font-black tracking-widest hover:bg-white/20">{t("close")}</button>
      </div>
    </div>
  );
}

// ─── HUD + touch controls ───────────────────────────────────────────────────
interface HudProps {
  hud: HudState;
  minimapRef: React.RefObject<HTMLCanvasElement | null>;
  isTouch: boolean;
  engineRef: React.RefObject<Engine | null>;
  openPause: () => void; openBuy: () => void; openScore: () => void;
  streamer: boolean; onSkipTutorial: () => void;
}
const WEAPON_SLOTS: WeaponId[] = ["pistol", "shotgun", "smg", "rifle", "sniper"];
function Hud({ hud, minimapRef, isTouch, engineRef, openPause, openBuy, openScore, streamer, onSkipTutorial }: HudProps) {
  const mask = (n: string) => (streamer ? "PLAYER" : n);
  const joyRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyId = useRef<number | null>(null);
  const lookId = useRef<number | null>(null);
  const lookLast = useRef({ x: 0, y: 0 });
  const [copied, setCopied] = useState(false);

  const joyStart = (e: React.PointerEvent) => {
    joyId.current = e.pointerId;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    joyMove(e);
  };
  const joyMove = (e: React.PointerEvent) => {
    if (joyId.current !== e.pointerId || !joyRef.current) return;
    const rect = joyRef.current.getBoundingClientRect();
    let dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    let dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > 1) { dx /= len; dy /= len; }
    setJoyKnob({ x: dx * 34, y: dy * 34 });
    engineRef.current?.setJoystick(dx, dy);
  };
  const joyEnd = (e: React.PointerEvent) => {
    if (joyId.current !== e.pointerId) return;
    joyId.current = null; setJoyKnob({ x: 0, y: 0 });
    engineRef.current?.setJoystick(0, 0);
  };
  const lookStart = (e: React.PointerEvent) => {
    if (e.pointerType !== "touch") return;
    lookId.current = e.pointerId;
    lookLast.current = { x: e.clientX, y: e.clientY };
  };
  const lookMove = (e: React.PointerEvent) => {
    if (lookId.current !== e.pointerId) return;
    const dx = e.clientX - lookLast.current.x;
    const dy = e.clientY - lookLast.current.y;
    lookLast.current = { x: e.clientX, y: e.clientY };
    engineRef.current?.setLook(dx * 2.6, dy * 2.6);
  };
  const lookEnd = (e: React.PointerEvent) => {
    if (lookId.current === e.pointerId) lookId.current = null;
  };
  const hold = (fn: (v: boolean) => void) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); engineRef.current?.unlockAudio(); fn(true); },
    onPointerUp: () => fn(false),
    onPointerLeave: () => fn(false),
    onPointerCancel: () => fn(false),
  });
  const gap = hud.spreadPx;

  return (
    <div className="absolute inset-0 z-20 pointer-events-none">
      <div className="absolute inset-0 transition-opacity duration-150"
        style={{ opacity: Math.max(hud.damageFlash * 0.55, hud.alive && hud.health <= 30 ? 0.32 : 0),
                 background: "radial-gradient(ellipse at center, transparent 42%, rgba(255,30,45,0.85) 100%)" }} />
      {hud.ultActive && <div className="absolute inset-0" style={{ background: "radial-gradient(ellipse at center, transparent 55%, rgba(255,176,32,0.4) 100%)" }} />}

      {/* damage direction indicator */}
      {hud.damageDir > -100 && hud.alive && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2"
          style={{ transform: `translate(-50%,-50%) rotate(${hud.damageDir}rad)` }}>
          <div className="h-24 w-24 relative">
            <div className="absolute left-1/2 top-0 -translate-x-1/2 h-0 w-0 border-l-[13px] border-r-[13px] border-b-[20px] border-l-transparent border-r-transparent border-b-[#ff4655] drop-shadow-[0_0_6px_rgba(255,70,85,0.9)]" />
          </div>
        </div>
      )}

      {isTouch && hud.alive && (
        <div className="absolute right-0 top-0 h-full w-[55%] pointer-events-auto touch-none"
          aria-hidden
          onPointerDown={lookStart} onPointerMove={lookMove}
          onPointerUp={lookEnd} onPointerCancel={lookEnd} />
      )}

      {/* crosshair — gap follows real weapon spread */}
      {hud.alive && (
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          {hud.zoomed && hud.currentWeapon === "sniper" ? (
            <div className="h-[86vmin] w-[86vmin] rounded-full border-[3px] border-black/70 relative"
              style={{ boxShadow: "0 0 0 999px rgba(0,0,0,0.55)" }}>
              <div className="absolute left-1/2 top-0 h-full w-px bg-black/70" />
              <div className="absolute top-1/2 left-0 w-full h-px bg-black/70" />
            </div>
          ) : (
            <svg width="90" height="90" viewBox="-45 -45 90 90" aria-hidden
              style={{ filter: "drop-shadow(0 1px 1px rgba(0,0,0,0.8))" }}>
              <g stroke="#00ff9d" strokeWidth="2.4" strokeLinecap="round">
                <line x1="0" y1={-gap - 9} x2="0" y2={-gap} />
                <line x1="0" y1={gap} x2="0" y2={gap + 9} />
                <line x1={-gap - 9} y1="0" x2={-gap} y2="0" />
                <line x1={gap} y1="0" x2={gap + 9} y2="0" />
              </g>
              <circle cx="0" cy="0" r="1.6" fill="#00ff9d" />
            </svg>
          )}
          {hud.hitmark > 0 && (
            <svg className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" width="30" height="30" viewBox="0 0 30 30" aria-hidden>
              <g stroke={hud.hitmarkKill ? "#ff4655" : "#ffffff"} strokeWidth="3" strokeLinecap="round">
                <line x1="4" y1="4" x2="11" y2="11" /><line x1="26" y1="4" x2="19" y2="11" />
                <line x1="4" y1="26" x2="11" y2="19" /><line x1="26" y1="26" x2="19" y2="19" />
              </g>
            </svg>
          )}
        </div>
      )}

      {/* top bar: score + timer */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 pt-safe">
        <div className="flex items-stretch mt-2 shadow-lg" style={{ clipPath: "polygon(10px 0,calc(100% - 10px) 0,100% 100%,0 100%)" }}>
          <div className="bg-[#00c4b3] text-[#04211d] px-2.5 sm:px-5 py-1 text-center">
            <div className="text-[10px] font-black tracking-wider whitespace-nowrap">ALPHA</div>
            <div className="text-xl sm:text-2xl font-black leading-none">{hud.scoreAlpha}</div>
          </div>
          <div className={`px-2.5 sm:px-4 py-1 text-center ${hud.spikeState === "planted" ? "bg-[#ff4655] text-white animate-pulse" : hud.phase === "buy" ? "bg-[#ffb020] text-[#231600]" : "bg-[#0f1923]/90 text-white"}`}>
            <div className="text-[10px] font-black tracking-widest">
              {hud.mode === "online"
                ? `${hud.teamSize}v${hud.teamSize} · ${hud.playersOnline}/${hud.teamSize * 2}`
                : hud.mode === "spectate" ? t("spectate")
                : hud.variant === "zombie" ? t("waveN", { n: hud.wave })
                : hud.variant === "br" ? t("aliveLeft", { n: hud.aliveCount })
                : hud.variant === "deathmatch" ? t("deathmatch")
                : hud.variant === "tdm" ? t("tdm")
                : hud.variant === "gungame" ? t("gunLevel", { n: hud.gunLevel })
                : hud.variant === "sniper" ? t("sniperOnly")
                : hud.variant === "hideseek" ? `${hud.hideRole === "seeker" ? t("seeker") : t("hider")} ${hud.foundCount}/${hud.hideTotal}`
                : hud.variant === "tutorial" ? t("tutorial")
                : hud.variant === "training" ? t("training")
                : hud.spikeState === "planted" ? t("spikePlanted")
                : hud.phase === "buy" ? t("buyPhase")
                : `${t("round")} ${hud.round}`}
            </div>
            <div className="text-xl sm:text-2xl font-black leading-none tabular-nums">
              {hud.mode === "online" ? `${hud.kills} ${t("kills")}` : fmtTime(hud.timer)}
            </div>
          </div>
          <div className="bg-[#ff4655] text-white px-2.5 sm:px-5 py-1 text-center">
            <div className="text-[10px] font-black tracking-wider whitespace-nowrap">BRAVO</div>
            <div className="text-xl sm:text-2xl font-black leading-none">{hud.scoreBravo}</div>
          </div>
        </div>
        {hud.connWarning && (
          <div className="mt-1.5 bg-[#ffb020] text-[#231600] text-center text-xs font-black tracking-wider px-2 py-1">
            {t("connWarning")}
          </div>
        )}
      </div>

      {/* minimap + room info */}
      <div className="absolute left-3 top-3 pt-safe">
        <canvas ref={minimapRef} width={132} height={132} className="h-[88px] w-[88px] sm:h-[132px] sm:w-[132px] border border-white/25 shadow-lg" aria-label={t("minimap")} />
        <div className="mt-1.5 inline-block bg-black/55 px-2 py-1 text-[11px] font-black tracking-wider tabular-nums">
          <span className={hud.fps >= 50 ? "text-[#3ddc84]" : hud.fps >= 30 ? "text-[#ffb020]" : "text-[#ff4655]"}>
            {t("fps")} {hud.fps}
          </span>
          {hud.mode === "online" && (
            <span className={hud.ping <= 90 ? "text-[#3ddc84]" : hud.ping <= 200 ? "text-[#ffb020]" : "text-[#ff4655]"}>
              {" · "}{t("ping")} {hud.ping}ms
            </span>
          )}
        </div>
        {hud.mode === "online" && !streamer && (
          <button type="button" className="pointer-events-auto mt-1.5 block bg-black/60 px-2.5 py-1.5 text-left"
            aria-label={`${t("roomCodeLabel")} ${hud.roomCode}`}
            onClick={() => {
              void navigator.clipboard?.writeText(hud.roomCode).catch(() => undefined);
              setCopied(true); setTimeout(() => setCopied(false), 1600);
            }}>
            <span className="text-[10px] font-black tracking-widest text-[#00c4b3]">{t("roomCodeLabel")}</span>
            <span className="block text-lg font-black tracking-[0.3em] leading-none">{hud.roomCode}</span>
            <span className="text-[11px] text-white/60">{copied ? t("copied") : t("tapCopy", { n: hud.playersOnline, m: hud.teamSize * 2 })}</span>
          </button>
        )}
        {hud.mode === "online" && hud.playersOnline <= 1 && (
          <div className="mt-1.5 max-w-[170px] bg-[#ffb020]/90 text-[#231600] px-2.5 py-1.5 text-xs font-bold">
            {t("aloneHint")}
          </div>
        )}
      </div>

      {/* kill feed + buttons */}
      <div className="absolute right-3 top-16 sm:top-3 pt-safe flex flex-col items-end gap-1.5">
        <div className="flex gap-1.5 pointer-events-auto">
          <button type="button" aria-label={t("scoreboard")} onClick={openScore}
            className="bg-black/55 px-2.5 py-2 text-xs sm:text-sm font-black tracking-wider hover:bg-black/75">{t("score")}</button>
          <button type="button" aria-label={t("pause")} onClick={openPause}
            className="bg-black/55 px-3 py-2 text-sm font-black tracking-wider hover:bg-black/75">❚❚</button>
        </div>
        {hud.killFeed.map((k) => (
          <div key={k.id} className={`px-2.5 py-1 text-sm font-bold shadow ${k.mine ? "bg-[#ff4655] text-white" : "bg-black/60 text-white/90"}`}>
            {mask(k.killer)} <span className="opacity-70">[{k.weapon || "✕"}{k.headshot ? " ⌖" : ""}]</span> {mask(k.victim)}
          </div>
        ))}
      </div>

      {hud.banner && hud.variant !== "tutorial" && (
        <div className="absolute left-1/2 top-[22%] -translate-x-1/2 text-center w-full px-4">
          <div className="text-4xl sm:text-6xl font-black italic tracking-tight drop-shadow-[0_3px_0_rgba(0,0,0,0.55)]">{hud.banner}</div>
          {hud.bannerSub && <div className="mt-1 text-sm sm:text-base font-bold tracking-wider text-white/90 drop-shadow">{hud.bannerSub}</div>}
        </div>
      )}

      {hud.alive && hud.inPlantZone && (
        <div className="absolute left-1/2 bottom-[26%] -translate-x-1/2 text-center">
          <div className="bg-black/65 px-4 py-2 font-black tracking-widest">
            {t("plantPrompt", { s: hud.inPlantZone, key: isTouch ? t("plantKeyTouch") : t("plantKeyPc") })}
          </div>
          {hud.plantProgress > 0 && (
            <div className="mt-2 h-2.5 w-64 mx-auto bg-black/60">
              <div className="h-full bg-[#ff4655] transition-[width] duration-100" style={{ width: `${hud.plantProgress * 100}%` }} />
            </div>
          )}
        </div>
      )}
      {!hud.alive && (
        <div className="absolute left-1/2 bottom-[24%] -translate-x-1/2 bg-black/65 px-5 py-2.5 font-black tracking-widest text-center">
          {hud.mode === "online"
            ? t("respawnIn", { n: Math.ceil(hud.respawnIn) })
            : t("eliminatedSpectate")}
        </div>
      )}

      {/* bottom-left: health + abilities */}
      <div className="absolute left-3 bottom-3 pb-safe">
        <div className="flex items-end gap-2">
          <div className={`text-5xl font-black leading-none tabular-nums drop-shadow-[0_2px_0_rgba(0,0,0,0.6)] ${hud.health <= 30 ? "text-[#ff4655]" : "text-white"}`}>
            {hud.health}
          </div>
          {hud.shield > 0 && <div className="text-xl font-black text-[#7fe7dc] drop-shadow">🛡{hud.shield}</div>}
        </div>
        <div className="mt-1.5 h-2 w-40 bg-black/55">
          <div className={`h-full transition-[width] duration-200 ${hud.health <= 30 ? "bg-[#ff4655]" : "bg-[#ece8e1]"}`}
            style={{ width: `${hud.health}%` }} />
        </div>
        <div className="mt-2 flex gap-1.5 pointer-events-auto">
          <AbilityBtn label="Q" sub={hud.qCharges > 1 ? `${hud.abilityQName} ×${hud.qCharges}` : hud.abilityQName}
            cd={hud.qCd} onClick={() => engineRef.current?.useAbilityQ()} />
          <AbilityBtn label="E" sub={hud.eCharges > 1 ? `${hud.abilityEName} ×${hud.eCharges}` : hud.abilityEName}
            cd={hud.eCd} onClick={() => engineRef.current?.useAbilityE()} />
          <button type="button" aria-label={`${t("ultimate")} ${hud.ultName}`} onClick={() => engineRef.current?.useUlt()}
            className={`h-12 min-w-11 max-w-[62px] px-1 text-center shadow overflow-hidden ${hud.ultCharge >= hud.ultCost ? "bg-[#ffb020] text-[#231600] animate-pulse" : "bg-black/55 text-white/70"}`}
            style={{ clipPath: "polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%)" }}>
            <span className="block text-base font-black leading-none">X</span>
            <span className="block text-[8px] font-black tracking-wide truncate">{hud.ultActive ? t("ultActive") : `${hud.ultName} ${hud.ultCharge}/${hud.ultCost}`}</span>
          </button>
        </div>
      </div>

      {/* bottom-right: weapon slots / ammo / credits */}
      <div className={`absolute right-3 pb-safe text-right ${isTouch ? "bottom-64" : "bottom-3"}`}>
        <button type="button" aria-label={t("openBuy")} onClick={openBuy}
          className="pointer-events-auto bg-black/55 px-3 py-1.5 font-black text-[#ffb020] tracking-wider hover:bg-black/75">
          ◈ {hud.credits} · {t("buy")} {isTouch ? "" : "(B)"}
        </button>
        <div className="mt-1.5 flex justify-end gap-1 pointer-events-auto">
          {WEAPON_SLOTS.map((w, i) => {
            const owned = hud.owned.includes(w);
            const active = hud.currentWeapon === w;
            return (
              <button key={w} type="button" disabled={!owned}
                aria-label={`${i + 1} ${WEAPONS[w].name}`}
                onClick={() => engineRef.current?.switchWeapon(w)}
                className={`px-2 py-1 text-[11px] font-black tracking-wider ${active ? "bg-[#ff4655] text-white" : owned ? "bg-black/55 text-white/85 hover:bg-black/75" : "bg-black/30 text-white/25"}`}>
                {i + 1}<span className="hidden sm:inline"> {WEAPONS[w].name.split(" ")[0]}</span>
              </button>
            );
          })}
        </div>
        <div className="mt-1 text-sm font-black tracking-[0.2em] text-white/85 drop-shadow">{hud.weaponName}</div>
        <button type="button" aria-label={t("switchWeapon")} onClick={() => engineRef.current?.cycleWeapon()}
          className="pointer-events-auto leading-none">
          <span className={`text-5xl font-black tabular-nums drop-shadow-[0_2px_0_rgba(0,0,0,0.6)] ${hud.ammo === 0 ? "text-[#ff4655]" : "text-white"}`}>{hud.ammo}</span>
          <span className="text-xl font-bold text-white/60 tabular-nums"> / {hud.reserve}</span>
        </button>
        {hud.reloading && <div className="text-sm font-black tracking-widest text-[#ffb020] animate-pulse">{t("reloading")}</div>}
        {!hud.reloading && hud.ammo > 0 && hud.ammo <= 5 && (
          <div className="text-sm font-black tracking-widest text-[#ff8a94]">{t("lowAmmo")}</div>
        )}
      </div>

      {hud.variant === "tutorial" && !hud.matchOver && (
        <div className="absolute inset-x-0 top-[16%] z-30 flex justify-center px-4">
          <div className="pointer-events-auto bg-black/75 border-t-4 border-[#00c4b3] px-5 py-3 text-center max-w-md w-full">
            <div className="text-[11px] font-black tracking-widest text-[#00c4b3]">
              {t("tutorial")} {Math.min(hud.tutorialStep + 1, hud.tutorialTotal)}/{hud.tutorialTotal}
            </div>
            <div className="mt-1 text-lg sm:text-xl font-black">
              {t(`tut${Math.min(hud.tutorialStep + 1, 7)}`)}
            </div>
            <div className="mt-2 h-1.5 bg-white/15">
              <div className="h-full bg-[#00c4b3] transition-[width] duration-300"
                style={{ width: `${(hud.tutorialStep / hud.tutorialTotal) * 100}%` }} />
            </div>
            <div className="mt-2.5 flex justify-center gap-2">
              <button type="button" onClick={() => engineRef.current?.tutorialNext()}
                className="bg-[#00c4b3] px-5 py-2 font-black tracking-widest text-[#04211d]">
                {hud.tutorialStep >= 6 ? t("finish") : t("nextStep")}
              </button>
              <button type="button" onClick={onSkipTutorial}
                className="bg-white/15 px-5 py-2 font-black tracking-widest hover:bg-white/25">
                {t("skip")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* touch controls */}
      {isTouch && hud.alive && (
        <>
          <div ref={joyRef}
            className="absolute left-5 bottom-44 h-32 w-32 rounded-full border-2 border-white/30 bg-black/30 pointer-events-auto touch-none"
            aria-label="Movement joystick"
            onPointerDown={joyStart} onPointerMove={joyMove}
            onPointerUp={joyEnd} onPointerCancel={joyEnd}>
            <div className="absolute left-1/2 top-1/2 h-14 w-14 rounded-full bg-white/35 border border-white/50"
              style={{ transform: `translate(calc(-50% + ${joyKnob.x}px), calc(-50% + ${joyKnob.y}px))` }} />
          </div>
          <div className="absolute right-4 bottom-4 pb-safe flex items-end gap-2.5 pointer-events-auto">
            <div className="flex flex-col gap-2.5">
              <TouchBtn label={t("jump")} {...hold((v) => { const e = engineRef.current; if (e) e.input.jump = v; })} />
              <TouchBtn label={t("crouch")} {...hold((v) => { engineRef.current?.setCrouch(v); })} />
              <TouchBtn label={t("reload")} onClick={() => engineRef.current?.reload()} />
              {hud.inPlantZone && (
                <TouchBtn label={t("plant")} accent {...hold((v) => { const e = engineRef.current; if (e) e.input.plant = v; })} />
              )}
            </div>
            <div className="flex flex-col items-center gap-2.5">
              <TouchBtn label={t("zoom")} {...hold((v) => { const e = engineRef.current; if (e) e.input.zoom = v; })} />
              <button type="button" aria-label={t("fire")}
                className="h-24 w-24 rounded-full bg-[#ff4655]/85 border-4 border-white/50 text-xl font-black tracking-wider active:bg-[#ff4655] touch-none"
                {...hold((v) => { const e = engineRef.current; if (e) { e.unlockAudio(); e.input.fire = v; } })}>
                {t("fire")}
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function AbilityBtn({ label, sub, cd, onClick }: { label: string; sub: string; cd: number; onClick: () => void }) {
  return (
    <button type="button" aria-label={sub} onClick={onClick}
      className={`relative h-12 min-w-11 max-w-[62px] px-1 text-center shadow overflow-hidden ${cd > 0 ? "bg-black/55 text-white/45" : "bg-[#ece8e1] text-[#0f1923]"}`}
      style={{ clipPath: "polygon(6px 0,100% 0,calc(100% - 6px) 100%,0 100%)" }}>
      <span className="block text-base font-black leading-none">{cd > 0 ? Math.ceil(cd) : label}</span>
      <span className="block text-[8px] font-black tracking-wide truncate">{sub}</span>
    </button>
  );
}
function TouchBtn({ label, accent, ...props }: { label: string; accent?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label}
      className={`h-14 w-14 rounded-full border-2 text-[10px] font-black tracking-wide touch-none px-0.5 ${accent ? "bg-[#ffb020]/90 text-[#231600] border-white/60" : "bg-black/50 text-white border-white/35 active:bg-black/75"}`}
      {...props}>
      {label}
    </button>
  );
}

// ─── Killcam banner ─────────────────────────────────────────────────────────
function KillcamBanner({ hud }: { hud: HudState }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((x) => x + 1), 250);
    return () => window.clearInterval(id);
  }, [hud.deathAt]);
  if (performance.now() - hud.deathAt > 3200) return null;
  return (
    <div className="pointer-events-none absolute inset-x-0 top-[16%] z-30 flex justify-center px-4">
      <div className="bg-black/70 border-t-4 border-[#ff4655] px-6 py-3 text-center">
        <div className="text-2xl font-black italic tracking-wider text-[#ff8a94]">
          {t("killedBy", { name: hud.killerName })}
        </div>
        {hud.killerWeapon && <div className="text-sm font-bold text-white/70">{hud.killerWeapon}</div>}
      </div>
    </div>
  );
}

// ─── In-game chat + emotes + voice (WebRTC mesh via server signaling) ──────
interface ChatMsg { id: number; name: string; text: string; kind: string }
function ChatVoice({ hud, engineRef, onlineInfo, blocked, myName }: {
  hud: HudState;
  engineRef: React.RefObject<Engine | null>;
  onlineInfo: React.RefObject<{ code: string; playerId: string; token: string; players: RemotePlayer[] } | null>;
  blocked: string[];
  myName: string;
}) {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [draft, setDraft] = useState("");
  const [emoteToast, setEmoteToast] = useState("");
  const lastId = useRef(0);
  const [voiceOn, setVoiceOn] = useState(false);
  const [muted, setMuted] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState("");
  const streamRef = useRef<MediaStream | null>(null);
  const peersRef = useRef(new Map<string, RTCPeerConnection>());
  const voicePollRef = useRef<number | null>(null);
  const lastSignalRef = useRef(0);
  const isOnline = hud.mode === "online";

  // poll chat while online
  useEffect(() => {
    if (!isOnline) return;
    let live = true;
    const load = () => {
      const info = onlineInfo.current;
      if (!info) return;
      void api.listChat({ code: info.code, afterId: lastId.current }).then((res) => {
        if (!live || res.messages.length === 0) return;
        lastId.current = Math.max(lastId.current, ...res.messages.map((m) => m.id));
        const visible = res.messages.filter(
          (m) => !blocked.some((b) => b.toLowerCase() === m.name.toLowerCase()));
        setMessages((prev) => [...prev, ...visible].slice(-40));
        const emote = [...visible].reverse().find((m) => m.kind === "emote" && m.name !== myName);
        if (emote) {
          setEmoteToast(`${emote.name} ${emote.text}`);
          window.setTimeout(() => setEmoteToast(""), 2600);
        }
      }).catch(() => undefined);
    };
    load();
    const id = window.setInterval(load, 2200);
    return () => { live = false; window.clearInterval(id); };
  }, [isOnline, onlineInfo, blocked, myName]);

  const send = async (text: string, kind: "chat" | "emote") => {
    const info = onlineInfo.current;
    engineRef.current?.emote();
    if (kind === "emote") {
      setEmoteToast(`${myName} ${text}`);
      window.setTimeout(() => setEmoteToast(""), 2600);
    }
    if (!info) return;
    await api.sendChat({
      code: info.code, playerId: info.playerId, token: info.token, text, kind,
    }).catch(() => undefined);
  };

  const stopVoice = useCallback(() => {
    if (voicePollRef.current) { window.clearInterval(voicePollRef.current); voicePollRef.current = null; }
    for (const pc of peersRef.current.values()) pc.close();
    peersRef.current.clear();
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    setVoiceOn(false);
    setVoiceStatus("");
  }, []);
  useEffect(() => () => stopVoice(), [stopVoice]);

  const startVoice = async () => {
    const info = onlineInfo.current;
    if (!info) return;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setVoiceStatus(t("voiceDenied"));
      return;
    }
    streamRef.current = stream;
    setVoiceOn(true);
    setMuted(false);
    setVoiceStatus(t("voice"));
    const signal = (toPlayer: string, payload: unknown) => {
      void api.voiceSignal({
        code: info.code, playerId: info.playerId, token: info.token,
        toPlayer, payload: JSON.stringify(payload),
      }).catch(() => undefined);
    };
    const makePeer = (peerId: string): RTCPeerConnection => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;
      const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      peersRef.current.set(peerId, pc);
      for (const track of stream.getTracks()) pc.addTrack(track, stream);
      pc.onicecandidate = (ev) => {
        if (ev.candidate) signal(peerId, { kind: "ice", candidate: ev.candidate.toJSON() });
      };
      pc.ontrack = (ev) => {
        const audio = new Audio();
        audio.srcObject = ev.streams[0] ?? null;
        audio.autoplay = true;
        void audio.play().catch(() => undefined);
        setVoiceStatus(t("voiceConnected"));
      };
      return pc;
    };
    const connectToPeers = async () => {
      for (const pl of info.players) {
        if (pl.id === info.playerId || peersRef.current.has(pl.id)) continue;
        // lower id initiates to avoid offer glare
        if (info.playerId < pl.id) {
          const pc = makePeer(pl.id);
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          signal(pl.id, { kind: "offer", sdp: pc.localDescription });
        }
      }
    };
    void connectToPeers();
    voicePollRef.current = window.setInterval(() => {
      void connectToPeers();
      void api.voicePoll({
        code: info.code, playerId: info.playerId, token: info.token,
        afterId: lastSignalRef.current,
      }).then(async (res) => {
        for (const sig of res.signals) {
          lastSignalRef.current = Math.max(lastSignalRef.current, sig.id);
          try {
            const data = JSON.parse(sig.payload) as {
              kind: string; sdp?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit;
            };
            const pc = makePeer(sig.fromPlayer);
            if (data.kind === "offer" && data.sdp) {
              await pc.setRemoteDescription(data.sdp);
              const answer = await pc.createAnswer();
              await pc.setLocalDescription(answer);
              signal(sig.fromPlayer, { kind: "answer", sdp: pc.localDescription });
            } else if (data.kind === "answer" && data.sdp) {
              await pc.setRemoteDescription(data.sdp);
            } else if (data.kind === "ice" && data.candidate) {
              await pc.addIceCandidate(data.candidate).catch(() => undefined);
            }
          } catch { /* ignore bad signal */ }
        }
      }).catch(() => undefined);
    }, 1500);
  };

  const emotes = ["👋", "💃", "😂", "👍", "🔥", "😎"];
  return (
    <>
      {emoteToast && (
        <div className="pointer-events-none absolute inset-x-0 top-[26%] z-30 flex justify-center px-4">
          <div className="bg-black/65 px-5 py-2 text-2xl font-black italic">{emoteToast}</div>
        </div>
      )}
      <div className="absolute left-3 bottom-36 sm:bottom-28 z-30 flex flex-col gap-1.5">
        <button type="button" aria-label={t("chat")} aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="bg-black/65 border border-white/25 w-11 h-11 text-xl font-black hover:bg-black/85">
          💬
        </button>
        {isOnline && (
          <button type="button" aria-label={t("voice")} aria-pressed={voiceOn}
            onClick={() => { if (voiceOn) stopVoice(); else void startVoice(); }}
            className={`w-11 h-11 text-xl font-black border ${voiceOn ? "bg-[#00c4b3] text-[#04211d] border-[#00c4b3]" : "bg-black/65 border-white/25 hover:bg-black/85"}`}>
            🎙️
          </button>
        )}
        {voiceOn && (
          <button type="button" aria-label={muted ? t("unmute") : t("mute")} aria-pressed={muted}
            onClick={() => {
              const next = !muted;
              setMuted(next);
              streamRef.current?.getAudioTracks().forEach((tr) => { tr.enabled = !next; });
            }}
            className="bg-black/65 border border-white/25 w-11 h-11 text-lg font-black hover:bg-black/85">
            {muted ? "🔇" : "🔊"}
          </button>
        )}
      </div>
      {voiceStatus && (
        <div className="absolute left-3 bottom-[13.5rem] sm:bottom-44 z-30 bg-black/65 px-2.5 py-1 text-xs font-bold">
          {voiceStatus}
        </div>
      )}
      {open && (
        <div className="absolute left-3 bottom-48 sm:bottom-40 z-40 w-[min(320px,86vw)] bg-[#0f1923]/94 border-t-4 border-[#00c4b3] p-3">
          <div className="flex items-center justify-between">
            <span className="font-black tracking-widest">{t("chat")}</span>
            <button type="button" aria-label={t("back")} onClick={() => setOpen(false)}
              className="bg-white/10 px-2 py-0.5 font-black">✕</button>
          </div>
          <div className="mt-2 h-36 overflow-y-auto space-y-1 text-sm">
            {messages.map((m) => (
              <div key={m.id} className={m.kind === "emote" ? "text-lg" : ""}>
                <b className="text-[#7fe7dc]">{m.name}:</b> {m.text}
              </div>
            ))}
            {!isOnline && <div className="text-white/55 font-bold">{t("spectateSub")}</div>}
          </div>
          <div className="mt-2 flex gap-1" role="group" aria-label="Emotes">
            {emotes.map((e) => (
              <button key={e} type="button" aria-label={`Emote ${e}`}
                onClick={() => void send(e, "emote")}
                className="flex-1 bg-white/10 py-1.5 text-xl hover:bg-white/25">{e}</button>
            ))}
          </div>
          {isOnline && (
            <form className="mt-2 flex gap-1.5" onSubmit={(ev) => {
              ev.preventDefault();
              const text = draft.trim().slice(0, 80);
              if (!text) return;
              setDraft("");
              void send(text, "chat");
            }}>
              <input aria-label={t("typeMessage")} value={draft} maxLength={80}
                onChange={(e) => setDraft(e.target.value)} placeholder={t("typeMessage")}
                className="flex-1 min-w-0 bg-white/10 border-b-2 border-[#00c4b3] px-2.5 py-2 font-bold outline-none placeholder:text-white/30" />
              <button type="submit" className="bg-[#00c4b3] px-3.5 font-black text-[#04211d]">{t("send")}</button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
