# M3.5: Private LAN multiplayer

Version 0.11.0-alpha.1 adds explicitly enabled private IPv4 hosting to the existing independent human-session architecture. Local-only hosting remains the default on every server launch. The .NET gateway is the only LAN service; Angular DOM, local client APIs/libraries, Java player bridges and the authoritative XMage server retain their existing roles.

## Host and join

1. Extract the entire portable ZIP. Open **MTGO Next Server.exe**, or choose **Multiplayer → Host Multiplayer** in the application. Switching from an active offline game requires acknowledging its loss. Keep the server window open.
2. For same-computer play, keep local-only hosting. For LAN play, enable **Private LAN**, select the intended private IPv4 interface, acknowledge that restarting ends existing tables, and choose **Restart Hosting**. This deliberately creates a new authority generation; old games and player identities cannot be restored.
3. Read the displayed HTTPS address and full SHA-256 fingerprint. **Allow Private-network access** requests the narrowly scoped Windows firewall allowance. It refuses Public/unknown profiles. The application never changes the network profile or router. **Remove** removes only this installation/address's allowance. Moving/upgrading the portable folder changes the executable path: remove the old allowance from the old installation before deleting it, then explicitly allow the new one if needed.
4. Issue one personal code for each player and share each privately with its intended recipient. On another installation, open **MTGO Next Multiplayer.exe**. Enter the address, personal code and display name. **Review Server** decodes the code locally. Compare its complete fingerprint directly with the host through a trusted channel, explicitly acknowledge verification, then connect. A code containing a fingerprint does not independently establish the host's identity.
5. Import/build/select your own saved deck. Create a private game, or enter its separate game invitation and choose **Check Private Table**. The preview exposes only format, seat availability and expiry. Join, mark **Ready**, then the owner selects **Start Match**. Every mulligan, card, mana payment, target, priority response, combat choice and sideboard remains manual.

**Play Offline** uses the existing local engine and saved library without configuring multiplayer. Offline and hosted engines on the same computer cannot simultaneously occupy the native engine ports. Separate multiplayer client profiles have independent libraries and credentials. Use the **Players** menu to reopen an existing profile; a new window intentionally creates a different profile.

Closing a client leaves its native human session and clocks running. Reopen that profile and use **Reconnect/Open Battlefield** while the same authoritative service lives. An individual game concession and a native match quit remain separate explicit controls. Closing the server ends its games. A new generation rejects previous identities; cached snapshots cannot recreate a game.

**Use a New Player Code** requires an explicit acknowledgement, removes only that profile's local connection, and preserves its library/preferences. It does not concede, transfer or reclaim the old seat. Reconnect instead when retaining the current seat is intended.

## Network scope and evidence tiers

Only an active RFC1918 IPv4 Ethernet/Wi-Fi interface may be selected, with a prefix from /8 to /30. The gateway binds that exact address and 127.0.0.1 on TCP 5443, never a wildcard. LAN peers must belong to that selected private subnet. DNS addresses, IPv6, public IPv4 addresses, plaintext HTTP and router forwarding are outside this alpha. [Security](M35NetworkSecurity.md) describes the enforced boundaries.

| Environment | Evidence meaning |
| --- | --- |
| Two installation directories on one Windows OS | Independent packaged client processes, libraries, identities and manual UI gameplay; does not establish cross-machine play |
| WSL2 Linux guest → Windows gateway | Genuine isolated network/TLS authorization probe; does not run the Windows desktop or a complete remote match |
| Two isolated Windows OS installations | Not available in this environment; no such gameplay validation is claimed |
| Two physical computers | Not available/tested |
| Public internet | Unsupported; no public deployment approval |

The available host is Windows 11 Home Insider Preview build 26320. There is no installed second Windows VM, Sandbox executable or second physical machine. Windows Sandbox is restricted to supported editions according to [Microsoft's requirements](https://learn.microsoft.com/en-us/windows/security/application-security/application-isolation/windows-sandbox/). WSL2's installed Docker Desktop Linux guest provides a separate network stack; the Docker daemon and unrelated containers were not started. [Desktop evidence](M35DesktopValidation.md) records the precise results and artifact. No owner installation/debugging/playtesting is required.

Human Limited events, spectators, public matchmaking, native-peer crash restoration, account-based seat recovery and public internet hosting remain unavailable. Other constructed options retain their existing evidence tiers; selecting a format does not certify every card or a complete human match in that format.

## Repeatable local validation

`scripts/Build-Portable.ps1` produces the self-contained Windows ZIP with the separately manifest-verified firewall helper outside ASAR. External QA uses `spikes/xmage/m35-player.mjs --lan=<selected-private-ip>` and optional `--client-a=<installation>` / `--client-b=<installation>`. Add `--commander-four` for natural four-human play, `--recovery` for explicitly concession/quit-based fault checks, or `--lobby-lifecycle` for waiting-table ownership checks. These scripts never enter the packaged Player Mode. See the desktop report for package pointers, the isolated guest probe and preservation checks.

For this installed WSL guest, build `spikes/xmage/lan-probe/TransportProbe.csproj` self-contained for `linux-musl-x64` into `.local/m35/transport-probe/publish`, run `scripts/Prepare-LanProbe.ps1`, then add `--transport-probe` to the desktop QA command. The helper verifies two small [official Alpine GCC runtime packages](https://pkgs.alpinelinux.org/package/v3.22/main/x86_64/libstdc%2B%2B) by recorded SHA-256 and extracts only private QA library copies. It does not install packages, start Docker or change trust/firewall stores. The probe runs from the existing guest mount `/mnt/host/c/...` and receives only public CA/pin/address data. Initial missing-library/PEM-loading failures remain recorded; the corrected probe verifies TLS and negative boundaries. This Linux probe is absent from the Windows distribution.
