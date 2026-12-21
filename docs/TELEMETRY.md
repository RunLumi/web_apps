# Telemetry (Lumi Web Apps)

Canonical portfolio telemetry checklist: <https://github.com/RunLumi/telemetry/blob/main/docs/ADOPTING.md>.

## Current behavior in this repo

- **Inputs stay private:** No app backend or network transmission of tool inputs, files, or outputs. The approved Google Analytics property (`G-V8Y0WNBFML`) loads on every public HTML page under `/webapps/`, including tool routes, for page views only. The visible disclosure states that Google may use cookies and process device and usage data.
- **Page data:** Analytics page locations and referrers omit query and fragment values. Do not send tool inputs, files, outputs, or custom usage events to Google Analytics.
- **Browser privacy signals:** Do not load Google Analytics when Global Privacy Control (GPC) or Do Not Track (DNT) is enabled.

## If adopting RunLumi first-party telemetry

If a tool or site in this repo adopts `https://telemetry.runlumi.app`, follow `docs/ADOPTING.md` in `RunLumi/telemetry`:

- Read `PUBLIC_TELEMETRY_ENDPOINT`, `PUBLIC_TELEMETRY_KEY`, and `PUBLIC_TELEMETRY_KID` from build config (never commit, print, or hardcode keys). Without config, initialize nothing and hide the switch.
- Honor GPC/DNT and provide a real opt-out switch ("Share anonymous usage statistics") that clears the queue and install ID.
- Send only allowlisted anonymous events (`first_open`, `session_start`, `active_day`, `session_end`, `telemetry_queue_loss`)—never pasted text, file names, inputs, URLs, or personal data.
- Keep privacy disclosures, CSP `connect-src`, and tests aligned before release.
