# M3.7 security validation

This document records private account/lobby validation, not an independent security audit or internet deployment approval. Existing [LAN protections](M35NetworkSecurity.md), [bounded serialization correction](M271RootCauseEvidence.md), native player-specific projections and uncertain-action rules remain required.

## Boundaries under test

* Private enrollment requires an expiring one-use operator-issued grant. Passwords use ASP.NET Core Identity; tickets use the framework bearer handler and protected keys.
* Account authentication alone cannot list or open another lobby or read an unjoined native game. Display-name equality is not seat authorization.
* Account session ID, security stamp, expiry and engine generation supplement protected-ticket validation. Replacement/sign-out revoke old sessions and cancel their streaming source.
* Expected lobby revisions and per-account command IDs reject stale or conflicting duplicate mutations. Known receipts never resend native work; interrupted work stays uncertain.
* Exact TLS pin/hostname/validity, Host/Origin/query/body checks, operator route aliases, concurrency/rate/SSE limits and local native listeners remain in force.
* Remembered tickets are Windows-protected backend files; renderer storage receives no password, bearer, enrollment grant or lobby invite.

Unit tests cover Identity normalization/password rejection/hash/lockout persistence, same-generation session continuity, new-generation loss semantics, replacement and forged session IDs, private directory/deck projections, expired invitations, duplicate receipts (including pending/failed bounds across engine restart), guest/account admission separation, native-session bounds and return-to-lobby gates. The executed suite has **186 passing .NET tests**, alongside **138 frontend tests / 16 native check programs**.

The final packaged Modern run passes actual TLS/authentication negatives: incorrect and unknown credentials, used/expired enrollment grants (including an actual 5.5-second expiry wait), unauthorized lobby/native reads, equal display names with different identities, tampered framework tickets, account GUID used as a credential, explicit replacement with old-ticket rejection, sign-out revocation and invalidated pre-restart invitations. Known invitation-rotation duplicates return the original receipt without changing the revision; different contents under that ID are rejected. A fresh valid persistent-lobby invitation cannot enter through the legacy guest join route, and no membership is added. No stolen-valid-bearer or hostile same-Windows-user protection is inferred from these tests.

## Remaining limits

The source is a bounded single-server private alpha. Same-Windows-user compromise, malicious local native remoting access, administrators, disk/profile theft with Windows-user compromise and upstream races are not solved by loopback or private ACLs. The registry contains password hashes and private native/deck metadata behind those ACLs; it is not a public backup or screenshot artifact. Data Protection keys and certificate private material require the same protection.

Password reset, MFA, public registration, certificate operations/revocation at internet scale, multi-server coordination and external provider authentication are unavailable. The separate-Windows-machine/Private-firewall gameplay gate remains open. No network profile was changed, Public firewall rule created, port forwarded or public service deployed.
