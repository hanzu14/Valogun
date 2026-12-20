// VALOGUN game actions — same game logic as the Muse version,
// running on plain Node.js (see shim.mjs / db.mjs / schema.mjs).
// Passwords: PBKDF2-HMAC-SHA256 (600k iterations) + per-account salt.
// Session tokens: random, only SHA-256 hash stored.
import { defineAction, z } from "./shim.mjs";
import { and, desc, eq, gt } from "./shim.mjs";
import * as schema from "./schema.mjs";
const STALE_MS = 20_000;
function makeCode() {
    const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    let code = "";
    for (let i = 0; i < 5; i++)
        code += chars[Math.floor(Math.random() * chars.length)];
    return code;
}
function makeId() {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
}
function makeToken() {
    const bytes = new Uint8Array(24);
    crypto.getRandomValues(bytes);
    return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
const playerShape = z.object({
    id: z.string(),
    name: z.string(),
    team: z.enum(["alpha", "bravo"]),
    agent: z.string(),
    x: z.number(),
    y: z.number(),
    z: z.number(),
    yaw: z.number(),
    pitch: z.number(),
    health: z.number(),
    alive: z.boolean(),
    kills: z.number(),
    deaths: z.number(),
    firingSeq: z.number(),
    weapon: z.string(),
    skin: z.string(),
});
function shapePlayer(p) {
    return {
        id: p.id, name: p.name, team: p.team, agent: p.agent,
        x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch,
        health: p.health, alive: p.alive === 1, kills: p.kills, deaths: p.deaths,
        firingSeq: p.firingSeq, weapon: p.weapon, skin: p.skin,
    };
}
// ─── Auth: passwords are PBKDF2-hashed with a per-account salt, never stored
// in plain text. Session tokens are random; only their SHA-256 hash is kept.
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;
function bytesToHex(bytes) {
    return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}
function hexToBytes(hex) {
    const out = new Uint8Array(hex.length / 2);
    for (let i = 0; i < out.length; i++)
        out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    return out;
}
function randomHex(bytes) {
    const buf = new Uint8Array(bytes);
    crypto.getRandomValues(buf);
    return bytesToHex(buf);
}
const PBKDF2_ITERATIONS = 600_000; // OWASP-recommended for PBKDF2-HMAC-SHA256
async function hashPassword(password, saltHex, iterations = PBKDF2_ITERATIONS) {
    const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: hexToBytes(saltHex).buffer, iterations, hash: "SHA-256" }, key, 256);
    return bytesToHex(new Uint8Array(bits));
}
async function hashToken(token) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
    return bytesToHex(new Uint8Array(digest));
}
function safeEqual(a, b) {
    if (a.length !== b.length)
        return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++)
        diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}
const authResponse = z.object({
    ok: z.boolean(),
    error: z.string().nullable(),
    errorCode: z.string(),
    token: z.string(),
    displayName: z.string(),
    character: z.string(),
    skins: z.string(),
    profile: z.string(),
});
const MAX_FAILURES = 5;
const LOCK_MS = 5 * 60_000;
async function checkLock(ctx, key) {
    const db = ctx.db();
    const rows = await db.select().from(schema.authAttempts).where(eq(schema.authAttempts.id, key));
    return !!rows[0] && rows[0].lockedUntil > Date.now();
}
async function recordFailure(ctx, key) {
    const db = ctx.db();
    const now = Date.now();
    const rows = await db.select().from(schema.authAttempts).where(eq(schema.authAttempts.id, key));
    const prev = rows[0];
    const failures = (prev && now - prev.updatedAt < LOCK_MS ? prev.failures : 0) + 1;
    const lockedUntil = failures >= MAX_FAILURES ? now + LOCK_MS : 0;
    if (prev) {
        await db.update(schema.authAttempts)
            .set({ failures, lockedUntil, updatedAt: now })
            .where(eq(schema.authAttempts.id, key));
    }
    else {
        await db.insert(schema.authAttempts).values({ id: key, failures, lockedUntil, updatedAt: now });
    }
}
async function clearFailures(ctx, key) {
    const db = ctx.db();
    await db.delete(schema.authAttempts).where(eq(schema.authAttempts.id, key));
}
const MAP_IDS = ["dustyard", "neonport", "frostline", "sakura", "emberfall"];
const AGENT_NAMES = ["VEX", "SABLE", "RHO", "ZAYN", "MIRA", "DANTE", "YUNA", "BRIX", "SAKURA", "REN", "HANA", "KAI"];
const CHARACTER_IDS = ["vex", "sable", "rho", "zayn", "mira", "dante", "yuna", "brix", "sakura", "ren", "hana", "kai"];
const SKIN_IDS = ["standard", "ember", "viper", "royale", "arctic", "void", "solar", "toxic", "amethyst", "crimson", "event"];
const skinsShape = z.object({
    pistol: z.enum(SKIN_IDS), shotgun: z.enum(SKIN_IDS), smg: z.enum(SKIN_IDS),
    rifle: z.enum(SKIN_IDS), sniper: z.enum(SKIN_IDS),
});
const WEAPON_IDS = ["pistol", "shotgun", "smg", "rifle", "sniper"];
// Max plausible damage per single hit report, by weapon (headshot included).
const WEAPON_DAMAGE_CAP = {
    pistol: 65, shotgun: 22, smg: 38, rifle: 94, sniper: 310,
};
const credentials = z.object({
    username: z.string().trim().min(3).max(16).regex(/^[A-Za-z0-9_]+$/),
    password: z.string().min(6).max(64),
});
async function startSession(ctx, accountId) {
    const db = ctx.db();
    const token = randomHex(32);
    const now = Date.now();
    await db.insert(schema.sessions).values({
        tokenHash: await hashToken(token), accountId,
        createdAt: now, expiresAt: now + SESSION_MS,
    });
    return token;
}
// Online identity: logged-in players are named from their account (session
// token verified server-side); guests may not use a registered username.
async function resolvePlayerName(ctx, claimedName, sessionToken) {
    const db = ctx.db();
    if (sessionToken) {
        const rows = await db.select().from(schema.sessions)
            .where(eq(schema.sessions.tokenHash, await hashToken(sessionToken)));
        const session = rows[0];
        if (session && session.expiresAt >= Date.now()) {
            const accounts = await db.select().from(schema.accounts)
                .where(eq(schema.accounts.id, session.accountId));
            if (accounts[0]) {
                if (accounts[0].bannedUntil > Date.now()) {
                    return { name: accounts[0].displayName, error: "Banned.", errorCode: "errBanned", accountId: accounts[0].id };
                }
                return { name: accounts[0].displayName, error: null, errorCode: "", accountId: accounts[0].id };
            }
        }
        return { name: claimedName, error: "Session expired.", errorCode: "errSession", accountId: "" };
    }
    const taken = await db.select().from(schema.accounts)
        .where(eq(schema.accounts.username, claimedName.toLowerCase()));
    if (taken.length > 0) {
        return { name: claimedName, error: "Name registered.", errorCode: "errNameRegistered", accountId: "" };
    }
    return { name: claimedName, error: null, errorCode: "", accountId: "" };
}
const joinResponse = z.object({
    ok: z.boolean(),
    error: z.string().nullable(),
    errorCode: z.string(),
    map: z.string(),
    code: z.string(),
    playerId: z.string(),
    token: z.string(),
    team: z.enum(["alpha", "bravo"]),
    teamSize: z.number().int().min(1).max(4),
    targetKills: z.number().int(),
    matchMinutes: z.number().int(),
    weaponsPreset: z.string(),
});
function profileJson(a) {
    return JSON.stringify({
        coins: a.coins, rankPoints: a.rankPoints, wins: a.wins, losses: a.losses,
        kills: a.kills, deaths: a.deaths, headshots: a.headshots,
        shots: a.shots, hits: a.hits, bpXp: a.bpXp,
        unlocked: safeParseArray(a.unlocked), missions: safeParseObj(a.missions),
        clan: a.clan, attachments: safeParseObj(a.attachments),
        achievements: safeParseArray(a.achievements), blocked: safeParseArray(a.blocked),
        bpPremium: a.bpPremium === 1, title: a.title, banner: a.banner, avatar: a.avatar,
        dailyStreak: a.dailyStreak, lastDaily: a.lastDaily, lastSpin: a.lastSpin, lastDraw: a.lastDraw,
        tourWins: a.tourWeek === weekKey() ? a.tourWins : 0,
        tourEntered: a.tourEntered === weekKey(), tourClaimed: a.tourClaimed === weekKey(),
        bannedUntil: a.bannedUntil,
    });
}
function safeParseArray(v) {
    try {
        const x = JSON.parse(v);
        return Array.isArray(x) ? x.filter((i) => typeof i === "string") : [];
    }
    catch {
        return [];
    }
}
function safeParseObj(v) {
    try {
        const x = JSON.parse(v);
        return x && typeof x === "object" ? x : {};
    }
    catch {
        return {};
    }
}
async function accountFromToken(ctx, token) {
    const db = ctx.db();
    const rows = await db.select().from(schema.sessions)
        .where(eq(schema.sessions.tokenHash, await hashToken(token)));
    const session = rows[0];
    if (!session || session.expiresAt < Date.now())
        return null;
    const accounts = await db.select().from(schema.accounts)
        .where(eq(schema.accounts.id, session.accountId));
    return accounts[0] ?? null;
}
export const UNLOCK_PRICES = {
    "char:zayn": 500, "char:dante": 500, "char:brix": 800,
    "char:sakura": 1000, "char:ren": 1000, "char:hana": 1200, "char:kai": 1200,
    "skin:royale": 600, "skin:arctic": 400, "skin:void": 900, "skin:solar": 500,
    "skin:toxic": 500, "skin:amethyst": 800, "skin:crimson": 1200, "skin:event": 700,
};
const BP_REWARDS = [
    { level: 2, unlock: "skin:viper" }, { level: 3, unlock: "char:zayn" },
    { level: 4, unlock: "skin:royale" }, { level: 5, unlock: "char:sakura" },
    { level: 6, unlock: "skin:void" }, { level: 8, unlock: "char:ren" },
    { level: 10, unlock: "skin:crimson" },
];
// ─── Weekly event rotation (server decides; reportMatch applies bonuses) ────
const WEEKLY_EVENTS = [
    { id: "doublecoins", icon: "🪙", name: "Double Coins Week", desc: "Match coins x2 all week", coinMult: 2 },
    { id: "sniperweek", icon: "🎯", name: "Sniper Week", desc: "Headshots earn bonus coins", coinMult: 1 },
    { id: "zombieweek", icon: "🧟", name: "Zombie Week", desc: "Zombie mode coins x2", coinMult: 1 },
    { id: "clanweek", icon: "⚔️", name: "Clan War Week", desc: "Clan war points x2", coinMult: 1 },
];
function weekKey(now = Date.now()) {
    const d = new Date(now);
    const jan1 = Date.UTC(d.getUTCFullYear(), 0, 1);
    const week = Math.floor((now - jan1) / (7 * 24 * 3600_000));
    return `${d.getUTCFullYear()}-W${week}`;
}
function weeklyEvent(now = Date.now()) {
    const d = new Date(now);
    const jan1 = Date.UTC(d.getUTCFullYear(), 0, 1);
    const week = Math.floor((now - jan1) / (7 * 24 * 3600_000));
    return WEEKLY_EVENTS[week % WEEKLY_EVENTS.length] ?? WEEKLY_EVENTS[0];
}
// Shop catalog: server is the only price authority (client mirrors for display).
export const SHOP_CATALOG = {
    ...UNLOCK_PRICES,
    "emote:fire": 300, "emote:crown": 500, "emote:skull": 400, "emote:rocket": 600,
    "title:sharpshooter": 400, "title:legend": 1000, "title:ghost": 600, "title:champion": 1500,
    "banner:gold": 500, "banner:neon": 500, "banner:sakura": 600, "banner:void": 800,
    "avatar:dragon": 400, "avatar:robot": 400, "avatar:cat": 300, "avatar:owl": 300,
    "bppremium": 1500,
};
const BP_PREMIUM_REWARDS = [
    { level: 2, unlock: "emote:fire" }, { level: 4, unlock: "banner:neon" },
    { level: 6, unlock: "title:sharpshooter" }, { level: 8, unlock: "avatar:dragon" },
    { level: 10, unlock: "title:legend" },
];
const FREE_AVATARS = ["🦊", "🐺", "🦁", "🐯", "🦅", "🐼"];
const FREE_BANNERS = ["red", "teal", "purple", "dark"];
const TITLES = {
    "title:sharpshooter": "🎯 Sharpshooter", "title:legend": "👑 Legend",
    "title:ghost": "👻 Ghost", "title:champion": "🏆 Champion",
};
const AVATAR_EMOJI = {
    "avatar:dragon": "🐉", "avatar:robot": "🤖", "avatar:cat": "🐱", "avatar:owl": "🦉",
};
// Anti-cheat: only CLEARLY impossible actions earn strikes (generous slack for
// lag). 5 strikes inside 10 minutes = auto-ban 24h (account) / room kick (guest).
async function addStrike(ctx, player, reason) {
    const db = ctx.db();
    const now = Date.now();
    const strikes = (now - player.strikeAt < 10 * 60_000 ? player.strikes : 0) + 1;
    await db.update(schema.players).set({ strikes, strikeAt: now })
        .where(eq(schema.players.id, player.id));
    if (player.accountId) {
        const rows = await db.select().from(schema.accounts)
            .where(eq(schema.accounts.id, player.accountId));
        const acc = rows[0];
        if (acc) {
            const total = acc.cheatStrikes + 1;
            await db.update(schema.accounts)
                .set({ cheatStrikes: total, bannedUntil: strikes >= 5 ? now + 24 * 3600_000 : acc.bannedUntil })
                .where(eq(schema.accounts.id, acc.id));
        }
    }
    void reason;
    if (strikes >= 5) {
        await db.delete(schema.players).where(eq(schema.players.id, player.id));
        return true; // banned/kicked
    }
    return false;
}
const MISSION_DEFS = [
    { id: "kills10", metric: "kills", target: 10, coins: 150 },
    { id: "win1", metric: "wins", target: 1, coins: 200 },
    { id: "headshots3", metric: "headshots", target: 3, coins: 150 },
    { id: "matches2", metric: "matches", target: 2, coins: 100 },
];
function todayKey() { return new Date().toISOString().slice(0, 10); }
function freshMissions(raw) {
    const m = safeParseObj(raw);
    if (m.date !== todayKey()) {
        return { date: todayKey(), kills: 0, wins: 0, headshots: 0, matches: 0, claimed: [] };
    }
    return m;
}
export const Actions = {
    register: defineAction({
        description: "Creates a player account with a hashed password and returns a session token. Optional invite code rewards both players.",
        request: credentials.extend({ inviteCode: z.string().trim().max(16).optional() }),
        response: authResponse,
        async handler(ctx, args) {
            const db = ctx.db();
            const username = args.username.toLowerCase();
            if (await checkLock(ctx, `register:${username}`)) {
                return { ok: false, error: "Too many attempts.", errorCode: "errLocked", token: "", displayName: "", character: "vex", skins: "{}", profile: "{}" };
            }
            const existing = await db.select().from(schema.accounts)
                .where(eq(schema.accounts.username, username));
            if (existing.length > 0) {
                await recordFailure(ctx, `register:${username}`);
                return { ok: false, error: "Username taken.", errorCode: "errUserTaken", token: "", displayName: "", character: "vex", skins: "{}", profile: "{}" };
            }
            const salt = randomHex(16);
            const accountId = makeId();
            // Invite reward: inviter + new player both get 500 coins (server-checked).
            let inviter;
            if (args.inviteCode && args.inviteCode.toLowerCase() !== username) {
                const rows = await db.select().from(schema.accounts)
                    .where(eq(schema.accounts.username, args.inviteCode.toLowerCase()));
                inviter = rows[0];
            }
            await db.insert(schema.accounts).values({
                id: accountId, username, displayName: args.username,
                passwordHash: await hashPassword(args.password, salt), salt,
                iterations: PBKDF2_ITERATIONS,
                coins: inviter ? 1000 : 500,
                invitedBy: inviter ? inviter.username : "",
                createdAt: Date.now(),
            });
            if (inviter) {
                await db.update(schema.accounts).set({ coins: inviter.coins + 500 })
                    .where(eq(schema.accounts.id, inviter.id));
            }
            const token = await startSession(ctx, accountId);
            const created = await db.select().from(schema.accounts)
                .where(eq(schema.accounts.id, accountId));
            return { ok: true, error: null, errorCode: "", token, displayName: args.username, character: "vex", skins: "{}", profile: created[0] ? profileJson(created[0]) : "{}" };
        },
    }),
    login: defineAction({
        description: "Logs in with username and password, returning a session token.",
        request: credentials,
        response: authResponse,
        async handler(ctx, args) {
            const db = ctx.db();
            const username = args.username.toLowerCase();
            const lockKey = `login:${username}`;
            if (await checkLock(ctx, lockKey)) {
                return { ok: false, error: "Too many attempts.", errorCode: "errLocked", token: "", displayName: "", character: "vex", skins: "{}", profile: "{}" };
            }
            const rows = await db.select().from(schema.accounts)
                .where(eq(schema.accounts.username, username));
            const account = rows[0];
            // Generic error + dummy hash when the account does not exist, so the
            // response reveals neither existence nor timing.
            const salt = account?.salt ?? "00000000000000000000000000000000";
            const iterations = account?.iterations ?? PBKDF2_ITERATIONS;
            const hash = await hashPassword(args.password, salt, iterations);
            if (!account || !safeEqual(hash, account.passwordHash)) {
                await recordFailure(ctx, lockKey);
                return { ok: false, error: "Wrong username or password.", errorCode: "errLoginGeneric", token: "", displayName: "", character: "vex", skins: "{}", profile: "{}" };
            }
            if (account.bannedUntil > Date.now()) {
                return { ok: false, error: "Banned.", errorCode: "errBanned", token: "", displayName: "", character: "vex", skins: "{}", profile: "{}" };
            }
            await clearFailures(ctx, lockKey);
            // One live session per account: revoke older sessions on new login.
            await db.delete(schema.sessions).where(eq(schema.sessions.accountId, account.id));
            const token = await startSession(ctx, account.id);
            return { ok: true, error: null, errorCode: "", token, displayName: account.displayName, character: account.character, skins: account.skins, profile: profileJson(account) };
        },
    }),
    me: defineAction({
        description: "Checks a stored session token and returns the logged-in player name.",
        request: z.object({ token: z.string().min(1).max(128) }),
        response: z.object({ ok: z.boolean(), displayName: z.string(), character: z.string(), skins: z.string(), profile: z.string() }),
        async handler(ctx, args) {
            const db = ctx.db();
            const tokenHash = await hashToken(args.token);
            const rows = await db.select().from(schema.sessions)
                .where(eq(schema.sessions.tokenHash, tokenHash));
            const session = rows[0];
            if (!session || session.expiresAt < Date.now())
                return { ok: false, displayName: "", character: "vex", skins: "{}", profile: "{}" };
            const accounts = await db.select().from(schema.accounts)
                .where(eq(schema.accounts.id, session.accountId));
            const account = accounts[0];
            if (!account)
                return { ok: false, displayName: "", character: "vex", skins: "{}", profile: "{}" };
            return { ok: true, displayName: account.displayName, character: account.character, skins: account.skins, profile: profileJson(account) };
        },
    }),
    logout: defineAction({
        description: "Ends the caller's login session.",
        request: z.object({ token: z.string().min(1).max(128) }),
        response: z.object({ ok: z.boolean() }),
        async handler(ctx, args) {
            const db = ctx.db();
            await db.delete(schema.sessions)
                .where(eq(schema.sessions.tokenHash, await hashToken(args.token)));
            return { ok: true };
        },
    }),
    saveLoadout: defineAction({
        description: "Saves the logged-in player's chosen character and weapon skins to their account.",
        request: z.object({
            token: z.string().min(1).max(128),
            character: z.enum(CHARACTER_IDS),
            skins: skinsShape,
        }),
        response: z.object({ ok: z.boolean() }),
        async handler(ctx, args) {
            const db = ctx.db();
            const rows = await db.select().from(schema.sessions)
                .where(eq(schema.sessions.tokenHash, await hashToken(args.token)));
            const session = rows[0];
            if (!session || session.expiresAt < Date.now())
                return { ok: false };
            await db.update(schema.accounts)
                .set({ character: args.character, skins: JSON.stringify(args.skins) })
                .where(eq(schema.accounts.id, session.accountId));
            return { ok: true };
        },
    }),
    createRoom: defineAction({
        description: "Creates a new online multiplayer room and joins it as host, returning the room code to share.",
        request: z.object({
            name: z.string().trim().min(1).max(16).regex(/^[\p{L}\p{N} _.\-]+$/u),
            agent: z.enum(AGENT_NAMES).default("VEX"),
            skin: z.enum(SKIN_IDS).default("standard"),
            sessionToken: z.string().max(128).optional(),
            teamSize: z.number().int().min(1).max(4).default(3),
            map: z.enum(MAP_IDS).default("dustyard"),
            targetKills: z.number().int().min(5).max(50).default(20),
            matchMinutes: z.number().int().min(1).max(15).default(5),
            weaponsPreset: z.enum(["all", "pistol", "nosniper"]).default("all"),
            kind: z.enum(["normal", "party", "clanwar", "quick"]).default("normal"),
        }),
        response: joinResponse,
        async handler(ctx, args) {
            const db = ctx.db();
            const identity = await resolvePlayerName(ctx, args.name, args.sessionToken);
            if (identity.error) {
                return { ok: false, error: identity.error, errorCode: identity.errorCode, map: args.map, code: "", playerId: "", token: "", team: "alpha", teamSize: args.teamSize, targetKills: args.targetKills, matchMinutes: args.matchMinutes, weaponsPreset: args.weaponsPreset };
            }
            let code = makeCode();
            for (let i = 0; i < 8; i++) {
                const existing = await db.select().from(schema.rooms).where(eq(schema.rooms.code, code));
                if (existing.length === 0)
                    break;
                code = makeCode();
            }
            const playerId = makeId();
            const token = makeToken();
            const now = Date.now();
            await db.batch([
                db.insert(schema.rooms).values({ code, hostName: identity.name, teamSize: args.teamSize, map: args.map, targetKills: args.targetKills, matchMinutes: args.matchMinutes, weaponsPreset: args.weaponsPreset, kind: args.kind }),
                db.insert(schema.players).values({
                    id: playerId, token, roomCode: code, name: identity.name, team: "alpha",
                    agent: args.agent, character: args.agent.toLowerCase(), skin: args.skin,
                    accountId: identity.accountId,
                    x: -26, y: 0, z: 0, yaw: -Math.PI / 2,
                    lastSeen: now, joinedAt: now,
                }),
            ]);
            return { ok: true, error: null, errorCode: "", map: args.map, code, playerId, token, team: "alpha", teamSize: args.teamSize, targetKills: args.targetKills, matchMinutes: args.matchMinutes, weaponsPreset: args.weaponsPreset };
        },
    }),
    joinRoom: defineAction({
        description: "Joins an existing online room by its 5-letter code, balancing teams automatically.",
        request: z.object({
            code: z.string().trim().regex(/^[A-Za-z0-9]{5}$/),
            name: z.string().trim().min(1).max(16).regex(/^[\p{L}\p{N} _.\-]+$/u),
            agent: z.enum(AGENT_NAMES).default("VEX"),
            skin: z.enum(SKIN_IDS).default("standard"),
            sessionToken: z.string().max(128).optional(),
            party: z.boolean().default(false),
        }),
        response: joinResponse,
        async handler(ctx, args) {
            const db = ctx.db();
            const identity = await resolvePlayerName(ctx, args.name, args.sessionToken);
            const code = args.code.toUpperCase();
            if (identity.error) {
                return { ok: false, error: identity.error, errorCode: identity.errorCode, map: "dustyard", code, playerId: "", token: "", team: "alpha", teamSize: 3, targetKills: 20, matchMinutes: 5, weaponsPreset: "all" };
            }
            const room = await db.select().from(schema.rooms).where(eq(schema.rooms.code, code));
            if (room.length === 0) {
                return { ok: false, error: "Room not found.", errorCode: "errRoomNotFound", map: "dustyard", code, playerId: "", token: "", team: "alpha", teamSize: 3, targetKills: 20, matchMinutes: 5, weaponsPreset: "all" };
            }
            const now = Date.now();
            const active = await db.select().from(schema.players)
                .where(and(eq(schema.players.roomCode, code), gt(schema.players.lastSeen, now - STALE_MS)));
            const teamSize = room[0]?.teamSize ?? 3;
            if (active.length >= teamSize * 2) {
                return { ok: false, error: "Room full.", errorCode: "errRoomFull", map: room[0]?.map ?? "dustyard", code, playerId: "", token: "", team: "alpha", teamSize, targetKills: room[0]?.targetKills ?? 20, matchMinutes: room[0]?.matchMinutes ?? 5, weaponsPreset: room[0]?.weaponsPreset ?? "all" };
            }
            const alpha = active.filter((p) => p.team === "alpha").length;
            const bravo = active.filter((p) => p.team === "bravo").length;
            // Party members join the host's team when there is space.
            const host = active.find((pl) => pl.name === room[0]?.hostName);
            const team = args.party && host && (host.team === "alpha" ? alpha : bravo) < teamSize
                ? host.team
                : alpha >= teamSize ? "bravo" : bravo >= teamSize ? "alpha" : alpha <= bravo ? "alpha" : "bravo";
            const playerId = makeId();
            const token = makeToken();
            await db.insert(schema.players).values({
                id: playerId, token, roomCode: code, name: identity.name, team, agent: args.agent,
                character: args.agent.toLowerCase(), skin: args.skin,
                accountId: identity.accountId,
                x: team === "alpha" ? -26 : 26, y: 0, z: (active.length % 5 - 2) * 3,
                yaw: team === "alpha" ? -Math.PI / 2 : Math.PI / 2,
                lastSeen: now, joinedAt: now,
            });
            return { ok: true, error: null, errorCode: "", map: room[0]?.map ?? "dustyard", code, playerId, token, team, teamSize: room[0]?.teamSize ?? 3, targetKills: room[0]?.targetKills ?? 20, matchMinutes: room[0]?.matchMinutes ?? 5, weaponsPreset: room[0]?.weaponsPreset ?? "all" };
        },
    }),
    listRooms: defineAction({
        description: "Lists currently active public online rooms with player counts for quick join.",
        request: z.object({}),
        response: z.object({
            rooms: z.array(z.object({
                code: z.string(), hostName: z.string(), players: z.number(), teamSize: z.number(), map: z.string(),
            })),
        }),
        async handler(ctx) {
            const db = ctx.db();
            const now = Date.now();
            const active = await db.select().from(schema.players)
                .where(gt(schema.players.lastSeen, now - STALE_MS));
            const counts = new Map();
            for (const p of active)
                counts.set(p.roomCode, (counts.get(p.roomCode) ?? 0) + 1);
            const rooms = await db.select().from(schema.rooms).orderBy(desc(schema.rooms.createdAt)).limit(30);
            return {
                rooms: rooms
                    .filter((r) => (counts.get(r.code) ?? 0) > 0)
                    .slice(0, 8)
                    .map((r) => ({ code: r.code, hostName: r.hostName, players: counts.get(r.code) ?? 0, teamSize: r.teamSize, map: r.map })),
            };
        },
    }),
    sync: defineAction({
        description: "Syncs the caller's position/state to the room and returns every active player's state (multiplayer heartbeat).",
        request: z.object({
            code: z.string().regex(/^[A-Z0-9]{5}$/),
            playerId: z.string().min(1).max(64),
            token: z.string().min(1).max(128),
            x: z.number().finite(), y: z.number().finite(), z: z.number().finite(),
            yaw: z.number().finite(), pitch: z.number().finite(),
            firingSeq: z.number().int().min(0).max(1_000_000),
            weapon: z.enum(WEAPON_IDS),
            skin: z.enum(SKIN_IDS).default("standard"),
            respawn: z.boolean().default(false),
        }),
        response: z.object({
            ok: z.boolean(),
            players: z.array(playerShape),
            selfHealth: z.number(),
            selfAlive: z.boolean(),
            selfKills: z.number(),
            selfDeaths: z.number(),
            banned: z.boolean(),
        }),
        async handler(ctx, args) {
            const db = ctx.db();
            const now = Date.now();
            const meRows = await db.select().from(schema.players)
                .where(and(eq(schema.players.id, args.playerId), eq(schema.players.roomCode, args.code)));
            const me = meRows[0];
            if (!me || me.token !== args.token) {
                return { ok: false, players: [], selfHealth: 100, selfAlive: true, selfKills: 0, selfDeaths: 0, banned: false };
            }
            // Clamp to the arena and reject impossible movement (teleport hacks):
            // max legit speed incl. dash/ult is ~17 u/s; allow generous slack.
            const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
            let nx = clamp(args.x, -30.6, 30.6);
            let nz = clamp(args.z, -30.6, 30.6);
            const ny = clamp(args.y, 0, 9);
            const elapsed = Math.max(0.05, (now - me.lastSeen) / 1000);
            const moved = Math.hypot(nx - me.x, nz - me.z);
            const respawning = args.respawn && me.alive === 0;
            if (!respawning && me.lastSeen > 0 && moved > 19 * elapsed + 2.5) {
                nx = me.x;
                nz = me.z; // keep last legit position
                // Only extreme, repeated teleports (3x the legit allowance) strike —
                // normal lag spikes never reach this.
                if (moved > 57 * elapsed + 9) {
                    if (await addStrike(ctx, me, "teleport")) {
                        return { ok: false, players: [], selfHealth: 0, selfAlive: false, selfKills: me.kills, selfDeaths: me.deaths, banned: true };
                    }
                }
            }
            // Impossible fire rate: >60 shots claimed between two syncs.
            if (args.firingSeq - me.firingSeq > 60) {
                if (await addStrike(ctx, me, "firerate")) {
                    return { ok: false, players: [], selfHealth: 0, selfAlive: false, selfKills: me.kills, selfDeaths: me.deaths, banned: true };
                }
            }
            const patch = {
                x: nx, y: ny, z: nz,
                yaw: clamp(args.yaw, -Math.PI * 4, Math.PI * 4),
                pitch: clamp(args.pitch, -1.5, 1.5),
                firingSeq: Math.max(me.firingSeq, Math.min(args.firingSeq, me.firingSeq + 40)),
                weapon: args.weapon, skin: args.skin, lastSeen: now,
            };
            if (args.respawn && me.alive === 0) {
                patch.health = 100;
                patch.alive = 1;
            }
            await db.update(schema.players).set(patch).where(eq(schema.players.id, args.playerId));
            const active = await db.select().from(schema.players)
                .where(and(eq(schema.players.roomCode, args.code), gt(schema.players.lastSeen, now - STALE_MS)));
            const self = active.find((p) => p.id === args.playerId);
            return {
                ok: true,
                players: active.map(shapePlayer),
                selfHealth: self?.health ?? me.health,
                selfAlive: (self?.alive ?? me.alive) === 1,
                selfKills: self?.kills ?? me.kills,
                selfDeaths: self?.deaths ?? me.deaths,
                banned: false,
            };
        },
    }),
    reportHit: defineAction({
        description: "Applies weapon damage from a shooter to a target player in the same room; handles kills and deaths server-side.",
        request: z.object({
            code: z.string().regex(/^[A-Z0-9]{5}$/),
            shooterId: z.string().min(1).max(64),
            token: z.string().min(1).max(128),
            targetId: z.string().min(1).max(64),
            damage: z.number().int().min(1).max(330),
            weapon: z.enum(WEAPON_IDS).default("rifle"),
        }),
        response: z.object({
            ok: z.boolean(), killed: z.boolean(), targetHealth: z.number(),
        }),
        async handler(ctx, args) {
            const db = ctx.db();
            const rows = await db.select().from(schema.players)
                .where(eq(schema.players.roomCode, args.code));
            const shooter = rows.find((p) => p.id === args.shooterId);
            const target = rows.find((p) => p.id === args.targetId);
            const now = Date.now();
            if (!shooter || shooter.token !== args.token || shooter.alive === 0 || !target || target.alive === 0 || shooter.team === target.team) {
                return { ok: false, killed: false, targetHealth: target?.health ?? 0 };
            }
            if (target.lastSeen < now - STALE_MS || shooter.lastSeen < now - STALE_MS) {
                return { ok: false, killed: false, targetHealth: target.health };
            }
            const dist = Math.hypot(shooter.x - target.x, shooter.z - target.z);
            const WEAPON_RANGE = { pistol: 90, shotgun: 40, smg: 80, rifle: 120, sniper: 200 };
            if (dist > (WEAPON_RANGE[args.weapon] ?? 95) + 12) {
                await addStrike(ctx, shooter, "range");
                return { ok: false, killed: false, targetHealth: target.health };
            }
            if (args.damage > (WEAPON_DAMAGE_CAP[args.weapon] ?? 100) * 1.5) {
                await addStrike(ctx, shooter, "damage");
                return { ok: false, killed: false, targetHealth: target.health };
            }
            // Per-weapon damage cap + rolling 1s damage budget (anti aimbot-burst).
            const capped = Math.min(args.damage, WEAPON_DAMAGE_CAP[args.weapon] ?? 100);
            const windowStart = now - shooter.hitWindowStart > 1000 ? now : shooter.hitWindowStart;
            const windowDamage = (windowStart === now ? 0 : shooter.hitWindowDamage) + capped;
            if (windowDamage > 480) {
                if (windowDamage > 900)
                    await addStrike(ctx, shooter, "burst");
                return { ok: false, killed: false, targetHealth: target.health };
            }
            await db.update(schema.players)
                .set({ hitWindowStart: windowStart, hitWindowDamage: windowDamage })
                .where(eq(schema.players.id, shooter.id));
            const health = Math.max(0, target.health - capped);
            const killed = health === 0;
            if (killed) {
                await db.batch([
                    db.update(schema.players)
                        .set({ health: 0, alive: 0, deaths: target.deaths + 1 })
                        .where(eq(schema.players.id, target.id)),
                    db.update(schema.players)
                        .set({ kills: shooter.kills + 1 })
                        .where(eq(schema.players.id, shooter.id)),
                ]);
            }
            else {
                await db.update(schema.players).set({ health }).where(eq(schema.players.id, target.id));
            }
            return { ok: true, killed, targetHealth: health };
        },
    }),
    reportMatch: defineAction({
        description: "Records a finished match for the logged-in player: stats, rank points, coins, missions and battle-pass XP (server-validated with caps and cooldown).",
        request: z.object({
            token: z.string().min(1).max(128),
            mode: z.enum(["spike", "deathmatch", "ranked", "online", "tournament", "zombie", "br", "tdm", "gungame", "sniper", "hideseek", "clanwar", "party"]),
            won: z.boolean(),
            kills: z.number().int().min(0).max(60),
            deaths: z.number().int().min(0).max(60),
            headshots: z.number().int().min(0).max(60),
            shots: z.number().int().min(0).max(2000),
            hits: z.number().int().min(0).max(2000),
        }),
        response: z.object({
            ok: z.boolean(), coinsEarned: z.number(), rankDelta: z.number(), profile: z.string(),
        }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, coinsEarned: 0, rankDelta: 0, profile: "{}" };
            const now = Date.now();
            if (now - account.lastReport < 45_000) {
                return { ok: false, coinsEarned: 0, rankDelta: 0, profile: profileJson(account) };
            }
            const kills = args.kills;
            const headshots = Math.min(args.headshots, kills);
            const hits = Math.min(args.hits, args.shots);
            const rankDelta = args.mode === "ranked" ? (args.won ? 25 : -15) : 0;
            const ev = weeklyEvent(now);
            let coinsEarned = (args.won ? 100 : 40) + kills * 5 + headshots * 3;
            if (ev.id === "doublecoins")
                coinsEarned *= 2;
            if (ev.id === "sniperweek")
                coinsEarned += headshots * 10;
            if (ev.id === "zombieweek" && args.mode === "zombie")
                coinsEarned *= 2;
            const bpGain = 60 + kills * 6 + (args.won ? 60 : 0);
            const bpXp = account.bpXp + bpGain;
            const level = Math.floor(bpXp / 500) + 1;
            const unlocked = safeParseArray(account.unlocked);
            for (const reward of BP_REWARDS) {
                if (level >= reward.level && !unlocked.includes(reward.unlock))
                    unlocked.push(reward.unlock);
            }
            const missions = freshMissions(account.missions);
            missions.kills = Number(missions.kills ?? 0) + kills;
            missions.wins = Number(missions.wins ?? 0) + (args.won ? 1 : 0);
            missions.headshots = Number(missions.headshots ?? 0) + headshots;
            missions.matches = Number(missions.matches ?? 0) + 1;
            const db = ctx.db();
            // Tournament weekly wins (champion prize needs 3) + clan war points.
            const wk = weekKey(now);
            const tourWins = (account.tourWeek === wk ? account.tourWins : 0)
                + (args.mode === "tournament" && args.won ? 1 : 0);
            if (args.mode === "clanwar" && account.clan) {
                const clanRows = await db.select().from(schema.clans)
                    .where(eq(schema.clans.name, account.clan));
                const clan = clanRows[0];
                if (clan) {
                    const pts = (args.won ? 30 : 10) + kills;
                    await db.update(schema.clans).set({
                        warPoints: clan.warPoints + (ev.id === "clanweek" ? pts * 2 : pts),
                        warWins: clan.warWins + (args.won ? 1 : 0),
                    }).where(eq(schema.clans.id, clan.id));
                }
            }
            const patch = {
                tourWeek: wk, tourWins,
                coins: account.coins + coinsEarned,
                rankPoints: Math.max(0, account.rankPoints + rankDelta),
                wins: account.wins + (args.won ? 1 : 0),
                losses: account.losses + (args.won ? 0 : 1),
                kills: account.kills + kills,
                deaths: account.deaths + args.deaths,
                headshots: account.headshots + headshots,
                shots: account.shots + args.shots,
                hits: account.hits + hits,
                bpXp, unlocked: JSON.stringify(unlocked),
                missions: JSON.stringify(missions), lastReport: now,
            };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return {
                ok: true, coinsEarned, rankDelta,
                profile: profileJson({ ...account, ...patch }),
            };
        },
    }),
    claimMission: defineAction({
        description: "Claims a completed daily mission reward in coins for the logged-in player.",
        request: z.object({
            token: z.string().min(1).max(128),
            missionId: z.enum(["kills10", "win1", "headshots3", "matches2"]),
        }),
        response: z.object({ ok: z.boolean(), coinsEarned: z.number(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, coinsEarned: 0, profile: "{}" };
            const def = MISSION_DEFS.find((m) => m.id === args.missionId);
            const missions = freshMissions(account.missions);
            const claimed = Array.isArray(missions.claimed) ? missions.claimed : [];
            if (!def || claimed.includes(def.id) || Number(missions[def.metric] ?? 0) < def.target) {
                return { ok: false, coinsEarned: 0, profile: profileJson(account) };
            }
            claimed.push(def.id);
            missions.claimed = claimed;
            const db = ctx.db();
            const patch = { coins: account.coins + def.coins, missions: JSON.stringify(missions) };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, coinsEarned: def.coins, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    unlockItem: defineAction({
        description: "Unlocks a character or weapon skin with coins for the logged-in player (price checked server-side).",
        request: z.object({
            token: z.string().min(1).max(128),
            item: z.string().min(3).max(32).regex(/^(char|skin):[a-z]+$/),
        }),
        response: z.object({ ok: z.boolean(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, profile: "{}" };
            const price = UNLOCK_PRICES[args.item];
            const unlocked = safeParseArray(account.unlocked);
            if (price === undefined || unlocked.includes(args.item) || account.coins < price) {
                return { ok: false, profile: profileJson(account) };
            }
            unlocked.push(args.item);
            const db = ctx.db();
            const patch = { coins: account.coins - price, unlocked: JSON.stringify(unlocked) };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    leaderboard: defineAction({
        description: "Lists the top ranked players by rank points.",
        request: z.object({}),
        response: z.object({
            players: z.array(z.object({
                name: z.string(), rankPoints: z.number(), wins: z.number(), kills: z.number(),
                avatar: z.string(), title: z.string(), banner: z.string(), clan: z.string(),
            })),
        }),
        async handler(ctx) {
            const db = ctx.db();
            const rows = await db.select().from(schema.accounts)
                .orderBy(desc(schema.accounts.rankPoints)).limit(20);
            return {
                players: rows.map((r) => ({
                    name: r.displayName, rankPoints: r.rankPoints, wins: r.wins, kills: r.kills,
                    avatar: r.avatar, title: r.title, banner: r.banner, clan: r.clan,
                })),
            };
        },
    }),
    addFriend: defineAction({
        description: "Adds another registered player to the logged-in player's friends list by username.",
        request: z.object({
            token: z.string().min(1).max(128),
            username: z.string().trim().min(3).max(16).regex(/^[A-Za-z0-9_]+$/),
        }),
        response: z.object({ ok: z.boolean(), errorCode: z.string(), friends: z.array(z.string()) }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, errorCode: "errSession", friends: [] };
            const db = ctx.db();
            const target = await db.select().from(schema.accounts)
                .where(eq(schema.accounts.username, args.username.toLowerCase()));
            const mine = await db.select().from(schema.friends)
                .where(eq(schema.friends.accountId, account.id));
            const names = mine.map((f) => f.friendName);
            if (!target[0])
                return { ok: false, errorCode: "errNoPlayer", friends: names };
            if (target[0].id === account.id)
                return { ok: false, errorCode: "errSelfFriend", friends: names };
            if (names.some((n) => n.toLowerCase() === target[0].displayName.toLowerCase())) {
                return { ok: true, errorCode: "", friends: names };
            }
            if (names.length >= 50)
                return { ok: false, errorCode: "errFriendLimit", friends: names };
            await db.insert(schema.friends).values({
                id: makeId(), accountId: account.id,
                friendName: target[0].displayName, createdAt: Date.now(),
            });
            return { ok: true, errorCode: "", friends: [...names, target[0].displayName] };
        },
    }),
    listFriends: defineAction({
        description: "Lists the logged-in player's friends and pending room invites.",
        request: z.object({ token: z.string().min(1).max(128) }),
        response: z.object({
            ok: z.boolean(), friends: z.array(z.string()),
            invites: z.array(z.object({ fromName: z.string(), code: z.string(), at: z.number() })),
        }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, friends: [], invites: [] };
            const db = ctx.db();
            const mine = await db.select().from(schema.friends)
                .where(eq(schema.friends.accountId, account.id));
            const invites = await db.select().from(schema.roomInvites)
                .where(and(eq(schema.roomInvites.toName, account.username), gt(schema.roomInvites.createdAt, Date.now() - 30 * 60_000)))
                .orderBy(desc(schema.roomInvites.createdAt)).limit(10);
            return {
                ok: true, friends: mine.map((f) => f.friendName),
                invites: invites.map((i) => ({ fromName: i.fromName, code: i.code, at: i.createdAt })),
            };
        },
    }),
    removeFriend: defineAction({
        description: "Removes a friend from the logged-in player's friends list.",
        request: z.object({
            token: z.string().min(1).max(128),
            username: z.string().trim().min(1).max(16),
        }),
        response: z.object({ ok: z.boolean(), friends: z.array(z.string()) }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, friends: [] };
            const db = ctx.db();
            const mine = await db.select().from(schema.friends)
                .where(eq(schema.friends.accountId, account.id));
            const row = mine.find((f) => f.friendName.toLowerCase() === args.username.toLowerCase());
            if (row)
                await db.delete(schema.friends).where(eq(schema.friends.id, row.id));
            return {
                ok: true,
                friends: mine.filter((f) => f.id !== row?.id).map((f) => f.friendName),
            };
        },
    }),
    inviteFriend: defineAction({
        description: "Invites a friend into the logged-in player's online room by room code.",
        request: z.object({
            token: z.string().min(1).max(128),
            username: z.string().trim().min(3).max(16).regex(/^[A-Za-z0-9_]+$/),
            code: z.string().regex(/^[A-Z0-9]{5}$/),
        }),
        response: z.object({ ok: z.boolean(), errorCode: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, errorCode: "errSession" };
            const db = ctx.db();
            const room = await db.select().from(schema.rooms).where(eq(schema.rooms.code, args.code));
            if (room.length === 0)
                return { ok: false, errorCode: "errRoomNotFound" };
            const target = await db.select().from(schema.accounts)
                .where(eq(schema.accounts.username, args.username.toLowerCase()));
            if (!target[0])
                return { ok: false, errorCode: "errNoPlayer" };
            await db.insert(schema.roomInvites).values({
                id: makeId(), toName: target[0].username,
                fromName: account.displayName, code: args.code, createdAt: Date.now(),
            });
            return { ok: true, errorCode: "" };
        },
    }),
    sendChat: defineAction({
        description: "Sends a sanitized team chat message or emote in an online room (room token required).",
        request: z.object({
            code: z.string().regex(/^[A-Z0-9]{5}$/),
            playerId: z.string().min(1).max(64),
            token: z.string().min(1).max(128),
            text: z.string().min(1).max(120),
            kind: z.enum(["chat", "emote"]).default("chat"),
        }),
        response: z.object({ ok: z.boolean() }),
        async handler(ctx, args) {
            const db = ctx.db();
            const rows = await db.select().from(schema.players)
                .where(and(eq(schema.players.id, args.playerId), eq(schema.players.roomCode, args.code)));
            const me = rows[0];
            if (!me || me.token !== args.token)
                return { ok: false };
            const clean = args.text.replace(/[<>\u0000-\u001f]/g, "").trim().slice(0, 80);
            if (!clean)
                return { ok: false };
            const recent = await db.select().from(schema.chatMessages)
                .where(and(eq(schema.chatMessages.roomCode, args.code), eq(schema.chatMessages.name, me.name), gt(schema.chatMessages.createdAt, Date.now() - 1500)));
            if (recent.length >= 3)
                return { ok: false };
            await db.insert(schema.chatMessages).values({
                roomCode: args.code, name: me.name, text: clean,
                kind: args.kind, createdAt: Date.now(),
            });
            return { ok: true };
        },
    }),
    listChat: defineAction({
        description: "Lists recent chat messages and emotes in an online room after a message id.",
        request: z.object({
            code: z.string().regex(/^[A-Z0-9]{5}$/),
            afterId: z.number().int().min(0).default(0),
        }),
        response: z.object({
            messages: z.array(z.object({
                id: z.number(), name: z.string(), text: z.string(), kind: z.string(),
            })),
        }),
        async handler(ctx, args) {
            const db = ctx.db();
            const rows = await db.select().from(schema.chatMessages)
                .where(and(eq(schema.chatMessages.roomCode, args.code), gt(schema.chatMessages.id, args.afterId), gt(schema.chatMessages.createdAt, Date.now() - 30 * 60_000)))
                .orderBy(desc(schema.chatMessages.id)).limit(40);
            return {
                messages: rows.reverse().map((r) => ({
                    id: r.id, name: r.name, text: r.text, kind: r.kind,
                })),
            };
        },
    }),
    createClan: defineAction({
        description: "Creates a clan with a name and logo for the logged-in player and joins them to it.",
        request: z.object({
            token: z.string().min(1).max(128),
            name: z.string().trim().min(3).max(20).regex(/^[A-Za-z0-9 _-]+$/),
            logo: z.string().min(1).max(4),
        }),
        response: z.object({ ok: z.boolean(), errorCode: z.string(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, errorCode: "errSession", profile: "{}" };
            const db = ctx.db();
            const existing = await db.select().from(schema.clans)
                .where(eq(schema.clans.name, args.name));
            if (existing.length > 0)
                return { ok: false, errorCode: "errClanTaken", profile: profileJson(account) };
            await db.insert(schema.clans).values({
                id: makeId(), name: args.name, logo: args.logo,
                ownerId: account.id, createdAt: Date.now(),
            });
            await db.update(schema.accounts).set({ clan: args.name })
                .where(eq(schema.accounts.id, account.id));
            return { ok: true, errorCode: "", profile: profileJson({ ...account, clan: args.name }) };
        },
    }),
    joinClan: defineAction({
        description: "Joins an existing clan by name for the logged-in player.",
        request: z.object({
            token: z.string().min(1).max(128),
            name: z.string().trim().min(3).max(20),
        }),
        response: z.object({ ok: z.boolean(), errorCode: z.string(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, errorCode: "errSession", profile: "{}" };
            const db = ctx.db();
            const rows = await db.select().from(schema.clans).where(eq(schema.clans.name, args.name));
            if (!rows[0])
                return { ok: false, errorCode: "errNoClan", profile: profileJson(account) };
            await db.update(schema.accounts).set({ clan: rows[0].name })
                .where(eq(schema.accounts.id, account.id));
            return { ok: true, errorCode: "", profile: profileJson({ ...account, clan: rows[0].name }) };
        },
    }),
    leaveClan: defineAction({
        description: "Leaves the logged-in player's current clan.",
        request: z.object({ token: z.string().min(1).max(128) }),
        response: z.object({ ok: z.boolean(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, profile: "{}" };
            const db = ctx.db();
            await db.update(schema.accounts).set({ clan: "" }).where(eq(schema.accounts.id, account.id));
            return { ok: true, profile: profileJson({ ...account, clan: "" }) };
        },
    }),
    listClans: defineAction({
        description: "Lists clans with member counts, plus the members of the caller's clan.",
        request: z.object({ token: z.string().max(128).default("") }),
        response: z.object({
            clans: z.array(z.object({
                name: z.string(), logo: z.string(), members: z.number(),
                warPoints: z.number(), warWins: z.number(),
            })),
            myMembers: z.array(z.string()),
        }),
        async handler(ctx, args) {
            const db = ctx.db();
            const clanRows = await db.select().from(schema.clans).limit(30);
            const all = await db.select().from(schema.accounts).limit(500);
            const account = args.token ? await accountFromToken(ctx, args.token) : null;
            return {
                clans: clanRows.map((c) => ({
                    name: c.name, logo: c.logo,
                    members: all.filter((a) => a.clan === c.name).length,
                    warPoints: c.warPoints, warWins: c.warWins,
                })).sort((a, b) => b.warPoints - a.warPoints),
                myMembers: account?.clan
                    ? all.filter((a) => a.clan === account.clan).map((a) => a.displayName)
                    : [],
            };
        },
    }),
    saveAttachments: defineAction({
        description: "Saves the logged-in player's weapon attachments and pet choice.",
        request: z.object({
            token: z.string().min(1).max(128),
            attachments: z.string().min(2).max(600),
        }),
        response: z.object({ ok: z.boolean() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false };
            const parsed = safeParseObj(args.attachments);
            const clean = {};
            for (const w of ["pistol", "shotgun", "smg", "rifle", "sniper"]) {
                const v = parsed[w];
                clean[w] = {
                    scope: v?.scope === true, silencer: v?.silencer === true, grip: v?.grip === true,
                };
            }
            clean.pet = ["none", "cat", "bunny", "fox"].includes(String(parsed.pet)) ? String(parsed.pet) : "none";
            const db = ctx.db();
            await db.update(schema.accounts)
                .set({ attachments: JSON.stringify(clean) })
                .where(eq(schema.accounts.id, account.id));
            return { ok: true };
        },
    }),
    claimAchievement: defineAction({
        description: "Claims a coin reward for an achievement the logged-in player's saved stats have reached.",
        request: z.object({
            token: z.string().min(1).max(128),
            achievementId: z.enum([
                "kills50", "kills200", "headshots100", "wins10", "rank500", "wins50",
            ]),
        }),
        response: z.object({ ok: z.boolean(), coinsEarned: z.number(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, coinsEarned: 0, profile: "{}" };
            const defs = {
                kills50: { reached: account.kills >= 50, coins: 200 },
                kills200: { reached: account.kills >= 200, coins: 500 },
                headshots100: { reached: account.headshots >= 100, coins: 600 },
                wins10: { reached: account.wins >= 10, coins: 300 },
                wins50: { reached: account.wins >= 50, coins: 1000 },
                rank500: { reached: account.rankPoints >= 500, coins: 500 },
            };
            const def = defs[args.achievementId];
            const claimed = safeParseArray(account.achievements);
            if (!def || !def.reached || claimed.includes(args.achievementId)) {
                return { ok: false, coinsEarned: 0, profile: profileJson(account) };
            }
            claimed.push(args.achievementId);
            const db = ctx.db();
            const patch = {
                coins: account.coins + def.coins,
                achievements: JSON.stringify(claimed),
            };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, coinsEarned: def.coins, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    reportPlayer: defineAction({
        description: "Records a report against another player for cheating or abuse (logged-in only).",
        request: z.object({
            token: z.string().min(1).max(128),
            reportedName: z.string().trim().min(1).max(24),
            reason: z.enum(["cheating", "abuse", "spam", "other"]),
        }),
        response: z.object({ ok: z.boolean() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false };
            if (args.reportedName.toLowerCase() === account.displayName.toLowerCase())
                return { ok: false };
            const db = ctx.db();
            const recent = await db.select().from(schema.reports)
                .where(and(eq(schema.reports.reporterId, account.id), gt(schema.reports.createdAt, Date.now() - 3600_000)));
            if (recent.length >= 10)
                return { ok: false };
            await db.insert(schema.reports).values({
                id: makeId(), reporterId: account.id,
                reportedName: args.reportedName, reason: args.reason, createdAt: Date.now(),
            });
            return { ok: true };
        },
    }),
    blockPlayer: defineAction({
        description: "Blocks or unblocks a player for the logged-in user (their chat is hidden).",
        request: z.object({
            token: z.string().min(1).max(128),
            name: z.string().trim().min(1).max(24),
            block: z.boolean(),
        }),
        response: z.object({ ok: z.boolean(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, profile: "{}" };
            let blocked = safeParseArray(account.blocked);
            if (args.block) {
                if (!blocked.some((b) => b.toLowerCase() === args.name.toLowerCase()))
                    blocked.push(args.name);
            }
            else {
                blocked = blocked.filter((b) => b.toLowerCase() !== args.name.toLowerCase());
            }
            const db = ctx.db();
            const patch = { blocked: JSON.stringify(blocked.slice(0, 100)) };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    roomSnapshot: defineAction({
        description: "Returns a live snapshot of an online room's players for spectating.",
        request: z.object({ code: z.string().regex(/^[A-Z0-9]{5}$/) }),
        response: z.object({
            ok: z.boolean(), map: z.string(), teamSize: z.number(),
            players: z.array(z.object({
                id: z.string(), name: z.string(), team: z.enum(["alpha", "bravo"]),
                agent: z.string(), x: z.number(), y: z.number(), z: z.number(),
                yaw: z.number(), pitch: z.number(), health: z.number(), alive: z.boolean(),
                kills: z.number(), deaths: z.number(), firingSeq: z.number(),
                weapon: z.string(), character: z.string(), skin: z.string(),
            })),
        }),
        async handler(ctx, args) {
            const db = ctx.db();
            const room = await db.select().from(schema.rooms).where(eq(schema.rooms.code, args.code));
            if (!room[0])
                return { ok: false, map: "dustyard", teamSize: 3, players: [] };
            const rows = await db.select().from(schema.players)
                .where(and(eq(schema.players.roomCode, args.code), gt(schema.players.lastSeen, Date.now() - 15000)));
            return {
                ok: true, map: room[0].map, teamSize: room[0].teamSize,
                players: rows.map((p) => ({
                    id: p.id, name: p.name, team: p.team, agent: p.agent,
                    x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch,
                    health: p.health, alive: p.alive === 1, kills: p.kills, deaths: p.deaths,
                    firingSeq: p.firingSeq, weapon: p.weapon, character: p.character, skin: p.skin,
                })),
            };
        },
    }),
    voiceSignal: defineAction({
        description: "Relays one WebRTC voice-chat signaling message between two players in a room.",
        request: z.object({
            code: z.string().regex(/^[A-Z0-9]{5}$/),
            playerId: z.string().min(1).max(64),
            token: z.string().min(1).max(128),
            toPlayer: z.string().min(1).max(64),
            payload: z.string().min(2).max(8000),
        }),
        response: z.object({ ok: z.boolean() }),
        async handler(ctx, args) {
            const db = ctx.db();
            const rows = await db.select().from(schema.players)
                .where(and(eq(schema.players.id, args.playerId), eq(schema.players.roomCode, args.code)));
            if (!rows[0] || rows[0].token !== args.token)
                return { ok: false };
            await db.insert(schema.voiceSignals).values({
                roomCode: args.code, fromPlayer: args.playerId,
                toPlayer: args.toPlayer, payload: args.payload, createdAt: Date.now(),
            });
            return { ok: true };
        },
    }),
    voicePoll: defineAction({
        description: "Polls WebRTC voice-chat signaling messages addressed to this player.",
        request: z.object({
            code: z.string().regex(/^[A-Z0-9]{5}$/),
            playerId: z.string().min(1).max(64),
            token: z.string().min(1).max(128),
            afterId: z.number().int().min(0).default(0),
        }),
        response: z.object({
            ok: z.boolean(),
            signals: z.array(z.object({
                id: z.number(), fromPlayer: z.string(), payload: z.string(),
            })),
        }),
        async handler(ctx, args) {
            const db = ctx.db();
            const rows = await db.select().from(schema.players)
                .where(and(eq(schema.players.id, args.playerId), eq(schema.players.roomCode, args.code)));
            if (!rows[0] || rows[0].token !== args.token)
                return { ok: false, signals: [] };
            const signals = await db.select().from(schema.voiceSignals)
                .where(and(eq(schema.voiceSignals.roomCode, args.code), eq(schema.voiceSignals.toPlayer, args.playerId), gt(schema.voiceSignals.id, args.afterId), gt(schema.voiceSignals.createdAt, Date.now() - 120_000)))
                .orderBy(desc(schema.voiceSignals.id)).limit(30);
            return {
                ok: true,
                signals: signals.reverse().map((s) => ({
                    id: s.id, fromPlayer: s.fromPlayer, payload: s.payload,
                })),
            };
        },
    }),
    quickMatch: defineAction({
        description: "One-tap matchmaking: joins the best open online room, or creates one if none is available.",
        request: z.object({
            name: z.string().trim().min(1).max(16).regex(/^[\p{L}\p{N} _.\-]+$/u),
            agent: z.enum(AGENT_NAMES).default("VEX"),
            skin: z.enum(SKIN_IDS).default("standard"),
            sessionToken: z.string().max(128).optional(),
            teamSize: z.number().int().min(1).max(4).default(3),
            map: z.enum(MAP_IDS).default("dustyard"),
        }),
        response: joinResponse,
        async handler(ctx, args) {
            const db = ctx.db();
            const identity = await resolvePlayerName(ctx, args.name, args.sessionToken);
            if (identity.error) {
                return { ok: false, error: identity.error, errorCode: identity.errorCode, map: args.map, code: "", playerId: "", token: "", team: "alpha", teamSize: args.teamSize, targetKills: 20, matchMinutes: 5, weaponsPreset: "all" };
            }
            const now = Date.now();
            const active = await db.select().from(schema.players)
                .where(gt(schema.players.lastSeen, now - STALE_MS));
            const counts = new Map();
            for (const pl of active)
                counts.set(pl.roomCode, (counts.get(pl.roomCode) ?? 0) + 1);
            const rooms = await db.select().from(schema.rooms).orderBy(desc(schema.rooms.createdAt)).limit(40);
            // Best room: has players, has space, prefer same team size, most filled first.
            const candidates = rooms
                .map((r) => ({ r, n: counts.get(r.code) ?? 0 }))
                .filter(({ r, n }) => n > 0 && n < r.teamSize * 2 && r.kind !== "clanwar")
                .sort((a, b) => (Number(b.r.teamSize === args.teamSize) - Number(a.r.teamSize === args.teamSize))
                || (b.n - a.n));
            const playerId = makeId();
            const token = makeToken();
            const best = candidates[0];
            if (best) {
                const inRoom = active.filter((pl) => pl.roomCode === best.r.code);
                const alpha = inRoom.filter((pl) => pl.team === "alpha").length;
                const bravo = inRoom.length - alpha;
                const team = alpha >= best.r.teamSize ? "bravo" : bravo >= best.r.teamSize ? "alpha" : alpha <= bravo ? "alpha" : "bravo";
                await db.insert(schema.players).values({
                    id: playerId, token, roomCode: best.r.code, name: identity.name, team,
                    agent: args.agent, character: args.agent.toLowerCase(), skin: args.skin,
                    accountId: identity.accountId,
                    x: team === "alpha" ? -26 : 26, y: 0, z: (inRoom.length % 5 - 2) * 3,
                    yaw: team === "alpha" ? -Math.PI / 2 : Math.PI / 2,
                    lastSeen: now, joinedAt: now,
                });
                return { ok: true, error: null, errorCode: "", map: best.r.map, code: best.r.code, playerId, token, team, teamSize: best.r.teamSize, targetKills: best.r.targetKills, matchMinutes: best.r.matchMinutes, weaponsPreset: best.r.weaponsPreset };
            }
            let code = makeCode();
            for (let i = 0; i < 8; i++) {
                const existing = await db.select().from(schema.rooms).where(eq(schema.rooms.code, code));
                if (existing.length === 0)
                    break;
                code = makeCode();
            }
            await db.batch([
                db.insert(schema.rooms).values({ code, hostName: identity.name, teamSize: args.teamSize, map: args.map, targetKills: 20, matchMinutes: 5, weaponsPreset: "all", kind: "quick" }),
                db.insert(schema.players).values({
                    id: playerId, token, roomCode: code, name: identity.name, team: "alpha",
                    agent: args.agent, character: args.agent.toLowerCase(), skin: args.skin,
                    accountId: identity.accountId,
                    x: -26, y: 0, z: 0, yaw: -Math.PI / 2, lastSeen: now, joinedAt: now,
                }),
            ]);
            return { ok: true, error: null, errorCode: "", map: args.map, code, playerId, token, team: "alpha", teamSize: args.teamSize, targetKills: 20, matchMinutes: 5, weaponsPreset: "all" };
        },
    }),
    rejoinMatch: defineAction({
        description: "Rejoins an online match after a disconnect using the stored player id and token (30 minute window).",
        request: z.object({
            code: z.string().regex(/^[A-Z0-9]{5}$/),
            playerId: z.string().min(1).max(64),
            token: z.string().min(1).max(128),
        }),
        response: joinResponse,
        async handler(ctx, args) {
            const db = ctx.db();
            const fail = (errorCode) => ({
                ok: false, error: errorCode, errorCode, map: "dustyard", code: args.code,
                playerId: "", token: "", team: "alpha", teamSize: 3,
                targetKills: 20, matchMinutes: 5, weaponsPreset: "all",
            });
            const room = await db.select().from(schema.rooms).where(eq(schema.rooms.code, args.code));
            if (!room[0])
                return fail("errRoomNotFound");
            const rows = await db.select().from(schema.players)
                .where(and(eq(schema.players.id, args.playerId), eq(schema.players.roomCode, args.code)));
            const me = rows[0];
            if (!me || me.token !== args.token)
                return fail("errSession");
            if (Date.now() - me.lastSeen > 30 * 60_000)
                return fail("errRoomNotFound");
            if (me.accountId) {
                const acc = await db.select().from(schema.accounts)
                    .where(eq(schema.accounts.id, me.accountId));
                if (acc[0] && acc[0].bannedUntil > Date.now())
                    return fail("errBanned");
            }
            await db.update(schema.players).set({ lastSeen: Date.now() })
                .where(eq(schema.players.id, me.id));
            return {
                ok: true, error: null, errorCode: "", map: room[0].map, code: args.code,
                playerId: me.id, token: me.token, team: me.team, teamSize: room[0].teamSize,
                targetKills: room[0].targetKills, matchMinutes: room[0].matchMinutes,
                weaponsPreset: room[0].weaponsPreset,
            };
        },
    }),
    claimDaily: defineAction({
        description: "Claims the daily login reward with streak bonus (once per UTC day, server-checked).",
        request: z.object({ token: z.string().min(1).max(128) }),
        response: z.object({ ok: z.boolean(), coinsEarned: z.number(), streak: z.number(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, coinsEarned: 0, streak: 0, profile: "{}" };
            const today = todayKey();
            const lastDay = account.lastDaily ? new Date(account.lastDaily).toISOString().slice(0, 10) : "";
            if (lastDay === today) {
                return { ok: false, coinsEarned: 0, streak: account.dailyStreak, profile: profileJson(account) };
            }
            const yesterday = new Date(Date.now() - 24 * 3600_000).toISOString().slice(0, 10);
            const streak = lastDay === yesterday ? Math.min(7, account.dailyStreak + 1) : 1;
            const coinsEarned = 100 + streak * 50;
            const db = ctx.db();
            const patch = {
                coins: account.coins + coinsEarned,
                dailyStreak: streak, lastDaily: Date.now(),
            };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, coinsEarned, streak, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    spinWheel: defineAction({
        description: "Free daily spin wheel with a server-rolled coin prize (once per UTC day).",
        request: z.object({ token: z.string().min(1).max(128) }),
        response: z.object({ ok: z.boolean(), coinsEarned: z.number(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, coinsEarned: 0, profile: "{}" };
            const lastDay = account.lastSpin ? new Date(account.lastSpin).toISOString().slice(0, 10) : "";
            if (lastDay === todayKey())
                return { ok: false, coinsEarned: 0, profile: profileJson(account) };
            const prizes = [50, 100, 100, 150, 200, 300, 500, 1000];
            const coinsEarned = prizes[Math.floor(Math.random() * prizes.length)] ?? 50;
            const db = ctx.db();
            const patch = { coins: account.coins + coinsEarned, lastSpin: Date.now() };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, coinsEarned, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    luckyDraw: defineAction({
        description: "Weekly lucky draw: server-rolled prize, once per week per player.",
        request: z.object({ token: z.string().min(1).max(128) }),
        response: z.object({ ok: z.boolean(), coinsEarned: z.number(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, coinsEarned: 0, profile: "{}" };
            if (account.lastDraw && weekKey(account.lastDraw) === weekKey()) {
                return { ok: false, coinsEarned: 0, profile: profileJson(account) };
            }
            const roll = Math.random();
            const coinsEarned = roll < 0.5 ? 100 : roll < 0.8 ? 300 : roll < 0.95 ? 750 : 2000;
            const db = ctx.db();
            const patch = { coins: account.coins + coinsEarned, lastDraw: Date.now() };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, coinsEarned, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    shopBuy: defineAction({
        description: "Buys a shop item (skin, character, emote, title, banner, avatar or Premium Battle Pass) with coins; price and daily-deal discount are server-decided.",
        request: z.object({
            token: z.string().min(1).max(128),
            item: z.string().min(3).max(40).regex(/^[a-z]+(:[a-z]+)?$/),
        }),
        response: z.object({ ok: z.boolean(), price: z.number(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, price: 0, profile: "{}" };
            const base = SHOP_CATALOG[args.item];
            if (base === undefined)
                return { ok: false, price: 0, profile: profileJson(account) };
            // Daily deal: one deterministic item per day at 30% off.
            const items = Object.keys(SHOP_CATALOG);
            const dayNum = Math.floor(Date.now() / (24 * 3600_000));
            const dealItem = items[dayNum % items.length];
            const price = args.item === dealItem ? Math.round(base * 0.7) : base;
            const unlocked = safeParseArray(account.unlocked);
            if (args.item === "bppremium") {
                if (account.bpPremium === 1 || account.coins < price) {
                    return { ok: false, price, profile: profileJson(account) };
                }
                // Grant premium rewards already earned by level.
                const level = Math.floor(account.bpXp / 500) + 1;
                for (const r of BP_PREMIUM_REWARDS) {
                    if (level >= r.level && !unlocked.includes(r.unlock))
                        unlocked.push(r.unlock);
                }
                const db = ctx.db();
                const patch = { coins: account.coins - price, bpPremium: 1, unlocked: JSON.stringify(unlocked) };
                await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
                return { ok: true, price, profile: profileJson({ ...account, ...patch }) };
            }
            if (unlocked.includes(args.item) || account.coins < price) {
                return { ok: false, price, profile: profileJson(account) };
            }
            unlocked.push(args.item);
            const db = ctx.db();
            const patch = { coins: account.coins - price, unlocked: JSON.stringify(unlocked) };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, price, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    sendGift: defineAction({
        description: "Sends coins or an unlockable item as a gift to another registered player; sender balance is checked and deducted server-side.",
        request: z.object({
            token: z.string().min(1).max(128),
            username: z.string().trim().min(3).max(16).regex(/^[A-Za-z0-9_]+$/),
            kind: z.enum(["coins", "item"]),
            amount: z.number().int().min(0).max(5000).default(0),
            item: z.string().max(40).default(""),
        }),
        response: z.object({ ok: z.boolean(), errorCode: z.string(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, errorCode: "errSession", profile: "{}" };
            const db = ctx.db();
            const targets = await db.select().from(schema.accounts)
                .where(eq(schema.accounts.username, args.username.toLowerCase()));
            const target = targets[0];
            if (!target)
                return { ok: false, errorCode: "errNoPlayer", profile: profileJson(account) };
            if (target.id === account.id)
                return { ok: false, errorCode: "errSelfFriend", profile: profileJson(account) };
            // Rate limit: max 10 gifts per day.
            const recent = await db.select().from(schema.gifts)
                .where(and(eq(schema.gifts.fromName, account.displayName), gt(schema.gifts.createdAt, Date.now() - 24 * 3600_000)));
            if (recent.length >= 10)
                return { ok: false, errorCode: "errGeneric", profile: profileJson(account) };
            let cost = 0;
            if (args.kind === "coins") {
                if (args.amount < 50)
                    return { ok: false, errorCode: "errGeneric", profile: profileJson(account) };
                cost = args.amount;
            }
            else {
                const price = SHOP_CATALOG[args.item];
                if (price === undefined || args.item === "bppremium") {
                    return { ok: false, errorCode: "errGeneric", profile: profileJson(account) };
                }
                cost = price;
                if (safeParseArray(target.unlocked).includes(args.item)) {
                    return { ok: false, errorCode: "errGeneric", profile: profileJson(account) };
                }
            }
            if (account.coins < cost)
                return { ok: false, errorCode: "errGeneric", profile: profileJson(account) };
            const targetUnlocked = safeParseArray(target.unlocked);
            if (args.kind === "item")
                targetUnlocked.push(args.item);
            await db.batch([
                db.update(schema.accounts).set({ coins: account.coins - cost })
                    .where(eq(schema.accounts.id, account.id)),
                db.update(schema.accounts).set({
                    coins: target.coins + (args.kind === "coins" ? args.amount : 0),
                    unlocked: JSON.stringify(targetUnlocked),
                }).where(eq(schema.accounts.id, target.id)),
                db.insert(schema.gifts).values({
                    id: makeId(), fromName: account.displayName, toName: target.displayName,
                    kind: args.kind, amount: args.kind === "coins" ? args.amount : cost,
                    item: args.kind === "item" ? args.item : "", createdAt: Date.now(),
                }),
            ]);
            return { ok: true, errorCode: "", profile: profileJson({ ...account, coins: account.coins - cost }) };
        },
    }),
    saveProfileStyle: defineAction({
        description: "Saves the player's avatar, banner and title; premium styles must be unlocked first (checked server-side).",
        request: z.object({
            token: z.string().min(1).max(128),
            avatar: z.string().min(1).max(8),
            banner: z.string().min(1).max(16),
            title: z.string().max(40),
        }),
        response: z.object({ ok: z.boolean(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, profile: "{}" };
            const unlocked = safeParseArray(account.unlocked);
            const avatarOk = FREE_AVATARS.includes(args.avatar)
                || Object.entries(AVATAR_EMOJI).some(([k, v]) => v === args.avatar && unlocked.includes(k));
            const bannerOk = FREE_BANNERS.includes(args.banner) || unlocked.includes(`banner:${args.banner}`);
            const titleOk = args.title === ""
                || Object.entries(TITLES).some(([k, v]) => v === args.title && unlocked.includes(k));
            if (!avatarOk || !bannerOk || !titleOk)
                return { ok: false, profile: profileJson(account) };
            const db = ctx.db();
            const patch = { avatar: args.avatar, banner: args.banner, title: args.title };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    weeklyEvent: defineAction({
        description: "Returns this week's event, next week's event, and the live tournament prize pool.",
        request: z.object({}),
        response: z.object({
            eventId: z.string(), icon: z.string(), name: z.string(), desc: z.string(),
            nextName: z.string(), nextIcon: z.string(), prizePool: z.number(), entrants: z.number(),
        }),
        async handler(ctx) {
            const db = ctx.db();
            const ev = weeklyEvent();
            const next = weeklyEvent(Date.now() + 7 * 24 * 3600_000);
            const all = await db.select().from(schema.accounts).limit(1000);
            const entrants = all.filter((a) => a.tourEntered === weekKey()).length;
            return {
                eventId: ev.id, icon: ev.icon, name: ev.name, desc: ev.desc,
                nextName: next.name, nextIcon: next.icon,
                prizePool: 1000 + entrants * 100, entrants,
            };
        },
    }),
    tournamentEnter: defineAction({
        description: "Enters this week's live tournament for 100 coins; entry fees build the prize pool.",
        request: z.object({ token: z.string().min(1).max(128) }),
        response: z.object({ ok: z.boolean(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, profile: "{}" };
            if (account.tourEntered === weekKey() || account.coins < 100) {
                return { ok: false, profile: profileJson(account) };
            }
            const db = ctx.db();
            const patch = { coins: account.coins - 100, tourEntered: weekKey() };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    tournamentClaim: defineAction({
        description: "Claims the weekly tournament champion prize after 3 tournament wins this week (server-counted).",
        request: z.object({ token: z.string().min(1).max(128) }),
        response: z.object({ ok: z.boolean(), coinsEarned: z.number(), profile: z.string() }),
        async handler(ctx, args) {
            const account = await accountFromToken(ctx, args.token);
            if (!account)
                return { ok: false, coinsEarned: 0, profile: "{}" };
            const wk = weekKey();
            if (account.tourEntered !== wk || account.tourClaimed === wk
                || account.tourWeek !== wk || account.tourWins < 3) {
                return { ok: false, coinsEarned: 0, profile: profileJson(account) };
            }
            const db = ctx.db();
            const all = await db.select().from(schema.accounts).limit(1000);
            const entrants = all.filter((a) => a.tourEntered === wk).length;
            const coinsEarned = 1000 + entrants * 100;
            const patch = { coins: account.coins + coinsEarned, tourClaimed: wk };
            await db.update(schema.accounts).set(patch).where(eq(schema.accounts.id, account.id));
            return { ok: true, coinsEarned, profile: profileJson({ ...account, ...patch }) };
        },
    }),
    leaveRoom: defineAction({
        description: "Removes the caller from their online room.",
        request: z.object({ playerId: z.string().min(1).max(64), token: z.string().min(1).max(128) }),
        response: z.object({ ok: z.boolean() }),
        async handler(ctx, args) {
            const db = ctx.db();
            await db.delete(schema.players).where(and(eq(schema.players.id, args.playerId), eq(schema.players.token, args.token)));
            return { ok: true };
        },
    }),
};
