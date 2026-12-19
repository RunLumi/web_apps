# Growing a useful catalog

A person should land on a working tool, complete one task and leave with the result. The build can accommodate a large directory. Demand for each tool remains an open question. The [app registry](APP_REGISTRY.md) tracks published tools and the uncommitted idea backlog.

Read the [2026–2030 strategy](STRATEGY.md) for the proposed comparison, decision thresholds and engineering priorities.

## First week after launch

Test one workflow at a time. Start with subtitle repair. Keep the JSON converter and coffee timer as alternatives for recurring work and daily habits. The comparison in the strategy takes precedence for the subtitle pilot.

1. Give five people per tool a task they already perform. Ask them to use their own device and keep private files there. Observe what they try first, whether the result works in the target application and what they would use instead.
2. Fix any incorrect output or input loss before adding scope. For each tool, aim for at least four of five unassisted completions. Ask for a second use on another day. Two repeat users justify investigating the next related task. These are provisional decisions for a small sample.
3. Record completion, failure and voluntary reuse counts without collecting inputs. If people need coaching, repair the workflow. If the task rarely recurs, evaluate it on search demand and successful output instead. Pause adjacent variants when neither a recurring problem nor a distinct search need appears.

## Next candidates to test

| Existing tool | User problem to verify | Small experiment |
| --- | --- | --- |
| Subtitle shifter | Delay increases through a video | Ask an editor to align two timestamps and compare start and end playback |
| JSON to CSV | API data arrives as JSON Lines | Test one newline-delimited import as a mode of the converter |
| Pour-over coffee | Repeat a recipe on a second device | Share only dose, ratio and timings through a validated fragment |
| Image compressor | An upload form enforces a byte ceiling | Try a target-size export and report if the threshold cannot be met |
| Running pace | Race-day phone access is awkward | Let five runners print a split band and test the fit |
| Random teams | People need to rotate partners across rounds | Check pairing counts on repeated classroom rounds |
| CSS box shadow | A design needs multiple shadow layers | Add reorderable layers and test pasted output in a real style sheet |
| Focus timer | A teacher needs a large public countdown | Test a distraction-free full-screen mode |

## Publication and discovery

- **8 to 25.** Refine the initial tools using observed failures. Add a new URL only when the input, output or audience workflow differs substantially. Keep language variants paired. Link to a useful next step.
- **25 to 100.** Inspect search queries, impressions, clicks and indexing by locale and landing page. Investigate pages that compete for the same task. Consolidate duplicates and redirect retired paths. Publish original worked examples with constraints and sources where facts require them.
- **100 to 1,000.** Measure search-index size, page weight, asset count, build time and slow-device performance. Split indexes by language and category if measured latency requires it. Check the account's current Cloudflare limits before adding large WASM or model files. Budget ongoing maintenance per tool and retire incorrect tools.

The directory has no visitor identifiers or event tracker. Search Console clicks, page loads and downloads are different measurements. None gives monthly active users on its own. If repeat-use metrics become necessary, define the active event, period and privacy approach before changing the product.

Follow [Google's guidance on search and generative features](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide). Use clear static instructions, useful outputs and tested examples. Do not publish keyword-only variants or represent structured data as a ranking guarantee.
