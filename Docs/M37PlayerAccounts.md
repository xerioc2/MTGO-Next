# M3.7 private-server player accounts

This milestone adds first-party accounts to the existing private .NET gateway. It does not create a public registration service, external identity provider or official MTGO account. Offline play remains account-free. See [desktop evidence](M37DesktopValidation.md) for executed results and artifact identity.

## Player workflow

Launch the desktop, choose Multiplayer and Join, then enter the host's private server address and full fingerprint. Review the identity and explicitly confirm comparison with the host before sending credentials. A remembered server supplies a previous address/pin/username, but changing or reviewing it still requires explicit trust confirmation. HTTPS, exact pin, hostname and certificate validity remain mandatory.

For account creation the host issues an independent personal enrollment code. Enter a 3–32 character ASCII username, display name of at most 32 characters and a unique 12–128 character password. No email is needed. Enrollment consumes its one-use, expiring host grant before account creation; a rejected or interrupted enrollment may need a fresh grant. Creation does not sign in automatically. Later sign-ins use the password without another enrollment code. An invitation admits a lobby member and cannot authenticate an account.

The account has an immutable GUID, distinct from its display name and native XMage player/session IDs. Matching another display name cannot acquire that account or seat. Guest personal-code access remains available through the earlier workflow; a guest is never silently promoted, renamed into an account or transferred to a new identity. Existing local decks remain in their original profiles.

## Authentication and storage

ASP.NET Core Identity `UserManager`, password validator, `PasswordHasher` and lockout support handle usernames, validation, hashing, rehashing and failed attempts. Identity v3 hashing uses the configured **210,000 PBKDF2 iterations**; passwords are not trimmed or stored. Five failed attempts lock an account for five minutes. The private single-writer JSON registry supplies an `IUserPasswordStore`, `IUserLockoutStore` and `IUserSecurityStampStore`; it is not a new password algorithm. [Identity configuration](https://learn.microsoft.com/en-us/aspnet/core/security/authentication/identity-configuration?view=aspnetcore-10.0) documents these framework services.

The framework's `AddBearerToken` handler issues protected opaque eight-hour tickets. A server-side session ID, account security stamp and engine generation are checked in addition to ticket authentication/expiry. There is no refresh endpoint, desktop shared client secret or OAuth provider claim. Signing in while a session is live requires explicit replacement; replacement and sign-out revoke the prior session. A replacement attaches only to that same account's owned living native seat. It never resends a game command.

Remember my account is optional. The local backend encrypts a remembered ticket using ASP.NET Data Protection with Windows DPAPI-protected keys in the current profile's restricted directory. The renderer receives lobby/identity DTOs, not bearer or refresh tokens. Passwords/enrollment codes clear after attempts and are never written to renderer storage, URLs or logs. Server bookmarks contain only address, reviewed pin and username. Legacy ACL-protected guest credential files remain readable and are encrypted on the next successful connection. [Data Protection key storage](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/configuration/default-settings?view=aspnetcore-10.0) explains the Windows protection boundary.

## Restarts and limits

Accounts, hashes, lockout metadata and lobby membership live in `%APPDATA%\MTGO Next Server\accounts-private\registry.json`, separate from engine run directories. Data Protection keys live beside it in `keys`. Paths reject links and use current-user-only ACLs and atomic replacement. Do not copy this private directory into a portable distribution or public evidence.

A gateway restart in the same engine generation retains ticket/session ownership and verified native bindings. A new engine run invalidates all transport sessions, old enrollment grants and old invitations. Signing back in with the same account restores membership and lobby metadata. An active old match is marked lost; native game memory is not recovered. Waiting lobbies reopen with readiness and deck submissions cleared. Bounded metadata receipts survive restarts, including an explicit uncertain status for interrupted operations.

The initial private server supports 64 accounts, 64 open persistent lobbies, eight native human sessions per engine run, 32 outstanding enrollment grants and 512 recent persistent mutation receipts. Native-session creation is serialized to enforce its resource bound. Authentication is not public-hosting certification. There is no password reset, administrative account deletion, account export, email recovery or multi-device concurrent seat control in this slice. A remembered ticket is bound to the Windows user's protected profile, not a portable cross-machine login.

The earlier [M3.6 online plan](M36OnlineArchitecture.md) proposed an external OIDC/system-browser flow. The owner's M3.7 request explicitly chooses private-server credentials without an external provider. That future public/OIDC design remains separate; this first-party password workflow is not an implementation of it.
