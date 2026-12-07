# Development roadmap

## M3.6.2 modern card-game experience

Version **0.12.2-alpha.1** implements a shared playmat, compact player piles/phase/priority, bottom hand, inert magnification, exact native-offer drag with click alternatives, preserved generalized decisions and persistent layout preferences. Native priority profiles and explicit one-shot yields use the pinned SDK; manual native stops are the default. [Experience](M362GameplayExperience.md), [priority semantics](M362PriorityControls.md) and [per-artifact validation](M362VisualValidation.md) retain the boundary between engine decisions and presentation.

M3.6.1 was checkpointed at **16be7e9** before this work. The next major feature priority remains **M3.7 persistent private accounts/lobbies**, following the staged [online architecture](M36OnlineArchitecture.md). Two-Windows/private-firewall validation, independently proven seat recovery, human Limited, native callback gaps and public deployment remain separate gates. Keep Player Mode manual, remote artwork disabled, native services isolated and existing offline/deck/event workflows intact. No additional renderer migration or multi-hour endurance campaign is planned.

## M3.6.1 zone and attachment readability

Version 0.12.1-alpha.1 adds permanent player zone docks, protected internally scrolling viewers, native owner/controller and attachment projection, adjacent attachment layout, richer inspection and bounded neutral recent events. [Zone/attachment design](M361ZoneAndAttachmentUX.md), [native movement evidence](M361CardMovementValidation.md) and [visual validation](M361VisualValidation.md) distinguish verified native references from unavailable causal/source links. Keep manual decisions, hidden information, existing formats/data and the Angular DOM renderer intact.

After this checkpoint, the owner has queued M3.6.2's modern card-game experience: cohesive playmat-first layout, natural native-offer interactions, precise controls and responsive cross-format presentation. Preserve this milestone's zone/attachment/privacy invariants. Persistent private accounts/lobbies remain M3.7, with the previously documented Windows LAN, native-service isolation and public-deployment gates still separate. No new multi-hour endurance work is planned.

## M3.6 LAN readiness and online plan

The 0.12.0 slice improves the actual host/join workflow: explicit private interface/port, scoped firewall handling, copied server identity, optional strict-TLS health diagnostics that do not consume codes, remembered own-deck selection, public readiness explanations and controlled-player identity. [Cross-machine scope](M36CrossMachineValidation.md) explicitly retains the unavailable two-Windows-OS gate; no unrelated VM infrastructure or public service is installed. [UX](M36MultiplayerUX.md), [LAN readiness](M36LANReadiness.md) and [the incremental online architecture](M36OnlineArchitecture.md) define the current boundaries and next delivery sequence.

Final C2 same-OS evidence includes a two-human Modern match (two natural games / 436 decisions) and four-human Commander (1,104 decisions, three natural eliminations, no concessions, own-seat interruption/reconnect). Preserve these exact-artifact outcomes and the failed C1 click/response attempt rather than treating UI/network work as new native callback or every-card certification.

Next: real two-Windows/Private-firewall validation when an appropriate environment exists, then stable private accounts/lobbies with system-browser PKCE and protected credentials, independently validated seat recovery, native-service isolation and certificate/revocation operations. Public deployment requires separate explicit authorization and security review. Preserve native authority, manual choices, local data and all existing offline/Limited workflows. No new multi-hour soak or renderer rewrite is planned.

## M3.5 private LAN and natural human Commander

Version 0.11.0-alpha.1 adds explicit selected-interface private IPv4 hosting, a visible server address/fingerprint trust workflow, personal-code pairing, private-table previews and explicit local connection replacement without deleting the library. The gateway alone may bind LAN; native remoting/H2/bridges/operator control remain loopback. Firewall access is explicit, scoped and Private-only. [LAN instructions](M35LANMultiplayer.md), [security](M35NetworkSecurity.md), [Commander evidence](M35CommanderValidation.md) and [desktop validation](M35DesktopValidation.md) distinguish feature availability from exact executed evidence and environment limits.

Next gates are complete gameplay between two independently installed Windows OS environments, a real Private-profile firewall allowance, four-player interruption/recovery coverage, broader representative human decks and precise card/decision gaps. Then develop persistent private lobbies and authenticated accounts/seat recovery, human Limited events and competitive event orchestration. Public internet deployment requires separately validated native-service isolation/authentication, certificate renewal/revocation, abuse controls and independent security review. Keep the portable/offline/library/visual workflows intact. No new multi-hour soak or renderer migration is scheduled.

## M3.4 private human multiplayer

The 0.10.0 slice adds a separate controlled TLS service, independent desktop profiles, private table invitations, separately submitted decks, explicit readiness/start and the existing manual battlefield decisions. Two independent human sessions completed an authoritative Modern best-of-three through the packaged UI (2 games / 516 decisions). Four distinct human Commander sessions reached opening play and a native result after three explicit concessions (96 decisions); this does not certify a naturally fought Commander game. Focused priority/UI/desktop/gateway and sideboarding recovery preserves living native authority without replay; a separate active engine-loss probe verifies transparent loss and old-identity rejection. [Validation](M34MultiplayerValidation.md) distinguishes natural gameplay, concession-based checks, formats, failures and exact artifact identity.

Keep offline play and saved data intact. The first networking tier remains **same-machine, loopback TLS**; source-level remote contracts do not establish cross-machine support. Next priorities are naturally fought four-human Commander with combat/targets/commander casting and recovery, plus broader representative human decks; separately reviewed secure transport/native-service isolation and two-machine LAN testing; human Limited events and spectators; then clean-Windows/signing/accessibility release gates. Do not expose anonymous remoting or enable public hosting as a shortcut. Native X-mana, rollback initiation and other unobserved decision variants remain explicit gaps. No new endurance campaign or renderer migration is scheduled.

## M3.3 delivered feature slice

Local 0.9.0-alpha.1 completes the generalized decision/collection slice with exact-artifact gameplay and targeted packaged regressions. Native human defaults are now explicitly manual, large native choices use bounded search windows, and owned hand/rollback consent has a separate request lane. The collection adds persistent filters/sorting, compact lists, top-of-panel printing inspection, keyboard save/find and exact-printing deck drag/drop. [Decision audit](M33DecisionCoverage.md), [collection UX](M33CollectionUX.md), [targeting UX](M33TargetingUX.md) and [executed validation](M33GameplayValidation.md) distinguish contract coverage, actual deck interactions and remaining gaps.

Priorities after this slice are unsupported native variants and broader representative card interactions; improved focus/input diagnostics and keyboard accessibility; additional independently validated Commander/Limited products; and clean-Windows/signing/accessibility release gates. Keep all current format labels partial. Separate X-mana emission, rollback initiation, native client-management requests, remote humans and unsupported tournament variants remain explicit gaps. No renderer rewrite, external artwork enablement or new endurance run is scheduled.

## M3.2 delivery and next feature priorities

The graphical milestone is delivered as local **0.8.0-alpha.1**. [Executed evidence](M32VisualValidation.md) covers real games, Limited opening/event checks, local media, geometry, performance and recovery. Angular DOM remains the renderer. Original placeholders and authorized local images are available; unresolved Scryfall rights keep remote downloads disabled.

1. Expand real player-facing native decision/card coverage, especially explicitly paused request dialogs and unobserved variants. Retain exact engine offers and fully manual choices.
2. Improve collection-inspector placement, keyboard navigation, targeting discoverability and dense mixed-lane/large-hand ergonomics. Measure actual use before introducing a renderer migration.
3. Validate additional representative cards and Limited products/variants independently. Keep three-seat rendering geometry separate from a supported three-seat match workflow; retain existing partial format labels.
4. Advance clean-Windows installation, accessibility and release-readiness checks. Public redistribution, signing, publishing, remote transport and any later endurance gate remain distinct decisions; do not restart infrastructure-first multi-hour testing during feature work.

Preserve the compact battlefield, additive preferences, saved records, serialization correction and local security/recovery boundary while pursuing these features. Earlier milestone sections below remain development history, not a request to repeat completed work.


## Current direction: playable desktop delivery

The owner's priority change supersedes earlier infrastructure-first sequencing and historical restrictions that deferred packaging or broader engine workflows. Preserve M2.7.1's completed evidence and corrections. During early feature work use short targeted tests; another multi-hour soak requires a specific critical-defect reproduction need. AI performs implementation, installation validation and player-facing automation without owner technical work or claimed human playtesting.

The next acceptance target is a local portable Windows distribution: extract, launch, import a supported real deck, and finish an actual engine-controlled match through Player Mode without .NET/Node/Java development tools. Keep the .NET API, Angular DOM UI, optional XMage adapter, mock mode, authentication/ownership/hidden-information boundaries and uncertain-action protections. Building a local artifact does not authorize public release or a push.

| Priority | Player-facing outcome | Required evidence |
| --- | --- | --- |
| 1. Portable Windows application | Bundled desktop UI, self-contained backend, open-source Java runtime and pinned engine; startup, pairing, shutdown and failure handling | Launch the extracted artifact with developer tools removed from PATH; automate the actual desktop window; verify cleanup and isolated user data |
| 2. Interactive Player Mode | The player chooses mulligans, spells, mana, targets, priority, combat and sideboarding | Short desktop flows using only engine-offered responses; QA automation isolated from normal application startup |
| 3. General native decisions | Exhaustive callback/decision inventory and a generalized decision contract | A capability matrix linked to pinned native enums, bridge handlers, DTOs and actual UI; unsupported cases pause explicitly |
| 4. Formats and multiplayer/limited | Constructed, multiplayer and limited setup/play workflows derived from native capabilities | Validate each format/workflow independently; show implemented, partial and unavailable states accurately |
| 5. Cards, collection and decks | Browse actual card data, import supported lists, edit/select saved decks and play full matches | Player-facing import-to-match tests; preserve saved data and disclose catalog/ownership limits |
| 6. Beta/release validation | Broader card/decision and installation coverage before optimization and endurance | Targeted regressions first; long endurance only at later readiness gates or for a critical reproduction |

A fixture pass is evidence for that fixture. Feature completion requires availability and successful use in the distributed player application. The [capability matrix](XMageCapabilityMatrix.md) now tracks every native callback and advertised format/workflow, preventing unsupported entries being presented as playable.

The [0.4.0 multi-format portable alpha](MultiFormatAlpha.md) now provides the installed native card catalog, a persistent deck editor/import/export flow and six independently exercised constructed formats. The final ZIP completed 13 games across Standard, Pioneer, Modern, Legacy, Vintage and Pauper through actual player controls, including native pile and alternative-cost interactions. Every format remains partial; see the [evidence tiers](XMageCapabilityMatrix.md#constructed-evidence-tiers).

The [M2.9 Commander slice](CommanderIntegration.md) adds explicit special deck roles, native two/four-seat games, command-zone interaction, multiplayer panels, player elimination and owned-table closure. [Executed results and partial limits](CommanderValidation.md) distinguish complete native games from startup or initialized variants. The six-format regression, security and recovery gates remain required.

M3.0 now provides native Sealed Swiss setup, owned generated pools, a Limited editor, native computers and tournament submatch/round handoff. [Executed Sealed validation](SealedValidation.md) records complete-event products/counts and recovery limits independently. Keep all format labels partial and preserve the constructed/Commander regression gates.

Retain the bounded input/request diagnostics for intermittent automated command-receipt waits seen in earlier Modern/Pauper checks. Final isolated checks passed, but the cause remains unproven; keyboard activation alone did not establish a fix. Investigate a fresh occurrence with its recorded context rather than replaying an uncertain command or starting an endurance run.

M3.1 implements native Booster Draft and installed Cube workflows under the [Limited plan](LimitedImplementationPlan.md). [Draft validation](DraftValidation.md) distinguishes actual completed pods/events from configured or probed capabilities. Preserve private packs/pools, explicit human picks and construction, native standings and no uncertain-action replay. Cold engine closure cannot be repaired from cached pools. Remote humans still require a separate secure session/server design.

**After Draft/Cube, the next major milestone is the dedicated graphical overhaul.** Prioritize the requested visual requirements below before adding more major gameplay systems. The development-dashboard appearance is not the finished design. Improve card inspection/readability, compact priority/stack/phase controls and actual desktop interaction first; keep authoritative state independent of presentation. Continue with Angular DOM unless new measured evidence requires a renderer change.

## Future visual requirements

The visual roadmap remains explicit future work: Scryfall artwork downloading and caching with attribution/rights handling; customizable playmats; compact immersive battlefields and four-player Commander without excessive vertical scrolling; smooth card movement, tapping and targeting; adjustable card sizes/panels; reduced-motion support; and precise competitive manual-priority controls. Authoritative state remains independent of animation. These requirements do not delay the native Sealed workflow or authorize a renderer rewrite.

## Preserved milestone history

M2.7.1 passed its bounded local acceptance: a fresh uninterrupted 7,422.080-second run, 41 games/17 matches, 4,325 explicit submissions and all 21,503 native callbacks delivered. Native creation-to-SDK instrumentation reproduced cumulative serialization quota loss; the public serialization-manager correction keeps the same resource limits per message. All post-fix M2.7/M2.6/M2.4/M2.5 and native/browser/security/mock checks passed. Late restored startup preserves a fresh native query, and failed browser setup clears healthy readiness. Older individual failures cannot be retrospectively attributed without their missing filter metrics. See [investigation](M271NativeCallbackInvestigation.md), [root-cause evidence](M271RootCauseEvidence.md), [executed regressions](M271RegressionValidation.md) and [endurance/resource limits](M271EnduranceResults.md). Next recommended work is broader native decision/card coverage and longer resource validation; it was not begun. Retain Angular DOM, .NET, mock mode, local-only networking, explicit decisions and no uncertain-action replay. AI performed validation; no human usability test is claimed. M2.8, multiplayer deployment, packaging and a renderer rewrite remain outside this milestone.

M2.7 is **partially complete**: bounded causal tracing and real delivery/mana/recovery regressions are implemented, but the fresh required run failed at 54.85 minutes and a separate short run captured an unforced native priority gap before bridge reception. The original mana cause is unresolved. Next: isolate query creation, server enqueue/send and SDK arrival in a separately pinned upstream diagnostic build, correct the demonstrated boundary, then run a genuinely new uninterrupted 120-minute measurement. Do not choose retries until one happens to pass. [Decision evidence](M27DecisionDelivery.md), [independent outcomes](M27EnduranceValidation.md) and [memory analysis](M27MemoryProfile.md) preserve the failures. The [owner human checklist](M27HumanPlaytest.md) is prepared but unperformed; extended play remains uncertified. Keep Angular DOM, .NET, explicit priority, mock workflows and local-only engine access. No unrelated catalog expansion, renderer migration or multiplayer deployment is part of this reliability follow-up.

M2.6 implements immediate owner-bound bridge recovery and fresh native decisions, recovered table sideboarding, native card-order/search eligibility, bounded queue/subscription diagnostics and a repeatable real-engine soak. The run completed 25 games in nine matches, then failed the two-hour target at 85.73 minutes. See [recovery](M26SessionRecovery.md), [measurements](M26SoakTesting.md) and [coverage limits](M26DecisionCoverage.md). M2.7 should first diagnose missed native decision delivery observed with mill and red, then complete a new continuous two-hour run and supervised human usability/accessibility playtests. Focused Cryptic Command and phyrexian/search fixtures now pass; broaden card/mode combinations only after the delivery path is reliable. Profile native finished-table history and duplicated card registries before packaging. Retain DOM, explicit priority, mock functionality and local-only networking. No public multiplayer or frontend rewrite is authorized by this recommendation.

M2.5 establishes complete local Modern best-of-three play with saved decks, London mulligans, native computer/practice seats, temporary sideboarding, actual results and consecutive matches. [Alpha runbook](M25PlayableAlpha.md), [match contracts](M25MatchLifecycle.md) and [session research](M25SessionReliability.md) supersede earlier proposals to expand only short fixtures. The broader M1.2 catalog UI remains unfinished. Recommended M2.6: durable, generation-bound native session restoration based on the verified upstream probe; stronger decision/visibility diagnostics and card coverage; longer/higher-density/accessibility testing; and a complete library editor. Keep DOM rendering, manual priority, mock mode and local-only transport. Public multiplayer or official MTGO access is not authorized by this roadmap.

M2.4 closes the selected keyword-combat, resolved multi-target and competing-replacement gaps through actual browser/engine fixtures and improves the existing DOM battlefield. See [validated gameplay](M24GameplayAndUX.md), [rules coverage](M24RulesCoverage.md) and [design/measurements](M24BattlefieldDesign.md). Recommended next work is deeper object ownership/visibility and uncommon decision coverage, longer-session/resource/accessibility validation, and competitive stop/yield semantics only where verified by the engine. Native restoration, public multiplayer/M3 deployment and a renderer rewrite are not part of this milestone.

Battlefield UX research: see [HEX study and measured renderer comparison](BattlefieldUXResearch.md). DOM remains the working default. A later renderer-neutral scene boundary and optional Canvas/Pixi prototype must preserve authoritative snapshots and explicit XMage decisions. High-density stress results are promising; there is no approval or implementation of a frontend rewrite.

XMage feasibility spike: real local engine connection, game startup, player-specific hand/battlefield, legal Mountain play, priority exchange, .NET adapter and Chrome UI check have passed. Recommendation: continue with an optional Java bridge, with full decision coverage and lifecycle work treated as later bounded tasks. This is an independent gameplay lane, not official MTGO integration. See [XMageIntegrationPlan.md](XMageIntegrationPlan.md).

M1.2 catalog/SQLite/multi-deck work began before the user's reprioritization to XMage. Its source and project references are preserved in progress; bulk ingestion, library UI, migration/performance validation and milestone acceptance are not claimed complete.

| Milestone | Outcome | Exit criteria |
| --- | --- | --- |
| M0 | Feasibility and working foundation | Evidence matrix, modular .NET/Angular build, mock collection/deck/match, executed replay tests and local HTTP smoke check |
| M1 | Collection and deckbuilder | Virtualized large catalogs, filters, durable drafts, import/export, ownership and validation feedback, accessibility checks |
| M2 | Complete mock interaction UI | Explicit targets, modes, yields/stops, trigger permutations, attack/block declarations, sideboarding, snapshot recovery, UI contract tests and realistic performance measurements |
| M3 | Supported live integration | Authorization, pinned version pair, visibility projection and independently verified per-feature observation/command/recovery contracts; official process dependencies explicit |
| M4 | Competitive gameplay | Precise configurable yields/stops, multiplayer where supported, sideboarding and measured large-board/long-session stability |
| M5 | Complete client experience | Authorized leagues/tournaments/trades/chat, transaction safety, accessible settings and packaged lifecycle/upgrade tests |
| M6 | Independent client feasibility | Official permission and documented engine/account/service interfaces; possible only if these become available |

M0 originally used a local browser host and deferred packaging. The current direction above makes portable delivery the immediate priority; the historical milestone table does not override it. No schedule or feasibility promise is made for official MTGO integration.

M1 increment implemented: 24 real card names with mock ownership, combined search/color/type filters, sorting, bounded paging, local single-deck persistence, editable names, main/sideboard management, text import/export and validation feedback. See ADR 0002. M1 remains open for virtualized large catalogs, a multi-deck library and browser accessibility/performance checks.

The earlier M1 next-step proposal is partly addressed by the M2.5 gameplay library. Collection virtualization and a full library editor remain separate unfinished work. Research authorization before adding any SDK package.

## M2.3 and next milestone

M2.3 establishes a real full-turn vertical slice through the existing Angular/.NET/Java/XMage chain, with explicit constrained damage/X inputs and native color/ability choices. This supersedes the earlier suggestion to expand mock gameplay first. See [verified gameplay and reproduction](M23AdvancedGameplay.md) and [per-decision coverage](M23DecisionCoverage.md).

Recommended M2.4: certify first/double strike, trample and deathtouch in dedicated server fixtures; test competing replacements and resolved multi-target spells; improve control/ownership, attachments, counters and additional-zone DTOs; strengthen unsupported-decision diagnostics and longer-session recovery. Keep manual priority, mock workflows, DOM rendering and local-only transport. Public multiplayer, native-session restoration, renderer migration and a major visual redesign are not implied by M2.3 acceptance.
