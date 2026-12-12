# XMage native capability matrix

## M5.1 current scope

[Supported-deck playability](M51SupportedDeckPlayability.md) continues approved M5.0 from `10d3c61`, preserving the M4.9 baseline. **0.22.0-alpha.1** adds read-only import diagnostics/native preflight and manual-decision help, plus the reproduced anonymous local-practice quit-ratio admission fix. [Current feature inventory](Validation/M51/FeatureInventory.json) · [deck ledger](Validation/M51/DeckLedger.json) · [native decision witnesses](Validation/M51/DecisionWitnesses.json) · [validation](Validation/M51/Validation.json). Ten normal query families remain implemented; selected ordinary-deck observations do not certify every card/variant. Native mana undo and unobserved X-mana remain separate gaps. Existing constructed, Commander, local Limited and private competition workflows retain their previous exact-artifact tiers unless this ledger supplies new evidence. Private human-hosting policies, hidden projections, serialization correction and uncertain-action safeguards are unchanged. Older sections below are historical, including earlier owner-review holds.

## M5.0 current player-facing scope index

The owner approved **0.21.0-alpha.1 / 7698d03 (M4.9)** as the development baseline. The [M5.0 audit](M50PlayerFacingFeatureAudit.md), [115-feature matrix](Validation/M50/FeatureMatrix.md), [native inventory crosswalk](Validation/M50/NativeCoverage.json) and [proposed roadmap](M50ImplementationRoadmap.md) reconcile current implementation with validation. Sections below are chronological, with their original artifact limits; an old statement that accounts, spectators, multiplayer or Limited are unavailable is not a current global product restriction. Six constructed workflows, two/four-seat Commander, selected local AI Limited, private accounts/lobbies, leagues, tournaments and scoped watchers exist. Human Limited, general replay/undo, other native variants, secure Linux delivery, two-Windows LAN and current peer-crash coverage retain their separate gaps. No M5.0 runtime change or M5.1 implementation is included.

## M4.9 presentation and cache scope

**0.21.0-alpha.1** keeps existing format, event, account and decision availability tiers. [Natural-tabletop validation](M49NaturalTabletopAndVisualIdentity.md) records current-type placement, controller-relative lands, exact card/attachment/counter identity, manual offers, original materials, local media and reversible known-file cache refresh. Mixed-permanent external native QA is separate from ordinary Player Mode/SSE, deterministic stress and prior complete-match evidence. A legal deck or an automated representative card witness does not certify every card, format or ordinary opening. Remote artwork remains disabled. Native actions and hidden visibility still come exclusively from XMage; mana-producer placement is not inferred from card prose.

## M4.8 historical Windows presentation scope

**0.20.0-alpha.1** adds physical per-player piles, explicit native graveyard tops, a stable two/four-seat table and contextual controls. [Exact-artifact presentation and native evidence](M48PlayerExperienceRedesign.md) separate ordinary Player Mode/SSE from external custom-hand/polling witnesses. Native Raise Dead targeting/return, Elixir shuffle and exile casting are verified by offered IDs and actual resulting state. These are representative card interactions, not new every-card/format/event certification. The full matrix below retains prior availability tiers. Structured temporary-exile duration/permission categories, unobserved callbacks, human Limited/network/public hosting and missing Cloud portability work remain separate gaps.


## Historical Windows review baseline

The **0.19.1-alpha.1** [Windows visual review](WindowsVisualReview.md) adds exact-artifact screenshots and short native witnesses, including real Aura/Equipment/counter/tap presentation. Format availability is unchanged. The new Modern result is explicitly concession-ended; the Commander sample stops at turn 8. Neither promotes full-match/event/card coverage. The [missing Cloud work inventory](MissingCloudWork.md) distinguishes absent portability implementation from missing reports and existing Windows features. That review is the approved M4.8 baseline; current presentation evidence is recorded separately.

## M4.3 multi-format community competitions

Version **0.19.0-alpha.1** enables one private tournament coordinator for **Standard, Pioneer, Modern, Legacy, Vintage and Pauper**, with **2–8 entrants**. [Formats](M43TournamentFormats.md), [organizer workflow](M43CommunityTournamentUX.md), [bracket evidence](M43BracketValidation.md), [broadcast validation](M43BroadcastValidation.md) and [exact-artifact evidence](Validation/M43/evidence.json) distinguish configurations from played games. Historical evidence below retains its original scope.

| Capability | Evidence / availability | Remaining limit |
|---|---|---|
| Six constructed event configurations | Actual portable creation and native validation of an imported deck in each format; helper legal/invalid/unknown-card cases | Installed dataset/calendar, not current official legality or every-card certification |
| Eight-account events | Eight actual check-ins and four concurrent native match openings; all owned hand projections filtered | No complete eight-player event claimed; eight human-session hosting cap unchanged |
| Elimination | Reusable 2–64-entry calculation tests, native-result-gated 4→2→1 application fixture | Hosted fields above eight disabled; application seeding policy, not official MTR |
| Swiss | Pinned native eight-entry / three-round helper, odd byes and dropped-player history; application progression fixtures | 1–3 configured rounds; deterministic fixtures are not played tournaments |
| Additional-format BO3 | **Pauper 2–0, two natural games, two manual sideboards and 588 actual UI decisions** on candidate C | Two-account representative event; other new formats have no complete tournament claim |
| Organizer UX | Format/capacity/deck selection, check-in/active/review overview, section navigation, seeds/no-shows, scores and audited exceptions | Draws/ambiguous results remain review; no entered winners or automatic walkovers |
| Broadcast selection | Final E: direct dashboard open/switch, native 0→1→2 consented hands, 11 cards, 5,058 ms delay, stack, read-only denials and hand/role revocation | One private broadcaster demonstrated; other delay values and native regrant have separate scopes |
| Existing workflows | Full unit suite; actual six-format league directory and native Commander/Limited contract smokes | Unrelated full leagues/Commander/Limited events deliberately not replayed |


## M4.2 competitive tournaments and broadcast mode

Version **0.18.0-alpha.1** preserves the existing native rules and manual player controls. [Exact-artifact validation](M42Validation.md), [tournament contracts](M42Tournaments.md), [broadcast workflow](M42Broadcast.md) and [security](M42SecurityValidation.md) separate implemented behavior from executed evidence. Historical rows below retain their original artifact scope.

| Capability | Implementation / evidence boundary | Remaining limit |
|---|---|---|
| Private tournament match lengths | Existing native best of one retained; best of three uses two wins and native game lineage, manual London mulligans and sideboards | Modern, 2–4 accounts; representative decks, not every card |
| Game transitions / reconnect | Both native sideboard surfaces, current decision/revision and no uncertain replay; focused portable reload evidence recorded | A living engine is required; engine loss does not restore game memory |
| Match score / bracket / Swiss | Agreed live scores are display only; accepted two-peer native result advances the shared event coordinator | Community standings policy, not official MTR tiebreaks; full drawn/ambiguous matches remain review |
| Broadcaster role | Separate event grant; independent native watcher per broadcaster session/current game | Two simultaneous private watchers; private tournament use only |
| Hand consent | Explicit affected-player UI command plus actual native hand permission; exact visible instance/printing DTOs | No organizer-implied access, other-player consent, guessed identities or player-feed fallback |
| Revoke / expiry / switch | Current role/account/game checks, private buffer destruction, one-second display lease and fresh game consent | Cannot erase recordings; private authority/history is not restored after restart |
| Dedicated capture window | Backend-enforced event/epoch-scoped read-only cookie; shared stack/history/inspection, portrait hands, scoreboard toggle and clean scene | No gameplay/consent/admin routes, OBS plugin, external transparent overlay or public URL |
| Server delay | Monotonic bounded buffers for hands, public frames/events/scores and capture match/feature metadata; actual timing in validation | Ordinary dashboard remains live; no certified stream-sniping prevention |
| Existing stack and decisions | M4.1.1 visual grouping, exact native ordering, safe manual priority and searchable authorized history retained | Trigger-specific automatic yields, richer causal attribution and durable owned history remain backlog |

## M4.1.1 visual stack, pending triggers and history

Version **0.17.1-alpha.1** adds shared player/public stack and history presentation and an owned native ordering lane. It does not promote any format to every-card support. [Validation](StackValidation.md) separates native rules, synthetic presentation and ordinary portable transport evidence; historical full-course/match tiers below retain their original archive identities.

| Capability | Implemented / player-facing evidence | Limits |
|---|---|---|
| Visual stack, controllers, sources, targets | Native top-first order; pinned public controller metadata extension; real 43-object stack from two controllers grouped into three piles | Unknown source/controller objects stay separate; no inferred cause or on-stack reorder |
| Large repeated abilities | 43 actual native objects; 80-object portable visual fixture; 100-ID component check | Presentation grouping only; no merged rules resolution |
| Pending trigger first/last | Verified native `ABILITY_FIRST/LAST` through current offered UUIDs | Native placement order differs from resolution order; temporary preferences reset at the next non-ordering human prompt |
| Bulk and game-only matching order | Native exact resolved-rule matching; `NAME_FIRST/LAST`; explicit Settings reset | Raw `AbilityView` handled; individual Man-o'-War target remains unanswered; conflicting temporary policy requires reset |
| Manual priority and safe yields | Ordinary two-human portable hold/self-response, phase stop, current-stack yield interrupted by new native objects, explicit cancel | No stack-ignoring yield; saved phase profiles remain inactive until explicitly used |
| Always yield to matching trigger / cross-game automatic trigger policy | Unavailable | No verified safe pinned native priority contract or stable cross-game identity; question auto-answer is not a substitute |
| Searchable chronological timeline | Native owned prose, sequence/time/received view context, adjacent repeat expansion, current-visible exact links, local copy/export | 2,000 entries / 4,000 chars per entry; actor often unknown; no durable cross-shutdown private archive or fabricated causal events |
| Public stack/history | Independent delayed native watcher projection and shared read-only presentation; privacy contract regressions | No private-hand broadcast or player-feed fallback; new live broadcast event not replayed for this UI milestone |
| Reconnection and authorization | Same pending native choice retained across desktop reload; stale/foreign/unoffered commands rejected; existing credential/origin/method gates preserved | Uncertain commands never replayed; engine-memory restoration remains outside this feature |

## M4.1 multi-format leagues and seasons

Version **0.17.0-alpha.1** implements one six-format league coordinator, linked seasons, archived standings/champions, casual badges and richer account records. All six installed validators and the actual packaged player UI have been exercised. Genuine M4.0 data migration, protected desktop relaunch and nine packaged regression purposes passed; Cube was intentionally deferred under the owner's [change-scoped testing policy](DevelopmentWorkflow.md). See [M4.1 evidence](M41LeagueValidation.md), [architecture](M41MultiFormatLeagues.md), [lifecycle](M41SeasonLifecycle.md) and [integrity](M41CompetitiveIntegrity.md).

| League format | Native validation / match creation | Player UI gameplay on M4.1 archive | Full-course evidence / limits |
|---|---|---|---|
| Standard | Yes, exact printing lists | One complete best-of-three / two games | No final-archive five-match course; pinned native legality, representative list only |
| Pioneer | Yes | One best-of-three / two games, including spell/ability choice | No final-archive five-match course |
| Modern | Yes; original M4.0 identities retained | One targeted best-of-three / two games | Historical M4.0 full courses remain separate artifact evidence |
| Legacy | Yes | Nine best-of-three matches / 18 games | Competitive **5–0 and 2–3**, five distinct opponents each; one trophy, restart persistence and audited archived revocation |
| Vintage | Yes | One best-of-three / two games, including coin-flip choices | No final-archive five-match course |
| Pauper | Yes | Five best-of-three matches / ten games | Casual **5–0 and 0–5**, one opponent each, two finisher badges and zero competitive trophies; competitive five-opponent trophy not yet played |

Planned/Registration/Active/Closed/Archived transitions, linked successor membership, old deck revision retention, revised future submission, private season filtering, server restart, archived leaderboard/champion recalculation and multi-format profiles are player-facing validated. No card/format tier above certifies every implemented card. Commander/Limited/human-event and tournament tiers below remain separate. Draw ambiguity, Sybil/collusion defenses, private-hand broadcasts, public hosting and two-Windows/firewall validation remain bounded as documented.

## M4.0 private Modern leagues (historical artifact)

Version **0.16.0-alpha.1** adds account-owned five-match courses using the shared native match/result boundary. [Executed validation](M40LeagueValidation.md) distinguishes full-course and final-package evidence; [architecture](M40LeagueArchitecture.md), [matching](M40LeagueMatchmaking.md) and [security](M40LeagueSecurity.md) define the bounded policies.

| League capability | Implemented / validated | Remaining limits |
| --- | --- | --- |
| Modern best of three | Native validation, independent human matches; full 5–0 and 1–4 courses, nine matches / 20 games | Two representative deck lists, not every-card certification |
| Courses and awards | Exactly five played matches; locked private revision; one five-opponent 5–0 trophy; server restart and audited revocation demonstrated | No monetary value, fake byes or disconnect wins |
| Queue / readiness | Closest available records, default new opponents, explicit two-account acceptance | Small-population rematches after a wait are trophy-ineligible; some timer/eligibility permutations have unit evidence only |
| Profiles / seasons | Account histories, optional private profile detail, format records and explicit community leaderboard policy | Required league results/awards remain member-visible; initial format-preference UI is Modern only |
| Other league formats | Unavailable in league creation | Ordinary constructed, Commander and Limited tiers below remain separate |
| Draws / interruptions | Preserve/review uncertain native outcomes, no replay | Structured match draws and lost-game restoration not certified |
| League watching / public hosting | Unavailable | Existing event-scoped public-only tournament watcher remains separate |

## M3.9 private community events

Version **0.15.0-alpha.1** adds a persistent application coordinator around independent native human matches, pinned XMage Swiss pairing and explicit community standings. The final portable player UI completed **three-account Modern Swiss (two rounds, two played games, two byes)** and **four-account Modern elimination (two semifinals and a final)** with **1,257 visible-control decisions**. History survives an owned server restart. This is not a claim that a native constructed `TournamentView` lifecycle, official MTR tiebreaks or arbitrary event formats are fully supported. See [architecture](M39TournamentArchitecture.md), [executed validation](M39TournamentValidation.md) and [broadcast scope](M39SpectatorBroadcast.md).

| Community capability | Listed / validation / creation | Actual player-facing evidence | Limits |
| --- | --- | --- | --- |
| Modern Swiss | Native constructed Swiss listed; native Modern deck validation and native pairing helper used; application events 2–4 accounts | Complete three-player, two-round best-of-one event, two distinct byes, native results and final standings | Community opponent-points/game-differential/seed tiebreaks; structured draws/ambiguous quits require review |
| Modern elimination | Native constructed elimination inspected; Modern validation and application seeded bracket creation | Complete four-player best-of-one semifinals/final, authoritative winner advancement | Elimination byes have unit coverage, not a separate packaged complete-event certificate |
| Best of three | Verified native wins-needed interface; selectable and manual sideboarding pipeline retained | Existing ordinary match evidence remains separate | No completed best-of-three community tournament claimed |
| Other formats / larger fields | Existing native and ordinary format capabilities remain as previously documented | Unavailable in community-event creation | No Commander, Limited, team, cross-format or large-field tournament claim |
| Registration / private decks | Invitation/account scope, native validation, explicit check-in, locked saved revision | Actual create/join/import/submit/check-in/open-match/standings workflow | Signed-in free seats required; a drop/disconnect does not award a win |
| Results / history | Both native peer scores/session/table/game lineage; persistent unique result keys and audit | Five accepted native results; exact start duplicate has no new table; completed Swiss survives engine restart | No browser winner/score operation; no lost-game reconstruction |
| Organizer controls | Separate organizer authorization; registration, seeding, manual/automatic progression, pause/cancel/remove and latest-round void/replay | Core creation/round controls and authorization negatives packaged; other branches covered by focused tests | Not every administrative combination independently demonstrated; no downstream historical winner rewrite |
| Public spectators / broadcaster | Separate native watcher; whitelisted public DTO and server-held bounded delay | Actual public battlefield, hands count-only, denied command, five-second delay, two-game feature switching and revoke scrub | Other delay values share policy but were not individually timed; late watchers wait for a post-init native update |
| Private hands / full broadcast delay | Unavailable | No consent/private-hand claim | Native user grants need per-broadcaster consent/revocation; live event standings/schedules are outside the delayed battlefield feed |
| Leagues / trophies | Delivered separately in M4.0 | See the league evidence above | No fees, redeemable prizes, payments or public hosting |

All native callback/card and earlier format tiers remain partial. Existing packaged offline/guest/Commander/Limited/media/upgrade launch evidence is listed separately by archive in the validation report.

## M3.8 presentation layer

Version **0.14.0-alpha.1** adds native-backed inert movement/attachment, combat/life/marked-damage, tap, stack, phase and priority feedback, offered-target tethers, expanded inspection and opt-in original sound. Accepted snapshots and live command targets remain independent of decoration. The C4 packaged client passes **15 native zone purposes / 1,483 UI decisions**, a complete **two-game Modern match / 523 decisions** with account/lobby/recovery/security checks, focused **four-account Commander / 596 decisions** with two combat defenders/two spell-player targets followed by deliberate native engine loss without a winner, and **all nine packaged regressions**. [Per-artifact validation](M38DesktopValidation.md) records exact scope and limits.

| Capability | Scope and boundary |
| --- | --- |
| Card/zone movement | Exact native UUID or unique explicit parent link; unlinked arrivals/departures remain neutral. Hidden endpoints supply no copied identity or artwork. |
| Equipment/Aura feedback | Native `attachedTo`, including multiple/foreign attachments, detach, bounce and Aura graveyard placement, demonstrated in the actual UI. Unknown references stay unresolved. |
| Combat/life/damage | Native combat paths and life deltas demonstrated; marked-damage increments have focused source/unit coverage. Life changes do not imply a damage cause. |
| Targeting/inspection | Tethers for currently offered native targets; expandable visible-card inspection with zero game commands. |
| Sound/motion | Original synthesized sound is muted by default, trusted-gesture enabled, volume controlled and bounded; OS reduced motion disables decoration. Automated audio-node checks do not certify audible output on every device. |
| Artwork | Original placeholders and separately authorized exact-printing local images; remote Scryfall remains disabled. |
| Community competition | M3.8 itself added none; the later bounded M3.9 event/public-watcher slice is reported above. M4.0 leagues/trophies remain planned. Existing native AI Limited-event evidence is separate. |

The **43 native callback inventory and all existing partial format tiers remain unchanged**. Presentation does not prove additional native rules, cards, human-versus-human Limited events, native peer-crash restoration, two-Windows/Private-firewall gameplay or internet-scale hosting. Existing offline human-controlled Limited workflows against native computers remain available. Manual player decisions, authentication, hidden projections and uncertain-action safeguards remain in place.

## M3.7 private accounts and persistent lobbies

The **0.13.0-alpha.1** private-server workflow adds enrolled first-party accounts, protected expiring sessions, named member-only lobbies, independent saved-deck selection/readiness and explicit return after a native result. The final archive completes **two natural human Modern games / 728 UI decisions**, with account/lobby persistence across normal server restart, own-seat desktop/gateway recovery and later sign-in. Account authentication does not grant membership or another native projection. [Accounts](M37PlayerAccounts.md), [lobbies](M37PrivateLobbies.md), [security](M37SecurityValidation.md) and [per-artifact desktop evidence](M37DesktopValidation.md) retain exact scope. The **43 native callbacks and all existing partial format tiers remain unchanged**; accounts do not establish human Limited, native bridge-crash restoration, two-Windows LAN gameplay or public hosting.

## M3.6.2 presentation and optional priority preferences

0.12.2-alpha.1 retains the **43-callback inventory and existing partial format tiers**. The optional owned native priority API exposes seven own/other-turn step fields, stack yield and cancel, separate from callback-supplied legal actions. Defaults install all available manual stops; saving a future profile does not enable skipping. An explicit native profile pass restores manual stops at the next human dialog. The final packaged focused probe observes configured-stop/combat-guard return, hold, self-response, same-live-stack new-object interruption and cancellation; this does not certify every stop combination or upstream race. No F6/stack-ignoring yield is exposed. [Priority boundary](M362PriorityControls.md) and [validation](M362VisualValidation.md) record the exact scope. Natural card gestures, inspection and layout grouping grant no new rules capability.

## M3.6.1 native zone presentation

0.12.1-alpha.1 adds native controller/owner resolution, explicit exile groups, authorized top/revealed cards, relationship metadata and player-facing zone/attachment/recent-event controls. Normal imported Modern decks validate the listed interactions; generic Fortification/player-Aura reference tests do not certify those cards. No new rules callback tier is promoted. Stack IDs without native links remain neutral separate events. See [executed evidence](Validation/M361-2026-12-07.json) and [zone boundary](M361ZoneAndAttachmentUX.md).

## M3.6 multiplayer readiness

Version 0.12.0-alpha.1 adds selected LAN TCP ports, strict read-only health diagnostics, remembered own-deck setup, visible player/server identity and readiness guidance. Neither a health check nor a selectable format establishes legal gameplay. The 43-callback inventory and native rules/serialization/decision boundaries are unchanged; native X-mana emission, full rollback and unsupported variants retain their existing tiers. [Current environment](M36CrossMachineValidation.md), [readiness](M36LANReadiness.md) and [per-artifact evidence](Validation/M36-2026-12-06.json) distinguish actual gameplay, partial workflows and unavailable features.

| Capability | M3.6 tier |
| --- | --- |
| Explicit private LAN interface/port and same-origin diagnostics | Implemented; diagnostic tests preserve TLS/pin/date/hostname and do not redeem codes or submit actions |
| Independent Windows installations on separate OSes | Unavailable in this environment; no cross-machine Windows certification |
| Real Private-profile firewall allowance/removal | Implemented workflow; policy filters tested for 5443/15443 with command doubles, actual Public refusal; no real Private-profile success claimed |
| Two independent human Modern profiles, C2 portable | Player-facing same-OS validation: complete best-of-three, two natural games / 436 UI decisions, both humans' counterspell priority views, explicit sideboarding and hidden-hand isolation |
| Four independent human Commander seats, C2 portable | Player-facing same-OS validation: 1,104 legal UI decisions, native turn-26 winner, three natural eliminations, no concessions; own-seat reconnect with no replay, combat and Goblin War Strike player targeting |
| Public accounts, persistent online lobby, internet deployment | Design/implementation plan only; not implemented or deployed |

M3.5's natural four-human Commander game remains valid historical evidence, with 906 decisions/three gameplay eliminations and no concessions. New M3.6 outcomes are reported separately. No new native callback is promoted by frontend/network changes or a synthetic fixture alone.

The M3.6 Commander run exercised priority, mana, attackers, blockers, targets, questions, abilities, trigger order, choice and amount decisions through actual controls. The amount decision is not certification of native X-mana emission. Native player-target/commander text and authoritative eliminations remain engine projections; these observations do not establish every-card support, human Limited or a complete match in every constructed format.

## M3.5 private LAN extension

Version 0.11.0-alpha.1 extends independent human sessions with explicitly selected private IPv4 LAN hosting, full fingerprint review before pairing, private invite previews and an explicit new-code workflow that preserves saved data. Only the gateway is LAN-bound. Local-only stays the default; public/DNS/IPv6 hosting remains unavailable. [Validation](M35DesktopValidation.md) and [Commander evidence](M35CommanderValidation.md) provide the authoritative per-artifact results. Older sections below retain their historical milestone scope.

| Capability | Current evidence tier |
| --- | --- |
| Selected-interface LAN gateway and pinned desktop transport | Implemented; actual packaged UI and isolated WSL guest TLS/authorization checks |
| Separate installation folders on one Windows OS | Implemented and exercised; distinct identities/libraries; not cross-machine Windows gameplay |
| Two Windows OS / physical LAN full match | Not demonstrated: no second Windows environment/machine available |
| Private-profile firewall allowance | Implemented; real Public refusal and non-mutating positive scope checks; no real Private-profile allowance applied on this host |
| Full private human Modern best-of-three | Final C3: 2 natural games / 423 UI decisions, both native counterspell priority perspectives, own decks/private hands/manual sideboarding; exact earlier-candidate outcomes remain separate |
| Four-human natural Commander | Final C3: 906 UI decisions, 3 gameplay eliminations/native winner without concessions, multi-attacker/blocker combat. C2 separately covers Krenko recast/tax and two different spell targets; same native/frontend/backend components verified by hash. See Commander validation for card/game limits. |
| Other human constructed formats / two-human Commander | Existing options and native validators retained; separate complete human-match evidence remains limited to the recorded formats |
| Human Limited, spectators, public matchmaking, account/seat transfer | Unavailable |
| Lost native engine / peer process | Engine loss reported; no reconstruction. Gateway recovery requires living native authority; network peer crash restoration remains unavailable |

The pinned 43-callback audit, manual preferences, serialization limits and native-only legality remain unchanged. A LAN listener does not certify new callbacks, every card, native X-mana emission or rollback initiation. Artwork permissions and original placeholders remain as documented.

## M3.4 independent human sessions

The 0.10.0 prototype adds authenticated human sessions, separate local deck libraries, private table create/join, native deck submission, explicit ready/start, player-specific views and manual decisions through the existing battlefield. **Modern on the delivery artifact: two independent packaged clients completed one natural best-of-three, two games / 516 UI decisions**, including a cast counterspell response seen at native priority by both humans, targeting, combat and manual sideboarding. Earlier C5/C9 matches and targeted concession/quit recovery remain separate evidence. See [exact artifact evidence](M34MultiplayerValidation.md).

| Capability | Current tier |
| --- | --- |
| Native human table/session/deck/priority/result contracts | Inspected source plus binary contracts; exercised with independent human sessions |
| Private Modern human match | Player-facing validated in the controlled same-machine environment |
| Standard/Pioneer/Legacy/Vintage/Pauper private human options | Native validators and common create/join path offered; separate full human matches not yet demonstrated |
| Commander private four-human option | 4 independent sessions/decks, private hands, native commander text, manual mulligan/opening, 96 decisions and a native result after 3 explicit concessions. Experimental; naturally fought game, advanced combat, commander casting/tax and four-player recovery not certified. |
| Commander private two-human option | Common-path option offered; separate two-human Commander game not demonstrated. Historical human-vs-native-AI evidence remains distinct. |
| UI/profile/gateway recovery with living native processes | Targeted packaged checks; no uncertain action replay |
| Dead engine/native bridge restoration in network mode | Unavailable; cached snapshots do not restore authority |
| Native registered authentication/spectators/tournaments | Upstream contracts exist; no MTGO Next remote-account, spectator or human Limited-event workflow |
| Cross-machine or public service | Unavailable; address parser and all service listeners restrict this prototype to loopback |

The 43 native callback audit and existing decision tiers remain; a human gateway does not certify additional callbacks. Separate X-mana emission remains unobserved, rollback initiation is incomplete, and per-card/current official format legality is not certified. Hidden views remain per-player projections; same-host anonymous remoting remains a deployment isolation risk described in [security](M34SecurityModel.md).

## M3.3 generalized interactions

The 0.9.0 slice adds a separate owned-game consent lane, explicitly manual native player preferences and bounded native choice search/paging. Real packaged Vintage gameplay delivered a **33,647-name** choice through the UI. Search retained the same native decision and published only the matching offered subset. A pinned one-constructor native delivery correction uses the supported uncompressed choice option; no resource budget, game rule or original jar changed. Before-login preferences use the verified connection contract, including recovery. Screenshot-driven sizing corrections preserve readable inspection and target rows. See the [decision audit](M33DecisionCoverage.md) and [validation report](M33GameplayValidation.md) for exact candidate/artifact identities, completed match counts, failure evidence and per-deck limits.

The separate X-mana callback remains implemented but unobserved; actual X-amount/mana prompts must not be counted as that callback. Native rollback voting has a constrained response contract, with no rollback-initiation workflow or real rollback certification. Management dialogs, remote humans and previously unavailable format/tournament variants remain unavailable. All offered formats remain partial.

## M3.2 presentation and manual-control boundary

Local **0.8.0-alpha.1** preserves the M3.1 format/product/seat availability below. This is a presentation milestone, not additional format or all-card certification. [Exact build and test evidence](M32VisualValidation.md) and the [current native inventory](Validation/XMage-Capabilities-M32-2026-12-05.json) distinguish tested new-build cases from historical complete matches/events.

- Native callback families and explicit unsupported pauses remain. No human strategy, inferred legal action or replacement rules engine was added.
- An offered priority UUID may carry an explicit one-play hold preference, dispatched using native HOLD_PRIORITY/UNHOLD_PRIORITY. A real owned priority decision with the cast spell still on the stack was verified.
- Player-filtered card views add printing/colors/loyalty/defense/token/face presentation fields. Visible stack objects can be inspected; ownership/controller is not guessed from their labels. Hidden inspection/art identities are rejected at the boundary. Live phased-out/transform/token variants are not universally certified.
- Native current choices remain in the compact rail; card/player targeting, mana, combat, mulligan and sideboard controls retain their contracts. Two/four-player layouts have actual gameplay evidence; three-player geometry is synthetic only.
- Artwork is original placeholders or separately authorized local files, with exact printing/face keys. Remote Scryfall is disabled. Rendered animation and inspection never confer authority on a card or cache record.

Modern, two/four-player Commander and M10 Sealed completed on this build. M10 Draft and Pauper Cube completed 45 explicit picks, construction and opening play, followed by explicit owned-event closure; these are not full 0.8 tournaments. Other previously tested formats and full Draft/Cube event combinations retain their historical evidence and partial status.


The 0.7.0 portable alpha adds native Booster Draft Swiss/Elimination and Cube Draft Swiss to Sealed, two/four-seat Commander and two-player Standard, Pioneer, Modern, Legacy, Vintage and Pauper. All workflows remain partially supported. This is an exhaustive inventory, not an all-format/card certification. Runtime metadata reports **43 callback methods, 52 deck validators, 17 game types and 21 tournament types**. Seven saved-deck validators and the Limited validator have player workflows. [Draft validation](DraftValidation.md) records exact current-artifact pod/event results and regressions; historical [Sealed evidence](SealedValidation.md) and constructed/Commander results remain separately dated. Other tournament variants remain unavailable.

Source contracts: [ClientCallbackMethod](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/interfaces/callback/ClientCallbackMethod.java), [ClientCallbackType](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/interfaces/callback/ClientCallbackType.java), [CallbackClientImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Client/src/main/java/mage/client/remote/CallbackClientImpl.java), [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java). Binary APIs were compiled against pinned 1.4.63-V2 / 2026-11-17 17:59; the distribution's Git SHA remains unknown. The separately inspected source revision is not misrepresented as a verified binary SHA.

## Availability and evidence

- **Implemented and desktop-validated flow:** extract/launch, select/import a supported deck, native computer opponent, opening hand/mulligan, land/creature/instant, mana, targets, manual priority, combat selections, temporary sideboard and authoritative full-match result. External QA clicks current UI controls; no player automation is shipped.
- **Partial decision support:** ten generic native decision families have normalized DTOs and validated native responses. Existing modal/trigger/search/replacement/numeric fixtures cover additional variants but do not certify arbitrary cards through Player Mode. The final desktop sweep exercised question, priority, mana, target, amount, ability, choice, triggerOrder, pile, attackers, blockers and sideboard categories. The separately implemented X-mana callback remains unobserved.
- **Unavailable:** native client-management requests, remote-human multiplayer, other seat-count/Commander-variant setup, unoffered tournament variants/products/custom cubes, spectating/replay and remote human matchmaking. Every unhandled native rules DIALOG is paused, rather than skipped. Unknown workflow callbacks are not implemented or enabled.
- **Catalog and certification:** 94,360 printings / 32,832 implemented native classes across 595 sets are searchable/importable through the desktop library, with original placeholder art. This is metadata coverage, not every-card gameplay certification. Existing sample inventory and saved IDs are preserved. Native validation remains authoritative; unknown printings and unsupported variants are explained. See [library and contracts](MultiFormatAlpha.md).

The current public machine inventory is [stored beside this report](Validation/XMage-Capabilities-M31-2026-12-05.json); M3.0 and M2.9 inventories remain historical evidence. A successful specialized fixture does not promote a row to full product support. No new multi-hour endurance run was started.

## Callback-by-callback audit

The registry classifies all native DIALOG methods using their native type. Ten have generic response decoders; USER_REQUEST_DIALOG uses the separate bounded consent lane. GAME_ERROR and unsupported SIDEBOARD paths also clear controls. Informational updates preserve pending decisions. Every reply remains bound to its current server/player/game/decision or request/revision; metadata is never treated as a legal action.

| Native callback | Type | Availability | Contract and limitation |
| --- | --- | --- | --- |
| CHATMESSAGE | MESSAGE | partial | Only the owned game chat channel and GAME messages reach the bounded log. |
| SHOW_USERMESSAGE | MESSAGE | partial | Join Table / Submit deck validation notices only; other notices are not a complete notification system. |
| SERVER_MESSAGE | MESSAGE | unavailable | Server-wide announcements have no client workflow. |
| JOINED_TABLE | TABLE_CHANGE | unavailable | Table creation/join uses verified session return values; no lobby/table browser. |
| START_TOURNAMENT | TABLE_CHANGE | partial | Owned Limited root/player binding, native join and event navigation. |
| TOURNAMENT_INIT | TABLE_CHANGE | partial | Native Limited event view; callback and read-only polling retain public standings. |
| TOURNAMENT_UPDATE | UPDATE | partial | Owned tournament view plus native round/result polling; no opponent pools. |
| TOURNAMENT_OVER | TABLE_CHANGE | unavailable | No tournament completion workflow; upstream client marks this unused. |
| START_DRAFT | TABLE_CHANGE | partial | Binds owned tournament table/player and native draft UUID; native join without Swing UI. SDK reconnect reuses the living draft session. |
| SIDEBOARD | TABLE_CHANGE | partial | Existing constructed editor and event-scoped Limited editor with pool/basic conservation and native submitDeck. |
| CONSTRUCT | TABLE_CHANGE | partial | Human-only native Sealed/drafted pool, printing metadata, manual allocation/basic additions and native validation/submission. |
| DRAFT_OVER | TABLE_CHANGE | partial | Closes draft controls and hands the actual picked deck to construction; does not declare tournament completion. |
| DRAFT_INIT | TABLE_CHANGE | partial | Projects only the owned booster/picks, native positions and remaining time. Fresh callback required after recovery. |
| DRAFT_PICK | TABLE_CHANGE | partial | Explicit offered instance UUID bound to event/player/draft/pack/pick and one-use versioned decision; no browser engine objects or client autopick. |
| DRAFT_UPDATE | TABLE_CHANGE | partial | Header-only progression closes stale controls until the next authorized booster; old/duplicate callbacks cannot reopen picks or reset the clock. |
| SHOW_TOURNAMENT | TABLE_CHANGE | unavailable | No tournament viewer. |
| WATCHGAME | TABLE_CHANGE | unavailable | No spectator authorization/projection workflow. |
| VIEW_LIMITED_DECK | MESSAGE | unavailable | No limited-deck viewing workflow. |
| VIEW_SIDEBOARD | MESSAGE | unavailable | No separate native sideboard-view dialog; constructed editor uses SIDEBOARD. |
| USER_REQUEST_DIALOG | DIALOG | partial | Owned-game hand/rollback consent buttons in a separate manual lane. Native hand rejection preserves the active rules decision. Hand allow/block/revoke controls are explicit; client-management requests remain unavailable. Rollback initiation/recovery is not certified. |
| GAME_REDRAW_GUI | CLIENT_SIDE_EVENT | unavailable | Native desktop-only event; Angular renders immutable snapshots independently. |
| START_GAME | TABLE_CHANGE | partial | Verifies owned table/player, joins game/chat and preserves a newer restored same-game query. |
| GAME_INIT | TABLE_CHANGE | partial | Player-specific GameView whitelist; hidden opponent identities excluded. |
| GAME_UPDATE_AND_INFORM | UPDATE | partial | Player-specific view and bounded sanitized public game feedback. |
| GAME_INFORM_PERSONAL | MESSAGE | partial | Current-game viewer feedback is sanitized, bounded and shown beside the manual controls and in the log. Foreign-game notices are rejected; all message varieties are not individually certified. |
| GAME_ERROR | MESSAGE | unavailable | Clears controls and reports unsupported/error; raw engine objects are never exposed. |
| GAME_UPDATE | UPDATE | partial | Full immutable player-specific projection; monotonic view/revision filtering. |
| GAME_TARGET | DIALOG | partial | Engine-supplied targets, options/card lists and explicit optional/finish/remove controls; UUID/boolean responses. |
| GAME_CHOOSE_ABILITY | DIALOG | partial | AbilityPickerView choices become offered UUID responses. |
| GAME_CHOOSE_PILE | DIALOG | partial | Two native CardsView groups; explicit first/second boolean response. Four Fact or Fiction pile choices exercised in the final packaged Legacy match. |
| GAME_CHOOSE_CHOICE | DIALOG | partial | Bounded native string choices, including supported modal/multi-choice encodings. |
| GAME_ASK | DIALOG | partial | Native yes/no offered responses, including mulligan. |
| GAME_SELECT | DIALOG | partial | Native playable UUIDs and boolean finish/pass, native attacker/blocker lists and own declared combat UUIDs for deselection/reassignment. The engine validates all gestures; some category labels still depend on prompt wording. |
| GAME_PLAY_MANA | DIALOG | partial | Native playable objects, displayed native mana pool and explicit ManaType responses; no independent cost solver. |
| GAME_PLAY_XMANA | DIALOG | partial | Native mana/object gestures and explicit boolean confirm/cancel are implemented from the verified client contract. Not observed in the final gameplay sweep; X-amount tests do not certify this callback. |
| GAME_GET_AMOUNT | DIALOG | partial | Native scalar minimum/maximum; validated integer response. |
| GAME_GET_MULTI_AMOUNT | DIALOG | partial | Native row/total bounds; validated exact string-vector response encoding. |
| GAME_OVER | TABLE_CHANGE | partial | Native game result closes decisions; match lifecycle can proceed to sideboarding. |
| END_GAME_INFO | TABLE_CHANGE | partial | Owned-table GameEndView provides authoritative wins/result; no fabricated outcomes. |
| REPLAY_GAME | TABLE_CHANGE | unavailable | No replay workflow. |
| REPLAY_INIT | TABLE_CHANGE | unavailable | No replay state lane. |
| REPLAY_UPDATE | UPDATE | unavailable | No replay view lane. |
| REPLAY_DONE | TABLE_CHANGE | unavailable | No replay completion workflow. |

## Sealed evidence tiers

M3.0 offers Sealed Swiss using six native M10 or M15 boosters, two entrants/one round or four entrants/two rounds, one manual human and native computers with independent pools/decks. [Historical Sealed results](SealedValidation.md) distinguish complete events from submatches, initialization and intentionally interrupted recovery tests. M3.1 adds three-pack M10 Draft Swiss/Elimination and installed Cube Tutor 360 Pauper Swiss, each offering four/eight seats with one human and native computers. [Current validation](DraftValidation.md) distinguishes offered combinations from actually completed events. Sealed Elimination, Cube Sealed, other products/cubes and remote human registration remain unavailable. Native collation is not certified as exact paper product collation.

Initial construction uses a documented, pinned-source one-line null guard for native unlimited time; the original jars and serialization protections remain unchanged. Match sideboarding retains its native deadline. Cold engine/app closure cannot restore an event from a pool cache.

## Commander evidence tiers

M2.9 implements explicit commander/background/companion roles, native command-object projection, manual command-zone casting, native replacement/additional-cost decisions, dynamic player panels and authoritative elimination/result handling. The current UI offers two or four local seats with native computers, using the standard Commander validator. Every Commander capability remains partial.

| Workflow | Listed | Native validation | Match created | Player controls | Complete game | Limits |
| --- | --- | --- | --- | --- | --- | --- |
| Commander, two seats | Yes | Yes | Yes | Exercised | Yes | Native Commander Two Player Duel game type with standard Commander validator; no alternate ban-list claim |
| Commander, four seats | Yes | Yes | Yes | Exercised | Yes | One human/three native mirror-deck computers; actual completion distinguished from human elimination |
| Partner / Choose a Background / Companion | Yes | Yes for tested lists | Yes | Opening/role decisions exercised | Not certified as separate full-match decks | Generic roles do not certify all pairs/cards |
| Other Commander variants or seat counts | Yes for native entries | Not client-certified | Unavailable | Unavailable | No | Require independent workflow evidence |

[Exact artifact and executed Commander validation](CommanderValidation.md), [integration contracts](CommanderIntegration.md), [multiplayer state/security](MultiplayerArchitecture.md). Native Commander damage/play counts are displayed as engine text. Reverse-order metadata, a structured damage matrix, format-aware free-mulligan settings and remote human sessions remain incomplete. The separate X-mana callback has no direct caller in the exact-jar audit and remains unobserved.

## Constructed evidence tiers

**Historical M2.8 scope below.** Later Commander, accounts, local Limited and private competition evidence appears above and in the M5.0 current-scope index. Preserve the six original match results without interpreting their then-unavailable features as current global absences.

Historical M2.8 evidence: its final 0.4.0 ZIP completed six separate native matches: **13 games / 1,946 explicit decisions / 1952 lifecycle+gameplay POSTs in 203.880 seconds**. External QA operated the actual packaged player controls. These are representative matches, not every-card or human usability acceptance. All rows remain partial. Legality follows the pinned runtime, without live rotation/ban-list updates.

| Format | Listed by XMage | Native deck validation | Match created | Player Mode exercised | Complete match | Decisions | Known limits |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Standard | Yes | Yes | Yes | Yes | 2 games | 196 | Foundations red example; pinned rotation/ban lists |
| Pioneer | Yes | Yes | Yes | Yes | 2 games | 269 | Prowess/adventure example; not all variants certified |
| Modern | Yes | Yes | Yes | Yes | 2 games | 180 | Burn/X-amount example; not every Modern card |
| Legacy | Yes | Yes | Yes | Yes | 2 games | 376 | Blue piles/draw example; no every-card coverage |
| Vintage | Yes | Yes | Yes | Yes | 3 games | 415 | Restricted artifacts/X example; no every-card coverage |
| Pauper | Yes | Yes | Yes | Yes | 2 games | 510 | Alternative-cost/burn example; no every-card coverage |

[Exact artifact, per-format cards/decisions and independent failed attempts](Validation/MultiFormat-Alpha-2026-12-05.json). The separate X-mana callback remains unobserved; user-request dialogs, remote-human multiplayer, limited and tournaments remain unavailable. M2.9 Commander/role evidence is tracked separately above.

## Every native deck validator

Each unavailable row requires its own setup/deck-role workflow and player-facing validation. A shared constructed validator alone does not establish multiplayer, commanders, companions or limited support.

| Native format | Client availability | Evidence / missing workflow |
| --- | --- | --- |
| Block Constructed - Amonkhet | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Battle for Zendikar | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Innistrad | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Ixalan | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Kaladesh | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Kamigawa | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Khans of Tarkir | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Lorwyn | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Return to Ravnica | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Scars of Mirrodin | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Shadowmoor | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Shadows over Innistrad | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Shards of Alara | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Theros | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed - Zendikar | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Block Constructed Custom - Star Wars | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Australian Highlander | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Canadian Highlander | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Eternal | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - European Highlander | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Extended | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Freeform | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Freeform Unlimited | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Frontier | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Historic | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Historical Type 2 | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Legacy | partial | Native deck validation, match creation, Player Mode and one complete representative match verified; see evidence tiers below |
| Constructed - Modern | partial | Playable two-player matches; unsupported decisions pause explicitly |
| Constructed - Modern - No Banned List | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Old School 93/94 | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Old School 93/94 - Channel Fireball Rules | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Old School 93/94 - EC Rules | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Old School 93/94 - EudoGames Rules | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Old School 93/94 - Italian Rules | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Pauper | partial | Native deck validation, match creation, Player Mode and one complete representative match verified; see evidence tiers below |
| Constructed - Pioneer | partial | Native deck validation, match creation, Player Mode and one complete representative match verified; see evidence tiers below |
| Constructed - Premodern | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Standard | partial | Native deck validation, match creation, Player Mode and one complete representative match verified; see evidence tiers below |
| Constructed - Super Type 2 | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Constructed - Vintage | partial | Native deck validation, match creation, Player Mode and one complete representative match verified; see evidence tiers below |
| Limited | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - Brawl | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - Centurion Commander | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - Commander | partial | Two/four local seats, explicit roles and complete native games verified; see Commander tiers |
| Variant Magic - Duel Commander | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - Freeform Commander | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - Freeform Unlimited Commander | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - MTGO 1v1 Commander | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - Momir Basic | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - Oathbreaker | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - Penny Dreadful Commander | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |
| Variant Magic - Tiny Leaders | unavailable | Advertised by the engine; client setup and full workflow are not independently validated |

## Every native game type

The production battlefield remains Angular DOM with approved two/four-seat layouts and scoped local/independent-human Commander evidence. The table enumerates installed native game types; it does not enable other seat counts, teams, range or variants automatically. Those require explicit setup, authorized perspective and player-flow validation. See the M5.0 index rather than the original two-seat assumption.

| Game type | Players | Teams / players per team | Client availability |
| --- | --- | --- | --- |
| Two Player Duel | 2-2 | 0 / 0 | partial |
| Free For All | 3-10 | 0 / 0 | unavailable |
| Commander Two Player Duel | 2-2 | 0 / 0 | partial |
| Commander Free For All | 3-10 | 0 / 0 | partial: four seats only |
| Tiny Leaders Two Player Duel | 2-2 | 0 / 0 | unavailable |
| Canadian Highlander Two Player Duel | 2-2 | 0 / 0 | unavailable |
| Penny Dreadful Commander Free For All | 3-10 | 0 / 0 | unavailable |
| Freeform Commander Two Player Duel | 2-2 | 0 / 0 | unavailable |
| Freeform Commander Free For All | 3-10 | 0 / 0 | unavailable |
| Freeform Unlimited Commander | 2-10 | 0 / 0 | unavailable |
| Oathbreaker Two Player Duel | 2-2 | 0 / 0 | unavailable |
| Oathbreaker Free For All | 3-10 | 0 / 0 | unavailable |
| Brawl Two Player Duel | 2-2 | 0 / 0 | unavailable |
| Brawl Free For All | 3-10 | 0 / 0 | unavailable |
| Momir Basic Two Player Duel | 2-2 | 0 / 0 | unavailable |
| Momir Basic Free For All | 3-10 | 0 / 0 | unavailable |
| Custom Pillar of the Paruns Two Player Duel | 2-2 | 0 / 0 | unavailable |

## Every native tournament type

This is the installed native tournament-plugin inventory. The partial local Sealed/Draft/Cube rows below have real pack/pick/pool, construction and complete-event evidence at their stated artifacts. Private community constructed tournaments use an application coordinator around native matches and pinned Swiss calls; they are distinct from enabling every native constructed-tournament plugin. Registration/pairings/results must retain those separate boundaries. No synthetic picks/results or local Magic rules are authorized.

| Tournament | Players | Draft | Limited | Client availability |
| --- | --- | --- | --- | --- |
| Constructed Elimination | 4-16 | false | false | unavailable |
| Constructed Swiss | 4-16 | false | false | unavailable |
| Booster Draft Elimination | 4-16 | true | true | partial: M10, client 4/8 seats; exact completed cases in DraftValidation |
| Booster Draft Elimination (Cube) | 4-16 | true | true | unavailable |
| Booster Draft Elimination (Random) | 4-16 | true | true | unavailable |
| Booster Draft Elimination (Reshuffled) | 4-16 | true | true | unavailable |
| Booster Draft Elimination (Rich Man) | 2-16 | true | true | unavailable |
| Booster Draft Elimination (Rich Man Cube) | 2-16 | true | true | unavailable |
| Booster Draft Swiss | 4-16 | true | true | partial: M10, client 4/8 seats; exact completed cases in DraftValidation |
| Booster Draft Swiss (Cube) | 4-16 | true | true | partial: Cube Tutor 360 Pauper, client 4/8 seats; other definitions unavailable |
| Booster Draft Swiss (Random) | 4-16 | true | true | unavailable |
| Booster Draft Swiss (Reshuffled) | 4-16 | true | true | unavailable |
| Booster Draft Swiss (Rich Man) | 2-16 | true | true | unavailable |
| Booster Draft Swiss (Rich Man Cube) | 2-16 | true | true | unavailable |
| Sealed Elimination | 2-16 | false | true | unavailable |
| Sealed Elimination (Cube) | 2-16 | false | true | unavailable |
| Sealed Swiss | 2-16 | false | true | partial: M10/M15 six-booster products, client 2/4 seats |
| Sealed Swiss (Cube) | 2-16 | false | true | unavailable |
| Jumpstart Elimination | 2-16 | false | true | unavailable |
| Jumpstart Swiss | 2-16 | false | true | unavailable |
| Jumpstart Elimination (Custom) | 2-16 | false | true | unavailable |

Native cube names are preserved as public metadata in the JSON inventory; listing a cube does not enable a draft.

## Generalized decision interface and next work

Retain GameSnapshot / EngineDecision / GameAction / GameCommand, and IEngineCapabilityProvider. The adapter converts native callback payloads into bounded offered choices, object IDs, amounts, selection state and safe inspection candidates. The UI renders these generic controls and submits the exact offered values; it does not calculate legality. NativeDecisionRegistry is shared by the inventory and dispatcher, with an exhaustive enum/type regression.

The original M2.x next-step order is superseded: pile choices, six constructed paths, Commander, local Limited and private competitions now exist with bounded evidence. Remaining English-prompt assumptions, uncommon payload variants, actual X-mana emission, human Limited and other native format workflows remain explicit gaps. Follow the M5.0 roadmap only after owner review. New schemas still require shape/visibility/revision checks and actual ordinary-deck UI evidence; do not rebuild existing foundations or promote unavailable native rows from enum presence alone.
