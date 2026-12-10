# M4.2 focused validation — December 9, 2026

Baseline: **0.17.1-alpha.1 / `d42c601`**. This work adds consent-aware private tournament broadcasts and best-of-three tournament acceptance without changing the rules authority, production player automation policy or renderer. [Tournament contracts](M42Tournaments.md), [broadcast workflow](M42Broadcast.md) and [security](M42SecurityValidation.md) define the implementation. [Whitelisted machine evidence and captures](Validation/M42/evidence.json) keep each artifact, invocation, stopped attempt and successful purpose separate.

## Portable artifact

Final local **0.18.0-alpha.1 H** (G code with an updated bundled guide), Windows x64 portable ZIP:

`.local/portable/20261210T010959Z-guide-04bca7/MTGO-Next-0.18.0-alpha.1-win-x64-portable.zip`

**660,689,679 bytes / 1,311 runtime files**. SHA-256:

`bee52eb0733fbc8f35e649a0bfa76d7acae8f7f2da5e30af5f4e09571ad3c320`

G's tested code archive is SHA-256 `854d6868e7025e33b25d1349016620a3ed38f418f2d6d4f593b8c108d6f995ce`. H updates only `READ ME.txt`, adding tournament/consent instructions and correcting an obsolete spectator-unavailable statement. The other **1,387 packaged files** are byte-identical, including every executable, application archive, runtime, manifest and asset. Every file in the final ZIP is checksum-verified against that reviewed package; documentation-only repackaging does not require repeating gameplay or launch tests.

The complete tournament/reload artifact **D** remains at `.local/portable/20261209T234602Z-c9959d/MTGO-Next-0.18.0-alpha.1-win-x64-portable.zip`, **660,687,755 bytes**, SHA-256 `a04b9f31ddfa3236853922aa4e7303f495e6e56d13edb6c5911c6278a2dc3672`. Its results are not relabeled as an E full tournament.

The complete four-player broadcast purpose is on **E**, `.local/portable/20261210T003325Z-6c38ce/MTGO-Next-0.18.0-alpha.1-win-x64-portable.zip`, **660,688,411 bytes**, SHA-256 `a3a9f376d583ede9fe208f88ac60e100aa221d1a4c0c0eef202ee25a8136e681`. **F**, SHA-256 `7294d55420109ac7a47e33c7a66c77e510744a68b62130b3fa8167099c1e9c78`, adds synchronous role retirement and has its own targeted native pass. G changes only capture CSS; all .NET/runtime dependency files and all 65 bridge archive entries compare equal to F. No D/E/F native outcome is relabeled as a G full event.

The archive was extracted into a fresh path containing spaces and verified against its recorded checksum. Owned test children use the bundled .NET/Java/Electron runtimes with developer tools removed from their PATH. Nothing is pushed or published. Redistribution review and unsigned/clean-install limits remain unchanged.

## Build and scoped tests

| Group | Executed result / reason |
|---|---|
| .NET units and focused integration | **262 passed**, including 24 broadcast authorization/privacy/receipt/delay/failure tests and 16 competition lifecycle/result tests; the added Swiss test checks native 2–1 game totals, one match win and duplicate-refresh protection |
| Angular units/components | **193 passed / 19 files**, including seven broadcast tests, existing stack/history/priority and competition controls; final capture CSS also passed the focused **12 tests / two files** |
| Native bounded programs | **20 passed on D sources**, then **BroadcastChecks and ObserverChecks passed again** after the isolated watcher startup change; no full matches/events are hidden in this group |
| Production/package build | Passed; final initial bundle **728.22 kB**, retaining the existing **500 kB warning target**; no budget relaxation |
| Native sideboard transition | **Passed on D**: one explicit game-one concession; same pending native sideboard and game lineage after desktop reload; zero replayed game/sideboard submissions; both players manually exchanged a Mountain and Lava Spike; native game two opened; incomplete match awarded nothing |
| Complete best-of-three tournament | **Passed on D**: four independent accounts, two elimination rounds, three accepted native 2–1 matches / nine games / 12 manually edited sideboards / 2,032 visible-control decisions; zero read backoffs or ignored-input recoveries in the passing invocation |
| Dedicated capture privacy and visuals | **Passed on E**, four players/two active matches plus one broadcaster and one ordinary spectator: actual 0→1→2 native hand consent, 11 rendered portrait cards, 5,103 ms server delay, native stack, keyboard/mouse controls, private inspection purge, feature switching without inherited grants and role denial |
| Immediate role revocation/regrant | **Passed on F** through the actual packaged organizer/capture UI: native hand consent and stack, backend-denied mutators, revoke acknowledgment, role regrant with no prior watcher/session/hands/inspection; the deterministic between-worker-ticks regression also passed |
| Final packaged capture visuals | **Passed on G, no injected CSS**: synthetic eight permanent frames / thirteen hand cards, 1684×975 viewport, complete first-row card/stat visibility, no document overflow, inspection, clean-mode, keyboard scoreboard and reduced-motion capture; zero gameplay POSTs |
| Ordinary portable launch | **Passed on G** with no QA/debug flags or developer tools on PATH; five loopback services ready, then verified normal window close stopped them all |

The initial sandbox .NET invocation passed 252 tests but failed four existing certificate reload tests at Windows PFX import. A focused diagnostic reproduced that cryptography boundary; the authorized certificate-access run passed all 256 without modifying tests or certificate validation. The Swiss regression brought the suite to 257. Four later private-watcher failure cases and one role-rotation regression brought the final suite to **262**, all passing. Frontend, desktop and Java syntax checks passed. The native test inventory is retained in the machine evidence.

`scripts/Test-Development.ps1` independently exposes fast units, focused native/integration, desktop, real-engine, full-event and release groups. `RealEngine/SideboardTransition`, `BroadcastConsent` and `BroadcastSwitch` stop at their own purposes. `FullEvent/CompetitiveTournament` uses four player accounts and no broadcaster accounts/windows. No accepted or uncertain command is replayed. Idempotent GETs alone use bounded recorded backoff after 429/503 responses.

For AI/developer reproduction, build with `scripts/Build-Portable.ps1`, verify the SHA-256 in `.local/portable-current.json` and extract its archive into a fresh workspace `.local` directory. Supply a JSON package pointer containing `archive`, `sha256`, the extracted `directory`, `executable` (the extracted `MTGO Next.exe`) and `version`. Test drivers accept that explicit immutable pointer. Run purposes independently, with no existing owned/owner game on the reserved ports:

```powershell
scripts/Test-Development.ps1 -Group Integration -Case Broadcast
scripts/Test-Development.ps1 -Group Integration -Case NativeBroadcast
scripts/Test-Development.ps1 -Group RealEngine -Case SideboardTransition -PackageFile .local/m42-package.json
scripts/Test-Development.ps1 -Group FullEvent -Case CompetitiveTournament -PackageFile .local/m42-package.json
scripts/Test-Development.ps1 -Group RealEngine -Case BroadcastSwitch -PackageFile .local/m42-package.json
scripts/Test-Development.ps1 -Group Desktop -Case NormalLaunch -PackageFile .local/m42-package.json
```

The drivers create separate QA profiles and native accounts; they are not packaged Player Mode features. Each returned report must be newer than its invocation, identify the selected archive and correspond to a clean process exit. A stale report pointer after a crash is not acceptance. Protected launch/certificate access is needed for owned Windows desktop tests, without printing credentials or weakening the application boundary. The owner is not expected to run these engineering commands. `RealEngine/BroadcastRoleRotation` and `Desktop/BroadcastVisual` are independently selectable follow-ups; the latter is explicitly synthetic presentation evidence.

## Capture acceptance

The complete E native capture check rendered **11 permitted hand cards** and a real native stack object. Neither player's pending rules decision changed during consent. No consent showed zero hands; one consent showed only that exact player's native instances; both showed only the two currently permitted native hands. The frame waited **5,103 ms** on the server. The isolated capture cookie received backend 401s for native commands, organizer controls and player consent. Revocation removed cards and pinned inspection, changing matches inherited no grants, and removing the viewer denied further access. Keyboard scoreboard input reached observed DOM state in **43 ms** in this short local sample, not a match-wide performance or human-usability certificate.

F's own native role-rotation check repeated consented hands/stack/read-only gates, then revoked/regranted the broadcaster through the actual organizer UI. No old watcher session, permitted cards or inspector returned. The deterministic server regression covers the exact no-worker-tick race independently of desktop timing.

G's synthetic [final capture](Validation/M42/visual-after.png) and [inspection/reduced-motion capture](Validation/M42/visual-reduced-motion-inspection.png) validate its own packaged layout. The prior [native E capture](Validation/M42/broadcast-four-broadcast-consented-hands-clean.png) remains labeled E. At the same 1684×975 fixture viewport, permanent lanes grew from **57.1 px to 309.8 px**; every first-row card frame/stat was visible alongside both hand lanes. Clean mode hides idle controls while hover/focus restores them. Smaller windows/large boards retain independent scrolling; other resolutions and full streaming production remain separate coverage. The synthetic fixture never supplies a result, real consent or engine rules proof.

## Completed native tournament

The final D tournament invocation took **921 seconds**, including startup, account enrollment and real gameplay. Each account independently imported and submitted the [Aggro Modern list](Examples/M33/Aggro-Modern.txt). The player UI exercised a native London mulligan, target/question/priority/amount/mana/attacker/ability/sideboard/trigger-order/blocker contracts and manual Mountain/Lava Spike exchanges. One first-game winner explicitly conceded game two through the player UI to exercise 1–1/game three; the other eight games were played normally. The concession is not disguised as a naturally fought game.

The native semifinal scores were **2–1 and 1–2**. Only after both accepted results did the organizer start the final, which ended **1–2**. All three result keys are unique, all nine ordered game IDs remain bound to their original native table/session/generation, and the champion's displayed record is two match wins / four game wins / two game losses. The [completed bracket capture](Validation/M42/tournament-completed-best-of-three-bracket.png) shows the same scores and champion. All locked event-deck digests and saved library revisions remained unchanged; all 12 sideboard edits were accepted through the ordinary current native decision UI. No fixture, browser winner claim or mock result supplied a standing.

This is complete best-of-three **elimination** evidence. Best-of-three Swiss points/game totals and repeated refresh deduplication are covered by the focused regression; the earlier fully played Swiss event remains attributed to the M3.9 archive. A new complete best-of-three Swiss event, native drawn game/match and every card/decision are not certified by this run. An amount prompt is not separate native X-mana callback certification.

## Earlier attempts and corrections

The first A composite stopped on an external driver's navigation/response wait and produced no completed outcome. A subsequent clean two-player A consent probe verified actual native hands, five-second delay, denied capture commands and revocation. Its first screenshot arrived before the hands rendered, so that image was not promoted to visual proof. The capture assertion now waits for actual DOM card counts.

B stopped at an uncertain private-watcher opening, with no consent or completed match; the internal cause remains unproven. C added safe startup/context diagnostics, an explicit opening receipt and a persistent user-facing opening explanation. One C setup encountered a known stale event revision and was rejected. Only an explicit rejected operation may be followed by a fresh separately identified command; uncertain native operations are never repeated.

A C four-player run demonstrated actual 0→1→2 consented hands, 11 rendered hand cards, **5,069 ms** server-held delay, unchanged native rules decisions, backend-denied capture gameplay/administration/consent, revocation clearing cards and inspection, switching to another active native match without inherited grants, and viewer-role revocation. That composite later failed on a read 429 and did not complete a match. A later C attempt encountered a read 503 during status polling; its cause remains unproven. These are scoped broadcast evidence inside failed composite runs, not completed tournament passes.

D changes the capture hand/battlefield presentation from cramped compact bars to portrait cards. C→D comparison finds the same application binaries, native dependencies and all **65 bridge archive entries**; the jar container differs by packaging metadata. Frontend presentation and manifest hashes differ. D's own acceptance remains separately attributed.

Two D transition attempts exposed external-driver assumptions: clicking a concession checkbox inside closed Match controls, then expecting both players to use the recovered editor. The actual live player uses the normal native sideboard decision, while a reloaded player can temporarily show the recovered match editor. The corrected focused probe saw that editor after reload, then fresh SSE restored the current native sideboard; both accepted submissions used the ordinary decision surface. This does not establish a new D recovered-editor submission or bridge-crash restoration claim. No application change was needed.

The first isolated D tournament stopped after **307 accepted decisions** when a click produced no observed command response; it awarded no completed results. The revised external driver enables the existing metadata-only client trace. It resynchronizes only if both request observation and that trace prove no submission occurred; any observed or uncertain submitted command still stops the test. This follows the already established league-harness boundary instead of replaying a possible action.

The next D attempt reached actual **1–1 / game three**, four manual sideboards and 272 accepted decisions, then stopped before a target click because the explicit-concession Match controls panel still covered it. The external driver now closes that panel using its ordinary summary control before acting. This is partial transition evidence, not a completed match or tournament. No unobserved click is promoted to a native result.

After the complete D tournament passed, the separate D broadcast probe granted the first native consent but its watcher was retired before the first delayed hand released. No hidden hand was sent and no event was completed. The old generic retirement reason does not prove the exact internal cause. Standalone tests over the ten exact deck printings found **4,668 ms** for a first cold printing, then a split probe measured **4,781 ms** for public `Sets` initialization, **88 ms** for the first public card and **6 ms** for a hand printing after public warm-up. That demonstrates a startup hazard against the existing five-second private-read deadline.

E moves public catalog/card warm-up into the existing bounded private-watcher startup, before any hand scope exists; it does not widen the read or serialization budgets. It adds safe exception-class/HTTP-code retirement diagnostics. A missing view checks native connection health; losing a previously ready view, disconnecting or timing out retires grants and all cached private frames. Four added tests cover timeout, view loss and connected/disconnected initial 404s. The final fast suite passes 261; the focused native projection checks pass. A first native-check command passed a comma-separated PowerShell argument as one name and was rejected before executing programs; the corrected array invocation passed.

The complete tournament stays attributed to D. These E corrections affect the private watcher/view path; they do not justify replaying another complete event. E's own broadcast/startup/privacy evidence and component comparison are separately recorded below.

The first E packaging invocation stopped during NuGet restore/audit because sandbox networking blocked `api.nuget.org` (NU1301/NU1900). The authorized network build passed with unchanged dependency versions, vulnerability checks and warning policy; no failed package was promoted.

An initial E broadcast invocation verified both native-consented hands, **5,151 ms** server delay and 11 actual portrait cards, then its keyboard assertion ran before Angular's next render. The driver now waits for the observed hidden/visible scoreboard state before measuring. The subsequent complete E broadcast check passed; no application change or repeated tournament was needed for that assertion correction.

The final role review added a deterministic regression using the real competition control path. It reproduced old consent surviving a revoke-and-regrant before a worker tick. F injects the existing broadcast service into the competition coordinator and retires the exact event/viewer's watcher and buffers under the shared mutation lock before the revoke receipt is acknowledged. The red regression, corrected 40-test focused group and final 262-test suite are retained; other independently authorized viewers are outside that retirement scope. No new rule/action inference, public endpoint or transport budget change is involved.

The final screenshot review found an unrelated presentation defect: the application shell's global 80 px headers and vertically stacked hands left only about 57 px for permanent cards. A deterministic preview retained eight permanent cards and thirteen hand cards, measured before/after geometry and corrected capture-only CSS into adjacent battlefield/hand lanes with independent scrolling and scoped headers. The preview measured about 310 px for permanents, with every first-row frame/stat visible. A first visual-driver attempt used hash-only navigation without reloading the separate root, then two style previews exposed CSS specificity/BOM issues; those are stopped synthetic checks, not native failures. G contains only the reviewed presentation change and uses its own packaged visual/startup acceptance; no further full game/event is required for this CSS change.

## Preservation and limits

A read-only comparison retains the owner's **three saved decks / 58 inventory rows**, exact raw deck records/revisions, exact inventory and the development database hash. Isolated QA accounts, events and deck imports do not modify the owner profile. Account/league/result records remain additive; private broadcast authority and hands are never persisted. Historical migration/course evidence retains its original archive identity.

Final G ordinary launch reached readiness in the normal owner profile, without QA/debugging arguments or developer tools on the child PATH. All five application ports bound only to loopback. Closing the verified normal window stopped the owned backend/bridge/engine. The post-launch read-only preservation check passed; the final process/port audit found **zero owned application processes and zero application listeners**, without final forced cleanup. No public release or push occurred.

Tournament scope remains **Modern, 2–4 accounts**, community Swiss standings and seeded elimination, best of one or three. A complete representative event does not certify every card, format or tiebreak. No verified agreed-match-draw action exists in the pinned player-action inventory; drawn/ambiguous full matches remain review. Native drawn games and full drawn matches have not been played for this increment. Latest-round reasoned void-and-replay corrections retain historical results; arbitrary winner entry and downstream bracket rewriting remain unavailable.

Private capture implements two independent watcher sessions, fresh per-game consent, a maximum 30-minute grant and a 30-second idle lease. One native private broadcaster plus an ordinary spectator is demonstrated; two-private-viewer separation and expiry have unit coverage, not simultaneous native scale certification. Configurable delay values are 0/5/15/30/60 seconds; actual timing evidence uses five seconds. Sustained updates can exhaust bounded long-delay retention and withhold frames; no early release is allowed. The ordinary event dashboard remains live, recordings cannot be erased, and no stream-sniping prevention is certified. Capture uses original placeholders; remote artwork remains disabled pending permission. This is an OBS-friendly window, not an OBS plugin, external transparent overlay or hosted stream.

Intentionally deferred: unchanged complete league courses, unrelated Commander/Sealed/Draft/Cube events, every-card certification, multi-hour endurance, external streaming validation, two-Windows/private-firewall and public deployment. Existing suites and prior evidence remain intact. Stack/trigger-specific automatic yields, richer typed event attribution and durable owned history stay in the documented backlog. All interaction/testing is AI-executed; it is not human usability testing.
