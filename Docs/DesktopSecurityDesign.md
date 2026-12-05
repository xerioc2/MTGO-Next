# Desktop security boundary design

The owner has authorized and prioritized an initial portable Windows alpha. [Desktop delivery](DesktopDelivery.md) now describes its implemented boundary, actual validation and remaining release-hardening limits. Electron main owns pairing/cookie bootstrap; grants do not enter the renderer URL. The historical M2.2 design below is retained as its baseline, not a statement that packaging is still deferred. Creation-time job assignment, signing, stronger local IPC/transport isolation and full redistribution review remain open; this local alpha is not a public release.

M2.2 defines a boundary for a future desktop host. **No desktop application, installer or packaging work is introduced.** Browser development remains supported through explicit local pairing, and Angular DOM/.NET/XMage remain separate layers.

## Principals and capabilities

1. The future desktop host owns startup, credential delivery and process/job handles. It starts only pinned application binaries and the explicitly selected engine configuration, under the user's normal account.
2. The .NET backend owns the application API, current player context, projection validation and bridge capability. Angular has no Java credential, native XMage session ID, engine object graph or process-control capability.
3. The Java bridge owns two isolated native test sessions and one exported player perspective. Native identifiers remain private except the authorized game/player/choice identifiers used in DTOs.
4. The rules server remains authoritative. An animation, HTTP receipt, transport return or reconnect cannot supply Magic state or cause an action replay.

Credentials for each hop must be separate, random, per-launch and minimally scoped. The public app/bridge instance IDs are not credentials. No long-lived secret belongs in Angular, URL query strings, localStorage, source control, command lines, logs or crash reports. No identity platform or MTGO account integration is needed for this local boundary.

## Browser development implemented now

The current Windows host publishes a restricted per-launch automation capability. `Open-Client.ps1` trades it for a one-use, 60-second browser grant, opens the existing Angular development client and never supplies that privileged capability to JavaScript. Angular strips the fragment before pairing; an HttpOnly, SameSite=Strict cookie authenticates API fetch and EventSource. All API routes check authentication, exact Host, Origin/fetch-site, query and body policies. Cookie mutations require an allowed Origin. There is no CORS grant.

The fragment is a temporary development bootstrap, not the desktop design. It is excluded from HTTP requests/access logs but briefly exists in the browser's navigation context and launch arguments, observable by sufficiently privileged software. Re-pairing replaces the presented browser session; backend restart invalidates all old sessions. A fresh authenticated snapshot can recover the UI while the independent bridge/game continues. Missing/expired credentials disable commands and direct the user to the pairing helper; no action is automatically retried.

The development shell on port 4200 is not itself private. API authentication protects state/commands behind it. Other local services sharing localhost can interfere with cookies or availability; they cannot forge a random session token merely by setting a cookie. Same-user malware/admin remains outside this protection, since it can read process memory/files or control the browser.

## Requirements before packaging

- Use a controlled application WebView origin and navigation allowlist; prevent arbitrary remote content from loading in the privileged view. Do not assume an existing desktop host or choose Tauri/Electron/WebView2 by implication.
- Deliver a narrowly scoped frontend capability through host-controlled bootstrap/IPC, or establish a protected authenticated session through a verified local HTTPS/custom-scheme boundary. Replace the browser-fragment launch handoff. Use Secure cookies if HTTPS is selected and verify WebView cookie/SameSite/CSP behavior on the actual platform.
- Keep the backend/bridge capabilities in native process memory or an appropriately restricted IPC channel. Prefer private named pipes/domain sockets where supported. Per-launch files are a development implementation, not a claim of host isolation.
- Pin executable locations and verify distribution integrity/signatures as appropriate. Do not adopt arbitrary processes because they happen to occupy a known port. Explicitly distinguish an owned server from an intentionally borrowed server.
- Assign child processes to OS containment at creation time. The M2.2 development supervisor uses Windows kill-on-close jobs after `Start-Process`; the wrapper compiles before starting its runtime JVM. A packaged host should use suspended/creation-time job assignment to eliminate the startup assignment window and test nested-job behavior.
- Keep the upstream engine in a dedicated process/network boundary. Native registered-user authentication alone does not protect deserialization that occurs before login. Do not expose anonymous bisocket remoting publicly; authenticate/isolate that hop before local multiplayer on a shared machine.
- Define a per-user/player/session ownership model before multiple browser clients or accounts are supported. Cookie pairing currently authorizes the one local application user; it is not a multi-user authorization system.
- Add a navigation/CSP policy, safe external-link handling and a narrow native command allowlist. Authenticate shutdown/restart operations separately from gameplay. The frontend must never be allowed to launch arbitrary programs or choose network endpoints.

## Lifecycle and uncertain outcomes

View reconnect, backend reconnect and engine restoration are distinct operations. A desktop host may restart a failed backend and require a new frontend capability while leaving the engine alive; that behavior is tested in M2.2. Restarting the bridge currently creates new native sessions and a new game. Restarting the rules server loses the test match. Neither is called restoration.

Any interrupted gameplay submission is an uncertain outcome until a fresh authoritative view is obtained. The host may reconnect a stream or fetch a snapshot, but cannot resend a prior action automatically. Store enough local command/session correlation for diagnostics without persisting authentication secrets. Native engine restoration must be designed and tested separately; there is no durable command acceptance/result protocol to infer it from.

See [transport findings](M22TransportSecurity.md) for the remaining high-risk upstream boundaries and [session lifecycle](XMageSessionLifecycle.md) for implemented ownership, timers and tested failure behavior.
