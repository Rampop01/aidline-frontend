# Theme tokens

Colours, fonts and dark mode live in [`src/app/globals.css`](../src/app/globals.css). Values are described in [DESIGN.md](../DESIGN.md). This file lists every token with both theme values and its Tailwind name.

## Colour tokens

Custom properties are defined on `:root` and remapped in `@theme inline` to Tailwind colour names (`--color-<name>` → `bg-<name>`, `text-<name>`, `border-<name>`, and so on).

| CSS variable     | Light     | Dark      | Tailwind name  | Use                           |
| ---------------- | --------- | --------- | -------------- | ----------------------------- |
| `--paper`        | `#F6F1E7` | `#14130F` | `paper`        | Page background               |
| `--paper-raised` | `#FBF8F1` | `#1C1B16` | `paper-raised` | Panels, cards                 |
| `--paper-sunk`   | `#EDE5D6` | `#0E0D0A` | `paper-sunk`   | Insets, input backgrounds     |
| `--ink`          | `#1B1A17` | `#F1EBDD` | `ink`          | Primary text, primary buttons |
| `--ink-soft`     | `#4A463F` | `#C9C1B0` | `ink-soft`     | Body copy                     |
| `--ink-muted`    | `#7A7468` | `#8F8878` | `ink-muted`    | Captions, metadata            |
| `--rule`         | `#D9CFBD` | `#2E2C25` | `rule`         | Hairlines and borders         |
| `--relief`       | `#C4471D` | `#E2653A` | `relief`       | Emergency campaigns           |
| `--relief-wash`  | `#F6DED2` | `#3A1F14` | `relief-wash`  | Emergency backgrounds         |
| `--climate`      | `#1F5C3F` | `#5FA57F` | `climate`      | Climate campaigns             |
| `--climate-wash` | `#DCE8DF` | `#16291F` | `climate-wash` | Climate backgrounds           |
| `--danger`       | `#9F1D1D` | `#E26D6D` | `danger`       | Errors only                   |

`color-scheme` is set to `light` or `dark` so form controls and scrollbars follow the active theme.

## Font tokens

| CSS variable   | Tailwind name | Stack                                  |
| -------------- | ------------- | -------------------------------------- |
| `--font-serif` | `font-serif`  | Newsreader, Georgia, serif             |
| `--font-sans`  | `font-sans`   | IBM Plex Sans, system-ui, sans-serif   |
| `--font-mono`  | `font-mono`   | IBM Plex Mono, ui-monospace, monospace |

## Radius

| CSS variable  | Tailwind name | Value |
| ------------- | ------------- | ----- |
| `--radius-xs` | `rounded-xs`  | `2px` |

## Theme toggle

[`src/components/layout/ThemeToggle.tsx`](../src/components/layout/ThemeToggle.tsx) switches themes at runtime:

1. If `document.documentElement` already has `data-theme`, that value (`light` or `dark`) is used.
2. Otherwise the system preference `prefers-color-scheme: dark` decides.
3. Clicking the toggle sets `data-theme` on `<html>` and writes the choice to `localStorage` under the theme storage key.
4. Other tabs pick the change up through the `storage` event. System preference changes are followed only when no explicit `data-theme` is set.

`globals.css` applies the dark token set when `:root[data-theme='dark']` is set, and also under `@media (prefers-color-scheme: dark)` when `data-theme` is absent (`:root:not([data-theme])`).

## Wallet modal

The wallet menu in [`src/components/wallet/WalletButton.tsx`](../src/components/wallet/WalletButton.tsx) is themed with the same tokens as the rest of the app. It does not define its own palette:

- Panel surface: `bg-paper-raised`, framed with `border-ink` (menu) or `border-rule` (inline notices)
- Text: `text-ink` for primary lines and addresses, `text-ink-muted` for labels
- Menu item hover: `bg-paper-sunk`
- Status dot: `bg-climate`
- Connection errors: `text-danger`

Because those classes resolve to the CSS variables above, the wallet modal follows light and dark mode automatically (explicit `data-theme` or system preference). No extra dark styles are required.

## Motion

`prefers-reduced-motion: reduce` disables animation and transition in `globals.css`, including loading skeletons that use `animate-pulse`.
