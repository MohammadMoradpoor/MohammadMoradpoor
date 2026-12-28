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

**Curated language mix** shows each project's source-size composition in one 100% stacked bar. Segments follow the caption from left to right and use the same language colors across projects within each theme. Widths are proportional to the configured shares, including fractions of a pixel. The caption gives the exact percentages even when a segment is too small to distinguish. The standalone SVG tooltip includes the full breakdown when the caption groups languages under Other.

The adjacent date comes from the configured UTC commit record for that project. The three mixes and timestamps match the project records in revision `9bc5994`. The public collector has no private repository history or underlying byte counts to independently verify those entries or keep them current.

## Headline and trend

The default headline counts public GitHub Actions runs created in the profile repository only. A run includes any outcome and can represent routine maintenance of this profile. The panel separately reports successful runs over completed runs. When other public repositories also have runs, the collector saves the profile's twelve counts separately in `profileWeeks`. The renderer can reuse an older public series only if every run belongs to the profile. It never reconstructs a weekly breakdown from a single total or uses authenticated activity for this chart.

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

The [public collector](scripts/lib/github.mjs) supplies public repository names, topics, language names, active workflow counts, weekly aggregates and run outcomes in [data/public-profile.json](data/public-profile.json). The optional authenticated collector below can add an aggregate `activity` object. It cannot supply repository records, language names, radar evidence, project details or weekly series.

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
| Actions runs and passes | Unique [workflow runs](https://docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-repository) created in the window across public originals. The highest observed attempt for each run ID determines its outcome. Passes count `success` over all `completed` runs, including failure, cancelled, skipped, neutral and timed-out outcomes in the denominator. Pending, queued and running attempts contribute to neither side. With no completed runs the ratio is undefined. Automation never adds active days. |

**Freshness and limits.** GitHub search indexing, author attribution, access and run retention limit coverage. Every search requests public results and the collector confirms repository visibility. HTTP 403 or 404 on an optional endpoint marks that metric unavailable across its scope. Missing reviews also invalidate active days. On rate limits, network failures, incomplete pagination or missing Actions states and completed run conclusions, the updater warns and retains the last valid same-account snapshot and timestamp. Without one it fails. Pagination is bounded to ten pages of 100 rows per query. The timestamp records the first sync of the saved observation. Repeated identical results within that window retain it. Each UTC day advances the window.

## Optional Engineering activity

With no credential and no prior authenticated observation, the card shows **Public activity** using the REST definitions above. An authenticated refresh replaces only those four panel values. The [collector](scripts/lib/activity.mjs) checks the account returned by [GET /user](https://docs.github.com/en/rest/users/users#get-the-authenticated-user) and the GraphQL viewer against the configured login. Both collectors use one observation time. The interval starts at 00:00 UTC 84 days before that date and excludes the current UTC day. REST uses inclusive calendar dates, and GraphQL uses the first through the last included second. The returned collection must match both boundaries.

* **Commits and Pull requests** use the viewer's `totalCommitContributions` and `totalPullRequestContributions` from [ContributionsCollection](https://docs.github.com/en/graphql/reference/users#contributionscollection), including authorized contributions to others' projects. [GitHub attribution](https://docs.github.com/en/account-and-profile/reference/profile-contributions-reference) depends on linked identity, repository eligibility and branches such as the default branch or `gh-pages`. These figures do not cover every commit on every branch. Team and bot activity under separate identities, reviews, comments and merges by others do not become personal contributions. Automation using the owner's identity can still be attributed by GitHub. These totals replace public search counts. No public totals or untyped `restrictedContributionsCount` are added.
* **Active workflows and Runs passed** describe automation by all actors in [repositories owned by the authenticated user](https://docs.github.com/en/rest/repos/repos#list-repositories-for-the-authenticated-user), including accessible forks and archives. Ownership is checked by user ID and login. Organization and collaborator repositories are excluded. The collector deduplicates repository, workflow and run IDs. A repository needs both complete Actions responses to contribute. Active means state `active` at collection time. The ratio uses the same creation interval and completion rules as the public panel.
* **Public + private** requires successful Actions reads in both visibility classes, inventory counts matching the authenticated owner's public and private totals, no denials, no restricted contributions, and positive evidence of a private contribution in the grouped GraphQL visibility flags. Only the two typed totals are counted. The grouped lists request at most 100 flags per kind. **Accessible repositories** indicates verified mixed Actions access with incomplete or unprovable coverage, including selected grants or missing visibility evidence. Neither label promises access to every organization, historical run or contribution hidden by GitHub.

The [strict allowlist](scripts/lib/config.mjs) permits only `coverage`, `commits`, `pullRequests`, `workflows`, `completed` and `passed` in `activity`. Dates come from the public snapshot. Raw responses, private names, IDs, inventory totals and visibility flags stay in memory. Generic failures omit upstream text and URLs. Public aggregate changes over successive refreshes can still reveal changes in overall activity. Enable this only if those totals are suitable for public history.

The authenticated client allows 300 requests in two minutes, 15 seconds per request and one retry on 502, 503 or 504 without a rate-limit signal. An ordinary per-repository denial excludes that repository from both Actions metrics. A failed identity check, token expiry, SSO response, rate limit, partial GraphQL error, incomplete page or absence of mixed Actions access invalidates the authenticated observation. A failed refresh or loss of previously established full coverage retains the previous valid snapshot with **Stale** and its original date. With no valid cache, only a successful public collection can supply a fallback. Removing the secret after using it retains the last aggregate as stale. To return permanently to public mode, remove `activity` and `stale` from the saved snapshot, disable the credential and refresh the public data.

### Owner setup

1. Prefer a short-lived [GitHub App user access token](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-user-access-token-for-a-github-app) authorized by the profile owner. Arrange renewal in a trusted environment before expiry. This workflow does not mint or renew tokens. An installation token cannot establish the personal viewer. A fine-grained PAT for the personal account is an alternative if the user query and Actions reads work with that grant.
2. Select only authorized personal repositories. Grant repository **Metadata read** for discovery and **Actions read** for [definitions](https://docs.github.com/en/rest/actions/workflows#list-repository-workflows) and [runs](https://docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-repository). The private client never requests file contents, PR records or writes. GitHub documents `read:user` for private contributions with OAuth scopes. This is not a fine-grained checkbox. User-token visibility must be verified with the actual grant. Avoid blanket `repo` or write scopes.
3. Protect the trusted `master` branch and review changes to the workflow, dependencies and collector. In the profile repository open **Settings → Secrets and variables → Actions → New repository secret** and save the user token as [`PROFILE_ACTIVITY_TOKEN`](https://docs.github.com/en/actions/security-for-github-actions/security-guides/using-secrets-in-github-actions). Keep it out of files, command arguments and debug logs. The pull-request workflow has no secret reference.
4. The next trusted refresh can publish the totals. To test before publication, run `npm run update` in an isolated checkout with the token injected by a secure environment. Check the scope, date and aggregate keys, then run `npm run verify`. A stale card or public fallback does not verify private access. The scheduled workflow passes the secret only to the updater. The repository's separate `GITHUB_TOKEN` handles the public collector and push. The private credential never authenticates Git.

## Reproducing the card

CI uses Node 22.15.0 on Ubuntu 24.04. Keep optional native packages enabled for Resvg and Oxlint.

```sh
npm ci --include=optional
npm run verify
npm run update
```

`npm run verify` validates the schemas, lints, tests and builds offline. `npm run build` and `npm run render` use the saved snapshot only. `npm run update` makes public GitHub requests with an optional `GH_TOKEN` and collects account activity only when explicitly configured. Local commands never push.

The [SVG renderer](scripts/lib/profile-svg.mjs) uses pinned [Fontsource outlines](assets/fonts/README.md) and [official brand artwork and Primer Octicons](assets/toolchain/README.md). Resvg renders the 1200 × 1568 and 600 × 2732 viewBoxes at 2× with system fonts disabled. Both themes share geometry. All four variants pass bounds and text collision checks before any files are replaced. The [light](assets/public-builder-profile.svg) and [dark](assets/public-builder-profile-dark.svg) desktop SVGs are published alongside the four PNGs. The mobile SVGs are local previews.

The README uses [GitHub’s supported picture element](https://docs.github.com/en/get-started/writing-on-github/getting-started-with-writing-and-formatting-on-github/basic-writing-and-formatting-syntax#images) with a viewport breakpoint of 1048 px. On the public profile in Chromium, GitHub's sidebar left 383 px for the image at a 768 px viewport and 600 px at 1049 px. The single-column version covers the narrower range. Available width varies with GitHub's layout and browser zoom. At 320 px the profile allowed only 238 px for the image. The PNG has a short text alternative, fixed-size lettering and no selectable text. Open a standalone SVG for its accessible description, source details and chart values.

The [pull-request workflow](.github/workflows/check-profile.yml) compares an offline build against the committed assets. Regenerate the assets after changing inputs or rendering code. The [refresh workflow](.github/workflows/update-public-profile.yml) runs at 05:17 UTC daily, on relevant pushes and on dispatch. Its profile-repository token has Actions and pull request read access plus contents write access for publishing. The job runs the rendering and privacy tests after refresh and checks that an offline rebuild reproduces the staged exports. Only the profile repository on `master` publishes changed outputs. Public-only operation requires no personal token or private repository access.
