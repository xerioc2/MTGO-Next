# Development roadmap

M2.7 is in progress: trace and characterize the missing native decision, validate real delivery/mana/recovery faults, then complete a fresh 120-minute run before human-playtest preparation. The original cause remains unresolved until evidence supports a correction; diagnostic success is not a fix. [Current investigation](M27DecisionDelivery.md), [endurance record](M27EnduranceValidation.md) and [memory analysis](M27MemoryProfile.md) preserve this distinction. Angular DOM, .NET, mock workflows and local-only engine access remain.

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

M0 uses a local browser host. Native packaging is intentionally deferred, not implicitly completed. M1/M2 can proceed independently of M3. No schedule or feasibility promise is made for M6.

M1 increment implemented: 24 real card names with mock ownership, combined search/color/type filters, sorting, bounded paging, local single-deck persistence, editable names, main/sideboard management, text import/export and validation feedback. See ADR 0002. M1 remains open for virtualized large catalogs, a multi-deck library and browser accessibility/performance checks.

The earlier M1 next-step proposal is partly addressed by the M2.5 gameplay library. Collection virtualization and a full library editor remain separate unfinished work. Research authorization before adding any SDK package.

## M2.3 and next milestone

M2.3 establishes a real full-turn vertical slice through the existing Angular/.NET/Java/XMage chain, with explicit constrained damage/X inputs and native color/ability choices. This supersedes the earlier suggestion to expand mock gameplay first. See [verified gameplay and reproduction](M23AdvancedGameplay.md) and [per-decision coverage](M23DecisionCoverage.md).

Recommended M2.4: certify first/double strike, trample and deathtouch in dedicated server fixtures; test competing replacements and resolved multi-target spells; improve control/ownership, attachments, counters and additional-zone DTOs; strengthen unsupported-decision diagnostics and longer-session recovery. Keep manual priority, mock workflows, DOM rendering and local-only transport. Public multiplayer, native-session restoration, renderer migration and a major visual redesign are not implied by M2.3 acceptance.
