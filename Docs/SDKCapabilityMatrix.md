# SDK capability matrix

Evidence date: December 2, 2026. “Verified supported” means documentation/source verified only, never runtime verified here. To avoid conflating documentation with production compatibility, all observed live-client APIs below are classified as **Supported only through the existing MTGO client** or **Partially supported**. No capability is certified for a specific client build.

| Capability | Classification | Evidence and limits |
| --- | --- | --- |
| Game-state observation | Supported only through the existing MTGO client | Games guide: Game and event callbacks |
| Player identities/life/clocks | Supported only through the existing MTGO client | GamePlayer fields in Games guide |
| Player/opponent zones | Partially supported | Zone APIs documented; authorized visibility filtering must be validated |
| Card representation / ownership / tapping | Supported only through the existing MTGO client | GameCard properties in Games guide |
| Turn/phase/priority | Supported only through the existing MTGO client | ActivePlayer, PriorityPlayer and phase events documented |
| Complete available/legal actions | Not verified | GameAction observation does not establish exhaustive command availability |
| Submit every game action | Not verified | No complete tested dispatch contract established |
| Targets and modal decisions | Not verified | Action events are insufficient proof of submission and validation |
| Trigger ordering | Not verified | No complete interactive ordering contract verified |
| Stack observation | Supported only through the existing MTGO client | Stack zone documented |
| Stack response/resolution commands | Not verified | Observation does not prove control |
| Combat observation | Partially supported | Attacking/blocking card properties documented |
| Declare attackers/blockers and assign damage | Not verified | Full multi-step interaction coverage unproven |
| Collection retrieval | Supported only through the existing MTGO client | CollectionManager snapshots documented |
| Deck management | Supported only through the existing MTGO client | Import/edit/save documented; server completion requires verification |
| Trading | Partially supported | Trade posts and escrow visibility documented; complete transaction workflow unproven |
| Events/leagues/tournaments | Partially supported | Event/League managers provide monitoring; entry/payment commands unproven |
| Authentication/session state | Supported only through the existing MTGO client | Client readiness/session APIs; independent auth unsupported by this foundation |
| Errors/disconnect detection | Supported only through the existing MTGO client | Lifecycle guide describes events/crash exceptions |
| Correct match resynchronization | Not verified | Reconnecting to a process alone does not prove lossless game recovery |
| Independent official process replacement | Not verified | No authorized service/engine contract located |
| Live integration in MTGO Next M0 | Unsupported | Deliberately disabled stub; no SDK package reference |

Primary evidence:

- [Games guide](https://github.com/videre-project/MTGOSDK/blob/main/docs/guides/games.md): game/player/card/zone/phase/stack/combat observations and action event types. Namespaces: `MTGOSDK.API.Play.Games`.
- [Collection guide](https://github.com/videre-project/MTGOSDK/blob/main/docs/guides/collection.md): `CollectionManager`, deck import, region edits and queued updates. End-to-end service persistence was not exercised.
- [Trade guide](https://github.com/videre-project/MTGOSDK/blob/main/docs/guides/trade.md): `TradeManager` listings/partners/escrow; no production trade certification.
- [Play guide](https://github.com/videre-project/MTGOSDK/blob/main/docs/guides/play.md): `EventManager` and `LeagueManager` monitoring.
- [Client reference](https://github.com/videre-project/MTGOSDK/blob/main/docs/reference/client.md) and [connection lifecycle](https://github.com/videre-project/MTGOSDK/blob/main/docs/reference/connection-lifecycle.md): official-process dependency, readiness and crash handling.

Future verification must record SDK commit, MTGO build, permission basis, test scenario, visibility guarantees and failure behavior separately for each capability. Current upstream guide behavior may change.
