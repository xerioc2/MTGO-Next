# M3.6: Cross-machine validation scope

The available host is **Windows 11 Home Insider Preview, build 26320**, one Windows installation on one physical machine. M3.6 repeated the environment inventory before modification. Hypervisor support exists, but `Get-VM`, `Get-VMSwitch`, Windows Sandbox, VirtualBox and VMware tooling were not installed/available. The only installed WSL2 distro is Docker Desktop Linux; it was initially stopped. No second physical computer or independent Windows guest was available.

Windows Sandbox is provided by supported editions such as Pro, Enterprise and Education; this host's Home edition is not such a test environment. See [Microsoft's Sandbox overview](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/). No Windows license/VM image was provisioned, no platform feature was enabled, and no hours-long unrelated infrastructure installation was attempted.

| Environment | What it can establish here |
| --- | --- |
| Two separate portable installation directories on this Windows OS | Independent executables/APIs, libraries, player credentials, selected decks and real native gameplay. **Same-OS evidence.** |
| Existing WSL2 Linux guest to selected Windows private IP | Separate network stack available, but **M3.6's custom-port attempt timed out without verified health**. Historical M3.5 transport success is separate; neither establishes Windows desktop gameplay. |
| Two independent Windows OS environments | Unavailable; **not validated** |
| Two physical Windows machines | Unavailable; **not validated** |
| Public internet | Unsupported and not deployed |

The host Ethernet profile remains Public (`192.168.1.196/24`); the WSL virtual interface (`172.28.112.1/20`) has no classified Private profile. Neither was changed. Actual Private-profile firewall/UAC success on a physical LAN is not established by a command-doubled policy test or same-host sockets. The test report must keep this gate open even if all packaged gameplay passes.

The initial M3.6 Linux guest probe to custom TCP **15443 timed out** before obtaining verified health state. That failed transport attempt is retained, not promoted to a successful isolated connection. Same-host Windows clients can reach the selected endpoint; that alone cannot prove that a firewall permits another machine/guest. No certificate bypass, Public-profile allowance or network-trust change was made to obtain a pass. The earlier M3.5 guest success on 5443 remains historical evidence only.

M3.6's portable tests use explicit LAN configuration, TCP **15443** and the exact full fingerprint, different imported human decks, native legal decisions, player-specific hidden views and clean shutdown. The new connection check performs only a bounded verified health GET; successfully connecting afterwards proves that checking did not consume the personal code. Actual executed outcomes, immutable artifact identity and failures are recorded in `Validation/M36-2026-12-06.json` and [LAN readiness](M36LANReadiness.md).

## Repeatable two-Windows gate when available

AI should extract the same ZIP independently in Windows A and B on an isolated trusted Private test network. Host A selects the actual interface/port, explicitly approves the narrow firewall allowance, and shares separate player codes plus its full fingerprint through a trusted channel. Both clients verify identity, authenticate separately, import/select distinct decks, ready and play a complete Modern match with native stack responses/combat. Disconnect/reopen B's existing profile without replay; verify the same native identity and living authority. Check wrong pins, expired/reused codes, outsider/wrong-seat requests, native-port unreachability and per-player hidden object IDs from B. Close clients/host and remove only the owned allowance. Retain native results, exact runtime pins, safe screenshots and both OS/network identities. This is an unexecuted gate here, not a request for owner testing.
