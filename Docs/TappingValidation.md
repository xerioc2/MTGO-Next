# Traditional whole-card tapping

The 0.19.1-alpha.1 correction renders battlefield permanents as portrait cards and rotates the **entire frame clockwise 90 degrees** when XMage's normalized `tapped` field is true. Untapped returns to zero degrees. Attacking, vigilance rules text, costs and user clicks never set or predict this value in Angular.

The transform lasts **180 ms**. System reduced motion and the existing motion-off preference apply the final authoritative pose immediately. Accepted snapshots and decisions are never queued behind an animation. A fixed per-card slot reserves the complete rotation diagonal, including intermediate corners, with the Select button outside the rotating face. Browser hit testing follows the actual transformed inspection face. Existing inspection names stay unchanged; a separate referenced, visually hidden state description announces tapped/untapped battlefield state.

Compact lands and attached permanents now retain portrait artwork instead of a horizontal text strip. The old 83 px land-row cap is removed: complete land and creature lanes share available width and scroll independently of gameplay controls. A pose change no longer changes appearance-group order. Every native UUID retains its own card and controls. Native attachment IDs still associate Equipment/Auras with their host, while each attachment retains its own independent tapped state. Counter badges remain within the rotating card. No attachment, card identity, hidden-zone or rules contract changed.

## Focused native evidence

Candidate B completes a bounded native scenario in **119 legal UI submissions / 48 card clicks**. The existing Java bridge and .NET API supply actual snapshots to the packaged Angular controls. An external QA-only classpath overlay supplies a native Freeform Unlimited deck and native custom starting-hand options; it neither seeds a battlefield nor mutates tapped flags or outcomes. It is outside the production bridge source list and is not included in the portable runtime. Opponent QA callbacks remain outside normal Player Mode.

| Witness | Actual XMage state | Rendered matrix |
|---|---|---|
| Plains produces mana | Same native ID becomes tapped, sequence 304 | `matrix(0, 1, -1, 0, 0, 0)` |
| Raging Goblin attacks | Native combat attacker and tapped, sequence 402 | 90° clockwise |
| Next owned untap step | Same Plains and Goblin IDs untapped, sequence 544 | `matrix(1, 0, 0, 1, 0, 0)` |
| Serra Angel attacks | Native combat attacker, remains untapped, sequence 567 | Upright |
| Icy Manipulator activated | Native tap cost taps Icy, sequence 585 | 90° clockwise |
| Icy's ability resolves on Serra Angel | Native Angel becomes tapped despite vigilance, sequence 591 | 90° clockwise |

The scenario stops while an actual native decision remains open; no full match, tournament, league course or fabricated result is involved. Native UI transport for this purpose is the documented external HTTP-forwarding/authoritative-DTO polling shim from the existing native harness, rather than production SSE. Production authentication, origin restrictions, serialization limits and Player Mode were not relaxed.

The initial pilot verified land tapping but its QA strategy repeatedly offered white pool mana for a red cost. That pilot was explicitly stopped; its failed record is retained. The corrected driver selects only currently offered native color/source actions, and the passing scenario provides all seven witnesses above. This was a test strategy correction, not an application rules change.

## Visual and interaction evidence

Deterministic fixtures are explicitly synthetic and never count as native outcomes. They compare the previous 0.19.0 portable against the corrected package and exercise:

- Portrait untapped lands; whole-card 90° clockwise pose; an intermediate animation sample; 180 ms transition; unchanged slot bounds; upright return.
- Attacking untapped Serra Angel beside a tapped Goblin, two independently upright attachments and counter badges.
- Exact-ID rotated mouse/keyboard inspection, stable grouping and overlapping lands, full-frame scroll/clipping bounds and pointer hits in a **four-seat / 66-permanent** layout.
- System reduced motion and the existing explicit motion-off setting; no game POSTs.
- The existing synthetic broadcast regression, unchanged: all eight complete permanent frames and thirteen hand cards, inspection, scoreboard keyboard interaction and reduced motion. Rotation footprints initially wrapped one frame below the first row. The public battlefield pane was widened to **2:1** relative to the private hand pane so the original assertion passes; no existing assertion was weakened.

An automatic approval review rejected a proposed relaxation of that capture assertion. The proposed test edit was not executed. The implementation instead preserves the test and provides enough layout space for complete card frames.

## Build, preservation and scope

Validation includes the full frontend suite, unchanged .NET regression suite, production builds, packaged visual/native scenarios, ordinary portable startup/shutdown and read-only saved-data preservation. Exact artifact hashes, images, failed attempts and final results are recorded in `Docs/Validation/Tapping/evidence.json` and `Docs/Progress.md`.

Final D passes **212 frontend / 286 .NET tests**, the strengthened synthetic layout test and the unchanged capture test. Its ordinary no-QA/no-debug launch uses bundled runtimes with developer tools removed from PATH and closes all five loopback services normally. Owner preservation retains three exact deck records and 58 inventory rows. Native-tested B and final D compare equal across all .NET/runtime dependencies and all 65 bridge JAR files; JAR container timestamps differ. Native witnesses remain attributed to B, while final D owns the final visual/startup proof. The final archive SHA-256 is `06eb25c351b0f5aa0ee82c2d763d9c0975dfab4b6ed5198388f704da31b1b32c`.

The normal application uses the original pinned engine/bridge, manual priority, authentication and recovery boundaries. Only the physical presentation, layout and accessibility description changed. Original placeholders/authorized local artwork remain; remote artwork is not enabled. No full event or endurance validation is required for this correction. Dense synthetic layout and timing observations are automated evidence, not human usability or every-card certification.
