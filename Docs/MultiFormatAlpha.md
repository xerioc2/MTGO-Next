# Multi-format desktop alpha 0.4.0

This milestone broadens the existing portable Angular DOM / .NET 10 / isolated Java client. Six constructed workflows use the actual local XMage server: Standard, Pioneer, Modern, Legacy, Vintage and Pauper. The native computer uses a copy of the selected deck, validated by the same native format validator. Each remains a **partially supported format**, even after a representative complete match: this is not every-card or competitive-format certification. See the [capability matrix](XMageCapabilityMatrix.md) and [executed evidence](Validation/MultiFormat-Alpha-2026-12-05.json).

## Cards and saved decks

The build exports public card definitions directly from the pinned engine's `Sets` / `ExpansionSet` / native card factories: **94,360 printings, 32,832 implemented classes, 595 sets, zero skipped definitions**. Classes, printings and distinct card names are different counts. This export does not start a game, invent legality, connect to a public service or extract artwork. Identifiers are `xmage:<set>:<collector number>`; Oracle/MTGO IDs are not invented. Native color identity, costs, type lines, rules and available secondary faces are retained. Oracle text/face metadata are not a guarantee that all unusual layouts and decisions render perfectly.

`Build-XMageCatalog.ps1` verifies the 86 pinned jars and caches the export by exporter SHA-256 plus native archive SHA-256. `Build-Portable.ps1` includes the resulting NDJSON in the self-contained backend. A transactional SQLite import updates only engine catalog rows, keeps old referenced printings accessible, and preserves all saved decks and inventory. Unchanged pins skip import. FTS replacement is batched rather than performing an unindexed deletion for each printing.

Open **Deckbuilder** in the desktop:

1. Search the installed engine by name, color, type or set. Enable **All printings** to choose a specific set/collector identity. Inspect real rules text; artwork remains original placeholders.
2. Create a deck, add cards to mainboard or sideboard, edit quantities/name/format and save. Browser drafts survive navigation and reload when the saved revision still matches. A save conflict retains the draft. Duplicate/delete are explicit operations; deletion requires confirmation.
3. Import a `.txt` / native XMage `.dck` file or paste a plain, Arena-style or XMage-style list. Examples: `4 Lightning Bolt`, `4 Lightning Bolt (M10) 146`, `4 [M10:146] Lightning Bolt`. `Deck`, `Mainboard`, `Sideboard` and `SB:` sections are recognized. Export includes qualified printings and can be downloaded.
4. Select the saved deck and format in **Match**, choose **XMage computer**, then **Validate deck and start match**. XMage decides construction legality and reports invalid decks. Starting and temporary sideboarding do not overwrite the saved original.

Unknown names/printings are explained before import is saved. The library supports cards throughout the installed engine, rather than a starter-name allowlist. Engine availability does not imply ownership or format legality. Saved local inventory remains separate from engine availability; there is no official account connection. XML MTGO-ID lists, companion/commander deck roles and limited pools do not have complete import/setup workflows. Safety limits include 50 KB UI import text/files and a bridge submission bound of 512 printing entries / 1,000 total cards; these are client bounds, not Magic deck rules.

## General decisions

The exhaustive native registry has **10 generic handlers among 11 DIALOG methods**, plus separately handled game/match views and constructed sideboarding. The remaining `USER_REQUEST_DIALOG` has no request/approval workflow and pauses. `GAME_ERROR`, unknown dialogs, and unimplemented limited sideboarding clear actionable controls. Informational callbacks do not silently answer player decisions.

Existing generic UUID, boolean, mana, string-choice, ability-picker, scalar/vector amount and selected-target contracts remain. This milestone adds:

- `GAME_CHOOSE_PILE`: two bounded, player-authorized card groups and explicit first/second-pile boolean responses. A reusable Angular group component exposes inspection and manual group selection, including empty piles. .NET validates the group shape and hidden-card projection again.
- `GAME_PLAY_XMANA`: the verified native confirm/cancel and mana/object gestures. Its native feedback accepts boolean true to confirm. This is distinct from `GAME_GET_AMOUNT` announcing X. **A compiled handler does not establish that this separate callback was observed in gameplay**; executed evidence records that distinction.
- Engine-provided special-action controls, with native `special` string response only when the view/options expose the control.
- Native attacker/blocker option keys for category selection, retaining the existing fallback labels and native offered UUIDs.

Alternative costs, optional costs/actions, discard/sacrifice/search selections, modes, trigger ordering and replacement choices use those generic contracts when exposed by the engine. There are no card-name rules or local cost solver in Player Mode. The player sees only the current native responses; arbitrary Java objects and serialization never reach Angular. Some native variants/notifications remain incomplete, and an unsupported decision can prevent a card from being usable. There is no comprehensive per-card compatibility certification.

The pile and X-mana contracts were checked against the upstream [GamePanel](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Client/src/main/java/mage/client/game/GamePanel.java), [FeedbackPanel](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Client/src/main/java/mage/client/game/FeedbackPanel.java) and [HumanPlayer](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Player.Human/src/mage/player/human/HumanPlayer.java). The runtime was compiled/exercised separately; its Git SHA remains unknown.

## Architecture and protections

The optional adapter and immutable state/command boundary remain. The flow is Angular DOM -> authenticated same-origin .NET API -> authenticated loopback JSON bridge -> native `SessionImpl` / local XMage. Catalog metadata is separate from live decisions. Domain contracts gained a generic card group and match format, without depending on Java/native classes. The selected format is included in protected native recovery metadata; older metadata defaults to Modern.

Player Mode makes no automatic gameplay submissions. The explicit computer controls only its own seat. `multiformat-player.mjs` is an external repository QA strategy, absent from the portable runtime; it clicks offered UI controls rather than calling hidden game actions. No new multi-hour endurance run is part of this milestone.

The bounded serialization correction, owner-restricted/DPAPI recovery, idempotency/stale-decision checks, hidden-opponent filtering, HttpOnly/Strict pairing, sandboxed renderer, CSP, exact Host/Origin guards, pinned executables and orderly child cleanup are retained. Only the bridge's deck-bearing `/match` request has a larger 128 KiB bound; command routes retain their previous bounds. The .NET API still accepts deck IDs/revisions instead of browser-supplied engine objects. No official MTGO/public XMage connections are used.

## Validation and reproduction

The public evidence records the exact final archive SHA, each format's native validation/table/gameplay/full-match results, offered decision categories, representative cards, failed QA attempts, and separate lifecycle checks. All automated gameplay uses the actual extracted packaged EXE with developer-tool PATH/environment settings removed. This is AI-driven Player Mode testing, not a claim of human playtesting, untouched-VM compatibility or every-Windows-version certification.

Build with the [portable instructions](DesktopDelivery.md). Set `.local/multiformat-package.json` to an absolute extracted `executable`, ZIP `archive`, and `sha256`, then run:

```powershell
node spikes/xmage/multiformat-player.mjs
node spikes/xmage/desktop-lifecycle.mjs --multi-format
```

An optional subset is `node spikes/xmage/multiformat-player.mjs Legacy Pauper`. The harness uses a fresh isolated profile and leaves ordinary decks untouched. Each run records failures independently under `.local/multiformat-qa`; never combine separate attempts into a claimed continuous run. Native catalog export reports remain under `.local/xmage-catalog`. Runtime binaries/research source are excluded from Git.

## Remaining work

Commander requires explicit commander/companion deck roles, command-zone controls, game-type/seat setup and verified multiplayer views. Draft/Sealed/Cube require native event, pack/pick/pool, deck-construction and round workflows. The engine advertising these validators/game/tournament types does not make them playable in this client. Other constructed variants are likewise unavailable until independently implemented and tested.

Next priorities are Commander setup, more native decision/card variants (including a reproducible separate X-mana callback), clearer card-face/ability presentation, representative interactive blue/control decks, and native limited workflows. Keep precise manual priority, short feature regressions and the existing Angular renderer. Public redistribution/source obligations, code signing, clean-machine testing and human accessibility/usability acceptance remain unfinished. The local ZIP includes the existing runtime notices; Magic metadata rights and third-party dependency obligations are separate from XMage's MIT license. No push/public release is authorized or performed.
