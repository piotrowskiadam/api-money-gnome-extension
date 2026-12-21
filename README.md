# API Money — GNOME Shell Extension

Track remaining balances, credits, tokens, and monthly API spend across your AI and developer services directly from the **GNOME top bar dropdown** and/or a **draggable desktop widget**.

<p align="center">
  <a href="https://ko-fi.com/B5Z022ZL32">
    <img src="https://storage.ko-fi.com/cdn/brandasset/v2/support_me_on_kofi_blue.png" alt="Support me on Ko-fi" height="36">
  </a>
</p>

## Screenshots

<p align="center">
  <img src="docs/screenshots/topbar-dropdown.png" alt="API Money Topbar Dropdown" height="420">&nbsp;&nbsp;&nbsp;&nbsp;
  <img src="docs/screenshots/desktop-widget.png" alt="API Money Desktop Widget" height="420">
</p>

*(Amounts blurred in screenshots for privacy.)*

## Supported Providers

| Provider | Metric | Auth | Endpoint |
| --- | --- | --- | --- |
| **OpenRouter** | Remaining USD balance (`total_credits - total_usage`, falls back to key `limit_remaining`) | Management Key or Inference Key | `GET /api/v1/credits` (fallback `/api/v1/key`) |
| **DataForSEO** | Remaining USD balance (zero-cost endpoint) | HTTP Basic Auth (Login + API Password) | `GET /v3/appendix/user_data` |
| **OpenAI** | Current UTC month spend (USD) | Organization Admin Key (`sk-admin-...`) | `GET /v1/organization/costs` |
| **Anthropic** | Current UTC month spend (USD) | Organization Admin Key (`sk-ant-admin...`) | `GET /v1/organizations/cost_report` |
| **Firecrawl** | Remaining credits (`cr`) | API Key (`fc-...`) | `GET /v2/team/credit-usage` |
| **Jina.ai** | Remaining token pool (`tok`) | API Key (`jina_...`) | `POST billing.jina.ai/api/v1/api_keys/lookup` |

## Features

- **Dual display modes** — use the **Topbar Dropdown**, the **Desktop Widget**, or **both at the same time**.
- **Pinned topbar account** — optionally display one chosen account's balance right on the GNOME top panel (full `$12.92` or compact `$13`), or keep it icon-only.
- **Customizable desktop widget** — pinned to the wallpaper across workspaces, freely draggable across multi-monitor setups, with **size scaling (75–200%)**, **frameless mode**, hideable header bar, corner radius, background opacity, position lock, and right-click context menu.
- **Multiple accounts per provider** — add personal and work keys for the same service, reorder them (`↑` / `↓`), and toggle accounts **on/off** without deleting credentials.
- **Click to top up** — clicking any provider row opens its billing/credits dashboard in your default browser.
- **Flexible refresh & offline cache** — choose periodic background auto-refresh (configurable interval) or manual-only (`Refresh now`), always backed by local cached balances when offline.
- **Low-balance alerts** — configurable warning and critical thresholds per account with color highlights and optional GNOME desktop notifications.
- **Secure credential storage** — API keys and passwords are stored encrypted in **GNOME Keyring (`libsecret`)**; GSettings (`dconf`) only holds non-secret configuration.

## Requirements

- **GNOME Shell 46 – 51** (tested on GNOME Shell 51.2 / Wayland)
- **Node.js 20+** and `glib-compile-schemas` (to build from source)

## Installation (from source)

```bash
git clone https://github.com/piotrowskiadam/api-money-gnome-extension.git
cd api-money-gnome-extension
npm install
npm run install:local
```

On **Wayland**, log out and log back in once so GNOME Shell discovers the newly installed extension, then enable it and open Preferences:

```bash
gnome-extensions enable api-money@piotrowskiadam.github.io
gnome-extensions prefs api-money@piotrowskiadam.github.io
```

## Development

The codebase separates pure TypeScript domain logic (`src/core/`) from GNOME Shell / GJS adapters (`src/gnome/`):

```bash
npm run typecheck      # Strict TypeScript check
npm test               # Run Vitest unit tests (providers, formatting, alerts, cache)
npm run build          # Bundle dist/extension.js & dist/prefs.js via esbuild + compile GSettings schema
npm run install:local  # Build and install to ~/.local/share/gnome-shell/extensions/
npm run pack           # Create distributable .shell-extension.zip archive
```

### Adding a new provider

1. Create a `ProviderDefinition` in `src/core/providers/<provider>.ts`.
2. Add its favicon to `icons/<provider>.png`.
3. Register it in `src/core/providers/registry.ts` and add unit tests in `tests/`.

## Support

If API Money is useful in your daily workflow, you can support its development on [Ko-fi](https://ko-fi.com/B5Z022ZL32). Feedback, provider requests, and bug reports are welcome through [GitHub Issues](https://github.com/piotrowskiadam/api-money-gnome-extension/issues).
