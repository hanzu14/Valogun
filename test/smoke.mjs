// VALOGUN smoke test: boots the server and checks the main flows.
// Run: npm test
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const PORT = 3199;
const BASE = `http://localhost:${PORT}`;
const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), "valogun-test-"));
const server = spawn(process.execPath, ["server/server.mjs"], {
  env: { ...process.env, PORT: String(PORT), DATA_DIR: dataDir },
  stdio: ["ignore", "pipe", "pipe"],
});
let failed = 0;
const check = (name, cond, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? " — " + extra : ""}`);
  if (!cond) failed++;
};
async function act(action, args = {}) {
  const r = await fetch(`${BASE}/actions`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ action, args }),
  });
  return { status: r.status, body: await r.json() };
}
try {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(`${BASE}/health`)).ok) break; } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  const home = await (await fetch(`${BASE}/`)).text();
  check("game page serves at /", home.includes("VALOGUN"));
  check("health endpoint", (await (await fetch(`${BASE}/health`)).json()).ok === true);

  const reg = await act("register", { username: "AliTest", password: "secret123" });
  check("register", reg.body.data?.ok === true && !!reg.body.data.token);
  const token = reg.body.data.token;
  const dup = await act("register", { username: "AliTest", password: "secret123" });
  check("duplicate username rejected", dup.body.data?.ok === false);
  const bad = await act("login", { username: "AliTest", password: "wrongpass" });
  check("wrong password rejected", bad.body.data?.ok === false);
  const login = await act("login", { username: "AliTest", password: "secret123" });
  check("login", login.body.data?.ok === true);
  const me = await act("me", { token: login.body.data.token });
  check("session token works (me)", me.body.data?.ok === true && me.body.data.displayName === "AliTest");

  const room = await act("createRoom", { name: "AliTest", sessionToken: login.body.data.token, teamSize: 3, map: "dustyard" });
  check("create online room", room.body.data?.ok === true && room.body.data.code.length === 5, room.body.data?.code);
  const code = room.body.data.code;
  const join = await act("joinRoom", { code, name: "GuestHero" });
  check("guest joins room by code", join.body.data?.ok === true && join.body.data.team === "bravo");
  const guestSteal = await act("joinRoom", { code, name: "AliTest" });
  check("guest cannot steal registered name", guestSteal.body.data?.ok === false);

  const syncArgs = (p, x) => ({ code, playerId: p.playerId, token: p.token, x, y: 0, z: 0, yaw: 0, pitch: 0, firingSeq: 0, weapon: "rifle" });
  const s1 = await act("sync", syncArgs(room.body.data, -20));
  const s2 = await act("sync", syncArgs(join.body.data, 20));
  check("sync returns both players", s2.body.data?.ok === true && s2.body.data.players.length === 2);
  const badSync = await act("sync", { ...syncArgs(join.body.data, 20), token: "faketoken123" });
  check("sync with fake token rejected", badSync.body.data?.ok === false);
  const hit = await act("reportHit", { code, shooterId: room.body.data.playerId, token: room.body.data.token, targetId: join.body.data.playerId, damage: 30, weapon: "rifle" });
  check("reportHit applies damage", hit.body.data?.ok === true && hit.body.data.targetHealth === 70);
  const rooms = await act("listRooms");
  check("listRooms shows the room", rooms.body.data?.rooms?.some((r) => r.code === code));
  const board = await act("leaderboard");
  check("leaderboard works", Array.isArray(board.body.data?.players));
  const daily = await act("claimDaily", { token: login.body.data.token });
  check("claimDaily works", daily.body.data?.ok === true);
  const unknown = await act("nopeAction");
  check("unknown action = 404", unknown.status === 404);
  const invalid = await act("register", { username: "x!", password: "secret123" });
  check("invalid input = 400", invalid.status === 400);
  await new Promise((r) => setTimeout(r, 700)); // let the DB flush to disk
  check("password never stored in plain text",
    !fs.readFileSync(path.join(dataDir, "db.json"), "utf8").includes("secret123"));
} finally {
  server.kill("SIGTERM");
  await new Promise((r) => setTimeout(r, 300));
  fs.rmSync(dataDir, { recursive: true, force: true });
}
console.log(failed ? `\n${failed} test(s) FAILED` : "\nAll VALOGUN smoke tests passed ✅");
process.exit(failed ? 1 : 0);
