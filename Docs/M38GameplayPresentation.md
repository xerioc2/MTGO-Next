# M3.8 modern gameplay presentation

Baseline: **M3.7 / 0.13.0-alpha.1 / checkpoint 7db934a**. This milestone polishes gameplay before M3.9 tournaments and M4.0 leagues. Angular DOM, .NET, the isolated Java bridge and authoritative XMage rules remain in place. Arena/HEX are interaction/layout references, not sources of proprietary assets or code.

## Presentation contract

Accepted authorized snapshots apply immediately. Decoration cannot queue a snapshot, change a command, move a live action target, submit a response, auto-pass priority or lock a decision. Effects use bounded inert overlays; preferences, inspection, sound and animation are independent of rules state. New state/session changes, hidden-information changes, reduced-motion preference and teardown cancel incompatible effects.

Movement uses exact native UUIDs or unique explicit native parent references, never matching by card name/printing/log prose. Where native lineage is absent, show separate neutral arrivals/departures without pretending to know a destination or cause. Attachment effects use actual native `attachedTo` references, including foreign control and unresolved references. Life deltas are life changes, not inferred damage; marked damage comes only from the native card field. Combat and target paths come from native groups/offers/selections/stack targets.

## Implemented player-facing slice

* Refined battlefield/card/hand/zone hierarchy and stable, readable contextual controls.
* Bounded card/zone, Equipment/Aura attach/detach and tap feedback using decorative overlays.
* Native combat, life/marked-damage, stack and phase feedback; clear target/selection endpoints.
* Expandable visible-card inspection without granting any new action or hidden-card lookup.
* Opt-in original synthesized sound cues, muted by default, with volume and gesture/visibility lifecycle handling. No proprietary sound assets or remote audio.
* Preserve existing appearance/media preferences, reduced motion, manual controls and private/offline/Limited workflows. Remote artwork stays disabled; exact-printing authorized local art remains optional.

## Validation gates

Meaningful unit checks cover hidden-identity redaction, exact native lineage/attachments, rapid snapshot replacement/cancellation, stable hit targets, reduced motion and muted/gesture-bound audio. Operate the actual packaged UI for native attachment/zone/combat/target interactions, representative complete gameplay, four-player layout and private account/lobby recovery. Compare real screenshots at declared viewport sizes, verify inspection/preferences add no game POSTs, and run focused offline/Limited/media/upgrade/ordinary-launch regressions. Do not substitute synthetic screenshots for engine/card coverage or claim automated review as human usability/Arena-level certification.

Executed results and remaining gates are recorded in [desktop validation](M38DesktopValidation.md); the final archive and progress report follow the independently validated milestone. M3.9/M4.0 remain planned. The [capability matrix](XMageCapabilityMatrix.md) retains existing partial callback/format coverage.

`gameplay-effects.ts` derives presentation facts, `gameplay-feedback.ts` owns bounded inert decoration and `gameplay-sound.ts` owns original local audio. The compatibility `battlefield-feedback.ts` export preserves callers. Angular commits the authorized state before any decoration or audio is presented; no animation queue becomes a state source. A retired player-connection response cannot restore an older private view or redirect a new private-session startup into offline play.

External validation uses `spikes/xmage/m37-player.mjs --presentation-m38 --package-file=.local/m38-package.json`, with `--zones` for all 15 existing native zone purposes or `--commander-four --commander-targets` for the declared four-account scope. `m38-observer.mjs`, `m38-policy-checks.mjs` and `m38-regressions.mjs` remain outside the portable application. The harness checks the exact artifact and invocation; failed attempts are preserved separately. These commands are development/AI validation instructions, not requirements for a portable-app user.
