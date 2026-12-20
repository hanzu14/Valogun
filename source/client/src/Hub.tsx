import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "./api";
import { actionFields } from "@hatch/space-sdk/fields" with { type: "macro" };
import type { Actions } from "../../server/src/actions";
import { t } from "./i18n";
import { BP_REWARDS, CHARACTERS, SKINS, UNLOCK_PRICES, type CharacterId, type SkinId } from "./game/looks";

const FIELDS = actionFields<typeof Actions>();

export interface ReplayEntry {
  at: number; mode: string; map: string; won: boolean;
  kills: number; deaths: number; headshots: number; scoreA: number; scoreB: number;
}
export function loadReplays(): ReplayEntry[] {
  try {
    const raw = JSON.parse(localStorage.getItem("sp-replays") || "[]") as ReplayEntry[];
    return Array.isArray(raw) ? raw.slice(0, 12) : [];
  } catch { return []; }
}
export function saveReplay(entry: ReplayEntry) {
  try {
    localStorage.setItem("sp-replays", JSON.stringify([entry, ...loadReplays()].slice(0, 12)));
  } catch { /* full */ }
}

export interface Profile {
  coins: number; rankPoints: number; wins: number; losses: number;
  kills: number; deaths: number; headshots: number; shots: number; hits: number;
  bpXp: number; unlocked: string[];
  missions: { date?: string; kills?: number; wins?: number; headshots?: number; matches?: number; claimed?: string[] };
  clan: string;
  attachments: Record<string, unknown>;
  achievements: string[]; blocked: string[];
  bpPremium: boolean; title: string; banner: string; avatar: string;
  dailyStreak: number; lastDaily: number; lastSpin: number; lastDraw: number;
  tourWins: number; tourEntered: boolean; tourClaimed: boolean; bannedUntil: number;
}
export const EMPTY_PROFILE: Profile = {
  coins: 500, rankPoints: 0, wins: 0, losses: 0, kills: 0, deaths: 0,
  headshots: 0, shots: 0, hits: 0, bpXp: 0, unlocked: [], missions: {},
  clan: "", attachments: {}, achievements: [], blocked: [],
  bpPremium: false, title: "", banner: "red", avatar: "🦊",
  dailyStreak: 0, lastDaily: 0, lastSpin: 0, lastDraw: 0,
  tourWins: 0, tourEntered: false, tourClaimed: false, bannedUntil: 0,
};
export function parseProfile(raw: unknown): Profile {
  try {
    const o = (typeof raw === "string" ? JSON.parse(raw || "{}") : raw) as Partial<Profile> | null;
    if (!o || typeof o !== "object") return { ...EMPTY_PROFILE };
    return { ...EMPTY_PROFILE, ...o };
  } catch { return { ...EMPTY_PROFILE }; }
}
export function rankName(points: number): string {
  if (points >= 1500) return "👑 IMMORTAL";
  if (points >= 1000) return "💎 DIAMOND";
  if (points >= 600) return "🔷 PLATINUM";
  if (points >= 300) return "🥇 GOLD";
  if (points >= 100) return "🥈 SILVER";
  return "🥉 BRONZE";
}
export const MISSIONS = [
  { id: "kills10", metric: "kills", target: 10, coins: 150, labelKey: "missionKills" },
  { id: "win1", metric: "wins", target: 1, coins: 200, labelKey: "missionWin" },
  { id: "headshots3", metric: "headshots", target: 3, coins: 150, labelKey: "missionHeadshots" },
  { id: "matches2", metric: "matches", target: 2, coins: 100, labelKey: "missionMatches" },
] as const;
export const ACHIEVEMENTS = [
  { id: "kills50", icon: "🎯", label: "50 Kills", coins: 200, reached: (p: Profile) => p.kills >= 50, progress: (p: Profile) => `${Math.min(p.kills, 50)}/50` },
  { id: "kills200", icon: "🔥", label: "200 Kills", coins: 500, reached: (p: Profile) => p.kills >= 200, progress: (p: Profile) => `${Math.min(p.kills, 200)}/200` },
  { id: "headshots100", icon: "💀", label: "100 Headshots", coins: 600, reached: (p: Profile) => p.headshots >= 100, progress: (p: Profile) => `${Math.min(p.headshots, 100)}/100` },
  { id: "wins10", icon: "🏆", label: "10 Wins", coins: 300, reached: (p: Profile) => p.wins >= 10, progress: (p: Profile) => `${Math.min(p.wins, 10)}/10` },
  { id: "wins50", icon: "👑", label: "50 Wins", coins: 1000, reached: (p: Profile) => p.wins >= 50, progress: (p: Profile) => `${Math.min(p.wins, 50)}/50` },
  { id: "rank500", icon: "💎", label: "500 Rank Points", coins: 500, reached: (p: Profile) => p.rankPoints >= 500, progress: (p: Profile) => `${Math.min(p.rankPoints, 500)}/500` },
] as const;

type Tab = "leaderboard" | "friends" | "missions" | "profile" | "clan" | "tournament" | "spectate" | "report"
  | "shop" | "rewards" | "news" | "replay";

export interface HubProps {
  isAccount: boolean;
  myName: string;
  profile: Profile;
  setProfile: (p: Profile) => void;
  lastRoomCode: string;
  onJoinCode: (code: string) => void;
  onSpectate: (code: string) => void;
  tournament: { stage: number; alive: boolean; champion: boolean } | null;
  onStartTournament: () => void;
  onPlayTournamentMatch: () => void;
  onParty: () => void;
  onClanWar: () => void;
  onClose: () => void;
}

const btn = "bg-white/10 px-3 py-2 font-black tracking-wider text-sm hover:bg-white/20 disabled:opacity-40";
const btnPrimary = "bg-[#ff4655] px-4 py-2 font-black tracking-wider text-sm text-white hover:bg-[#ff5c6a] disabled:opacity-40";
const inputCls = "bg-white/10 border-b-2 border-[#ff4655] px-3 py-2 font-bold outline-none placeholder:text-white/30";

export function Hub(p: HubProps) {
  const [tab, setTab] = useState<Tab>("leaderboard");
  const [msg, setMsg] = useState("");
  const token = () => localStorage.getItem("sp-token") ?? "";
  const tabs: { id: Tab; label: string }[] = [
    { id: "leaderboard", label: t("leaderboard") },
    { id: "friends", label: t("friends") },
    { id: "missions", label: t("missions") },
    { id: "profile", label: t("profile") },
    { id: "clan", label: t("clan") },
    { id: "tournament", label: t("tournament") },
    { id: "shop", label: t("shop") },
    { id: "rewards", label: t("rewards") },
    { id: "news", label: t("news") },
    { id: "replay", label: t("replay") },
    { id: "spectate", label: t("spectate") },
    { id: "report", label: t("report") },
  ];
  const needAccount = !p.isAccount && tab !== "leaderboard" && tab !== "spectate"
    && tab !== "tournament" && tab !== "news" && tab !== "replay";

  return (
    <div className="absolute inset-0 z-30 overflow-y-auto bg-gradient-to-r from-[#0f1923]/96 via-[#0f1923]/88 to-[#0f1923]/60">
      <div className="min-h-full px-4 py-6 sm:px-10 max-w-3xl pb-safe">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <h2 className="text-4xl font-black italic tracking-tight">{t("hubTitle")}</h2>
          <div className="flex items-center gap-2">
            <span className="bg-black/50 px-3 py-1.5 font-black">🪙 {p.profile.coins} {t("coins")}</span>
            <span className="bg-black/50 px-3 py-1.5 font-black">{rankName(p.profile.rankPoints)} · {p.profile.rankPoints}</span>
            <button type="button" onClick={p.onClose} className={btnPrimary}>{t("back")}</button>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-1.5" role="tablist" aria-label={t("hubTitle")}>
          {tabs.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={tab === x.id}
              onClick={() => { setTab(x.id); setMsg(""); }}
              className={`px-3 py-2 font-black tracking-wider text-xs sm:text-sm ${tab === x.id ? "bg-[#ff4655] text-white" : "bg-white/10 text-white/70 hover:bg-white/20"}`}>
              {x.label}
            </button>
          ))}
        </div>
        {msg && <p role="status" className="mt-3 font-bold text-[#00c4b3]">{msg}</p>}
        <div className="mt-4 bg-black/45 border-t-4 border-[#ff4655] p-4 sm:p-5"
          style={{ clipPath: "polygon(0 0,100% 0,100% calc(100% - 16px),calc(100% - 16px) 100%,0 100%)" }}>
          {needAccount ? (
            <p className="font-bold text-white/80">{t("guestAccountOnly")}</p>
          ) : tab === "leaderboard" ? <LeaderboardTab />
          : tab === "friends" ? <FriendsTab p={p} token={token} setMsg={setMsg} />
          : tab === "missions" ? <MissionsTab p={p} token={token} setMsg={setMsg} />
          : tab === "profile" ? <ProfileTab p={p} token={token} setMsg={setMsg} />
          : tab === "clan" ? <ClanTab p={p} token={token} setMsg={setMsg} />
          : tab === "shop" ? <ShopTab p={p} token={token} setMsg={setMsg} />
          : tab === "rewards" ? <RewardsTab p={p} token={token} setMsg={setMsg} />
          : tab === "news" ? <NewsTab p={p} />
          : tab === "replay" ? <ReplayTab setMsg={setMsg} />
          : tab === "tournament" ? <TournamentTab p={p} token={token} setMsg={setMsg} />
          : tab === "spectate" ? <SpectateTab p={p} />
          : <ReportTab p={p} token={token} setMsg={setMsg} />}
        </div>
      </div>
    </div>
  );
}

function LeaderboardTab() {
  const q = useQuery({ queryKey: ["leaderboard"], queryFn: () => api.leaderboard({}) });
  if (q.isPending) return <p className="text-white/60 font-bold">…</p>;
  const players = q.data?.players ?? [];
  if (players.length === 0) return <p className="font-bold text-white/70">{t("noPlayersYet")}</p>;
  return (
    <div>
      <h3 className="text-xl font-black tracking-widest">{t("topPlayers")}</h3>
      <ol className="mt-3 space-y-1.5">
        {players.map((pl, i) => (
          <li key={`${pl.name}-${i}`} className="flex items-center gap-3 bg-white/5 px-3 py-2">
            <span className="w-8 text-xl font-black italic">{i + 1}</span>
            <span className="flex-1 font-black truncate">
              {pl.avatar || "🦊"} {pl.name}
              {pl.title ? <span className="ml-1.5 text-xs text-[#ffd23c]">{pl.title}</span> : null}
              {pl.clan ? <span className="ml-1.5 text-xs text-white/50">🛡️{pl.clan}</span> : null}
            </span>
            <span className="hidden sm:inline text-sm text-white/60">{rankName(pl.rankPoints)}</span>
            <span className="font-black text-[#ffd23c]">{pl.rankPoints} ⭐</span>
            <span className="text-sm text-white/60">{pl.wins}W · {pl.kills}K</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function FriendsTab({ p, token, setMsg }: { p: HubProps; token: () => string; setMsg: (s: string) => void }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState(p.lastRoomCode);
  const [giftAmount, setGiftAmount] = useState(100);
  const [giftItem, setGiftItem] = useState("emote:fire");
  const q = useQuery({
    queryKey: ["friends"], queryFn: () => api.listFriends({ token: token() }),
    refetchInterval: 8000,
  });
  const friends = q.data?.friends ?? [];
  const invites = q.data?.invites ?? [];
  return (
    <div className="space-y-4">
      <div className="flex gap-2 flex-wrap">
        <input {...FIELDS.addFriend.username} aria-label={t("addFriend")} value={name} placeholder={t("username")}
          onChange={(e) => setName(e.target.value)} className={`${inputCls} flex-1 min-w-[140px]`} />
        <button type="button" className={btnPrimary} disabled={name.trim().length < 3}
          onClick={async () => {
            const res = await api.addFriend({ token: token(), username: name.trim() }).catch(() => null);
            if (res?.ok) { setMsg(`✓ ${name.trim()}`); setName(""); void q.refetch(); }
            else setMsg(t(res?.errorCode || "errGeneric"));
          }}>{t("addFriend")}</button>
      </div>
      <div className="bg-white/5 px-3 py-2.5 flex flex-wrap items-center gap-2">
        <span className="font-black">{t("party")}</span>
        <span className="text-sm text-white/60 flex-1">{t("partySub")}</span>
        <button type="button" className="bg-[#7b4aff] px-4 py-2 font-black tracking-wider text-sm text-white hover:bg-[#8f66ff]"
          onClick={p.onParty}>{t("createParty")}</button>
      </div>
      <div className="bg-white/5 px-3 py-2.5 space-y-2">
        <div className="font-black">{t("gifts")}</div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-black tracking-widest text-white/60">
            {t("giftCoins")}
            <input aria-label={t("giftCoins")} type="number" min={50} max={5000} step={50}
              value={giftAmount} onChange={(e) => setGiftAmount(Number(e.target.value))}
              className={`${inputCls} ml-2 w-24`} />
          </label>
          <select aria-label={t("gifts")} value={giftItem} onChange={(e) => setGiftItem(e.target.value)}
            className="bg-white/10 border-b-2 border-[#ff4655] px-2 py-2 font-bold text-white [&>option]:text-black">
            {SHOP_ITEMS.filter((i) => i.id !== "bppremium").map((i) => (
              <option key={i.id} value={i.id}>{i.label} · 🪙{i.price}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="flex gap-2 items-center flex-wrap">
        <span className="text-xs font-black tracking-widest text-white/60">{t("roomCode")}</span>
        <input aria-label={t("roomCode")} value={code} maxLength={5} placeholder="ABC12"
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          className={`${inputCls} w-32 tracking-[0.25em] font-black`} />
      </div>
      <ul className="space-y-1.5">
        {friends.map((f) => (
          <li key={f} className="flex items-center gap-2 bg-white/5 px-3 py-2">
            <span className="flex-1 font-black truncate">👤 {f}</span>
            <button type="button" className={btn} disabled={code.length !== 5}
              onClick={async () => {
                const res = await api.inviteFriend({ token: token(), username: f, code }).catch(() => null);
                setMsg(res?.ok ? `📩 ${f} · ${code}` : t(res?.errorCode || "errGeneric"));
              }}>{t("invite")}</button>
            <button type="button" className={btn} aria-label={`${t("giftCoins")} ${f}`}
              onClick={async () => {
                const res = await api.sendGift({
                  token: token(), username: f, kind: "coins",
                  amount: Math.max(50, Math.min(5000, giftAmount || 50)), item: "",
                }).catch(() => null);
                if (res) p.setProfile(parseProfile(res.profile));
                setMsg(res?.ok ? t("giftSent") : t(res?.errorCode || "errGeneric"));
              }}>🪙</button>
            <button type="button" className={btn} aria-label={`${t("sendGift")} ${f}`}
              onClick={async () => {
                const res = await api.sendGift({
                  token: token(), username: f, kind: "item", amount: 0, item: giftItem,
                }).catch(() => null);
                if (res) p.setProfile(parseProfile(res.profile));
                setMsg(res?.ok ? t("giftSent") : t(res?.errorCode || "errGeneric"));
              }}>🎁</button>
            <button type="button" className={btn} aria-label={`${t("remove")} ${f}`}
              onClick={async () => { await api.removeFriend({ token: token(), username: f }).catch(() => null); void q.refetch(); }}>
              ✕
            </button>
          </li>
        ))}
        {friends.length === 0 && <li className="text-white/60 font-bold">—</li>}
      </ul>
      {invites.length > 0 && (
        <div>
          <h3 className="font-black tracking-widest">{t("invites")}</h3>
          <ul className="mt-2 space-y-1.5">
            {invites.map((inv, i) => (
              <li key={`${inv.code}-${i}`} className="flex items-center gap-2 bg-[#00c4b3]/15 px-3 py-2">
                <span className="flex-1 font-bold truncate">📩 {inv.fromName} · <b className="tracking-widest">{inv.code}</b></span>
                <button type="button" className={btnPrimary} onClick={() => p.onJoinCode(inv.code)}>{t("join")}</button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function MissionsTab({ p, token, setMsg }: { p: HubProps; token: () => string; setMsg: (s: string) => void }) {
  const m = p.profile.missions;
  const today = new Date().toISOString().slice(0, 10);
  const fresh = m.date === today ? m : {};
  const claimed = fresh.claimed ?? [];
  return (
    <div className="space-y-2">
      {MISSIONS.map((def) => {
        const progress = Math.min(Number(fresh[def.metric] ?? 0), def.target);
        const done = progress >= def.target;
        const isClaimed = claimed.includes(def.id);
        return (
          <div key={def.id} className="flex items-center gap-3 bg-white/5 px-3 py-2.5">
            <span className="flex-1">
              <span className="block font-black">{t(def.labelKey, { n: def.target })}</span>
              <span className="block h-2 mt-1 bg-white/10">
                <span className="block h-full bg-[#00c4b3]" style={{ width: `${(progress / def.target) * 100}%` }} />
              </span>
              <span className="text-xs text-white/55">{progress}/{def.target} · 🪙 {def.coins}</span>
            </span>
            <button type="button" className={btnPrimary} disabled={!done || isClaimed}
              onClick={async () => {
                const res = await api.claimMission({ token: token(), missionId: def.id }).catch(() => null);
                if (res?.ok) { p.setProfile(parseProfile(res.profile)); setMsg(t("coinsEarned", { n: res.coinsEarned })); }
              }}>
              {isClaimed ? t("claimed") : t("claim")}
            </button>
          </div>
        );
      })}
    </div>
  );
}

function ProfileTab({ p, token, setMsg }: { p: HubProps; token: () => string; setMsg: (s: string) => void }) {
  const pr = p.profile;
  const acc = pr.shots > 0 ? Math.round((pr.hits / pr.shots) * 100) : 0;
  const bpLevel = Math.floor(pr.bpXp / 500) + 1;
  const bpProgress = (pr.bpXp % 500) / 500;
  const stat = (label: string, value: string | number) => (
    <div className="bg-white/5 px-3 py-2.5 text-center">
      <div className="text-2xl font-black italic">{value}</div>
      <div className="text-[11px] font-black tracking-widest text-white/55">{label}</div>
    </div>
  );
  const rewardName = (unlock: string) => {
    const [kind, id] = unlock.split(":");
    if (kind === "char") return CHARACTERS[id as CharacterId]?.name ?? id;
    return SKINS[id as SkinId]?.name ?? id;
  };
  return (
    <div className="space-y-5">
      <div className={`flex items-center gap-3 flex-wrap px-3 py-2.5 ${
        pr.banner === "gold" ? "bg-gradient-to-r from-[#8a6d00]/70 to-transparent"
        : pr.banner === "neon" ? "bg-gradient-to-r from-[#7b4aff]/60 to-transparent"
        : pr.banner === "sakura" ? "bg-gradient-to-r from-[#ff7ab8]/50 to-transparent"
        : pr.banner === "void" ? "bg-gradient-to-r from-[#241a36] to-transparent"
        : pr.banner === "teal" ? "bg-gradient-to-r from-[#00c4b3]/40 to-transparent"
        : pr.banner === "purple" ? "bg-gradient-to-r from-[#7b4aff]/40 to-transparent"
        : pr.banner === "dark" ? "bg-gradient-to-r from-black/70 to-transparent"
        : "bg-gradient-to-r from-[#ff4655]/45 to-transparent"}`}>
        <span className="text-4xl">{pr.avatar || "🦊"}</span>
        <span className="text-2xl font-black italic">{p.myName}</span>
        {pr.title && <span className="bg-[#ffd23c] text-[#3a2a00] px-2.5 py-1 font-black">{pr.title}</span>}
        <span className="bg-white/10 px-2.5 py-1 font-black">{rankName(pr.rankPoints)} · {pr.rankPoints} ⭐</span>
        {pr.clan && <span className="bg-white/10 px-2.5 py-1 font-black">🛡️ {pr.clan}</span>}
        <span className="bg-white/10 px-2.5 py-1 font-black">🪙 {pr.coins}</span>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {stat(t("pWins"), pr.wins)}
        {stat(t("pLosses"), pr.losses)}
        {stat("KILLS", pr.kills)}
        {stat("DEATHS", pr.deaths)}
        {stat("HEADSHOTS", pr.headshots)}
        {stat(t("pAccuracy"), `${acc}%`)}
      </div>
      <div>
        <h3 className="font-black tracking-widest">{t("battlePass")} · {t("level", { n: bpLevel })}</h3>
        <div className="mt-2 h-3 bg-white/10">
          <div className="h-full bg-[#ffd23c]" style={{ width: `${bpProgress * 100}%` }} />
        </div>
        <div className="mt-2 text-xs font-black tracking-widest text-white/55">{t("free")}</div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {BP_REWARDS.map((r) => {
            const owned = pr.unlocked.includes(r.unlock) || bpLevel >= r.level;
            return (
              <span key={r.unlock} className={`px-2.5 py-1.5 text-xs font-black ${owned ? "bg-[#ffd23c] text-[#3a2a00]" : "bg-white/10 text-white/55"}`}>
                Lv{r.level} · {rewardName(r.unlock)} {owned ? "✓" : "🔒"}
              </span>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-2 flex-wrap">
          <span className="text-xs font-black tracking-widest text-[#ffd23c]">{t("premium")}</span>
          {[
            { level: 2, label: "🔥 Emote" }, { level: 4, label: "💜 Neon Banner" },
            { level: 6, label: "🎯 Sharpshooter" }, { level: 8, label: "🐉 Dragon" },
            { level: 10, label: "👑 Legend" },
          ].map((r) => (
            <span key={r.level} className={`px-2.5 py-1.5 text-xs font-black ${
              pr.bpPremium && bpLevel >= r.level ? "bg-[#ffd23c] text-[#3a2a00]" : "bg-white/10 text-white/55"}`}>
              Lv{r.level} · {r.label} {pr.bpPremium && bpLevel >= r.level ? "✓" : "🔒"}
            </span>
          ))}
          {!pr.bpPremium && (
            <button type="button" className={btnPrimary}
              onClick={async () => {
                const res = await api.shopBuy({ token: token(), item: "bppremium" }).catch(() => null);
                if (res) p.setProfile(parseProfile(res.profile));
                setMsg(res?.ok ? `⭐ ${t("battlePassPremium")}` : t("notEnough"));
              }}>
              {t("battlePassPremium")} · 🪙1500
            </button>
          )}
        </div>
      </div>
      <ProfileStylePicker p={p} token={token} setMsg={setMsg} />
      <div>
        <h3 className="font-black tracking-widest">{t("achievements")}</h3>
        <div className="mt-2 grid grid-cols-2 sm:grid-cols-3 gap-2">
          {ACHIEVEMENTS.map((a) => {
            const reached = a.reached(pr);
            const isClaimed = pr.achievements.includes(a.id);
            return (
              <div key={a.id} className={`px-3 py-2.5 text-center ${reached ? "bg-[#ffd23c]/20 border border-[#ffd23c]/60" : "bg-white/5"}`}>
                <div className="text-3xl">{a.icon}</div>
                <div className="font-black text-sm">{a.label}</div>
                <div className="text-xs text-white/55">{a.progress(pr)} · 🪙 {a.coins}</div>
                <button type="button" className={`${btnPrimary} mt-1.5 w-full`} disabled={!reached || isClaimed}
                  onClick={async () => {
                    const res = await api.claimAchievement({ token: token(), achievementId: a.id }).catch(() => null);
                    if (res?.ok) { p.setProfile(parseProfile(res.profile)); setMsg(t("coinsEarned", { n: res.coinsEarned })); }
                  }}>
                  {isClaimed ? t("claimed") : t("claim")}
                </button>
              </div>
            );
          })}
        </div>
      </div>
      {pr.blocked.length > 0 && (
        <div>
          <h3 className="font-black tracking-widest">🚫 {t("block")}</h3>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {pr.blocked.map((b) => (
              <span key={b} className="flex items-center gap-2 bg-white/5 px-2.5 py-1.5 font-bold">
                {b}
                <button type="button" className="text-[#00c4b3] font-black text-xs"
                  onClick={async () => {
                    const res = await api.blockPlayer({ token: token(), name: b, block: false }).catch(() => null);
                    if (res?.ok) p.setProfile(parseProfile(res.profile));
                  }}>{t("unblock")}</button>
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ClanTab({ p, token, setMsg }: { p: HubProps; token: () => string; setMsg: (s: string) => void }) {
  const [name, setName] = useState("");
  const [logo, setLogo] = useState("🐺");
  const q = useQuery({
    queryKey: ["clans"], queryFn: () => api.listClans({ token: token() }),
    refetchInterval: 10000,
  });
  const logos = ["🐺", "🦁", "🐯", "🦅", "🐉", "⚡", "🔥", "💀"];
  return (
    <div className="space-y-4">
      {p.profile.clan ? (
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <span className="text-2xl font-black italic">🛡️ {p.profile.clan}</span>
            <button type="button" className={btn}
              onClick={async () => {
                const res = await api.leaveClan({ token: token() }).catch(() => null);
                if (res?.ok) { p.setProfile(parseProfile(res.profile)); void q.refetch(); }
              }}>{t("leaveClan")}</button>
          </div>
          <h3 className="mt-3 font-black tracking-widest text-white/70">{t("members")}</h3>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {(q.data?.myMembers ?? []).map((m) => (
              <span key={m} className="bg-white/5 px-2.5 py-1.5 font-bold">👤 {m}</span>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex gap-2 flex-wrap items-center">
          <input {...FIELDS.createClan.name} aria-label={t("clan")} value={name} placeholder={t("clan")}
            onChange={(e) => setName(e.target.value)} className={`${inputCls} flex-1 min-w-[140px]`} />
          <div className="flex gap-1" role="group" aria-label="Logo">
            {logos.map((l) => (
              <button key={l} type="button" aria-label={`Logo ${l}`} aria-pressed={logo === l}
                onClick={() => setLogo(l)}
                className={`px-2 py-1.5 text-lg ${logo === l ? "bg-[#ff4655]" : "bg-white/10 hover:bg-white/20"}`}>{l}</button>
            ))}
          </div>
          <button type="button" className={btnPrimary} disabled={name.trim().length < 3}
            onClick={async () => {
              const res = await api.createClan({ token: token(), name: name.trim(), logo }).catch(() => null);
              if (res?.ok) { p.setProfile(parseProfile(res.profile)); setMsg(`🛡️ ${name.trim()}`); void q.refetch(); }
              else setMsg(t(res?.errorCode || "errGeneric"));
            }}>{t("createClan")}</button>
        </div>
      )}
      <h3 className="font-black tracking-widest">{t("clanLeaderboard")} · {t("clanWars")}</h3>
      <ul className="space-y-1.5">
        {(q.data?.clans ?? []).map((c, i) => (
          <li key={c.name} className="flex items-center gap-2 bg-white/5 px-3 py-2">
            <span className="w-6 font-black italic">{i + 1}</span>
            <span className="text-xl">{c.logo}</span>
            <span className="flex-1 font-black truncate">{c.name}</span>
            <span className="text-sm font-black text-[#ffb020]">⚔️ {c.warPoints} · 🏆{c.warWins}</span>
            <span className="text-sm text-white/55">{c.members} {t("members")}</span>
            {p.profile.clan && p.profile.clan !== c.name && (
              <button type="button" className="bg-[#ffb020] px-3 py-2 font-black tracking-wider text-sm text-[#231600] hover:bg-[#ffc14d]"
                aria-label={`${t("challenge")} ${c.name}`} onClick={p.onClanWar}>
                {t("challenge")}
              </button>
            )}
            {p.profile.clan !== c.name && (
              <button type="button" className={btn}
                onClick={async () => {
                  const res = await api.joinClan({ token: token(), name: c.name }).catch(() => null);
                  if (res?.ok) { p.setProfile(parseProfile(res.profile)); void q.refetch(); }
                  else setMsg(t(res?.errorCode || "errGeneric"));
                }}>{t("joinClan")}</button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function TournamentTab({ p, token, setMsg }: { p: HubProps; token: () => string; setMsg: (s: string) => void }) {
  const weekly = useQuery({ queryKey: ["weeklyEvent"], queryFn: () => api.weeklyEvent({}) });
  const board = useQuery({ queryKey: ["leaderboard"], queryFn: () => api.leaderboard({}) });
  const stages = [t("quarterFinal"), t("semiFinal"), t("finalRound")];
  const bots = ["Raptor", "Kira", "Ghost", "Nova", "Blitz", "Onyx", "Zed"];
  const tour = p.tournament;
  return (
    <div className="space-y-4">
      <div className="bg-[#ffd23c]/15 border-l-4 border-[#ffd23c] px-4 py-3">
        <div className="font-black text-lg">{t("prizePool")}: 🪙{weekly.data?.prizePool ?? 1000}</div>
        <div className="text-sm text-white/65">
          {weekly.data?.entrants ?? 0} {t("players")} · {t("tournament")} 🏆 {p.profile.tourWins}/3
        </div>
        {p.isAccount && (
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className={btnPrimary} disabled={p.profile.tourEntered}
              onClick={async () => {
                const res = await api.tournamentEnter({ token: token() }).catch(() => null);
                if (res) p.setProfile(parseProfile(res.profile));
                setMsg(res?.ok ? `🏆 ${t("tournament")}` : t("notEnough"));
                void weekly.refetch();
              }}>
              {p.profile.tourEntered ? "✓" : t("enterTournament")}
            </button>
            <button type="button" className={btn}
              disabled={!p.profile.tourEntered || p.profile.tourClaimed || p.profile.tourWins < 3}
              onClick={async () => {
                const res = await api.tournamentClaim({ token: token() }).catch(() => null);
                if (res) p.setProfile(parseProfile(res.profile));
                setMsg(res?.ok ? t("youWon", { n: res.coinsEarned }) : t("errGeneric"));
              }}>
              {t("championReward")}
            </button>
          </div>
        )}
      </div>
      <div>
        <h3 className="font-black tracking-widest">{t("topPlayers")}</h3>
        <ol className="mt-2 space-y-1">
          {(board.data?.players ?? []).slice(0, 5).map((pl, i) => (
            <li key={`${pl.name}-${i}`} className="flex gap-2 bg-white/5 px-3 py-1.5 font-bold">
              <span className="w-6 font-black italic">{i + 1}</span>
              <span className="flex-1 truncate">{pl.avatar || "🦊"} {pl.name}</span>
              <span className="text-[#ffd23c] font-black">{pl.rankPoints} ⭐</span>
            </li>
          ))}
        </ol>
      </div>
      <h3 className="font-black tracking-widest">{t("bracket")} · 8 {t("players")}</h3>
      <div className="flex flex-wrap gap-1.5">
        <span className={`px-2.5 py-1.5 font-black ${tour?.alive ? "bg-[#00c4b3] text-[#04211d]" : "bg-white/10"}`}>⭐ {p.myName}</span>
        {bots.map((b, i) => (
          <span key={b} className={`px-2.5 py-1.5 font-bold ${tour && i < tour.stage * 2 ? "bg-white/5 text-white/35 line-through" : "bg-white/10"}`}>{b}</span>
        ))}
      </div>
      {tour?.champion ? (
        <>
          <p className="text-3xl font-black italic text-[#ffd23c]">{t("champion")}</p>
          <button type="button" className={btnPrimary} onClick={p.onStartTournament}>{t("newTournament")}</button>
        </>
      ) : tour && !tour.alive ? (
        <>
          <p className="font-black text-[#ff8a94]">{t("defeat")} — {stages[tour.stage]}</p>
          <button type="button" className={btnPrimary} onClick={p.onStartTournament}>{t("newTournament")}</button>
        </>
      ) : tour ? (
        <>
          <p className="font-black tracking-widest">{stages[tour.stage]} · 1v1</p>
          <button type="button" className={btnPrimary} onClick={p.onPlayTournamentMatch}>{t("playNextMatch")}</button>
        </>
      ) : (
        <button type="button" className={btnPrimary} onClick={p.onStartTournament}>{t("tournament")} ▶</button>
      )}
    </div>
  );
}

function SpectateTab({ p }: { p: HubProps }) {
  const [code, setCode] = useState("");
  const rooms = useQuery({ queryKey: ["rooms"], queryFn: () => api.listRooms({}), refetchInterval: 6000 });
  return (
    <div className="space-y-4">
      <p className="font-bold text-white/75">{t("spectateSub")}</p>
      <div className="flex gap-2">
        <input aria-label={t("roomCode")} value={code} maxLength={5} placeholder={t("roomCode")}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          className={`${inputCls} w-40 tracking-[0.25em] font-black`} />
        <button type="button" className={btnPrimary} disabled={code.length !== 5}
          onClick={() => p.onSpectate(code)}>👁️ {t("watch")}</button>
      </div>
      <div className="flex flex-wrap gap-2">
        {(rooms.data?.rooms ?? []).map((r) => (
          <button key={r.code} type="button" className={btn} onClick={() => p.onSpectate(r.code)}>
            👁️ {r.code} · {r.hostName} · {r.players}/{r.teamSize * 2}
          </button>
        ))}
      </div>
    </div>
  );
}

function ReportTab({ p, token, setMsg }: { p: HubProps; token: () => string; setMsg: (s: string) => void }) {
  const [name, setName] = useState("");
  const [reason, setReason] = useState<"cheating" | "abuse" | "spam" | "other">("cheating");
  const reasons = [
    { id: "cheating" as const, label: "🎯 Cheating" },
    { id: "abuse" as const, label: "🤬 Abuse" },
    { id: "spam" as const, label: "📢 Spam" },
    { id: "other" as const, label: "❓ Other" },
  ];
  return (
    <div className="space-y-3">
      <input {...FIELDS.reportPlayer.reportedName} aria-label={t("username")} value={name} placeholder={t("username")}
        onChange={(e) => setName(e.target.value)} className={`${inputCls} w-full`} />
      <div className="flex flex-wrap gap-1.5">
        {reasons.map((r) => (
          <button key={r.id} type="button" aria-pressed={reason === r.id} onClick={() => setReason(r.id)}
            className={`px-3 py-2 font-black text-sm ${reason === r.id ? "bg-[#ff4655] text-white" : "bg-white/10 hover:bg-white/20"}`}>
            {r.label}
          </button>
        ))}
      </div>
      <div className="flex gap-2 flex-wrap">
        <button type="button" className={btnPrimary} disabled={!name.trim()}
          onClick={async () => {
            const res = await api.reportPlayer({ token: token(), reportedName: name.trim(), reason }).catch(() => null);
            setMsg(res?.ok ? `🚩 ${name.trim()}` : t("errGeneric"));
            if (res?.ok) setName("");
          }}>{t("report")}</button>
        <button type="button" className={btn} disabled={!name.trim()}
          onClick={async () => {
            const res = await api.blockPlayer({ token: token(), name: name.trim(), block: true }).catch(() => null);
            if (res?.ok) { p.setProfile(parseProfile(res.profile)); setMsg(`🚫 ${name.trim()}`); setName(""); }
          }}>{t("block")}</button>
      </div>
    </div>
  );
}

// re-export so App can refresh friends invites badge if needed
export function useInviteCount(enabled: boolean) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    const load = () => {
      const token = localStorage.getItem("sp-token");
      if (!token) return;
      void api.listFriends({ token }).then((r) => { if (live) setCount(r.invites.length); }).catch(() => undefined);
    };
    load();
    const id = setInterval(load, 15000);
    return () => { live = false; clearInterval(id); };
  }, [enabled]);
  return count;
}

// ─── Shop / Rewards / News / Replay (roadmap update) ────────────────────────
export const SHOP_ITEMS: { id: string; label: string; price: number; group: string }[] = [
  ...Object.entries(UNLOCK_PRICES).map(([id, price]) => {
    const [kind, key] = id.split(":");
    const label = kind === "char"
      ? `👤 ${CHARACTERS[key as CharacterId]?.name ?? key}`
      : `🎨 ${SKINS[key as SkinId]?.name ?? key}`;
    return { id, label, price, group: kind === "char" ? "👤" : "🎨" };
  }),
  { id: "emote:fire", label: "🔥 Emote", price: 300, group: "😀" },
  { id: "emote:crown", label: "👑 Emote", price: 500, group: "😀" },
  { id: "emote:skull", label: "💀 Emote", price: 400, group: "😀" },
  { id: "emote:rocket", label: "🚀 Emote", price: 600, group: "😀" },
  { id: "title:sharpshooter", label: "🎯 Sharpshooter", price: 400, group: "🏷️" },
  { id: "title:ghost", label: "👻 Ghost", price: 600, group: "🏷️" },
  { id: "title:legend", label: "👑 Legend", price: 1000, group: "🏷️" },
  { id: "title:champion", label: "🏆 Champion", price: 1500, group: "🏷️" },
  { id: "banner:gold", label: "🟡 Gold Banner", price: 500, group: "🖼️" },
  { id: "banner:neon", label: "💜 Neon Banner", price: 500, group: "🖼️" },
  { id: "banner:sakura", label: "🌸 Sakura Banner", price: 600, group: "🖼️" },
  { id: "banner:void", label: "🌌 Void Banner", price: 800, group: "🖼️" },
  { id: "avatar:dragon", label: "🐉 Dragon", price: 400, group: "🦊" },
  { id: "avatar:robot", label: "🤖 Robot", price: 400, group: "🦊" },
  { id: "avatar:cat", label: "🐱 Cat", price: 300, group: "🦊" },
  { id: "avatar:owl", label: "🦉 Owl", price: 300, group: "🦊" },
  { id: "bppremium", label: "⭐ PREMIUM BATTLE PASS", price: 1500, group: "⭐" },
];
function dailyDealId(): string {
  const dayNum = Math.floor(Date.now() / (24 * 3600_000));
  return SHOP_ITEMS[dayNum % SHOP_ITEMS.length]?.id ?? "";
}

function ShopTab({ p, token, setMsg }: { p: HubProps; token: () => string; setMsg: (s: string) => void }) {
  const deal = dailyDealId();
  const [busy, setBusy] = useState("");
  const owned = (id: string) => id === "bppremium" ? p.profile.bpPremium : p.profile.unlocked.includes(id);
  return (
    <div className="space-y-3">
      <p className="font-bold text-white/75">{t("shop")} · 🪙 {p.profile.coins}</p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {SHOP_ITEMS.map((item) => {
          const isDeal = item.id === deal && !owned(item.id);
          const price = isDeal ? Math.round(item.price * 0.7) : item.price;
          return (
            <div key={item.id} className={`px-3 py-2.5 ${isDeal ? "bg-[#ffb020]/20 border border-[#ffb020]" : "bg-white/5"}`}>
              {isDeal && <div className="text-[11px] font-black text-[#ffb020]">{t("shopDeal")} -30%</div>}
              <div className="font-black text-sm">{item.label}</div>
              <button type="button" className={`${btnPrimary} mt-1.5 w-full`} disabled={owned(item.id) || busy === item.id}
                aria-label={`${item.label} 🪙${price}`}
                onClick={async () => {
                  setBusy(item.id);
                  const res = await api.shopBuy({ token: token(), item: item.id }).catch(() => null);
                  setBusy("");
                  if (res) p.setProfile(parseProfile(res.profile));
                  setMsg(res?.ok ? `✓ ${item.label} · 🪙${res.price}` : t("notEnough"));
                }}>
                {owned(item.id) ? `✓ ${t("owned")}` : `🪙 ${price}`}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function RewardsTab({ p, token, setMsg }: { p: HubProps; token: () => string; setMsg: (s: string) => void }) {
  const [spinDeg, setSpinDeg] = useState(0);
  const [busy, setBusy] = useState("");
  const todayStart = new Date(); todayStart.setUTCHours(0, 0, 0, 0);
  const dailyDone = p.profile.lastDaily >= todayStart.getTime();
  const spinDone = p.profile.lastSpin >= todayStart.getTime();
  const drawDone = Date.now() - p.profile.lastDraw < 7 * 24 * 3600_000 && p.profile.lastDraw > 0;
  const run = async (kind: "daily" | "spin" | "draw") => {
    setBusy(kind);
    if (kind === "spin") setSpinDeg((d) => d + 720 + Math.floor(Math.random() * 360));
    const res = kind === "daily"
      ? await api.claimDaily({ token: token() }).catch(() => null)
      : kind === "spin"
        ? await api.spinWheel({ token: token() }).catch(() => null)
        : await api.luckyDraw({ token: token() }).catch(() => null);
    setBusy("");
    if (res) p.setProfile(parseProfile(res.profile));
    if (res?.ok) setMsg(t("youWon", { n: res.coinsEarned }));
    else setMsg(t("alreadyClaimed"));
  };
  const card = (title: string, sub: string, done: boolean, kind: "daily" | "spin" | "draw", label: string) => (
    <div className="bg-white/5 px-4 py-3 text-center">
      <div className="font-black">{title}</div>
      <div className="text-xs text-white/55 mt-0.5">{sub}</div>
      <button type="button" className={`${btnPrimary} mt-2 w-full`} disabled={done || busy === kind}
        onClick={() => void run(kind)}>
        {done ? t("alreadyClaimed") : label}
      </button>
    </div>
  );
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {card(t("dailyReward"), t("streak", { n: p.profile.dailyStreak }), dailyDone, "daily", t("claimDaily"))}
        {card(t("luckyDraw"), "🪙100 – 2000", drawDone, "draw", t("luckyDraw"))}
        <div className="bg-white/5 px-4 py-3 text-center">
          <div className="font-black">{t("spinWheel")}</div>
          <div className="mx-auto my-2 h-24 w-24 rounded-full border-4 border-[#ffd23c] relative transition-transform duration-[1400ms]"
            style={{
              transform: `rotate(${spinDeg}deg)`,
              background: "conic-gradient(#ff4655 0 45deg,#ffb020 45deg 90deg,#00c4b3 90deg 135deg,#7b4aff 135deg 180deg,#ff4655 180deg 225deg,#ffb020 225deg 270deg,#00c4b3 270deg 315deg,#7b4aff 315deg 360deg)",
            }}>
            <span className="absolute inset-0 flex items-center justify-center text-2xl">🎡</span>
          </div>
          <button type="button" className={`${btnPrimary} w-full`} disabled={spinDone || busy === "spin"}
            onClick={() => void run("spin")}>
            {spinDone ? t("alreadyClaimed") : t("spin")}
          </button>
        </div>
      </div>
      <div className="bg-white/5 px-4 py-3">
        <div className="font-black">{t("inviteFriends")}</div>
        <p className="text-sm text-white/65 mt-0.5">{t("inviteReward")}</p>
        <div className="mt-2 flex gap-2 flex-wrap items-center">
          <span className="bg-black/50 px-3 py-2 font-black tracking-widest">{p.myName}</span>
          <button type="button" className={btn}
            onClick={() => {
              void navigator.clipboard?.writeText(
                `🎮 VALOGUN — ${t("inviteCode")}: ${p.myName} 🎁 +🪙500`).catch(() => undefined);
              setMsg(t("copied"));
            }}>{t("copyInvite")}</button>
        </div>
      </div>
    </div>
  );
}

function NewsTab({ p }: { p: HubProps }) {
  const q = useQuery({ queryKey: ["weeklyEvent"], queryFn: () => api.weeklyEvent({}) });
  const d = q.data;
  return (
    <div className="space-y-3">
      <h3 className="text-xl font-black tracking-widest">{t("news")}</h3>
      {d ? (
        <>
          <div className="bg-[#ffb020]/15 border-l-4 border-[#ffb020] px-4 py-3">
            <div className="text-[11px] font-black tracking-widest text-[#ffb020]">{t("weeklyEvent")}</div>
            <div className="text-2xl font-black">{d.icon} {d.name}</div>
            <p className="text-white/75 font-bold">{d.desc}</p>
            <p className="mt-1 text-sm text-white/60">
              {t("prizePool")}: 🪙{d.prizePool} · {d.entrants} {t("players")}
            </p>
          </div>
          <div className="bg-white/5 px-4 py-3">
            <div className="text-[11px] font-black tracking-widest text-white/55">NEXT WEEK</div>
            <div className="font-black">{d.nextIcon} {d.nextName}</div>
          </div>
        </>
      ) : <p className="text-white/60 font-bold">…</p>}
      <div className="bg-white/5 px-4 py-3">
        <div className="font-black">{t("inviteFriends")}</div>
        <p className="text-sm text-white/65">{t("inviteReward")} · {t("inviteCode")}: <b>{p.myName}</b></p>
      </div>
    </div>
  );
}

function ReplayTab({ setMsg }: { setMsg: (s: string) => void }) {
  const replays = loadReplays();
  const best = [...replays].sort((a, b) => (b.kills + b.headshots * 2) - (a.kills + a.headshots * 2))[0];
  const line = (r: ReplayEntry) =>
    `${r.won ? "🏆" : "💀"} ${r.mode.toUpperCase()} · ${r.map} · ${r.scoreA}-${r.scoreB} · ${r.kills}K/${r.deaths}D · 🎯${r.headshots} · ${new Date(r.at).toLocaleDateString()}`;
  return (
    <div className="space-y-3">
      <h3 className="text-xl font-black tracking-widest">{t("replay")}</h3>
      {best && (
        <div className="bg-[#ffd23c]/15 border-l-4 border-[#ffd23c] px-4 py-3">
          <div className="text-[11px] font-black tracking-widest text-[#ffd23c]">{t("bestMoments")}</div>
          <div className="font-black">{line(best)}</div>
        </div>
      )}
      {replays.length === 0 && <p className="font-bold text-white/65">—</p>}
      <ul className="space-y-1.5">
        {replays.map((r, i) => (
          <li key={`${r.at}-${i}`} className="flex items-center gap-2 bg-white/5 px-3 py-2">
            <span className="flex-1 font-bold text-sm truncate">{line(r)}</span>
            <button type="button" className={btn} aria-label={`${t("share")} ${r.mode}`}
              onClick={() => {
                void navigator.clipboard?.writeText(`🎮 VALOGUN ${line(r)}`).catch(() => undefined);
                setMsg(t("copied"));
              }}>{t("share")}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProfileStylePicker({ p, token, setMsg }: { p: HubProps; token: () => string; setMsg: (s: string) => void }) {
  const pr = p.profile;
  const avatars: { emoji: string; unlock?: string }[] = [
    { emoji: "🦊" }, { emoji: "🐺" }, { emoji: "🦁" }, { emoji: "🐯" },
    { emoji: "🦅" }, { emoji: "🐼" },
    { emoji: "🐉", unlock: "avatar:dragon" }, { emoji: "🤖", unlock: "avatar:robot" },
    { emoji: "🐱", unlock: "avatar:cat" }, { emoji: "🦉", unlock: "avatar:owl" },
  ];
  const banners: { id: string; label: string; unlock?: string }[] = [
    { id: "red", label: "🔴" }, { id: "teal", label: "🟢" },
    { id: "purple", label: "🟣" }, { id: "dark", label: "⚫" },
    { id: "gold", label: "🟡", unlock: "banner:gold" },
    { id: "neon", label: "💜", unlock: "banner:neon" },
    { id: "sakura", label: "🌸", unlock: "banner:sakura" },
    { id: "void", label: "🌌", unlock: "banner:void" },
  ];
  const titles: { value: string; unlock?: string }[] = [
    { value: "" },
    { value: "🎯 Sharpshooter", unlock: "title:sharpshooter" },
    { value: "👻 Ghost", unlock: "title:ghost" },
    { value: "👑 Legend", unlock: "title:legend" },
    { value: "🏆 Champion", unlock: "title:champion" },
  ];
  const save = async (avatar: string, banner: string, title: string) => {
    const res = await api.saveProfileStyle({ token: token(), avatar, banner, title }).catch(() => null);
    if (res?.ok) { p.setProfile(parseProfile(res.profile)); setMsg(`✓ ${t("profileStyle")}`); }
    else setMsg(t("locked"));
  };
  const locked = (unlock?: string) => !!unlock && !pr.unlocked.includes(unlock);
  return (
    <div className="space-y-3">
      <h3 className="font-black tracking-widest">{t("profileStyle")}</h3>
      <div>
        <div className="text-xs font-black tracking-widest text-white/55">{t("avatar")}</div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {avatars.map((a) => (
            <button key={a.emoji} type="button" aria-label={`${t("avatar")} ${a.emoji}`}
              aria-pressed={pr.avatar === a.emoji} disabled={locked(a.unlock)}
              onClick={() => void save(a.emoji, pr.banner, pr.title)}
              className={`px-2.5 py-1.5 text-xl ${pr.avatar === a.emoji ? "bg-[#ff4655]" : "bg-white/10 hover:bg-white/20"} disabled:opacity-35`}>
              {a.emoji}{locked(a.unlock) ? "🔒" : ""}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="text-xs font-black tracking-widest text-white/55">{t("banner")}</div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {banners.map((b) => (
            <button key={b.id} type="button" aria-label={`${t("banner")} ${b.id}`}
              aria-pressed={pr.banner === b.id} disabled={locked(b.unlock)}
              onClick={() => void save(pr.avatar || "🦊", b.id, pr.title)}
              className={`px-2.5 py-1.5 text-lg ${pr.banner === b.id ? "bg-[#ff4655]" : "bg-white/10 hover:bg-white/20"} disabled:opacity-35`}>
              {b.label}{locked(b.unlock) ? "🔒" : ""}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="text-xs font-black tracking-widest text-white/55">{t("title")}</div>
        <div className="mt-1 flex flex-wrap gap-1.5">
          {titles.map((x) => (
            <button key={x.value || "none"} type="button" aria-label={`${t("title")} ${x.value || "—"}`}
              aria-pressed={pr.title === x.value} disabled={locked(x.unlock)}
              onClick={() => void save(pr.avatar || "🦊", pr.banner, x.value)}
              className={`px-2.5 py-1.5 font-black text-sm ${pr.title === x.value ? "bg-[#ffd23c] text-[#3a2a00]" : "bg-white/10 hover:bg-white/20"} disabled:opacity-35`}>
              {x.value || "—"}{locked(x.unlock) ? "🔒" : ""}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
