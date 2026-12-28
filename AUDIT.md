# Profile generator audit

## Footer spacing and optional account activity · 28 December 2026

The reference was the saved working tree corresponding to `6be169b`. Both JSON inputs, bundled font files, icon sources, palette, landscape and radar rules retained their hashes. [Data sources and owner setup](RANKING.md) describe the two collection paths.

The first gap runs from the outer panel stroke to the top of the rule. The second runs from the bottom of the rule to the first title outline. Trials compared 25%, 30%, 35% and 40% reductions of the first gap with 20–30% reductions of the second. The selected offsets leave about 40 units above the rule and keep the title farther from the rule than from the tools below it. On mobile, moving the footer 28 units also eliminated the three one-level raster differences observed at 27 units.

| Layout | Panel to rule | Rule to title | SVG size | PNG size |
| --- | --- | --- | --- | --- |
| Desktop | 61.25 → 40.25 (34.3%) | 44.68 → 33.68 (24.6%) | 1200 × 1600 → 1200 × 1568 | 2400 × 3136 |
| Mobile | 59 → 41 (30.5%) | 40.87 → 30.87 (24.5%) | 600 × 2760 → 600 × 2732 | 1200 × 5464 |

| Check | Result | Observation |
| --- | --- | --- |
| Aligned comparison | PASS | Compared the original and current RGBA pixels at 2× in both themes. The desktop rule moved up 21 units and the footer moved up 32. Mobile offsets were 18 and 28. Removed rows contained only the canvas. Zero other pixels changed. Normalizing the corresponding dimensions and translations also reproduced all four SVGs exactly. |
| Public refresh | PASS | An isolated, unauthenticated refresh matched the saved public JSON and all eight exports. The 5 October through 27 December UTC window contained 56 public profile runs, with 56 successes among 56 completed runs across eligible public originals. The chart uses only the profile series even when other repositories run workflows. |
| Privacy and recovery | PASS | Mocked CLI runs exercised public, limited, combined, partial-error, missing-secret and recovery states. Tests checked credential isolation, restricted counts, identity, pagination, retry outcomes, stale dates and synthetic identifiers in logs and exports. PNGs contained only IHDR, IDAT and IEND chunks. |
| Responsive layout | PASS | Local Chromium used the README picture element and the previously measured GitHub content widths. The correct variant and dimensions loaded at 320, 375, 390, 430, 768, 1024, 1048, 1049, 1280 and 1440 px for both themes and all three scopes. At a 320 px viewport, fine text can require zoom in the 238 px image. |
| Chart and stack semantics | PASS | Radar axes matched 4, 4, 3, 3 and 3 of five evidence checks. Project curves rank curated language shares. The owner's stack specifies LangChain. Docker and Kubernetes appear only in infrastructure. |
| Validation | PASS | 70 tests passed. Schema, lint, build, XML references, PNG structure and the strict release audit passed. Repeat builds and a clean offline install reproduced all eight files byte for byte. |
| Private access and publication | NOT VERIFIED | No live user credential was available. The checked outputs remain public. No workflow dispatch or push was performed. |
| Type checking | NOT APPLICABLE | No separate type-checking command is configured. |

## Earlier design freeze · 28 December 2026

The reference for this check was revision `00237de` with the same saved data, fonts, Node 22.15.0 and Resvg 2.6.2. The [methodology](RANKING.md) describes the data sources, time windows and limits.

| Check | Result | Observations |
| --- | --- | --- |
| Visual comparison | PASS | Only the desktop language heading, the radar heading and caption area, and the rule above the tool grid changed. Moving the rule up nine SVG units reduced the gap below the panel from 71 to 62 units on desktop and from 69 to 60 on mobile. The header, water, chart geometry, tool grid and viewBoxes stayed fixed. |
| Full-resolution pixel comparison | PASS | The two desktop PNGs each changed at 30,940 pixels and the two mobile PNGs at 12,335 pixels. Zero pixels changed outside the combined old and new outlines of the affected labels and rule. |
| Data and assets | PASS | The public API matched the saved 84-day window. All 13 registry keys appeared once. Both themes retained the original Docker file. The three project mixes and dates matched the earlier configured records. |
| Browser selection | PASS | Chromium loaded the intended file in both themes at 320, 375, 390, 430, 768, 1024, 1048, 1049, 1280 and 1440 px with the revised media queries applied locally to the public profile DOM. GitHub had left only 383 px for the desktop image at a 768 px viewport. |
| Accessibility | PASS | Tested foreground and background tokens gave at least 5.86 to 1 for text including badges and 4.53 to 1 for the data strokes against their base surfaces. Fine grid lines and decorative artwork have lower contrast. The SVG description includes the values behind the outlines. |
| Build and validation | PASS | 58 tests passed. The lint, schema, XML, PNG and reference checks passed. An offline clean install reproduced all eight files byte for byte. The strict release check used a temporary denylist derived from the original README. |
| Independent verification | NOT VERIFIED | Private source bytes, the latest private commits, a separate LangGraph dependency, assistive technology behavior and the revised live deployment were outside the available evidence. Small image text can still require zoom. |
| Type checking | NOT APPLICABLE | The package defines no type-checking command. |

## Bridge and telemetry rendering

The [bridge](scripts/lib/horizon.mjs) projects both cable planes, tower faces and the deck from shared coordinates. The banks overlap the approaches. A continuous horizon, fading pier reflections and two smooth contours form the water. The [header](scripts/lib/toolchain-marks.mjs) shows the five primary tools. Docker and Kubernetes appear only in the infrastructure group. The [project curves](scripts/lib/charts.mjs) use the caption shares and retain the full measurements in SVG titles. The shorter “Active workflows” label keeps the snapshot date in its tooltip.

## Previous continuous horizon revision

I inspected the working tree, the last committed generator, both workflows, configuration, lockfile, font and icon assets, all tests and the four previous renders before making changes. The comparison target was `watermarked_img_12953649458843212078.jpg`. Neither `public-builder-profile.jpg` nor `public-builder-profile-dark_3.jpg` is in this repository. The observations below concern the SVGs and PNGs produced by the code. JPEG compression and any edits made outside the repository could not be assessed.

### Generator and data flow

1. [The updater](scripts/update-profile.mjs) reads [the curated file](data/profile.telemetry.json). [The REST collector](scripts/lib/github.mjs) checks account and repository visibility, gathers topics, languages and Actions workflows, searches public commits and PRs, and gathers reviews, releases and run outcomes. It reduces public events to 12 complete UTC weeks and retains a validated same-account snapshot if the service fails. The GraphQL queries listed in the historical notes only exist in the older Git revision.
2. [Zod schemas](scripts/lib/config.mjs) validate the curated and [GitHub](data/public-profile.json) inputs independently and check their account names. The private records supply focus, language shares, UTC commit dates, runtime descriptions and evidence. The radar scores distinct evidence matches and excludes the profile repository.
3. [The offline entry point](scripts/render-profile.mjs) composes [SVG](scripts/lib/profile-svg.mjs) from the saved inputs. [OpenType.js](scripts/lib/svg.mjs) uses pinned Inter and Source Serif 4 Latin WOFF outlines. [Bounds checks](scripts/lib/bounds.mjs) validate dimensions, numbers, geometry and text collisions. [Resvg](scripts/lib/assets.mjs) makes 2× PNGs with system fonts disabled. There is no Canvas or JPEG stage.
4. [The read-only check](.github/workflows/check-profile.yml) rebuilds on pull requests and dispatch. [The refresh](.github/workflows/update-public-profile.yml) runs daily at 05:17 UTC, on relevant pushes and on dispatch. It restricts publication to master in the profile repository. The new offline comparison checks the refreshed files against a second render before committing.
5. [The README](README.md) previously used two pictures behind theme-specific fragments. One responsive picture now selects among four PNGs at 600 px and by color preference. Both desktop SVGs are linked, while mobile SVGs remain local previews.

### Defects and changes

| Area | Finding and resolution |
| --- | --- |
| Light theme | The header forced the dark canvas, pale lettering and white marks. The feature looked detached above the light body. [Theme tokens](scripts/lib/theme.mjs) now cover the sky, water, steel, outlines, foreground, typography and change indicator. The light surface stays off-white from top to bottom. |
| Dark theme | A glowing crescent dominated the right corner. Equal towers, horizontal deck, small right-side landscape, abrupt clip and bottom rule flattened the scene. [The horizon](scripts/lib/horizon.mjs) uses two perspective towers, computed cables and hangers, two gulls and a shallow waterline. Both themes leave an uninterrupted strip of canvas above the metrics. |
| Identity | The oversized name, two job-description lines and seven marks left too little space for the landscape. The smaller heading now has one positioning sentence and five distinct marks. |
| Tooling | Docker, Go, Temporal and MCP appeared in both regions. A separate Go caption repeated the wordmark. The two footer groups had unequal grids. [The marks](scripts/lib/toolchain-marks.mjs) now use disjoint groups of five, four and four. PyTorch, LiveKit, LangChain and Qdrant form the AI group. Linux, AWS, Docker and Kubernetes occupy the second group. |
| Hierarchy | The previous panel was wider, KPIs used bright blue, dates aligned with the last row of text, and the bottom band lacked a provenance divider. The revised 1200 × 1600 composition uses a 340-unit panel, neutral tabular values, aligned dates and sparklines, and a ruled footer. |
| Narrow screens | The earlier subtitle split onto multiple lines, marks crowded the bridge and closely spaced contours could alias. The 600 × 2760 layout reserves space for the sentence, stacks the two columns and reduces contour density. At 320 px the small provenance line was difficult to read. The handle and refresh date now share one line above larger source text. |
| Small marks | Hand-colored silhouettes lost detail on light surfaces. [Local artwork](assets/toolchain/README.md) preserves the colors and contours of Python, Tux and Qdrant. LangChain and LiveKit use separate symbols for light and dark backgrounds. Header spacing accounts for the width of the Go wordmark. |
| Headline sizing | A six-digit total could crowd a valid 58-character source caption out of the desktop column. Source text can use the whole column, and wide changes can wrap their comparison label. The chart and date baselines stay fixed. |
| Evidence | The target's production counts, year-long activity, private Go shares and private trend histories have no corresponding measurements here. GitHub workflow runs identify their scope, public counts keep their actual window, and each project sparkline plots configured language shares. The stack is curated and cannot change those values. |
| API integrity | Missing workflow states, run statuses or completed conclusions could silently alter the reported totals. Incomplete records now trigger the same fallback as incomplete pagination. Each activity row exposes the scope and date in the standalone SVG. |
| Regression coverage | Earlier tests allowed the dark banner in both themes and required a second Go mark. Tests now sample rendered pixels at both former seams, check text contrast, count unique icons, verify fixed viewBoxes and compare repeat exports in both themes. The refresh job repeats those checks after collection. |

<details>
<summary>Previous designs and historical audit notes</summary>

## Findings before the editorial refactor

The starting working tree already differed substantially from Git revision `9bc5994`. The generator and its four rendered previews used a framed landscape with a walking figure, uppercase labels from `FIG_000` through `FIG_006`, two equal columns and three separate architecture cards. Each project had another border, private badge and language bar. A six-row activity matrix and a separate public code strip competed with the project details. The earlier follower, star and GitRanks blocks had already left the active renderer. The retired ranking archive remains available in Git history.

| Area | Starting implementation | Editorial revision |
| --- | --- | --- |
| Inputs | [Zod schemas](scripts/lib/config.mjs) joined private projects, tools and evidence to a same-account [public snapshot](data/public-profile.json). | [Curated inputs](data/profile.telemetry.json) now cover the second positioning line, two footer groups and the source of the headline. |
| Collector | [GitHub REST](scripts/lib/github.mjs) checked repository visibility, gathered language and topic evidence and recorded 12 UTC weeks. The working tree had retired the CLI and GraphQL queries. | The live run count drives the default chart. The profile repository's contribution to the total is visible. |
| Composition | [Node ESM](scripts/render-profile.mjs) generated outlined SVGs and 2× Resvg PNGs. No Canvas or JPEG stage existed. | [One SVG](scripts/lib/profile-svg.mjs) contains the Bosphorus header, cumulative chart, project rows, runtime line, one metrics panel and two stack groups. Narrow screens stack the columns. |
| Fonts and marks | OpenType.js read pinned Inter and JetBrains Mono WOFFs. Simple Icons supplied most marks. | Inter with tabular digits and Source Serif 4 italic are outlined locally. The AWS path comes from the repository. The renderer stopped using VT323 and the older toolchain SVGs. |
| Publication | A read-only check and a daily, push or manual refresh published four PNGs, the dark SVG and the snapshot. | Both workflows pin the same runtime. The check compares regenerated files to the committed versions. The refresh explicitly stages only those six outputs. |
| README | Two theme-specific pictures switched to mobile at 600 px. | The same paths support the updated cards, with links to the [standalone SVG](assets/public-builder-profile-dark.svg) and [methodology](RANKING.md). |

The supplied design establishes placement and typography. Production run totals, deployment and agent counts, private activity histories and project-level Go percentages lack supporting observations in the repository. The card therefore uses measured public counts, configured dates and sparklines of measured language shares.

## Earlier audit notes

The following sections describe earlier design iterations. Their dimensions, counters and file names are historical.

## Earlier generator at Git revision `9bc5994`

The original Node ESM updater combined `config/profile.json`, `config/presentation.json` and `config/portfolio-projects.json` using custom validators. It authenticated the GitHub CLI through `GH_TOKEN`, `GITHUB_TOKEN` or `gh auth token`. REST supplied the account, owned repositories, organizations and ranking searches. Three GraphQL queries supplied the remaining GitHub data.

- `PublicContributions` requested commits, PRs, issues and reviews grouped by repository over `activityWindowDays`. The limit was 100 repositories per category. These totals did not contain individual event dates.
- `MergedPullRequestOrganizations` paged through merged PRs to attribute external contributions, additions and deletions.
- `RepositoryLanguages` fetched up to 100 language byte counts for repositories selected by stars and recency. Rounding shares independently to tenths could leave a residual.

The updater also refreshed GitRanks and creator benchmarks, computed a builder index and wrote a fingerprinted snapshot plus rolling history. The renderer stacked two nested SVGs. OpenType.js outlined VT323 display text, while ordinary SVG text depended on installed fonts. Actions installed `rsvg-convert` and published four PNGs, the snapshot and history. The README selected a PNG by theme and viewport. These dependencies and ranking calculations had already been replaced in the working tree when the second review began.

## Working tree before the second revision

1. The Node ESM entry point `scripts/update-profile.mjs` reads `data/profile.json` and calls `scripts/lib/github.mjs` with the configured account. The collector uses REST with optional `GH_TOKEN`. There are no active GraphQL queries or GitHub CLI calls.
2. `GET /users/{login}` checks ownership. `/users/{login}/repos?type=owner` and `/repos/{owner}/{repo}/languages` count public originals and distinct languages. `/search/commits` filters by public visibility, author and author date. `/search/issues` filters by public PR, author and creation date. External repository lookups confirm visibility. SHA and PR ID deduplication precede UTC bucketing. Incomplete searches stop the refresh.
3. Zod in `scripts/lib/config.mjs` validates identity, two stack lists, five editorial weights, three private language mixes and their architecture notes. A separate schema covers `data/public-profile.json` with 12 calendar months and three counters. The identity check prevents cross-account reuse. The retired archive contained 55 entries with rolling totals and legacy popularity data. It could not supply event dates.
4. `scripts/render-profile.mjs` renders offline. `profile-svg.mjs` composes the header, charts, marks, system and architecture cards, and footer. The pinned Fontsource Latin WOFFs for Inter and JetBrains Mono are measured and outlined by OpenType.js in `svg.mjs`. That revision stopped using the legacy VT323 file. Simple Icons and the local AWS SVG provide paths. Resvg in `assets.mjs` disables system fonts and outputs 2× PNGs. There is no Canvas step.
5. The check workflow runs validation, Oxlint, Node tests and an offline render on pull requests or dispatch. The publishing workflow runs at 05:17 UTC, on relevant pushes and on dispatch. It restricts writes to the profile repository on master, uses the built-in token, and stages just the public snapshot and four PNGs. The README uses GitHub theme fragments and a 600 px picture breakpoint. SVG previews are ignored by Git.

## Defects in the supplied image

| Area | Findings |
| --- | --- |
| Header | The tall wave field and notch leave little space for the telemetry at README scale. The identity sits below most of the artwork. The secondary line and section metadata are especially small and subdued. |
| Marks | The Go and Temporal marks have uneven optical height and weak contrast. The lower row repeats Docker, Kubernetes, Go, Temporal and MCP. The Go wordmark is followed by another Go label. The AWS lettering is distorted. The Python, Linux and small infrastructure marks are soft at this resolution. The raster cannot establish vector source or exact colors. |
| Systems | All three Go percentages conflict with the saved private breakdowns. The first row also changes the Python and TypeScript shares. Its TypeScript legend is misspelled. The Go worker and backend runtime claims lack supporting project records. Private commit dates lack an explicit configured source. The smallest shares are hard to distinguish from the track edge. |
| Radar | The axis names match the requested scope, but “derived focus” supplies no inputs, scale, calculation or evidence. Long labels hug the plot edges. There is no accessible per-axis explanation in a JPEG. |
| Activity | The 4,285 commits, 246 PRs, weekly average, merge rate and garbled growth annotation are unsupported by the snapshot. The 365-day wording and calendar-year caption disagree with the refresh cutoff. The two traces have no keyed legend or numeric scale. Overlay labels cover the data. No review, release, workflow or active-day history is shown. |
| Counters | The 284,500+ runs, 1,240+ deployments and 48 agents have no instrumented source, measurement window or verifiable sync. The “live” label cannot establish production impact. |
| Footer | The stack row repeats tools without providing evidence. The tiny footer gives a UTC refresh time, but its combined source line leaves the scope of the sync unclear. Readers cannot tell which metrics were fetched successfully or how unavailable results are represented. |

## Findings specific to the generator

- The original desktop viewBox was 1200 × 1701, including a 246 px separate banner. The compact viewBox was 600 × 2660. Five labeled development tiles left Docker and Kubernetes in the footer. Python was monochrome. The Go wordmark itself was authentic and appeared once.
- The role line omitted the requested LLM and ML positioning. The radar directly used five configured emphasis values. It did not respond to repositories and had no per-axis evidence.
- The snapshot contained two public originals, six languages, one authored commit and one opened PR, both in November 2026. Shared-scale Bézier interpolation turned two isolated observations into matching peaks. Monthly totals discarded exact active dates and could not support day-window comparisons.
- Topic, workflow, review and release evidence was absent. The repository count included the profile itself. Neither that count nor automation runs can establish product deployments. The collector did not distinguish missing optional access from a global refresh failure.
- SVG tests checked text bounds on saved data. Geometry checks were absent from the live publication path. Dimensions came from layout offsets, and there was no guard against non-finite radar coordinates after a fresh fetch. No actual text clipping was observed in the baseline generated images.

</details>
