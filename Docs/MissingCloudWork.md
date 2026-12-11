# Missing Cloud work and recovery inventory — December 10, 2026

**M4.4–M4.6 were not recovered.** The available published repository supplies the M4.3/tapping Windows implementation plus the recreated M4.7 audit. It does not supply a recoverable implementation or complete milestone-by-milestone specification for the unpublished Cloud work. Missing code and missing proof must not be treated as the same thing.

[Windows review](WindowsVisualReview.md) · [Cloud rerun](M47VisualPlayerExperienceAudit.md) · [Roadmap](DevelopmentRoadmap.md) · [Recovery evidence](Validation/WindowsReview/evidence.json)

## What was searched and preserved

- Local working tree, all branch/remote refs, tags, reflogs, stashes and Git object reachability.
- `git fetch origin --tags`, followed by a **0 / 0** divergence check at `af10451`.
- Tracked documentation/source and local top-level milestone/report names. No M4.4/M4.5/M4.6 reports or local Cloud/Linux report directory were found.
- `git cat-file -t 261a047`: **not a valid local object**. This is the missing earlier audit checkpoint named by M4.7, not a recovered implementation revision.
- Unreachable-object audit: **126 blobs, 96 trees, three commits** at the reconciliation point. The three commits are `cc2d485` (M3.2 WIP), `579d828` (its index) and `7c326d8` (pre-amend M4.2), dated December 6/9. No unpublished Cloud milestone commit appeared.
- The two additional Codex refs point to trees: one matches `07e910d`; the other contains the published M4.7 documentation delta. They do not contain the missing application changes.

All refs and selected WIP history were saved in local Git bundles; original loose objects were retained and no garbage collection/pruning occurred. Saved decks and inventory were opened read-only for baseline/verification, not copied into public evidence.

This establishes absence from the inspected local repository and fetched advertised refs. It does not prove that no copy exists in an unavailable former Cloud environment or another backup.

## Inventory: implementation versus evidence

| Area | Current source / Windows package | What remains missing | Classification / next action |
|---|---|---|---|
| M4.7 audit and gallery | Published `4fb0594` / `af10451`, **60 screenshots**, evidence JSON and reports are present. | Earlier Cloud-only audit `261a047` and its original files. | Published rerun recovered intact. Earlier evidence remains absent; do not recreate long events merely to replace it. |
| M4.4–M4.6 exact scope and diffs | No milestone commits/reports with these identifiers are present. `07e910d..af10451` contains documentation only. | Original changesets, detailed acceptance records and trustworthy per-milestone mapping. | **Unknown scope**, not proof that any named feature shipped. Do not invent milestone titles or claim these increments restored. |
| Cross-platform protected storage / local bootstrap | `LocalAccess.cs` requires Windows ACLs; `AccountClient.cs` requires Windows protected remembered credentials; `MultiplayerTransport.cs` has a Windows platform guard. | A reviewed Unix/macOS private-file/key-storage implementation and equivalent authorization/security tests. | **Confirmed implementation gap** relative to the Cloud report’s claimed Linux adaptations. Reconstruct as a separately scoped portability change after visual review; never remove guards or weaken protections to pass tests. |
| Cross-platform host/runtime delivery | Desktop supervisor is Windows-only; private account server explicitly requires Windows DPAPI. Portable build/runtime paths and scripts target Windows. | Supported OS-specific runtimes, process ownership/cleanup, secure key persistence and packaged launch validation. | **Confirmed implementation gap** for product Linux/macOS support. Isolated headless audit adaptations are not a Linux release. It does not block Windows review. |
| Native Limited construction correction | `Prepare-XMageLimited.ps1` is present. The actual 0.19.1 bridge JAR contains `limited-runtime-correction.json` and `mage/server/tournament/TournamentSession.class`. The record pins revision `3094d3759325641498c084f912e33b2149e65143` and source SHA-256 `991c0fb98ac87ae70672738283bcd4fe48ed19e88e3f79c7a2d8a728b1250912`. | Cloud’s failed source-download/checksum path and a reproducible corrected Linux build record. | The Windows construction guard is **already implemented**, not lost Cloud code. Investigate the Cloud checksum mismatch during portability work; do not loosen the source pin. No new complete Limited event is claimed here. |
| Private starts and lifecycle evidence | Existing account/lobby, result lineage, receipt, engine-generation and recovery boundaries remain. Windows ordinary native matches start in this review. | Later Cloud lifecycle reports/changes are unavailable; the M4.7 rerun records uncertain private start preparation. Active-match gateway crash coverage remains an open item in its report. | **Evidence absent / possible implementation unknown**. Do not diagnose the Cloud 503s as a proven Windows defect or claim full recovery from screenshots. Use a focused reproducer when that lifecycle is next changed. |
| Hosted CI / automated Linux matrix | No tracked `.github/workflows` configuration exists. The published Linux filter and current Windows tests remain. | Hosted workflow, provisioning/security policy and platform-specific assertions if they were intended by the missing milestones. | **Current implementation absent; prior milestone attribution unknown.** Keep as a separate engineering backlog item rather than a prerequisite for M4.8 review. |
| Previously validated Windows features | Six-format constructed/competition configuration, eight-account tournament openings, native-result boundaries, leagues, Commander/Limited workflows and full-card tapping remain in source. Their historical reports remain. | Any additional unpublished format/card/flow evidence cannot be recovered. | **Existing implementation retained**. Do not demote it solely because the Cloud audit host could not initialize a workflow, or promote unverified additions. Preserve exact-artifact evidence tiers. |
| Windows visual evidence | This review adds **40 current screenshots**, 16 comparisons, ordinary native gameplay and actual attachment/counter/tap witnesses on the unchanged 0.19.1 archive. | Owner visual assessment, sustained animation/performance measurements and human usability evidence. | New bounded evidence, **not reconstructed M4.4–M4.6 certification**. No leagues/tournaments/Commander completions/endurance repeated. |

The concrete Windows guards are in [LocalAccess.cs](../src/MtgoNext.Host/LocalAccess.cs), [AccountClient.cs](../src/MtgoNext.Host/AccountClient.cs), [MultiplayerTransport.cs](../src/MtgoNext.Sdk/MultiplayerTransport.cs), [private server startup](../src/MtgoNext.Multiplayer.Server/Program.cs) and [desktop runtime](../src/MtgoNext.Desktop.Runtime/Program.cs). The [Limited preparation script](../scripts/Prepare-XMageLimited.ps1) already checks the source hash and makes a one-expression null construction-timer correction without modifying original engine JARs.

## Reconstruction priorities, after owner review

1. Preserve this published Windows checkpoint, immutable release hash, screenshot gallery and existing evidence first. Do not fold unverified Cloud claims into the capability matrix.
2. Reconstruct secure cross-platform filesystem/key storage, host launch and cleanup behind explicit platform abstractions. Retain Windows DPAPI/ACL behavior and all private/loopback boundaries. Do not replace Windows protections with generic plaintext files.
3. Diagnose native source acquisition/correction reproducibility against the existing exact pin. Keep the installed guard and native serialization correction intact.
4. Add focused platform and lifecycle tests around newly reconstructed changes, then an explicit CI matrix when its environment is available. Recover code before trying to recreate missing long-run reports.
5. Keep two-Windows-environment LAN, private-firewall, public deployment and release endurance as their existing independent gates. None is established by Linux headless captures or two profiles on one computer.

M4.8 design work remains paused for the project owner’s assessment. No portability reconstruction, production redesign, hosted deployment or new endurance campaign is included in this reconciliation.
