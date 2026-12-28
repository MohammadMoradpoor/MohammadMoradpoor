# Engineering telemetry

The card combines the [public GitHub snapshot](data/public-profile.json) (`GITHUB_API`) with [owner-supplied project records](data/profile.telemetry.json) (`CONFIGURED`). The [audit](AUDIT.md) covers previous designs. Open the [light](assets/public-builder-profile-mobile.png) or [dark](assets/public-builder-profile-mobile-dark.png) single-column image at full size to zoom in.

## What to maintain

Edit [data/profile.telemetry.json](data/profile.telemetry.json). Anyone can read this file. Keep private repository links, credentials and confidential implementation details out of it.

| Key | Meaning |
| --- | --- |
| `source` | Keep `CONFIGURED`. |
| `username`, `name`, `positioning` | GitHub identity and one concise sentence. The renderer adds the final period to the name. |
| `headline.source`, `headline.metric` | Use `GITHUB_API` with `runs` or `commits` to plot a public series. See below for a curated series. |
| `stack.primary[]`, `stack.ai[]`, `stack.infrastructure[]` | Each tool appears once. The header shows the primary tools. Both footer groups keep their configured order. |
| `projects[].name`, `projects[].source`, `projects[].visibility` | The three named systems in display order. Keep `CONFIGURED` and `PRIVATE`. |
| `projects[].focus`, `projects[].commit` | A short focus line and a documented commit timestamp in UTC. |
| `projects[].languages[].name`, `projects[].languages[].percentage` | Positive source-size shares in tenths totaling exactly 100.0 for each system. |
| `projects[].architecture.title`, `.runtime`, `.summary` | Titles form the runtime line. The standalone SVG exposes the tools and description in each project tooltip. |
| `projects[].evidence[]` | Documented evidence keys from the table below. An empty list contributes nothing. |

The [strict schemas](scripts/lib/config.mjs) reject unknown properties, invalid dates, duplicate tools across the card, invalid shares and unsupported evidence keys. Projects with more than three entries show the largest two, any additional measured Go share and the balance under Other. The summary totals integer tenths. Stack choices are curated and never automatically add language shares or radar evidence.

**Curated language mix** shows a single composition for each project. Each small curve ranks the caption shares from smallest to largest on a fixed 0–100% scale. Its upward slope follows from sorting and carries no information about growth, commits or elapsed time. A single language gets one point. The standalone SVG tooltip includes the full breakdown when the caption groups languages under Other.

The adjacent date comes from the configured UTC commit record for that project. The three mixes and timestamps match the project records in revision `9bc5994`. The public collector has no private repository history or underlying byte counts to independently verify those entries or keep them current.

## Headline and trend

The default headline counts runs across public GitHub Actions workflows. Its caption identifies how many belong to the profile repository. A run includes any outcome and can represent routine maintenance of this profile. The panel separately reports successful runs over completed runs.

The value is the sum of twelve weekly counts. The signed change is the sum of weeks 9–12 minus the sum of weeks 5–8, in the same units. The curve starts at zero and passes through each cumulative weekly total. [Monotone cubic interpolation](scripts/lib/charts.mjs) preserves flat weeks. Hover over any week in a standalone SVG to see its UTC dates, count and running total. A verified zero produces a flat line. Missing run history shows `N/A` and suppresses the curve and change.

To use private telemetry, replace the entire `headline` object. Set `source` to `CONFIGURED`, `metric` to a short descriptive label, `provenance` to the public-facing source description, `through` to the inclusive UTC end date (`YYYY-MM-DD`) and `weekly` to twelve nonnegative integer counts, oldest first. Use only documented observations. The card labels this series as curated and derives its date range independently. The footer refresh date always refers to GitHub.

## Radar methodology

**Project evidence coverage** uses five distinct checks per axis. A check matches a configured project evidence key or a public repository topic, language or workflow rule in [radar.mjs](scripts/lib/radar.mjs). Each check contributes once, including when both sources match. The formula is `clamp(round(100 × matched checks / 5), 0, 100)`. Each grid ring represents 20 percentage points. The renderer rejects non-finite inputs.

| Axis | Eligible evidence keys |
| --- | --- |
| AI & LLM SYSTEMS | `language-models`, `multi-agent`, `agent-routing`, `model-api`, `retrieval` |
| ML & VISION | `imaging`, `biosignals`, `ocr`, `document-extraction`, `model-training` |
| DISTRIBUTED BACKEND | `service-api`, `durable-workflows`, `persistent-state`, `messaging`, `distributed-tracing` |
| REALTIME & VOICE | `realtime-media`, `telephony`, `agent-handoff`, `speech-recognition`, `speech-synthesis` |
| FULL-STACK & CLOUD | `web-client`, `server-runtime`, `containers`, `automation`, `cloud-platform` |

The profile repository never contributes to this calculation. Topics are owner-supplied metadata returned by GitHub. Language presence and active workflow definitions are proxies for technology use. Missing evidence earns no points. The chart measures recorded coverage, with no claim about proficiency, reliability or scale. Open the [standalone dark SVG](assets/public-builder-profile-dark.svg) in a browser and hover over a vertex for matches and provenance. The PNG versions have no interactive tooltips.

## Public snapshot and time windows

The [collector](scripts/lib/github.mjs) writes [data/public-profile.json](data/public-profile.json). It stores public repository names, topics, language names, active workflow counts, weekly aggregates and run outcomes. It never writes event messages, titles, tokens or private repository data.

Public event counts cover the 84 complete UTC days ending the day before the observation timestamp. Repository, language and active workflow counts describe the inventory at refresh. A dash means there were no completed runs. `N/A` means the API could not provide the metric. Reviews, active days and releases remain available in the snapshot.

| Signal | Rule |
| --- | --- |
| Commits | [Indexed public commits](https://docs.github.com/en/search-github/searching-on-github/searching-commits) attributed to the account, by author date and unique SHA. |
| PRs opened | [Public pull requests](https://docs.github.com/en/rest/search/search#search-issues-and-pull-requests) by author and creation date, deduplicated by ID. |
| PR reviews | Search public PRs updated since the window began with `reviewed-by`, then count distinct [submitted reviews](https://docs.github.com/en/rest/pulls/reviews#list-reviews-for-a-pull-request) by the account at submission time. |
| Active days | Distinct UTC dates with at least one of those three authored events, including activity on other public repositories. |
| Repositories and languages | [Public originals](https://docs.github.com/en/rest/repos/repos#list-repositories-for-a-user) owned by the account, excluding forks and archives. Both KPIs include the profile repository. A language counts once across all qualifying repositories with positive byte counts. |
| Releases | Published, non-draft [GitHub releases](https://docs.github.com/en/rest/releases/releases#list-releases) across public originals, including prereleases. |
| Active workflows | Current [workflow definitions](https://docs.github.com/en/rest/actions/workflows#list-repository-workflows) with state `active`. |
| Actions runs and passes | Unique [workflow runs](https://docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-repository) created in the window across public originals. Repeated attempts share a run ID. The highest observed attempt determines the outcome. Passes count the `success` conclusion over all completed runs, including failures, cancellations and skips in the denominator. With no completed runs the ratio is undefined. “Profile repository only” appears when every observed run belongs to that repository and the total is positive. Automation never adds active days. |

**Freshness and limits.** GitHub search indexing, author attribution, access and run retention limit coverage. Every search requests public results and the collector confirms repository visibility. HTTP 403 or 404 on an optional endpoint marks that metric unavailable across its scope. Missing reviews also invalidate active days. On rate limits, network failures, incomplete pagination or missing Actions states and completed run conclusions, the updater warns and retains the last valid same-account snapshot and timestamp. Without one it fails. Pagination is bounded to ten pages of 100 rows per query. The timestamp records the first sync of the saved observation. Repeated identical results within that window retain it. Each UTC day advances the window.

## Reproducing the card

CI uses Node 22.15.0 on Ubuntu 24.04. Keep optional native packages enabled for Resvg and Oxlint.

```sh
npm ci --include=optional
npm run verify
npm run update
```

`npm run verify` validates the schemas, lints, tests and builds offline. `npm run build` and `npm run render` use the saved snapshot only. `npm run update` makes public GitHub requests with an optional `GH_TOKEN`. Local commands never push.

The [SVG renderer](scripts/lib/profile-svg.mjs) uses pinned [Fontsource outlines](assets/fonts/README.md) and [official brand artwork and Primer Octicons](assets/toolchain/README.md). Resvg renders the 1200 × 1600 and 600 × 2760 viewBoxes at 2× with system fonts disabled. Both themes share geometry. All four variants pass bounds and text collision checks before any files are replaced. The [light](assets/public-builder-profile.svg) and [dark](assets/public-builder-profile-dark.svg) desktop SVGs are published alongside the four PNGs. The mobile SVGs are local previews.

The README uses [GitHub’s supported picture element](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#images) with a viewport breakpoint of 1048 px. On the public profile in Chromium, GitHub's sidebar left 383 px for the image at a 768 px viewport and 600 px at 1049 px. The single-column version covers the narrower range. Available width varies with GitHub's layout and browser zoom. At 320 px the profile allowed only 238 px for the image. The PNG has a short text alternative, fixed-size lettering and no selectable text. Open a standalone SVG for its accessible description, source details and chart values.

The [pull-request workflow](.github/workflows/check-profile.yml) compares an offline build against the committed assets. Regenerate the assets after changing inputs or rendering code. The [refresh workflow](.github/workflows/update-public-profile.yml) runs at 05:17 UTC daily, on relevant pushes and on dispatch. It requests Actions and pull request read access plus contents write access for the publishing step. It runs the rendering tests against the new snapshot and checks that an offline rebuild reproduces the staged exports before publishing. Identical files are left untouched. Only the profile repository on master publishes changed outputs. No personal token or private repository access is required.
