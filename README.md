# VALOGUN — Tactical FPS 🎮

**VALOGUN** aik Valorant-style tactical FPS shooting game hai jo seedha browser mein chalti hai — download/install kuch nahi. Offline bots ke saath khelo, ya online room bana kar code doston ko bhejo aur real players ke saath khelo.

*VALOGUN is a tactical FPS that runs directly in the browser — no download. Play offline against bots, or create an online room, share the code, and play with real players.*

Ye package **proper deploy** ke liye tayar hai: aik hi command se poori game (frontend + online server) chal jati hai, koi npm dependency nahi.

---

## 🚀 Sab se asaan deploy (Railway) — recommended

1. Is zip ko unzip karo. Andar `valogun` folder hai.
2. [github.com](https://github.com) par account banao → **New repository** → name `valogun` rakho → **Create**.
3. Repository page par **uploading an existing file** par click karo aur `valogun` folder ke **andar ki saari files/folders** drag karke upload karo (folder khud nahi, us ke andar ka samaan). **Commit changes** dabao.
   - ⚠️ `data/` folder upload nahi karna (accounts wali file hai, `.gitignore` mein already hai).
4. [railway.app](https://railway.app) par GitHub se login karo → **New Project** → **Deploy from GitHub repo** → `valogun` select karo.
5. Railway khud `Dockerfile` pehchan kar deploy kar dega. 1–2 minute wait karo.
6. Project → **Settings → Networking → Generate Domain** dabao. Tumhe aik public link milega, jaise `valogun-production.up.railway.app` — **yehi tumhari game ki website hai!** Link doston ko bhejo, sab khel sakte hain.
7. **Accounts permanent karne ke liye (zaroor karo):** Railway project mein service par click → **Volumes → Add Volume** → mount path `/app/data` rakho. Is ke baghair har redeploy par accounts/coins reset ho jayenge.

Bas! Har dafa GitHub par naya code push karoge, Railway khud dobara deploy kar dega.

## 🟣 Render par deploy (doosra option)

1. Upar wale step 1–3 se code GitHub par upload karo.
2. [render.com](https://render.com) par GitHub se login → **New → Web Service** → `valogun` repo select karo.
3. Render `render.yaml` khud parh lega (start command: `node server/server.mjs`). **Create Web Service** dabao.
4. Deploy complete hone par `valogun.onrender.com` jaisa link milega.
5. ⚠️ Render ke **free plan par disk nahi milti aur server so jata hai** (pehli dafa khulne mein ~1 minute lag sakta hai), aur accounts restart par reset ho sakte hain. Permanent accounts ke liye paid plan + disk chahiye (`render.yaml` mein comment mein tareeqa likha hai). Isi liye **Railway zyada behtar hai**.

## 🐳 Docker / apna VPS

```bash
docker build -t valogun .
docker run -d -p 3000:3000 -v valogun-data:/app/data --name valogun valogun
```

Phir browser mein `http://<server-ip>:3000` kholo. Apna domain lagana ho to Nginx/Caddy se reverse-proxy kar do aur HTTPS on karo (voice chat ke liye HTTPS zaroori hai).

## 💻 Apne computer par chalana (local test)

Node.js 18+ chahiye ([nodejs.org](https://nodejs.org)).

```bash
cd valogun
npm start
```

Browser mein `http://localhost:3000` kholo. Test chalana ho to:

```bash
npm test
```

Ye khud server boot karke register/login, online room, guest join, sync, hit, leaderboard waghera check karta hai (19 tests).

## 🌐 Apna domain lagana (jaise valogun.gg)

1. Domain khareedo (Namecheap, Cloudflare, GoDaddy waghera se).
2. **Railway:** Settings → Networking → **Custom Domain** → apna domain likho. Railway tumhe aik `CNAME` record dega — wo apne domain ki DNS settings mein laga do. HTTPS certificate khud ban jayega.
3. **Render:** Settings → Custom Domains → domain add karo, wahan diya gaya DNS record laga do.
4. DNS update hone mein kuch minute se kuch ghante lag sakte hain.

## ⚙️ Environment variables

| Variable | Matlab | Default |
|---|---|---|
| `PORT` | Server kis port par chale. Railway/Render khud set karte hain — wahan haath se mat lagao | `3000` |
| `DATA_DIR` | Accounts/rooms ki data file (`db.json`) kahan save ho. Persistent volume par rakho | `./data` |
| `NODE_ENV` | `production` rakho live site par | — |

Example `.env.example` file mein hai. Koi secret/API key nahi chahiye — game bina kisi key ke chalti hai.

## ⚠️ Vercel ke baare mein sach baat

`vercel.json` package mein hai lekin **Vercel par sirf frontend (offline/guest) chalega** — login aur online rooms nahi chalenge, kyunki VALOGUN ke online server ko hamesha chalne wala Node process chahiye jo Vercel nahi deta. Poori game ke liye **Railway ya Render** use karo.

---

## 🎮 Kya kya included hai (Muse wali game se)

Ye package **usi game** ka hai jo Muse mein bani thi — wahi frontend build aur wahi 43 server actions (register/login, rooms, sync, hits, ranked, friends, clans, chat, voice signaling, shop, gifts, tournament, weekly events waghera). Is liye ye sab included hai:

- Register / Login / Guest, login ke baad 20 languages
- Offline bots + Online rooms (code se join), 1v1–4v4 dono modes mein
- Modes: Spike plant/defuse, Deathmatch, Team Deathmatch, Gun Game, Sniper Only, Hide & Seek, Zombie, Battle Royale, Training Range, Tournament, Spectate, Ranked, Quick Match, Custom Room, Party, Clan Wars
- 12 anime characters (girls + boys), har character ki abilities + ultimate, weapon skins + attachments, pet companion
- 5 maps, weather (baarish/barf/din-raat), graphics Low–Ultra, background music + alag weapon sounds
- Coins, Missions, Shop, Battle Pass (Free + Premium), Daily reward, Spin Wheel, Lucky Draw, Achievements, Leaderboard, Friends + Invite, Gifts, Profile photo/banner/title, Chat + Emotes, Voice Chat, Report/Block, Streamer mode, Replays, Weekly events
- Mobile joystick controls + aim assist, bot difficulty Easy–Pro, Tutorial with Skip, FPS/Ping, match rejoin
- Security: passwords PBKDF2-hashed (600k iterations + salt, plain text kabhi save nahi), session token sirf hash mein store, login lockout, guest registered naam nahi le sakta, server-side anti-cheat (teleport/damage/fire-rate checks, auto-ban)

## 🔍 Kya simplified hai (sach baat)

- **Database:** Muse version mein SQLite tha; is package mein data aik JSON file (`data/db.json`) mein save hota hai taake bina dependency ke chale. Chhoti/medium community ke liye theek hai, lekin **sirf aik server instance** chalao (replicas/zyada copies mat lagao, data takra sakta hai). Boht zyada players ho jayen to asal database (Postgres) par shift karna hoga.
- **Online sync:** Muse version ki tarah polling sync hai (near real-time), dedicated game server/WebSocket nahi. Lag tumhare server ki location par depend karega — players ke qareeb wala region select karo.
- **Voice Chat:** WebRTC signaling server mein included hai, lekin isay do asli players/mic ke saath live test nahi kiya gaya. HTTPS zaroori hai (Railway/Render khud dete hain).
- **Source code:** `source/` folder mein original TypeScript source reference ke liye hai; wo Muse ke build system ke baghair dobara build nahi hota. Chalti hui game `public/` mein hai aur server `server/` mein plain JavaScript hai — server tum khud edit kar sakte ho.
- **Free hosting limits:** Free plans par server so sakta hai, disk nahi milti, aur limits badalti rehti hain — plan lene se pehle Railway/Render ki current pricing khud check kar lena.

## 🗂️ Folder structure

```
valogun/
├── public/          ← game (browser mein chalne wali files)
├── server/
│   ├── server.mjs   ← web server (game + API)
│   ├── actions.mjs  ← saari game logic (43 actions)
│   ├── db.mjs       ← JSON database
│   ├── schema.mjs   ← tables/fields
│   └── shim.mjs     ← validation helpers
├── test/smoke.mjs   ← npm test
├── source/          ← original TypeScript source (reference)
├── package.json     ← npm start
├── Dockerfile       ← Docker/Railway deploy
├── railway.json     ← Railway config
├── render.yaml      ← Render config
├── vercel.json      ← Vercel (sirf frontend preview)
└── .env.example     ← environment variables
```

## 🛠️ Masla ho to

- **Site khulti hai lekin login/online nahi chalta:** Server nahi chal raha ya sirf frontend deploy hua hai (Vercel). Railway/Render par poora package deploy karo aur `/health` khol kar check karo — `{"ok":true}` aana chahiye.
- **Accounts reset ho gaye:** Persistent volume/disk nahi laga. Railway par `/app/data` volume lagao (upar step 7).
- **Dost join nahi kar pa raha:** Room code sahi likha hai? Host ka match chal raha hai? Dono aik hi website link par hain?
- **Voice chat nahi chalti:** HTTPS link use karo aur browser ko mic permission do.
- **Port error:** `PORT` environment variable host khud deta hai; local par 3000 busy ho to `PORT=4000 npm start` chalao.

---

*VALOGUN — apni game, apni website. Deploy karo aur doston ko link bhejo! 🔥*
