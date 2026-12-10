# M4.3 tournament formats

The 0.19.0-alpha.1 configuration enables **Standard, Pioneer, Modern, Legacy, Vintage and Pauper**, with **2–8 private account entrants**. One coordinator calls the same `ICompetitionEngine` for every format. Commander and Limited keep their existing separate workflows; neither is a heads-up constructed tournament option.

Deck import and format labels are not legality certificates. Each entrant explicitly selects a saved deck labelled for the event's format, submits its exact saved revision, receives the installed XMage validator's answer, and checks in. Locked lists stay private and are supplied to native match creation; legal manual sideboarding does not overwrite the library deck. An invalid list clears the submission and gives its owner the bounded native explanation. The UI does not discard other-format decks.

The native engine remains XMage **1.4.63-V2, build 2026-11-17**, with the existing source inspection pin `3094d3759325641498c084f912e33b2149e65143`. Binary-to-Git provenance remains unverified. Enabled formats follow the installed card/set/ban-list implementation and native effective calendar, not a promise of current official legality or every-card coverage. No rules or legal moves are inferred by the event service.

## Evidence levels

| Format | Event setup and native deck submission | M4.3 complete native BO3 | Complete tournament evidence |
|---|---|---|---|
| Standard | Passed on B: actual imported-deck submission | Not replayed | No new complete event claimed |
| Pioneer | Passed on B: actual imported-deck submission | Not replayed | No new complete event claimed |
| Modern | Passed on B, including eight check-ins / four native openings | Historical M4.2, unchanged native result boundary | Historical four-account M4.2 elimination; original archive scope retained |
| Legacy | Passed on B: actual imported-deck submission | Not replayed | No new complete event claimed |
| Vintage | Passed on B: actual imported-deck submission | Not replayed | No new complete event claimed |
| Pauper | Passed on B; played on C | **Passed: 2–0 / two natural games / two manual sideboards / 588 decisions** | Two-account elimination event completed on C; no larger Pauper event claim |

The [execution record](Validation/M43/evidence.json) gives exact artifact hashes, outcomes and failed/stopped attempts. B→C and C→final comparisons verify unchanged .NET/runtime dependencies and all 65 bridge JAR files; JAR container timestamps differ. Earlier outcomes retain their earlier archive identities. Native helper checks separately test a legal 60-basic-land list, invalid 40-card list, unknown card and closed validator allowlist. Those deterministic legality checks are not complete matches. Representative imported lists live under `Docs/Examples/Constructed`; the additional-format gameplay check uses `Docs/Examples/M41/Pauper-Red.txt` and the basic-land opponent, not a claim of metagame deck coverage.

## Limits

Swiss supports 1–3 configured rounds. Elimination fixes the bracket from actual checked-in entrants at start, retaining published seed order and byes. Best of one remains available; best of three is two native game wins. Eight human native sessions, four independent active matches, four tracked public watchers and two private watcher scopes remain bounded. Larger hosted fields are unavailable despite separate 16/32/64-entry bracket calculation tests.

Drawn/ambiguous matches require review. There is no browser score/winner ingress, disconnect win, no-show win, prize, official MTR certification, public internet hosting or clean-machine certification added by this milestone.
