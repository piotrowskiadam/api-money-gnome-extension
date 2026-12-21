<h1 align="center">API Money</h1>
<p align="center"><strong>Keep an eye on your API balances without leaving the GNOME desktop.</strong></p>

<p align="center">
  <a href="https://github.com/piotrowskiadam/api-money-gnome-extension/releases/latest">
    <img src="https://img.shields.io/github/v/release/piotrowskiadam/api-money-gnome-extension?style=flat-square&color=3b82f6" alt="Latest release">
  </a>
  <img src="https://img.shields.io/badge/GNOME_Shell-46--51-4A86CF?style=flat-square&logo=gnome&logoColor=white" alt="GNOME Shell 46-51">
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript">
  <img src="https://img.shields.io/badge/GTK4_%2F_Libadwaita-Prefs-4A86CF?style=flat-square&logo=gtk&logoColor=white" alt="GTK4 / Libadwaita">
  <img src="https://img.shields.io/badge/GNOME_Keyring-libsecret-22c55e?style=flat-square&logo=gnubash&logoColor=white" alt="GNOME Keyring">
  <img src="https://img.shields.io/badge/Vitest-Tested-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest">
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-a855f7?style=flat-square" alt="MIT License">
  </a>
</p>

<p align="center">
  <a href="https://github.com/piotrowskiadam/api-money-gnome-extension/releases/latest"><strong>Download</strong></a>
  &nbsp;·&nbsp;
  <a href="https://github.com/piotrowskiadam/api-money-gnome-extension/issues">Report an issue</a>
  &nbsp;·&nbsp;
  <a href="#supported-providers">Supported providers</a>
  &nbsp;·&nbsp;
  <a href="LICENSE">MIT license</a>
</p>

<p align="center">
  <a href="https://ko-fi.com/B5Z022ZL32">
    <img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" alt="Support me on Ko-fi" height="36">
  </a>
</p>

---

**API Money** is a GNOME Shell extension (GNOME 46–51) that tracks remaining balances, credits, tokens, and monthly spend across your AI and developer APIs — in a **top bar dropdown**, a **draggable desktop widget**, or **both simultaneously**. Everything runs locally on your machine with credentials stored encrypted in **GNOME Keyring**.

## Screenshots

<p align="center">
  <img src="docs/screenshots/topbar-dropdown.png" alt="API Money Topbar Dropdown" height="420">&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/screenshots/desktop-widget.png" alt="API Money Desktop Widget" height="420">
</p>

<p align="center"><em>Amounts blurred in screenshots for privacy.</em></p>

## Highlights

- **Dual display modes** — enable the **Topbar Dropdown**, the **Desktop Widget**, or **both at the same time**.
- **Pinned topbar balance** — optionally display one chosen account's balance right on the GNOME top panel (full `$12.92` or compact `$13`), or keep it icon-only.
- **Customizable desktop widget** — pinned to the wallpaper across workspaces, freely draggable across multi-monitor setups, with **size scaling (75–200%)**, **frameless mode**, hideable header bar, corner radius, background opacity, position lock, and a right-click context menu.
- **Multiple accounts per provider** — add personal and work keys for the same service, reorder them (`↑` / `↓`), and toggle accounts **on/off** without deleting credentials.
- **Click to top up** — clicking any provider row opens its billing/credits dashboard in your default browser.
- **Flexible refresh & offline cache** — choose periodic background auto-refresh (configurable interval) or manual-only (`Refresh now`), backed by local cached balances when offline.
- **Low-balance alerts** — configurable warning and critical thresholds per account with color highlights and optional GNOME desktop notifications.
- **Secure by design** — API keys and passwords are stored encrypted in **GNOME Keyring (`libsecret`)**; GSettings (`dconf`) only holds non-secret preferences.

## Supported Providers

| Provider | Metric | Auth | Endpoint |
| --- | --- | --- | --- |
| **OpenRouter** | Remaining USD balance (`total_credits - total_usage`, falls back to key `limit_remaining`) | Management Key or Inference Key | `GET /api/v1/credits` (fallback `/api/v1/key`) |
| **DataForSEO** | Remaining USD balance (zero-cost endpoint) | HTTP Basic Auth (Login + API Password) | `GET /v3/appendix/user_data` |
| **OpenAI** | Current UTC month spend (USD) | Organization Admin Key (`sk-admin-...`) | `GET /v1/organization/costs` |
| **Anthropic** | Current UTC month spend (USD) | Organization Admin Key (`sk-ant-admin...`) | `GET /v1/organizations/cost_report` |
| **Firecrawl** | Remaining credits (`Credits left`) | API Key (`fc-...`) | `GET /v2/team/credit-usage` |
| **Jina.ai** | Remaining token pool (`Tokens left`) | API Key (`jina_...`) | `POST billing.jina.ai/api/v1/api_keys/lookup` |

## Installation

### Option 1: Prebuilt Release (no Node.js required)

Download `api-money@piotrowskiadam.github.io.shell-extension.zip` from the [latest release](https://github.com/piotrowskiadam/api-money-gnome-extension/releases/latest) and run:

```bash
gnome-extensions install --force api-money@piotrowskiadam.github.io.shell-extension.zip
```

On **Wayland**, log out and log back in once so GNOME Shell discovers the newly installed extension, then enable it and open Preferences:

```bash
gnome-extensions enable api-money@piotrowskiadam.github.io
gnome-extensions prefs api-money@piotrowskiadam.github.io
```

### Option 2: Build from Source

Requires **GNOME Shell 46–51**, **Node.js 20+**, and `glib-compile-schemas`:

```bash
git clone https://github.com/piotrowskiadam/api-money-gnome-extension.git
cd api-money-gnome-extension
npm install
npm run install:local
```

## Tech Stack & Architecture

- **TypeScript + esbuild** — strict TypeScript bundled to unminified GJS ESM (`dist/extension.js`, `dist/prefs.js`)
- **GNOME Shell / GJS** — `St`, `Clutter`, `Soup 3.0`, `Secret 1` (`libsecret`), `Gio`, `GLib`
- **GTK4 + Libadwaita** — native Preferences window (`Accounts`, `Widget`, `Topbar & Sync`)
- **Vitest** — unit tests for all pure domain logic in `src/core/` (providers, formatting, alerts, cache)

```bash
npm run typecheck      # Strict TypeScript check
npm test               # Run Vitest unit tests
npm run build          # Bundle dist/extension.js & dist/prefs.js + compile GSettings schema
npm run install:local  # Build and install to ~/.local/share/gnome-shell/extensions/
npm run pack           # Create distributable .shell-extension.zip archive (EGO-ready)
```

### Adding a new provider

1. Create a `ProviderDefinition` in `src/core/providers/<provider>.ts`.
2. Add its domain favicon to `icons/<provider>.png`.
3. Register it in `src/core/providers/registry.ts` and add unit tests in `tests/`.

## Support API Money

If API Money is useful in your daily workflow, you can support its development on [Ko-fi](https://ko-fi.com/B5Z022ZL32). Practical feedback, provider requests, and bug reports are welcome through [GitHub Issues](https://github.com/piotrowskiadam/api-money-gnome-extension/issues).
