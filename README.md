# VALOGUN

VALOGUN is a browser-based tactical FPS game project. The project description includes online rooms and offline bot play, multiple game modes and maps, character abilities, ranked matches, and weapon customization.

## Tech Stack

- Node.js (18 or newer)
- JavaScript ES modules
- Built-in Node.js modules (the project currently declares no npm dependencies)

## Getting Started

1. Install Node.js 18 or newer.
2. Clone this repository.
3. Open a terminal in the project folder.
4. Start the server:

```bash
npm start
```

The start script runs:

```bash
node server/server.mjs
```

The default local port in `.env.example` is `3000`. The hosting platform may provide its own `PORT` value.

## Environment Configuration

The repository includes `.env.example`. Configure these values in your local environment or hosting dashboard:

| Variable | Purpose | Example |
|---|---|---|
| `PORT` | Port used by the server | `3000` |
| `DATA_DIR` | Directory for account and room data | `./data` |
| `NODE_ENV` | Runtime environment | `production` |

For hosted deployments, use persistent storage for `DATA_DIR` if account and room data must survive redeployments. Do not commit private credentials or real secrets.

## Tests

Run the included smoke test with:

```bash
npm test
```

## Project Structure

- `public/` — browser-facing files and assets
- `server/` — server code and supporting modules
- `source/` — client and server source folders
- `test/` — smoke test

## Deployment Configuration

The repository includes configuration files for Docker, Railway, Render, and Vercel. Review the relevant platform settings before deploying.

## Project Status

This is an actively developed game project. Features, hosting requirements, and compatibility may change as development continues.
