# M3.6.2 gameplay experience

M3.6.2 begins after the validated **M3.6.1 checkpoint `16be7e9`**. Its portable version is **0.12.2-alpha.1**. Angular DOM, .NET, the desktop supervisor and XMage remain in place. The [earlier HEX research](BattlefieldUXResearch.md) supplies spatial/feedback references; no proprietary client assets, source or exact interface were copied.

## Table and interactions

A shared playmat replaces the separate opaque battlefield boxes. Opponents remain above the controlled player, with a bottom-anchored hand, compact player piles, native life/clocks, a phase track and a contextual action rail. Stack contents expand when present; the complete legal-action list, history, native consent lane and inspection remain accessible. The compact sidebar and player/server identity preserve application navigation and session clarity.

Hover/focus provides a separate enlarged visible-card preview. It is inert, noninteractive and contains no object/action anchors. Live card hit targets do not scale, rotate or move for decorative animation. Click pins full native inspection; explicit Select controls remain available. Current offered objects/targets retain their engine-derived highlights. Native targeting, target revision, mana, combat amounts, triggered choices and replacement prompts continue through the generalized controls.

Dragging is restricted to an owned visible hand object actually offered by an open native priority decision. The originating pointer gesture captures the exact game, session, decision, sequence and object UUID. A drop requires that same fresh offer and local drag token. Any change invalidates the gesture. The drop emits the existing Select path and structured command; it predicts neither mana affordability nor a rules outcome. Every drag has a click alternative. No gesture is buffered, replayed or created from a card name.

The local land row remains independently readable, while opponent lands can share horizontal space with other permanents. Uniform hand frames preserve long-name Select controls. Overlap brings each card forward on hover/focus without moving its location. Optional appearance grouping retains every UUID and its individual controls; counts never combine different owners/controllers, hidden cards or differing characteristics. Presentation grouping does not correlate physical identity across snapshots.

## Preferences and precision

Existing local playmats, exact-printing local artwork, sizing, panel width, motion speed and reduced motion remain available. New preferences add land/hand overlap or spread, visible-card grouping, compact/expanded zone docks, contextual/expanded action panels, recent-event visibility and optional shortcuts. Existing preferences, menu theme, decks and inventory are preserved. No unapproved artwork download/provider is enabled.

Space manually passes only at an open priority prompt; H toggles holding after an offered play; G/E inspect the controlled player's graveyard/exile; Escape closes inspection; ? opens help. Repeats, modifier combinations and typing fields do not dispatch global commands. Native desktop fullscreen remains available through its existing narrow host control.

[Native priority preferences](M362PriorityControls.md) are a separate optional engine interface. They never replace callback-supplied legal actions or run a browser auto-pass loop. Animations remain decorative, bounded and cancelable on accepted state; unlinked card/stack IDs retain M3.6.1's neutral movement observations and hidden-information boundary.

## Other formats

Commander uses distinct opponent spaces, native seat order/identities, zone docks and compact eliminated-seat strips. Native elimination and native match results remain separate concepts. Draft/Cube retain private pack-instance selection and explicit confirmation, with readable card frames, an internally scrolling pack and visible native progress. Sealed retains the manual pool/deck editor and engine validation, with a bounded pool grid and persistent construction controls. None of these layout changes supplies format rules, booster collation or human deck construction.

Executed coverage, exact artifact hashes, before/after captures and remaining limitations belong to [visual validation](M362VisualValidation.md) and [Progress](Progress.md). Automated observations do not certify Arena/HEX-level polish, human usability, every-card support or a new format tier.
