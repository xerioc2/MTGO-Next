# Windows reconciliation and visual review — December 10, 2026

**The M4.7 audit’s main presentation findings remain valid on Windows.** The application source in GitHub’s `af10451` is identical to the source used for the **0.19.1-alpha.1** Windows portable at `07e910d`. Cloud did not cause the placeholder artwork, small battlefield card identities, dominant decision rail or compact Commander opponent panels.

[Open the Windows HTML gallery](Validation/WindowsReview/Gallery.html) · [40-image inventory](Validation/WindowsReview/Gallery.md) · [Evidence](Validation/WindowsReview/evidence.json) · [Missing Cloud work](MissingCloudWork.md) · [Original Cloud assessment](M47VisualPlayerExperienceAudit.md)

Absolute local gallery path:

```text
C:\Users\xerio\mtgo2.0\Docs\Validation\WindowsReview\Gallery.html
```

The HTML works by opening the file directly; it needs no server or developer tools. Each original PNG is uncropped, with recorded content dimensions, timestamp and SHA-256. There are 16 Windows/Cloud comparison pairs. The requested “main menu” capture is the selectable **Overview** page; ordinary Player Mode initially opens Match setup. The Overview still contains scripted-practice copy, which should not be mistaken for a native game.

## Repository reconciliation

The initial working tree was clean. `main`, `origin/main` and `origin/HEAD` were already at `af1045148f96f4502e631df84a46ec4c3d38be4b`. `git fetch origin --tags` succeeded; the subsequent ahead/behind count was **0 / 0**. No merge, reset or overwrite was needed. The published changes since `07e910d` comprise 66 documentation/screenshot files; **no application, native bridge, test or build-script changes** occurred in those two Cloud commits.

Before fetching, `.local/windows-review/pre-fetch.bundle` preserved all refs and explicitly selected unpublished commits. `.local/windows-review/unpublished-wip.bundle` additionally preserves the old WIP commit. Both remain local; hashes are in the evidence file. No object pruning, stash deletion, data migration or source reset occurred. The three unreachable commits are old Windows M3.2 WIP/index and pre-amend M4.2 work, not the missing Cloud milestones. See the [recovery inventory](MissingCloudWork.md).

The current archive was rehashed, not rebuilt:

| Property | Value |
|---|---|
| Windows runtime | 0.19.1-alpha.1, x64 portable |
| Application checkpoint | `07e910dddf4d9ee59297af6c05aeb353169fd4d2` |
| Published audit checkpoint | `af1045148f96f4502e631df84a46ec4c3d38be4b` |
| Actual ZIP SHA-256 | `06eb25c351b0f5aa0ee82c2d763d9c0975dfab4b6ed5198388f704da31b1b32c` |
| ZIP size | 660,697,145 bytes |
| Native engine | Pinned XMage 1.4.63-V2; installed source-correction records retained |

The collector verifies this SHA against the actual archive. No new portable release or binary upload is part of this review.

## What the Windows captures show

| Finding | Windows observation | Assessment of Cloud audit |
|---|---|---|
| Artwork | Loaded collection and native cards use the installed original placeholders. The ordinary profile has no IndexedDB artwork cache. | Valid. This is the application’s asset/policy baseline, not a Linux image-decoding failure. |
| Collection loading | The fresh Windows capture waits for **32,828 card names**, then filters and inspects Lightning Bolt. | Cloud `catalog.png` still says “Searching…” and “0 card names.” That particular image is a loading-state capture, not representative of the loaded catalog. Its filtered Lightning Bolt capture is valid. |
| Card readability | Large board regions surround small permanent faces; several long opponent names need inspection. Hand size improves above the small breakpoint but stops growing at larger resolutions. | Valid on Windows. More pixels alone do not solve recognition. |
| Priority and decisions | Turn/priority indicators exist but are small. The right rail carries much of the action context. | Valid. Retain the precise native controls while improving hierarchy later. |
| Mulligan | Keep-hand is prominent; the other choice is still generic “Yes” under offered actions. | Valid. Both actions are available; the presentation remains indirect. |
| Mana | The most prominent button during payment remains **Cancel payment**. Available sources are separate explicit offers. | Valid. This is not missing engine mana support. |
| Targeting and stack | Actual Shock targeting offers native players/permanents, highlighted card controls and an independent stack panel. A generic skip/finish label competes with the real selection. | Valid concern. Cloud `Constructed/target.png` is a starting-player prompt; `stack.png` is the better spell-target comparison. |
| Tapping, attachments and counters | A real counter-bearing Arcbound Worker rotates clockwise after Icy Manipulator resolves. Its counter rotates with the card; Holy Strength and Bonesplitter retain independent associated poses. | The feature is present. The published Cloud tapped-card capture also rotates a full frame. A Commander still appears partway through rotation; a still cannot establish smoothness. |
| Four-player Commander | Four native seats render correctly, but three opponents share a narrow upper band. Their zone headers and command strips leave little vertical space, with nested scrolling and partially visible card frames at the captured scroll position. | Valid on Windows, even at a modest ten-permanent board. The separate 66-permanent fixture tests scrolling/hits; it does not make the default view uncluttered. |
| Deckbuilder | Saved deck selection, quantities and sideboard are functional. Empty role regions and the inspector can push actual deck rows below the fold. | Valid. Three additional captures close inspection and show the real mainboard/sideboard rows. |
| Sideboard/result transition | Sideboarding stays in a narrow rail beside the ended board; completion reintroduces the workspace and retains the old battlefield. A queued-command notice can coexist with the completed state. | The transition needs clearer presentation. Exact visible content depends on disclosure state, timing and whether the game ended through damage or concession. |

These are editorial observations from actual images and interactions, not a replacement numeric usability score. The Cloud **4.7/10** is a subjective score for that run; no measured Windows score or human usability certification is claimed.

### Responsive geometry

The following Windows captures hold the **same native game and decision** while changing only the window content dimensions. DPR is 1. These are content pixels, excluding the Windows title/menu frame.

| Viewport | Battlefield component width | Decision rail width | Tapped compact permanent | Hand card frame |
|---|---:|---:|---:|---:|
| 1366 × 768 | 992 px | 280 px | 107.7 × 66.5 px | 79.5 × 153 px |
| 1920 × 1080 | 1546 px | 280 px | 107.7 × 66.5 px | 124.8 × 204 px |
| 2560 × 1440 | 2186 px | 280 px | 107.7 × 66.5 px | 124.8 × 204 px |

The board grows substantially while the observed compact permanent does not. These dimensions describe the sampled cards and settings, not every density or user preference.

### Environment differences and limits

Windows and Cloud show differences in font/glyph rendering and native scrollbars. For example, Windows renders the Overview’s launch arrow while the Cloud image shows a missing-glyph box. Such details affect polish, but do not explain the shared battlefield/control hierarchy. Both environments loaded the production styles and original card placeholders. Neither run measures sustained frame rate, input latency or animation smoothness.

The Cloud run’s 96 backend failures were explicit Windows platform guards. The isolated Linux host, disposable credential permissions and construction-patch preparation differ from the Windows package. Its uncertain private-event starts and missing Limited construction views therefore **must not be relabeled as reproduced Windows failures**. This review starts ordinary Windows native games successfully, but does not recertify private tournaments, leagues or complete Limited events. Historical Windows evidence retains its original artifact scope.

Remote Scryfall artwork remains disabled under the existing [artwork policy](M32CardArtwork.md). No official images were available in this installed release/profile, downloaded for the review or substituted with invented “real” card art. Exact-printing authorized local imports remain an implemented option; artwork access and redistribution still need their separate permission basis.

## Focused validation and evidence tiers

| Purpose | Executed result |
|---|---|
| Ordinary portable navigation / Modern | **19 screenshots, 92 native-offered UI submissions**, actual opening/mulligan, priority, casting, payment, targets, combat, stack and tapped cards through unchanged offline/SSE transport. Two explicit game concessions expose native sideboarding and the final 0–2 result. This is not a newly fought full-match certificate. |
| Bounded Commander | **12 screenshots, 77 UI submissions**, four native seats through turn 8. Explicit owned-table termination acknowledged; no winner or completed Commander game claimed. |
| Native attachment/counter witness | **2 screenshots, 72 UI submissions**. Native Arcbound Worker counter, cast Holy Strength, cast/equipped Bonesplitter, native Icy Manipulator tap. External QA deck/custom-hand overlay and authorized native DTO polling; no seeded battlefield, local rules or normal-SSE claim. |
| Deterministic presentation | **4 screenshots**, unchanged packaged renderer, two/four-seat and 66-permanent layouts. Rotation envelope, independent attachments, exact-ID mouse/keyboard inspection, full-frame scrolling/hits, system reduced motion and explicit motion-off assertions pass. Gameplay POSTs blocked. |
| Deckbuilder follow-up | **3 screenshots, zero gameplay commands**. Actual selected deck, mainboard and sideboard with inspector closed. |
| Review package | `node scripts/Test-WindowsReview.mjs`: PNG hashes/dimensions/native bindings, same-decision responsive trio, local links, actual Windows browser decoding, filters, preview, Enter/Escape and focus restoration. Exact results in [GalleryValidation.json](Validation/WindowsReview/GalleryValidation.json). |
| Preservation / cleanup | **3 saved decks and 58 inventory rows**, exact raw records unchanged; development SQLite hash unchanged. All five reserved owned ports closed after the captures. |

The ordinary launches record an initial `GET /api/xmage/state` **404 while idle**, before a game exists. Those responses are retained in the evidence, not suppressed. No gameplay request failure or JavaScript error was recorded. The first Commander driver waited on application closure with an active table; external QA then explicitly terminated that owned table through its UI and observed clean shutdown. The repeatable driver now closes the owned table before quitting.

QA sources remain outside the portable runtime. The attachment overlay changes only the native test deck/custom starting-hand options; XMage creates every battlefield object, attachment, counter and tapped flag. It is not Player Mode automation. No production Angular/.NET/Java source, security setting, saved deck or native serialization limit changed.

Full .NET/frontend/native regression suites, complete matches/events, leagues, Commander completions and endurance were deliberately deferred under the [change-scoped policy](DevelopmentWorkflow.md): this task changes documentation and external capture tools. The existing exact Windows artifact retains its historical 286 .NET / 212 frontend and focused native evidence in [tapping validation](TappingValidation.md); these are not represented as new test runs.

Repeat the bounded captures independently:

```powershell
node spikes/xmage/windows-review.mjs --package-file=.local/tapping-package.json
node spikes/xmage/windows-review.mjs --commander --package-file=.local/tapping-package.json
node spikes/xmage/windows-review.mjs --library-only --package-file=.local/tapping-package.json
node spikes/xmage/card-tapping-native.mjs --review-attachments --package-file=.local/tapping-package.json
node spikes/xmage/card-tapping-visual.mjs --package-file=.local/tapping-package.json
```

The collector requires explicit invocation directories; it never trusts a “current” pointer left by a crashed process. The exact collection command and roots are in the [evidence inventory](Validation/WindowsReview/evidence.json). `scripts/Build-WindowsReview.mjs` verifies the actual ZIP and copies only selected PNGs and sanitized metadata, never private credentials/profile files.

## Recommended M4.8 order — awaiting owner assessment

1. **Make turn, active seat, priority owner and waiting reason readable in one table area.** Preserve manual stops, hold priority and exact native decisions.
2. **Allocate card size and seat space from the available board and density.** Prioritize legible opponent identities and stable four-seat panels; retain full tapped-card envelopes, independently scrollable lanes, attachments and exact hit targets.
3. **Make the current native decision visually contextual.** Improve mulligan, target and payment labels/hierarchy; keep cancel available, show source/cost context and retain all native alternatives without automatic human choices.
4. **Connect stack objects, sources and targets clearly.** Use verified IDs, optional inspection and reduced-motion equivalents; do not infer causal links or engine resolutions.
5. **Give sideboarding and completion distinct, readable surfaces.** Show match score, editable rows and the next deliberate action without competing stale board/queued-status presentation.
6. **Improve recognition within the artwork policy.** First improve type/color/name differentiation and authorized local-image use; enabling an external artwork source is a separate rights decision.
7. **Streamline launch/deck selection and widen useful deckbuilder content.** Separate the demo Overview from real play, make deck summary/rows accessible, and reduce empty nonapplicable role chrome without losing Commander roles.

No M4.8 implementation is included. Cross-platform implementation remains an outstanding requirement in the [missing-work inventory](MissingCloudWork.md), separate from the owner’s visual review.
