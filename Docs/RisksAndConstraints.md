# Risks and constraints

| Risk | Impact | Mitigation / release condition |
| --- | --- | --- |
| No independent engine/session contract | Complete process replacement may be impossible | Keep M6 conditional; seek official permission and contracts |
| SDK injection/remoting design | May conflict with project constraints or service terms | Disabled adapter; review authorization before implementation |
| MTGO build changes | Wrappers and private object contracts can break | Pin/test exact versions before any live release |
| Incomplete command coverage | Observation UI cannot replace gameplay | Explicit per-action acceptance tests, no capability inference |
| Hidden information leakage | Unfair gameplay / privacy failure | Projection tests at adapter boundary, counts for hidden zones |
| Duplicate/stale actions | Incorrect or unintended decisions | Sequence checks and bounded receipts; live server guarantees still needed |
| Replay mistaken for a rules engine | Misleading product claims | Persistent mock labels and fictional assets |
| Local transport exposed to live accounts | Unauthenticated local requests | Mock-only loopback service; stronger authenticated transport before live work |
| Packaging/lifecycle complexity | Orphan processes, upgrade failures | Evaluate Tauri/.NET hosts in an isolated packaging milestone |
| Large collections/boards | Slow rendering and memory growth | Virtualization and measured benchmarks in M1/M2 |
| Licensing/assets | Unclear redistribution rights | Original placeholders, separate SDK license from service permission |

No live accounts, MTGO processes, unofficial game services or proprietary assets were accessed. EULA interpretation and statutory interoperability exceptions require qualified review; the SDK author's legal assertions are not adopted as project conclusions. See [official EULA](https://www.mtgo.com/eula).

Current limits: 24-name mock inventory, one linear replay, a single local saved deck, no format-legality validation, no complete gameplay engine, no trading/events operations, no native package, no real network recovery certification and no hours-long soak result. Catalog paging bounds DOM work but is not virtual scrolling. Card names are real; artwork and ownership remain mock placeholders.
