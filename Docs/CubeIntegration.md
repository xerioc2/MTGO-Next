# Native Cube Draft

Cube Draft reuses the same owned native draft, construction and tournament pipeline as Booster Draft. The offered configuration uses the installed **Cube Tutor 360 Pauper** definition and native **Booster Draft Swiss (Cube)** tournament type. Available client pod sizes are four/eight; [validation](DraftValidation.md) records which combinations actually completed.

The public installed metadata advertises 23 Cube names. Listing a name is not playable-client certification. Other definitions, including installed Vintage/Legacy lists, remain unavailable through this slice. This client makes no claim to contain a current official MTGO Cube list or to connect to official servers.

## Verified construction

`LimitedOptions.setDraftCubeName` selects an installed definition. `CubeFactory` resolves its registered class, and native `DraftCube.createBooster` selects/creates the cards using the engine's card repository. The selected source definition declares 360 card identities. Its undated display name and separately inspected source revision must not be presented as a verified binary Git revision or current paper list.

Native three-pack construction uses 15-card boosters. The initial direct-SDK four-seat probe completed 45 explicit human picks and received its own 45-card construction pool; it was deliberately closed without claiming match/event completion. Exact packaged-event counts and card-availability limitations belong in [DraftValidation](DraftValidation.md).

The native general `DraftCube` implementation can refill its remaining-card list after exhaustion and can warn/skip missing card identities. MTGO Next does not replace these policies with local random generation, paper-collation promises or a blanket singleton guarantee. Test the selected definition and pod size independently. Native printing metadata, rather than Cube-name guesses, determines each received card's identity.

Sources: [Cube tournament type](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Tournament.BoosterDraft/src/mage/tournament/BoosterDraftSwissCubeTournamentType.java), [CubeFactory](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/draft/CubeFactory.java), [DraftCube](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/game/draft/DraftCube.java), [selected definition](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server.Plugins/Mage.Tournament.BoosterDraft/src/mage/tournament/cubes/CubeTutor360Pauper.java).

## Ownership and basic lands

Only the current authorized booster and human picks reach the browser. AI picks/constructed decks stay in XMage. Construction uses the actual drafted printing groups. Added basics use native M10 printings as a separate permitted-basic source; that does not make Cube packs M10 boosters. Basic additions remain separate from original drafted copies, including when printing identities match. The engine validates the resulting Limited deck.

## Custom Cube extension point

The installed API exposes `Cube From Deck (your custom cube)` and `LimitedOptions.setCubeFromDeck(Deck)`. No upload or custom-Cube menu is enabled. A later extension should resolve a bounded, explicit list of supported native printings, validate quantities and intended native duplicate/exhaustion behavior, construct a native `Deck`, and pass it through the same factory/options. Do not accept class names, serialized engine objects, arbitrary paths or executable definitions from the UI. Verify registration, actual packs, native AI picks, construction and a complete event before promoting another configuration.

Preserve existing Sealed, constructed, Commander, ownership, serialization and recovery functionality. This feature does not authorize a renderer rewrite or public matchmaking. After Draft/Cube, prioritize artwork caching/attribution, playmats, compact battlefield and Commander layouts, card movement/inspection, adjustable panels and reduced-motion/performance options.
