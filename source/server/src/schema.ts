import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const rooms = sqliteTable("rooms", {
  code: text("code").primaryKey(),
  hostName: text("host_name").notNull(),
  teamSize: integer("team_size").notNull().default(3),
  map: text("map").notNull().default("dustyard"),
  targetKills: integer("target_kills").notNull().default(20),
  matchMinutes: integer("match_minutes").notNull().default(5),
  weaponsPreset: text("weapons_preset").notNull().default("all"),
  kind: text("kind").notNull().default("normal"),
  createdAt: integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export const accounts = sqliteTable("accounts", {
  id: text("id").primaryKey(),
  username: text("username").notNull().unique(),
  displayName: text("display_name").notNull(),
  passwordHash: text("password_hash").notNull(),
  salt: text("salt").notNull(),
  iterations: integer("iterations").notNull().default(100000),
  character: text("character").notNull().default("vex"),
  skins: text("skins").notNull().default("{}"),
  coins: integer("coins").notNull().default(500),
  rankPoints: integer("rank_points").notNull().default(0),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  kills: integer("kills").notNull().default(0),
  deaths: integer("deaths").notNull().default(0),
  headshots: integer("headshots").notNull().default(0),
  shots: integer("shots").notNull().default(0),
  hits: integer("hits").notNull().default(0),
  bpXp: integer("bp_xp").notNull().default(0),
  unlocked: text("unlocked").notNull().default("[]"),
  missions: text("missions").notNull().default("{}"),
  lastReport: integer("last_report").notNull().default(0),
  clan: text("clan").notNull().default(""),
  bannedUntil: integer("banned_until").notNull().default(0),
  cheatStrikes: integer("cheat_strikes").notNull().default(0),
  lastDaily: integer("last_daily").notNull().default(0),
  dailyStreak: integer("daily_streak").notNull().default(0),
  lastSpin: integer("last_spin").notNull().default(0),
  lastDraw: integer("last_draw").notNull().default(0),
  bpPremium: integer("bp_premium").notNull().default(0),
  title: text("title").notNull().default(""),
  banner: text("banner").notNull().default("red"),
  avatar: text("avatar").notNull().default("🦊"),
  tourWeek: text("tour_week").notNull().default(""),
  tourWins: integer("tour_wins").notNull().default(0),
  tourEntered: text("tour_entered").notNull().default(""),
  tourClaimed: text("tour_claimed").notNull().default(""),
  invitedBy: text("invited_by").notNull().default(""),
  attachments: text("attachments").notNull().default("{}"),
  achievements: text("achievements").notNull().default("[]"),
  blocked: text("blocked").notNull().default("[]"),
  createdAt: integer("created_at").notNull().default(0),
});

export const sessions = sqliteTable("sessions", {
  tokenHash: text("token_hash").primaryKey(),
  accountId: text("account_id").notNull(),
  createdAt: integer("created_at").notNull().default(0),
  expiresAt: integer("expires_at").notNull().default(0),
});

export const players = sqliteTable("players", {
  id: text("id").primaryKey(),
  token: text("token").notNull().default(""),
  roomCode: text("room_code").notNull(),
  name: text("name").notNull(),
  team: text("team", { enum: ["alpha", "bravo"] }).notNull(),
  agent: text("agent").notNull().default("Vex"),
  x: real("x").notNull().default(0),
  y: real("y").notNull().default(1.7),
  z: real("z").notNull().default(0),
  yaw: real("yaw").notNull().default(0),
  pitch: real("pitch").notNull().default(0),
  health: integer("health").notNull().default(100),
  alive: integer("alive").notNull().default(1),
  kills: integer("kills").notNull().default(0),
  deaths: integer("deaths").notNull().default(0),
  firingSeq: integer("firing_seq").notNull().default(0),
  weapon: text("weapon").notNull().default("rifle"),
  character: text("character").notNull().default("vex"),
  skin: text("skin").notNull().default("standard"),
  accountId: text("account_id").notNull().default(""),
  strikes: integer("strikes").notNull().default(0),
  strikeAt: integer("strike_at").notNull().default(0),
  hitWindowStart: integer("hit_window_start").notNull().default(0),
  hitWindowDamage: integer("hit_window_damage").notNull().default(0),
  lastSeen: integer("last_seen").notNull().default(0),
  joinedAt: integer("joined_at").notNull().default(0),
});

export const authAttempts = sqliteTable("auth_attempts", {
  id: text("id").primaryKey(),
  failures: integer("failures").notNull().default(0),
  lockedUntil: integer("locked_until").notNull().default(0),
  updatedAt: integer("updated_at").notNull().default(0),
});

export const friends = sqliteTable("friends", {
  id: text("id").primaryKey(),
  accountId: text("account_id").notNull(),
  friendName: text("friend_name").notNull(),
  createdAt: integer("created_at").notNull().default(0),
});

export const roomInvites = sqliteTable("room_invites", {
  id: text("id").primaryKey(),
  toName: text("to_name").notNull(),
  fromName: text("from_name").notNull(),
  code: text("code").notNull(),
  createdAt: integer("created_at").notNull().default(0),
});

export const chatMessages = sqliteTable("chat_messages", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  roomCode: text("room_code").notNull(),
  name: text("name").notNull(),
  text: text("text").notNull(),
  kind: text("kind").notNull().default("chat"),
  createdAt: integer("created_at").notNull().default(0),
});

export const clans = sqliteTable("clans", {
  id: text("id").primaryKey(),
  name: text("name").notNull().unique(),
  logo: text("logo").notNull().default("🐺"),
  ownerId: text("owner_id").notNull(),
  warPoints: integer("war_points").notNull().default(0),
  warWins: integer("war_wins").notNull().default(0),
  createdAt: integer("created_at").notNull().default(0),
});

export const reports = sqliteTable("reports", {
  id: text("id").primaryKey(),
  reporterId: text("reporter_id").notNull(),
  reportedName: text("reported_name").notNull(),
  reason: text("reason").notNull(),
  createdAt: integer("created_at").notNull().default(0),
});

export const voiceSignals = sqliteTable("voice_signals", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  roomCode: text("room_code").notNull(),
  fromPlayer: text("from_player").notNull(),
  toPlayer: text("to_player").notNull(),
  payload: text("payload").notNull(),
  createdAt: integer("created_at").notNull().default(0),
});

export const gifts = sqliteTable("gifts", {
  id: text("id").primaryKey(),
  fromName: text("from_name").notNull(),
  toName: text("to_name").notNull(),
  kind: text("kind").notNull(),
  amount: integer("amount").notNull().default(0),
  item: text("item").notNull().default(""),
  createdAt: integer("created_at").notNull().default(0),
});
