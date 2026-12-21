# GRASS & RESIN Wallet

Self-custody **XRPL mainnet** wallet for GRASS, RESIN, RLUSD and XRP.

- Generate or import a wallet, seed QR codes, send and receive
- Swap and earn on every AMM pool (GRASS, RESIN, RLUSD, XRP pairs)
- Trust lines: add or remove from every asset
- NFTs: view, send and receive
- Airdropper (bulk send)
- Portfolio across all connected wallets, with charts and token details
- **Trading Bot**: triangular arbitrage and mean reversion across every AMM pair, with a paper mode and a full activity log. The bot adds no fee of its own; you only pay the XRPL network fee and each pool's trading fee.

Keys never leave your device: transactions are signed locally with `xrpl.js`. The seed is stored in the app's local storage on this device.

## Install

### Windows, macOS, Linux (desktop app)
Download the installer from the [Releases](../../releases) page:

| OS | File |
|----|------|
| Windows | `.exe` installer or portable `.exe` |
| macOS (Apple Silicon and Intel) | `.dmg` |
| Linux | `.AppImage` |

Installers are built by GitHub Actions when a version tag is pushed (`git tag v1.0.0 && git push --tags`).

### Run from source
```bash
npm install
npm start          # desktop app
npm run web        # or serve the web version at http://localhost:8080
```

### Build an installer yourself
```bash
npm run dist:win     # on Windows
npm run dist:mac     # on macOS
npm run dist:linux   # on Linux
```
Output goes to `dist/`.

### Web version
Every push to `main` that changes `app/` is deployed to GitHub Pages (enable it once in *Settings → Pages → Source: GitHub Actions*).

## Layout
- `app/` the wallet (static HTML and JavaScript, no build step)
- `electron/` the desktop wrapper used for the Windows, macOS and Linux installers
- `.github/workflows/` installer builds and web deployment

## Safety
Trading is risky and Live mode sends real transactions without further prompts. Back up your seed, keep only funds you can afford to lose, and start the bot in Paper mode.
