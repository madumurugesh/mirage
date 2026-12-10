# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Electron.js desktop application for Windows (Vite + React + TypeScript renderer, Node main process, zero-native-compile SQLite persistence, packaged with `electron-builder` as NSIS installer and portable `.exe`).

## Users

Single operator managing local parts/goods stock offline on a Windows PC (typical workspace: bench, stockroom, or desk under indoor office/workshop lighting; repeated daily lookups, quick count adjustments, and spreadsheet imports/exports).

## Product Purpose

Provide a fast, 100% offline Windows inventory ledger to track items (`PRD-XXXXX`, Name, Category, Product Group, Qty), spot low-stock and out-of-stock items at a glance, adjust counts with atomic `+`/`-` controls, and import or export clean CSV and XLSX spreadsheets without network dependencies or decorative UI clutter.

## Positioning

A focused spreadsheet-database hybrid for one operator: zero cloud accounts, zero sync conflicts, strict insert-only bulk import with pre-flight validation and duplicate detection, and crash-safe local persistence in `%APPDATA%\mirage`.

## Operating Context

- Runs locally on Windows 10/11 (x64) with zero internet connectivity.
- Keyboard-friendly desktop operation: quick search, multi-filter views, rapid `+`/`-` clicks, inline quantity editing, and bulk CSV/XLSX import/export.
- Data lives in `%APPDATA%\mirage` with in-app backup/restore and one-click folder access.

## Capabilities and Constraints

- **Product ID / Code (`PRD-XXXXX`):** Single unique auto-generated 5-character random code using Crockford Base32 (`0-9`, `A-Z` excluding `I`, `L`, `O`, `U`); never sequential, never user-editable.
- **Name:** Required product name string.
- **Category:** Required field with 1-click `Active` / `Passive` quick-select presets or custom text.
- **Product Group:** Text field with case-insensitive normalized autocomplete from existing groups.
- **Qty:** Non-negative whole integer (`>= 0`); `Qty = 0` is `Out of Stock`.
- **Stock Thresholds:** Global configurable low-stock threshold (default `<= 5`) plus optional per-item threshold override; `Qty = 0` always takes precedence as `Out of Stock`.
- **Bulk Import (CSV & XLSX):** Must ignore any product code or status column in uploaded files and auto-generate fresh unique `PRD-XXXXX` codes; runs a mandatory Pre-Flight Preview checking decimal/negative `Qty`, missing required fields, formula errors, and duplicate `(Name, Category, Product Group)` warnings.
- **Bulk Export (CSV & XLSX):** Full or filtered inventory export including derived `Status`, protected against CSV/Excel formula injection (CWE-1236) at the export boundary without altering stored names.
- **Packaging:** NSIS Windows installer (primary) and portable `.exe` (secondary).

## Brand Commitments

- Application name: **Mirage**
- UI directive: Minimal, clean desktop utility with zero "AI slop" / decorative clutter (`Operate` mode).
- Visual direction (user-selected): **Category Standard** — clean white/slate desktop table (`#FFFFFF` / `#F8FAFC`), rounded-rect `6px` chips and badges (no pills), subtle column header/badge color accents, custom dropdowns, centered modal dialogs for Add/Edit and Settings, self-hosted **Plus Jakarta Sans** + `Cascadia Mono`, standard blue (`#2563EB`) primary actions, and semantic stock colors (`In Stock`, `Low Stock`, `Out of Stock`).

## Evidence on Hand

- Confirmed requirements and architectural decisions in `concepts_brief.md`.
- Greenfield workspace (`c:\dev\projects\mirage`) with no existing screenshots, logos, or real inventory data supplied by the user; sample/demonstration fixtures used during verification will be labeled synthetic or kept strictly in tests/dev seed helpers.

## Product Principles

1. **Zero Silent Corruption:** Reject decimal/negative quantities on import, guard CSV exports against formula injection only at serialization, and execute rapid `+`/`-` deltas atomically.
2. **Speed Over Ceremony:** Keep primary workflows (search, filter, `+`/`-`, inline quantity edit) reachable from the main table without blocking modals.
3. **Clear State Distinction:** Keep `Category` (`Active`/`Passive`/custom) visually separate from `Stock Status` (`In Stock`, `Low Stock`, `Out of Stock`).
4. **Offline Durability:** Store data safely in `%APPDATA%\mirage` with explicit backup/restore controls so upgrades or portable `.exe` moves never strand inventory.
