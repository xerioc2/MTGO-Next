# M3.7 named persistent private lobbies

Accounts can create a named private lobby, choose one of the existing seven constructed/Commander setup formats and select two humans or four for Commander. All format evidence tiers remain partial. Only membership-authorized lobbies appear in an account's directory; there is no anonymous lobby or player listing. Existing guest games retain their earlier separate native-table workflow.

The owner shares a high-entropy ten-minute invitation. Each admitted account becomes a persistent member. Only the owner sees or rotates/revokes the invitation. Account authentication, invitation admission, lobby membership and native joined-seat authorization are separate checks. A member reopens an accessible lobby without a new invitation. Closing a lobby revokes admission and removes its active selection from members; leaving removes only the caller's membership. An owner with other members must close the lobby explicitly rather than abandon it.

## Decks, readiness and gameplay

Each player imports/builds a deck in their own desktop library and explicitly selects its saved ID/revision for the lobby. The local backend maps exact native printing identities before upload. Other members see only selected/not selected and readiness; they cannot read another deck's entries, saved identity or private validation error. A changed submission clears only that player's readiness. Decks are staged until start: **selected is not a claim of native format legality**.

After every seat has selected a deck, signed in and explicitly marked Ready, only the owner may start. The gateway uses the existing verified Java create/join/start calls to submit those authorized decks to XMage and seat independent humans. It supplies no game rules or human decisions. Native deck/seat rejection is shown with a generic public explanation and private detail for its owner. The actual battlefield and all native decisions remain the M3.6.2 Angular DOM interface.

One serialized authority records a pending mutation receipt before work and checks expected lobby revisions. An identical known request returns its receipt without repeating native work; changing its contents under the same ID is rejected. Transport failure never retries a native create, join, start, rules action or quit. A partially prepared uncertain native table may require explicit owned-service restart; it is not relabeled as a playable or restored match. Definitively failed preparation must confirm closure of known waiting native seats before lobby reuse.

Native match results are read from XMage and remain distinct from concessions, explicit quits, lobby closure and engine loss. Return to Lobby is enabled only after native completion, acknowledged closure, definite failed preparation or an explicitly lost engine. It preserves membership and the last result while clearing native joins, readiness and deck submissions for the next match. No new match starts just because a UI reloads.

## Persistence and recovery

The private registry persists lobby ID/name/format/count/owner/membership, lifecycle, private staged deck uploads, bounded mutation receipts and native binding metadata. It never stores arbitrary engine objects or serializes hidden opponent views into lobby DTOs. Account/player IDs are independent of native seat display order.

Normal server restart retains waiting lobby metadata and membership, invalidates old grants/invitations/sessions, and clears readiness/submissions. A match from an ended engine generation is explicitly **lost**, with no invented winner. Cached views cannot reconstruct it. Members can sign in again, acknowledge Return to Lobby and select decks afresh. A gateway-only restart can preserve the same living native authority; bridge/engine crash restoration and human multiplayer Limited remain separate capability gaps.

Private LAN remains opt-in on the selected interface. Only the HTTPS gateway can bind that interface; native remoting, H2, bridges and operator control remain local. No new firewall allowance, public ingress or network scanning is part of this milestone. [Security evidence](M37SecurityValidation.md) and [desktop evidence](M37DesktopValidation.md) distinguish actual checks from these contracts.
