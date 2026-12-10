# Portable Windows playable alpha

Current local delivery is **0.18.0-alpha.1, Windows x64**. [M4.2 validation](M42Validation.md) records the immutable ZIP/hash and exact acceptance scope. Extract the entire archive. **MTGO Next.exe** retains offline play; **MTGO Next Server.exe** hosts the private service, and **MTGO Next Multiplayer.exe** opens an independently authenticated player desktop. Required runtimes are bundled; no developer tools are required to run the distribution. Private tournaments and [consent-aware capture instructions](M42Broadcast.md) reuse the [account/lobby foundation](M37PlayerAccounts.md). Player decisions remain manual. The alpha is local, unsigned and unpublished; clean-install, public-hosting and two-Windows certification remain separate gates. Earlier version sections below retain their historical scope.

The historical **0.9.0-alpha.1, Windows x64** delivery is recorded in [M3.3 validation](M33GameplayValidation.md), with its exact ZIP/hash, gameplay, release checks, preserved data and remaining limitations. Its choice/consent and collection workflows retain manual Player Mode, local-only services and recovery/security.

The 0.7.0 portable alpha adds native M10 Booster Draft Swiss/Elimination and Cube Tutor 360 Pauper Swiss: manual current-pack selection/confirmation, native timers and mandatory timeout outcomes, independent native computer picks, the shared Limited editor, separate saved deck copies, matches and event results. Start with **Match → Draft / Cube**. [Draft validation](DraftValidation.md) records the exact current ZIP, completed pod/event configurations and regressions. Sealed remains available through **Play Sealed / Limited**; [Sealed validation](SealedValidation.md) preserves its historical 0.6.0 evidence. Cold engine closure cannot resume an active event from its pool cache. Earlier version sections below remain historical.

The M3.1 delivery was **MTGO Next 0.7.0-alpha.1, Windows x64**, a local portable application. The retained architecture bundles Electron, the Angular production build, a self-contained .NET 10 backend/supervisor, Temurin Java 21 and the pinned XMage runtime. Running it requires no .NET SDK/runtime installation, Node, npm, JDK, terminal or development server. The build machine still requires development tools; those are separate from the distributed application.

M2.9 added [Commander roles and native two/four-seat play](CommanderIntegration.md). Use explicit Commander/Background/Companion import headers or the Deckbuilder role controls, then select Commander and two/four players in Match. [Commander validation](CommanderValidation.md) distinguishes complete games from initialized variants and lists remaining limits. The 0.4.0/0.5.0 evidence remains historical; current artifact/check counts are in [Sealed validation](SealedValidation.md).

This is a partial two-player constructed client against XMage's computer opponent. Standard, Pioneer, Modern, Legacy, Vintage and Pauper each completed a representative native match in the historical 0.6.0 build. [Current Draft validation](DraftValidation.md) records regressions on the 0.7.0 artifact. The [multi-format report](MultiFormatAlpha.md) and [capability matrix](XMageCapabilityMatrix.md) distinguish selectable workflow, native validation and actual gameplay evidence; they do not certify every card or decision.

1. Extract the ZIP, open **MTGO Next.exe** and wait for **XMage ready**.
2. Open **Deckbuilder** to browse the pinned native catalog, create/edit a deck, or import `.txt`/`.dck`/pasted text. Choose a format, save and inspect real rules; optional **All printings** selects exact identities. Unknown cards/printings are explained before saving.
3. Open **Match**, expand **Deck library and new match**, select the saved deck and constructed format, choose **XMage computer**, then **Validate deck and start match**. The engine validates both decks. [Validated example lists](Examples/Constructed/Standard.txt) are stored with the documentation for all six formats.
4. Use the currently offered controls for mulligans, spells, mana, targets, priority, combat, choices, piles and sideboarding. Hover/focus/pin inspects cards. Unsupported decisions pause explicitly.

There is no normal-player autoplay, priority auto-pass or seeded fixture. The computer acts only for its own seat. Automated test strategies live in separate repository QA scripts and are not shipped as application assets. Deck validation and temporary sideboarding preserve the saved original. Mock replay remains available through the existing source selector.

Saved data lives under `%APPDATA%\MTGO Next`, independently of the extracted folder. The trusted desktop launcher supplies this absolute directory through `--AppDataRoot`; development keeps its existing `.local` defaults. The packaged profile and development profile are separate. Moving or replacing the portable folder preserves the packaged library. Credentials/recovery data use owner-restricted directories; native recovery keys are wrapped by Windows DPAPI and recovery metadata remains encrypted.

The client currently uses fixed loopback ports **4200, 5274, 5280, 17181 and 17182**, plus owned native callback sockets. It refuses an occupied port instead of adopting or terminating another application. One local engine/application instance is supported. Closing the window prompts before ending an active local match. Ending/restarting the rules engine loses the active game; snapshots cannot reconstruct it. A bounded bridge-only restart can restore the same still-running engine/table/player without replaying uncertain actions. **Reconnect** in the desktop menu repairs pairing and reads fresh state.

## Architecture and security

```text
Electron main process: pinned startup, protected pairing, window/port/process ownership
  Angular DOM renderer (sandbox, context isolation, no Node integration)
    -> same-origin loopback static/API proxy
      -> existing self-contained .NET API and XMageAdapter
        -> authenticated loopback JSON bridge
          -> existing SessionImpl/JBoss native interfaces -> local XMage engine
```

The .NET API remains the main application backend. Domain/application contracts are independent of Java. `IEngineCapabilityProvider` adds read-only typed metadata; `GameSnapshot`, `EngineDecision`, `GameAction` and `GameCommand` retain the existing immutable state/decision path. Full Java objects/serialization never reach Angular. Native data is projected from the authorized player view and validated again in .NET. Animations do not create game state or legal actions.

Electron main obtains the one-use pairing grant, redeems it against the existing authenticated backend and installs an **HttpOnly, SameSite=Strict** session cookie with [Electron's main-process cookie API](https://www.electronjs.org/docs/latest/api/cookies). Grants are not included in desktop renderer URLs, launch arguments, preload IPC or logs. Development's browser-pairing helper is preserved. The only preload interface is fixed version/Player Mode metadata and a sender/main-frame/origin-checked reconnect operation. It cannot read files, choose endpoints, launch programs or submit gameplay.

Navigation, popups, webviews, permissions and off-origin network access are restricted. Production styles use normal stylesheet loading, avoiding an inline script exception to CSP. API/bridge authentication, exact Host/Origin checks, size limits and hidden-information protections remain in place. The desktop supervisor forces `play`, `MTGONEXT_PLAYER_MODE=1` and disabled test controls; inherited tracing/plugin/JVM override settings are removed from children. Native dialogs are centrally classified: supported generic decisions or explicit pause, including previously unhandled user-request dialogs.

The supervisor verifies the runtime manifest, pins engine jars/configuration and checks the writable engine cache on each launch. It launches absolute bundled executables into owned Windows kill-on-close jobs, observes its desktop parent, limits bridge restoration, rotates bridge generations and cleans its own credentials. Normal desktop exit waits for bounded supervisor cleanup rather than exiting while credential removal is unfinished. The named mutex is held on the synchronous entry thread across asynchronous work. Normal and diagnostic launchers retain M2.7.1's message-bounded serialization correction and the same depth/reference/array/byte limits. No new endurance run was initiated.

Release limitations remain: the package is unsigned; hashes are integrity checks, not publisher authentication; child assignment occurs just after process creation rather than suspended creation-time containment; loopback HTTP/native remoting and owner-only bootstrap files are not an isolation boundary against same-user malware/admin; fixed shared localhost ports and the upstream native deserialization boundary remain. Backend-process failure stops the desktop cohort rather than offering automatic backend restart. This is a local alpha, not authorization to expose/publicly deploy the native server.

## Build and repeatable validation

From the repository, with build dependencies installed:

```powershell
dotnet test
cd src/frontend
npm.cmd test
npm.cmd run build
cd ../..
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Test-XMageBridge.ps1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Build-Portable.ps1
```

Desktop package dependencies are pinned by `src/desktop/package-lock.json`; use `npm.cmd ci` there on a fresh build machine. The portable script expects the separately prepared, hash-pinned XMage distribution under the existing spike runtime path. It checks all 86 jars, downloads/checks the exact Java JRE if uncached, exports the full public native card catalog when its pin changes, compiles the isolated production bridge, publishes both .NET processes self-contained, packages the release UI/shell and creates a ZIP in a fresh `.local/portable/<build>/` directory. `.local/portable-current.json` records its exact path, SHA-256 and size. Runtime binaries/full upstream sources remain outside tracked application source.

Versions: Electron **45.6.1**, packager **20.3.1**, Temurin **21.0.13.1+2-LTS** (archive SHA-256 `e15ee1e54a5a3b38027a09cedfa87bc3348d7dd3ce50866dd3d9671d7fffc6c1`), XMage **1.4.63-V2**, build **2026-11-17 17:59**. The inspected source revision is **3094d3759325641498c084f912e33b2149e65143**; the distributed binary's Git SHA remains unverified, with jar hashes pinned separately.

External QA scripts `spikes/xmage/desktop-player.mjs` and `desktop-lifecycle.mjs` drive the actual extracted executable using Playwright Electron, not a development-server substitute. Set `.local/desktop-test-package.json` to `{ "executable": "<absolute extracted EXE>", "archive": "<absolute ZIP>", "sha256": "<ZIP SHA-256>" }`, then run the player script followed by lifecycle. They require the existing isolated QA Playwright installation, which is absent from the portable package. Their isolated `--qa-data-root` selects storage only; it does not enable engine fixtures, decision automation or fault routes in the application.

Executed evidence is summarized in [Desktop-Alpha-2026-12-04.json](Validation/Desktop-Alpha-2026-12-04.json). Automated checks do not establish human usability, clean-VM compatibility, SmartScreen behavior or every supported Windows version. Restricting PATH/removing JAVA_HOME and DOTNET_ROOT, inspecting live executable paths and launching the exact extracted ZIP establish this workstation's runtime independence, not an untouched-machine certification.

The final **0.4.0** ZIP is **393,123,466 bytes**, SHA-256 `745e96da89e5d8230621ae1abc753ddae35160813cdc81be8f130984b034df91`. Its six representative matches completed **13 games / 1,946 explicit decisions in 203.880 seconds**, with zero page errors. The eight lifecycle/security checks passed with zero gameplay submissions. **84 .NET / 60 frontend / 10 native checks** passed, and Angular production output totals **276,752 bytes**. The [0.4.0 evidence](Validation/MultiFormat-Alpha-2026-12-05.json) records per-format outcomes and independent failed QA attempts. The earlier [0.3.0 evidence](Validation/Desktop-Alpha-2026-12-04.json) remains unchanged.

For current multi-format QA, set `.local/multiformat-package.json` to the extracted EXE/ZIP/SHA and run `node spikes/xmage/multiformat-player.mjs`, followed by `node spikes/xmage/desktop-lifecycle.mjs --multi-format`. The separate short `desktop-recovery.mjs` checks a bridge-only restoration of a Pioneer game. These repository scripts are absent from the portable runtime.

Initial validation failures are retained and corrected: XML attributes were misread as elements; asynchronous mutex release violated Windows thread ownership; shutdown could write to an exited supervisor or finish before credential removal; Angular critical-style loading conflicted with CSP; the capability route was missing from the authenticated bridge allowlist; an idle lobby opened a game stream before a GameView existed; and a boolean summary handler prevented the loaded format panel from closing. The corrections preserve authentication and CSP rather than relaxing them. Lifecycle harness corrections included transmitting a real hostile Host header, reading diagnostics inside the `bridge` envelope, distinguishing removed/revoked cookies, avoiding a polling/repair race and waiting explicitly for healthy UI after native navigation. A hidden-window screenshot was omitted; gameplay screenshots remain separate. One earlier visible window closed without a recorded service failure and its cause remains unproven.

## Distribution and remaining product work

The local ZIP includes Electron/Chromium notices, the complete bundled JRE legal directory, XMage's MIT notice, existing dependency notes and exact pins. XMage's root license does not cover third-party jars or Magic names/text/artwork. Full dependency/source-obligation review (including the previously unidentified JSPF terms), corresponding-source fulfillment, code signing and public-release packaging remain incomplete. No artifact was pushed or published, and this local alpha is not redistribution clearance. No proprietary HEX/MTGO artwork or source is used; artwork remains original placeholders.

Next feature work is broader native decision/card variants, commander/companion deck roles, and verification of the separate X-mana callback rather than inferring it from X-amount prompts. Commander/multiplayer need seat/deck-role/command-zone workflows and multi-seat views. Limited needs authorized pack/pick/pool construction and tournament transitions. Full tournament, spectator/replay, remote-human matchmaking, competitive stop/yield policies and accessibility coverage remain unavailable or incomplete. Keep these gaps visible in the capability matrix and actual UI. Reserve multi-hour endurance for later beta/release readiness or a demonstrated critical-defect reproduction.
