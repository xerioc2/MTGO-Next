# M4.0 trophies, records and privacy

A permanent account-linked cosmetic trophy is created at most once for a completed five-match course with **five authoritative wins, no losses, and five distinct opponent accounts**. The containing league provides stable league/season/format identity; the trophy stores its course/account, award time and all five unique native result keys. A duplicate native refresh or completed command cannot award a second trophy. Rematch courses, 3–2/4–1 courses, drops, expiration, corrected histories and partial courses do not qualify.

The UI receives trophy projections only. There is no award endpoint, client winner claim, entry fee, redeemable value, prize or payment system. These are community achievements, not official MTGO trophies or account assets.

## Profiles and standings

My player profile displays owned active/previous courses, format records, recent accepted matches and a trophy cabinet. Members may view another account only within a shared private league. Default profile details are shared with those members; Only me hides the optional profile endpoint's course/history/trophy/preference detail from others. Member names, league results/standings and the league's own awarded/revoked trophy list remain visible inside that private competition. Profile privacy is not an option to conceal competition awards or erase already observed results. Private lists, saved opponent deck IDs/revisions, validation errors, credentials and native player command contexts are never profile data. The first preference control is Modern; broader preference editing is a future UI refinement.

Each league season ranks by non-revoked trophy count, then accepted match wins, then fewer match losses, then stable account order. Complete course count is shown separately. This simple community policy is **not an official MTGO rating or MTR tiebreak system**. Format records are computed from accepted results; draw counters remain zero because the structured native draw-ingress contract is not certified. Draws/ambiguous scores wait for review, never become losses.

## Corrections

Only the league organizer can void a match with explicit confirmation and a reason. Known native resources must first be acknowledged closed/finished/lost; metadata cannot terminate an active game. The native result, account/course bindings, original award and audit remain. Active courses regain an unplayed slot. A previously completed affected course becomes terminal corrected history; dependent trophies are retained with revocation time/reason and excluded from standings. The system does not insert a replacement winner or silently rewrite a later course. A new course or remaining active slot must be played through XMage.

This is a bounded, auditable correction policy, not arbitrary historical editing or a general appeals system. Revoked cosmetic awards remain visible as revoked. Audit history is append-only through application operations, but a malicious Windows host with file/process control remains outside that integrity guarantee.
