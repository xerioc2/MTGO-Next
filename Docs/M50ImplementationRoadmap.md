# M5.0 — Prioritized implementation roadmap

December 11, 2026. **Proposal for owner review; no M5.1 implementation is authorized by this document.** The approved development/product baseline remains [7698d03](https://github.com/xerioc2/MTGO-Next/commit/7698d03673d8929edd261fa6da8cf1fb514dbcc6), **0.21.0-alpha.1**. Retain Natural + Grouped, physical **Exile | Library | Graveyard**, separate Command, customization, Angular DOM and authoritative XMage.

Read the [audit](M50PlayerFacingFeatureAudit.md), [full 115-feature matrix](Validation/M50/FeatureMatrix.md) and [machine-readable inventory](Validation/M50/FeatureInventory.json) together. Feature IDs are stable references, not issue numbers or completion percentages.

## Order and decision rules

Protect existing safety invariants first. Then prioritize a blocked ordinary player task over an unobserved exotic callback, recurring recognition/input friction over new decorative systems, and supported private play over public infrastructure. Known missing implementation and missing evidence require different work. A failed or unavailable environment does not prove the Windows product broken; an advertised engine option does not prove it implemented.

- **P0:** preserve state/identity/privacy, manual control, no uncertain replay, integrity/serialization bounds and truthful release claims. No new critical defect is established merely by a missing test.
- **P1:** high-impact playability, recognition, accessibility, private multiplayer or the requested Linux delivery gap.
- **P2:** broader formats, productivity, community depth and later release-readiness work.
- **P3:** optional parity or intentionally deferred/excluded scope.

The sequence below is deliberately split into independently reviewable batches. R2/R3/R4 can be reprioritized after review; the graph expresses technical prerequisites, not permission for concurrent development or an enormous M5.1 pass. Difficulty bands are relative engineering risk, not time promises.

| Order / batch | Player outcome and principal IDs | Dependencies / difficulty | Exit evidence and boundary |
|---|---|---|---|
| **R1 — Proposed M5.1: supported-deck playability and honest setup** | A player imports their chosen supported deck, understands installed legality/support, selects it, and completes the relevant manual choices. START02/04/05/07, DECK01/03/05/07, RULE01–14/17/18, FORMAT01/04/05, SOCIAL06. | Owner approval of M5.0 first; medium, native-contract risk. | Supported-format/data version visible; clear line/printing/legality failures; one or two ordinary-deck gaps fixed through generic verified contracts. Focused native target/cost/mode witnesses and stale/foreign rejection checks. Existing main flows retained. A complete match only if lifecycle changes. No all-card promise, card-name production branches, fake X-mana emitter or automatic human answers. |
| **R2 — recognition, dense readability and accessible controls** | Recognize cards and reliably inspect/select them in the approved two/four-seat layout. DECK04, RULE12, LIMIT05, TABLE04–07, ART02–06, ACCESS01–05. | R1 baseline clarity; medium; remote rights may remain externally blocked. | Catalog-driven authorized local image review/mapping; visible missing-face/cache state. Correct far-seat command/count text collisions, small rotated names and attachment/counter crowding. Full-frame exact-hit screenshots at 1366/1920/2560, focus/keyboard-only tasks, contrast/target measurements and real assistive-technology observations. Keep the same layout architecture and manual hit targets. No broad visual redesign or remote artwork enabled without permission. |
| **R3 — dependable private human play** | Two independently authenticated players join, play, reconnect or receive an honest lost-game outcome. MULTI01–06, COMP03, RELY03–05/08. | R1; medium/high, ownership/transport risk. | Short pending-decision reload, gateway-only restart, native peer crash and engine-loss cases, each with exact processes/generation and zero uncertain replay. AI executes a genuine two-Windows LAN path when available, with selected interface/port, strict trust and real Private-profile firewall behavior. If unavailable, retain that acceptance as unverified and do not provision unrelated infrastructure for hours. No public service is implied. |
| **R4 — secure Linux foundation and delivery** | A Linux user can run an independently packaged client with equivalent secret/permission and cleanup boundaries. PLATFORM03/04/06, LIMIT08; platform-specific portions of RELY09. | R1 preserved behavior; high, platform/security work. Does not block useful Windows fixes. | OS-specific private-file/key-store/process ownership abstractions, retaining Windows ACL/DPAPI. Verify native source correction download/hash/UID and reproducible build without weakening pins. Then Linux portable local gameplay, owned Limited build/submission smoke, account bootstrap and shutdown. Add secure hosted CI only with deliberate environment/secret scope. Cloud images or filtered tests alone do not close Linux delivery. No plaintext-key fallback. |
| **R5 — human Limited and selected format breadth** | A private group drafts/builds/plays through the application; an additional demanded native format has a real workflow. LIMIT01–04/07, FORMAT02/03/06, MULTI07, SOCIAL04. | R1, and R3 before human pods; high, native event/pool/seat lifecycle. R4 needed only for Linux claims. | Native registration, event-scoped private packs/pools, explicit human picks/building, timers and round results. Validate one changed complete event once because lifecycle changes. Distinguish pick, draft, match and event completion. Expand one installed product/cube/variant at a time; do not enable all 52 validators in a dropdown. Native AI stays isolated to its own seats. |
| **R6 — competition breadth, persistence and administration** | Organizer exceptions, histories and cosmetic records stay trustworthy as communities grow. COMP01/02/04/05/07–10, DECK09, RELY09. | R1/R3; medium/high, result lineage and durable data. | Native draw/ambiguous-result contract investigation; reasoned review until verified. Backup/restore and migration/atomicity checks; no browser winner claims. A complete eight-entrant event only when its lifecycle/release scope requires it, not for every UI change. Larger brackets remain calculation-only until separately enabled. Preserve delay/consent/capture roles. No win-trading prevention certification from basic duplicate/rematch checks. |
| **R7 — review tools, private social UX and learning** | Players review games, manage decks and communicate without leaving the supported private context. START03/08, DECK06/08/10, LIMIT06, ACCESS06/07, SOCIAL01–03. | R1; medium, privacy/localization/native replay risk. | First verify a native replay contract and authorized perspective; bounded durable history/export next. Private invitations/chat/buddies require membership/mute/block policies. Tutorial/analysis must not masquerade as native live games. Replace obsolete Trading stub language without creating an economy. Localization must preserve exact native choices and stop depending on prose where structured metadata exists. |
| **R8 — explicit beta/release readiness** | A defined platform/artifact is safe and practical to distribute. TABLE08, RELY06, PLATFORM02/07/08. | Relevant preceding batches for the release's declared scope; high, environment/rights/operations. | Clean Windows VM and modest-hardware requirements; DPI/AV/path and cold-start checks; bounded performance observations first. Then explicitly approved current-artifact endurance and a broader scheduled regression cohort. Separate Windows and Linux certificates; do not retroactively relabel M2.7.1 or M4.x evidence. Review source/dependency/media rights, signing, update provenance, rollback and distribution approvals before a public binary release. |

```mermaid
flowchart TD
    A[Owner reviews M5.0] --> B[R1 proposed M5.1]
    B --> C[R2 recognition and accessibility]
    B --> D[R3 private multiplayer reliability]
    B --> E[R4 secure Linux delivery]
    D --> F[R5 human Limited and formats]
    D --> G[R6 competition and persistence]
    B --> H[R7 review and learning tools]
    C --> I[R8 scoped release readiness]
    D --> I
    E -. Linux release only .-> I
```

## Proposed M5.1 cut line

**Recommended first slice:** START04 + DECK03/05 + SOCIAL06, plus at most two observed ordinary-deck decision gaps from RULE01/04/06/07. Use the existing native dataset and supported format paths. Capture a concise supported-deck/known-blocker ledger rather than trying to certify arbitrary Magic all at once. Actual defect selection follows a fresh bounded reproducer; this audit does not invent a failing card or declare the unobserved X-mana family a common blocker.

Do not combine the whole R1 row into one pass. Native mana undo/rollback (RULE17) is an investigation gate: if the pinned contract is unsafe or absent, retain a precise missing/unsupported explanation and prioritize another real blocker. Do not implement it by reversing snapshots or by a local rules solver. Likewise, do not reimplement the already working six constructed, Commander, local Limited, league or tournament foundations because an older paragraph says unavailable.

A small R2 readability/accessibility correction may be a better next slice if the owner prioritizes recognition over a new interaction. That is a review choice, not an automatic visual redesign. Artwork authorization is an external gate; the practical local import path can improve independently.

## Acceptance ownership and deferred scope

All programming, installation/platform validation, gameplay, accessibility-tree/desktop automation and debugging remain AI-executed. The owner chooses priorities and reviews the audit; ordinary engineering work must not be delegated back to them. Automated accessibility/desktop evaluation is not a human usability study. Any future study or external environment that is unavailable is recorded honestly.

No M5.0 product change or new distribution is needed. The current 0.21 portable and all M4.9 evidence stay immutable. Existing tests stay available in the independently selected development groups. Documentation-only audit checks verify links, feature/status references, package/version and baseline preservation; no complete matches, leagues, tournaments, OS provisioning or endurance are needed to validate this audit.

Intentionally excluded/deferred parity: official MTGO server/SDK connections, real-money trade/entry/prize systems, public internet matchmaking/hosting, global ranked economies, HEX assets/rules/campaign recreation, Arena digital-only rule emulation, mobile/macOS releases and a Canvas/PixiJS migration. A comparator feature is a reference point, not a mandate to clone another product or widen existing permissions.

**Stop at the published M5.0 audit. M5.1 and every proposed batch wait for owner review.**
