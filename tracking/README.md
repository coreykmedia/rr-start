# First-touch source for Beehiiv guide signups

Guide pages on `start.redefiningretirement.io` currently tell Beehiiv that the visitor came from `redefiningretirement.io`. That hides the original source (Google, Facebook, a newsletter, and so on) and the post they were reading.

This folder holds the Google Tag Manager snippet that records the original visit. The start site reads that cookie and passes the values into each Beehiiv embed. Nothing in this folder is live until Corey pastes the tag into GTM and publishes the container.

## What Corey pastes into GTM

1. Open container **GTM-KCV3GWZ**.
2. Create a new tag.
3. Tag type: **Custom HTML**.
4. Name it something like `RR first-touch cookie`.
5. Paste the full contents of [`first-touch-gtm.html`](./first-touch-gtm.html), including the `<script>` tags.
6. Trigger: **All Pages** (the built-in Page View trigger). The snippet ignores hosts outside `redefiningretirement.io`.
7. Use GTM Preview on `https://redefiningretirement.io` and confirm a cookie named `rr_ft` appears.
8. Submit / publish the container when the preview looks right.

Do not add UTMs to post links as part of this setup. UTMs on the start-site URL would overwrite the real source in GA4.

## Cookie

| Item | Value |
|---|---|
| Name | `rr_ft` |
| Domain | `.redefiningretirement.io` |
| Path | `/` |
| Expiry | 90 days |
| Contents | `source`, `medium`, `campaign`, latest `/p/...` post path, first-touch timestamp |

No email address, name, or other personal data is stored.

First-touch is written only when `source` is not already set:

1. `utm_source` / `utm_medium` / `utm_campaign` if any of those are on the landing URL
2. otherwise the external referrer (Google → `google` / `organic`, Facebook → `facebook` / `social`, other sites → hostname / `referral`)
3. otherwise `direct` / `(none)`

The post path updates every time a `/p/...` page is viewed.

## After this repo is deployed

The start site loads `/js/rr-first-touch.js` on every page. That script:

- reads `rr_ft`
- if the cookie is missing, falls back to the guide page's own UTMs or external referrer
- writes `utm_source`, `utm_medium`, `utm_campaign`, and `referrer` onto the Beehiiv iframe URL
- leaves the visible browser URL unchanged

Beehiiv's v3 embed already reads those iframe query parameters. That is the supported handoff; the form IDs, success redirects, and page copy stay the same.
