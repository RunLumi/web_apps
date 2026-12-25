# Where Lumi Web Apps can win, 2026–2030

Decision memo · 19 December 2026 · Baseline 0a1cc73

**Recommendation.** Spend the next week testing whether bilingual editors can deliver a corrected subtitle file faster and with fewer errors using Lumi. Keep the existing eight tools available. Let observed failures determine the next feature. Success means the file works in the destination and the editor chooses Lumi again.

**Strongest objection.** Editors may prefer their existing software, and small standalone tools can capture many independent searches cheaply. A broad catalog could win if usage data shows many unrelated tasks succeed with little support. We have no comparative completion data or Search Console export in this review. Choosing subtitles first is a low-cost experiment based on existing code and testability. It carries no claim about market size.

## Agents are a second way to complete every task

Ship the browser workflow and [local and public MCP contract](MCP.md) together. Use the same slug, calculation rules and destination checks. A listing or browser link alone does not count. The public endpoint removes installation for non-sensitive tasks. It adds abuse risk and sends data to Cloudflare. Keep private work local and never route browser inputs to MCP automatically.

The strongest objection is maintenance cost for workflows where a browser is simpler. Test this during the first week with five agent users and synthetic SRT files. Ask each to connect, discover the shifter, correct a delay and reopen the result without coaching. Count setup failures separately. Record completion, retries and silent losses without retaining files. Target four successful imports out of five and zero silent losses. Pause expansion after any silent loss or fewer than four successes. Fix the first failed step before adding more capabilities. These are proposed thresholds, not evidence of adoption.

## What is already available

- The local coverage report counts eight tools with English and Vietnamese packs. The architecture defines 12 categories and 86 target locales. The scale fixture exercises five locales. File presence alone cannot establish translation quality.
- [SubShifter](https://subshifter.bitsnbites.eu/help.php) explains two-point drift correction. [Subtitle Tools](https://subtitletools.com/sync-subtitles-with-video) offers automatic alignment. [SubtitleFixer](https://subtitlefixer.com/srt-validator) describes local validation and [TranscriptKits](https://transcriptkits.com/subtitle-quality-checker) offers reviewable fixes. These are published product descriptions. No head-to-head speed or accuracy test has been run.
- Lumi's [shift function](../src/apps/subtitle-shifter/shift.ts) applies a constant offset. It drops cues ending at or before zero, clips those crossing zero and previews the first three. The returned count of removed cues omits clipped cues. A mid-file problem can escape the preview. [YouTube documents](https://support.google.com/youtube/answer/2734698?hl=en) basic UTF-8 SRT support and ignores style markup. File validity and correct timing against speech require separate checks.

## The first comparison

Recruit ten editors who delivered captions within the last month, five working in Vietnamese and five in English. Start with existing creator contacts and captioning communities that permit requests. Limit founder time to four hours and spend nothing on ads. Suggested invitation — “Could you try a ten-minute subtitle repair with your usual tool and Lumi? We'll supply sample files. You keep your own media on your device.”

1. Days 1–2. Prepare two equivalent synthetic clips and caption tracks with known speech timings, Vietnamese diacritics and cues near zero. Alternate which tool goes first and which file each tool receives. Test a fixed delay using today's shifter. Separately show a drifting file and ask how they would detect it. Record unsupported tasks separately.
2. Days 3–5. Ask participants to correct and reopen the result in their usual editor or player. Observe first, without coaching. Check first, middle and final cues against the known times, preserved text, and every clipped or removed cue. Record anonymous counts, elapsed time, retries, destination and failure type only. No files, transcripts or identifiers in the repo.
3. Days 6–7. Review failures. If editors cannot see destructive changes, prototype a before/after list with cue IDs and explicit approval before export. If drift dominates, test two reference points and a third independent checkpoint. A cut in the video can invalidate linear correction. Avoid applying a global adjustment silently.
4. By day 14. Ask who voluntarily used Lumi on another job. For editors without another job, record no opportunity separately. Share a bilingual sample and a link to the working tool with participating groups only where invited.

**Provisional decision rules.** Aim for 8/10 unassisted successful imports, at least 4/5 in each language, no silent data loss and at least three voluntary repeat users. Compare median paired time on successful pairs only and report the denominator. Seek at least 20% lower time with no lower success rate, or two additional successes with no slower median. These small samples direct the next test and cannot substantiate public superiority claims. Below six sessions, recruitment is inconclusive. Stop expansion after any silent loss and add a regression case before resuming. If two rounds fail to show preference or a measurable gain, test JSON-to-CSV with spreadsheet users instead.

| Alternative | Reason to try | Why it comes later |
| --- | --- | --- |
| JSON to CSV | A destination spreadsheet can expose changed IDs, dates and unsafe formulas | Different import settings complicate comparisons. Pick one destination and locale first. |
| Image compressor | A form's byte limit gives a clear pass condition | Small output can still be unusable. Compare legibility at the same byte limit. |
| More tools and languages | More entry points for discovery | Each route adds translation, testing and support work. Prioritize demonstrated demand and a reviewer. |

## Repository changes in order

| Priority | Change | Evidence to accept |
| --- | --- | --- |
| First | Keep one stable route for each task. Add synthetic input, expected output and failure cases beside the tool logic. Record destination, version, locale and last successful import in a small compatibility table. | A contributor can reproduce a failure without the original user's file. Every claim links to a fixture or a dated manual check. |
| First | Review category summaries against the actual localized catalog. The English audio-video description advertises audio/video editing with only an SRT shifter published. Add an editorial check when the first or last tool changes in a category. | A visitor following each promise reaches a working tool in that language. |
| Next | Separate the pure operation, validation, preview and export from the React view. Share a parser when a second operation needs it. For subtitles, preserve source cue IDs and report changed, removed and clipped cues separately. | The same cases run in unit tests and through the browser download. Opening the result again preserves the expected content. |
| Next | Add browser network checks after synthetic input for every file tool. Test with the network disabled after assets load. Measure first usable interaction and export time on a modest phone. | No input leaves the tab. Disclose any required asset fetch. Report cold load separately from processing. |
| Next | Build once in CI. The [workflow](../.github/workflows/verify.yml) currently builds during verification and again at deployment. Pass the tested dist and headers to a protected deploy step tied to the same main commit. Scope credentials to deployment. | Compare artifact digests and median duration across five comparable runs. Keep the change only if the transfer cost and complexity pay off. |
| Later | Review unused dependencies from the [library list](CLIENT_LIBRARIES.md) when changing the lockfile. Keep heavy imports inside their consuming tool or worker. | Compare clean install, build duration, initial route bytes and on-demand bytes. Installed size and transferred size are separate costs. |

Maintain a public set of synthetic compatibility examples and a private tally of anonymized outcomes. Each confirmed defect should improve a test, the explanation and the export. The accumulated evidence and return visits are the potential advantage. A competitor can copy the interface and the public examples.

## Search, trust and capacity

Follow [Google's AI search guidance](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide). Put a precise task, worked example, limits and verifiable result in static HTML. Keep canonical URLs, reciprocal alternates and sitemap entries aligned. Link to the next task only when it is available. Compare search impressions and clicks per tool and locale with observed successful use separately. Avoid generating pages for synonyms or translating a whole cluster before someone can test the output.

Keep third-party scripts away from private work surfaces. A tier flag alone says nothing about whether a script should run. Prefer a shareable preset containing only allowed settings and a synthetic example. Leave private content out of URLs and storage.

At 500 × 86, tool HTML alone would require 43,000 files. [Cloudflare's limits](https://developers.cloudflare.com/workers/platform/limits/) list 20,000 files on Free and 100,000 on Paid, with 25 MiB per asset. Confirm the actual plan. Include category pagination, assets, workers and fonts in counts. Benchmark a representative partial rollout before expanding. Track peak memory, largest asset and build duration. Use [Core Web Vitals](https://web.dev/articles/vitals) at the mobile and desktop 75th percentile when field data exists. Lab checks cannot establish field performance.

## 2030 hypotheses

| Forecast and confidence | Reversible move today | Signal to change course |
| --- | --- | --- |
| Medium. Assistants absorb more simple conversions and answers. | Prioritize tasks that end in a checked file or repeatable workflow. | If simple pages consistently generate more successful repeat use per maintenance hour, expand them. |
| Medium. Agents increasingly invoke browser tools directly. [Chrome describes WebMCP as early preview](https://developer.chrome.com/docs/modern-web-guidance/guides/webmcp/webmcp). | Keep typed operations independent of the view. Pilot one read-only sample when users request it. Require user control of file selection and export. | Defer adapter work while browser coverage or observed use is low. |
| Medium. Local processing becomes common while device limits still differ. | Keep a small deterministic path and offer large optional models only after an explicit choice. | Drop a model if its download and processing cost outweigh quality gains on target devices. |

Review quarterly using successful repeat tasks per maintenance hour, support burden and unrecovered output errors. Retain a narrow workflow only while users demonstrate a reason to prefer it.
