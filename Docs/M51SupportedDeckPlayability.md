# M5.1 — Supported-deck playability and manual decisions

December 11, 2026 (America/Chicago). Continues approved M5.0 `10d3c61`; **M4.9 / 0.21.0-alpha.1 / `7698d03` remains the preserved product baseline**. The new local candidate is **0.22.0-alpha.1**. Stop for owner review after publication; M5.2 is not started.

## Player-facing changes

The deck editor now offers **Review import** and **Check with XMage**. Import review collects line-specific problems instead of stopping at the first one. It distinguishes unavailable names, unavailable supplied printings, ambiguous set-only printings, invalid quantities, conflicting roles and excluded Maybeboard entries. Unqualified names explicitly report their deterministic catalog printing. A supplied unavailable printing is never replaced with another printing. Review creates no saved deck; an import creates a new deck and preserves existing identities.

Native preflight checks an **exact saved deck ID/revision and chosen format**, without creating a table or answering a player decision. Save edits before checking. Editing or changing decks retires the displayed result; delayed results cannot attach to another deck. XMage's own validator supplies deck-size, copy, sideboard, role and format errors. Match start still validates independently. A successful check is deck legality in the installed dataset, **not every-card playability, artwork ownership, inventory ownership or current online tournament legality**.

The editor identifies the actual connected engine: **1.4.63-V2 (build: 2026-11-17 17:59)**. This is a pinned local catalog/rules distribution. Newer or unimplemented cards and printings may be absent; native format policies can also depend on the engine host's date. Catalog recognition, native legality and an executed interaction are separate evidence tiers.

Manual decisions gain a small **How this decision works** disclosure: holding priority before a play, self-response, exact mana options, target-group finish/removal, native modes/amounts and trigger ordering. Unsupported native interactions are described as unsupported rather than ordinary opponent waiting. Connection loss, an uncertain submitted action and another player's priority have distinct explanations. No explanation creates an action or changes a native response. Existing startup, lost-generation and recovery controls remain authoritative; no uncertain command is retried.

## Local text imports

| Input | Supported bounded syntax | Limits / required choice |
|---|---|---|
| MTGO/plain text | `4 Lightning Bolt`, `Sideboard` / `SB:`; explicit role headers | For a headerless main block, blank line, sideboard block, explicitly choose **MTGO: blank line before sideboard**. At most two blocks. Blank lines in explicit-header mode do not change regions. |
| Arena-style | `Deck`, `Sideboard`, `Commander`, `Companion`; `4 Lightning Bolt (M11) 146` | Exact supplied set/collector must exist. Older headerless exports can use the explicit MTGO blank-line interpretation. |
| Moxfield text | Quantity/name/printing lines, section headings, `*CMDR*`, `*COMPANION*`, `*BACKGROUND*`, recognized finish tags | Finish tags are presentation metadata, not artwork or inventory selection. No URL fetching, CSV collection import or promise to accept every custom export template. |
| Archidekt text | `1x Name`, optional printing, `[Category]`, role categories, bounded `^Label,#color^` | Non-role categories/labels are discarded with a notice. Conflicting role tags fail. Remove Maybeboard/Considering entries rather than silently adding them to play. A set without collector number fails when multiple printings match. |
| XMage text `.dck` | `NAME:`, `N [SET:collector] Name`, `SB:` | This is text interchange, not arbitrary native serialized files. Exact supplied printing IDs are preserved. |

The file picker accepts local `.txt` / text `.dck` up to 50 KB; pasted text is bounded by the editor. Backend review is limited to 100,000 characters, 2,000 lines, 1,000 printing/role entries and 100 errors. Native submission retains its separate 512-entry / 1,000-total-card limits. These are application bounds, not claims about Magic's rules. XML `.dek`, remote deck URLs, arbitrary custom templates, non-English name translation and automatic card/printing substitutions remain unavailable. MTGO sideboard placement does not infer Commander, Background or Companion roles; assign those explicitly and ask XMage to validate them.

Research: [official MTGO deck import/export](https://www.mtgo.com/getting-started/getting-started-deckbuilding), [XMage's documented headerless export example](https://github.com/magefree/mage/issues/4243), [Arena's import guide](https://mtgarena-support.wizards.com/hc/en-us/articles/360049857771-Importing-a-Deck), and [Archidekt's published text-template example](https://archidekt.com/forum/thread/6024990/1). Compatibility claims above come from our explicit test inputs, not a certification by those services. No runtime service dependency was added.

## A real ordinary-play blocker

The native deck check accepted the blue control deck, but **starting it after closing an unfinished aggro practice game failed**. The first two bounded aggro attempts recorded 55 and 57 accepted player-UI commands on earlier candidates; neither was a complete-match certification. The second candidate then returned `XMage did not create the table` for the next deck.

Pinned binary inspection identifies XMage's `CreateTableAction`: it compares the requested maximum quit ratio with `User.getMatchQuitRatio()`, reports a `Create table` notice, then rejects the request. `MatchOptions` defaults to zero. Our anonymous loopback practice setup inherited that default, so deliberately closing a practice game could bar its owner from creating the next one. This was a table-admission defect, not card illegality.

Local practice now explicitly requests the native **100% quit-ratio allowance**. Native rules, deck validation, result lineage and private human-hosting settings are unchanged. The controlled player's bounded `Create table` notice is also projected into setup errors, alongside existing Join Table/Submit deck notices. No exception text, arbitrary native object or opponent callback is exposed. Failed/uncertain starts are not retried automatically. Final repeated-start evidence is recorded in the ledger below.

The storm sample exposed another concrete blocker: the old **Match request queued** notification could persist over the first hand card's explicit action badge after the game was already playing. It now retires only when native match metadata confirms completion of the request. Unknown/pending and uncertain-outcome warnings remain visible. The fix changes notification presentation, not action targets or game state. A regression test retains those warnings; actual packaged card hits verify the original obstruction. Separate QA issues—disclosure state, an unnecessary navigation toggle, focus before a disabled button became enabled, and a catalog request missing its required Origin—are retained as harness failures rather than falsely reported card defects.

## Actual scope and evidence

The selected [deck definitions](Examples/M51/Decks.json) are historical archetype shells and casual examples, **not current metagame recommendations**: Modern red aggro, blue control/tempo, black midrange, UR ritual storm, UB mill, blue affinity artifacts, black graveyard recursion, and the existing Krenko Commander deck. The [ledger](Validation/M51/DeckLedger.json) records exact imported text/hash, resolved native printings/roles, legality result, actual native methods/prompts, command counts, bounded stopping points and any blocker. A legal list or one successful spell does not certify an entire archetype. Unobserved cards stay unobserved.

See [validation results](Validation/M51/Validation.json), [decision witnesses](Validation/M51/DecisionWitnesses.json), [known blockers](Validation/M51/Blockers.json), [current feature inventory](Validation/M51/FeatureInventory.json), and [actual portable screenshots](Validation/M51/Gallery.html). Earlier failed candidates and QA navigation/locator failures remain separately identified. No earlier M4.x or M5.0 result is relabeled as a new-artifact test.

**Executed:** 308 backend tests; 241 frontend tests in 24 files; four focused native programs (`DeckPreflightChecks`, `MatchChecks`, `ProtocolChecks`, `GeneralChoiceChecks`); production self-contained publish/package; all **1,311 runtime manifest hashes**; actual portable import/error/keyboard checks; eight bounded native deck samples; ordinary launch with developer tools removed from PATH, no QA/debug arguments, five loopback listeners and normal window-close cleanup. The existing frontend warning budget remains unchanged: the 834.90 kB initial bundle exceeds its 500 kB warning threshold.

The consolidated deck ledger contains **137 resolved catalog printings**, **732 accepted UI submissions** and **56 screenshots**, including the separate focused storm rerun. These are submissions to current native offers, not 732 independently certified successful spell resolutions. The first 789-submission cohort hit its storm action bound while the external policy repeatedly tried blue floating mana against a red cost. That sample's progress claim was insufficient. The corrected **external-only** policy tries distinct offered controls against an unchanged native cost/pool/permanent state; the focused rerun reaches native turn 9 in **93 submissions**. Original traces remain intact in [QAFindings.json](Validation/M51/QAFindings.json). No production mana solver, spending preference or automatic human choice was introduced.

Only **GAME_ASK, GAME_SELECT, GAME_TARGET and GAME_PLAY_MANA** were emitted in this cohort. Unobserved modes/amount/pile/ability/X-mana families are not certified by inclusion in a deck. Commander validates the Krenko list and demonstrates ordinary spells, Equipment, creatures and combat, but **Krenko casting from Command was not observed here**. Historical commander-cast evidence stays separate. Automated inputs/screenshots are not a human usability study.

| Format scope | Fresh M5.1 evidence | Retained limits |
|---|---|---|
| Modern | Seven selected imported decks, native legality, real offered actions and bounded state progression | No full-match, full archetype strategy or every-card certification. Most sideboard lists and uncommon decision variants remain unobserved. |
| Commander | One imported Krenko deck, missing-role rejection, two-seat bounded native play | No fresh four-seat or complete Commander game; no Krenko command cast in this cohort. |
| Standard / Pioneer / Legacy / Vintage / Pauper | Existing workflows and generic preflight implementation preserved; backend/frontend regression coverage | Prior per-format matches retain their original artifact IDs. No new M5.1 game certification for these formats. |
| Limited / private multiplayer / competitions | Existing implementations and security/persistence regression suite preserved | No new event, LAN, private-peer, four-human or full-course certification. |

**Startup qualification:** one initial ordinary launch with the existing Windows profile failed before bridge port 5280 became ready, after the native server and two native sessions had connected. A read-only copied-cache/space-path startup diagnostic succeeded; explicit ordinary relaunch also passed without source changes, profile deletion or security relaxation. **The intermittent failure's cause remains unresolved.** [FailedAttempts.json](Validation/M51/FailedAttempts.json) preserves it beside the passing [normal launch](Validation/M51/NormalLaunch.json). This alpha is not a general startup/reliability or beta release certificate. Next reliability work should capture bounded sanitized startup stages and a reproducer, not launch an unrelated endurance run.

Full leagues, tournaments, unrelated complete matches, four-seat/Limited/LAN/Linux requalification and endurance were intentionally deferred: their lifecycle/renderer/transport implementation did not change. The local practice admission fix is checked by repeated native starts after acknowledged table closure; the toast correction by actual card hits. Historical tests/artifacts remain available rather than rerun as a universal release gate.

The immutable portable locations and SHA-256 are in [Artifact.json](Validation/M51/Artifact.json). No public binary release is uploaded. The original 0.21 portable and the M4.8/M4.9/M5.0 galleries/data remain intact. Saved player decks/inventory are checked read-only; all gameplay and import experiments use isolated QA profiles. An absent normal-profile server account registry is recorded as absent, not as a tested account migration. Account authorization/persistence regressions are covered by the backend suite; no account schema changed.

```text
Executable: C:\Users\xerio\mtgo2.0\.local\M51 Portable\9ac232d4eebc\MTGO Next-win32-x64\MTGO Next.exe
Archive: C:\Users\xerio\mtgo2.0\.local\portable\20261211T233302Z-759f48\MTGO-Next-0.22.0-alpha.1-win-x64-portable.zip
Gallery: C:\Users\xerio\mtgo2.0\Docs\Validation\M51\Gallery.html
SHA-256: 9ac232d4eebc507dd4bd257888899063737ffb8f9f1150d0f194e80bb8effa1f
Archive size: 674,096,943 bytes
```

## Architecture and safety

`IEngineDeckValidationProvider.ValidateDeckAsync(format, EngineDeckEntry[], cancellationToken)` returns a normalized `DeckPreflightResult`. The owned API resolves `DeckPreflightRequest(deckId, deckRevision, format)` against saved storage and rechecks the revision after validation. It never accepts a browser-supplied engine object. The optional XMage adapter authenticates the bridge request and verifies protocol, engine generation, format and bounded result fields.

The bridge exposes authenticated loopback `POST /validate-deck`, with one native check at a time, the existing request-size bound, and exact schema/format allowlists. It loads only the bundled constructed validator plugin, calls `Deck.load` and its native `DeckValidator`, and emits bounded text. There is no deck-only validation RPC in the inspected `SessionImpl` contract, so this reuses XMage's installed native validation classes, as the existing isolated competition helper does. It starts no table and mutates no game/callback/preferences. The server independently enforces legality when joining a game.

Natural + Grouped, portrait/clockwise tapped cards, independent attachments/counters, physical Exile | Library | Graveyard, separate Command, seat layout, original playmats, authorized local media and reduced motion remain unchanged. Ten normal native query families remain implemented; no new query family is claimed from these UI explanations. External QA alone chooses inputs for tests; ordinary Player Mode never chooses human cards, mana, targets, modes, combat or priority.

## Still partial / next review priorities

Stable audit IDs **START04/05, DECK03/05, RULE01/03/04/06/07 and SOCIAL06** improve at bounded scope. Their broad parity status remains partial. The M5.0 historical inventory is immutable; the M5.1 inventory adds dated evidence, not an inflated completed-feature total.

Native `UNDO` and rollback-related actions exist, but an enum plus rollback consent is insufficient proof of a safe, reversible, offered mana-undo workflow. The view exposes rollback permission rather than an exact per-decision undo offer. No undo/turn-rewind control was added. RULE17 remains missing. Unobserved `GAME_PLAY_XMANA` variants are not certified by `GAME_GET_AMOUNT` or `GAME_PLAY_MANA` observations. Complex multiple targets, division, unusual replacement/alternative costs and uncommon query variants retain their previous per-contract limits unless the witness ledger supplies exact evidence.

After review, prioritize additional ordinary-deck reproducers for remaining decision contracts, clearer unsupported-card/printing resolution, and then the approved recognition/dense-board/accessibility work. Artwork acquisition requires a resolved authorization basis; remote artwork stays disabled. Human Limited, two-Windows private LAN evidence, peer-crash/recovery cohorts, durable competition work, secure Linux storage/packaging and later scoped release certification remain in the roadmap. No new format is promoted from a dropdown, and no broad redesign or M5.2 work is authorized here.
