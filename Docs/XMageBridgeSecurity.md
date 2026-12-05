# Local XMage bridge security model

M2.2 supersedes the earlier unauthenticated-.NET development limitation below: [current full-chain audit](M22TransportSecurity.md), [desktop security design](DesktopSecurityDesign.md) and [lifecycle](XMageSessionLifecycle.md). Every application API route now authenticates requests; native anonymous/pre-authentication deserialization remains a high-risk upstream limitation. Historical M2.1 statements below describe that milestone's boundary.

M2.7.1 corrects a demonstrated transport loss caused by counting the JVM serialization resource budget across an entire reused remoting stream. The optional server and bridge register a public serialization manager that keeps the same wire format, class policy, depth 128, 200,000-reference/array and 16 MiB byte limits, evaluated at verified message boundaries. Native handle-cache cleanup is required; unknown streams, missing policies, unsupported filter factories and concurrent reads fail closed. Relative accounting is conservative and can charge unobserved trailing work to the next message. Compressed-view and other deserialization retain their global policy. Identical oversized single-message fixtures remain rejected. This is resource accounting, not a gadget sandbox, a new class allowlist or a universal byte cap on filter-unobserved values such as raw strings. Native anonymous remoting remains local-only and unsuitable for untrusted peers. [Evidence and limitations](M271RootCauseEvidence.md) distinguish this observed fix from the optional diagnostic source overlay.

M2.1 authenticates the Java HTTP boundary. Angular continues to use the existing .NET application; it never receives the bridge credential or calls Java directly. This is a local development integration, not a hostile-machine sandbox or a production multiplayer deployment.

## Per-launch credential

`RunBridge.ps1` generates 32 random bytes with the OS-backed .NET cryptographic RNG, encodes them as a 43-character base64url token and generates a separate public session UUID. A named Windows mutex prevents a second launcher from rotating a running session's credential. An occupied-port check also fails before credential creation. The mutex is acquired before compilation or credential mutation.

The launcher first creates `.local/xmage-private` and applies an access-only DACL granting the current Windows user full control without inherited permissions. It refuses a reparse-point directory. Only after setting that DACL does it write `credentials.json`. The file inherits that restricted ACL. The token is passed to the child JVM through its environment, **not command-line arguments**. Neither bootstrap JSON nor the token is printed. Startup fails if the credential is absent or malformed; there is no anonymous HTTP fallback.

.NET loads the ignored bootstrap file for each bridge request and constructs a new Authorization header. It checks that returned snapshots belong to that credential's public session. It never serializes the credential into an API response, forwards a browser-supplied header, or uses a permanent application secret. The launcher deletes its credential on orderly exit and clears its environment variables. A force-killed launcher can leave a stale file; the next successful exclusive launch replaces it after confirming no listener owns the port. Do not copy this file into source control, support reports or deployment artifacts.

Only the current credential works after rotation. Current session IDs in public DTOs are correlation identifiers, not authentication secrets. The implementation does not rely on keeping card IDs, usernames or public session IDs secret.

## Endpoint policy

All Java routes, including reads and shutdown, use the same guard:

| Surface | Policy |
| --- | --- |
| Listener | `127.0.0.1:5280`; loopback peer required |
| All endpoints | Exactly one `Authorization: Bearer ...`; constant-time token comparison |
| Browser requests | Any Origin header rejected, including localhost origins; no CORS grants |
| Host/query | Exact `127.0.0.1:5280` Host; no query strings |
| Routing | Exact `/state`, `/events`, `/commands`, `/shutdown`; no prefix aliases |
| Methods | GET reads, POST mutations; JSON mutation media type |
| Commands | 8,192-byte maximum, exact known fields, normalized DTO-only output |
| HTTP resources | 32 connections through JDK 21's verified `jdk.httpserver.maxConnections`, 12 executor threads, 8 SSE permits, one-slot queues |
| Time limits | 10-second request limit, 30-second response lifetime (SSE reconnects read-only), five-second .NET read/command timeout |
| Engine uncertainty | 15-second pending-confirmation watchdog; unknown outcome disables the ticket, without retry |
| Logs/receipts | 80 log entries; 256 receipts; bounded recent callback deduplication |

The guard rejects unauthenticated reads as well as writes. Incorrect or missing credentials return 401, prohibited Origin/Host requests 403, unsupported methods/media types 405/415, unknown paths 404, oversized bodies 413 and invalid schemas 400. Detailed parser exceptions and submitted values are not echoed. Responses are newly constructed scalar/array projections, never arbitrary Java objects or Java serialization.

The .NET `/api/xmage` boundary also rejects unexpected Host headers, foreign browser origins and `Sec-Fetch-Site: cross-site`, including reads. Mutations retain the existing JSON/origin requirements and now have an 8 KiB request-body limit. Mock routes preserve their established behavior. The backend creates bridge headers itself and does not relay arbitrary browser engine commands.

## Ownership and hidden information

The credential permits access to one bridge process; the protocol independently binds commands to one game, viewer player, current revision and current decision. Java and .NET both enforce ownership. Native game views must match the peer's game/player context. The test opponent cannot publish viewer choices; a misplaced ability-picker handler discovered in M2 was corrected.

The bridge exports only the viewer's own hand and selected public zones. Opponent hand/library objects never enter JSON; only counts do. Face-down/hide-info identities are redacted, including stack labels. Only the viewer's own game-chat `GAME` messages enter the public log. The harness's private views, questions and unsupported ability choices are not projected. Card names of public discards may appear normally. .NET rejects forbidden hand/library projections before forwarding them.

## Threat limits and deployment restrictions

The token/ACL boundary protects against unintended browser requests and processes that cannot read the current user's protected files/environment. **It does not isolate a malicious process running as that same Windows user or an administrator.** Such a process may read or control the application. The main .NET application remains an unauthenticated loopback development API; this milestone does not turn it into an authenticated desktop-account service.

The separate upstream XMage remoting listeners remain local, anonymous development listeners on 17181/17182. Bridge authentication does not authenticate or sandbox that Java-serialization protocol, and does not establish that upstream username/session takeover or deserialization attacks are prevented. No dependency vulnerability audit, remote-peer threat certification, TLS, firewall/user isolation or packaged-runtime signing was performed. Do not expose these services on a shared/untrusted machine or network. Before that use, isolate/authenticate the upstream server and authenticate the desktop-to-.NET boundary as well as the bridge, using verified native capabilities or process/network isolation.

Windows ACL setup is implemented and tested. There is no cross-platform launcher/credential-permission implementation yet. This work intentionally avoids permanent accounts, external identity services, certificate infrastructure and official MTGO services.

## Executed negative tests

`hardening-smoke.mjs` checks missing/wrong credentials on all four Java endpoints; independently checks wrong player/session/decision/version at Java and .NET; checks stale revisions, wrong game, missing context, invented choices, Origin, raw Host spoofing, body size and absence of the token in public payloads. It verifies read-only SSE re-subscription does not advance the game. These are live HTTP tests against the running real-engine session, not fabricated gameplay.

`lifecycle-smoke.mjs` verifies authenticated shutdown, process exit, credential deletion, .NET 503 and unchanged mock state/collection/deck availability. `ProtocolChecks.java` covers correlation, token matching, inactive decisions and timeout semantics with synthetic transport contexts; it is explicitly a unit check. Browser validation also proves view recovery does not send a POST. Tests never emit the credential, and checked-in evidence contains only public identifiers/results.
