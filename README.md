# MTGO Next

*Can AI build a better Magic client? MTGO Next is an experiment to find out.*

MTGO Next is an independent, community-inspired effort to build a modern, downloadable **Magic: The Gathering** client using existing open-source technology. The owner supplies prompts and direction; AI performs the software engineering.

The current local Windows alpha is **0.22.0-alpha.1**. It adds [deck-import review, native legality preflight and manual-decision clarity](Docs/M51SupportedDeckPlayability.md), retaining Natural + Grouped placement, adaptive multiplayer battlefields, physical player piles, original offline playmats and authorized local artwork management. [M5.1 portable screenshots](Docs/Validation/M51/Gallery.html) · [Preserved M4.9 implementation](Docs/M49NaturalTabletopAndVisualIdentity.md) · [M4.9 gallery](Docs/Validation/M49/Gallery.html). The portable is a local artifact; no public binary release has been uploaded. M5.1 stops for owner review before M5.2.

**M4.9 / 0.21.0-alpha.1 / `7698d03` remains the preserved approved baseline.** The approved [M5.0 audit](Docs/M50PlayerFacingFeatureAudit.md) compares MTGO, XMage, Arena and historical HEX with a [115-feature historical matrix](Docs/Validation/M50/FeatureMatrix.md), [searchable audit browser](Docs/Validation/M50/Index.html) and [prioritized roadmap](Docs/M50ImplementationRoadmap.md). [M5.1's current inventory](Docs/Validation/M51/FeatureInventory.json) adds bounded evidence without rewriting historical results or claiming every-card support.

## Why Does This Exist?

The project began with a Twitch chat discussion sparked by [**The slow decline of Magic Online**](https://x.com/MoggedC/status/2128308442091958781), an article by **Mogged (Charis Kikidis)** published December 2, 2026.

Mogged discusses Magic Online's aging client, performance problems and competitive appeal. He suggests a small team familiar with Magic might build a working alternative in roughly a month using AI, and points to XMage's existing rules engine. That prompted a further question:

**What if AI performed essentially all the software engineering?**

Mogged inspired the discussion; he is not involved with, endorsing or sponsoring MTGO Next. That timeline is inspiration, not a project deadline.

## The Challenge

**Can AI independently design, develop, debug, test, package and deliver a better modern Magic client using existing open-source technology, with human involvement limited to prompts and relaying results?**

The human owner provides objectives and prompts, relays results between AI systems, and grants required permissions. The owner does not personally write, debug or test application code.

AI agents handle research and architecture, implementation and integration, automated gameplay testing, debugging, performance analysis, packaging, validation and documentation.

## What Is MTGO Next?

The long-term goal is to preserve Magic Online's depth and precise player control while improving presentation and usability. We want a client with:

- Broad format support, competitive workflows and tournaments, with precise control over priority, mana, targets, combat and stack responses.
- Readable cards and an immersive battlefield, downloadable artwork where permitted, custom playmats, smooth animations and responsive interactions.
- Useful deckbuilding, deck import/export and collection management.
- Commander and multiplayer, alongside Draft, Sealed and Cube events.
- Reliable gameplay and session recovery, with continuing performance and stability improvements.

These are goals, not a list of completed features. The current interface is not the finished design.

## Powered by XMage

[**XMage — Magic, Another Game Engine**](https://github.com/magefree/mage) is developed and maintained by community contributors. Its open-source card implementations, rules enforcement, multiplayer infrastructure and game systems make this experiment possible without rebuilding Magic's comprehensive rules.

**MTGO Next's AI agents did not create XMage's rules engine.** The contributors' work is fundamental to this project.

Our application builds around that foundation:

| Component | Role |
| --- | --- |
| XMage | Authoritative Magic rules, legal decisions and game results |
| Java bridge | Connects the application to a separate local XMage server |
| .NET 10 | Application services, saved data and engine integration |
| Angular 21 | Navigation, collection/deck management and the battlefield interface |
| Windows desktop host (Electron) | Packages the interface, services and required runtimes into a portable app |

The interface presents player-specific state and submits choices; the engine decides what is legal. Animations never determine outcomes. See the [desktop](Docs/DesktopDelivery.md#architecture-and-security) and [Limited](Docs/LimitedArchitecture.md) architecture documentation.

XMage retains its [original license](https://github.com/magefree/mage/blob/master/LICENSE.txt) and attribution requirements. Its copyright notice and dependency notes are preserved in the repository's [third-party notices](spikes/xmage/THIRD-PARTY-NOTICES.md).

## Current Progress

The previous local Windows x64 portable was **0.19.1-alpha.1**, with authoritative whole-card tapping, independent attachments and reduced-motion support. [Tapping validation](Docs/TappingValidation.md) records its exact artifact and native evidence. M4.3 retains six constructed tournament configurations and a product cap of eight entrants; [format and organizer evidence](Docs/M43TournamentFormats.md) separates enabled configurations, bounded openings and completed matches.

The [preserved baseline Windows screenshot gallery](Docs/Validation/WindowsReview/Gallery.html) contains **40 fresh captures and 16 comparisons** with the published M4.7 Cloud audit. [The visual review](Docs/WindowsVisualReview.md) and [missing Cloud work inventory](Docs/MissingCloudWork.md) establish the current baseline. That preserved review is the approved M4.8 baseline; the current redesign and portable are documented above.

Private Modern best-of-three tournaments retain agreed live scores, feature matches and a dedicated read-only broadcast window. Each player must explicitly consent before an independent native watcher can show their hand; game/feature changes and revocation clear private scope. Server delay covers permitted hands, public game frames and capture match metadata. [M4.2 validation](Docs/M42Validation.md), [tournament contracts](Docs/M42Tournaments.md), [broadcast instructions](Docs/M42Broadcast.md) and [security](Docs/M42SecurityValidation.md) retain their exact tested scope and remaining limits.

The M4.1.1 visual stack, expandable equivalent-trigger piles, verified pending-trigger ordering, manual priority and searchable authorized history remain. [Earlier stack evidence](Docs/StackValidation.md) retains its native-versus-synthetic distinctions; trigger-specific automatic yields and durable private history remain unavailable. Automated gameplay stays in the separate QA harness.

It preserves private leagues across **Standard, Pioneer, Modern, Legacy, Vintage and Pauper**, linked seasons, locked decks, profiles, archived standings/champions and cosmetic achievements. The preceding M4.1 archive completed **Legacy 5–0 / 2–3 competitive courses and Pauper 5–0 / 0–5 casual courses**, plus native matches in the other four formats. A competitive trophy requires five distinct opponents; casual rematches grant completion badges only. Rollover, restart persistence, archived correction/trophy revocation and genuine M4.0 data migration retain their original artifact evidence. [M4.1 evidence](Docs/M41LeagueValidation.md), [architecture](Docs/M41MultiFormatLeagues.md), [season lifecycle](Docs/M41SeasonLifecycle.md) and [integrity policy](Docs/M41CompetitiveIntegrity.md) separate actual coverage from remaining gaps. This is representative deck/format evidence, not every-card or human usability certification. Existing [private tournaments and public spectators](Docs/M39TournamentValidation.md) remain available.

The presentation baseline is **0.14.0-alpha.1**, adding native-backed movement, Equipment/Aura, combat/life/stack feedback, offered-target tethers, expandable inspection and opt-in original sound on top of the private account/lobby foundation. [M3.8 native desktop validation](Docs/M38DesktopValidation.md) records a complete Modern match, all 15 zone purposes, focused four-account gameplay and nine packaged regressions on its exact archive. It retains the shared playmat, bottom hand, card magnifier, native-offer drag/click controls, configurable layout, shortcuts and explicit native priority profiles/yields. It preserves per-player zone viewers, native attachments and owner/controller inspection. [M3.7 accounts and validation](Docs/M37PlayerAccounts.md), [M3.6.2 experience](Docs/M362GameplayExperience.md) and [Progress](Docs/Progress.md) record the actual portable results. It retains explicit LAN interface/port selection, verified read-only connection diagnostics and clearer player/deck/readiness flows alongside offline XMage computers. Independent desktop profiles play through manual controls. M3.5 verified a natural four-human Commander game with **906 UI decisions, three gameplay eliminations and no concessions**; its precise card/tax coverage remains documented. **Local-only remains the default. Separate installations on one Windows OS and Linux guest probes do not establish two-Windows-machine gameplay. No second Windows test environment is available here; public hosting is unavailable. All format support remains partial**. [M3.6 scope/results](Docs/M36CrossMachineValidation.md) and [LAN readiness](Docs/M36LANReadiness.md) distinguish executed coverage and remaining gates; earlier [M3.5](Docs/M35DesktopValidation.md), [M3.4](Docs/M34MultiplayerValidation.md) and [M3.3](Docs/M33GameplayValidation.md) evidence remains preserved.

| Area | What has been demonstrated |
| --- | --- |
| Private accounts/lobbies | Host-enrolled stable identities, expiring/revocable protected sessions, named member-only lobbies, independent saved decks/readiness; two natural Modern games / 523 UI decisions with restart, reconnect, return-to-lobby and account-security checks on 0.14.0 |
| Private human multiplayer | Independent profiles/decks, opt-in private IPv4 LAN gateway, pinned TLS/fingerprint review, Modern best-of-three and natural four-human Commander evidence; exact environment and recovery limits documented |
| Constructed | Standard, Pioneer, Modern, Legacy, Vintage and Pauper workflows; native deck validation and representative match evidence |
| Commander | Native two/four-seat computer workflows plus naturally completed four-human gameplay: M3.5's 906 decisions and M3.6's 1,104-decision game each ended with three natural eliminations and no concessions. The latter includes a seat reconnect and Goblin War Strike player targeting. Per-artifact casting/tax/target coverage is explicit; every commander/card is not certified. |
| Sealed | Completed M10 Swiss events with two/four entrants and M15 Swiss with two entrants; native pools and manual deckbuilding |
| Booster Draft | Completed eight-seat M10 Swiss and four-seat M10 Elimination events, from manual picks through final results |
| Cube | A completed four-seat Swiss event using **Cube Tutor 360 Pauper** |
| Cards and decks | **94,360 searchable native printings**, persistent deckbuilding/import/export, saved filters/sorting, compact lists, exact-printing inspection and deck drag/drop; simulated inventory is separate from engine availability |
| Player Mode | Manual mulligans, cards, spells, mana, targets, priority/hold priority, combat and sideboarding; automated player strategies stay in the separate QA harness |
| Presentation | Battlefield-first DOM layout, native movement/attachment/combat/target feedback, expandable inspection, optional original sound, local image caching, custom playmats and reduced motion; [21 native packaged captures](Docs/Validation/M38/captures.json) |
| Community competition | Private Swiss/elimination configurations for six constructed formats and 2–8 accounts, locked decks, native results, standings/brackets and consent-aware read-only capture. [M4.3 evidence](Docs/M43TournamentFormats.md) distinguishes six native deck validators, eight-account concurrent openings and a completed two-account Pauper best-of-three; historical complete Modern events retain their own scope. Fields above eight are disabled; ambiguous draws remain review. Six-format private leagues retain [M4.1 evidence](Docs/M41LeagueValidation.md). |

XMage's mandatory deadlines still apply, including native draft timeout picks. Other decisions are not silently automated for the player. M3.3 adds bounded native choice search, separate hand-consent/privacy controls and explicitly manual native preferences. Different aggro, control, combo, mill, graveyard and artifact lists exercise more gameplay; Commander and Limited regressions retain distinct opening/game/event evidence tiers. Other table rows retain earlier milestone evidence.

Private human play uses **MTGO Next Server.exe** and independently authenticated **MTGO Next Multiplayer.exe** profiles. The service issues separate personal access codes; the creator shares a different private game invite. Each player imports/selects their own deck and marks ready. **MTGO Next.exe** retains offline play. [Player instructions](Docs/M34PlayerSessions.md), [architecture](Docs/M34MultiplayerArchitecture.md) and [security limits](Docs/M34SecurityModel.md) describe the controlled setup.

Major limits remain: cross-machine play, public hosting, matchmaking, human Limited events and custom cube imports are unavailable; some native decisions and format/product variants are unsupported. Separate X-mana emission and complete rollback workflows remain gaps. Artwork uses original placeholders or authorized local imports, while remote Scryfall downloads remain disabled pending a clear permission basis. Legality follows the bundled engine's rules and format data. Reconnection can recover tested sessions while the engine is still running, but stopping it loses the active game or event. The alpha is unsigned; human usability and clean Windows installation remain unvalidated.

See the [capability matrix](Docs/XMageCapabilityMatrix.md) for availability, [current validation](Docs/M34MultiplayerValidation.md) for tested configurations and [progress](Docs/Progress.md) for development history and unresolved issues.

## Getting Started

**There is currently no published GitHub release.** The alpha was generated and validated locally; those artifacts are not public downloads. Check the [Releases page](https://github.com/xerioc2/MTGO-Next/releases) for published packages.

If you have been provided a complete Windows portable ZIP separately:

1. Extract the **entire package**, keeping its folders together.
2. Open **MTGO Next.exe** and wait for **XMage ready**. No developer tools are needed to run it.
3. In **Deckbuilder**, create or import a supported deck and save it. Try an [example list](Docs/Examples/Constructed/Modern.txt) for an initial game.
4. Open **Match → Deck library and new match**, choose your deck, format and **XMage computer**, then select **Validate deck and start match**. Play using the engine-offered controls.

For Limited, use **Match → Draft / Cube** or **Play Sealed / Limited**, then choose an offered product and player count. Keep the application open while an event is active.

For source compilation, follow the [desktop build guide](Docs/DesktopDelivery.md#build-and-repeatable-validation) and [local engine setup](Docs/XMageIntegrationPlan.md).

## Roadmap

The [graphical milestone](Docs/M32VisualOverhaul.md) now provides compact multiplayer layouts, reusable inspection, custom playmats, authorized local artwork and nonblocking feedback. Native gameplay and authoritative state remain independent of presentation. Angular DOM remains the renderer.

Next priorities are broader native decision/card coverage, collection and keyboard/targeting ergonomics, additional independently validated products, and Windows release readiness. Remote artwork permission, public redistribution and publishing remain unresolved or separately authorized work. See the [roadmap](Docs/DevelopmentRoadmap.md).

## Experiment Transparency

AI operates automated tests through the packaged interface. QA choices are separate from Player Mode and the native computer opponents.

**Automated validation is not genuine human usability testing.** A passing case does not prove universal correctness, accessibility or a better experience than the official client. Failed attempts and unresolved issues remain documented.

The [experiment notes](Docs/AIExperiment.md), [validation](Docs/DraftValidation.md) and [progress record](Docs/Progress.md) explain the methods and limits.

## Credits, License and Disclaimer

- **Mogged (Charis Kikidis):** the [article](https://x.com/MoggedC/status/2128308442091958781) that inspired the Twitch discussion and this experiment.
- **XMage contributors:** the [engine and community work](https://github.com/magefree/mage) that supply the rules and game systems beneath MTGO Next.
- **Michael Blythe:** project owner, providing prompts, direction and required permissions.

Project code uses the [MIT License](https://github.com/xerioc2/MTGO-Next/blob/main/LICENSE), **Copyright (c) 2026 Michael Blythe**. XMage and other dependencies retain their original licenses, notices and attribution requirements. The bundled runtime's redistribution review remains [unfinished](Docs/DesktopDelivery.md#distribution-and-remaining-product-work).

MTGO Next is an independent, unofficial community experiment. It is not affiliated with or endorsed by Wizards of the Coast, Daybreak Game Company or XMage. It does not currently connect to official MTGO accounts, collections or tournaments.

Magic names, card artwork, symbols and trademarks belong to their respective rights holders. This project's MIT license does not grant rights to proprietary third-party content or permission to redistribute card artwork. No official card artwork is bundled in the current alpha.
