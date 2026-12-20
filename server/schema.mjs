// Table definitions (same fields/defaults as the original game schema).
// Each table: { name, defaults, autoId? } and one { table, field } per column.

function table(name, defaults, opts = {}) {
  const t = { __table: name, __defaults: defaults, __autoId: !!opts.autoId, __unique: opts.unique || [] };
  for (const field of Object.keys(defaults)) t[field] = { table: name, field };
  return t;
}

export const rooms = table("rooms", {
  code: "", hostName: "", teamSize: 3, map: "dustyard", targetKills: 20,
  matchMinutes: 5, weaponsPreset: "all", kind: "normal", createdAt: 0,
});
export const accounts = table("accounts", {
  id: "", username: "", displayName: "", passwordHash: "", salt: "",
  iterations: 100000, character: "vex", skins: "{}", coins: 500,
  rankPoints: 0, wins: 0, losses: 0, kills: 0, deaths: 0, headshots: 0,
  shots: 0, hits: 0, bpXp: 0, unlocked: "[]", missions: "{}",
  lastReport: 0, clan: "", bannedUntil: 0, cheatStrikes: 0, lastDaily: 0,
  dailyStreak: 0, lastSpin: 0, lastDraw: 0, bpPremium: 0, title: "",
  banner: "red", avatar: "🦊", tourWeek: "", tourWins: 0, tourEntered: "",
  tourClaimed: "", invitedBy: "", attachments: "{}", achievements: "[]",
  blocked: "[]", createdAt: 0,
}, { unique: ["username"] });
export const sessions = table("sessions", {
  tokenHash: "", accountId: "", createdAt: 0, expiresAt: 0,
});
export const players = table("players", {
  id: "", token: "", roomCode: "", name: "", team: "alpha", agent: "Vex",
  x: 0, y: 1.7, z: 0, yaw: 0, pitch: 0, health: 100, alive: 1, kills: 0,
  deaths: 0, firingSeq: 0, weapon: "rifle", character: "vex",
  skin: "standard", accountId: "", strikes: 0, strikeAt: 0,
  hitWindowStart: 0, hitWindowDamage: 0, lastSeen: 0, joinedAt: 0,
});
export const authAttempts = table("authAttempts", {
  id: "", failures: 0, lockedUntil: 0, updatedAt: 0,
});
export const friends = table("friends", {
  id: "", accountId: "", friendName: "", createdAt: 0,
});
export const roomInvites = table("roomInvites", {
  id: "", toName: "", fromName: "", code: "", createdAt: 0,
});
export const chatMessages = table("chatMessages", {
  id: 0, roomCode: "", name: "", text: "", kind: "chat", createdAt: 0,
}, { autoId: true });
export const clans = table("clans", {
  id: "", name: "", logo: "🐺", ownerId: "", warPoints: 0, warWins: 0,
  createdAt: 0,
}, { unique: ["name"] });
export const reports = table("reports", {
  id: "", reporterId: "", reportedName: "", reason: "", createdAt: 0,
});
export const voiceSignals = table("voiceSignals", {
  id: 0, roomCode: "", fromPlayer: "", toPlayer: "", payload: "",
  createdAt: 0,
}, { autoId: true });
export const gifts = table("gifts", {
  id: "", fromName: "", toName: "", kind: "", amount: 0, item: "",
  createdAt: 0,
});

export const ALL_TABLES = [
  rooms, accounts, sessions, players, authAttempts, friends, roomInvites,
  chatMessages, clans, reports, voiceSignals, gifts,
];
