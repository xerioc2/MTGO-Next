# M3.4 — Multiplayer architecture

M3.4 adds an optional shared service alongside offline play. This is a **controlled, single-machine prototype**, with TLS and every native listener bound to loopback. It does not support connecting to a different computer or approve public deployment. See [executed validation](M34MultiplayerValidation.md) for the exact artifact and completion tiers.

```mermaid
flowchart LR
 A[Player A: Angular DOM desktop] --> AA[Own local .NET API and library]
 B[Player B: Angular DOM desktop] --> BB[Own local .NET API and library]
 AA -->|Pinned TLS / player A capability| G[Version 1 .NET gateway]
 BB -->|Pinned TLS / player B capability| G
 G --> JA[Private Java human session A]
 G --> JB[Private Java human session B]
 JA --> X[One authoritative XMage server]
 JB --> X
```

The three executables share one bundled payload. **MTGO Next.exe** retains the offline engine, native computers, mock mode, existing libraries and Limited workflows. **MTGO Next Server.exe** owns the multiplayer engine, TLS gateway and native human sessions. **MTGO Next Multiplayer.exe** owns only its local .NET backend and UI; closing it does not own or stop the shared engine. The existing .NET API, Angular DOM battlefield and immutable native snapshots remain. No Java serialization or arbitrary native engine object reaches a browser.

Each network profile has a distinct library, local authentication bootstrap, frontend origin and player credential. Its local backend brokers TLS and keeps bearer credentials out of the renderer. A private table invitation admits a free seat; it cannot choose another identity. Each human independently selects a saved deck, submits exact native printing/role entries, marks ready and uses current native decisions. Native table password, internal username and remoting session remain server-private. Readiness is explicit application consent, followed by XMage's `READY_TO_START`/`startMatch` checks. No opponent deck is copied from the creator.

The gateway reuses the existing XMage adapter for normalized state, versioned commands, native choices, owned consent/privacy, concessions and sideboarding. One bridge process represents one native human session. Only its authorized perspective is projected. The gateway validates membership and owned session before a command reaches the bridge, which retains game/player/decision/revision/legal-response checks. Player-specific SSE streams are bounded; expired sessions cannot establish new streams. Decorative presentation and animation do not hold authoritative state or supply legal actions.

Successful native create/join records its explicit lifecycle intent in that peer's adapter, allowing a subsequent owned table to begin without relaxing snapshot lineage. An incoming view cannot register its own start. Absent, wrong and unrelated match intents remain rejected. A later native view assigning another human priority keeps an already submitted response non-actionable and unconfirmed while that human thinks; missing owned queries still use the watchdog. Sideboard acceptance waits separately for the other native deck submission and next-game callback.

The service supervisor owns all descendants in a Windows process job. It can restart the gateway up to three times while retaining living XMage and Java player processes. The registry binds a restored peer to its PID, process start time, expected bundled executable and authenticated bridge session. UI/gateway reconnection performs reads, never queued command replay. A new service run starts a new authority generation. An engine or native player process loss cannot be reconstructed from cached snapshots. Cold server restoration, automatic native-peer recovery and exactly-once recovery of interrupted lobby mutations are outside this prototype.

Native remoting uses 127.0.0.1:17181/17182; gateway TLS uses 127.0.0.1:5443. Per-player internal HTTP and desktop/API ports are loopback and allocated independently. A profile retains its frontend origin across relaunch to preserve local preferences/media. Offline and shared-engine modes currently compete for the pinned native ports, so close offline play before starting the shared service. Multiple multiplayer windows do not launch additional authoritative engines.

New versioned contracts are in `MtgoNext.Domain/Multiplayer.cs`; TLS/private-file helpers are in the SDK. `MtgoNext.Multiplayer.Server` is an isolated executable, not a replacement backend. The host's optional `MultiplayerClient` forwards an allowlist of native application contracts. The bridge's private `/multiplayer` lifecycle endpoint is inaccessible to browsers. Public matchmaking, spectators, human Limited events and cross-machine transport are not enabled.

Pinned research uses distribution 1.4.63-V2 / 2026-11-17 17:59, archive SHA-256 `b6f5d182aafd40e531e05647a15245456ff9e7e3d5ef684cd946af397150f191`, inspected source `3094d3759325641498c084f912e33b2149e65143`; binary Git SHA remains unknown. Verified binary interfaces include `SessionImpl.createTable`, `joinTable`, `startMatch`, `leaveTable`, `quitMatch`, `joinGame`, `submitDeck`, `getFinishedMatches` and native player callbacks. Native `START_GAME`, `GAME_*`, `SIDEBOARD` and `GAME_OVER` carry actual player decisions and results. Table creation uses native `PlayerType.HUMAN` seats, separate sessions/decks and no spectator permission. Native registered authentication, spectators and tournaments exist upstream; they are not an implemented MTGO Next account, spectator or human-event product. Anonymous native sessions remain an internal-only deployment risk.

Research sources: [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java), [TableController](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/TableController.java), [native Session authentication](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/Session.java).
