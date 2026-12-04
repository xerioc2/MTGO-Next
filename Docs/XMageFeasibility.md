# XMage integration feasibility

M2 follow-up: actual Mountain payment, Raging Goblin casting/resolution and Lightning Bolt targeting/damage/death now pass through the Angular/.NET/Java path. See [executed M2 acceptance](M2XMage.md); the initial research below remains the module/protocol/license evidence.

Research and executable spike: December 2–3, 2026 (America/Chicago).

**Recommendation: proceed with a separate Java bridge as an optional independent gameplay backend.** A real local engine connection, game, player-visible hand, legal land action, resulting battlefield and priority exchange have been verified. This does not provide access to MTGO accounts, collections, tournaments or servers. It is a different gameplay ecosystem.

## Evidence and version pin

Source inspection was pinned to [`3094d3759325641498c084f912e33b2149e65143`](https://github.com/magefree/mage/tree/3094d3759325641498c084f912e33b2149e65143). The executable experiment used the official **1.4.63-V2**, build **2026-11-17 17:59**, distribution linked by [xmage.today](https://xmage.today/), not a build of that later source revision. Exact binary APIs were checked with `javap` and compiled against the distribution's own jars.

Archive: `mage-full_1.4.63-dev_2026-11-17_18-06.zip`, 255,168,827 bytes. Observed SHA-256: `B6F5D182AAFD40E531E05647A15245456FF9E7E3D5EF684CD946AF397150F191`. The preparation script verifies this pin for reproducibility; it is an observed digest, not a publisher signature. Only the server subtree is extracted, outside this repository, under `%TEMP%/mtgonext-xmage-1.4.63v2/server`. Neither a full source checkout nor runtime binaries/artwork are added to MTGO Next.

## Module findings

| Module | Inspected responsibility and integration consequence |
| --- | --- |
| `Mage` | Core `GameImpl`, `PlayerImpl`, abilities, cards, zones and decision flow. `getPlayableObjects` and `playLand` perform engine checks; the bridge must not reproduce them. |
| `Mage.Common` | `MageServer`, `MageClient`, `Session`/`SessionImpl`, callbacks and view DTOs. This is the useful non-desktop integration seam. |
| `Mage.Server` | Remoting entry point, configured plugins, session management and `GameSessionPlayer.prepareGameView`. Runs independently of the UI. |
| `Mage.Client` | Swing application; `SessionHandler` is a GUI-facing static wrapper and `CallbackClientImpl` dispatches messages into `MageFrame`/game panels. Neither is required by the bridge. |
| `Mage.Sets` | Expansion definitions and executable card implementations. `Magic2010` supplies actual printing identifiers for the test deck; `LightningBolt` demonstrates ability/target/effect composition. |
| `Mage.Tests` | `SimpleMageClient`, `LoadTest`, `LoadCallbackClient` establish a precedent for non-desktop sessions; `GameViewTest` exercises player/watcher visibility. Inspected, not executed as an upstream test suite. |

All paths above refer to the pinned tree; key source links are listed below. No upstream claim about total card or rules coverage is treated as this project's own test result.

## Actual communication contract

`SessionImpl` uses **JBoss Remoting bisocket RPC with Java serialization**, a transporter proxy to `MageServer`, and callback delivery. It is not an MTGO-compatible protocol or a documented stable web API. Java serialization remains between the two local JVMs only.

`MageClient` supplies version, connection/error hooks and callback handling. Startup establishes the remoting session, obtains server state, calls `connectUser`, then configures user data. `Connection.ProxyType.NONE` must be set explicitly. The server compares major/minor/release and strict release-info (`V2`) in `MageVersion.compareTo`; build time is displayed but not part of that comparison. Use the identical distribution for server and bridge rather than assuming cross-version compatibility.

Both JVMs ran on installed Java **21.0.11** with `-Djava.awt.headless=true`. The bundled old JBoss implementation additionally required `--add-opens=java.base/java.io=ALL-UNNAMED`. `SessionImpl` internally uses `SwingWorker`; this starts helper threads but no Swing window, frame, application or desktop client. Runtime execution confirmed headless use is possible.

Local table flow was exercised through `getMainRoomId`, `createTable`, `joinTable`, `startMatch`, a `START_GAME` callback and `joinGame`. The exact deck validator name was obtained from server state: `Constructed - Freeform`. Anonymous names are used only on the isolated server with authentication disabled in its temporary config. Unique per-run names prevent unintended restoration of earlier test sessions.

## State, commands and callbacks

`GameView` is constructed for a player ID. `getMyHand` is player-specific; player views expose life, clocks, hand/library counts, graveyard and battlefield. `GameSessionPlayer.prepareGameView` attaches engine-computed playable object information for the controlling player. The bridge reads this list for click responses; it does not infer which cards can be played.

`GAME_SELECT`, `GAME_ASK` and `GAME_TARGET` carry `GameClientMessage` views and decision details. Other callbacks cover ability selection, choices, amounts, mana, piles, combat damage, reveals and game completion. Responses include `sendPlayerUUID`, `sendPlayerBoolean`, integer/string/mana responses and separate `PlayerAction` controls. A successful send is not proof that a spell resolved. The proof is the subsequent authoritative view.

Callbacks may be compressed and must be decompressed before access. Server `Session` assigns monotonically increasing message IDs. `SessionImpl` batches/sorts callbacks and explicitly delegates outdated-message handling to the client. The spike serializes each peer's callback handling and drops non-increasing callback IDs; normalized snapshots have a separate bridge sequence number.

Session restoration and disconnect hooks exist upstream. The spike has no complete reconnect/resume implementation: bridge or server failure requires restarting the test. Browser SSE reconnection can recover the latest bridge snapshot only while that bridge and session remain alive.

## Executed proof of concept

1. Launched the official server with primary/secondary configuration on `127.0.0.1:17181–17182`.
2. Connected two headless sessions using matching runtime jars. A separate harness seat keeps its opening hand and passes decisions according to a narrowly defined test policy.
3. Started a normal two-player game, with deck/card validation enabled and no test-mode cheats. The 60-card test deck is 44 Mountain plus four each of Raging Goblin, Goblin Piker, Canyon Minotaur and Lightning Bolt. Printing IDs are resolved from XMage's own M10 set definition.
4. Received the actual randomized opening hand and server-computed playable objects.
5. Sent the engine-offered Mountain response and observed Mountain move into the authoritative battlefield view.
6. Passed priority and observed a new opponent-priority callback, followed by the player's next decision.
7. Repeated this through the .NET API, then rendered the live hand/battlefield in real headless Chrome. Clicked the Angular priority button and observed another callback through SSE.

Evidence is local and ignored: `.local/xmage-evidence/engine-connection.json`, `browser.json` and `match.png`. Chrome **158.0.8127.89**, viewport **1600×1050**, rendered a real hand and a Mountain on the battlefield with zero page errors. This is a targeted browser check, not a comprehensive visual/accessibility certification.

## Licensing, data and redistribution

XMage's [MIT license](https://github.com/magefree/mage/blob/master/LICENSE.txt) permits software use/modification/distribution subject to retaining its copyright and permission notice. It does not grant independent ownership of Magic card text, trademarks, artwork or all bundled dependencies. No card artwork was downloaded or incorporated by this spike, and the frontend continues using original placeholders.

Dependency inspection found mixed licenses: the exact JBoss Remoting 2.5.4.SP5 POM header specifies LGPL 2.1-or-later; H2 1.4.197's POM declares MPL 2.0 or EPL 1.0; Gson 2.13.2 declares Apache-2.0; ORMLite JDBC 5.7 declares ISC. Other bundled libraries include JBoss Serialization, JSPF, Guava, Protobuf, Reload4j/SLF4J and JAXB. A complete transitive notice/source-obligation and vulnerability audit has **not** been completed. Do not treat the MIT root license as blanket permission to repackage every jar or asset.

The prototype downloads the user's own local runtime from the upstream distribution and does not redistribute those binaries, a JVM, card images or bulk card datasets. Before packaging, inventory exact artifacts, satisfy each applicable notice/source/relinking obligation, review JVM distribution terms, and separately assess card-data and image rights. See [third-party notes](../spikes/xmage/THIRD-PARTY-NOTICES.md).

## Scope and remaining uncertainty

Verified: local connection, table/game creation, player-specific hand/battlefield/counts, a server-offered land play, resulting authoritative state, priority exchange, basic callback projection, .NET transport and Angular display.

Not verified: casting the test instant or creature end-to-end, target/payment/ability workflows, complete combat, sideboarding, multiplayer, reconnect, long sessions, save/resume, complete counters/attachments/ownership changes or tournament features. Unsupported decisions pause instead of receiving invented answers. The limited projection does not yet describe every engine view field or decision type. Existing server/internal interfaces are usable, but they are not an upstream compatibility guarantee for third-party clients.

A direct .NET Java-serialization implementation would duplicate brittle protocol details and increase risk. Embedding the Java engine in .NET would also obscure process/version boundaries. A separate headless Java bridge is the best-supported architecture established by this spike. There is no reason to abandon integration based on the observed results, but a complete client remains substantial follow-up work.

## Primary source references

- [Core player implementation](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage/src/main/java/mage/players/PlayerImpl.java)
- [SessionImpl](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/SessionImpl.java), [MageServer](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/interfaces/MageServer.java), [GamePlay responses](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/remote/interfaces/GamePlay.java)
- [GameView](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/view/GameView.java), [GameSessionPlayer](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/game/GameSessionPlayer.java), [server Session](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Server/src/main/java/mage/server/Session.java)
- [SessionHandler](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Client/src/main/java/mage/client/SessionHandler.java), [desktop callback implementation](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Client/src/main/java/mage/client/remote/CallbackClientImpl.java)
- [Headless test client](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Tests/src/test/java/org/mage/test/load/SimpleMageClient.java), [load-test setup](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Tests/src/test/java/org/mage/test/load/LoadTest.java), [view-visibility tests](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Tests/src/test/java/org/mage/test/serverside/GameViewTest.java)
- [M10 set](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Sets/src/mage/sets/Magic2010.java), [version contract](https://github.com/magefree/mage/blob/3094d3759325641498c084f912e33b2149e65143/Mage.Common/src/main/java/mage/utils/MageVersion.java)
