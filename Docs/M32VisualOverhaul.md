# M3.2 — Battlefield and presentation

The playing surface now occupies the window. A compact phase/active-player/priority bar replaces the large dashboard heading; the hand remains along the bottom and an independently scrolling rail contains the current native decision, inspection, stack, combat and log. Match management and diagnostics remain accessible through their menus. Collection, deckbuilding and event navigation retain Angular.

The layout borrows concepts such as clear zones, direct inspection and shared multiplayer space from the [earlier MTGO/HEX research](BattlefieldUXResearch.md). Graphics, geometric illustrations and CSS playmat themes are original. No proprietary client assets or source were imported.

Reusable `GameCard`, `CardArtwork`, `CardInspection` and `BattlefieldZones` components cover visible cards, native counters/statistics, tap indicators, attachments, command objects, targets and public zones. Draft and Sealed reuse artwork and inspection; the collection uses the same artwork primitive. Native stack views supply inspection metadata without guessing ownership from a card name. Missing metadata produces a placeholder or an explicit absence, never an inferred rule.

The native bridge adds only whitelisted, player-visible presentation fields: canonical catalog printing, colors, loyalty, defense, token and face flags. Exact printing IDs use the catalog's lowercase set code and retain the collector number. Existing deck IDs and event instance UUIDs are unchanged. The .NET boundary rejects hidden artwork identities and inspection data. Live phased-out metadata is not certified; missing fields remain absent/default.

All existing decisions stay manual. The new **Hold priority after this play** checkbox accompanies an offered native priority UUID action using XMage's existing `HOLD_PRIORITY`/`UNHOLD_PRIORITY` interface, before the native response. It is a one-play preference, reset for a new decision. It does not offer extra actions, bypass mana or change the engine's rules. Stale/foreign/unoffered responses remain rejected and uncertain submissions are never retried automatically.

Presentation feedback uses accepted snapshots immediately. Short opacity/stat/tap feedback and bounded inert motion ghosts run afterward. Ghosts have no action attributes, focus, pointer events or authority. A new native object ID is not matched to an old one by name; some cast/zone transitions therefore have entry feedback rather than a continuous flight. Stack removal is described as leaving the stack, not proof of resolution. Low effects, speed controls, animation disable and OS reduced motion are supported.

See [layouts](M32BattlefieldLayouts.md), [artwork findings](M32CardArtwork.md), [playmats](M32PlaymatCustomization.md) and [executed validation](M32VisualValidation.md). This milestone changes presentation, not the format/card certification boundary. Remote humans and existing unsupported native dialogs remain unavailable.
