# M4.7 live visual gameplay and player experience audit

**Overall score · 4.7/10.** An experienced player can complete a native match. The interface asks players to read too much of the decision rail to follow the table, and greater screen size does little to make individual cards easier to recognize.

[HTML gallery](Validation/M47/Gallery.html) · [Markdown gallery](Validation/M47/Gallery.md) · [Machine-readable evidence](Validation/M47/evidence.json)

## Baseline and method

This is a fresh capture run from published GitHub revision `07e910d`. The former Cloud-only commit `261a047` and its screenshot files were absent. The published revision also predates the Linux compatibility work and later lifecycle evidence used for that audit. This report records the new run and identifies coverage that could not be recovered.

The XMage **1.4.63-V2** archive and each listed engine JAR passed the repository's SHA-256 checks. An isolated, untracked host build uses Linux owner-only directories and creates the pairing credentials exclusively with mode 0600. The isolated private server uses loopback TLS and ephemeral keys for disposable accounts. These audit adaptations are not product Linux support or a server configuration intended for deployment. Angular, game projection, and Windows behavior in the published checkout were left intact.

The capture driver paired Chromium with the local host and used uncropped viewports at device scale factor 1. Most frames are 1920 × 1080. The same early native priority state was also recorded at 1366 × 768 and 2560 × 1440. The renderer used its original placeholder artwork. The default overview uses scripted practice data, and offline event entry screens are application views without an active event.

## Native gameplay and captured navigation

- **Modern best-of-three.** XMage finished the match 2–0 for its computer seat. The run submitted 139 actions through the browser and 212 later responses through the authenticated host API, all chosen from native offers. The switch followed a browser submission timeout. The driver read the current authorized decision before continuing. Gameplay captures include mulligan, priority, payment, targeting, combat, tapped permanents, sideboard, and completion. [Mulligan](Validation/M47/Screenshots/Constructed/mulligan.png) · [Sideboard](Validation/M47/Screenshots/Constructed/sideboard-1.png) · [Result](Validation/M47/Screenshots/Constructed/match-result.png)
- **Reconnect.** The driver restored connectivity and reloaded the browser during game two. The game identity matched, and the browser sent zero replayed gameplay commands. [Before reload](Validation/M47/Screenshots/Constructed/reconnect-before.png) · [After reload](Validation/M47/Screenshots/Constructed/reconnect-after.png)
- **Collection and deckbuilder.** The matched engine catalog populated the collection. The browser filtered Lightning Bolt and imported the repository's Pauper Red list. The editor gave access to both mainboard and sideboard quantities. [Catalog](Validation/M47/Screenshots/Collection/catalog.png) · [Search results](Validation/M47/Screenshots/Collection/filtered-lightning-bolt.png) · [Sideboard editor](Validation/M47/Screenshots/Deckbuilder/pauper-red-sideboard.png)
- **Local Commander.** The four-seat native table shows one QA-controlled player against three XMage opponents. Chromium captured the opening hand, commander on the stack, combat and the choice of defending opponent. The loop reached turn 40, accepted 583 decisions and observed a peak of 58 permanents and two eliminations. It stopped at its audit bound before a final result was verified. The separate two-seat game completed 1–0 for the QA-controlled player after 216 accepted decisions, reaching turn 11 and 43 permanents. The compact opponent panels make it harder to scan creatures and zones across all four seats. [Two-seat result](Validation/M47/Screenshots/Commander/2-seat-result.png) · [Late table](Validation/M47/Screenshots/Commander/4-seat-late-board.png) · [Opening](Validation/M47/Screenshots/Commander/4-seat-opening.png) · [Developed table](Validation/M47/Screenshots/Commander/4-seat-developed.png) · [Defender selection](Validation/M47/Screenshots/Commander/4-seat-target.png)
- **Draft.** A four-seat native M10 Swiss Draft accepted all 45 browser-confirmed picks. XMage reported zero automatic picks for the audited seat. The transition to deck construction paused after the engine raised a null construction timer exception. The repository-pinned construction correction could not be applied because the downloaded source did not match its declared checksum. [Booster](Validation/M47/Screenshots/Limited/draft-booster.png) · [Pick selection](Validation/M47/Screenshots/Limited/draft-pick.png)
- **Sealed.** A fresh two-seat native Sealed start reached the same null construction-timer exception. The browser reported uncertain event confirmation, and no pool or deck-construction view was published. [Sealed setup](Validation/M47/Screenshots/Limited/sealed-registration.png) · [Uncertain start](Validation/M47/Screenshots/Limited/sealed-runtime-error.png)
- **Private workflow.** Disposable accounts selected decks and reached the private lobby's ready state. The two-account Gateway Commander start returned HTTP 503 with an uncertain preparation outcome. The new private tournament advanced through registration and moved its native match preparation to review. Neither attempt awarded a result. The league served a live match offer but also moved preparation to review. [League offer](Validation/M47/Screenshots/Leagues/match-offered.png) · [Account enrollment](Validation/M47/Screenshots/Navigation/account-creation.png) · [Lobby readiness](Validation/M47/Screenshots/Navigation/private-lobby-ready.png) · [Tournament registration](Validation/M47/Screenshots/Tournaments/entrant-registration.png)

## Weighted scorecard

Each contribution is the category score multiplied by its weight. These are editorial judgments based on the captured views.

| Category | Weight | Score / 10 | Contribution | Observed evidence |
|---|---:|---:|---:|---|
| Visual polish | 20% | 4.5 | 0.90 | Consistent edges and subdued surfaces have a coherent look. Repeated geometric placeholders flatten differences between printings and card functions. [Catalog](Validation/M47/Screenshots/Collection/catalog.png) |
| Gameplay clarity and readability | 20% | 5.5 | 1.10 | Combat arrows and candidate outlines help. Small phase indicators, turn state and the decision rail compete for attention. [Blockers](Validation/M47/Screenshots/Constructed/blockers.png) · [Defender targets](Validation/M47/Screenshots/Commander/4-seat-target.png) |
| Ease of interaction | 20% | 4.5 | 0.90 | Direct card choices and confirmation controls work. The mulligan alternative reads “Yes” inside a disclosure. The most prominent mana payment action is “Cancel payment.” [Mulligan](Validation/M47/Screenshots/Constructed/mulligan.png) · [Mana](Validation/M47/Screenshots/Constructed/mana.png) |
| Battlefield space utilization | 15% | 4.0 | 0.60 | At 1366 the rail compresses the play area. At 2560 the field gains space while card identities remain comparatively small. [1366](Validation/M47/Screenshots/Responsive/priority-1366.png) · [2560](Validation/M47/Screenshots/Responsive/priority-2560.png) |
| Visual identity and immersion | 10% | 4.0 | 0.40 | The overview's green palette and serif headline establish a recognizable visual direction. Repeated geometry and dark utility panels dominate the match. [Overview](Validation/M47/Screenshots/Navigation/paired-workspace.png) · [Late game](Validation/M47/Screenshots/Constructed/late-game.png) |
| UI consistency | 10% | 5.5 | 0.55 | Lime actions and dark surfaces recur. Density shifts sharply between gameplay, match setup and the results surface. [Setup](Validation/M47/Screenshots/Navigation/native-setup.png) · [Result](Validation/M47/Screenshots/Constructed/match-result.png) |
| Accessibility | 5% | 5.0 | 0.25 | Major actions have text and motion controls are visible. Secondary copy, phase labels and icon controls remain demanding at the smaller viewport. A formal keyboard, contrast and assistive technology audit remains open. [Settings](Validation/M47/Screenshots/Navigation/appearance.png) · [1366](Validation/M47/Screenshots/Responsive/priority-1366.png) |
| **Total** | **100%** | **4.7** | **4.70** | |

## Player experience questions

1. **Does it look modern?** The overview looks like a modern workspace. The table still feels like an alpha because its decorative treatment is ahead of its information hierarchy.
2. **Does the battlefield feel like a game?** The hand, combat arrows and rotated cards provide a tabletop feel. The right rail and small event history make much of the experience feel administrative.
3. **Can a competitive player comfortably complete a match?** The audited match is operable with precise manual decisions. Reading the payment and priority rail is frequent enough that comfort needs a human playtest.
4. **Can a new player understand the actions?** “Pass priority” is prominent. Mulligan alternatives, generic card-action verbs and native cost language assume familiarity with Magic.
5. **Is complex multiplayer manageable?** The waiting room clearly displays readiness. The native four-seat table keeps life totals distinguishable, but divides the opponents across a narrow band. Identifying their cards and following the target across panels takes deliberate scanning. [Four-seat table](Validation/M47/Screenshots/Commander/4-seat-developed.png)
6. **What discourages regular use?** Live play starts behind setup, card faces are difficult to tell apart, priority competes with the rest of the interface, and match controls reoccupy the result screen.
7. **What are the ten highest-impact improvements?** The ordered M4.8 candidates below identify the changes and the screens that motivate them.
8. **Is it visually competitive with established Magic clients?** No. Rules transparency and precise actions are worth keeping. Information hierarchy, recognizable cards and responsive multiplayer space need work.

## Proposed M4.8 scope

1. Put active player, priority owner and waiting reason in one prominent table area. [Priority](Validation/M47/Screenshots/Constructed/early-priority.png)
2. Connect the stack object, its source and legal targets visually. [Defender targeting](Validation/M47/Screenshots/Commander/4-seat-target.png)
3. Give each multiplayer seat stable board space and prioritize the active or targeted seat. [Commander targeting](Validation/M47/Screenshots/Commander/4-seat-target.png)
4. Scale card identities and hit areas with available space and permanent count. [Responsive comparison](Validation/M47/Screenshots/Responsive/priority-1366.png)
5. Present mana costs, available sources and reversibility together. [Payment](Validation/M47/Screenshots/Constructed/mana.png)
6. Differentiate card and table presentation within the existing artwork policy. [Catalog](Validation/M47/Screenshots/Collection/catalog.png) · [Artwork policy](M32CardArtwork.md)
7. Use consistent directional cues for casting, combat and zone changes, with equivalent information in reduced-motion mode. [Combat](Validation/M47/Screenshots/Constructed/blockers.png)
8. Make sideboarding and results distinct transitions with visible score and next action. [Result](Validation/M47/Screenshots/Constructed/match-result.png)
9. Surface live play at launch and guide users through pairing and lobby readiness. [Overview](Validation/M47/Screenshots/Navigation/paired-workspace.png) · [Account access](Validation/M47/Screenshots/Navigation/account-access.png)
10. Reduce deckbuilder chrome and make the deck summary and keyboard path easier to find. [Mainboard](Validation/M47/Screenshots/Deckbuilder/pauper-red-mainboard.png)

Start with items 1–5 after owner review. Arena, HEX, Magic Online and XMage offer useful comparisons for feedback, table flow, precision and rules transparency, respectively. The product should retain its own presentation. M5.0 remains pending.

## Validation and capture limits

All **212 Angular tests passed**. The full backend suite on the unmodified published Linux baseline ran **286 tests**, with **190 passed and 96 failed**. Every failure raised the same Windows-only multiplayer platform exception. These are recorded as failures from this run. A separate run of the published Linux filter passed all 135 selected tests. The isolated Linux audit host and the production Angular build succeeded. Angular reported the existing 500 kB initial bundle budget warning.

The gallery contains timestamped stills. They show discrete transitions and responsive layouts. Frame timing and animation smoothness were not measured, and no continuous recording or human usability study was performed. Private event completion is unverified in this rerun. The historical packaged broadcast and synthetic crowded-board captures remain useful references and are outside the new screenshot inventory. [Historical public broadcast](Validation/M43/broadcast-four-1796868613483-broadcast-public-without-consent.png) · [Historical dense-board fixture](Validation/Tapping/visual-visual-1796878826150-commander-overlapping-lands.png)

Long-run endurance, active-match gateway crash recovery, hosted CI and Windows portable/LAN validation remain open. No Windows execution is claimed for this rerun.
