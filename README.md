# MoonPay Orbit

An unofficial fan-made Chrome extension for the MoonPay prompt competition.
Open the [@moonpay](https://x.com/moonpay) profile on X, press the purple **Launch MoonPay Orbit** button, and play a 60-second 3D orbit game right on top of the profile.

> Unofficial fan project. Not affiliated with or endorsed by MoonPay.

## How to play

- Your purple moon orbits a glass planet on two chrome rings.
- **Click or press Space** to switch rings.
- Collect **BTC, ETH and SOL** coins (+100 each) and dodge **gas-fee meteors**.
- Power-ups introduce MoonPay features:
  - ⚡ **Express Checkout**: speed ×2 for 3 seconds
  - @ **MoonTags**: coin magnet for 5 seconds
  - $ **Stablecoins**: a shield that blocks one gas fee
- It gets harder as you score: more meteors every 1,000 points, meteor showers that cover the screen, and orbits that tilt at random.
- When time is up, add your X username to get a share card and join the global leaderboard.

## Install (2 minutes)

1. Download `moonpay-orbit-extension.zip` from the latest [Release](../../releases) and unzip it.
2. Open `chrome://extensions` in Chrome.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped folder (the one that contains `manifest.json`).
5. Open https://x.com/moonpay and press the purple **Launch MoonPay Orbit** button at the bottom of the screen.
6. Press **Esc** or **✕ Close** to leave the game.

## Is it safe? How to check it yourself

**What it can do** (see `extension/manifest.json`):
- Runs only on `x.com` / `twitter.com`, and only shows anything on `x.com/moonpay`. The script just reads the page address.
- Permission `storage`: remembers your sound settings and passes your share card to X's post window.
- Network: `unavatar.io` (profile pictures) and the leaderboard server `150.109.24.35:8787` (username + score only).

**What it never does:** read your timeline, DMs, cookies or passwords; like, follow, or post for you; load and run code from the internet. Every file is plain, readable code in this repo, and the 3D engine (three.js) and fonts are bundled.

**Verify the download is exactly this source code:**
- Releases are built by GitHub Actions from this repo (`.github/workflows/release.yml`). The build recompiles `extension/game.js` from `source/game-src.js` and fails if they differ.
- Each release ships `SHA256SUMS.txt`. On a Mac: `shasum -a 256 moonpay-orbit-extension.zip` must print the same value.
- Each zip has a signed build provenance attestation from GitHub. Check it with the GitHub CLI:
  `gh attestation verify moonpay-orbit-extension.zip -R ardianreffa/moonpay-orbit`
- Independent malware scan: [VirusTotal report for the v1.0.0 zip](https://www.virustotal.com/gui/file/fa7ac5abceb08e05abe96a828352aa505eff665fa0be5b3b8bb1632b73b048ca) — 0 of 64 security vendors flagged it (SHA-256 fa7ac5ab…b048ca, same as SHA256SUMS.txt).

Build it yourself: `npm install && npm run build`

## Leaderboard server

`server/server.js` is a tiny Node.js server with no dependencies. It stores the best score per username in `scores.json`.

- `GET /top?limit=10` — top scores
- `POST /score` — `{ "u": "username", "s": 2300 }`
- `GET /health`

`server/setup-vps.sh` installs it on an Ubuntu VPS as a systemd service on port 8787.

## Built with

- Claude (Anthropic) for design, code and iteration, prompted in Indonesian by [@ardianreffa](https://x.com/ardianreffa)
- [three.js](https://threejs.org) for the 3D glass planet, rings and coins
- Inter Tight font (SIL Open Font License)
- All sound effects and music are synthesized live with the Web Audio API
