# Embed guide

Partners can embed a compact donation widget on their own site. This page is the full reference for that widget.

## Snippet

```html
<iframe
  src="https://aidline.org/embed/campaigns/1"
  width="380"
  height="460"
  style="border: 0; overflow: hidden;"
  title="Donate to Aidline Campaign"
  loading="lazy"
></iframe>
```

Replace `1` with the campaign id. The short form `https://aidline.org/embed/{id}` works too.

## Sizing

|                   |                                      |
| ----------------- | ------------------------------------ |
| Recommended width | `360px`–`400px` (snippet uses `380`) |
| Minimum height    | `440px` (snippet uses `460`)         |
| Border            | none (`border: 0`)                   |

The widget is a single column. Do not squeeze it below 360px: the donate form and wallet controls wrap at that width.

## What the widget loads

- The campaign record from the Aidline API (title, organiser or location, kind, goal, raised, status).
- Its own HTML, CSS and JS bundles from Aidline. There is no third-party analytics in the embed route.
- When the donor connects a wallet or signs a transaction, the wallet extension and the Stellar RPC listed in the page's Content Security Policy run as usual.

The embed route is marked `noindex` (`robots: { index: false, follow: false }`).

## Framing rules

`/embed/*` is the only part of Aidline meant to be framed.

- Every other route sends `X-Frame-Options: DENY`.
- `/embed/*` is left out of that rule on purpose (see `security-headers.ts`), so partner sites may use an iframe.
- Do not frame the main site, campaign pages, or the how-it-works page. Those will refuse.

## Wallets inside the iframe

The embed includes the full donate panel, so donors connect and sign from inside your iframe.

- The wallet kit modal opens in the page that hosts the iframe. Some extensions restrict third-party contexts; if the modal never appears, ask the donor to open the campaign on Aidline directly (the widget's "View full campaign" link).
- Signing still goes through the donor's extension or wallet app. Aidline never sees seed phrases.
- Only active campaigns accept donations. Any other status shows a short notice instead of the form.

## Linking out

The widget ends with a "View full campaign on Aidline" link (`target="_blank"`), so donors can read full verification evidence on the main site.
