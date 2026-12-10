# Change-scoped development and validation

The owner's December 8 testing directive applies immediately. Select the smallest tests that meaningfully verify the changed behavior and its affected boundaries. Retain existing suites; broad release certification is an explicit, separate activity. AI performs programming, package/screenshot/interaction validation and debugging without owner technical work.

| Change | Required evidence | Expand only when |
|---|---|---|
| Styling, layout, animation, inspection | Relevant frontend/component tests; packaged before/after screenshots and geometry; mouse, keyboard, reduced-motion/accessibility checks | A changed integration needs a short real-engine witness or a focused failure indicates a broader defect |
| Priority, triggers, mana, targets, combat, stack decisions | Relevant unit/integration tests; focused native decision scenarios; manual-control, stale/unauthorized input checks | Match lifecycle changes, or focused scenarios cannot validate correctness |
| Course/event/lobby lifecycle, persistence, matching, results or security | Relevant policy/security tests and real full workflow for the changed subsystem | Shared affected boundaries require additional representative cases |
| Packaging/runtime/startup/data migration | Owned portable launch, exact affected persistence/relaunch checks, clean shutdown | Runtime/transport or installation failures expose broader risk |
| Major release readiness | Explicit broader suite and documented platform/data/security scope | Endurance is specifically justified; no routine multi-hour feature soak |

## Independently executable groups

`scripts/Test-Development.ps1 -Group Fast|Integration|Desktop|RealEngine|FullEvent|Release` lists that group's cases and executes nothing. Select an explicit `-Case`, with `-PackageFile` for desktop/engine work. For example, `-Group Fast -Case StackUI`, `-Group Integration -Case NativeStack`, or `-Group Desktop -Case StackVisual`. Native checks also accept `scripts/Test-XMageBridge.ps1 -Checks StackInteractionChecks,ObserverChecks`. No UI command implicitly runs a full event. Release cases remain explicit; existing M2.7 endurance programs are preserved separately and require a specific authorized defect/release purpose during feature work.

M4.2 adds `Fast/BroadcastUI`, `Integration/Broadcast` and `Integration/NativeBroadcast`. `RealEngine/BroadcastConsent` stops at native consent/revocation/read-only presentation; `BroadcastSwitch` adds a second simultaneous match. `BroadcastRoleRotation` isolates actual role revocation/regrant and loss of prior consent. `Desktop/BroadcastVisual` uses explicitly synthetic cards for viewport/card visibility, inspection, clean-mode and keyboard checks, with no native outcome or privacy-certification claim. `SideboardTransition` stops after one explicitly conceded game, a reload with no response replay, and both manual sideboards opening game two. `FullEvent/CompetitiveTournament` separately requests the bounded best-of-three tournament lifecycle, including manual sideboarding and game three, without broadcast accounts or windows. It is appropriate for that milestone's changed lifecycle acceptance, not a gate for later cosmetic edits. All package-sensitive cases accept an explicit M4.2 package pointer. A stale control that the server explicitly rejected may be followed by a fresh, separately identified UI command; an uncertain or accepted native action is never replayed. Only idempotent reads may use bounded backoff after transient 429/503 responses; record those responses instead of hiding them or relaxing production limits.

- **Fast units:** `dotnet test --filter FullyQualifiedName~LeagueSeasonTests`; frontend CLI inclusion selects relevant spec files. Run the complete unit suite when a broad contract change justifies it.
- **Focused integration:** native projection/protocol/decision programs in `spikes/xmage/bridge`; the existing `scripts/Test-XMageBridge.ps1` runs the bounded native suite. Programs can be run individually against its compiled classes and owned pinned dependencies.
- **Desktop UI/screenshots:** use an isolated portable profile with the actual affected component; retain image, viewport, geometry, input and artifact identity. Deterministic synthetic states are appropriate for visual stress and are labeled synthetic.
- **Real-engine scenarios:** existing standalone `spikes/xmage/*-player.mjs` and targeted QA drivers select only native-offered actions. Choose a scenario and purpose rather than implicitly running a whole match.
- **Full matches/events:** explicit course/tournament and complete-match drivers, including `m41-leagues-qa.mjs` and `m39-tournaments-qa.mjs`. Run only for their lifecycle/result/persistence/security changes or an explicit acceptance gate.
- **Release certification/endurance:** broader grouped runners remain available separately. No routine feature run opts into extended endurance, external publication or a firewall/network expansion.

Do not add full events to a styling command, hide a long workflow behind a component test, or discard old suites to make validation faster. Test data and automation stay outside normal Player Mode. Synthetic layouts never count as native outcomes.

## Failure and evidence record

For each change, record the affected behavior, selected groups and rationale, commands/artifact, actual result, visual/interaction findings and remaining gaps. Mark intentionally deferred groups with a reason and the most recent applicable evidence. A stopped test is stopped, not passed; do not add partial results to a completed event/course. Diagnose failures at their original scope, and expand only when evidence warrants it. A submitted action with uncertain receipt is never replayed.

For UI work, evaluate readability, organization, input responsiveness, animation/reduced-motion behavior, accessibility and faithful authoritative-state presentation. Native backend tests do not substitute for seeing and operating the actual player UI.
