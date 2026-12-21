# Web app registry

A planning inventory of shipped tools and the 500 ideas supplied for consideration. This document does not create routes or publish apps. The application manifests in `src/apps/*/meta.ts` remain the source of truth for what is published.

## Snapshot

| Measure | Count |
| --- | ---: |
| Published apps | 364 |
| Draft app manifests | 0 |
| Submitted ideas | 500 |
| Ideas related to shipped apps | 364 |
| Ideas without a mapped shipped app | 136 |

An idea is not a commitment or proof of demand. Eight related ideas are mapped below; only one is marked covered at its stated scope. The others are partial overlaps and require a scope check. Do not add the idea and app counts together as a count of distinct products.

## How to maintain this registry

- **Published** means the app manifest is marked `published: true`; its English and Vietnamese content exists. It is not a claim of native review or current production health.
- **Idea** means no implementation or locale support is asserted. **Related** means a shipped tool handles part of the requested job; the remaining scope is not necessarily approved. **Covered** means the core stated task is present, not that every possible edge case is solved.
- The idea category is the supplied thematic category; it is not necessarily the 12-category production taxonomy. Choose the production group when implementing.
- All ideas have language support **not built**. English and Vietnamese are release targets under the project guidance, not claims of completed translations.
- Keep the source ID stable. Update the row and link to a manifest or issue when work begins; add new ideas with new IDs. Avoid a new page when an existing tool can serve the same job.
- Assess demand, input/output, alternatives, browser feasibility, accessibility, privacy, dependencies, limits, and independent examples before implementation. Mark high-stakes or security-sensitive ideas for domain review. Never assume a browser-only idea is feasible, safe, zero-cost, or offline without testing.

## Published apps

| App | Live route | Production category | Progress | Languages | Related idea |
| --- | --- | --- | --- | --- | --- |
| Image compressor | [/image-compressor](https://runlumi.app/webapps/image-compressor) · [manifest](../src/apps/image-compressor/meta.ts) | Images & graphics | Published | EN, VI | [#51](#idea-51) |
| JSON to CSV | [/json-to-csv](https://runlumi.app/webapps/json-to-csv) · [manifest](../src/apps/json-to-csv/meta.ts) | Developer & data | Published | EN, VI | [#155](#idea-155) |
| Focus timer | [/focus-timer](https://runlumi.app/webapps/focus-timer) · [manifest](../src/apps/focus-timer/meta.ts) | Timers & productivity | Published | EN, VI | [#479](#idea-479) |
| Pour-over coffee | [/pour-over-coffee](https://runlumi.app/webapps/pour-over-coffee) · [manifest](../src/apps/pour-over-coffee/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#373](#idea-373) |
| Subtitle shifter | [/subtitle-shifter](https://runlumi.app/webapps/subtitle-shifter) · [manifest](../src/apps/subtitle-shifter/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#119](#idea-119) |
| CSS box shadow | [/css-box-shadow](https://runlumi.app/webapps/css-box-shadow) · [manifest](../src/apps/css-box-shadow/meta.ts) | Design & CSS | Published | EN, VI | [#203](#idea-203) |
| Random teams | [/team-generator](https://runlumi.app/webapps/team-generator) · [manifest](../src/apps/team-generator/meta.ts) | Timers & productivity | Published | EN, VI | [#476](#idea-476) |
| Running pace | [/running-pace](https://runlumi.app/webapps/running-pace) · [manifest](../src/apps/running-pace/meta.ts) | Calculators & math | Published | EN, VI | [#357](#idea-357) |
| Diacritics stripper | [/diacritics-stripper](https://runlumi.app/webapps/diacritics-stripper) · [manifest](../src/apps/diacritics-stripper/meta.ts) | Text & writing | Published | EN, VI | [#443](#idea-443) |
| Rental property calculator | [/rental-property-calculator](https://runlumi.app/webapps/rental-property-calculator) · [manifest](../src/apps/rental-property-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#347](#idea-347) |
| Markdown to Clean HTML | [/markdown-to-html](https://runlumi.app/webapps/markdown-to-html) · [manifest](../src/apps/markdown-to-html/meta.ts) | Text & writing | Published | EN, VI | [#263](#idea-263) |
| Cups to grams | [/cups-to-grams-converter](https://runlumi.app/webapps/cups-to-grams-converter) · [manifest](../src/apps/cups-to-grams-converter/meta.ts) | Unit & time converters | Published | EN, VI | [#377](#idea-377) |
| CSS text shadow | [/css-text-shadow](https://runlumi.app/webapps/css-text-shadow) · [manifest](../src/apps/css-text-shadow/meta.ts) | Design & CSS | Published | EN, VI | [#244](#idea-244) |
| Dedupe & sort lines | [/dedupe-sort-lines](https://runlumi.app/webapps/dedupe-sort-lines) · [manifest](../src/apps/dedupe-sort-lines/meta.ts) | Text & writing | Published | EN, VI | [#255](#idea-255) |
| llms.txt formatter | [/llms-txt-generator](https://runlumi.app/webapps/llms-txt-generator) · [manifest](../src/apps/llms-txt-generator/meta.ts) | Developer & data | Published | EN, VI | [#300](#idea-300) |
| Fraction calculator | [/fraction-calculator](https://runlumi.app/webapps/fraction-calculator) · [manifest](../src/apps/fraction-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#404](#idea-404) |
| Chord transposer | [/chord-transposer](https://runlumi.app/webapps/chord-transposer) · [manifest](../src/apps/chord-transposer/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#142](#idea-142) |
| Decision matrix | [/decision-matrix](https://runlumi.app/webapps/decision-matrix) · [manifest](../src/apps/decision-matrix/meta.ts) | Timers & productivity | Published | EN, VI | [#497](#idea-497) |
| Citation generator | [/citation-generator](https://runlumi.app/webapps/citation-generator) · [manifest](../src/apps/citation-generator/meta.ts) | Text & writing | Published | EN, VI | [#431](#idea-431) |
| House flip calculator | [/house-flip-calculator](https://runlumi.app/webapps/house-flip-calculator) · [manifest](../src/apps/house-flip-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#348](#idea-348) |
| Scientific notation converter | [/scientific-notation-converter](https://runlumi.app/webapps/scientific-notation-converter) · [manifest](../src/apps/scientific-notation-converter/meta.ts) | Unit & time converters | Published | EN, VI | [#419](#idea-419) |
| Concrete calculator | [/concrete-calculator](https://runlumi.app/webapps/concrete-calculator) · [manifest](../src/apps/concrete-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#383](#idea-383) |
| Business days calculator | [/business-days-calculator](https://runlumi.app/webapps/business-days-calculator) · [manifest](../src/apps/business-days-calculator/meta.ts) | Timers & productivity | Published | EN, VI | [#484](#idea-484) |
| Duotone photo filter | [/duotone-photo-filter](https://runlumi.app/webapps/duotone-photo-filter) · [manifest](../src/apps/duotone-photo-filter/meta.ts) | Images & graphics | Published | EN, VI | [#77](#idea-77) |
| Pixel art converter | [/pixel-art-converter](https://runlumi.app/webapps/pixel-art-converter) · [manifest](../src/apps/pixel-art-converter/meta.ts) | Images & graphics | Published | EN, VI | [#78](#idea-78) |
| Printable calendar PDF | [/printable-calendar-generator](https://runlumi.app/webapps/printable-calendar-generator) · [manifest](../src/apps/printable-calendar-generator/meta.ts) | PDF & documents | Published | EN, VI | [#44](#idea-44) |
| HTML tag stripper | [/html-tag-stripper](https://runlumi.app/webapps/html-tag-stripper) · [manifest](../src/apps/html-tag-stripper/meta.ts) | Text & writing | Published | EN, VI | [#261](#idea-261) |
| Marketing funnel calculator | [/marketing-funnel-calculator](https://runlumi.app/webapps/marketing-funnel-calculator) · [manifest](../src/apps/marketing-funnel-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#335](#idea-335) |
| Oven & air fryer converter | [/oven-temp-converter](https://runlumi.app/webapps/oven-temp-converter) · [manifest](../src/apps/oven-temp-converter/meta.ts) | Unit & time converters | Published | EN, VI | [#378](#idea-378) |
| HMAC generator & verifier | [/hmac-generator](https://runlumi.app/webapps/hmac-generator) · [manifest](../src/apps/hmac-generator/meta.ts) | Security & privacy | Published | EN, VI | [#173](#idea-173) |
| Ring size converter | [/ring-size-converter](https://runlumi.app/webapps/ring-size-converter) · [manifest](../src/apps/ring-size-converter/meta.ts) | Unit & time converters | Published | EN, VI | [#400](#idea-400) |
| Regex tester | [/regex-tester](https://runlumi.app/webapps/regex-tester) · [manifest](../src/apps/regex-tester/meta.ts) | Developer & data | Published | EN, VI | [#166](#idea-166) |
| Triangle solver | [/triangle-solver](https://runlumi.app/webapps/triangle-solver) · [manifest](../src/apps/triangle-solver/meta.ts) | Calculators & math | Published | EN, VI | [#415](#idea-415) |
| URL encoder & parser | [/url-encoder-parser](https://runlumi.app/webapps/url-encoder-parser) · [manifest](../src/apps/url-encoder-parser/meta.ts) | Developer & data | Published | EN, VI | [#164](#idea-164) |
| AC BTU calculator | [/ac-btu-calculator](https://runlumi.app/webapps/ac-btu-calculator) · [manifest](../src/apps/ac-btu-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#388](#idea-388) |
| RPG dice roller | [/dice-roller](https://runlumi.app/webapps/dice-roller) · [manifest](../src/apps/dice-roller/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#465](#idea-465) |
| POD profit calculator | [/pod-profit-calculator](https://runlumi.app/webapps/pod-profit-calculator) · [manifest](../src/apps/pod-profit-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#332](#idea-332) |
| Braille translator | [/braille-translator](https://runlumi.app/webapps/braille-translator) · [manifest](../src/apps/braille-translator/meta.ts) | Unit & time converters | Published | EN, VI | [#440](#idea-440) |
| Punnett square visualizer | [/punnett-square](https://runlumi.app/webapps/punnett-square) · [manifest](../src/apps/punnett-square/meta.ts) | Calculators & math | Published | EN, VI | [#429](#idea-429) |
| Email button generator | [/email-button-generator](https://runlumi.app/webapps/email-button-generator) · [manifest](../src/apps/email-button-generator/meta.ts) | Design & CSS | Published | EN, VI | [#240](#idea-240) |
| Podcast chapter formatter | [/podcast-chapter-formatter](https://runlumi.app/webapps/podcast-chapter-formatter) · [manifest](../src/apps/podcast-chapter-formatter/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#125](#idea-125) |
| NATO phonetic speller | [/nato-phonetic-speller](https://runlumi.app/webapps/nato-phonetic-speller) · [manifest](../src/apps/nato-phonetic-speller/meta.ts) | Text & writing | Published | EN, VI | [#295](#idea-295) |
| SemVer bump calculator | [/semver-bump-calculator](https://runlumi.app/webapps/semver-bump-calculator) · [manifest](../src/apps/semver-bump-calculator/meta.ts) | Developer & data | Published | EN, VI | [#200](#idea-200) |
| Emergency fund calculator | [/emergency-fund-calculator](https://runlumi.app/webapps/emergency-fund-calculator) · [manifest](../src/apps/emergency-fund-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#344](#idea-344) |
| Projectile motion simulator | [/projectile-motion-simulator](https://runlumi.app/webapps/projectile-motion-simulator) · [manifest](../src/apps/projectile-motion-simulator/meta.ts) | Calculators & math | Published | EN, VI | [#428](#idea-428) |
| JSON to TypeScript / Zod | [/json-to-typescript](https://runlumi.app/webapps/json-to-typescript) · [manifest](../src/apps/json-to-typescript/meta.ts) | Developer & data | Published | EN, VI | [#153](#idea-153) |
| List comparator | [/list-comparator](https://runlumi.app/webapps/list-comparator) · [manifest](../src/apps/list-comparator/meta.ts) | Text & writing | Published | EN, VI | [#269](#idea-269) |
| Margin vs. markup calculator | [/margin-markup-calculator](https://runlumi.app/webapps/margin-markup-calculator) · [manifest](../src/apps/margin-markup-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#324](#idea-324) |
| Audio file size estimator | [/audio-filesize-calculator](https://runlumi.app/webapps/audio-filesize-calculator) · [manifest](../src/apps/audio-filesize-calculator/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#147](#idea-147) |
| eDPI sensitivity calculator | [/edpi-sensitivity-calculator](https://runlumi.app/webapps/edpi-sensitivity-calculator) · [manifest](../src/apps/edpi-sensitivity-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#452](#idea-452) |
| Number to English words | [/number-to-words](https://runlumi.app/webapps/number-to-words) · [manifest](../src/apps/number-to-words/meta.ts) | Text & writing | Published | EN, VI | [#275](#idea-275) |
| Tailwind color shades | [/tailwind-color-shades](https://runlumi.app/webapps/tailwind-color-shades) · [manifest](../src/apps/tailwind-color-shades/meta.ts) | Design & CSS | Published | EN, VI | [#214](#idea-214) |
| CSS blob generator | [/css-blob-generator](https://runlumi.app/webapps/css-blob-generator) · [manifest](../src/apps/css-blob-generator/meta.ts) | Design & CSS | Published | EN, VI | [#218](#idea-218) |
| URL & domain extractor | [/url-extractor](https://runlumi.app/webapps/url-extractor) · [manifest](../src/apps/url-extractor/meta.ts) | Text & writing | Published | EN, VI | [#260](#idea-260) |
| Smart quotes converter | [/smart-quotes-converter](https://runlumi.app/webapps/smart-quotes-converter) · [manifest](../src/apps/smart-quotes-converter/meta.ts) | Text & writing | Published | EN, VI | [#268](#idea-268) |
| Lease vs. buy car calculator | [/lease-vs-buy-car](https://runlumi.app/webapps/lease-vs-buy-car) · [manifest](../src/apps/lease-vs-buy-car/meta.ts) | Calculators & math | Published | EN, VI | [#346](#idea-346) |
| Reading & speaking time | [/reading-time-calculator](https://runlumi.app/webapps/reading-time-calculator) · [manifest](../src/apps/reading-time-calculator/meta.ts) | Text & writing | Published | EN, VI | [#252](#idea-252) |
| Word & character counter | [/word-counter](https://runlumi.app/webapps/word-counter) · [manifest](../src/apps/word-counter/meta.ts) | Text & writing | Published | EN, VI | [#251](#idea-251) |
| Hypergeometric & deck shuffler | [/hypergeometric-calculator](https://runlumi.app/webapps/hypergeometric-calculator) · [manifest](../src/apps/hypergeometric-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#468](#idea-468) |
| Recipe serving scaler | [/recipe-scaler](https://runlumi.app/webapps/recipe-scaler) · [manifest](../src/apps/recipe-scaler/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#375](#idea-375) |
| Aspect ratio calculator | [/aspect-ratio-calculator](https://runlumi.app/webapps/aspect-ratio-calculator) · [manifest](../src/apps/aspect-ratio-calculator/meta.ts) | Design & CSS | Published | EN, VI | [#233](#idea-233) |
| Cycling FTP power zones | [/cycling-ftp-zones](https://runlumi.app/webapps/cycling-ftp-zones) · [manifest](../src/apps/cycling-ftp-zones/meta.ts) | Calculators & math | Published | EN, VI | [#361](#idea-361) |
| Final grade calculator | [/final-grade-calculator](https://runlumi.app/webapps/final-grade-calculator) · [manifest](../src/apps/final-grade-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#401](#idea-401) |
| Auto loan calculator | [/auto-loan-calculator](https://runlumi.app/webapps/auto-loan-calculator) · [manifest](../src/apps/auto-loan-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#304](#idea-304) |
| Tap tempo BPM & delay-ms | [/tap-tempo-bpm](https://runlumi.app/webapps/tap-tempo-bpm) · [manifest](../src/apps/tap-tempo-bpm/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#128](#idea-128) |
| SVG organic blob generator | [/svg-blob-generator](https://runlumi.app/webapps/svg-blob-generator) · [manifest](../src/apps/svg-blob-generator/meta.ts) | Design & CSS | Published | EN, VI | [#228](#idea-228) |
| Dual-language SRT merger | [/dual-subtitle-merger](https://runlumi.app/webapps/dual-subtitle-merger) · [manifest](../src/apps/dual-subtitle-merger/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#123](#idea-123) |
| Sun position & golden hour | [/golden-hour-calculator](https://runlumi.app/webapps/golden-hour-calculator) · [manifest](../src/apps/golden-hour-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#449](#idea-449) |
| PDF page extractor | [/pdf-page-extractor](https://runlumi.app/webapps/pdf-page-extractor) · [manifest](../src/apps/pdf-page-extractor/meta.ts) | PDF & documents | Published | EN, VI | [#3](#idea-3) |
| Bulk slug generator | [/slug-generator](https://runlumi.app/webapps/slug-generator) · [manifest](../src/apps/slug-generator/meta.ts) | Text & writing | Published | EN, VI | [#265](#idea-265) |
| Freelance rate calculator | [/freelance-rate-calculator](https://runlumi.app/webapps/freelance-rate-calculator) · [manifest](../src/apps/freelance-rate-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#317](#idea-317) |
| Reverse proxy config generator | [/reverse-proxy-config](https://runlumi.app/webapps/reverse-proxy-config) · [manifest](../src/apps/reverse-proxy-config/meta.ts) | Developer & data | Published | EN, VI | [#183](#idea-183) |
| UTM campaign link builder | [/utm-link-builder](https://runlumi.app/webapps/utm-link-builder) · [manifest](../src/apps/utm-link-builder/meta.ts) | Timers & productivity | Published | EN, VI | [#282](#idea-282) |
| 301 redirect rule generator | [/redirect-rule-generator](https://runlumi.app/webapps/redirect-rule-generator) · [manifest](../src/apps/redirect-rule-generator/meta.ts) | Developer & data | Published | EN, VI | [#283](#idea-283) |
| Nether portal calculator | [/nether-portal-calculator](https://runlumi.app/webapps/nether-portal-calculator) · [manifest](../src/apps/nether-portal-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#470](#idea-470) |
| Group expense splitter | [/expense-splitter](https://runlumi.app/webapps/expense-splitter) · [manifest](../src/apps/expense-splitter/meta.ts) | Calculators & math | Published | EN, VI | [#342](#idea-342) |
| Combinatorics (nPr / nCr) | [/combinatorics-calculator](https://runlumi.app/webapps/combinatorics-calculator) · [manifest](../src/apps/combinatorics-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#413](#idea-413) |
| JSON to Go / Rust Struct | [/json-to-go-rust](https://runlumi.app/webapps/json-to-go-rust) · [manifest](../src/apps/json-to-go-rust/meta.ts) | Developer & data | Published | EN, VI | [#154](#idea-154) |
| Chemical molar mass | [/molar-mass-calculator](https://runlumi.app/webapps/molar-mass-calculator) · [manifest](../src/apps/molar-mass-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#421](#idea-421) |
| Rotate PDF pages | [/pdf-rotator](https://runlumi.app/webapps/pdf-rotator) · [manifest](../src/apps/pdf-rotator/meta.ts) | PDF & documents | Published | EN, VI | [#6](#idea-6) |
| Password strength estimator | [/password-strength-checker](https://runlumi.app/webapps/password-strength-checker) · [manifest](../src/apps/password-strength-checker/meta.ts) | Security & privacy | Published | EN, VI | [#296](#idea-296) |
| Weekly timecard calculator | [/timecard-calculator](https://runlumi.app/webapps/timecard-calculator) · [manifest](../src/apps/timecard-calculator/meta.ts) | Timers & productivity | Published | EN, VI | [#488](#idea-488) |
| DCA vs. lump sum simulator | [/dca-calculator](https://runlumi.app/webapps/dca-calculator) · [manifest](../src/apps/dca-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#311](#idea-311) |
| SVG color replacer | [/svg-color-replacer](https://runlumi.app/webapps/svg-color-replacer) · [manifest](../src/apps/svg-color-replacer/meta.ts) | Images & graphics | Published | EN, VI | [#84](#idea-84) |
| IPv4 / IPv6 subnet & CIDR | [/subnet-cidr-calculator](https://runlumi.app/webapps/subnet-cidr-calculator) · [manifest](../src/apps/subnet-cidr-calculator/meta.ts) | Developer & data | Published | EN, VI | [#176](#idea-176) |
| Subtitle CPS QA checker | [/subtitle-cps-checker](https://runlumi.app/webapps/subtitle-cps-checker) · [manifest](../src/apps/subtitle-cps-checker/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#122](#idea-122) |
| .gitignore stack generator | [/gitignore-generator](https://runlumi.app/webapps/gitignore-generator) · [manifest](../src/apps/gitignore-generator/meta.ts) | Developer & data | Published | EN, VI | [#181](#idea-181) |
| Bayes' theorem calculator | [/bayes-theorem-calculator](https://runlumi.app/webapps/bayes-theorem-calculator) · [manifest](../src/apps/bayes-theorem-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#414](#idea-414) |
| Drip irrigation calculator | [/drip-irrigation-calculator](https://runlumi.app/webapps/drip-irrigation-calculator) · [manifest](../src/apps/drip-irrigation-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#392](#idea-392) |
| Google SERP snippet preview | [/serp-snippet-preview](https://runlumi.app/webapps/serp-snippet-preview) · [manifest](../src/apps/serp-snippet-preview/meta.ts) | Timers & productivity | Published | EN, VI | [#276](#idea-276) |
| Aquarium volume & heater | [/aquarium-volume-calculator](https://runlumi.app/webapps/aquarium-volume-calculator) · [manifest](../src/apps/aquarium-volume-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#394](#idea-394) |
| Sourdough hydration calculator | [/sourdough-calculator](https://runlumi.app/webapps/sourdough-calculator) · [manifest](../src/apps/sourdough-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#371](#idea-371) |
| NanoID & API key generator | [/api-key-generator](https://runlumi.app/webapps/api-key-generator) · [manifest](../src/apps/api-key-generator/meta.ts) | Security & privacy | Published | EN, VI | [#171](#idea-171) |
| Color converter (HEX/RGB/HSL/OKLCH) | [/color-converter](https://runlumi.app/webapps/color-converter) · [manifest](../src/apps/color-converter/meta.ts) | Design & CSS | Published | EN, VI | [#213](#idea-213) |
| Invisible char & ZWSP remover | [/invisible-char-remover](https://runlumi.app/webapps/invisible-char-remover) · [manifest](../src/apps/invisible-char-remover/meta.ts) | Text & writing | Published | EN, VI | [#267](#idea-267) |
| One-rep max (1RM) calculator | [/one-rep-max-calculator](https://runlumi.app/webapps/one-rep-max-calculator) · [manifest](../src/apps/one-rep-max-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#355](#idea-355) |
| Tire size & speedometer comparator | [/tire-size-calculator](https://runlumi.app/webapps/tire-size-calculator) · [manifest](../src/apps/tire-size-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#395](#idea-395) |
| Chess clock (Fischer/Bronstein) | [/chess-clock](https://runlumi.app/webapps/chess-clock) · [manifest](../src/apps/chess-clock/meta.ts) | Timers & productivity | Published | EN, VI | [#464](#idea-464) |
| CSS clamp() fluid typography | [/css-clamp-calculator](https://runlumi.app/webapps/css-clamp-calculator) · [manifest](../src/apps/css-clamp-calculator/meta.ts) | Design & CSS | Published | EN, VI | [#208](#idea-208) |
| CSS triangle & tooltip arrow | [/css-triangle-generator](https://runlumi.app/webapps/css-triangle-generator) · [manifest](../src/apps/css-triangle-generator/meta.ts) | Design & CSS | Published | EN, VI | [#224](#idea-224) |
| Number base converter (BigInt) | [/base-converter](https://runlumi.app/webapps/base-converter) · [manifest](../src/apps/base-converter/meta.ts) | Unit & time converters | Published | EN, VI | [#187](#idea-187) |
| Hourly to salary converter | [/salary-hourly-converter](https://runlumi.app/webapps/salary-hourly-converter) · [manifest](../src/apps/salary-hourly-converter/meta.ts) | Calculators & math | Published | EN, VI | [#316](#idea-316) |
| Add page numbers to PDF | [/pdf-page-numbers](https://runlumi.app/webapps/pdf-page-numbers) · [manifest](../src/apps/pdf-page-numbers/meta.ts) | PDF & documents | Published | EN, VI | [#11](#idea-11) |
| CSS cubic-bezier visualizer | [/cubic-bezier-generator](https://runlumi.app/webapps/cubic-bezier-generator) · [manifest](../src/apps/cubic-bezier-generator/meta.ts) | Design & CSS | Published | EN, VI | [#221](#idea-221) |
| System font stack previewer | [/font-stack-previewer](https://runlumi.app/webapps/font-stack-previewer) · [manifest](../src/apps/font-stack-previewer/meta.ts) | Design & CSS | Published | EN, VI | [#232](#idea-232) |
| Color blindness simulator | [/color-blindness-simulator](https://runlumi.app/webapps/color-blindness-simulator) · [manifest](../src/apps/color-blindness-simulator/meta.ts) | Images & graphics | Published | EN, VI | [#212](#idea-212) |
| Material / iOS elevation shadows | [/elevation-shadows](https://runlumi.app/webapps/elevation-shadows) · [manifest](../src/apps/elevation-shadows/meta.ts) | Design & CSS | Published | EN, VI | [#243](#idea-243) |
| Prime factorization, GCD & LCM | [/prime-gcd-lcm-calculator](https://runlumi.app/webapps/prime-gcd-lcm-calculator) · [manifest](../src/apps/prime-gcd-lcm-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#409](#idea-409) |
| Matrix calculator | [/matrix-calculator](https://runlumi.app/webapps/matrix-calculator) · [manifest](../src/apps/matrix-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#408](#idea-408) |
| SMPTE timecode & FPS calculator | [/timecode-calculator](https://runlumi.app/webapps/timecode-calculator) · [manifest](../src/apps/timecode-calculator/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#149](#idea-149) |
| Debt payoff (Snowball vs. Avalanche) | [/debt-payoff-calculator](https://runlumi.app/webapps/debt-payoff-calculator) · [manifest](../src/apps/debt-payoff-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#305](#idea-305) |
| Video bitrate & storage estimator | [/video-storage-calculator](https://runlumi.app/webapps/video-storage-calculator) · [manifest](../src/apps/video-storage-calculator/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#148](#idea-148) |
| Extra mortgage payoff calculator | [/mortgage-payoff-calculator](https://runlumi.app/webapps/mortgage-payoff-calculator) · [manifest](../src/apps/mortgage-payoff-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#302](#idea-302) |
| Pure tone & frequency generator | [/tone-generator](https://runlumi.app/webapps/tone-generator) · [manifest](../src/apps/tone-generator/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#130](#idea-130) |
| Graph paper & dot grid PDF | [/graph-paper-pdf](https://runlumi.app/webapps/graph-paper-pdf) · [manifest](../src/apps/graph-paper-pdf/meta.ts) | PDF & documents | Published | EN, VI | [#45](#idea-45) |
| Garden plant spacing planner | [/garden-spacing-planner](https://runlumi.app/webapps/garden-spacing-planner) · [manifest](../src/apps/garden-spacing-planner/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#393](#idea-393) |
| Simple cash receipt generator | [/cash-receipt-generator](https://runlumi.app/webapps/cash-receipt-generator) · [manifest](../src/apps/cash-receipt-generator/meta.ts) | Timers & productivity | Published | EN, VI | [#35](#idea-35) |
| Circle profile picture cropper | [/circle-pfp-cropper](https://runlumi.app/webapps/circle-pfp-cropper) · [manifest](../src/apps/circle-pfp-cropper/meta.ts) | Images & graphics | Published | EN, VI | [#59](#idea-59) |
| YouTube timestamp validator | [/youtube-timestamp-validator](https://runlumi.app/webapps/youtube-timestamp-validator) · [manifest](../src/apps/youtube-timestamp-validator/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#126](#idea-126) |
| Interval & ear training drill | [/interval-ear-trainer](https://runlumi.app/webapps/interval-ear-trainer) · [manifest](../src/apps/interval-ear-trainer/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#143](#idea-143) |
| CSV to JSON / SQL converter | [/csv-to-json-sql](https://runlumi.app/webapps/csv-to-json-sql) · [manifest](../src/apps/csv-to-json-sql/meta.ts) | Unit & time converters | Published | EN, VI | [#156](#idea-156) |
| Find & replace text with regex | [/regex-find-replace](https://runlumi.app/webapps/regex-find-replace) · [manifest](../src/apps/regex-find-replace/meta.ts) | Text & writing | Published | EN, VI | [#257](#idea-257) |
| Word frequency & n-gram analyzer | [/word-frequency-analyzer](https://runlumi.app/webapps/word-frequency-analyzer) · [manifest](../src/apps/word-frequency-analyzer/meta.ts) | Text & writing | Published | EN, VI | [#272](#idea-272) |
| Options P/L payoff calculator | [/options-payoff-calculator](https://runlumi.app/webapps/options-payoff-calculator) · [manifest](../src/apps/options-payoff-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#315](#idea-315) |
| Resize PDF to A4 / US Letter | [/pdf-page-resizer](https://runlumi.app/webapps/pdf-page-resizer) · [manifest](../src/apps/pdf-page-resizer/meta.ts) | PDF & documents | Published | EN, VI | [#16](#idea-16) |
| Instagram carousel splitter | [/carousel-image-splitter](https://runlumi.app/webapps/carousel-image-splitter) · [manifest](../src/apps/carousel-image-splitter/meta.ts) | Images & graphics | Published | EN, VI | [#60](#idea-60) |
| .env parser, validator & masker | [/env-file-validator](https://runlumi.app/webapps/env-file-validator) · [manifest](../src/apps/env-file-validator/meta.ts) | Developer & data | Published | EN, VI | [#180](#idea-180) |
| CSS Grid & Bento layout builder | [/css-grid-builder](https://runlumi.app/webapps/css-grid-builder) · [manifest](../src/apps/css-grid-builder/meta.ts) | Design & CSS | Published | EN, VI | [#206](#idea-206) |
| CSS Flexbox playground | [/css-flexbox-playground](https://runlumi.app/webapps/css-flexbox-playground) · [manifest](../src/apps/css-flexbox-playground/meta.ts) | Design & CSS | Published | EN, VI | [#207](#idea-207) |
| Lorem Ipsum & niche generator | [/lorem-ipsum-generator](https://runlumi.app/webapps/lorem-ipsum-generator) · [manifest](../src/apps/lorem-ipsum-generator/meta.ts) | Text & writing | Published | EN, VI | [#273](#idea-273) |
| Quadratic equation solver | [/quadratic-equation-solver](https://runlumi.app/webapps/quadratic-equation-solver) · [manifest](../src/apps/quadratic-equation-solver/meta.ts) | Calculators & math | Published | EN, VI | [#406](#idea-406) |
| Minecraft circle & sphere planner | [/minecraft-circle-generator](https://runlumi.app/webapps/minecraft-circle-generator) · [manifest](../src/apps/minecraft-circle-generator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#471](#idea-471) |
| Packing slip & shipping label | [/packing-slip-creator](https://runlumi.app/webapps/packing-slip-creator) · [manifest](../src/apps/packing-slip-creator/meta.ts) | Timers & productivity | Published | EN, VI | [#36](#idea-36) |
| Morse code audio & light | [/morse-code-translator](https://runlumi.app/webapps/morse-code-translator) · [manifest](../src/apps/morse-code-translator/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#145](#idea-145) |
| Cron expression explainer | [/cron-expression-explainer](https://runlumi.app/webapps/cron-expression-explainer) · [manifest](../src/apps/cron-expression-explainer/meta.ts) | Developer & data | Published | EN, VI | [#167](#idea-167) |
| IEEE 754 float visualizer | [/ieee754-float-visualizer](https://runlumi.app/webapps/ieee754-float-visualizer) · [manifest](../src/apps/ieee754-float-visualizer/meta.ts) | Developer & data | Published | EN, VI | [#188](#idea-188) |
| Bitwise operator calculator | [/bitwise-operator-calculator](https://runlumi.app/webapps/bitwise-operator-calculator) · [manifest](../src/apps/bitwise-operator-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#189](#idea-189) |
| Anagram & palindrome checker | [/anagram-palindrome-checker](https://runlumi.app/webapps/anagram-palindrome-checker) · [manifest](../src/apps/anagram-palindrome-checker/meta.ts) | Text & writing | Published | EN, VI | [#294](#idea-294) |
| Fuel economy & trip splitter | [/fuel-economy-trip-splitter](https://runlumi.app/webapps/fuel-economy-trip-splitter) · [manifest](../src/apps/fuel-economy-trip-splitter/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#396](#idea-396) |
| Normal distribution bell curve | [/normal-distribution-visualizer](https://runlumi.app/webapps/normal-distribution-visualizer) · [manifest](../src/apps/normal-distribution-visualizer/meta.ts) | Calculators & math | Published | EN, VI | [#412](#idea-412) |
| Reorder & organize PDF pages | [/pdf-page-reorder](https://runlumi.app/webapps/pdf-page-reorder) · [manifest](../src/apps/pdf-page-reorder/meta.ts) | PDF & documents | Published | EN, VI | [#5](#idea-5) |
| Image to ASCII & Braille art | [/image-to-ascii-art](https://runlumi.app/webapps/image-to-ascii-art) · [manifest](../src/apps/image-to-ascii-art/meta.ts) | Images & graphics | Published | EN, VI | [#79](#idea-79) |
| Subtitle to clean transcript | [/subtitle-to-transcript](https://runlumi.app/webapps/subtitle-to-transcript) · [manifest](../src/apps/subtitle-to-transcript/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#124](#idea-124) |
| Guitar fretboard visualizer | [/guitar-fretboard-visualizer](https://runlumi.app/webapps/guitar-fretboard-visualizer) · [manifest](../src/apps/guitar-fretboard-visualizer/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#140](#idea-140) |
| Mock JSON / CSV data generator | [/mock-data-generator](https://runlumi.app/webapps/mock-data-generator) · [manifest](../src/apps/mock-data-generator/meta.ts) | Developer & data | Published | EN, VI | [#192](#idea-192) |
| SVG noise & grain generator | [/svg-noise-generator](https://runlumi.app/webapps/svg-noise-generator) · [manifest](../src/apps/svg-noise-generator/meta.ts) | Design & CSS | Published | EN, VI | [#229](#idea-229) |
| Social media character limits | [/social-char-counter](https://runlumi.app/webapps/social-char-counter) · [manifest](../src/apps/social-char-counter/meta.ts) | Text & writing | Published | EN, VI | [#286](#idea-286) |
| Paper size comparator | [/paper-size-comparator](https://runlumi.app/webapps/paper-size-comparator) · [manifest](../src/apps/paper-size-comparator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#448](#idea-448) |
| Image color palette extractor | [/image-palette-extractor](https://runlumi.app/webapps/image-palette-extractor) · [manifest](../src/apps/image-palette-extractor/meta.ts) | Images & graphics | Published | EN, VI | [#73](#idea-73) |
| SVG to high-res PNG / JPG | [/svg-to-png-converter](https://runlumi.app/webapps/svg-to-png-converter) · [manifest](../src/apps/svg-to-png-converter/meta.ts) | Images & graphics | Published | EN, VI | [#82](#idea-82) |
| CSS clip-path polygon editor | [/css-clip-path-editor](https://runlumi.app/webapps/css-clip-path-editor) · [manifest](../src/apps/css-clip-path-editor/meta.ts) | Design & CSS | Published | EN, VI | [#219](#idea-219) |
| CSS filter playground | [/css-filter-playground](https://runlumi.app/webapps/css-filter-playground) · [manifest](../src/apps/css-filter-playground/meta.ts) | Design & CSS | Published | EN, VI | [#220](#idea-220) |
| robots.txt generator & tester | [/robots-txt-generator](https://runlumi.app/webapps/robots-txt-generator) · [manifest](../src/apps/robots-txt-generator/meta.ts) | Developer & data | Published | EN, VI | [#279](#idea-279) |
| XML sitemap generator | [/xml-sitemap-generator](https://runlumi.app/webapps/xml-sitemap-generator) · [manifest](../src/apps/xml-sitemap-generator/meta.ts) | Developer & data | Published | EN, VI | [#280](#idea-280) |
| Paint gallons & cost optimizer | [/paint-calculator](https://runlumi.app/webapps/paint-calculator) · [manifest](../src/apps/paint-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#381](#idea-381) |
| Confidence interval calculator | [/confidence-interval-calculator](https://runlumi.app/webapps/confidence-interval-calculator) · [manifest](../src/apps/confidence-interval-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#411](#idea-411) |
| Free invoice PDF generator | [/invoice-pdf-generator](https://runlumi.app/webapps/invoice-pdf-generator) · [manifest](../src/apps/invoice-pdf-generator/meta.ts) | Timers & productivity | Published | EN, VI | [#33](#idea-33) |
| VTT to SRT converter | [/vtt-to-srt-converter](https://runlumi.app/webapps/vtt-to-srt-converter) · [manifest](../src/apps/vtt-to-srt-converter/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#121](#idea-121) |
| Unix timestamp converter | [/unix-timestamp-converter](https://runlumi.app/webapps/unix-timestamp-converter) · [manifest](../src/apps/unix-timestamp-converter/meta.ts) | Developer & data | Published | EN, VI | [#175](#idea-175) |
| CSS glassmorphism generator | [/css-glassmorphism-generator](https://runlumi.app/webapps/css-glassmorphism-generator) · [manifest](../src/apps/css-glassmorphism-generator/meta.ts) | Design & CSS | Published | EN, VI | [#245](#idea-245) |
| E-commerce landed cost calculator | [/ecommerce-landed-cost-calculator](https://runlumi.app/webapps/ecommerce-landed-cost-calculator) · [manifest](../src/apps/ecommerce-landed-cost-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#327](#idea-327) |
| Fence material estimator | [/fence-material-estimator](https://runlumi.app/webapps/fence-material-estimator) · [manifest](../src/apps/fence-material-estimator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#385](#idea-385) |
| Circle arc, sector & chord | [/circle-arc-sector-calculator](https://runlumi.app/webapps/circle-arc-sector-calculator) · [manifest](../src/apps/circle-arc-sector-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#416](#idea-416) |
| World clock & meeting planner | [/world-clock-meeting-planner](https://runlumi.app/webapps/world-clock-meeting-planner) · [manifest](../src/apps/world-clock-meeting-planner/meta.ts) | Timers & productivity | Published | EN, VI | [#486](#idea-486) |
| Minimalist ATS resume builder | [/ats-resume-builder](https://runlumi.app/webapps/ats-resume-builder) · [manifest](../src/apps/ats-resume-builder/meta.ts) | Timers & productivity | Published | EN, VI | [#38](#idea-38) |
| Ambient focus soundscape mixer | [/ambient-soundscape-mixer](https://runlumi.app/webapps/ambient-soundscape-mixer) · [manifest](../src/apps/ambient-soundscape-mixer/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#133](#idea-133) |
| Email address extractor | [/email-address-extractor](https://runlumi.app/webapps/email-address-extractor) · [manifest](../src/apps/email-address-extractor/meta.ts) | Text & writing | Published | EN, VI | [#259](#idea-259) |
| Diceware passphrase generator | [/diceware-passphrase-generator](https://runlumi.app/webapps/diceware-passphrase-generator) · [manifest](../src/apps/diceware-passphrase-generator/meta.ts) | Security & privacy | Published | EN, VI | [#297](#idea-297) |
| Compound interest visualizer | [/compound-interest-visualizer](https://runlumi.app/webapps/compound-interest-visualizer) · [manifest](../src/apps/compound-interest-visualizer/meta.ts) | Calculators & math | Published | EN, VI | [#307](#idea-307) |
| FIRE retirement calculator | [/fire-retirement-calculator](https://runlumi.app/webapps/fire-retirement-calculator) · [manifest](../src/apps/fire-retirement-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#308](#idea-308) |
| Payment fee reverse calculator | [/payment-fee-reverse-calculator](https://runlumi.app/webapps/payment-fee-reverse-calculator) · [manifest](../src/apps/payment-fee-reverse-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#330](#idea-330) |
| Solar array & battery sizer | [/solar-system-sizer](https://runlumi.app/webapps/solar-system-sizer) · [manifest](../src/apps/solar-system-sizer/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#390](#idea-390) |
| Raster PNG / JPG to SVG tracer | [/raster-to-svg-tracer](https://runlumi.app/webapps/raster-to-svg-tracer) · [manifest](../src/apps/raster-to-svg-tracer/meta.ts) | Images & graphics | Published | EN, VI | [#83](#idea-83) |
| JSON minifier & escaper | [/json-minifier-escaper](https://runlumi.app/webapps/json-minifier-escaper) · [manifest](../src/apps/json-minifier-escaper/meta.ts) | Developer & data | Published | EN, VI | [#152](#idea-152) |
| CORS debugger & config generator | [/cors-header-debugger](https://runlumi.app/webapps/cors-header-debugger) · [manifest](../src/apps/cors-header-debugger/meta.ts) | Developer & data | Published | EN, VI | [#185](#idea-185) |
| Isometric CSS 3D cube playground | [/css-3d-cube-playground](https://runlumi.app/webapps/css-3d-cube-playground) · [manifest](../src/apps/css-3d-cube-playground/meta.ts) | Design & CSS | Published | EN, VI | [#248](#idea-248) |
| Case converter (16 modes) | [/text-case-converter](https://runlumi.app/webapps/text-case-converter) · [manifest](../src/apps/text-case-converter/meta.ts) | Text & writing | Published | EN, VI | [#254](#idea-254) |
| Startup equity & dilution simulator | [/startup-equity-simulator](https://runlumi.app/webapps/startup-equity-simulator) · [manifest](../src/apps/startup-equity-simulator/meta.ts) | Calculators & math | Published | EN, VI | [#319](#idea-319) |
| SaaS MRR, churn & runway | [/saas-metrics-runway-calculator](https://runlumi.app/webapps/saas-metrics-runway-calculator) · [manifest](../src/apps/saas-metrics-runway-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#321](#idea-321) |
| Ohm's law & resistor wheel | [/ohms-law-calculator](https://runlumi.app/webapps/ohms-law-calculator) · [manifest](../src/apps/ohms-law-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#424](#idea-424) |
| Image to Base64 Data URI | [/image-to-base64-converter](https://runlumi.app/webapps/image-to-base64-converter) · [manifest](../src/apps/image-to-base64-converter/meta.ts) | Images & graphics | Published | EN, VI | [#75](#idea-75) |
| Speaker stereo & bass tester | [/speaker-stereo-bass-tester](https://runlumi.app/webapps/speaker-stereo-bass-tester) · [manifest](../src/apps/speaker-stereo-bass-tester/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#134](#idea-134) |
| Base64 text & file codec | [/base64-encoder-decoder](https://runlumi.app/webapps/base64-encoder-decoder) · [manifest](../src/apps/base64-encoder-decoder/meta.ts) | Developer & data | Published | EN, VI | [#163](#idea-163) |
| HTTP status code reference | [/http-status-code-reference](https://runlumi.app/webapps/http-status-code-reference) · [manifest](../src/apps/http-status-code-reference/meta.ts) | Developer & data | Published | EN, VI | [#178](#idea-178) |
| CSS spring physics generator | [/css-spring-generator](https://runlumi.app/webapps/css-spring-generator) · [manifest](../src/apps/css-spring-generator/meta.ts) | Design & CSS | Published | EN, VI | [#222](#idea-222) |
| DRIP dividend projector | [/drip-dividend-projector](https://runlumi.app/webapps/drip-dividend-projector) · [manifest](../src/apps/drip-dividend-projector/meta.ts) | Calculators & math | Published | EN, VI | [#313](#idea-313) |
| Percentage calculator (6 modes) | [/percentage-calculator](https://runlumi.app/webapps/percentage-calculator) · [manifest](../src/apps/percentage-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#403](#idea-403) |
| FPS mouse sensitivity converter | [/fps-sensitivity-converter](https://runlumi.app/webapps/fps-sensitivity-converter) · [manifest](../src/apps/fps-sensitivity-converter/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#451](#idea-451) |
| JSON-LD schema markup generator | [/json-ld-schema-generator](https://runlumi.app/webapps/json-ld-schema-generator) · [manifest](../src/apps/json-ld-schema-generator/meta.ts) | Developer & data | Published | EN, VI | [#278](#idea-278) |
| SSL certificate (PEM/X.509) decoder | [/ssl-certificate-decoder](https://runlumi.app/webapps/ssl-certificate-decoder) · [manifest](../src/apps/ssl-certificate-decoder/meta.ts) | Developer & data | Published | EN, VI | [#186](#idea-186) |
| Linear equations solver (2×2 / 3×3) | [/linear-equations-solver](https://runlumi.app/webapps/linear-equations-solver) · [manifest](../src/apps/linear-equations-solver/meta.ts) | Calculators & math | Published | EN, VI | [#407](#idea-407) |
| D&D / RPG point-buy calculator | [/rpg-point-buy-calculator](https://runlumi.app/webapps/rpg-point-buy-calculator) · [manifest](../src/apps/rpg-point-buy-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#467](#idea-467) |
| Add/subtract date calculator | [/date-add-subtract-calculator](https://runlumi.app/webapps/date-add-subtract-calculator) · [manifest](../src/apps/date-add-subtract-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#485](#idea-485) |
| Polaroid & gallery frame maker | [/polaroid-gallery-frame-maker](https://runlumi.app/webapps/polaroid-gallery-frame-maker) · [manifest](../src/apps/polaroid-gallery-frame-maker/meta.ts) | Images & graphics | Published | EN, VI | [#63](#idea-63) |
| Dark mode palette generator | [/dark-mode-palette-generator](https://runlumi.app/webapps/dark-mode-palette-generator) · [manifest](../src/apps/dark-mode-palette-generator/meta.ts) | Design & CSS | Published | EN, VI | [#217](#idea-217) |
| EV charging time & cost calculator | [/ev-charging-cost-calculator](https://runlumi.app/webapps/ev-charging-cost-calculator) · [manifest](../src/apps/ev-charging-cost-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#397](#idea-397) |
| 3D volume & surface area calculator | [/geometry-3d-volume-calculator](https://runlumi.app/webapps/geometry-3d-volume-calculator) · [manifest](../src/apps/geometry-3d-volume-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#417](#idea-417) |
| Brown, pink & white noise generator | [/noise-color-generator](https://runlumi.app/webapps/noise-color-generator) · [manifest](../src/apps/noise-color-generator/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#132](#idea-132) |
| PDF metadata viewer & stripper | [/pdf-metadata-stripper](https://runlumi.app/webapps/pdf-metadata-stripper) · [manifest](../src/apps/pdf-metadata-stripper/meta.ts) | PDF & documents | Published | EN, VI | [#21](#idea-21) |
| Inflation purchasing power calculator | [/inflation-purchasing-power-calculator](https://runlumi.app/webapps/inflation-purchasing-power-calculator) · [manifest](../src/apps/inflation-purchasing-power-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#312](#idea-312) |
| LED series resistor & voltage divider | [/led-resistor-voltage-divider](https://runlumi.app/webapps/led-resistor-voltage-divider) · [manifest](../src/apps/led-resistor-voltage-divider/meta.ts) | Calculators & math | Published | EN, VI | [#426](#idea-426) |
| Moon phase calendar & visualizer | [/moon-phase-calendar](https://runlumi.app/webapps/moon-phase-calendar) · [manifest](../src/apps/moon-phase-calendar/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#450](#idea-450) |
| Print CSS margin & page-break simulator | [/print-css-page-simulator](https://runlumi.app/webapps/print-css-page-simulator) · [manifest](../src/apps/print-css-page-simulator/meta.ts) | Design & CSS | Published | EN, VI | [#249](#idea-249) |
| Monitor dead pixel & bleed tester | [/monitor-pixel-bleed-tester](https://runlumi.app/webapps/monitor-pixel-bleed-tester) · [manifest](../src/apps/monitor-pixel-bleed-tester/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#460](#idea-460) |
| Linux chmod permission calculator | [/chmod-permission-calculator](https://runlumi.app/webapps/chmod-permission-calculator) · [manifest](../src/apps/chmod-permission-calculator/meta.ts) | Developer & data | Published | EN, VI | [#177](#idea-177) |
| SVG wave & layered divider generator | [/svg-wave-divider-generator](https://runlumi.app/webapps/svg-wave-divider-generator) · [manifest](../src/apps/svg-wave-divider-generator/meta.ts) | Design & CSS | Published | EN, VI | [#227](#idea-227) |
| VAT / GST / sales tax calculator | [/vat-gst-tax-calculator](https://runlumi.app/webapps/vat-gst-tax-calculator) · [manifest](../src/apps/vat-gst-tax-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#339](#idea-339) |
| Online metronome & rhythm trainer | [/online-metronome](https://runlumi.app/webapps/online-metronome) · [manifest](../src/apps/online-metronome/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#127](#idea-127) |
| Code & app screenshot beautifier | [/screenshot-beautifier](https://runlumi.app/webapps/screenshot-beautifier) · [manifest](../src/apps/screenshot-beautifier/meta.ts) | Images & graphics | Published | EN, VI | [#67](#idea-67) |
| Mortgage & full amortization schedule | [/mortgage-amortization-calculator](https://runlumi.app/webapps/mortgage-amortization-calculator) · [manifest](../src/apps/mortgage-amortization-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#301](#idea-301) |
| Treadmill incline to outdoor pace | [/treadmill-pace-converter](https://runlumi.app/webapps/treadmill-pace-converter) · [manifest](../src/apps/treadmill-pace-converter/meta.ts) | Calculators & math | Published | EN, VI | [#358](#idea-358) |
| WCAG color contrast checker | [/wcag-contrast-checker](https://runlumi.app/webapps/wcag-contrast-checker) · [manifest](../src/apps/wcag-contrast-checker/meta.ts) | Design & CSS | Published | EN, VI | [#211](#idea-211) |
| Interactive periodic table | [/interactive-periodic-table](https://runlumi.app/webapps/interactive-periodic-table) · [manifest](../src/apps/interactive-periodic-table/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#420](#idea-420) |
| SQL formatter & beautifier | [/sql-formatter-beautifier](https://runlumi.app/webapps/sql-formatter-beautifier) · [manifest](../src/apps/sql-formatter-beautifier/meta.ts) | Developer & data | Published | EN, VI | [#161](#idea-161) |
| Board game scorekeeper | [/board-game-scorekeeper](https://runlumi.app/webapps/board-game-scorekeeper) · [manifest](../src/apps/board-game-scorekeeper/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#469](#idea-469) |
| PDF text & logo watermark tool | [/pdf-watermark-tool](https://runlumi.app/webapps/pdf-watermark-tool) · [manifest](../src/apps/pdf-watermark-tool/meta.ts) | PDF & documents | Published | EN, VI | [#12](#idea-12) |
| Binaural beats & isochronic mixer | [/binaural-beats-mixer](https://runlumi.app/webapps/binaural-beats-mixer) · [manifest](../src/apps/binaural-beats-mixer/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#131](#idea-131) |
| Keyboard rollover & ghosting tester | [/keyboard-rollover-tester](https://runlumi.app/webapps/keyboard-rollover-tester) · [manifest](../src/apps/keyboard-rollover-tester/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#458](#idea-458) |
| Syllable counter & haiku checker | [/syllable-counter-haiku-checker](https://runlumi.app/webapps/syllable-counter-haiku-checker) · [manifest](../src/apps/syllable-counter-haiku-checker/meta.ts) | Text & writing | Published | EN, VI | [#292](#idea-292) |
| Elo rating & win-probability | [/elo-rating-calculator](https://runlumi.app/webapps/elo-rating-calculator) · [manifest](../src/apps/elo-rating-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#472](#idea-472) |
| Espresso extraction yield & ratio | [/espresso-extraction-calculator](https://runlumi.app/webapps/espresso-extraction-calculator) · [manifest](../src/apps/espresso-extraction-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#374](#idea-374) |
| Battery life & mAh runtime | [/battery-life-runtime-calculator](https://runlumi.app/webapps/battery-life-runtime-calculator) · [manifest](../src/apps/battery-life-runtime-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#427](#idea-427) |
| Exact age & milestone calculator | [/exact-age-calculator](https://runlumi.app/webapps/exact-age-calculator) · [manifest](../src/apps/exact-age-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#483](#idea-483) |
| DNA/RNA codon translator | [/dna-rna-codon-translator](https://runlumi.app/webapps/dna-rna-codon-translator) · [manifest](../src/apps/dna-rna-codon-translator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#430](#idea-430) |
| Mesh gradient wallpaper & CSS | [/mesh-gradient-generator](https://runlumi.app/webapps/mesh-gradient-generator) · [manifest](../src/apps/mesh-gradient-generator/meta.ts) | Design & CSS | Published | EN, VI | [#202](#idea-202) |
| Roman numeral converter | [/roman-numeral-converter](https://runlumi.app/webapps/roman-numeral-converter) · [manifest](../src/apps/roman-numeral-converter/meta.ts) | Unit & time converters | Published | EN, VI | [#274](#idea-274) |
| Pizza dough & fermentation | [/pizza-dough-calculator](https://runlumi.app/webapps/pizza-dough-calculator) · [manifest](../src/apps/pizza-dough-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#372](#idea-372) |
| Random spin-the-wheel picker | [/spin-wheel-picker](https://runlumi.app/webapps/spin-wheel-picker) · [manifest](../src/apps/spin-wheel-picker/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#475](#idea-475) |
| Rent vs. buy break-even calculator | [/rent-vs-buy-calculator](https://runlumi.app/webapps/rent-vs-buy-calculator) · [manifest](../src/apps/rent-vs-buy-calculator/meta.ts) | Calculators & math | Published | EN, VI | [#303](#idea-303) |
| Barbell plate loading visualizer | [/barbell-plate-calculator](https://runlumi.app/webapps/barbell-plate-calculator) · [manifest](../src/apps/barbell-plate-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#356](#idea-356) |
| JSON formatter, validator & tree | [/json-formatter-tree-viewer](https://runlumi.app/webapps/json-formatter-tree-viewer) · [manifest](../src/apps/json-formatter-tree-viewer/meta.ts) | Developer & data | Published | EN, VI | [#151](#idea-151) |
| SVG optimizer & metadata cleaner | [/svg-optimizer-cleaner](https://runlumi.app/webapps/svg-optimizer-cleaner) · [manifest](../src/apps/svg-optimizer-cleaner/meta.ts) | Images & graphics | Published | EN, VI | [#81](#idea-81) |
| Multi-stopwatch & lap recorder | [/multi-stopwatch-lap-recorder](https://runlumi.app/webapps/multi-stopwatch-lap-recorder) · [manifest](../src/apps/multi-stopwatch-lap-recorder/meta.ts) | Timers & productivity | Published | EN, VI | [#481](#idea-481) |
| Seamless geometric tile pattern maker | [/seamless-tile-pattern-maker](https://runlumi.app/webapps/seamless-tile-pattern-maker) · [manifest](../src/apps/seamless-tile-pattern-maker/meta.ts) | Design & CSS | Published | EN, VI | [#230](#idea-230) |
| Printable music staff & tab PDF | [/music-staff-tab-sheet-maker](https://runlumi.app/webapps/music-staff-tab-sheet-maker) · [manifest](../src/apps/music-staff-tab-sheet-maker/meta.ts) | PDF & documents | Published | EN, VI | [#46](#idea-46) |
| Fair coin flip, lottery & raffle | [/coin-lottery-raffle-picker](https://runlumi.app/webapps/coin-lottery-raffle-picker) · [manifest](../src/apps/coin-lottery-raffle-picker/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#478](#idea-478) |
| Cornell notes editor & PDF printer | [/cornell-notes-pdf-generator](https://runlumi.app/webapps/cornell-notes-pdf-generator) · [manifest](../src/apps/cornell-notes-pdf-generator/meta.ts) | PDF & documents | Published | EN, VI | [#434](#idea-434) |
| CSS specificity calculator & arena | [/css-specificity-calculator](https://runlumi.app/webapps/css-specificity-calculator) · [manifest](../src/apps/css-specificity-calculator/meta.ts) | Design & CSS | Published | EN, VI | [#237](#idea-237) |
| Music key & scale chord finder | [/music-scale-chord-finder](https://runlumi.app/webapps/music-scale-chord-finder) · [manifest](../src/apps/music-scale-chord-finder/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#139](#idea-139) |
| Email subject & spam-word checker | [/email-subject-spam-checker](https://runlumi.app/webapps/email-subject-spam-checker) · [manifest](../src/apps/email-subject-spam-checker/meta.ts) | Text & writing | Published | EN, VI | [#288](#idea-288) |
| SVG path visualizer & simplifier | [/svg-path-visualizer-simplifier](https://runlumi.app/webapps/svg-path-visualizer-simplifier) · [manifest](../src/apps/svg-path-visualizer-simplifier/meta.ts) | Images & graphics | Published | EN, VI | [#85](#idea-85) |
| IPA phonetic keyboard & chart | [/ipa-phonetic-keyboard-chart](https://runlumi.app/webapps/ipa-phonetic-keyboard-chart) · [manifest](../src/apps/ipa-phonetic-keyboard-chart/meta.ts) | Text & writing | Published | EN, VI | [#441](#idea-441) |
| Printable grid & wireframe paper | [/printable-grid-wireframe-paper](https://runlumi.app/webapps/printable-grid-wireframe-paper) · [manifest](../src/apps/printable-grid-wireframe-paper/meta.ts) | PDF & documents | Published | EN, VI | [#247](#idea-247) |
| Spaced-repetition flashcards (SM-2) | [/spaced-repetition-flashcards](https://runlumi.app/webapps/spaced-repetition-flashcards) · [manifest](../src/apps/spaced-repetition-flashcards/meta.ts) | Timers & productivity | Published | EN, VI | [#433](#idea-433) |
| Deck board & joist calculator | [/deck-board-joist-calculator](https://runlumi.app/webapps/deck-board-joist-calculator) · [manifest](../src/apps/deck-board-joist-calculator/meta.ts) | Calculators | Published | EN, VI | [#386](#idea-386) |
| Text & code diff checker | [/text-code-diff-checker](https://runlumi.app/webapps/text-code-diff-checker) · [manifest](../src/apps/text-code-diff-checker/meta.ts) | Developer & data | Published | EN, VI | [#168](#idea-168) |
| ROAS, CPA & break-even calculator | [/roas-cpa-breakeven-calculator](https://runlumi.app/webapps/roas-cpa-breakeven-calculator) · [manifest](../src/apps/roas-cpa-breakeven-calculator/meta.ts) | Calculators | Published | EN, VI | [#334](#idea-334) |
| Cocktail batch & party scaler | [/cocktail-batch-party-scaler](https://runlumi.app/webapps/cocktail-batch-party-scaler) · [manifest](../src/apps/cocktail-batch-party-scaler/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#380](#idea-380) |
| Neumorphism shadow generator | [/neumorphism-shadow-generator](https://runlumi.app/webapps/neumorphism-shadow-generator) · [manifest](../src/apps/neumorphism-shadow-generator/meta.ts) | Design & CSS | Published | EN, VI | [#205](#idea-205) |
| HTML heading outline extractor | [/html-heading-outline-extractor](https://runlumi.app/webapps/html-heading-outline-extractor) · [manifest](../src/apps/html-heading-outline-extractor/meta.ts) | Text & writing | Published | EN, VI | [#285](#idea-285) |
| Bill of sale PDF generator | [/bill-of-sale-pdf-generator](https://runlumi.app/webapps/bill-of-sale-pdf-generator) · [manifest](../src/apps/bill-of-sale-pdf-generator/meta.ts) | PDF & documents | Published | EN, VI | [#41](#idea-41) |
| Screen refresh rate tester | [/screen-refresh-rate-tester](https://runlumi.app/webapps/screen-refresh-rate-tester) · [manifest](../src/apps/screen-refresh-rate-tester/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#461](#idea-461) |
| Purchase order PDF builder | [/purchase-order-pdf-builder](https://runlumi.app/webapps/purchase-order-pdf-builder) · [manifest](../src/apps/purchase-order-pdf-builder/meta.ts) | PDF & documents | Published | EN, VI | [#37](#idea-37) |
| Roommate rent splitter | [/roommate-rent-splitter](https://runlumi.app/webapps/roommate-rent-splitter) · [manifest](../src/apps/roommate-rent-splitter/meta.ts) | Calculators | Published | EN, VI | [#341](#idea-341) |
| YAML ↔ JSON converter | [/yaml-json-converter](https://runlumi.app/webapps/yaml-json-converter) · [manifest](../src/apps/yaml-json-converter/meta.ts) | Developer & data | Published | EN, VI | [#158](#idea-158) |
| Kana & Hangul character trainer | [/kana-hangul-character-trainer](https://runlumi.app/webapps/kana-hangul-character-trainer) · [manifest](../src/apps/kana-hangul-character-trainer/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#442](#idea-442) |
| Icon stroke balance comparator | [/icon-stroke-balance-comparator](https://runlumi.app/webapps/icon-stroke-balance-comparator) · [manifest](../src/apps/icon-stroke-balance-comparator/meta.ts) | Design & CSS | Published | EN, VI | [#250](#idea-250) |
| Screenshot redactor & blur tool | [/screenshot-redact-blur-tool](https://runlumi.app/webapps/screenshot-redact-blur-tool) · [manifest](../src/apps/screenshot-redact-blur-tool/meta.ts) | Images & graphics | Published | EN, VI | [#66](#idea-66) |
| Column to CSV / SQL IN converter | [/column-to-csv-sql-in-converter](https://runlumi.app/webapps/column-to-csv-sql-in-converter) · [manifest](../src/apps/column-to-csv-sql-in-converter/meta.ts) | Text & writing | Published | EN, VI | [#270](#idea-270) |
| Local-first Kanban board | [/local-kanban-board](https://runlumi.app/webapps/local-kanban-board) · [manifest](../src/apps/local-kanban-board/meta.ts) | Timers & productivity | Published | EN, VI | [#494](#idea-494) |
| Tournament bracket maker | [/tournament-bracket-maker](https://runlumi.app/webapps/tournament-bracket-maker) · [manifest](../src/apps/tournament-bracket-maker/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#473](#idea-473) |
| JSON semantic diff viewer | [/json-semantic-diff-viewer](https://runlumi.app/webapps/json-semantic-diff-viewer) · [manifest](../src/apps/json-semantic-diff-viewer/meta.ts) | Developer & data | Published | EN, VI | [#169](#idea-169) |
| Reseller profit & fee calculator | [/reseller-profit-fee-calculator](https://runlumi.app/webapps/reseller-profit-fee-calculator) · [manifest](../src/apps/reseller-profit-fee-calculator/meta.ts) | Calculators | Published | EN, VI | [#331](#idea-331) |
| CSS accordion & tabs generator | [/css-accordion-tabs-generator](https://runlumi.app/webapps/css-accordion-tabs-generator) · [manifest](../src/apps/css-accordion-tabs-generator/meta.ts) | Design & CSS | Published | EN, VI | [#246](#idea-246) |
| Markdown to styled PDF exporter | [/markdown-styled-pdf-exporter](https://runlumi.app/webapps/markdown-styled-pdf-exporter) · [manifest](../src/apps/markdown-styled-pdf-exporter/meta.ts) | PDF & documents | Published | EN, VI | [#50](#idea-50) |
| Passport photo cropper & sheet | [/passport-photo-cropper-sheet](https://runlumi.app/webapps/passport-photo-cropper-sheet) · [manifest](../src/apps/passport-photo-cropper-sheet/meta.ts) | Images & graphics | Published | EN, VI | [#58](#idea-58) |
| Markdown table generator | [/markdown-table-generator](https://runlumi.app/webapps/markdown-table-generator) · [manifest](../src/apps/markdown-table-generator/meta.ts) | Text & writing | Published | EN, VI | [#199](#idea-199) |
| Click speed CPS tester | [/click-speed-cps-tester](https://runlumi.app/webapps/click-speed-cps-tester) · [manifest](../src/apps/click-speed-cps-tester/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#455](#idea-455) |
| Resistor color code decoder | [/resistor-color-code-decoder](https://runlumi.app/webapps/resistor-color-code-decoder) · [manifest](../src/apps/resistor-color-code-decoder/meta.ts) | Converters | Published | EN, VI | [#425](#idea-425) |
| StdDev, variance & Z-score calculator | [/stddev-variance-zscore-calculator](https://runlumi.app/webapps/stddev-variance-zscore-calculator) · [manifest](../src/apps/stddev-variance-zscore-calculator/meta.ts) | Calculators | Published | EN, VI | [#410](#idea-410) |
| Sprite sheet packer & CSS generator | [/sprite-sheet-packer-generator](https://runlumi.app/webapps/sprite-sheet-packer-generator) · [manifest](../src/apps/sprite-sheet-packer-generator/meta.ts) | Images & graphics | Published | EN, VI | [#99](#idea-99) |
| HTML table to CSS cards converter | [/html-table-to-css-cards](https://runlumi.app/webapps/html-table-to-css-cards) · [manifest](../src/apps/html-table-to-css-cards/meta.ts) | Design & CSS | Published | EN, VI | [#239](#idea-239) |
| Checkbook register PDF maker | [/checkbook-register-pdf-maker](https://runlumi.app/webapps/checkbook-register-pdf-maker) · [manifest](../src/apps/checkbook-register-pdf-maker/meta.ts) | PDF & documents | Published | EN, VI | [#48](#idea-48) |
| Wallpaper roll calculator | [/wallpaper-roll-calculator](https://runlumi.app/webapps/wallpaper-roll-calculator) · [manifest](../src/apps/wallpaper-roll-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#387](#idea-387) |
| Unicode text styler & reverser | [/unicode-text-styler-reverser](https://runlumi.app/webapps/unicode-text-styler-reverser) · [manifest](../src/apps/unicode-text-styler-reverser/meta.ts) | Text & writing | Published | EN, VI | [#266](#idea-266) |
| Viewport & PPI resolution detector | [/viewport-ppi-resolution-detector](https://runlumi.app/webapps/viewport-ppi-resolution-detector) · [manifest](../src/apps/viewport-ppi-resolution-detector/meta.ts) | Developer & data | Published | EN, VI | [#462](#idea-462) |
| Barcode generator (SVG & PNG) | [/barcode-generator-svg-png](https://runlumi.app/webapps/barcode-generator-svg-png) · [manifest](../src/apps/barcode-generator-svg-png/meta.ts) | Developer & data | Published | EN, VI | [#492](#idea-492) |
| Round-robin schedule generator | [/round-robin-schedule-generator](https://runlumi.app/webapps/round-robin-schedule-generator) · [manifest](../src/apps/round-robin-schedule-generator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#474](#idea-474) |
| CSV filter, deduplicator & sorter | [/csv-filter-dedupe-sorter](https://runlumi.app/webapps/csv-filter-dedupe-sorter) · [manifest](../src/apps/csv-filter-dedupe-sorter/meta.ts) | Developer & data | Published | EN, VI | [#157](#idea-157) |
| EXIF metadata viewer & stripper | [/exif-metadata-viewer-stripper](https://runlumi.app/webapps/exif-metadata-viewer-stripper) · [manifest](../src/apps/exif-metadata-viewer-stripper/meta.ts) | Images & graphics | Published | EN, VI | [#64](#idea-64) |
| Daily planner & time-blocking PDF | [/daily-planner-pdf-maker](https://runlumi.app/webapps/daily-planner-pdf-maker) · [manifest](../src/apps/daily-planner-pdf-maker/meta.ts) | PDF & documents | Published | EN, VI | [#47](#idea-47) |
| Stock average down & cost basis | [/stock-cost-basis-calculator](https://runlumi.app/webapps/stock-cost-basis-calculator) · [manifest](../src/apps/stock-cost-basis-calculator/meta.ts) | Calculators | Published | EN, VI | [#314](#idea-314) |
| Markdown live split-screen editor | [/markdown-live-split-editor](https://runlumi.app/webapps/markdown-live-split-editor) · [manifest](../src/apps/markdown-live-split-editor/meta.ts) | Text & writing | Published | EN, VI | [#264](#idea-264) |
| Mental math speed drill | [/mental-math-speed-drill](https://runlumi.app/webapps/mental-math-speed-drill) · [manifest](../src/apps/mental-math-speed-drill/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#437](#idea-437) |
| Eisenhower priority matrix | [/eisenhower-priority-matrix](https://runlumi.app/webapps/eisenhower-priority-matrix) · [manifest](../src/apps/eisenhower-priority-matrix/meta.ts) | Timers & productivity | Published | EN, VI | [#496](#idea-496) |
| Aim & reaction time benchmark | [/aim-reaction-time-benchmark](https://runlumi.app/webapps/aim-reaction-time-benchmark) · [manifest](../src/apps/aim-reaction-time-benchmark/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#454](#idea-454) |
| XML ↔ JSON formatter & validator | [/xml-json-formatter-validator](https://runlumi.app/webapps/xml-json-formatter-validator) · [manifest](../src/apps/xml-json-formatter-validator/meta.ts) | Developer & data | Published | EN, VI | [#160](#idea-160) |
| OG & Twitter card image maker | [/og-social-card-image-maker](https://runlumi.app/webapps/og-social-card-image-maker) · [manifest](../src/apps/og-social-card-image-maker/meta.ts) | Images & graphics | Published | EN, VI | [#88](#idea-88) |
| Rainwater catchment calculator | [/rainwater-catchment-calculator](https://runlumi.app/webapps/rainwater-catchment-calculator) · [manifest](../src/apps/rainwater-catchment-calculator/meta.ts) | Calculators | Published | EN, VI | [#391](#idea-391) |
| NDA template PDF generator | [/nda-template-pdf-generator](https://runlumi.app/webapps/nda-template-pdf-generator) · [manifest](../src/apps/nda-template-pdf-generator/meta.ts) | PDF & documents | Published | EN, VI | [#42](#idea-42) |
| Favicon dark/light tab previewer | [/favicon-tab-previewer](https://runlumi.app/webapps/favicon-tab-previewer) · [manifest](../src/apps/favicon-tab-previewer/meta.ts) | Design & CSS | Published | EN, VI | [#241](#idea-241) |
| CSS scrollbar styler generator | [/css-scrollbar-styler-generator](https://runlumi.app/webapps/css-scrollbar-styler-generator) · [manifest](../src/apps/css-scrollbar-styler-generator/meta.ts) | Design & CSS | Published | EN, VI | [#225](#idea-225) |
| Gamepad stick drift & deadzone tester | [/gamepad-stick-drift-tester](https://runlumi.app/webapps/gamepad-stick-drift-tester) · [manifest](../src/apps/gamepad-stick-drift-tester/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#459](#idea-459) |
| Docker Compose visual builder | [/docker-compose-visual-builder](https://runlumi.app/webapps/docker-compose-visual-builder) · [manifest](../src/apps/docker-compose-visual-builder/meta.ts) | Developer & data | Published | EN, VI | [#182](#idea-182) |
| TOML to JSON / YAML converter | [/toml-json-yaml-converter](https://runlumi.app/webapps/toml-json-yaml-converter) · [manifest](../src/apps/toml-json-yaml-converter/meta.ts) | Developer & data | Published | EN, VI | [#159](#idea-159) |
| Boolean truth table generator | [/boolean-truth-table-generator](https://runlumi.app/webapps/boolean-truth-table-generator) · [manifest](../src/apps/boolean-truth-table-generator/meta.ts) | Calculators | Published | EN, VI | [#445](#idea-445) |
| Halftone dot & CMYK rosette studio | [/halftone-dot-effect-generator](https://runlumi.app/webapps/halftone-dot-effect-generator) · [manifest](../src/apps/halftone-dot-effect-generator/meta.ts) | Images & graphics | Published | EN, VI | [#98](#idea-98) |
| Custom FPS crosshair generator | [/fps-crosshair-generator](https://runlumi.app/webapps/fps-crosshair-generator) · [manifest](../src/apps/fps-crosshair-generator/meta.ts) | Design & CSS | Published | EN, VI | [#453](#idea-453) |
| HIIT / Tabata interval timer | [/hiit-tabata-interval-timer](https://runlumi.app/webapps/hiit-tabata-interval-timer) · [manifest](../src/apps/hiit-tabata-interval-timer/meta.ts) | Timers & productivity | Published | EN, VI | [#480](#idea-480) |
| Readability score checker | [/readability-score-checker](https://runlumi.app/webapps/readability-score-checker) · [manifest](../src/apps/readability-score-checker/meta.ts) | Text & writing | Published | EN, VI | [#253](#idea-253) |
| CSP header builder & evaluator | [/csp-header-builder](https://runlumi.app/webapps/csp-header-builder) · [manifest](../src/apps/csp-header-builder/meta.ts) | Security & privacy | Published | EN, VI | [#184](#idea-184) |
| cURL to Fetch / Axios / Python | [/curl-code-converter](https://runlumi.app/webapps/curl-code-converter) · [manifest](../src/apps/curl-code-converter/meta.ts) | Developer & data | Published | EN, VI | [#179](#idea-179) |
| AES-256-GCM text encryptor | [/aes-gcm-text-encryptor](https://runlumi.app/webapps/aes-gcm-text-encryptor) · [manifest](../src/apps/aes-gcm-text-encryptor/meta.ts) | Security & privacy | Published | EN, VI | [#500](#idea-500) |
| Molarity & dilution calculator | [/molarity-dilution-calculator](https://runlumi.app/webapps/molarity-dilution-calculator) · [manifest](../src/apps/molarity-dilution-calculator/meta.ts) | Calculators | Published | EN, VI | [#422](#idea-422) |
| CSS-to-Tailwind converter | [/css-to-tailwind-converter](https://runlumi.app/webapps/css-to-tailwind-converter) · [manifest](../src/apps/css-to-tailwind-converter/meta.ts) | Design & CSS | Published | EN, VI | [#215](#idea-215) |
| GraphQL formatter & SDL explorer | [/graphql-query-formatter](https://runlumi.app/webapps/graphql-query-formatter) · [manifest](../src/apps/graphql-query-formatter/meta.ts) | Developer & data | Published | EN, VI | [#193](#idea-193) |
| HTML meta tag & OG generator | [/html-meta-tag-generator](https://runlumi.app/webapps/html-meta-tag-generator) · [manifest](../src/apps/html-meta-tag-generator/meta.ts) | Text & writing | Published | EN, VI | [#277](#idea-277) |
| PDF slide notes interleaver | [/pdf-slide-notes-interleaver](https://runlumi.app/webapps/pdf-slide-notes-interleaver) · [manifest](../src/apps/pdf-slide-notes-interleaver/meta.ts) | PDF & documents | Published | EN, VI | [#29](#idea-29) |
| Polyrhythm visualizer & audio loop player | [/polyrhythm-visualizer-player](https://runlumi.app/webapps/polyrhythm-visualizer-player) · [manifest](../src/apps/polyrhythm-visualizer-player/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#144](#idea-144) |
| CSS pure loading spinner & skeleton screen builder | [/css-spinner-skeleton-builder](https://runlumi.app/webapps/css-spinner-skeleton-builder) · [manifest](../src/apps/css-spinner-skeleton-builder/meta.ts) | Design & CSS | Published | EN, VI | [#223](#idea-223) |
| Sleep cycle & ideal wake-up calculator | [/sleep-cycle-calculator](https://runlumi.app/webapps/sleep-cycle-calculator) · [manifest](../src/apps/sleep-cycle-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#363](#idea-363) |
| Heart rate zones calculator | [/heart-rate-zones-calculator](https://runlumi.app/webapps/heart-rate-zones-calculator) · [manifest](../src/apps/heart-rate-zones-calculator/meta.ts) | Calculators | Published | EN, VI | [#359](#idea-359) |
| PX to REM / EM / VW unit converter | [/px-rem-em-vw-converter](https://runlumi.app/webapps/px-rem-em-vw-converter) · [manifest](../src/apps/px-rem-em-vw-converter/meta.ts) | Converters | Published | EN, VI | [#210](#idea-210) |
| Batch photo watermark adder | [/batch-photo-watermark-adder](https://runlumi.app/webapps/batch-photo-watermark-adder) · [manifest](../src/apps/batch-photo-watermark-adder/meta.ts) | Images & graphics | Published | EN, VI | [#65](#idea-65) |
| Novel / NaNoWriMo daily word goal pacer | [/novel-word-goal-pacer](https://runlumi.app/webapps/novel-word-goal-pacer) · [manifest](../src/apps/novel-word-goal-pacer/meta.ts) | Timers & productivity | Published | EN, VI | [#291](#idea-291) |
| Clean cover letter formatter & PDF exporter | [/cover-letter-pdf-exporter](https://runlumi.app/webapps/cover-letter-pdf-exporter) · [manifest](../src/apps/cover-letter-pdf-exporter/meta.ts) | PDF & documents | Published | EN, VI | [#39](#idea-39) |
| TDEE & daily calorie maintenance calculator | [/tdee-calorie-calculator](https://runlumi.app/webapps/tdee-calorie-calculator) · [manifest](../src/apps/tdee-calorie-calculator/meta.ts) | Calculators | Published | EN, VI | [#351](#idea-351) |
| Before / after split image slider & exporter | [/before-after-image-slider](https://runlumi.app/webapps/before-after-image-slider) · [manifest](../src/apps/before-after-image-slider/meta.ts) | Images & graphics | Published | EN, VI | [#71](#idea-71) |
| BibTeX formatter & citation key cleaner | [/bibtex-formatter-cleaner](https://runlumi.app/webapps/bibtex-formatter-cleaner) · [manifest](../src/apps/bibtex-formatter-cleaner/meta.ts) | Text & writing | Published | EN, VI | [#432](#idea-432) |
| Twitch emote & badge resizer | [/twitch-emote-badge-resizer](https://runlumi.app/webapps/twitch-emote-badge-resizer) · [manifest](../src/apps/twitch-emote-badge-resizer/meta.ts) | Images & graphics | Published | EN, VI | [#91](#idea-91) |
| Code typing speed test | [/code-typing-speed-test](https://runlumi.app/webapps/code-typing-speed-test) · [manifest](../src/apps/code-typing-speed-test/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#436](#idea-436) |
| OpenAPI / Swagger JSON-to-YAML & viewer | [/openapi-swagger-viewer](https://runlumi.app/webapps/openapi-swagger-viewer) · [manifest](../src/apps/openapi-swagger-viewer/meta.ts) | Developer & data | Published | EN, VI | [#194](#idea-194) |
| Strong custom password bulk generator | [/bulk-password-generator](https://runlumi.app/webapps/bulk-password-generator) · [manifest](../src/apps/bulk-password-generator/meta.ts) | Security & privacy | Published | EN, VI | [#298](#idea-298) |
| SAFE note post-money valuation & cap table calculator | [/safe-note-cap-table-calculator](https://runlumi.app/webapps/safe-note-cap-table-calculator) · [manifest](../src/apps/safe-note-cap-table-calculator/meta.ts) | Calculators | Published | EN, VI | [#320](#idea-320) |
| Flooring, tile & grout area + waste calculator | [/flooring-tile-grout-calculator](https://runlumi.app/webapps/flooring-tile-grout-calculator) · [manifest](../src/apps/flooring-tile-grout-calculator/meta.ts) | Calculators | Published | EN, VI | [#382](#idea-382) |
| YouTube thumbnail safe-zone & size checker | [/youtube-thumbnail-safe-zone](https://runlumi.app/webapps/youtube-thumbnail-safe-zone) · [manifest](../src/apps/youtube-thumbnail-safe-zone/meta.ts) | Images & graphics | Published | EN, VI | [#89](#idea-89) |
| Freelance estimate & quote PDF maker | [/freelance-quote-pdf-maker](https://runlumi.app/webapps/freelance-quote-pdf-maker) · [manifest](../src/apps/freelance-quote-pdf-maker/meta.ts) | PDF & documents | Published | EN, VI | [#34](#idea-34) |
| BMI & waist-to-height ratio calculator | [/bmi-waist-height-calculator](https://runlumi.app/webapps/bmi-waist-height-calculator) · [manifest](../src/apps/bmi-waist-height-calculator/meta.ts) | Calculators | Published | EN, VI | [#353](#idea-353) |
| Browser & phone frame mockup generator | [/browser-phone-mockup-generator](https://runlumi.app/webapps/browser-phone-mockup-generator) · [manifest](../src/apps/browser-phone-mockup-generator/meta.ts) | Design & CSS | Published | EN, VI | [#68](#idea-68) |
| Etsy listing, transaction & ad fee calculator | [/etsy-fee-profit-calculator](https://runlumi.app/webapps/etsy-fee-profit-calculator) · [manifest](../src/apps/etsy-fee-profit-calculator/meta.ts) | Calculators | Published | EN, VI | [#329](#idea-329) |
| HTML entity encoder / decoder | [/html-entity-encoder-decoder](https://runlumi.app/webapps/html-entity-encoder-decoder) · [manifest](../src/apps/html-entity-encoder-decoder/meta.ts) | Developer & data | Published | EN, VI | [#165](#idea-165) |
| Photo collage grid maker | [/photo-collage-grid-maker](https://runlumi.app/webapps/photo-collage-grid-maker) · [manifest](../src/apps/photo-collage-grid-maker/meta.ts) | Images & graphics | Published | EN, VI | [#70](#idea-70) |
| JPG / PNG / WebP to PDF combiner | [/images-to-pdf-combiner](https://runlumi.app/webapps/images-to-pdf-combiner) · [manifest](../src/apps/images-to-pdf-combiner/meta.ts) | PDF & documents | Published | EN, VI | [#10](#idea-10) |
| Image to printable coloring page converter | [/image-to-coloring-page](https://runlumi.app/webapps/image-to-coloring-page) · [manifest](../src/apps/image-to-coloring-page/meta.ts) | Images & graphics | Published | EN, VI | [#80](#idea-80) |
| Pregnancy due date & trimester milestone calculator | [/pregnancy-due-date-calculator](https://runlumi.app/webapps/pregnancy-due-date-calculator) · [manifest](../src/apps/pregnancy-due-date-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#366](#idea-366) |
| A/B test statistical significance & sample size calculator | [/ab-test-significance-calculator](https://runlumi.app/webapps/ab-test-significance-calculator) · [manifest](../src/apps/ab-test-significance-calculator/meta.ts) | Calculators | Published | EN, VI | [#336](#idea-336) |
| Circle of fifths interactive explorer | [/circle-of-fifths-explorer](https://runlumi.app/webapps/circle-of-fifths-explorer) · [manifest](../src/apps/circle-of-fifths-explorer/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#141](#idea-141) |
| YouTube AdSense & sponsorship revenue estimator | [/youtube-revenue-estimator](https://runlumi.app/webapps/youtube-revenue-estimator) · [manifest](../src/apps/youtube-revenue-estimator/meta.ts) | Calculators | Published | EN, VI | [#338](#idea-338) |
| Modular type scale visualizer | [/modular-type-scale-visualizer](https://runlumi.app/webapps/modular-type-scale-visualizer) · [manifest](../src/apps/modular-type-scale-visualizer/meta.ts) | Design & CSS | Published | EN, VI | [#209](#idea-209) |
| CSS linear, radial & conic gradient builder | [/css-gradient-builder](https://runlumi.app/webapps/css-gradient-builder) · [manifest](../src/apps/css-gradient-builder/meta.ts) | Design & CSS | Published | EN, VI | [#201](#idea-201) |
| JWT decoder & expiration inspector | [/jwt-decoder-inspector](https://runlumi.app/webapps/jwt-decoder-inspector) · [manifest](../src/apps/jwt-decoder-inspector/meta.ts) | Security & privacy | Published | EN, VI | [#162](#idea-162) |
| Static QR code generator | [/qr-code-generator-svg-png](https://runlumi.app/webapps/qr-code-generator-svg-png) · [manifest](../src/apps/qr-code-generator-svg-png/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#489](#idea-489) |
| Tier list maker | [/tier-list-maker](https://runlumi.app/webapps/tier-list-maker) · [manifest](../src/apps/tier-list-maker/meta.ts) | Images & graphics | Published | EN, VI | [#94](#idea-94) |
| SHA-256 / SHA-512 / MD5 file checksum verifier | [/file-checksum-verifier](https://runlumi.app/webapps/file-checksum-verifier) · [manifest](../src/apps/file-checksum-verifier/meta.ts) | Security & privacy | Published | EN, VI | [#172](#idea-172) |
| Venn diagram SVG maker | [/venn-diagram-svg-maker](https://runlumi.app/webapps/venn-diagram-svg-maker) · [manifest](../src/apps/venn-diagram-svg-maker/meta.ts) | Design & CSS | Published | EN, VI | [#446](#idea-446) |
| Meme generator | [/meme-generator](https://runlumi.app/webapps/meme-generator) · [manifest](../src/apps/meme-generator/meta.ts) | Images & graphics | Published | EN, VI | [#93](#idea-93) |
| US Navy body fat percentage estimator | [/navy-body-fat-calculator](https://runlumi.app/webapps/navy-body-fat-calculator) · [manifest](../src/apps/navy-body-fat-calculator/meta.ts) | Calculators | Published | EN, VI | [#354](#idea-354) |
| Flip, mirror & rotate images in bulk | [/bulk-image-flip-rotate](https://runlumi.app/webapps/bulk-image-flip-rotate) · [manifest](../src/apps/bulk-image-flip-rotate/meta.ts) | Images & graphics | Published | EN, VI | [#72](#idea-72) |
| Break-even point calculator | [/break-even-point-calculator](https://runlumi.app/webapps/break-even-point-calculator) · [manifest](../src/apps/break-even-point-calculator/meta.ts) | Calculators | Published | EN, VI | [#323](#idea-323) |
| Subscription audit & annual leak calculator | [/subscription-audit-calculator](https://runlumi.app/webapps/subscription-audit-calculator) · [manifest](../src/apps/subscription-audit-calculator/meta.ts) | Calculators | Published | EN, VI | [#345](#idea-345) |
| Baking pan size substitution & batter converter | [/baking-pan-size-converter](https://runlumi.app/webapps/baking-pan-size-converter) · [manifest](../src/apps/baking-pan-size-converter/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#376](#idea-376) |
| Bulk image resizer | [/bulk-image-resizer](https://runlumi.app/webapps/bulk-image-resizer) · [manifest](../src/apps/bulk-image-resizer/meta.ts) | Images & graphics | Published | EN, VI | [#56](#idea-56) |
| Image eyedropper / pixel color picker | [/image-eyedropper-color-picker](https://runlumi.app/webapps/image-eyedropper-color-picker) · [manifest](../src/apps/image-eyedropper-color-picker/meta.ts) | Design & CSS | Published | EN, VI | [#74](#idea-74) |
| Dog & cat age to human years calculator | [/pet-age-human-years-calculator](https://runlumi.app/webapps/pet-age-human-years-calculator) · [manifest](../src/apps/pet-age-human-years-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#369](#idea-369) |
| Design token exporter | [/design-token-exporter](https://runlumi.app/webapps/design-token-exporter) · [manifest](../src/apps/design-token-exporter/meta.ts) | Design & CSS | Published | EN, VI | [#236](#idea-236) |
| CSS striped & repeating background pattern maker | [/css-stripe-pattern-maker](https://runlumi.app/webapps/css-stripe-pattern-maker) · [manifest](../src/apps/css-stripe-pattern-maker/meta.ts) | Design & CSS | Published | EN, VI | [#226](#idea-226) |
| Merge PDF offline | [/merge-pdf-offline](https://runlumi.app/webapps/merge-pdf-offline) · [manifest](../src/apps/merge-pdf-offline/meta.ts) | PDF & documents | Published | EN, VI | [#1](#idea-1) |
| Posterize PDF (tile one page across multiple sheets) | [/posterize-pdf-tiler](https://runlumi.app/webapps/posterize-pdf-tiler) · [manifest](../src/apps/posterize-pdf-tiler/meta.ts) | PDF & documents | Published | EN, VI | [#28](#idea-28) |
| Add blurred background (4:3 to 9:16 vertical converter) | [/blurred-background-vertical-crop](https://runlumi.app/webapps/blurred-background-vertical-crop) · [manifest](../src/apps/blurred-background-vertical-crop/meta.ts) | Images & graphics | Published | EN, VI | [#62](#idea-62) |
| Custom bingo card image & PDF generator | [/custom-bingo-card-generator](https://runlumi.app/webapps/custom-bingo-card-generator) · [manifest](../src/apps/custom-bingo-card-generator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#96](#idea-96) |
| Sprite sheet slicer into individual frames | [/sprite-sheet-slicer](https://runlumi.app/webapps/sprite-sheet-slicer) · [manifest](../src/apps/sprite-sheet-slicer/meta.ts) | Images & graphics | Published | EN, VI | [#100](#idea-100) |
| Microphone input test & live decibel meter | [/microphone-decibel-meter](https://runlumi.app/webapps/microphone-decibel-meter) · [manifest](../src/apps/microphone-decibel-meter/meta.ts) | Audio, video & subtitles | Published | EN, VI | [#136](#idea-136) |
| Harmonious color palette generator | [/color-harmony-palette-generator](https://runlumi.app/webapps/color-harmony-palette-generator) · [manifest](../src/apps/color-harmony-palette-generator/meta.ts) | Design & CSS | Published | EN, VI | [#216](#idea-216) |
| Daily water intake & hydration calculator | [/daily-water-intake-calculator](https://runlumi.app/webapps/daily-water-intake-calculator) · [manifest](../src/apps/daily-water-intake-calculator/meta.ts) | Everyday & lifestyle | Published | EN, VI | [#362](#idea-362) |

## Idea backlog

Each row retains its source number and title. Unless explicitly linked, the status is **Idea** and languages are **not built** (EN and VI are targets). A linked row has an existing related app; see its note for the unbuilt scope.

### Review before implementation

- PDF redaction and signing, legal forms, health, finance, security, accessibility, and hardware diagnostics need specific accuracy and safety review. A visual mask is not proof that PDF content was removed.
- Currency, tax, platform fees, medical guidance, and platform-specific sizes can change; verify current sources and jurisdiction before release.
- Browser capabilities, codecs, file sizes, compute limits, and offline behavior vary. Network requests and private data handling must be tested; no claim of zero operating cost is established.
- Encryption and password-related tools require established libraries and careful design; a share link must not expose secrets unintentionally.

### 1. PDF & Document Tools (1–50)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-1"></a>1 | Merge PDF Offline (No Upload) | [Covered](../src/apps/merge-pdf-offline/meta.ts) — Multi-PDF queue, page ranges, duplex interleaving, bookmarks, assembly SVG & lazy pdf-lib | EN, VI |
| <a id="idea-2"></a>2 | Split PDF by Page Range | Idea | Not built |
| <a id="idea-3"></a>3 | Extract Single Pages from PDF | [Covered](../src/apps/pdf-page-extractor/meta.ts) — Covered by the shipped local PDF page extractor (lazy `pdf-lib`, range/odd/even/all selection, clickable page chips & zero uploads). | EN, VI in existing tool |
| <a id="idea-4"></a>4 | Delete Specific Pages from PDF | Idea | Not built |
| <a id="idea-5"></a>5 | Reorder & Drag-and-Drop PDF Pages | [Covered](../src/apps/pdf-page-reorder/meta.ts) — drag-and-drop & keyboard PDF page reorder, rotate, duplicate, delete, undo, custom order parser, and lazy `pdf-lib` export | EN, VI |
| <a id="idea-6"></a>6 | Rotate PDF Pages Permanently | [Covered](../src/apps/pdf-rotator/meta.ts) — Covered by the shipped local PDF rotator (lazy `pdf-lib`, bulk all/odd/even/range & per-page rotation with zero uploads). | EN, VI in existing tool |
| <a id="idea-7"></a>7 | Compress PDF to Target Size (Under 1MB / 2MB) | Idea | Not built |
| <a id="idea-8"></a>8 | PDF to JPG High-DPI Converter | Idea | Not built |
| <a id="idea-9"></a>9 | PDF to PNG Transparent Background Extractor | Idea | Not built |
| <a id="idea-10"></a>10 | JPG / PNG / WebP to PDF Combiner | [Covered](../src/apps/images-to-pdf-combiner/meta.ts) — Multi-image reorder/rotate queue, 1/2/4-up packing, JPEG optimizer, preview SVG & lazy pdf-lib | EN, VI |
| <a id="idea-11"></a>11 | Add Page Numbers to PDF | [Covered](../src/apps/pdf-page-numbers/meta.ts) — Covered by the shipped local PDF page numbering tool (lazy `pdf-lib`, 6 positions, 6 formats incl. Roman, cover skip & zero uploads). | EN, VI in existing tool |
| <a id="idea-12"></a>12 | Add Custom Text or Logo Watermark to PDF | [Covered](../src/apps/pdf-watermark-tool/meta.ts) — lazy pdf-lib text/logo watermark, diagonal/tiled/9-point & SVG preview | EN, VI |
| <a id="idea-13"></a>13 | Flatten PDF Form Fields | Idea | Not built |
| <a id="idea-14"></a>14 | Redact & Black Out Sensitive Text in PDF | Idea | Not built |
| <a id="idea-15"></a>15 | Crop PDF Margins (Single or Bulk) | Idea | Not built |
| <a id="idea-16"></a>16 | Resize PDF to A4 / US Letter | [Covered](../src/apps/pdf-page-resizer/meta.ts) — lazy `pdf-lib` page resizer supporting A4/Letter/Legal/A3/A5/Tabloid/B5/custom, fit modes, margins, and SVG preview | EN, VI |
| <a id="idea-17"></a>17 | Invert PDF Colors (Dark Mode for Printing/Reading) | Idea | Not built |
| <a id="idea-18"></a>18 | Convert Color PDF to Grayscale / Black & White | Idea | Not built |
| <a id="idea-19"></a>19 | Two-Up / N-Up PDF Booklet Imposition Maker | Idea | Not built |
| <a id="idea-20"></a>20 | Side-by-Side PDF Visual Diff Checker | Idea | Not built |
| <a id="idea-21"></a>21 | PDF Metadata Viewer & Stripper | [Covered](../src/apps/pdf-metadata-stripper/meta.ts) — lazy pdf-lib Info/XMP viewer, risk auditor, editor & stripper | EN, VI |
| <a id="idea-22"></a>22 | Fill & Sign PDF Locally (Draw or Type Signature) | Idea | Not built |
| <a id="idea-23"></a>23 | Extract All Embedded Images from PDF | Idea | Not built |
| <a id="idea-24"></a>24 | Extract Plain Text from PDF Locally | Idea | Not built |
| <a id="idea-25"></a>25 | Count Words & Characters in PDF | Idea | Not built |
| <a id="idea-26"></a>26 | Combine Bank Statements into One PDF | Idea | Not built |
| <a id="idea-27"></a>27 | Split Multi-Page Scanned Receipts into Individual PDFs | Idea | Not built |
| <a id="idea-28"></a>28 | Posterize PDF (Tile One Page Across Multiple Sheets) | [Covered](../src/apps/posterize-pdf-tiler/meta.ts) — Grid/scale/width tiling, overlap tabs, cut marks, cover map, blueprint SVG & lazy pdf-lib | EN, VI |
| <a id="idea-29"></a>29 | Add Blank Notes Pages Between PDF Slides | [Covered](../src/apps/pdf-slide-notes-interleaver/meta.ts) — Vector note interleaving & 2-up handouts, 6 styles, demo deck & lazy pdf-lib | EN, VI |
| <a id="idea-30"></a>30 | PDF Bookmark / Table of Contents Editor | Idea | Not built |
| <a id="idea-31"></a>31 | Remove Password from User-Unlocked PDF | Idea | Not built |
| <a id="idea-32"></a>32 | Client-Side PDF Encrypt / Password Protect | Idea | Not built |
| <a id="idea-33"></a>33 | Free No-Signup Invoice PDF Generator | [Covered](../src/apps/invoice-pdf-generator/meta.ts) — 3 PDF themes, per-line tax/discount/deposit math, portable JSON draft save/load, live preview, and lazy `pdf-lib` export | EN, VI |
| <a id="idea-34"></a>34 | Freelance Estimate & Quote PDF Maker | [Covered](../src/apps/freelance-quote-pdf-maker/meta.ts) — 3 editorial templates, optional add-ons, deposit & milestones, acceptance lines & lazy pdf-lib | EN, VI |
| <a id="idea-35"></a>35 | Simple Cash Receipt Generator | [Covered](../src/apps/cash-receipt-generator/meta.ts) — itemized receipt builder, number-to-words summary, tax/discount/change math, live preview, and client-side lazy `pdf-lib` export | EN, VI |
| <a id="idea-36"></a>36 | Packing Slip & Shipping Label Creator | [Covered](../src/apps/packing-slip-creator/meta.ts) — itemized packing slip & 4×6 thermal label creator with backorder tracking, weights, live preview, and lazy `pdf-lib` export | EN, VI |
| <a id="idea-37"></a>37 | Purchase Order PDF Builder | [Covered](../src/apps/purchase-order-pdf-builder/meta.ts) — Multi-page vector pdf-lib POs, SKU line items, 4 themes, CSV export & 3 presets | EN, VI |
| <a id="idea-38"></a>38 | Minimalist ATS Resume PDF Builder (Markdown/Form) | [Covered](../src/apps/ats-resume-builder/meta.ts) — dual Form & Markdown editor, 8 concrete ATS checks, portable JSON drafts, live preview, and lazy `pdf-lib` single-column PDF | EN, VI |
| <a id="idea-39"></a>39 | Clean Cover Letter Formatter & PDF Exporter | [Covered](../src/apps/cover-letter-pdf-exporter/meta.ts) — 4 editorial templates, cliché & JD keyword checker, signature pad & lazy pdf-lib export | EN, VI |
| <a id="idea-40"></a>40 | Printable Rent Receipt Generator | Idea | Not built |
| <a id="idea-41"></a>41 | Bill of Sale Form & PDF Generator | [Covered](../src/apps/bill-of-sale-pdf-generator/meta.ts) — 5 transaction templates, legal amount-to-words, canvas signatures & lazy vector pdf-lib | EN, VI |
| <a id="idea-42"></a>42 | Non-Disclosure Agreement (NDA) Template Filler | [Covered](../src/apps/nda-template-pdf-generator/meta.ts) — Mutual/One-Way NDA clause builder, canvas signatures & lazy vector pdf-lib export | EN, VI |
| <a id="idea-43"></a>43 | Contractor W-9 / Simple Timesheet PDF Maker | Idea | Not built |
| <a id="idea-44"></a>44 | Printable Calendar PDF Generator (Monthly/Yearly) | [Covered](../src/apps/printable-calendar-generator/meta.ts) — Covered by the shipped Printable calendar PDF generator | EN, VI in existing tool |
| <a id="idea-45"></a>45 | Custom Graph Paper & Dot Grid PDF Generator | [Covered](../src/apps/graph-paper-pdf/meta.ts) — Covered by the shipped printable graph paper & dot grid PDF generator (lazy `pdf-lib`, 5 patterns incl. isometric/hex, A4/Letter/A5/Legal & live SVG preview). | EN, VI in existing tool |
| <a id="idea-46"></a>46 | Printable Music Staff / Guitar Tab Sheet Maker | [Covered](../src/apps/music-staff-tab-sheet-maker/meta.ts) — 8 vector PDF templates (Treble, Bass, Grand, TAB, Drum, Chords) | EN, VI |
| <a id="idea-47"></a>47 | Printable Daily Planner & Time-Blocking Sheet Maker | [Covered](../src/apps/daily-planner-pdf-maker/meta.ts) — 4 archetypes, 1–14 day auto-dated blank packs, SVG preview & lazy vector pdf-lib | EN, VI |
| <a id="idea-48"></a>48 | Printable Checkbook Register / Budget Sheet Maker | [Covered](../src/apps/checkbook-register-pdf-maker/meta.ts) — Running-balance ledger, bank reconciliation, blank packs & lazy vector pdf-lib | EN, VI |
| <a id="idea-49"></a>49 | HTML to Clean Print-Ready PDF Converter | Idea | Not built |
| <a id="idea-50"></a>50 | Markdown to Styled PDF Exporter | [Covered](../src/apps/markdown-styled-pdf-exporter/meta.ts) — AST Markdown parser, 5 editorial themes, auto-TOC & lazy vector pdf-lib export | EN, VI |

### 2. Image, SVG & Visual Asset Tools (51–100)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-51"></a>51 | Bulk Image Compressor (JPG/PNG/WebP) | [Related](../src/apps/image-compressor/meta.ts) — Related; single-image JPEG/WebP export exists, batch remains unbuilt | EN, VI in existing tool; remainder not built |
| <a id="idea-52"></a>52 | HEIC to JPG / PNG Offline Converter | Idea | Not built |
| <a id="idea-53"></a>53 | WebP to PNG / JPG Batch Converter | Idea | Not built |
| <a id="idea-54"></a>54 | AVIF to JPG / PNG Converter | Idea | Not built |
| <a id="idea-55"></a>55 | PNG to Transparent ICO / Favicon Pack Generator | Idea | Not built |
| <a id="idea-56"></a>56 | Bulk Image Resizer by Pixels or Percentage | [Covered](../src/apps/bulk-image-resizer/meta.ts) — 6 resize modes, upscale guard, step-halving downscaler, savings SVG & pure-TS ZIP export | EN, VI |
| <a id="idea-57"></a>57 | Resize Image to Exact KB (e.g., Under 50KB / 200KB) | Idea | Not built |
| <a id="idea-58"></a>58 | Passport & Visa Photo Cropper + 4x6 Print Sheet Maker | [Covered](../src/apps/passport-photo-cropper-sheet/meta.ts) — 10 country/visa specs, biometric guide canvas & 300/600 DPI 4×6/A4 sheet packer | EN, VI |
| <a id="idea-59"></a>59 | Circle Profile Picture (PFP) Cropper with Border | [Covered](../src/apps/circle-pfp-cropper/meta.ts) — interactive Canvas circular crop with zoom/pan/rotate/flip, solid/gradient/ring borders, social previews, and PNG/WebP export | EN, VI |
| <a id="idea-60"></a>60 | Instagram Carousel Seamless Image Splitter | [Covered](../src/apps/carousel-image-splitter/meta.ts) — Canvas seamless panorama splitter with aspect presets, cover/contain, seam overlap, live guides, and PNG/JPEG/WebP downloads | EN, VI |
| <a id="idea-61"></a>61 | Instagram 3x3 Grid Photo Splitter | Idea | Not built |
| <a id="idea-62"></a>62 | Add Blurred Background (4:3 to 9:16 Vertical Converter) | [Covered](../src/apps/blurred-background-vertical-crop/meta.ts) — 6 social aspect ratios, blurred/gradient/mat backdrops, safe-zone guides & batch export | EN, VI |
| <a id="idea-63"></a>63 | Add White Polaroid / Gallery Frame to Photos | [Covered](../src/apps/polaroid-gallery-frame-maker/meta.ts) — Polaroid, SX-70, Instax Mini & gallery mat frame compositor | EN, VI |
| <a id="idea-64"></a>64 | EXIF Metadata Viewer & Privacy Stripper | [Covered](../src/apps/exif-metadata-viewer-stripper/meta.ts) — Binary JPEG/PNG/WebP EXIF+GPS inspector, risk score & lossless metadata stripper | EN, VI |
| <a id="idea-65"></a>65 | Batch Photo Watermark Adder | [Covered](../src/apps/batch-photo-watermark-adder/meta.ts) — 9-point anchor & tiled proofing grid, text/logo modes, pill badge & 30-photo batch export | EN, VI |
| <a id="idea-66"></a>66 | Blur Faces / Pixelate Sensitive Areas in Screenshots | [Covered](../src/apps/screenshot-redact-blur-tool/meta.ts) — Irreversible pixelate/box-blur/solid/scramble RGBA redaction & EXIF-free export | EN, VI |
| <a id="idea-67"></a>67 | Code & App Screenshot Beautifier (Background + Shadow) | [Covered](../src/apps/screenshot-beautifier/meta.ts) — Canvas mockup studio with Ctrl+V paste, chrome & 2× PNG | EN, VI |
| <a id="idea-68"></a>68 | Browser & Phone Frame Mockup Generator | [Covered](../src/apps/browser-phone-mockup-generator/meta.ts) — 6 device frames, 8 gradient backdrops, procedural UI demo & 1x/2x/3x local export | EN, VI |
| <a id="idea-69"></a>69 | Combine Multiple Images Vertically or Horizontally | Idea | Not built |
| <a id="idea-70"></a>70 | Photo Collage Grid Maker (No Watermark) | [Covered](../src/apps/photo-collage-grid-maker/meta.ts) — 14 layouts (2–6 photos), drag-to-pan cell editor, caption bar & 3000px watermark-free export | EN, VI |
| <a id="idea-71"></a>71 | Before / After Split Image Slider & Exporter | [Covered](../src/apps/before-after-image-slider/meta.ts) — Vertical/horizontal/diagonal wipe, diff heatmap, demo architectural pair & HTML/PNG exporters | EN, VI |
| <a id="idea-72"></a>72 | Flip, Mirror & Rotate Images in Bulk | [Covered](../src/apps/bulk-image-flip-rotate/meta.ts) — Batch 90°/flip/straighten ±45°, auto-crop inscribed box, demo cards & pure-TS ZIP export | EN, VI |
| <a id="idea-73"></a>73 | Image Color Palette Extractor (Hex/RGB/HSL) | [Covered](../src/apps/image-palette-extractor/meta.ts) — Median-Cut quantizer, WCAG 2.1 contrast matrix, CSS/Tailwind/JSON/SCSS/CSV export, and PNG swatch card | EN, VI |
| <a id="idea-74"></a>74 | Image Eyedropper / Pixel Color Picker | [Covered](../src/apps/image-eyedropper-color-picker/meta.ts) — 11×11 pixel loupe, area averaging, median-cut palette, WCAG/APCA & CVD simulation | EN, VI |
| <a id="idea-75"></a>75 | Image to Base64 Data URI Converter | [Covered](../src/apps/image-to-base64-converter/meta.ts) — Canvas pre-encode optimizer, 6 snippet tabs, 10/50 KB perf warnings, and reverse Data URI decoder | EN, VI |
| <a id="idea-76"></a>76 | Base64 String to Downloadable Image Decoder | Idea | Not built |
| <a id="idea-77"></a>77 | Black & White / Duotone Photo Filter Tool | [Covered](../src/apps/duotone-photo-filter/meta.ts) — Covered by the shipped Duotone photo filter | EN, VI in existing tool |
| <a id="idea-78"></a>78 | Photo to Retro Pixel Art Converter | [Covered](../src/apps/pixel-art-converter/meta.ts) — Covered by the shipped Pixel art converter | EN, VI in existing tool |
| <a id="idea-79"></a>79 | Image to ASCII Art Generator | [Covered](../src/apps/image-to-ascii-art/meta.ts) — Canvas ASCII & 2×4 Unicode Braille converter with ramp presets, brightness/contrast/invert, and TXT/HTML export | EN, VI |
| <a id="idea-80"></a>80 | Image to Printable Coloring Page (Line Art) Converter | [Covered](../src/apps/image-to-coloring-page/meta.ts) — 4 edge/sketch algorithms (XDoG/Sobel/Pencil/Stencil), speckle cleanup, split curtain & 200 DPI print sheet | EN, VI |
| <a id="idea-81"></a>81 | SVG Optimizer & Metadata Cleaner (SVGO) | [Covered](../src/apps/svg-optimizer-cleaner/meta.ts) — 11 pure TS passes, XSS sanitizer, data-URI preview & byte stats | EN, VI |
| <a id="idea-82"></a>82 | SVG to High-Res PNG / JPG Converter | [Covered](../src/apps/svg-to-png-converter/meta.ts) — safe sanitized SVG rasterizer with 1×–8× scale/custom dimensions, padding, PNG/JPG/WebP, and Data URL copy | EN, VI |
| <a id="idea-83"></a>83 | Raster PNG / JPG to SVG Vector Tracer | [Covered](../src/apps/raster-to-svg-tracer/meta.ts) — sub-pixel Marching Squares, RDP simplification, Chaikin smoothing, monochrome & multi-layer color SVG tracing | EN, VI |
| <a id="idea-84"></a>84 | SVG Color Replacer & Bulk Recolorer | [Covered](../src/apps/svg-color-replacer/meta.ts) — Covered by the shipped context-aware SVG color replacer (hex/RGB/named, `currentColor`, grayscale, invert, atomic swap & safe Blob preview). | EN, VI in existing tool |
| <a id="idea-85"></a>85 | SVG Path Visualizer & Coordinate Simplifier | [Covered](../src/apps/svg-path-visualizer-simplifier/meta.ts) — full SVG d parser, Bézier handles SVG, abs↔rel & RDP simplifier | EN, VI |
| <a id="idea-86"></a>86 | App Store & Play Store App Icon Pack Resizer | Idea | Not built |
| <a id="idea-87"></a>87 | Chrome Extension Icon Set Generator | Idea | Not built |
| <a id="idea-88"></a>88 | Open Graph (OG) & Twitter Card Image Maker | [Covered](../src/apps/og-social-card-image-maker/meta.ts) — 6 editorial Canvas templates, 8 AAA palettes, safe zones & OG/Twitter meta tags | EN, VI |
| <a id="idea-89"></a>89 | YouTube Thumbnail Safe-Zone & Size Checker | [Covered](../src/apps/youtube-thumbnail-safe-zone/meta.ts) — Dynamic timestamp & UI overlays, 4 feed mockups, A/B compare, 2MB compression & audit PNG | EN, VI |
| <a id="idea-90"></a>90 | YouTube Banner Cross-Device Safe Area Previewer | Idea | Not built |
| <a id="idea-91"></a>91 | Twitch Emote & Badge Resizer (28/56/112px) | [Covered](../src/apps/twitch-emote-badge-resizer/meta.ts) — 6 platform size packs, auto-trim, outline, live Twitch/Discord chat preview & ZIP export | EN, VI |
| <a id="idea-92"></a>92 | Discord Sticker & Server Icon Resizer | Idea | Not built |
| <a id="idea-93"></a>93 | Meme Generator (Zero Watermark, Local Upload) | [Covered](../src/apps/meme-generator/meta.ts) — 6 procedural templates, draggable text layers, header caption bars & 2x local export | EN, VI |
| <a id="idea-94"></a>94 | Tier List Maker (Export PNG + Save JSON) | [Covered](../src/apps/tier-list-maker/meta.ts) — Drag-and-drop & keyboard tier ranking, image/text cards, JSON backup & zero-watermark PNG | EN, VI |
| <a id="idea-95"></a>95 | Alignment Chart (3x3) Image Maker | Idea | Not built |
| <a id="idea-96"></a>96 | Custom Bingo Card Image & PDF Generator | [Covered](../src/apps/custom-bingo-card-generator/meta.ts) — Custom words & 1–75/1–90 numbers, seeded decks, live caller, dab preview & lazy pdf-lib | EN, VI |
| <a id="idea-97"></a>97 | Printable Flashcard Sheet Image Maker | Idea | Not built |
| <a id="idea-98"></a>98 | Stereogram / Halftone Dot Effect Image Generator | [Covered](../src/apps/halftone-dot-effect-generator/meta.ts) — Mono/duotone/4-plate CMYK rosette (15°/75°/0°/45°), Bayer dither & vector SVG | EN, VI |
| <a id="idea-99"></a>99 | Sprite Sheet Packer & CSS Coordinate Generator | [Covered](../src/apps/sprite-sheet-packer-generator/meta.ts) — Guillotine/Shelf/Grid packer, POT sizing, edge extrude & CSS/SCSS/JSON atlas | EN, VI |
| <a id="idea-100"></a>100 | Sprite Sheet Slicer into Individual Frames | [Covered](../src/apps/sprite-sheet-slicer/meta.ts) — Cols/rows or px+margin slicing, pixel-art bot demo, FPS player, atlas.json & ZIP export | EN, VI |

### 3. Audio, Video & Subtitle Micro-Tools (101–150)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-101"></a>101 | Browser Audio Trimmer & Cutter (MP3/WAV) | Idea | Not built |
| <a id="idea-102"></a>102 | Audio Merger / Joiner (Concatenate Tracks) | Idea | Not built |
| <a id="idea-103"></a>103 | WAV to MP3 / OGG / M4A Client-Side Converter | Idea | Not built |
| <a id="idea-104"></a>104 | Audio Volume Booster & Peak Normalizer | Idea | Not built |
| <a id="idea-105"></a>105 | Audio Speed & Pitch Changer (Without Distortion) | Idea | Not built |
| <a id="idea-106"></a>106 | Audio Fade-In / Fade-Out Editor | Idea | Not built |
| <a id="idea-107"></a>107 | Reverse Audio Clip Generator | Idea | Not built |
| <a id="idea-108"></a>108 | Extract Audio Track (MP3/WAV) from Video File | Idea | Not built |
| <a id="idea-109"></a>109 | Remove / Mute Audio Track from Video | Idea | Not built |
| <a id="idea-110"></a>110 | MP4 to Animated GIF Converter (Custom FPS & Width) | Idea | Not built |
| <a id="idea-111"></a>111 | GIF to MP4 / WebM Converter | Idea | Not built |
| <a id="idea-112"></a>112 | GIF Frame Extractor & Speed Editor | Idea | Not built |
| <a id="idea-113"></a>113 | Video Trimmer & Clip Cutter (WASM) | Idea | Not built |
| <a id="idea-114"></a>114 | Video Compressor for Discord (Under 10MB / 25MB) | Idea | Not built |
| <a id="idea-115"></a>115 | Video to Vertical 9:16 Cropper | Idea | Not built |
| <a id="idea-116"></a>116 | Extract High-Res Still Frames from Video | Idea | Not built |
| <a id="idea-117"></a>117 | Screen & Webcam Local Recorder (WebM/MP4 Export) | Idea | Not built |
| <a id="idea-118"></a>118 | Voice Memo Recorder with Waveform & Trim | Idea | Not built |
| <a id="idea-119"></a>119 | SRT Subtitle Time Shifter & Sync Fixer | [Covered](../src/apps/subtitle-shifter/meta.ts) — Covered by the shipped SRT shifter | EN, VI in existing tool |
| <a id="idea-120"></a>120 | SRT to VTT / TXT Subtitle Converter | Idea | Not built |
| <a id="idea-121"></a>121 | VTT to SRT Converter | [Covered](../src/apps/vtt-to-srt-converter/meta.ts) — bidirectional WebVTT ↔ SRT converter stripping STYLE/NOTE/REGION blocks, cue settings, tags, time shifting, and BOM option | EN, VI |
| <a id="idea-122"></a>122 | Subtitle Line Length & Reading Speed (CPS) Checker | [Covered](../src/apps/subtitle-cps-checker/meta.ts) — Covered by the shipped SRT/VTT CPS & line-length QA checker (Netflix/BBC/YouTube presets, tag stripping & CSV report). | EN, VI in existing tool |
| <a id="idea-123"></a>123 | Merge Two SRT Files into Dual-Language Subtitles | [Covered](../src/apps/dual-subtitle-merger/meta.ts) — Covered by the shipped dual-language SRT/VTT merger (overlap/timeline matching, offset shift, italic/color tags & local file import). | EN, VI in existing tool |
| <a id="idea-124"></a>124 | Strip Timestamps from Subtitles to Clean Transcript | [Covered](../src/apps/subtitle-to-transcript/meta.ts) — SRT/VTT/SBV/ASS parser, tag & sound-cue cleaner, rolling YouTube caption deduplicator, paragraph merger, TXT/MD export | EN, VI |
| <a id="idea-125"></a>125 | Podcast Chapter Timestamp Formatter | [Covered](../src/apps/podcast-chapter-formatter/meta.ts) — Covered by the shipped podcast chapter timestamp formatter (YouTube, Podcasting 2.0 JSON, Podlove XML, Markdown, offset & validation). | EN, VI in existing tool |
| <a id="idea-126"></a>126 | YouTube Description Timestamp Validator & Generator | [Covered](../src/apps/youtube-timestamp-validator/meta.ts) — validates YouTube chapter rules, timeline preview, auto-fix/shift/sort, and TXT/CSV export | EN, VI |
| <a id="idea-127"></a>127 | Online Metronome with Subdivision & Accent Controls | [Covered](../src/apps/online-metronome/meta.ts) — lookahead Web Audio, swing, accent matrix & gap trainer | EN, VI |
| <a id="idea-128"></a>128 | Tap Tempo BPM Counter & Delay-ms Calculator | [Covered](../src/apps/tap-tempo-bpm/meta.ts) — Covered by the shipped tap tempo BPM counter & delay-ms/Hz calculator (Web Audio metronome, straight/dotted/triplet table & presets). | EN, VI in existing tool |
| <a id="idea-129"></a>129 | Chromatic Instrument Tuner (Guitar/Ukulele/Violin) | Idea | Not built |
| <a id="idea-130"></a>130 | Pure Tone & Sine/Square/Sawtooth Frequency Generator | [Covered](../src/apps/tone-generator/meta.ts) — Covered by the shipped Web Audio tone generator (4 waveforms, hearing-safe 25% default, note/wavelength readouts, SVG preview & `.wav` export). | EN, VI in existing tool |
| <a id="idea-131"></a>131 | Binaural Beats & Isochronic Tone Mixer | [Covered](../src/apps/binaural-beats-mixer/meta.ts) — Web Audio binaural/isochronic + pink noise bed & WAV loop export | EN, VI |
| <a id="idea-132"></a>132 | Brown, Pink & White Noise Generator | [Covered](../src/apps/noise-color-generator/meta.ts) — Web Audio 5-color mixer, filters, drift & seamless WAV export | EN, VI |
| <a id="idea-133"></a>133 | Ambient Focus Soundscape Mixer (Rain/Cafe/Wind) | [Covered](../src/apps/ambient-soundscape-mixer/meta.ts) — 8 procedural Web Audio synth channels, 6 focus scenes, sleep fade timer, and `LUMI-MIX1:` snapshot codes | EN, VI |
| <a id="idea-134"></a>134 | Speaker Left/Right Stereo & Bass Sub-Frequency Tester | [Covered](../src/apps/speaker-stereo-bass-tester/meta.ts) — L/R/Center/Phase polarity check, 20–250 Hz & log sweep, λ/2 room modes, and stereo WAV export | EN, VI |
| <a id="idea-135"></a>135 | Hearing Frequency Range Self-Test (20Hz–20kHz) | Idea | Not built |
| <a id="idea-136"></a>136 | Microphone Input Test & Live Decibel Meter | [Covered](../src/apps/microphone-decibel-meter/meta.ts) — Live mic + demo preview, dBFS VU & history SVGs, FFT spectrum, diagnostics & CSV log | EN, VI |
| <a id="idea-137"></a>137 | Webcam Resolution, FPS & Lighting Checker | Idea | Not built |
| <a id="idea-138"></a>138 | Audio Waveform / Spectrum Image Exporter | Idea | Not built |
| <a id="idea-139"></a>139 | Music Key & Scale Chord Finder (Interactive Piano) | [Covered](../src/apps/music-scale-chord-finder/meta.ts) — 2-octave playable piano SVG, 14 scales, chords & Circle of Fifths | EN, VI |
| <a id="idea-140"></a>140 | Guitar Fretboard Scale & Chord Visualizer | [Covered](../src/apps/guitar-fretboard-visualizer/meta.ts) — interactive SVG fretboard with 12 scales, 11 chords, 7 tunings, position windows, and Web Audio plucking | EN, VI |
| <a id="idea-141"></a>141 | Circle of Fifths Interactive Explorer | [Covered](../src/apps/circle-of-fifths-explorer/meta.ts) — 3-ring SVG wheel, diatonic wedge, Web Audio synth, piano keyboard & 6 chord progressions | EN, VI |
| <a id="idea-142"></a>142 | Transpose Song Chords Up/Down Semitones | [Covered](../src/apps/chord-transposer/meta.ts) — Covered by the shipped Chord transposer | EN, VI in existing tool |
| <a id="idea-143"></a>143 | Interval & Ear Training Audio Drill | [Covered](../src/apps/interval-ear-trainer/meta.ts) — 13 intervals with Web Audio playback, difficulty presets, song hints, session stats, and reference keyboard | EN, VI |
| <a id="idea-144"></a>144 | Polyrhythm Visualizer & Audio Loop Player | [Covered](../src/apps/polyrhythm-visualizer-player/meta.ts) — Euclidean & regular polyrhythms, lookahead Web Audio, polygon ring & LCM step matrix | EN, VI |
| <a id="idea-145"></a>145 | Morse Code Audio Player & Flashing Light Translator | [Covered](../src/apps/morse-code-translator/meta.ts) — bidirectional ITU-R M.1677 codec, Farnsworth timing, flashing lamp, Web Audio player, and PCM WAV export | EN, VI |
| <a id="idea-146"></a>146 | DTMF Phone Keypad Tone Generator | Idea | Not built |
| <a id="idea-147"></a>147 | Audio Bitrate & File Size Estimator | [Covered](../src/apps/audio-filesize-calculator/meta.ts) — Covered by the shipped audio bitrate & file size estimator (WAV/FLAC/ALAC/MP3/AAC/Opus/OGG, reverse duration & CSV export). | EN, VI in existing tool |
| <a id="idea-148"></a>148 | Video Bitrate & Storage Requirement Calculator | [Covered](../src/apps/video-storage-calculator/meta.ts) — Covered by the shipped video bitrate & storage calculator (size/bitrate/runtime modes, 7 codec presets, upload times & CSV export). | EN, VI in existing tool |
| <a id="idea-149"></a>149 | Film Frame Rate (24/30/60fps) & Timecode Calculator | [Covered](../src/apps/timecode-calculator/meta.ts) — Covered by the shipped SMPTE timecode & frame-rate calculator (11 rates incl. 29.97/59.94 DF, add/sub/sum & cross-FPS CSV). | EN, VI in existing tool |
| <a id="idea-150"></a>150 | Local Browser Speech-to-Text Dictation Pad | Idea | Not built |

### 4. Developer, Data & Code Utilities (151–200)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-151"></a>151 | JSON Formatter, Validator & Tree Viewer | [Covered](../src/apps/json-formatter-tree-viewer/meta.ts) — line/col diagnostics, auto-fix, sort & JSONPath tree explorer | EN, VI |
| <a id="idea-152"></a>152 | JSON Minifier & Escaper / Unescaper | [Covered](../src/apps/json-minifier-escaper/meta.ts) — minify/prettify, deep sort, null/empty strip, escape & multi-pass unescape, NDJSON, line:col error locator | EN, VI |
| <a id="idea-153"></a>153 | JSON to TypeScript Interface / Zod Schema Generator | [Covered](../src/apps/json-to-typescript/meta.ts) — Covered by the shipped JSON to TypeScript & Zod schema generator (interface, type, Zod, optional/nullable array inference & `.ts` export). | EN, VI in existing tool |
| <a id="idea-154"></a>154 | JSON to Go Struct / Rust Serde Struct Converter | [Covered](../src/apps/json-to-go-rust/meta.ts) — Covered by the shipped JSON to Go struct & Rust Serde code generator (initialisms, `omitempty`, `serde(rename)`, `Option<T>` & `.go`/`.rs` export). | EN, VI in existing tool |
| <a id="idea-155"></a>155 | JSON to CSV / Excel Table Converter | [Related](../src/apps/json-to-csv/meta.ts) — Related; CSV exists, native Excel export remains unbuilt | EN, VI in existing tool; remainder not built |
| <a id="idea-156"></a>156 | CSV to JSON / SQL Insert Statement Converter | [Covered](../src/apps/csv-to-json-sql/meta.ts) — RFC 4180 CSV/TSV parser, type inference, JSON array/matrix/keyed and multi-dialect SQL INSERT/DDL output | EN, VI |
| <a id="idea-157"></a>157 | CSV Column Filter, Deduplicator & Sorter (Large Local Files) | [Covered](../src/apps/csv-filter-dedupe-sorter/meta.ts) — RFC 4180 filter/dedupe/sort pipeline, column profiler, funnel SVG & 20 MB upload | EN, VI |
| <a id="idea-158"></a>158 | YAML to JSON & JSON to YAML Converter | [Covered](../src/apps/yaml-json-converter/meta.ts) — Zero-dep YAML 1.2 parser/serializer, anchors/merges, Norway check & type-mix SVG | EN, VI |
| <a id="idea-159"></a>159 | TOML to JSON / YAML Converter | [Covered](../src/apps/toml-json-yaml-converter/meta.ts) — Zero-dep TOML v1.0.0 parser, JSON/YAML bidirectional, RFC 3339 dates & SVG chart | EN, VI |
| <a id="idea-160"></a>160 | XML to JSON Formatter & Validator | [Covered](../src/apps/xml-json-formatter-validator/meta.ts) — Zero-dep XML 1.0 validator, XML↔JSON, minify/format & node-mix SVG chart | EN, VI |
| <a id="idea-161"></a>161 | SQL Formatter & Beautifier (Postgres/MySQL/SQLite) | [Covered](../src/apps/sql-formatter-beautifier/meta.ts) — 3-dialect tokenizer, CTE pretty printer, minifier & linter | EN, VI |
| <a id="idea-162"></a>162 | JWT Decoder & Expiration Inspector (Offline) | [Covered](../src/apps/jwt-decoder-inspector/meta.ts) — Offline Base64URL UTF-8 decoder, HS/RS/ES Web Crypto verify, audit linter & UTC timeline SVG | EN, VI |
| <a id="idea-163"></a>163 | Base64 Text & File Encoder / Decoder | [Covered](../src/apps/base64-encoder-decoder/meta.ts) — UTF-8 emoji-safe Base64/Base64URL, strict RFC 4648 validation, magic-byte sniffer, hex dump, file mode | EN, VI |
| <a id="idea-164"></a>164 | URL Percent Encoder / Decoder & Query String Parser | [Covered](../src/apps/url-encoder-parser/meta.ts) — Covered by the shipped URL encoder & parser | EN, VI in existing tool |
| <a id="idea-165"></a>165 | HTML Entity Encoder / Decoder | [Covered](../src/apps/html-entity-encoder-decoder/meta.ts) — 248 named entities, 6 encode modes, multi-pass decode, Win-1252 mapping & reference sheet | EN, VI |
| <a id="idea-166"></a>166 | Interactive Regex Tester, Debugger & Cheatsheet | [Covered](../src/apps/regex-tester/meta.ts) — Covered by the shipped Regex tester | EN, VI in existing tool |
| <a id="idea-167"></a>167 | Cron Expression Human-Readable Explainer & Next-Runs Preview | [Covered](../src/apps/cron-expression-explainer/meta.ts) — 5-field & `@macro` parser, visual builder, DOM+DOW quirk warning, timezone-aware next-N runs, TXT/CSV export | EN, VI |
| <a id="idea-168"></a>168 | Side-by-Side Text & Code Diff Checker | [Covered](../src/apps/text-code-diff-checker/meta.ts) — Myers O(ND) split/unified diff, intraline highlights, minimap SVG & git .patch export | EN, VI |
| <a id="idea-169"></a>169 | JSON Semantic Diff Viewer (Ignore Key Order) | [Covered](../src/apps/json-semantic-diff-viewer/meta.ts) — Order-insensitive structural JSON diff, identity/multiset arrays & RFC 6902 patch | EN, VI |
| <a id="idea-170"></a>170 | UUID v4 / v7 & ULID Bulk Generator | Idea | Not built |
| <a id="idea-171"></a>171 | NanoID & Random Cryptographic API Key Generator | [Covered](../src/apps/api-key-generator/meta.ts) — Covered by the shipped unbiased CSPRNG NanoID & API key generator (rejection sampling, hex/base64url/custom alphabets & collision estimates). | EN, VI in existing tool |
| <a id="idea-172"></a>172 | SHA-256 / SHA-512 / MD5 File Checksum Verifier | [Covered](../src/apps/file-checksum-verifier/meta.ts) — CRC-32/MD5/SHA-1/256/384/512 batch & text hashing, constant-time verify & .sha256sum manifests | EN, VI |
| <a id="idea-173"></a>173 | HMAC Signature Generator & Verifier | [Covered](../src/apps/hmac-generator/meta.ts) — Covered by the shipped HMAC generator & verifier | EN, VI in existing tool |
| <a id="idea-174"></a>174 | Bcrypt / Argon2 Hash Tester (WASM) | Idea | Not built |
| <a id="idea-175"></a>175 | Unix Timestamp to Human Date & ISO-8601 Converter | [Covered](../src/apps/unix-timestamp-converter/meta.ts) — live BigInt epoch ticker (`s`/`ms`/`µs`/`ns`), multi-TZ, Y2K38 checks, code snippets, and batch CSV/JSON converter | EN, VI |
| <a id="idea-176"></a>176 | IPv4 / IPv6 Subnet & CIDR Range Calculator | [Covered](../src/apps/subnet-cidr-calculator/meta.ts) — Covered by the shipped IPv4 & 128-bit BigInt IPv6 CIDR calculator (RFC 3021, RFC 5952, subnet splitter & CSV export). | EN, VI in existing tool |
| <a id="idea-177"></a>177 | Linux Chmod Permission Calculator (Symbolic & Octal) | [Covered](../src/apps/chmod-permission-calculator/meta.ts) — 3×3 matrix, special bits, umask & security audit | EN, VI |
| <a id="idea-178"></a>178 | HTTP Status Code Quick Lookup & Reference | [Covered](../src/apps/http-status-code-reference/meta.ts) — 64 RFC 9110/9111 codes, retryable/cacheable filters, 5 comparison groups, and 5 code snippets | EN, VI |
| <a id="idea-179"></a>179 | cURL Command to Fetch / Axios / Python Requests Converter | [Covered](../src/apps/curl-code-converter/meta.ts) — POSIX cURL lexer & 8 idiomatic generators (fetch, Axios, Python, Go, Rust, PHP) | EN, VI |
| <a id="idea-180"></a>180 | `.env` File Parser, Validator & Example Masker | [Covered](../src/apps/env-file-validator/meta.ts) — dotenv parser, linter, `.env.example` masker, JSON/Docker/Shell export, and template diff comparator | EN, VI |
| <a id="idea-181"></a>181 | `.gitignore` Stack File Generator | [Covered](../src/apps/gitignore-generator/meta.ts) — Covered by the shipped `.gitignore` generator (30 curated stacks, combo presets, dedupe & `.env.example`-safe rules). | EN, VI in existing tool |
| <a id="idea-182"></a>182 | `docker-compose.yml` Visual Builder & Validator | [Covered](../src/apps/docker-compose-visual-builder/meta.ts) — Multi-service Compose builder, security linter, .env extractor & topology SVG | EN, VI |
| <a id="idea-183"></a>183 | Nginx / Caddy Reverse Proxy Config Generator | [Covered](../src/apps/reverse-proxy-config/meta.ts) — Covered by the shipped Nginx & Caddy reverse proxy config generator (HTTPS/HSTS, WebSocket, security headers, extra routes & injection guards). | EN, VI in existing tool |
| <a id="idea-184"></a>184 | Content-Security-Policy (CSP) Header Builder | [Covered](../src/apps/csp-header-builder/meta.ts) — CSP Level 3 builder, paste-to-audit A+–F grader & 6 server config exports | EN, VI |
| <a id="idea-185"></a>185 | CORS Header Debugger & Config Generator | [Covered](../src/apps/cors-header-debugger/meta.ts) — Fetch/CORS preflight verdict engine, 6 traps/presets, `curl` test command, and 6 server config generators | EN, VI |
| <a id="idea-186"></a>186 | SSL Certificate (PEM/X.509) Decoder (Client-Side) | [Covered](../src/apps/ssl-certificate-decoder/meta.ts) — pure TS ASN.1 DER / PEM chain decoder with SHA-256/SHA-1 & SAN | EN, VI |
| <a id="idea-187"></a>187 | Number Base Converter (Binary/Octal/Decimal/Hex) | [Covered](../src/apps/base-converter/meta.ts) — Covered by the shipped BigInt number base converter (binary/octal/decimal/hex/custom 2–36, two's complement & ASCII preview). | EN, VI in existing tool |
| <a id="idea-188"></a>188 | IEEE 754 Floating-Point Binary Visualizer | [Covered](../src/apps/ieee754-float-visualizer/meta.ts) — Binary16/32/64 clickable bit grid, exact BigInt decimal output, rounding error, ULP, and endianness table | EN, VI |
| <a id="idea-189"></a>189 | Bitwise Operator Calculator (AND/OR/XOR/Shift) | [Covered](../src/apps/bitwise-operator-calculator/meta.ts) — BigInt 8/16/32/64-bit signed/unsigned bitwise ops, clickable bit strips, comparison table, multi-base readouts | EN, VI |
| <a id="idea-190"></a>190 | ASCII / Unicode Character Inspector & Grapheme Counter | Idea | Not built |
| <a id="idea-191"></a>191 | Emoji Shortcode & Unicode Codepoint Lookup | Idea | Not built |
| <a id="idea-192"></a>192 | Mock JSON / CSV Fake Test Data Generator | [Covered](../src/apps/mock-data-generator/meta.ts) — Mulberry32 deterministic 24-type schema builder using RFC-safe test values with JSON/CSV/TSV/SQL export | EN, VI |
| <a id="idea-193"></a>193 | GraphQL Query Formatter & Schema Explorer | [Covered](../src/apps/graphql-query-formatter/meta.ts) — Zero-dep GraphQL parser, minify/format, complexity lint, variables & SDL explorer | EN, VI |
| <a id="idea-194"></a>194 | OpenAPI / Swagger JSON-to-YAML & Viewer | [Covered](../src/apps/openapi-swagger-viewer/meta.ts) — JSON↔YAML converter, $ref explorer, cURL/fetch/Python snippets & spec linter | EN, VI |
| <a id="idea-195"></a>195 | SQLite Database Browser (WASM — Open `.db` Locally) | Idea | Not built |
| <a id="idea-196"></a>196 | Parquet / Arrow File Local Viewer (WASM) | Idea | Not built |
| <a id="idea-197"></a>197 | Mermaid.js Flowchart & Sequence Diagram Live Editor | Idea | Not built |
| <a id="idea-198"></a>198 | PlantUML / DOT Graphviz Local Renderer | Idea | Not built |
| <a id="idea-199"></a>199 | Markdown Table Generator & Alignment Formatter | [Covered](../src/apps/markdown-table-generator/meta.ts) — Spreadsheet editor, CJK width padding, TSV/CSV/MD/JSON import & 6 export formats | EN, VI |
| <a id="idea-200"></a>200 | Conventional Commit & SemVer Version Bump Calculator | [Covered](../src/apps/semver-bump-calculator/meta.ts) — Covered by the shipped Conventional Commit & SemVer bump calculator (0.x rules, prereleases, Markdown changelog & git tag). | EN, VI in existing tool |

### 5. CSS, UI & Frontend Design Generators (201–250)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-201"></a>201 | CSS Linear, Radial & Conic Gradient Builder | [Covered](../src/apps/css-gradient-builder/meta.ts) — CSS Color 4 OKLab/OKLCH interpolation, WCAG contrast audit, lightness curve SVG & PNG/SVG export | EN, VI |
| <a id="idea-202"></a>202 | Mesh Gradient Wallpaper & CSS Exporter | [Covered](../src/apps/mesh-gradient-generator/meta.ts) — draggable radial blobs, CSS/SVG blur & high-res PNG | EN, VI |
| <a id="idea-203"></a>203 | Layered Smooth CSS Box-Shadow Generator | [Related](../src/apps/css-box-shadow/meta.ts) — Related; single shadow exists, layered shadows remain unbuilt | EN, VI in existing tool; remainder not built |
| <a id="idea-204"></a>204 | Glassmorphism CSS Card Generator | Idea | Not built |
| <a id="idea-205"></a>205 | Neumorphism Soft-UI Shadow Generator | [Covered](../src/apps/neumorphism-shadow-generator/meta.ts) — OKLab-balanced soft-UI shadows, 360° light dial, WCAG contrast & CSS/Tailwind export | EN, VI |
| <a id="idea-206"></a>206 | CSS Grid Visual Layout & Bento Grid Builder | [Covered](../src/apps/css-grid-builder/meta.ts) — interactive grid canvas, 6 bento/layout presets, overlap detection, CSS/HTML/Tailwind/named-areas export | EN, VI |
| <a id="idea-207"></a>207 | CSS Flexbox Interactive Playground & Code Generator | [Covered](../src/apps/css-flexbox-playground/meta.ts) — live Flexbox stage, 7 presets, per-item controls, clean/verbose CSS, HTML, and Tailwind export | EN, VI |
| <a id="idea-208"></a>208 | CSS `clamp()` Fluid Typography Calculator | [Covered](../src/apps/css-clamp-calculator/meta.ts) — Covered by the shipped CSS `clamp()` fluid typography calculator (WCAG 2.5× zoom check, SVG curve, viewport table & type scale). | EN, VI in existing tool |
| <a id="idea-209"></a>209 | Modular Type Scale Visualizer (rem/px) | [Covered](../src/apps/modular-type-scale-visualizer/meta.ts) — 9 ratios, mobile/desktop fluid clamp(), optical metrics, growth curve SVG & CSS/Tailwind/W3C export | EN, VI |
| <a id="idea-210"></a>210 | PX to REM / EM / VW Unit Converter | [Covered](../src/apps/px-rem-em-vw-converter/meta.ts) — Bidirectional unit matrix, fluid CSS clamp() with WCAG zoom checks, bulk CSS & CSV scale | EN, VI |
| <a id="idea-211"></a>211 | WCAG Color Contrast Checker (AA / AAA) | [Covered](../src/apps/wcag-contrast-checker/meta.ts) — WCAG 2.1 + APCA Lc, alpha compositing & OKLCH auto-fix | EN, VI |
| <a id="idea-212"></a>212 | Color Blindness Simulator (Protanopia/Deuteranopia/Tritanopia) | [Covered](../src/apps/color-blindness-simulator/meta.ts) — Covered by the shipped CVD simulator (Machado/Viénot linear-RGB matrices, CIE ΔE*76 palette checker & local photo PNG export). | EN, VI in existing tool |
| <a id="idea-213"></a>213 | Hex / RGB / HSL / OKLCH Color Converter | [Covered](../src/apps/color-converter/meta.ts) — Covered by the shipped universal color converter (HEX/RGB/HSL/HSV/OKLCH/CMYK, gamut warning, WCAG contrast & tints/shades). | EN, VI in existing tool |
| <a id="idea-214"></a>214 | Tailwind CSS Color Shade (50–950) Scale Generator | [Covered](../src/apps/tailwind-color-shades/meta.ts) — Covered by the shipped Tailwind 50–950 color shade generator (OKLCH ramp, WCAG contrast & Tailwind v4/v3/CSS/JSON export). | EN, VI in existing tool |
| <a id="idea-215"></a>215 | CSS-to-Tailwind Utility Class Converter | [Covered](../src/apps/css-to-tailwind-converter/meta.ts) — 223-property CSS parser, CIE Lab ΔE palette match, Tailwind v3/v4 & audit table | EN, VI |
| <a id="idea-216"></a>216 | Harmonious Color Palette Generator (Analogous/Triadic/Split) | [Covered](../src/apps/color-harmony-palette-generator/meta.ts) — 7 harmony rules in OKLCH/HSL, interactive wheel SVG, CVD preview, WCAG matrix & exports | EN, VI |
| <a id="idea-217"></a>217 | Dark Mode Palette Auto-Generator from Light Brand Colors | [Covered](../src/apps/dark-mode-palette-generator/meta.ts) — OKLCH dark palette generator with WCAG AA/AAA tuning | EN, VI |
| <a id="idea-218"></a>218 | CSS Border-Radius Fancy 8-Value Blob Maker | [Covered](../src/apps/css-blob-generator/meta.ts) — Covered by the shipped CSS 8-value border-radius blob generator (organic/freeform sliders, presets, gradients & `.css` export). | EN, VI in existing tool |
| <a id="idea-219"></a>219 | CSS `clip-path` Polygon & Shape Editor | [Covered](../src/apps/css-clip-path-editor/meta.ts) — draggable vertex editor, 14 presets, circle/ellipse/inset modes, Shoelace area %, CSS/Tailwind/SVG export | EN, VI |
| <a id="idea-220"></a>220 | CSS Filter Playground (Blur/Sepia/Contrast/Hue) | [Covered](../src/apps/css-filter-playground/meta.ts) — 10 CSS filter functions, split before/after slider, 10 editorial presets, CSS parser, PNG & CSS export | EN, VI |
| <a id="idea-221"></a>221 | CSS Cubic-Bezier Easing Curve Visualizer | [Covered](../src/apps/cubic-bezier-generator/meta.ts) — Covered by the shipped interactive cubic-bezier visualizer (draggable SVG handles, overshoot, race-track animation & 9 presets). | EN, VI in existing tool |
| <a id="idea-222"></a>222 | CSS Spring Physics Animation Keyframe Generator | [Covered](../src/apps/css-spring-generator/meta.ts) — analytical damped harmonic oscillator, CSS `linear()`, `@keyframes`, Framer/SwiftUI export, live replay stage | EN, VI |
| <a id="idea-223"></a>223 | CSS Pure Loading Spinner & Skeleton Screen Builder | [Covered](../src/apps/css-spinner-skeleton-builder/meta.ts) — 10 pure-CSS spinners, 6 skeletons, reduced-motion, Tailwind v4 & TSX export | EN, VI |
| <a id="idea-224"></a>224 | CSS Triangle & Tooltip Arrow Generator | [Covered](../src/apps/css-triangle-generator/meta.ts) — Covered by the shipped 8-direction CSS triangle & tooltip `::after` generator (border trick & `clip-path`, isosceles/equilateral/scalene). | EN, VI in existing tool |
| <a id="idea-225"></a>225 | CSS Scrollbar Styler Generator | [Covered](../src/apps/css-scrollbar-styler-generator/meta.ts) — W3C + WebKit + Tailwind v4 CSS, 8 presets, WCAG 3:1 contrast & anatomy SVG | EN, VI |
| <a id="idea-226"></a>226 | CSS Striped & Repeating Background Pattern Maker | [Covered](../src/apps/css-stripe-pattern-maker/meta.ts) — 12 geometric patterns, 10 palettes, tile SVG, UTF-8 data URI, Tailwind v4 & 512px PNG | EN, VI |
| <a id="idea-227"></a>227 | SVG Wave & Layered Section Divider Generator | [Covered](../src/apps/svg-wave-divider-generator/meta.ts) — 6 seeded divider styles, layers & SVG/CSS/JSX export | EN, VI |
| <a id="idea-228"></a>228 | SVG Organic Blob & Abstract Shape Generator | [Covered](../src/apps/svg-blob-generator/meta.ts) — Covered by the shipped seeded SVG organic blob generator (Catmull-Rom Bezier paths, solid/gradient/outline & `.svg` export). | EN, VI in existing tool |
| <a id="idea-229"></a>229 | SVG Noise & Grain Texture Overlay Generator | [Covered](../src/apps/svg-noise-generator/meta.ts) — `<feTurbulence>` grain generator with 7 presets, blend/opacity/contrast preview, CSS Data URI, Tailwind, and SVG export | EN, VI |
| <a id="idea-230"></a>230 | Seamless Geometric Tile Pattern Maker | [Covered](../src/apps/seamless-tile-pattern-maker/meta.ts) — 10 geometric patterns, CSS data URI, SVG & 1×–4× PNG tiles | EN, VI |
| <a id="idea-231"></a>231 | Google Fonts Pairing & Live Article Previewer | Idea | Not built |
| <a id="idea-232"></a>232 | System Font Stack Previewer & Fallback Tester | [Covered](../src/apps/font-stack-previewer/meta.ts) — Covered by the shipped system font stack previewer (12 curated stacks, multilingual/Vietnamese specimens, side-by-side compare & Tailwind v4). | EN, VI in existing tool |
| <a id="idea-233"></a>233 | Aspect Ratio Calculator & Visual Box Resizer (16:9, 4:5, 21:9) | [Covered](../src/apps/aspect-ratio-calculator/meta.ts) — Covered by the shipped aspect ratio calculator & visual box resizer (linked scaler, even-pixel rounding, crop/letterbox preview & CSS snippet). | EN, VI in existing tool |
| <a id="idea-234"></a>234 | Responsive Viewport Breakpoint Previewer | Idea | Not built |
| <a id="idea-235"></a>235 | Golden Ratio Layout & Spacing Calculator | Idea | Not built |
| <a id="idea-236"></a>236 | Design Token Exporter (CSS Variables / JSON / Tailwind) | [Covered](../src/apps/design-token-exporter/meta.ts) — Semantic alias editor, 8 export formats (W3C/CSS/Tailwind/Swift/Android), live preview & WCAG | EN, VI |
| <a id="idea-237"></a>237 | CSS Specificity Calculator & Selector Comparator | [Covered](../src/apps/css-specificity-calculator/meta.ts) — Selectors Level 4 parser, 12-rule arena & token breakdown | EN, VI |
| <a id="idea-238"></a>238 | CSS Minifier & Unminifier / Beautifier | Idea | Not built |
| <a id="idea-239"></a>239 | HTML Table to Responsive CSS Card Converter | [Covered](../src/apps/html-table-to-css-cards/meta.ts) — Pure table parser, data-label injector, @container/@media CSS & width simulator | EN, VI |
| <a id="idea-240"></a>240 | Email-Safe Inline CSS Button Generator | [Covered](../src/apps/email-button-generator/meta.ts) — Covered by the shipped email-safe inline CSS button generator (bulletproof table + Outlook VML, WCAG contrast, HTML export). | EN, VI in existing tool |
| <a id="idea-241"></a>241 | Favicon Dark/Light Mode Browser Tab Previewer | [Covered](../src/apps/favicon-tab-previewer/meta.ts) — 11-surface light/dark tab audit, adaptive SVG builder & PNG/webmanifest exports | EN, VI |
| <a id="idea-242"></a>242 | Accessible Focus Ring & Button State Tester | Idea | Not built |
| <a id="idea-243"></a>243 | Material / iOS Elevation Shadow Reference Tool | [Covered](../src/apps/elevation-shadows/meta.ts) — Covered by the shipped elevation shadow reference (Material/iOS/Tailwind/Minimal scales, tint/opacity controls, dark-mode highlight & token export). | EN, VI in existing tool |
| <a id="idea-244"></a>244 | CSS Text-Shadow & Neon Glow Generator | [Covered](../src/apps/css-text-shadow/meta.ts) — Covered by the shipped CSS text shadow generator | EN, VI in existing tool |
| <a id="idea-245"></a>245 | CSS Glass / Frost Blur Backdrop Tester | [Covered](../src/apps/css-glassmorphism-generator/meta.ts) — 8 presets, 5 backdrops + upload, WCAG composited text contrast check, CSS/`@supports`/Tailwind/HTML export | EN, VI |
| <a id="idea-246"></a>246 | CSS Accordion & Pure-CSS Tabs Code Generator | [Covered](../src/apps/css-accordion-tabs-generator/meta.ts) — Zero-JS <details> accordions & radio tabs, reduced motion, WCAG & logical CSS | EN, VI |
| <a id="idea-247"></a>247 | Printable Grid / Wireframe Paper Generator | [Covered](../src/apps/printable-grid-wireframe-paper/meta.ts) — 8 vector PDF templates (graph, dot, iso, hex, lined, wireframes) | EN, VI |
| <a id="idea-248"></a>248 | Isometric CSS Cube & 3D Transform Playground | [Covered](../src/apps/css-3d-cube-playground/meta.ts) — pointer-drag 3D CSS box orbit, 8 presets, exact `matrix3d()` readout, explode faces, CSS/HTML export | EN, VI |
| <a id="idea-249"></a>249 | Print CSS (`@media print`) Margin & Page-Break Simulator | [Covered](../src/apps/print-css-page-simulator/meta.ts) — A4/Letter pagination simulator with @page & @media print CSS | EN, VI |
| <a id="idea-250"></a>250 | Icon Stroke-Width & Visual Balance Comparator | [Covered](../src/apps/icon-stroke-balance-comparator/meta.ts) — Optical stroke normalization, 4×/8× keyline loupe & SVG balance chart | EN, VI |

### 6. Text, Writing & SEO Micro-Tools (251–300)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-251"></a>251 | Real-Time Word, Character & Sentence Counter | [Covered](../src/apps/word-counter/meta.ts) — Covered by the shipped real-time word/character/sentence counter (UTF-8 bytes, keyword density & platform character gauges). | EN, VI in existing tool |
| <a id="idea-252"></a>252 | Reading Time & Speaking Time Estimator | [Covered](../src/apps/reading-time-calculator/meta.ts) — Covered by the shipped reading & speaking time estimator (text & word-count modes, WPM sliders, target budget & comparison table). | EN, VI in existing tool |
| <a id="idea-253"></a>253 | Readability Score Checker (Flesch-Kincaid / Gunning Fog) | [Covered](../src/apps/readability-score-checker/meta.ts) — 6 readability formulas, Hemingway highlighter, Flesch gauge & rhythm SVGs | EN, VI |
| <a id="idea-254"></a>254 | Case Converter (Title, Sentence, camelCase, snake_case, kebab-case) | [Covered](../src/apps/text-case-converter/meta.ts) — 16 editorial & dev transforms, AP/Chicago/APA Title Case, acronym preservation, Vietnamese transliteration, batch mode | EN, VI |
| <a id="idea-255"></a>255 | Remove Duplicate Lines & Sort List Alphabetically | [Covered](../src/apps/dedupe-sort-lines/meta.ts) — Covered by the shipped Dedupe & sort lines tool | EN, VI in existing tool |
| <a id="idea-256"></a>256 | Remove Extra Spaces, Tabs & Blank Line Breaks | Idea | Not built |
| <a id="idea-257"></a>257 | Find & Replace Text with Regex Support | [Covered](../src/apps/regex-find-replace/meta.ts) — plain/regex find & replace, flags, multi-step rule chains, presets, safe match highlighting, and TXT export | EN, VI |
| <a id="idea-258"></a>258 | Add Prefix / Suffix to Every Line in Bulk | Idea | Not built |
| <a id="idea-259"></a>259 | Extract All Email Addresses from Raw Text | [Covered](../src/apps/email-address-extractor/meta.ts) — obfuscation decoder, role/disposable filters, domain breakdown table, and TXT/CSV/JSON export | EN, VI |
| <a id="idea-260"></a>260 | Extract All URLs & Domains from Raw Text | [Covered](../src/apps/url-extractor/meta.ts) — Covered by the shipped URL & domain extractor (UTM stripping, dedupe, domain stats & CSV/Markdown export). | EN, VI in existing tool |
| <a id="idea-261"></a>261 | Strip HTML Tags to Clean Plain Text | [Covered](../src/apps/html-tag-stripper/meta.ts) — Covered by the shipped HTML tag stripper | EN, VI in existing tool |
| <a id="idea-262"></a>262 | Rich Text / Word Doc Paste to Clean Markdown Converter | Idea | Not built |
| <a id="idea-263"></a>263 | Markdown to Clean HTML Previewer & Exporter | [Covered](../src/apps/markdown-to-html/meta.ts) — Covered by the shipped Markdown to Clean HTML tool | EN, VI in existing tool |
| <a id="idea-264"></a>264 | Markdown Live Split-Screen Distraction-Free Editor | [Covered](../src/apps/markdown-live-split-editor/meta.ts) — XSS-safe live JSX split editor, task toggles, outline, word goal & HTML/MD export | EN, VI |
| <a id="idea-265"></a>265 | Text to URL-Friendly Slug Bulk Generator | [Covered](../src/apps/slug-generator/meta.ts) — Covered by the shipped bulk slug generator (Vietnamese/German/Nordic transliteration, stop words, collision dedupe & CSV/Markdown export). | EN, VI in existing tool |
| <a id="idea-266"></a>266 | Reverse Text, Upside-Down Text & Unicode Font Styler | [Covered](../src/apps/unicode-text-styler-reverser/meta.ts) — Grapheme-safe reversers, 23 Unicode styles w/ BMP exceptions & ASCII de-styler | EN, VI |
| <a id="idea-267"></a>267 | Invisible Character & Zero-Width Space Detector/Remover | [Covered](../src/apps/invisible-char-remover/meta.ts) — Covered by the shipped invisible Unicode & Trojan Source bidi detector/cleaner (revealed markers, ZWJ emoji preserve & `.txt` export). | EN, VI in existing tool |
| <a id="idea-268"></a>268 | Smart Quotes to Straight Quotes Converter | [Covered](../src/apps/smart-quotes-converter/meta.ts) — Covered by the shipped bidirectional smart/straight quotes converter (EN/FR/DE styles, dashes, ellipses & NBSP cleanup). | EN, VI in existing tool |
| <a id="idea-269"></a>269 | Compare Two Lists (Find Intersection, Union & Differences) | [Covered](../src/apps/list-comparator/meta.ts) — Covered by the shipped list comparator (A−B, B−A, intersection, union, symmetric diff, Jaccard & CSV export). | EN, VI in existing tool |
| <a id="idea-270"></a>270 | Column-to-Comma-Separated List Converter (for SQL `IN` Clauses) | [Covered](../src/apps/column-to-csv-sql-in-converter/meta.ts) — Bidirectional SQL IN/Oracle chunking, dedupe, regex escape & reverse parser | EN, VI |
| <a id="idea-271"></a>271 | Shuffle Lines & Random Line Picker | Idea | Not built |
| <a id="idea-272"></a>272 | Word Frequency & N-Gram Density Analyzer | [Covered](../src/apps/word-frequency-analyzer/meta.ts) — Unicode 1–4 gram analyzer, EN/VI stop words, SEO density toggle, sortable table, and CSV/JSON export | EN, VI |
| <a id="idea-273"></a>273 | Lorem Ipsum & Niche Placeholder Text Generator | [Covered](../src/apps/lorem-ipsum-generator/meta.ts) — 6 themes including Vietnamese Editorial, Mulberry32 seed reproducibility, plain/HTML/Markdown export | EN, VI |
| <a id="idea-274"></a>274 | Roman Numeral to Arabic Number Converter | [Covered](../src/apps/roman-numeral-converter/meta.ts) — 1–3,999 + vinculum, lenient normalizer, dates & arithmetic | EN, VI |
| <a id="idea-275"></a>275 | Number to English Words Speller (Check Writing Helper) | [Covered](../src/apps/number-to-words/meta.ts) — Covered by the shipped BigInt number-to-English-words speller (check writing, currency, cardinal & ordinal modes). | EN, VI in existing tool |
| <a id="idea-276"></a>276 | Google SERP Title & Meta Description Pixel Width Previewer | [Covered](../src/apps/serp-snippet-preview/meta.ts) — Covered by the shipped Google SERP pixel-width previewer (desktop/mobile, light/dark, CJK-aware widths & escaped meta tags). | EN, VI in existing tool |
| <a id="idea-277"></a>277 | Complete HTML Meta Tag & Open Graph Generator | [Covered](../src/apps/html-meta-tag-generator/meta.ts) — Pixel-width SERP meters, 100-pt SEO audit, hreflang & Next.js/Astro/HTML export | EN, VI |
| <a id="idea-278"></a>278 | JSON-LD Schema Markup Generator (FAQ, Article, Product, LocalBusiness) | [Covered](../src/apps/json-ld-schema-generator/meta.ts) — 4-type JSON-LD generator, validator, importer & SERP preview | EN, VI |
| <a id="idea-279"></a>279 | `robots.txt` Generator & Path Match Tester | [Covered](../src/apps/robots-txt-generator/meta.ts) — RFC 9309 parser, linter, longest-match path evaluator, 6-bot matrix, 5 presets, and TXT export | EN, VI |
| <a id="idea-280"></a>280 | XML Sitemap Generator from URL List | [Covered](../src/apps/xml-sitemap-generator/meta.ts) — URL normalizer/deduper, Sitemap 0.9 XML, reciprocal `hreflang` clusters, index splitter, XML/TXT export | EN, VI |
| <a id="idea-281"></a>281 | `hreflang` International SEO Tag Generator | Idea | Not built |
| <a id="idea-282"></a>282 | UTM Campaign Link Builder & Bulk CSV Exporter | [Covered](../src/apps/utm-link-builder/meta.ts) — Covered by the shipped GA4 UTM campaign link builder (strict URL validation, `#hash` preservation, 5 presets & bulk CSV export). | EN, VI in existing tool |
| <a id="idea-283"></a>283 | `.htaccess` / Netlify / Cloudflare 301 Redirect Rule Generator | [Covered](../src/apps/redirect-rule-generator/meta.ts) — Covered by the shipped 301/410 redirect rule generator (Cloudflare, Netlify, Apache `.htaccess`, Nginx, loop/chain diagnostics). | EN, VI in existing tool |
| <a id="idea-284"></a>284 | Keyword Permutation & Long-Tail Combiner | Idea | Not built |
| <a id="idea-285"></a>285 | Heading Hierarchy (`H1`–`H6`) Outline Extractor from HTML | [Covered](../src/apps/html-heading-outline-extractor/meta.ts) — Pure HTML/Markdown H1–H6 parser, SEO/WCAG audit score, TOC & JSON outline export | EN, VI |
| <a id="idea-286"></a>286 | Social Media Character Limit Checker (X, LinkedIn, Threads, Bluesky) | [Covered](../src/apps/social-char-counter/meta.ts) — 9-platform weighted counter (`t.co`, graphemes, SMS segments), entity extractor, and `1/N` thread splitter | EN, VI |
| <a id="idea-287"></a>287 | LinkedIn / Instagram Bold & Bullet Post Formatter | Idea | Not built |
| <a id="idea-288"></a>288 | Email Subject Line Length & Spam-Word Checker | [Covered](../src/apps/email-subject-spam-checker/meta.ts) — 4-client inbox preview, 148 spam triggers & A/B comparator | EN, VI |
| <a id="idea-289"></a>289 | Cold Email Reading-Grade & Jargon Trimmer | Idea | Not built |
| <a id="idea-290"></a>290 | Podcast / Video Script Word-Count-to-Minute Calculator | Idea | Not built |
| <a id="idea-291"></a>291 | Novel / NaNoWriMo Daily Word Goal Pacer | [Covered](../src/apps/novel-word-goal-pacer/meta.ts) — 4 pacing strategies, catch-up math, rolling velocity, streaks, CSV & JSON backup | EN, VI |
| <a id="idea-292"></a>292 | Syllable Counter & Haiku Structure Checker | [Covered](../src/apps/syllable-counter-haiku-checker/meta.ts) — EN dict + VI syllables, 6 poetic forms & Flesch metrics | EN, VI |
| <a id="idea-293"></a>293 | Acronym & Backronym Idea Combiner | Idea | Not built |
| <a id="idea-294"></a>294 | Anagram & Palindrome Checker | [Covered](../src/apps/anagram-palindrome-checker/meta.ts) — Unicode NFD anagram diff, palindrome mirror/mismatch suggestions, and bulk anagram grouper with CSV export | EN, VI |
| <a id="idea-295"></a>295 | NATO Phonetic Alphabet Speller | [Covered](../src/apps/nato-phonetic-speller/meta.ts) — Covered by the shipped NATO/ICAO phonetic alphabet speller (encode/decode, radio digits, Morse code & reference table). | EN, VI in existing tool |
| <a id="idea-296"></a>296 | Password Strength & Crack-Time Entropy Estimator | [Covered](../src/apps/password-strength-checker/meta.ts) — Covered by the shipped local password entropy & crack-time estimator (pattern penalties, 4 attack models, zero storage/network). | EN, VI in existing tool |
| <a id="idea-297"></a>297 | Diceware Passphrase Generator (Offline Crypto) | [Covered](../src/apps/diceware-passphrase-generator/meta.ts) — unbiased CSPRNG rejection sampler, 1,296-word 4-dice list, physical roll lookup, and entropy/crack-time math | EN, VI |
| <a id="idea-298"></a>298 | Strong Custom Password Bulk Generator | [Covered](../src/apps/bulk-password-generator/meta.ts) — CSPRNG random/pattern/CVC batch (1–500), exact DP entropy audit, crack times & CSV/TXT | EN, VI |
| <a id="idea-299"></a>299 | Privacy Policy & Terms of Service Static Template Generator | Idea | Not built |
| <a id="idea-300"></a>300 | `llms.txt` File Formatter for Websites | [Covered](../src/apps/llms-txt-generator/meta.ts) — Covered by the shipped llms.txt formatter | EN, VI in existing tool |

### 7. Finance, Business & Tax Calculators (301–350)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-301"></a>301 | Mortgage Payment & Full Amortization Schedule Calculator | [Covered](../src/apps/mortgage-amortization-calculator/meta.ts) — full PITI, PMI auto-dropoff, extra principal & CSV | EN, VI |
| <a id="idea-302"></a>302 | Extra Mortgage Payment / Early Payoff Savings Calculator | [Covered](../src/apps/mortgage-payoff-calculator/meta.ts) — Covered by the shipped cent-exact mortgage payoff calculator (monthly/yearly/lump-sum/biweekly extras, SVG curve & CSV schedule). | EN, VI in existing tool |
| <a id="idea-303"></a>303 | Rent vs. Buy Home Break-Even Calculator | [Covered](../src/apps/rent-vs-buy-calculator/meta.ts) — opportunity-cost simulation, break-even year & 5×5 matrix | EN, VI |
| <a id="idea-304"></a>304 | Auto Loan & Monthly Car Payment Calculator | [Covered](../src/apps/auto-loan-calculator/meta.ts) — Covered by the shipped cent-exact auto loan calculator (trade-in tax credit, extra payment savings, 36–84 mo comparison & CSV schedule). | EN, VI in existing tool |
| <a id="idea-305"></a>305 | Credit Card Debt Payoff (Snowball vs. Avalanche) Planner | [Covered](../src/apps/debt-payoff-calculator/meta.ts) — Covered by the shipped cent-exact debt payoff planner (Snowball vs. Avalanche vs. Minimums, rollover, SVG chart & CSV export). | EN, VI in existing tool |
| <a id="idea-306"></a>306 | Student Loan Repayment & Refinance Calculator | Idea | Not built |
| <a id="idea-307"></a>307 | Compound Interest & Investment Growth Visualizer | [Covered](../src/apps/compound-interest-visualizer/meta.ts) — real vs nominal growth, step-up & tax drag, ±2% bands, SVG stacked area chart, CSV export | EN, VI |
| <a id="idea-308"></a>308 | FIRE (Financial Independence, Retire Early) Calculator | [Covered](../src/apps/fire-retirement-calculator/meta.ts) — Lean/Classic/Fat/Coast/Barista FIRE in real dollars, SVG crossover chart, and savings-rate table | EN, VI |
| <a id="idea-309"></a>309 | Coast FIRE & Barista FIRE Calculator | Idea | Not built |
| <a id="idea-310"></a>310 | 401(k) / Retirement Savings & Safe Withdrawal Rate Simulator | Idea | Not built |
| <a id="idea-311"></a>311 | Dollar-Cost Averaging (DCA) vs. Lump Sum Simulator | [Covered](../src/apps/dca-calculator/meta.ts) — Covered by the shipped DCA vs. lump sum simulator (4 deterministic market scenarios, cash APY, SVG dual-line chart & CSV export). | EN, VI in existing tool |
| <a id="idea-312"></a>312 | Inflation Purchasing Power Calculator | [Covered](../src/apps/inflation-purchasing-power-calculator/meta.ts) — 1913–2025 US CPI-U & forward projection with SVG curve | EN, VI |
| <a id="idea-313"></a>313 | Dividend Reinvestment (DRIP) Income Projector | [Covered](../src/apps/drip-dividend-projector/meta.ts) — quarterly DRIP vs cash simulation, Yield-on-Cost, dividend crossover, dual SVG chart, CSV export | EN, VI |
| <a id="idea-314"></a>314 | Stock Average Down / Cost Basis Calculator | [Covered](../src/apps/stock-cost-basis-calculator/meta.ts) — Multi-lot weighted avg basis, target solver, FIFO/LIFO/avg sale sim & 2 SVGs | EN, VI |
| <a id="idea-315"></a>315 | Options Profit/Loss Payoff Diagram Calculator | [Covered](../src/apps/options-payoff-calculator/meta.ts) — exact piecewise-linear multi-leg payoff solver, 11 strategy presets, SVG diagram, breakevens, and CSV export | EN, VI |
| <a id="idea-316"></a>316 | Hourly Wage to Annual Salary Converter (with PTO/Holidays) | [Covered](../src/apps/salary-hourly-converter/meta.ts) — Covered by the shipped 7-period salary/hourly converter (unpaid/paid PTO, effective worked rate & CSV export). | EN, VI in existing tool |
| <a id="idea-317"></a>317 | Freelance Day-Rate & Billable-Hour Calculator | [Covered](../src/apps/freelance-rate-calculator/meta.ts) — Covered by the shipped freelance hourly/day-rate calculator (forward & reverse modes, utilization matrix & CSV export). | EN, VI in existing tool |
| <a id="idea-318"></a>318 | Contractor vs. W-2 Full-Time Offer Comparator | Idea | Not built |
| <a id="idea-319"></a>319 | Startup Equity, Vesting & Dilution Simulator | [Covered](../src/apps/startup-equity-simulator/meta.ts) — 4-yr/1-yr-cliff vesting, multi-round dilution + pool refresh, exit waterfall, 2 SVG charts, CSV export | EN, VI |
| <a id="idea-320"></a>320 | SAFE Note Post-Money Valuation & Cap Table Calculator | [Covered](../src/apps/safe-note-cap-table-calculator/meta.ts) — YC post-money vs pre-money SAFEs, MFN, option pool shuffle, exit waterfall & CSV | EN, VI |
| <a id="idea-321"></a>321 | SaaS MRR, ARR, Churn & Runway Forecaster | [Covered](../src/apps/saas-metrics-runway-calculator/meta.ts) — MRR/cash waterfall, GRR/NRR/LTV:CAC/Rule of 40, Default Alive runway, dual SVG chart, CSV export | EN, VI |
| <a id="idea-322"></a>322 | SaaS LTV / CAC Ratio & Payback Period Calculator | Idea | Not built |
| <a id="idea-323"></a>323 | Break-Even Point (Fixed vs. Variable Cost) Calculator | [Covered](../src/apps/break-even-point-calculator/meta.ts) — Itemized fixed/variable costs, Margin of Safety, DOL, crossover & sensitivity SVGs | EN, VI |
| <a id="idea-324"></a>324 | Gross Profit Margin vs. Markup Calculator | [Covered](../src/apps/margin-markup-calculator/meta.ts) — Covered by the shipped gross profit margin vs. markup calculator (3 solve modes, conversion table, batch totals & CSV). | EN, VI in existing tool |
| <a id="idea-325"></a>325 | Unit Economics & Contribution Margin Calculator | Idea | Not built |
| <a id="idea-326"></a>326 | Pricing Tier & Annual Discount Revenue Simulator | Idea | Not built |
| <a id="idea-327"></a>327 | E-Commerce Landed Cost & Wholesale Margin Calculator | [Covered](../src/apps/ecommerce-landed-cost-calculator/meta.ts) — FOB/CIF duty engine, shrinkage, DTC & wholesale margins, target-margin solver, SVG waterfall, CSV export | EN, VI |
| <a id="idea-328"></a>328 | Amazon FBA Fee & Net Profit Calculator | Idea | Not built |
| <a id="idea-329"></a>329 | Etsy Listing, Transaction & Ad Fee Calculator | [Covered](../src/apps/etsy-fee-profit-calculator/meta.ts) — 6 country fee presets, Offsite Ads cap, reverse price solver, monthly simulator & CSV | EN, VI |
| <a id="idea-330"></a>330 | Shopify / Stripe / PayPal Processing Fee Reverse Calculator | [Covered](../src/apps/payment-fee-reverse-calculator/meta.ts) — penny-verified reverse gross-up & forward modes across 7 editable processors, add-on surcharges, SVG bar, CSV | EN, VI |
| <a id="idea-331"></a>331 | eBay / Poshmark / Depop Seller Profit Calculator | [Covered](../src/apps/reseller-profit-fee-calculator/meta.ts) — 8-marketplace fee comparison, reverse target-profit solver & revenue SVG chart | EN, VI |
| <a id="idea-332"></a>332 | Print-on-Demand (POD) Shirt & Merch Profit Calculator | [Covered](../src/apps/pod-profit-calculator/meta.ts) — Covered by the shipped POD profit calculator | EN, VI in existing tool |
| <a id="idea-333"></a>333 | App Store / Google Play 15% vs. 30% Net Revenue Calculator | Idea | Not built |
| <a id="idea-334"></a>334 | ROAS, CPA & Ad Spend Break-Even Calculator | [Covered](../src/apps/roas-cpa-breakeven-calculator/meta.ts) — DTC/SaaS break-even ROAS, max CPA, profit curve SVG & CVR×CPC sensitivity matrix | EN, VI |
| <a id="idea-335"></a>335 | CPM / CPC / CTR Marketing Funnel Calculator | [Covered](../src/apps/marketing-funnel-calculator/meta.ts) — Covered by the shipped Marketing funnel calculator | EN, VI in existing tool |
| <a id="idea-336"></a>336 | A/B Test Statistical Significance & Sample Size Calculator | [Covered](../src/apps/ab-test-significance-calculator/meta.ts) — Frequentist Z-test, Bayesian P(B>A), Wilson CI, SRM alert, sample size planner & bell-curve SVGs | EN, VI |
| <a id="idea-337"></a>337 | Email List ROI & Newsletter Sponsorship Rate Calculator | Idea | Not built |
| <a id="idea-338"></a>338 | YouTube AdSense & Sponsorship Revenue Estimator | [Covered](../src/apps/youtube-revenue-estimator/meta.ts) — 12 niche RPM benchmarks, Shorts/sponsors/memberships, seasonality chart, goal solver & CSV | EN, VI |
| <a id="idea-339"></a>339 | VAT / GST / Sales Tax Inclusive & Exclusive Calculator | [Covered](../src/apps/vat-gst-tax-calculator/meta.ts) — Net↔Gross, presets, stacked tax & multi-line invoice CSV | EN, VI |
| <a id="idea-340"></a>340 | Tip & Group Restaurant Bill Splitter (Tax + Itemized) | Idea | Not built |
| <a id="idea-341"></a>341 | Roommate Rent Splitter by Room Size & Amenities | [Covered](../src/apps/roommate-rent-splitter/meta.ts) — Hybrid/area/equal split, couple weighting, exact penny reconciliation & floor SVG | EN, VI |
| <a id="idea-342"></a>342 | Trip & Group Expense Settlement Calculator (Who Owes Whom) | [Covered](../src/apps/expense-splitter/meta.ts) — Covered by the shipped cent-exact group expense splitter (subset splits, greedy minimum transfers & CSV summary). | EN, VI in existing tool |
| <a id="idea-343"></a>343 | 50/30/20 Monthly Budget Allocator (LocalStorage) | Idea | Not built |
| <a id="idea-344"></a>344 | Emergency Fund Target & Savings Timeline Calculator | [Covered](../src/apps/emergency-fund-calculator/meta.ts) — Covered by the shipped emergency fund target & savings timeline calculator (itemized essentials, APY compounding & milestones). | EN, VI in existing tool |
| <a id="idea-345"></a>345 | Subscription Audit & Annual Leak Calculator | [Covered](../src/apps/subscription-audit-calculator/meta.ts) — Leak isolation, work-hours & compound opportunity cost, JSON backup & category SVGs | EN, VI |
| <a id="idea-346"></a>346 | Lease vs. Buy Car Total Cost Calculator | [Covered](../src/apps/lease-vs-buy-car/meta.ts) — Covered by the shipped lease vs. buy car total cost calculator (money factor/APR, tax modes, excess mileage & CSV report). | EN, VI in existing tool |
| <a id="idea-347"></a>347 | Rental Property Cash Flow, Cap Rate & Cash-on-Cash Calculator | [Covered](../src/apps/rental-property-calculator/meta.ts) — Covered by the shipped Rental Property Calculator | EN, VI in existing tool |
| <a id="idea-348"></a>348 | House Flipping 70% Rule & Rehab Profit Estimator | [Covered](../src/apps/house-flip-calculator/meta.ts) — Covered by the shipped House flip calculator | EN, VI in existing tool |
| <a id="idea-349"></a>349 | Net Worth Tracker with Local JSON Export | Idea | Not built |
| <a id="idea-350"></a>350 | Simple Double-Entry Cashflow & Runway Sheet | Idea | Not built |

### 8. Health, Fitness, Kitchen & Everyday Calculators (351–400)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-351"></a>351 | TDEE & Daily Calorie Maintenance Calculator | [Covered](../src/apps/tdee-calorie-calculator/meta.ts) — Mifflin/Harris-Benedict/Katch-McArdle BMR, macro split, 12-week SVG projection & CSV | EN, VI |
| <a id="idea-352"></a>352 | Macro Split Calculator (Protein/Carb/Fat for Cut/Bulk) | Idea | Not built |
| <a id="idea-353"></a>353 | BMI & Waist-to-Height Ratio Calculator | [Covered](../src/apps/bmi-waist-height-calculator/meta.ts) — WHO Global & Asian-Pacific BMI, Trefethen New BMI, NICE WHtR, BRI & iso-ratio matrix SVG | EN, VI |
| <a id="idea-354"></a>354 | US Navy Body Fat Percentage Estimator | [Covered](../src/apps/navy-body-fat-calculator/meta.ts) — Navy/Army 2023/YMCA/Deurenberg formulas, LBM/FFMI, goal solver & ACE spectrum SVGs | EN, VI |
| <a id="idea-355"></a>355 | One-Rep Max (1RM) & Training Percentage Table | [Covered](../src/apps/one-rep-max-calculator/meta.ts) — Covered by the shipped 7-formula 1RM calculator (Epley/Brzycki/etc., plate rounding, training % table & CSV export). | EN, VI in existing tool |
| <a id="idea-356"></a>356 | Barbell Plate Loading Visualizer (lb & kg) | [Covered](../src/apps/barbell-plate-calculator/meta.ts) — IPF color-coded plates, inventory solver, SVG & %1RM ramp | EN, VI |
| <a id="idea-357"></a>357 | Running Pace, Split & Marathon Finish Time Predictor | [Related](../src/apps/running-pace/meta.ts) — Related; pace and splits exist, finish-time prediction remains unverified | EN, VI in existing tool; remainder not built |
| <a id="idea-358"></a>358 | Treadmill Incline & Speed to Outdoor Pace Converter | [Covered](../src/apps/treadmill-pace-converter/meta.ts) — ACSM run/walk equations, 12-3-30 & incline matrix | EN, VI |
| <a id="idea-359"></a>359 | Heart Rate Zones (Karvonen & Max HR) Calculator | [Covered](../src/apps/heart-rate-zones-calculator/meta.ts) — Karvonen (HRR), % Max HR, LTHR & MAF 180 across 5 Max HR formulas with SVG charts | EN, VI |
| <a id="idea-360"></a>360 | VO2 Max Estimator (Cooper 12-Min Run / Walk Test) | Idea | Not built |
| <a id="idea-361"></a>361 | Cycling FTP Power Zones & Watts/kg Calculator | [Covered](../src/apps/cycling-ftp-zones/meta.ts) — Covered by the shipped cycling FTP & 7-zone Coggan calculator (20-min/ramp/8-min tests, Sweet Spot, W/kg bands & CSV export). | EN, VI in existing tool |
| <a id="idea-362"></a>362 | Daily Water Intake & Hydration Calculator | [Covered](../src/apps/daily-water-intake-calculator/meta.ts) — NASEM/ACSM sweat & climate model, bottle pacing schedule, stack & fill-gauge SVGs | EN, VI |
| <a id="idea-363"></a>363 | Sleep Cycle & Ideal Wake-Up / Bedtime Calculator | [Covered](../src/apps/sleep-cycle-calculator/meta.ts) — Wake/bed/now modes, caffeine half-life cutoff, wind-down timeline & .ics reminder | EN, VI |
| <a id="idea-364"></a>364 | Caffeine Half-Life & Cutoff Time Visualizer | Idea | Not built |
| <a id="idea-365"></a>365 | Alcohol BAC Rough Estimator & Sober-Time Reference | Idea | Not built |
| <a id="idea-366"></a>366 | Pregnancy Due Date & Trimester Milestone Calculator | [Covered](../src/apps/pregnancy-due-date-calculator/meta.ts) — LMP/Conception/IVF/Ultrasound modes, 15 milestones, fetal growth SVG & .ics export | EN, VI |
| <a id="idea-367"></a>367 | Ovulation & Cycle Calendar (100% Local Private) | Idea | Not built |
| <a id="idea-368"></a>368 | Baby Growth Percentile Reference Tracker | Idea | Not built |
| <a id="idea-369"></a>369 | Dog & Cat Age to Human Years Calculator | [Covered](../src/apps/pet-age-human-years-calculator/meta.ts) — AAHA size-adjusted dog, UCSD DNA formula, AAFP cat stages & aging curve SVGs | EN, VI |
| <a id="idea-370"></a>370 | Pet Daily Calorie & Kibble Portion Calculator | Idea | Not built |
| <a id="idea-371"></a>371 | Sourdough Baker's Percentage & Hydration Calculator | [Covered](../src/apps/sourdough-calculator/meta.ts) — Covered by the shipped sourdough baker's percentage calculator (starter flour/water accounting, blend split & levain build ratio). | EN, VI in existing tool |
| <a id="idea-372"></a>372 | Pizza Dough Ball Weight & Fermentation Schedule Calculator | [Covered](../src/apps/pizza-dough-calculator/meta.ts) — 6 styles, baker's %, temp-aware yeast & reverse timeline | EN, VI |
| <a id="idea-373"></a>373 | Pour-Over Coffee Ratio, Grind & Bloom Timer | [Related](../src/apps/pour-over-coffee/meta.ts) — Related; ratio and timer exist, grind guidance remains unverified | EN, VI in existing tool; remainder not built |
| <a id="idea-374"></a>374 | Espresso Extraction Yield & Brew Ratio Calculator | [Covered](../src/apps/espresso-extraction-calculator/meta.ts) — EY%/TDS solver, control chart SVG & dial-in coach | EN, VI |
| <a id="idea-375"></a>375 | Recipe Serving Scaler (Fractions + Grams/Cups) | [Covered](../src/apps/recipe-scaler/meta.ts) — Covered by the shipped recipe serving scaler (mixed/Unicode fractions, kitchen fraction snapping & volume-to-grams estimates). | EN, VI in existing tool |
| <a id="idea-376"></a>376 | Baking Pan Size Substitution & Batter Scaling Converter | [Covered](../src/apps/baking-pan-size-converter/meta.ts) — 23 pan presets, Bundt hole subtraction, fill-depth warnings, egg rounding & scaled SVG | EN, VI |
| <a id="idea-377"></a>377 | US Cups/Ounces to Metric Grams Ingredient Converter | [Covered](../src/apps/cups-to-grams-converter/meta.ts) — Covered by the shipped Cups to grams converter | EN, VI in existing tool |
| <a id="idea-378"></a>378 | Oven Temperature (F/C/Gas Mark) & Air Fryer Time Converter | [Covered](../src/apps/oven-temp-converter/meta.ts) — Covered by the shipped Oven & air fryer converter | EN, VI in existing tool |
| <a id="idea-379"></a>379 | Turkey / Roast Meat Thawing & Cooking Time Calculator | Idea | Not built |
| <a id="idea-380"></a>380 | Cocktail Batch & Party Punch Scaler | [Covered](../src/apps/cocktail-batch-party-scaler/meta.ts) — Pre-dilution ABV/Brix/acid math, bottle/citrus/ice prep lists & stacked dispenser SVG | EN, VI |
| <a id="idea-381"></a>381 | Paint Gallons Needed by Wall Area & Coats Calculator | [Covered](../src/apps/paint-calculator/meta.ts) — room/custom-wall cutouts, texture coverage, primer, optimal can-mix cost optimizer, SVG elevation, CSV export | EN, VI |
| <a id="idea-382"></a>382 | Flooring, Tile & Grout Area + Waste Calculator | [Covered](../src/apps/flooring-tile-grout-calculator/meta.ts) — Multi-zone cutouts, 4 patterns, exact grout/mortar math, scaled layout SVG & CSV | EN, VI |
| <a id="idea-383"></a>383 | Concrete Bags & Cubic Yards Slab Calculator | [Covered](../src/apps/concrete-calculator/meta.ts) — Covered by the shipped Concrete calculator | EN, VI in existing tool |
| <a id="idea-384"></a>384 | Mulch, Gravel & Topsoil Volume Calculator | Idea | Not built |
| <a id="idea-385"></a>385 | Fence Post, Rail & Picket Material Estimator | [Covered](../src/apps/fence-material-estimator/meta.ts) — multi-run perimeter & gates, cylinder-minus-post concrete bags, BOM pricing, SVG bay elevation, CSV export | EN, VI |
| <a id="idea-386"></a>386 | Deck Board & Joist Spacing Calculator | [Covered](../src/apps/deck-board-joist-calculator/meta.ts) — Rect/L-shape deck board, joist, fastener & concrete BOM with scaled SVG blueprint | EN, VI |
| <a id="idea-387"></a>387 | Wallpaper Rolls Needed (with Pattern Repeat) Calculator | [Covered](../src/apps/wallpaper-roll-calculator/meta.ts) — Straight/half-drop repeat strip math, multi-wall openings & elevation SVGs | EN, VI |
| <a id="idea-388"></a>388 | Air Conditioner BTU Room Size Calculator | [Covered](../src/apps/ac-btu-calculator/meta.ts) — Covered by the shipped AC BTU calculator | EN, VI in existing tool |
| <a id="idea-389"></a>389 | Electricity Cost & Appliance kWh Usage Calculator | Idea | Not built |
| <a id="idea-390"></a>390 | Solar Panel Array, Battery Bank & Inverter Sizer | [Covered](../src/apps/solar-system-sizer/meta.ts) — AC/DC load audit, LiFePO4/AGM/Gel DoD, MPPT 1.25× sizing, surge check, SVG block diagram, CSV BOM | EN, VI |
| <a id="idea-391"></a>391 | Rainwater Harvesting Roof Catchment Estimator | [Covered](../src/apps/rainwater-catchment-calculator/meta.ts) — Roof plan-area physics, first-flush, 12-month cistern sim & 2 hydrology SVGs | EN, VI |
| <a id="idea-392"></a>392 | Drip Irrigation Emitter Flow & Runtime Calculator | [Covered](../src/apps/drip-irrigation-calculator/meta.ts) — Covered by the shipped drip irrigation flow & runtime calculator (imperial/metric, multi-group zones, pipe capacity warning & CSV). | EN, VI in existing tool |
| <a id="idea-393"></a>393 | Garden Plant Spacing & Raised Bed Yield Planner | [Covered](../src/apps/garden-spacing-planner/meta.ts) — Covered by the shipped raised bed plant spacing planner (square vs. triangular staggered, 12 crops, soil bags, SVG bed map & CSV). | EN, VI in existing tool |
| <a id="idea-394"></a>394 | Aquarium Water Volume, Glass Weight & Heater Sizer | [Covered](../src/apps/aquarium-volume-calculator/meta.ts) — Covered by the shipped aquarium volume, floor-load weight & heater sizer (4 shapes, fresh/saltwater, substrate displacement). | EN, VI in existing tool |
| <a id="idea-395"></a>395 | Tire Size Diameter & Speedometer Error Comparator | [Covered](../src/apps/tire-size-calculator/meta.ts) — Covered by the shipped tire size & speedometer calibration comparator (±3% badge, metric/imperial & concentric SVG wheel overlay). | EN, VI in existing tool |
| <a id="idea-396"></a>396 | Fuel Economy (MPG / L per 100km) & Road Trip Gas Splitter | [Covered](../src/apps/fuel-economy-trip-splitter/meta.ts) — road trip gas splitter, CO₂ estimate, exact economy converter, actual MPG log, and CSV export | EN, VI |
| <a id="idea-397"></a>397 | EV Charging Time & Cost per Mile Calculator | [Covered](../src/apps/ev-charging-cost-calculator/meta.ts) — CC-CV taper simulator, AC/DC losses, gas parity & CO₂ delta | EN, VI |
| <a id="idea-398"></a>398 | Moving Truck Size & Box Estimator | Idea | Not built |
| <a id="idea-399"></a>399 | Clothing & Shoe Size International Converter (US/EU/UK/JP) | Idea | Not built |
| <a id="idea-400"></a>400 | Ring Size Printable & Diameter Converter | [Covered](../src/apps/ring-size-converter/meta.ts) — Covered by the shipped Ring size converter | EN, VI in existing tool |

### 9. Education, Math, Science & Reference Tools (401–450)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-401"></a>401 | Weighted Final Grade & "What Do I Need on the Final?" Calculator | [Covered](../src/apps/final-grade-calculator/meta.ts) — Covered by the shipped final grade & weighted average calculator (target matrix, dynamic rows & transfer to final-exam mode). | EN, VI in existing tool |
| <a id="idea-402"></a>402 | College Semester & Cumulative GPA Calculator | Idea | Not built |
| <a id="idea-403"></a>403 | Percentage Change, Increase & Reverse Percentage Calculator | [Covered](../src/apps/percentage-calculator/meta.ts) — 6-mode toolkit incl. reverse tax/discount, symmetric diff, successive discounts stacker, SVG bar | EN, VI |
| <a id="idea-404"></a>404 | Fraction Simplifier & Mixed-Number Calculator | [Covered](../src/apps/fraction-calculator/meta.ts) — Covered by the shipped Fraction calculator | EN, VI in existing tool |
| <a id="idea-405"></a>405 | Ratio & Cross-Multiplication Proportion Solver | Idea | Not built |
| <a id="idea-406"></a>406 | Quadratic Equation Solver with Step-by-Step Roots | [Covered](../src/apps/quadratic-equation-solver/meta.ts) — Citardauq stable solver, complex/degenerate roots, completing-the-square steps, and SVG parabola graph | EN, VI |
| <a id="idea-407"></a>407 | Simultaneous Linear Equations (2x2 / 3x3) Solver | [Covered](../src/apps/linear-equations-solver/meta.ts) — exact BigInt rational Cramer & RREF solver with 2D SVG plot | EN, VI |
| <a id="idea-408"></a>408 | Matrix Determinant, Inverse & Multiplication Calculator | [Covered](../src/apps/matrix-calculator/meta.ts) — Covered by the shipped 1×1–5×5 matrix calculator (det, inverse, trace, rank, RREF, transpose, A±B, A×B & CSV copy). | EN, VI in existing tool |
| <a id="idea-409"></a>409 | Prime Factorization, GCD & LCM Calculator | [Covered](../src/apps/prime-gcd-lcm-calculator/meta.ts) — Covered by the shipped prime factorization & BigInt GCD/LCM calculator (divisors, totient, perfect check & step derivations). | EN, VI in existing tool |
| <a id="idea-410"></a>410 | Standard Deviation, Variance & Z-Score Calculator | [Covered](../src/apps/stddev-variance-zscore-calculator/meta.ts) — Welford sample/pop stats, Tukey outliers, Z-score probe & bell/histogram SVGs | EN, VI |
| <a id="idea-411"></a>411 | Confidence Interval & Margin of Error Calculator | [Covered](../src/apps/confidence-interval-calculator/meta.ts) — Student's t/z mean, Wilson/Wald/Agresti-Coull proportion, Welch's t, sample size planner, SVG error bars | EN, VI |
| <a id="idea-412"></a>412 | Normal Distribution Bell Curve Visualizer | [Covered](../src/apps/normal-distribution-visualizer/meta.ts) — high-precision CDF & inverse-CDF, shaded SVG bell curve, empirical rule table, and CSV export | EN, VI |
| <a id="idea-413"></a>413 | Permutation (nPr) & Combination (nCr) Calculator | [Covered](../src/apps/combinatorics-calculator/meta.ts) — Covered by the shipped exact BigInt combinatorics calculator (`C(n,r)`, `P(n,r)`, with/without repetition, factorials & steps up to `n=500`). | EN, VI in existing tool |
| <a id="idea-414"></a>414 | Bayes' Theorem Interactive Probability Calculator | [Covered](../src/apps/bayes-theorem-calculator/meta.ts) — Covered by the shipped Bayes' theorem calculator (natural frequency 2×2 table, PPV/NPV, LR+/LR− & SVG area diagram). | EN, VI in existing tool |
| <a id="idea-415"></a>415 | Triangle Geometry Solver (SSS/SAS/ASA + Area) | [Covered](../src/apps/triangle-solver/meta.ts) — Covered by the shipped Triangle solver | EN, VI in existing tool |
| <a id="idea-416"></a>416 | Circle Arc, Sector, Chord & Circumference Calculator | [Covered](../src/apps/circle-arc-sector-calculator/meta.ts) — 8 known-input pairs, deg/rad/gon + π-ratio, reflex arcs, formulas, and annotated SVG diagram | EN, VI |
| <a id="idea-417"></a>417 | 3D Volume & Surface Area Calculator (Cylinder/Cone/Sphere) | [Covered](../src/apps/geometry-3d-volume-calculator/meta.ts) — 7 solids, reverse solver, density weight & SVG wireframes | EN, VI |
| <a id="idea-418"></a>418 | Slope, Distance & Midpoint Coordinate Calculator | Idea | Not built |
| <a id="idea-419"></a>419 | Scientific Notation & Significant Figures Converter | [Covered](../src/apps/scientific-notation-converter/meta.ts) — Covered by the shipped Scientific notation converter | EN, VI in existing tool |
| <a id="idea-420"></a>420 | Interactive Periodic Table with Electron Shells | [Covered](../src/apps/interactive-periodic-table/meta.ts) — 118 elements, 0–6,000 K phase slider & Bohr SVG | EN, VI |
| <a id="idea-421"></a>421 | Chemical Molar Mass & Formula Weight Calculator | [Covered](../src/apps/molar-mass-calculator/meta.ts) — Covered by the shipped chemical molar mass calculator (all 118 IUPAC elements, nested parens/hydrates, grams↔moles & CSV). | EN, VI in existing tool |
| <a id="idea-422"></a>422 | Solution Molarity & Dilution ($C_1V_1 = C_2V_2$) Calculator | [Covered](../src/apps/molarity-dilution-calculator/meta.ts) — m=CVMW, C1V1=C2V2, serial dilutions, 28 reagents, safety alert & lab SVGs | EN, VI |
| <a id="idea-423"></a>423 | Ideal Gas Law ($PV = nRT$) Calculator | Idea | Not built |
| <a id="idea-424"></a>424 | Ohm's Law & Electrical Power (V/I/R/W) Calculator | [Covered](../src/apps/ohms-law-calculator/meta.ts) — 6-pair SI-prefix solver, 12-formula wheel SVG, LED resistor & E12/E24 series/parallel network solver | EN, VI |
| <a id="idea-425"></a>425 | 4-Band & 5-Band Resistor Color Code Decoder | [Covered](../src/apps/resistor-color-code-decoder/meta.ts) — 4/5/6-band IEC 60062 decoder, E12/E24/E96 reverse encoder, SMD/EIA-96 & axial SVG | EN, VI |
| <a id="idea-426"></a>426 | LED Series Resistor & Voltage Divider Calculator | [Covered](../src/apps/led-resistor-voltage-divider/meta.ts) — E12/E24 matcher, 4-band resistor SVG & loaded divider sag | EN, VI |
| <a id="idea-427"></a>427 | Battery Life & mAh Runtime Calculator | [Covered](../src/apps/battery-life-runtime-calculator/meta.ts) — constant draw, IoT duty cycle & power bank charges | EN, VI |
| <a id="idea-428"></a>428 | Projectile Motion Trajectory & Range Simulator | [Covered](../src/apps/projectile-motion-simulator/meta.ts) — Covered by the shipped projectile motion simulator (metric/imperial, planet presets, SVG arc & checkpoints). | EN, VI in existing tool |
| <a id="idea-429"></a>429 | Punnett Square Genetics Cross Visualizer | [Covered](../src/apps/punnett-square/meta.ts) — Covered by the shipped Punnett square genetics cross visualizer (monohybrid 2×2, dihybrid 4×4, incomplete dominance & ratios). | EN, VI in existing tool |
| <a id="idea-430"></a>430 | DNA to RNA Transcription & Amino Acid Codon Translator | [Covered](../src/apps/dna-rna-codon-translator/meta.ts) — 64-codon table, 6-frame ORF finder, GC%/Tm & AA chart | EN, VI |
| <a id="idea-431"></a>431 | APA / MLA / Chicago Citation Generator (Manual Form) | [Covered](../src/apps/citation-generator/meta.ts) — Covered by the shipped Citation generator | EN, VI in existing tool |
| <a id="idea-432"></a>432 | BibTeX Formatter & Citation Key Cleaner | [Covered](../src/apps/bibtex-formatter-cleaner/meta.ts) — Hand-written lexer, smart key renamer, acronym protection, duplicate lint & APA/IEEE/MLA | EN, VI |
| <a id="idea-433"></a>433 | Local Spaced-Repetition Flashcard Deck (Import/Export CSV) | [Covered](../src/apps/spaced-repetition-flashcards/meta.ts) — SM-2 scheduler, CSV/Anki TSV/JSON backup & 14-day forecast SVG | EN, VI |
| <a id="idea-434"></a>434 | Cornell Notes Template Editor & PDF Printer | [Covered](../src/apps/cornell-notes-pdf-generator/meta.ts) — blank pack & typed notes editor with lazy vector pdf-lib export | EN, VI |
| <a id="idea-435"></a>435 | Touch Typing Speed (WPM) & Accuracy Test | Idea | Not built |
| <a id="idea-436"></a>436 | Code Typing Speed Test (JS/Python/Rust Snippets) | [Covered](../src/apps/code-typing-speed-test/meta.ts) — 18 curated snippets in 6 languages, auto-indent, WPM sparkline & weak-key heatmap | EN, VI |
| <a id="idea-437"></a>437 | Mental Math Speed Drill (Customizable Operations) | [Covered](../src/apps/mental-math-speed-drill/meta.ts) — Seedable Zetamac-style arithmetic drill, auto-submit, weak-spot retry & SVG chart | EN, VI |
| <a id="idea-438"></a>438 | Multiplication Table & Times-Table Quiz Trainer | Idea | Not built |
| <a id="idea-439"></a>439 | Blind Map / Country & Capital Geography Quiz | Idea | Not built |
| <a id="idea-440"></a>440 | Braille Visual Translator & Learning Chart | [Covered](../src/apps/braille-translator/meta.ts) — Covered by the shipped Braille translator | EN, VI in existing tool |
| <a id="idea-441"></a>441 | International Phonetic Alphabet (IPA) Keyboard & Chart | [Covered](../src/apps/ipa-phonetic-keyboard-chart/meta.ts) — consonant/vowel trapezoid composer, Unicode & X-SAMPA converter | EN, VI |
| <a id="idea-442"></a>442 | Kana (Hiragana/Katakana) & Hangul Character Trainer | [Covered](../src/apps/kana-hangul-character-trainer/meta.ts) — Hiragana/Katakana/Hangul charts, canvas tracing, Unicode composer & mastery SVG | EN, VI |
| <a id="idea-443"></a>443 | Romanization / Diacritics Stripper for Multilingual Text | [Covered](../src/apps/diacritics-stripper/meta.ts) — Covered by the shipped Diacritics Stripper | EN, VI in existing tool |
| <a id="idea-444"></a>444 | LaTeX Equation Live Previewer & PNG/SVG Exporter | Idea | Not built |
| <a id="idea-445"></a>445 | Truth Table Generator for Boolean Logic Expressions | [Covered](../src/apps/boolean-truth-table-generator/meta.ts) — Quine-McCluskey SOP, Gray K-Map (2–4 vars), equivalence check & CSV/MD/LaTeX | EN, VI |
| <a id="idea-446"></a>446 | Venn Diagram (2-Set & 3-Set) SVG Maker | [Covered](../src/apps/venn-diagram-svg-maker/meta.ts) — 2/3-set Venn + proportional Euler solver, 6 palettes, set-theory stats & SVG/PNG export | EN, VI |
| <a id="idea-447"></a>447 | Unit Converter Suite (Length/Mass/Volume/Pressure/Torque/Energy) | Idea | Not built |
| <a id="idea-448"></a>448 | Paper Size Comparator (A0–A8, B-Series, ANSI, Arch) | [Covered](../src/apps/paper-size-comparator/meta.ts) — 38 ISO/US/Arch/Photo sizes, proportional SVG overlay, DPI pixel & GSM weight calculator, CSV export | EN, VI |
| <a id="idea-449"></a>449 | Sun Position, Golden Hour & Blue Hour Local Calculator | [Covered](../src/apps/golden-hour-calculator/meta.ts) — Covered by the shipped offline NOAA/Meeus sun position, golden hour & blue hour calculator (polar day/night safe, SVG elevation plot & hourly table). | EN, VI in existing tool |
| <a id="idea-450"></a>450 | Moon Phase Calendar & Illumination Visualizer | [Covered](../src/apps/moon-phase-calendar/meta.ts) — Meeus lunar engine, SVG terminator disc & monthly calendar | EN, VI |

### 10. Gaming, Hardware Tests, Time & Shareable Utilities (451–500)

| ID | Idea | Status / existing tool | Languages |
| ---: | --- | --- | --- |
| <a id="idea-451"></a>451 | FPS Mouse Sensitivity Converter (Valorant, CS2, Apex, Overwatch) | [Covered](../src/apps/fps-sensitivity-converter/meta.ts) — exact yaw conversion across 12 FPS titles, cross-DPI scaling, mousepad fit SVG, CSV export | EN, VI |
| <a id="idea-452"></a>452 | eDPI & cm/360 Mouse Sensitivity Calculator | [Covered](../src/apps/edpi-sensitivity-calculator/meta.ts) — Covered by the shipped eDPI & cm/360 sensitivity calculator (8 FPS games, cross-game conversion & desk-pad scale). | EN, VI in existing tool |
| <a id="idea-453"></a>453 | Custom FPS Crosshair Previewer & Code Exporter | [Covered](../src/apps/fps-crosshair-generator/meta.ts) — 5-map contrast stage, CS2 share-code codec, Valorant profile & SVG overlay | EN, VI |
| <a id="idea-454"></a>454 | Aim & Reaction Time (ms) Benchmark Test | [Covered](../src/apps/aim-reaction-time-benchmark/meta.ts) — Visual reaction ms + 30-target aim grid, log-normal bell SVG & CSV export | EN, VI |
| <a id="idea-455"></a>455 | Click Speed Test (CPS — 1s/5s/10s) | [Covered](../src/apps/click-speed-cps-tester/meta.ts) — 1s–60s CPS/CPM/jitter/bounce analyzer, live ripple pad & CPS timeline SVG curve | EN, VI |
| <a id="idea-456"></a>456 | Mouse Double-Click Fault & Scroll Wheel Tester | Idea | Not built |
| <a id="idea-457"></a>457 | Mouse Polling Rate (Hz) Live Checker | Idea | Not built |
| <a id="idea-458"></a>458 | Mechanical Keyboard Key Rollover & Ghosting Tester | [Covered](../src/apps/keyboard-rollover-tester/meta.ts) — ANSI/TKL/60% matrix, NKRO/chatter detector & QA report | EN, VI |
| <a id="idea-459"></a>459 | Gamepad / Controller Stick Drift & Deadzone Tester | [Covered](../src/apps/gamepad-stick-drift-tester/meta.ts) — Gamepad API + simulator, 8-sector circularity ring SVG, deadzone & rumble test | EN, VI |
| <a id="idea-460"></a>460 | Monitor Dead Pixel & Backlight Bleed Fullscreen Tester | [Covered](../src/apps/monitor-pixel-bleed-tester/meta.ts) — 12-pattern fullscreen QA suite, 3×3 defect map & report export | EN, VI |
| <a id="idea-461"></a>461 | Screen Refresh Rate (Hz) & Frame Skipping Visual Test | [Covered](../src/apps/screen-refresh-rate-tester/meta.ts) — rAF Hz/jitter/drop analyzer, canvas motion clarity bench & telemetry SVG graph | EN, VI |
| <a id="idea-462"></a>462 | Screen Resolution, Viewport & Pixel Density (PPI) Detector | [Covered](../src/apps/viewport-ppi-resolution-detector/meta.ts) — Live viewport/DPR/gamut/breakpoint telemetry, Retina PPI math & frame comparison SVG | EN, VI |
| <a id="idea-463"></a>463 | Browser Touch & Multi-Touch Digitizer Tester | Idea | Not built |
| <a id="idea-464"></a>464 | Chess Clock / Two-Player Board Game Timer (Fischer/Bronstein) | [Covered](../src/apps/chess-clock/meta.ts) — Covered by the shipped two-player chess clock (Fischer increment, Bronstein & Simple Delay, Web Audio click, keyboard shortcuts & 6 presets). | EN, VI in existing tool |
| <a id="idea-465"></a>465 | RPG Polyhedral Dice Roller (d4–d100 + Modifiers & History) | [Covered](../src/apps/dice-roller/meta.ts) — Covered by the shipped RPG dice roller | EN, VI in existing tool |
| <a id="idea-466"></a>466 | Tabletop Initiative & Combat Turn Tracker (LocalStorage) | Idea | Not built |
| <a id="idea-467"></a>467 | D&D / RPG Point-Buy & Ability Score Calculator | [Covered](../src/apps/rpg-point-buy-calculator/meta.ts) — 5e/PF/custom point-buy, origin bonuses, SVG radar & stat block | EN, VI |
| <a id="idea-468"></a>468 | Card Shuffler & Custom Deck Probability (Hypergeometric) Calculator | [Covered](../src/apps/hypergeometric-calculator/meta.ts) — Covered by the shipped exact BigInt hypergeometric calculator & Fisher-Yates deck shuffler (presets, SVG distribution chart & custom decklists). | EN, VI in existing tool |
| <a id="idea-469"></a>469 | Board Game Scorekeeper & Round Tally Sheet | [Covered](../src/apps/board-game-scorekeeper/meta.ts) — 2–10 players, portable JSON save, undo & race chart | EN, VI |
| <a id="idea-470"></a>470 | Minecraft Portal Nether-to-Overworld Coordinate Calculator | [Covered](../src/apps/nether-portal-calculator/meta.ts) — Covered by the shipped Minecraft 8:1 Nether/Overworld portal calculator (linking conflict distance, `/tp` command & hub planner). | EN, VI in existing tool |
| <a id="idea-471"></a>471 | Minecraft Circle, Dome & Pixel Sphere Block Planner | [Covered](../src/apps/minecraft-circle-generator/meta.ts) — 2D/3D voxel rasterizer with layer scrubber, ghost overlay, stack counts, SVG/ASCII/CSV export | EN, VI |
| <a id="idea-472"></a>472 | Elo Rating Change & Match Win-Probability Calculator | [Covered](../src/apps/elo-rating-calculator/meta.ts) — single match, TPR binary search, Bo3–Bo9 & logistic SVG | EN, VI |
| <a id="idea-473"></a>473 | Single & Double Elimination Tournament Bracket Maker (URL-Shareable) | [Covered](../src/apps/tournament-bracket-maker/meta.ts) — Single/double elimination (3–32 teams), BYEs, cascade clear, URL hash & SVG bracket | EN, VI |
| <a id="idea-474"></a>474 | Round-Robin Match Schedule Generator | [Covered](../src/apps/round-robin-schedule-generator/meta.ts) — Circle-method fixtures (2–32 teams), BYEs, venue slots, standings, H2H SVG & .ics | EN, VI |
| <a id="idea-475"></a>475 | Random Spin-the-Wheel Decision Picker (URL-Shareable) | [Covered](../src/apps/spin-wheel-picker/meta.ts) — CSPRNG weighted wheel SVG, elimination & #wheel= sharing | EN, VI |
| <a id="idea-476"></a>476 | Random Team / Group Splitter (with "Keep Apart" Rules) | [Related](../src/apps/team-generator/meta.ts) — Related; balanced random teams exist, keep-apart rules remain unbuilt | EN, VI in existing tool; remainder not built |
| <a id="idea-477"></a>477 | Secret Santa / Gift Exchange Pair Generator (Encrypted Links) | Idea | Not built |
| <a id="idea-478"></a>478 | Fair Coin Flip, Lottery Number & Weighted Raffle Picker | [Covered](../src/apps/coin-lottery-raffle-picker/meta.ts) — zero-bias CSPRNG coin batch, lottery presets & weighted raffle | EN, VI |
| <a id="idea-479"></a>479 | Aesthetic Pomodoro Timer with Task List (LocalStorage) | [Related](../src/apps/focus-timer/meta.ts) — Related; focus/break timer exists, task list and persistence remain unbuilt | EN, VI in existing tool; remainder not built |
| <a id="idea-480"></a>480 | HIIT / Tabata Interval Workout Timer with Beeps | [Covered](../src/apps/hiit-tabata-interval-timer/meta.ts) — Drift-free ring & timeline SVGs, Web Audio beeps, 6 presets & JSON export | EN, VI |
| <a id="idea-481"></a>481 | Multi-Stopwatch & Lap Split Recorder (CSV Export) | [Covered](../src/apps/multi-stopwatch-lap-recorder/meta.ts) — 8 monotonic stopwatches, lap stats, SVG chart & CSV | EN, VI |
| <a id="idea-482"></a>482 | Visual Countdown Timer to Shareable URL Event Date | Idea | Not built |
| <a id="idea-483"></a>483 | Age Calculator (Exact Years, Months, Days & Next Birthday) | [Covered](../src/apps/exact-age-calculator/meta.ts) — DST-proof Y/M/D, leap policy, 10k-day milestones & planets | EN, VI |
| <a id="idea-484"></a>484 | Working / Business Days Between Two Dates Calculator | [Covered](../src/apps/business-days-calculator/meta.ts) — Covered by the shipped Business days calculator | EN, VI in existing tool |
| <a id="idea-485"></a>485 | Add or Subtract Days/Weeks/Months Date Calculator | [Covered](../src/apps/date-add-subtract-calculator/meta.ts) — DST-proof compound, business days & multi-step chain calculator | EN, VI |
| <a id="idea-486"></a>486 | World Clock & Overlap Meeting Timezone Slider (URL-Shareable) | [Covered](../src/apps/world-clock-meeting-planner/meta.ts) — 50 IANA cities, DST-safe 24h overlap heatmap, best-window finder, shareable URL query, and `.ics` export | EN, VI |
| <a id="idea-487"></a>487 | Shift Work & Rotating Schedule Calendar Generator | Idea | Not built |
| <a id="idea-488"></a>488 | Timecard & Weekly Hours Worked Calculator (with Lunch Deductions) | [Covered](../src/apps/timecard-calculator/meta.ts) — Covered by the shipped weekly timecard calculator (lunch breaks, overnight shifts, rounding, overtime 1.5× & CSV export). | EN, VI in existing tool |
| <a id="idea-489"></a>489 | Static QR Code Generator (URL, Text, Email, SMS — SVG/PNG) | [Covered](../src/apps/qr-code-generator-svg-png/meta.ts) — Spec-exact ISO 18004 v1–15 encoder, 6 payload builders, WCAG check, logo & SVG/PNG | EN, VI |
| <a id="idea-490"></a>490 | Printable Wi-Fi Login QR Code Card Maker | Idea | Not built |
| <a id="idea-491"></a>491 | vCard Digital Contact QR Code Generator | Idea | Not built |
| <a id="idea-492"></a>492 | Barcode Generator (UPC, EAN-13, Code128, ISBN) | [Covered](../src/apps/barcode-generator-svg-png/meta.ts) — Zero-dep Code128/EAN-13/EAN-8/UPC-A/ISBN-13/Code39/ITF-14 SVG+PNG & batch sheet | EN, VI |
| <a id="idea-493"></a>493 | Webcam & Uploaded Image QR / Barcode Scanner (Local) | Idea | Not built |
| <a id="idea-494"></a>494 | Minimalist Local-First Kanban Board (JSON Backup) | [Covered](../src/apps/local-kanban-board/meta.ts) — In-memory WIP-limited Kanban, drag/keyboard moves, JSON backup & flow chart SVG | EN, VI |
| <a id="idea-495"></a>495 | Habit Streak Calendar & Contribution Heatmap (LocalStorage) | Idea | Not built |
| <a id="idea-496"></a>496 | Eisenhower Priority Matrix Drag-and-Drop Board | [Covered](../src/apps/eisenhower-priority-matrix/meta.ts) — Drag/button Q1–Q4 matrix, focus-health donut SVG, undo/redo & JSON/MD/CSV backup | EN, VI |
| <a id="idea-497"></a>497 | Weighted Decision Matrix (Pros/Cons Scorer — URL-Shareable) | [Covered](../src/apps/decision-matrix/meta.ts) — Covered by the shipped Weighted decision matrix | EN, VI in existing tool |
| <a id="idea-498"></a>498 | Offline Excalidraw-Style Quick Sketch & Whiteboard Pad | Idea | Not built |
| <a id="idea-499"></a>499 | Local Browser Clipboard Scratchpad & Sticky Notes | Idea | Not built |
| <a id="idea-500"></a>500 | Client-Side Text Encryptor/Decryptor (AES-GCM Shareable Link) | [Covered](../src/apps/aes-gcm-text-encryptor/meta.ts) — Web Crypto PBKDF2 + AES-256-GCM binary envelope, #enc= link & entropy meter | EN, VI |
