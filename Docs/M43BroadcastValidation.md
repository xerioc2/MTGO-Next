# M4.3 broadcaster integration and validation

The dashboard's **Broadcast this match** sends only the current event and public pairing UUID to the owned desktop IPC. The main process validates both UUIDs and the sender, checks the existing explicit broadcaster role before issuing a window capability, and uses the same event-scoped read-only cookie. The capture window retains no player preload, Node access, browser developer tools or arbitrary navigation/API authority. An organizer role still grants no private view.

Opening a selected pairing or changing a pairing fragment in an existing capture window invokes the existing structured `broadcast/control` operation. The entry point explicitly recognizes the original event-only fragment and the validated optional pairing suffix, selecting `BroadcastScreen`. The Angular surface clears the old frame, hand, hover and inspector synchronously before opening. Version guards ignore old view responses and late failed selection responses. An invalid fragment cannot create a native request. Changing matches retires the former private scope on the server; current game-specific application consent and actual native watched-hand consent must be obtained again.

M4.2 protections remain unchanged: player-specific consent; exact native visible IDs/printings; account-session/game/role checks; bounded monotonic delay buffers; no private persistence; one-second display lease; immediate synchronous viewer retirement before role-revocation acknowledgment; expiry/sign-out/gateway loss cleanup; fail-closed native view loss; and no gameplay, consent or administration through capture cookies. Delayed capture match/round/score metadata comes from its authorized frame. The ordinary event desk remains live and is not certified spoiler-proof.

## Focused checks

Component tests cover dashboard-selected initial preparation, existing-window fragment switching, synchronous private inspection clearing, stale view/selection responses, persistent opening errors, revoked access and short display leases. Existing backend tests exercise capture route/epoch/event bounds, hidden projections, delay, immediate role revoke/regrant and independent watcher ownership. Native `BroadcastChecks` and `ObserverChecks` retain private/public projection traps.

Packaged C/D attempts exposed an entry-point integration error: the original event-only bootstrap expression selected the ordinary root for a pairing suffix. The restricted cookie continued to deny player access, and no game decisions or results were submitted. Candidate E corrects the bootstrap with a narrow tested route helper; six regressions cover valid event/pair URLs, malformed IDs, extra fields, duplicate scope and URL payloads. The packaged driver now asserts the isolated root before proceeding. Its readiness checks also distinguish creation of a watcher from the first normal native game update. Stopped attempts remain in the evidence; they are not counted as privacy acceptance.

Further focused attempts retain a rejected dashboard GET (503) and a fast-loop button-readiness timeout with read throttling (429). The external harness adds bounded backoff for those GETs and paces accepted decisions. It may resynchronize a timed-out UI input only after both POST counts and two frontend trace observations establish that no submission occurred; a delayed/observed submission or repeated readiness loss stops the run. No production limiter, native timeout, disabled control, authorization boundary or uncertain-action rule is relaxed.

Portable checks use independent playing accounts, an explicitly granted broadcaster and ordinary spectator. Required evidence records direct pairing selection, actual native consent, delayed hands, read-only request denials, inspection purge and feature switching. A separate targeted role-rotation check may be selected without completing a match. Synthetic capture layout checks remain visual evidence only; historical M4.2 native evidence retains its original artifact hashes.

Custom overlays, replay packages, multiple independently demonstrated private broadcasters, additional delay-value certification and public deployment remain future work. A recording cannot be erased by access revocation; revocation prevents future authorized live projection and clears this application's displayed private context.

## Executed native acceptance

Candidate **E**, SHA-256 `4d3c3c2722b719b25699a63efce5d78fb78550fea68521465fb21d275d6fc6c5`, passed the focused four-player/two-match check with separate broadcaster and ordinary spectator. It used **19 legal UI decisions**, no complete-event result and **zero read backoffs, ignored inputs or readiness resynchronizations** in the passing invocation.

- Dashboard pairing opened the isolated root and an owned native watcher.
- Actual native permission plus current per-player application consent produced **0→1→2 hands / 11 rendered cards**. Both consent actions left the corresponding native rules decision unanswered.
- Server-held frame age measured **5,058 ms** for the configured five-second delay. The 1684×993 capture retained complete card frames without document overflow, a real stack object and a keyboard scoreboard toggle (43 ms input-to-DOM sample).
- The actual capture cookie received backend denials for gameplay, event administration and player-consent routes.
- Player revocation purged hands and pinned inspection. A direct dashboard click switched the existing capture window to the other native pairing, created fresh private scope with no inherited grants, and displayed no old hand cards.
- Organizer viewer-role revocation denied further authorized access. The existing focused backend revoke/regrant race regression remains passing; this run does not claim another separately observed native regrant flow.

The [whitelisted record and captures](Validation/M43/evidence.json) retain earlier failed/stopped attempts separately. No old native outcome is relabeled as a result on E, and synthetic organizer fixtures remain presentation evidence only.
