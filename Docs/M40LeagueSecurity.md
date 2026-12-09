# M4.0 private league security

Leagues reuse M3.7 framework authentication, protected remembered sessions, stable account IDs and the private TLS gateway. LAN remains explicit opt-in; all native remoting, databases, bridges and operator control stay local. No firewall change, public hosting or official MTGO connection is introduced.

League directory/details require organizer or admitted member identity. Invitations are random, hashed for lookup, expiring, and shown only to the organizer. Membership does not grant organizer powers or another native seat. Courses bind the authenticated account and a locally resolved saved-deck revision. Queue, ready, decline, open-match and drop operations cannot name a substitute player. Guest routes and ordinary lobby controls cannot mutate league-owned tables.

Both native peers must supply a consistent authoritative result, and both course bindings must still be active and below five matches. A unique result key is retained across tournaments and leagues, including voided history. Exact command receipts and expected revisions prevent duplicate starts or conflicting stale edits. Replaced/expired sessions cannot release queued reads or execute queued league mutations. Network loss is not a loss, an uncertain action is not replayed, and an administrator cannot submit a winner.

Private deck copies remain inside the restricted registry. Other players receive no opponent list, saved-deck identity/revision, private error, hidden hand or engine object through league/profile APIs. Native player state continues through the owned-seat projection. League tables disable native spectators in this increment; M3.9 event-scoped public-only watcher controls remain separate. Profile privacy does not pretend to erase already observed standings.

## Anti-abuse foundations

- Self-matching is rejected; one active course belongs to each account, and existing account-session replacement prevents concurrent credentials claiming one identity.
- Default course matchmaking avoids rematches. Explicit small-population rematches cannot produce an undefeated trophy for that course. Trophy eligibility requires five distinct accounts.
- Duplicate/conflicting/finalized-course results and unauthorized administrative corrections are rejected. Trophy uniqueness and native provenance survive restart; voids retain their claim history.
- Repeated season account matchups, newly admitted accounts, unusually short completed matches and native concession prose are recorded as organizer review signals. These heuristics do not prove cheating, silently ban users, invent losses or change native outcomes.
- Account creation still requires host-issued enrollment grants; this is not Sybil-proof identity verification. Several colluding valid accounts can still trade wins. The initial private host has no IP/device fingerprinting, automatic fraud verdicts or public-scale abuse defense.

All privileged corrections require a reason and retain history, including trophy revocation. This Windows-hosted atomic registry is an application integrity boundary, not tamper-proof storage against the operator. Resource bounds are retained: 64 accounts, eight native human sessions per engine run, 64 league seasons, 4,096 courses per season and 16,384 league/profile mutation receipts; capacity exhaustion fails closed. Public deployment, independent security review, broader structured draw/concession certification and more sophisticated organizer review remain separate work.
