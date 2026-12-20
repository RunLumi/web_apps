# Telemetry (Lumi Web Apps)

Canonical portfolio telemetry checklist: <https://github.com/RunLumi/telemetry/blob/main/docs/ADOPTING.md>.

## Current behavior in this repo

- **Tool routes stay private:** No app backend, tracking pixels, third-party runtime resources, or network transmission of user inputs are allowed on tool routes.
- **Directory landing page:** As documented in [AGENTS.md](../AGENTS.md), the `/webapps/` directory landing page may load the approved Google Analytics property (`G-V8Y0WNBFML`) for page views only, with a visible privacy disclosure. Never load it on tool routes.
- **Browser privacy signals:** Honor Global Privacy Control (GPC) and Do Not Track (DNT).

## If adopting RunLumi first-party telemetry

If a tool or site in this repo adopts `https://telemetry.runlumi.app`, follow `docs/ADOPTING.md` in `RunLumi/telemetry`:

- Read `PUBLIC_TELEMETRY_ENDPOINT`, `PUBLIC_TELEMETRY_KEY`, and `PUBLIC_TELEMETRY_KID` from build config (never commit, print, or hardcode keys). Without config, initialize nothing and hide the switch.
- Honor GPC/DNT and provide a real opt-out switch ("Share anonymous usage statistics") that clears the queue and install ID.
- Send only allowlisted anonymous events (`first_open`, `session_start`, `active_day`, `session_end`, `telemetry_queue_loss`)—never pasted text, file names, inputs, URLs, or personal data.
- Keep privacy disclosures, CSP `connect-src`, and tests aligned before release.
