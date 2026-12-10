---
version: 1
slug: "src-renderer-index-html"
primary_target: "src/renderer/index.html"
related_targets: []
---

# Surface Brief: Main Inventory Workspace (`src/renderer/index.html`)

- **Visitor mode:** Operate
- **Audience & job:** Single offline Windows operator managing local inventory items (`PRD-XXXXX`, Name, Category, Product Group, Qty), tracking low/out-of-stock items, and bulk importing/exporting CSV/XLSX.
- **Primary action:** Add Product, quick `+`/`-` stock adjustment, inline quantity edit, and Import/Export CSV/XLSX.
- **Chosen direction:** Category Standard (`canon`) — clean white/slate desktop ledger (`#FFFFFF` / `#F8FAFC`) with crisp 1px `#E2E8F0` dividers, `#2563EB` primary actions, native Windows sans (`Segoe UI Variable`/`Segoe UI`) + `Cascadia Mono` tabular figures, and strict semantic stock status colors.

## Direction contract

THESIS: A dense, immediate spreadsheet-grade desktop inventory workspace that rejects decorative cards, marketing hero banners, and modal interruptions in favor of direct table manipulation.
OWN-WORLD: Crisp white table surface (`#FFFFFF`) over subtle slate chrome (`#F8FAFC`), 1px `#E2E8F0` hairline grid borders, `#0F172A` slate ink, `#2563EB` primary blue reserved for active selection and primary actions, and semantic badges strictly for In Stock (`#15803D`), Low Stock (`#B45309`), and Out of Stock (`#B91C1C`).
STORY: On launch, the operator sees every SKU, stock level, low-stock alert count, and search/filter controls immediately; they adjust stock with one click or keystroke, add/edit via a non-blocking slide-over drawer, and validate bulk imports in a pre-flight preview before any write commits.
FIRST VIEWPORT: Top command header (app identity, compact stock summary strip, Search, Import, Export, Settings, and `+ Add Product` primary button) over a slim filter bar (Category, Product Group, Stock Status pills) and a full-height scrollable inventory table (`PRD-XXXXX`, `Name`, `Category`, `Product Group`, `Qty` with `-` / input / `+` stepper, `Status`, and row edit/delete actions).
FORM: Category Standard (standing canon exit), position: canon, seed:d95b2f0640bf2e47.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance.
