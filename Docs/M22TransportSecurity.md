# M2.2 transport security audit

Scope: the existing Angular/.NET/Java/XMage development chain, December 3, 2026 (America/Chicago). No engine, frontend renderer or gameplay architecture was replaced. This is a safer local development configuration, **not a certification for hostile machines or public multiplayer**.

## Actual boundaries and process owners

All application processes run as the current Windows user; none needs elevation as part of normal use. Development tooling in the agent sandbox required scoped execution access to that user's protected files. [Executed evidence](Validation/XMage-M22-2026-12-03.json) records actual listener addresses, process roles and owner checks without command lines or secrets.

| Listener | Protocol / consumer | Authentication / remaining boundary |
| --- | --- | --- |
| `[::1]:4200` | Angular development HTTP, HMR, same-origin API proxy | Static development shell is public locally; **all** proxied API reads/writes/SSE require application authentication |
| `127.0.0.1:5274` | .NET REST/SSE | Ephemeral automation bearer or paired HttpOnly browser cookie; Host/Origin/fetch-site checks |
| `127.0.0.1:5280` | Java JSON/SSE | Separate per-launch bridge bearer, .NET consumer only; no browser Origin allowed |
| `127.0.0.1:17181` | XMage JBoss bisocket primary | Java serialization before application authorization; anonymous native users remain enabled |
| `127.0.0.1:17182` | JBoss bisocket control connection | Same upstream transport trust limitation |
| `127.0.0.1:<dynamic>` | H2 automatic mixed-mode database TCP | Additional upstream database listener; no H2 web console observed; same-user runtime files remain sensitive |

The last listener was initially found bound to `::` on an ephemeral port. This was missed by earlier checks that only inspected the expected five ports. M2.2 sets `h2.bindAddress=127.0.0.1` before database initialization and audits **every listener owned by the application JVMs**, not just known port numbers. The repeated audit found six owned TCP listeners, all loopback-only. Firewall reachability from another machine was not tested; the wildcard exposure itself was directly observed and removed. JMX management agent was checked and disabled; no explicit debug/JMX injection flags were present.

## Findings and disposition

| Finding | Severity in this deployment | Evidence / actual exploitability | Disposition |
| --- | --- | --- | --- |
| Unauthenticated .NET API allowed local state reads and commands, including mock deck mutation | High | Any local HTTP client could call the API; browser-origin restrictions alone did not authenticate a client | Resolved for supported API paths: pairing/cookie or protected automation capability required on every API route |
| Upstream anonymous-user same-host takeover path | High | Pinned `Session.connectUserHandling` permits replacing a matching host's anonymous session under its host-identification policy | Remains; registered native-user authentication or network/process isolation is required before shared/untrusted-machine use |
| Deserialization occurs before gameplay login | High potential impact | Actual `bisocket` + `serializationtype=java`; malicious local processes can reach the upstream listeners. No RCE exploit was executed or proven | Resource bounds and unsafe-functor protection added; **no class-gadget sandbox or peer authentication claim** |
| Empty default upstream administrator password | High | Pinned Main defaults to empty, MageServerImpl compares supplied password directly | Resolved by a JVM bootstrap generating an unprinted random admin secret; real blank-password login now rejected |
| H2 wildcard automatic listener | Medium exposure, potentially higher depending on upstream weaknesses/firewall | OS socket audit observed `::`; arbitrary successful database access was not tested | Resolved unnecessary network exposure through startup bind setting and repeated socket audit |
| Hidden transport retries below bridge receipts | Medium integrity risk | SessionImpl configured one attempt for callback client, but ordinary transporter invocation inherited JBoss retry defaults | Both **actual** invokers explicitly set and verify one attempt before a game starts; incompatible runtime fails closed |
| Headless clients omitted native application ping | Medium availability/integrity risk | Longer idle run expired native users while bridge retained a stale view | Native `SessionImpl.ping()` scheduled per peer; ping failure invalidates sessions; idle-plus-action test crosses the observed expiry window |
| Shutdown could wait indefinitely in remote cleanup | Medium availability risk | Native disconnect/RPC teardown can outlive HTTP shutdown | Remote cleanup limited to 4.5 seconds; owned Windows jobs close remaining child trees |
| Privileged token/session diagnostics | Medium if readable by an attacker | Native SessionImpl ping error can include its native session ID | Suppress that verbose logger in the bridge; retain sanitized lifecycle events; never log bearer/cookie/bootstrap contents |

Severity concerns the local development threat model, not an externally assigned CVSS score. Same-user malware/admin can read process memory and protected files; this milestone does not isolate those attackers. Other local users and arbitrary loopback processes are not assumed authorized merely because they can connect.

## Application authentication

The backend creates a fresh 256-bit automation capability on each successful launch. `.local/app-private/access.json` is written only after applying a current-user-only DACL; reparse-point paths are refused. It is published after the host binds successfully, so a failed competing start cannot rotate the active host's file. Orderly disposal removes only a file carrying the same backend instance ID. No permanent secret, external identity service or desktop host is introduced.

`scripts/Open-Client.ps1` reads that file and obtains a single-use, 60-second browser grant from authenticated `POST /api/auth/grant`. It opens the localhost client with that **limited grant in a fragment**, not a server URL query. Angular erases the fragment before exchanging it at `/api/auth/pair`. The result is a host-only, HttpOnly, SameSite=Strict cookie, scoped to `/api`, valid in that backend's memory for at most eight hours. Sessions are capped at eight; logout revokes one. Backend restart invalidates old cookies. The browser never receives automation or Java bridge credentials.

This is HTTP development mode, so the cookie does not claim a Secure/TLS boundary. The grant briefly exists in browser navigation/process context and may be observed by privileged software. It is deliberately short-lived and single-use; desktop packaging must replace URL handoff with controlled host IPC/bootstrap. Pairing is not an account or permission to connect to official MTGO.

All API routes, including mock, collection, deck and SSE, require authentication. Every API route validates the exact supported Host, rejects foreign/null origins, cross-site fetch metadata and query strings. Cookie-authenticated mutations also require an allowed Origin and JSON. Automation callers may omit Origin but still need their capability. SSE admission is bounded to eight and streams rotate after 30 seconds, forcing authorization to be checked again on reconnect. No gameplay POST is retried during reconnect. Engine decision ownership/revision checks remain independent of transport authentication.

Use `powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Open-Client.ps1` after starting the normal backend/frontend. Merely opening the shell URL without a current paired cookie shows pairing instructions. `scripts/local-client.mjs` is an explicitly privileged Node test/CLI helper that reads protected credentials; it is outside Angular source and never bundled or served as an application asset.

## Upstream dependency assessment

The inspected source is [3094d3759325641498c084f912e33b2149e65143](https://github.com/magefree/mage/tree/3094d3759325641498c084f912e33b2149e65143). The executed distribution is separately pinned to **1.4.63-V2**, build **2026-11-17 17:59**, archive SHA-256 `B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191`. Its exact binary Git commit remains unverified. Runtime API signatures and retry configuration were checked against the actual jars.

Observed relevant jars include JBoss Remoting **2.5.4.SP5**, JBoss Serialization **4.2.2.GA**, Commons Collections **3.2.2**, H2 **1.4.197**, and reload4j **1.2.22**. This is a targeted assessment, not a complete SBOM/vulnerability scan or a clean bill of health.

- Apache's [3.2.2 security release notes](https://commons.apache.org/proper/commons-collections/release_3_2_2.html) disable serialization of unsafe functors by default. The launchers explicitly preserve that setting. This mitigates that particular class family, not every deserialization gadget.
- H2's [upstream CVE-2021-42392 discussion](https://github.com/h2database/h2database/issues/3360) identifies an old-version console vulnerability and its insecure-console conditions. Our automatic TCP listener is not evidence of an enabled web console. No console was found; the old dependency still needs upstream review/update.
- [Red Hat CVE-2017-12149](https://access.redhat.com/security/cve/cve-2017-12149) concerns an HTTP Invoker filter, and [CVE-2014-3518 guidance](https://access.redhat.com/solutions/1120423?translation-out-of-date=en) concerns JMX remoting. Neither is automatically an applicable finding merely because a JBoss jar is present. These endpoints were not observed here.
- [Red Hat CVE-2026-15562](https://access.redhat.com/security/cve/cve-2026-15562) describes newer HTTP-upgrade remoting behavior. The observed 2.x bisocket transport is different; affected-version/endpoint applicability was not established. It is not reported as a confirmed vulnerability in this runtime.

The launchers install Java serialization depth/reference/array/byte limits, explicitly refuse inherited JVM option injection, and keep administrative credentials out of arguments/files/logs. Limits were checked with an ordinary object and a rejected oversized array, then exercised with real gameplay. They cannot make unauthenticated Java serialization safe against arbitrary classes. A complete upstream allowlist, pre-deserialization authentication/encryption or process/network isolation remains a prerequisite for stronger deployment claims; no remoting protocol replacement was attempted.

Current serialization bounds are depth 128, 200,000 references, array length 200,000 and 16 MiB stream bytes. Kestrel limits concurrent connections to 64, header receipt to ten seconds, general API bodies to 64 KiB and engine-command bodies to 8 KiB, including unauthenticated body-size rejection. These are development bounds tested against the small scenarios, not a promise for arbitrary future game sizes.

## Validation and remaining restrictions

Application tests: 45 backend, 28 frontend; Release build zero warnings/errors; Angular build approximately 194.79 kB. Java checks distinguish synthetic correlation/serialization cases from actual native admin/test-mode/retry checks. Real gameplay and browser authentication/recovery tests remain operational. Lifecycle evidence includes owned process failure, explicit restart, cookie rotation, a dropped acknowledgment without retry and native heartbeat verification. See [lifecycle details](XMageSessionLifecycle.md) and [desktop design](DesktopSecurityDesign.md).

Continue to use a trusted personal development machine and loopback-only listeners. Do not publish these ports or claim complete multiplayer security, a comprehensive dependency audit, native engine restoration or protection from same-user/admin compromise. M2.3 should resume bounded gameplay work—multi-ability mana/pool choice, cancellation/invalid-target reprompts and complex combat—only against these authoritative contracts. Shared-machine/network multiplayer requires an additional upstream authentication/isolation milestone first.
