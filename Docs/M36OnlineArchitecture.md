# M3.6: Next online architecture

M3.7 now implements the private first-party account and persistent-lobby increment described in [player accounts](M37PlayerAccounts.md) and [private lobbies](M37PrivateLobbies.md). The owner's explicit request replaces the external-provider proposal for this private milestone. The OIDC/system-browser and public-service sections below remain future design, not delivered capability or deployment authorization. [Executed M3.7 validation](M37DesktopValidation.md) records the actual scope.

This is an incremental design, not an implemented account system or authorization to deploy publicly. M3.6 retains the .NET application, Angular DOM client, isolated Java bridges and XMage authority. Private LAN capability does not establish internet deployment safety.

## Identity and authentication

Use a standards-based identity provider rather than implementing passwords or cryptography in MTGO Next. Map the verified OIDC issuer/subject pair to an immutable application account ID. Display names, native XMage aliases, table seats and access tokens are separate identifiers; matching a name must never recover another seat.

The distributed desktop is a **public native client**: its bundled .NET backend cannot safely hold a shared confidential-client secret. Use authorization code with PKCE through the system browser, with state/nonce validation and a short-lived, exact loopback redirect owned by the local backend. Do not collect provider passwords in the Electron WebView. These native-client boundaries follow [RFC 8252](https://www.rfc-editor.org/rfc/rfc8252). A future server-hosted web BFF is a different deployment: confidential code flow with PKCE is appropriate there, as described by [ASP.NET's OIDC/BFF guidance](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/configure-oidc-web-authentication?view=aspnetcore-10.0).

Keep refresh/access tokens in the local .NET service's OS-protected credential storage, outside renderer storage, URLs, logs and invitations. Validate issuer, audience, signature, expiry and scopes centrally. Use short access leases and refresh-token rotation or sender constraint, with revocation on logout/compromise; provider support must be verified before choosing a mechanism. [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700) supplies the current OAuth security baseline. The current eight-hour one-use-code identity is not silently migrated into an account or claimed as an account recovery system.

## Persistent profiles, tables and invitations

Retain existing local deck/inventory/visual identities unchanged. Add server-side account profiles and explicit uploads of a player's selected deck revision. Persist lobby records with a separate schema: Account, ServerIdentity, Profile, PrivateTable, Seat, SeatLease, Invitation and NativeRuntimeBinding. Do not put Java objects or another player's deck into a lobby record/projection. Start with one transactional .NET authority and one database; a distributed scheduler is unnecessary for the first private deployment.

Invitations remain high-entropy, expiring admission capabilities. Bind them to a table, intended operation, maximum uses/seats and optional account; allow owner rotation/revocation. Account authentication alone does not grant table membership. Validate deck identity/revision and native legality separately. Each human independently submits a deck and readiness. Enforce ownership at every read/mutation, including all route aliases and reconnect paths. A private table directory may list only tables the account is authorized to see.

Begin discovery with an explicit bookmarked server address and verified server identity. Do not scan networks or expose anonymous table/player inventories. A later well-known endpoint can advertise protocol/capability versions without private membership data. Public DNS names and their trusted-certificate lifecycle need a separate transport change; the current parser deliberately accepts only private IPv4/loopback.

## Authoritative sessions and recovery

Keep one authoritative XMage session owner per game. The .NET gateway translates normalized, player-specific views and exact native decisions; client presentation does not calculate rules. Separate the long-lived Account ID from a short-lived SeatLease and the random native session/player identifiers. Reopening a profile may reattach only to the same verified account, owned seat, living service generation and native session. Revoke the previous transport lease when explicitly replacing a connection; never transfer a seat on display name or possession of a new unrelated pairing code.

Persist lifecycle states such as lobby, starting, running, finished, terminated and lost, plus native references, result metadata and command receipt status. Expected revisions/decision IDs remain mandatory. An idempotency key may report a known prior receipt; it must not automatically resend an uncertain rules action. Reconnect reads current authority. Native clocks continue unless XMage itself provides a verified pause mechanism. Gateway restart may reattach to verified living native processes. A lost engine becomes **lost**: saved snapshots, deck archives and cached Limited pools cannot recreate it. Native-peer crash restoration remains a separate unproven capability.

Human Limited events need an independently authenticated event/pool/draft context before any game exists. Add them after account/table ownership is established; do not reuse a fabricated game ID for an event decision. Tournament completion stays distinct from a match result.

## Internet deployment boundary

```mermaid
flowchart LR
 D[Angular desktop] --> L[Own local .NET API and credential store]
 L -->|Authenticated HTTPS / exact protocol| E[Public TLS edge and .NET gateway]
 E --> A[Account and private lobby store]
 E -->|Restricted private channel| J[Per-seat Java bridges]
 J --> X[Isolated XMage game authority]
```

Public ingress must terminate at the intended HTTPS edge only. Use trusted DNS certificates with monitored automated renewal, strict host/redirect policy and authenticated private hops where TLS terminates before the gateway. Do not turn off pin/hostname checks to transition from LAN; define a reviewed server-identity/rotation protocol first. Operator administration needs a separate identity/authorization boundary.

Run native authority under restricted service identities or isolated network/process namespaces. Anonymous legacy remoting/H2/bridge ports must be unreachable by clients and untrusted local workloads. Loopback alone does not protect against malicious same-host processes. Do not publish JBoss or rely on random usernames/table passwords as an authentication fix. Verify any future native authentication change against the pinned source/binaries before using it.

Add per-account/IP/bootstrap/game limits, connection/SSE quotas, admission caps and bounded payloads. Preserve manual clocks/priority and hidden-information projection. Use explicit account/session revocation, safe player naming/moderation, membership checks and audit events without secrets or whole game views. [OWASP's session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) informs transport expiry, renewal and token handling. Protect server key stores with restrictive permissions and reviewed at-rest encryption; [ASP.NET Data Protection guidance](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/configuration/overview?view=aspnetcore-10.0) does not remove the need to secure the key-ring directory.

## Practical next-milestone sequence

| Increment | Concrete delivery gate |
| --- | --- |
| 1. Two Windows environments | AI installs the exact portable artifact in two independent Windows OS instances; real Private firewall allowance/removal; full human match, response, interruption and shutdown. No owner debugging. |
| 2. Private persistent lobby | Stable server/account/profile schema and database migrations; backward-compatible local decks; account-owned private invitations/readiness; reconnect to a living native seat; revoke/expiry tests. Keep ingress private. |
| 3. Browser authentication | One reviewed OIDC provider, system-browser PKCE, protected token storage, issuer/audience/nonce/redirect/revocation tests and no desktop shared secret. No public rollout yet. |
| 4. Hosted isolated authority | Restricted service/native network isolation, certificate lifecycle, resource budgets, dependency/license review, safe logs, signed packaging and recovery/lost-game semantics verified independently. |
| 5. Controlled internet pilot | Explicit owner deployment authorization and independent security review, limited invited accounts, observable rate/abuse controls and genuine remote Windows gameplay. |

Backups preserve accounts/profiles/lobbies and native result history, not an illusion of restorable engine memory. Record exact component/protocol pins, limits and maintenance procedures. Later beta can add release endurance, multi-server scheduling and competitive events after these functional gates. No cloud service, public account endpoint, router forwarding or internet-accessible infrastructure was created in M3.6.
