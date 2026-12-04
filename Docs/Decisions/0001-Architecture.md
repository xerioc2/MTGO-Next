# ADR 0001: Isolated integration and mock-first local host

Date: December 2, 2026. Status: Accepted for M0.

## Context

An independent MTGO engine/session interface has not been established. We need a working modern UI without depending on unverified SDK commands, accounts or process attachment.

## Decision

Use a .NET 10 modular monolith, immutable domain records and separate integration provider contracts. Implement a JSON fixture adapter first. Build the frontend with Angular 21, which supports installed Node 24 and TypeScript 5.9 according to the [Angular version matrix](https://angular.dev/reference/versions). Pin concrete resolved dependencies through the lockfile. Use HTTP commands and SSE complete snapshots on loopback. Ship no native desktop package in M0. Use xUnit for domain/adapter tests and Angular/Vitest for frontend tests.

## Alternatives and tradeoffs

- Direct SDK types in UI/services: quicker initial binding but leaks private process structures and constrains future official adapters. Rejected.
- SignalR: useful for richer bidirectional messaging, but adds client/server coordination unnecessary for current full snapshots. Deferred.
- Tauri: attractive lightweight sidecar host, but adds Rust, target packaging and process lifecycle work before integration feasibility is known. Candidate, not selected.
- WebView2/.NET: fewer language toolchains for a Windows-only product; compare with Tauri in a packaging prototype.
- SQLite: valuable for durable caches; unnecessary for a session-only four-card mock. Deferred.
- Canvas/SVG battlefield: useful specialized rendering, but DOM best supports accessible M0 interactions. Benchmark before changing.

## Consequences

M0 is runnable without MTGO and core tests do not depend on an SDK. It demonstrates architecture and interaction plumbing, not complete Magic play. Native lifecycle, high-volume virtualization, exported telemetry and live integration remain explicit follow-up work. No local inference of comprehensive legal actions is allowed.
