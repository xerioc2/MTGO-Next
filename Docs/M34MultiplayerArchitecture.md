# M3.4 — Multiplayer architecture

Implementation in progress. The first target is a controlled loopback TLS service and independent desktop profiles. No public listener or cross-machine validation is claimed.

The offline Angular/.NET/Java stack remains. Network mode uses a separate .NET gateway, one isolated native human bridge per authenticated player, and one authoritative XMage server. Browsers exchange normalized DTOs with their own local backend; they receive neither native serialization nor privileged service credentials. The shared service outlives participating client windows. Gateway process recovery must preserve living native sessions rather than recreate games from cached snapshots.

Pinned research uses distribution 1.4.63-V2 / 2026-11-17 17:59, inspected source `3094d3759325641498c084f912e33b2149e65143`; binary Git SHA remains unknown. Verified binary interfaces include `SessionImpl.createTable`, `joinTable`, `startMatch`, `leaveTable`, `quitMatch`, `joinGame`, `submitDeck`, `getFinishedMatches` and native player callbacks. Each independent session submits its own deck. Readiness is lobby consent; native table state and `startMatch` remain authoritative. Spectating and human tournaments have native contracts but no enabled player workflow yet.

Research sources: [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java), [TableController](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/TableController.java), [native Session authentication](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/Session.java).
