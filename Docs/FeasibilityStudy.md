# Feasibility study

Research date: December 2, 2026. Evidence below is documentation/source inspection, not an executed SDK integration. Mutable upstream links are discovery references; no release/commit compatibility is certified.

## Principal blocker

No authorized independent rules-engine/session interface was verified. MTGOSDK operates through the official client process; it is not a replacement engine or documented server SDK. Its README describes ClrMD and injected debugger/remoting machinery. That mechanism requires separate authorization review under this project's constraints; M0 does not install or invoke it. [SDK repository and README](https://github.com/videre-project/MTGOSDK).

## Architecture evidence

The SDK Client reference depicts MainUI, a UI dispatcher, CLR/JIT, and remote object access. This supports a managed client architecture but is not an official complete component map. WPF coverage, exact current .NET Framework versions and the executable boundary of every component remain unverified. [Client reference](https://github.com/videre-project/MTGOSDK/blob/main/docs/reference/client.md).

The connection guide waits for MTGO process, login and readiness and handles process crashes. Operating without the visible legacy window is not equivalent to operating without the process; supported headless interactive gameplay was not established. [Lifecycle guide](https://github.com/videre-project/MTGOSDK/blob/main/docs/reference/connection-lifecycle.md).

The GameTracker example explicitly expects an existing process and accesses its history. BasicBot and CollectionTracker exist in the examples tree, but their existence does not demonstrate a complete replacement match controller. [Example source](https://github.com/videre-project/MTGOSDK/blob/main/examples/GameTracker/Program.cs), [examples](https://github.com/videre-project/MTGOSDK/tree/main/examples).

We treat official servers and rules implementation as authoritative. The inspected public material does not prove which individual rules computations execute on the server versus in the client, or expose an independently reusable engine. This boundary remains an integration research question, not an implementation assumption.

## Capability assessment

See [SDKCapabilityMatrix.md](SDKCapabilityMatrix.md). Documentation provides substantial observation APIs. Complete legal-action enumeration, command execution, target/modal decisions, trigger ordering and competitive recovery are not proven by event callbacks. No live feature is runtime verified in this project.

The SDK recommends tracking current source and regenerating bindings for MTGO changes; a stable supported-client-version range was not established. Do not imply all versions are compatible. Pin an SDK commit and exact MTGO build only after an authorized compatibility exercise. [Build/version guidance](https://github.com/videre-project/MTGOSDK#installation).

The issue index was inspected but did not provide a verified client-replacement support commitment. No issue discussion is treated as permission or a compatibility guarantee. [Issues](https://github.com/videre-project/MTGOSDK/issues).

## Licensing and authorization

MTGOSDK reports Apache-2.0 licensing. That license covers SDK code, not MTGO software, game services, trademarks or card artwork. No SDK code is incorporated in M0. The SDK's interoperability assertions are its authors' position, not an authorization grant for this project. [License](https://github.com/videre-project/MTGOSDK/blob/main/LICENSE).

The official EULA governs software and account/service use and includes restrictions relevant to modification and reverse engineering. No conclusion about statutory exceptions is made here. Obtain permission and qualified review before live experiments; do not infer permission from open-source availability. [Official EULA](https://www.mtgo.com/eula).

## Realistic implementation options

1. **Proceed now:** independent UI, domain contracts and deterministic mock interaction fixtures. Fully achievable without MTGO.
2. **Conditional bridge:** authorized SDK observation and individually verified commands while retaining the official process. Fragile version coupling and complete gameplay coverage remain substantial risks.
3. **Preferred independent future:** official documented account, game-state and command APIs, explicitly authorized by the service owner. No such usable contract was established in this investigation.
4. **Do not pursue:** unofficial protocol emulation, access-control bypass, patching/injection implementation or rebuilding the rules engine.

M6 cannot be promised. The modern frontend can progress while the independent-client integration remains gated.
