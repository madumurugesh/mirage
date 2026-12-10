---
name: Mirage
description: High-density offline Windows desktop inventory ledger in crisp slate, ledger blue, and restrained semantic/taxonomy tints.
colors:
  ledger-blue: "#2563eb"
  ledger-blue-hover: "#1d4ed8"
  ledger-blue-deep: "#1e40af"
  selection-ice: "#eff6ff"
  selection-border: "#bfdbfe"
  selection-focus-border: "#93c5fd"
  cat-active-ink: "#0369a1"
  cat-active-wash: "#f0f9ff"
  cat-active-edge: "#bae6fd"
  teal-ink: "#0f766e"
  teal-wash: "#f0fdfa"
  teal-edge: "#99f6e4"
  paper-white: "#ffffff"
  slate-chrome: "#f8fafc"
  slate-mist: "#f1f5f9"
  slate-hairline: "#e2e8f0"
  slate-border: "#cbd5e1"
  slate-ink: "#0f172a"
  slate-deep: "#334155"
  slate-secondary: "#475569"
  slate-muted: "#64748b"
  stock-in-ink: "#166534"
  stock-in-wash: "#f0fdf4"
  stock-in-edge: "#bbf7d0"
  stock-in-dot: "#16a34a"
  stock-low-ink: "#92400e"
  stock-low-wash: "#fffbeb"
  stock-low-edge: "#fde68a"
  stock-low-dot: "#d97706"
  stock-out-ink: "#991b1b"
  stock-out-wash: "#fef2f2"
  stock-out-edge: "#fecaca"
  danger-red: "#dc2626"
  danger-red-hover: "#b91c1c"
typography:
  headline:
    fontFamily: "\"Plus Jakarta Sans\", \"Segoe UI Variable Text\", \"Segoe UI\", system-ui, -apple-system, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: "-0.02em"
  title:
    fontFamily: "\"Plus Jakarta Sans\", \"Segoe UI Variable Text\", \"Segoe UI\", system-ui, -apple-system, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: "-0.01em"
  body:
    fontFamily: "\"Plus Jakarta Sans\", \"Segoe UI Variable Text\", \"Segoe UI\", system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "\"Plus Jakarta Sans\", \"Segoe UI Variable Text\", \"Segoe UI\", system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: "0.01em"
  mono:
    fontFamily: "\"Cascadia Mono\", \"Consolas\", ui-monospace, monospace"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1.45
    fontFeature: "\"tnum\" 1"
rounded:
  xxs: "2px"
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
spacing:
  xs: "6px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "20px"
components:
  button-primary:
    backgroundColor: "{colors.ledger-blue}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "34px"
  button-primary-hover:
    backgroundColor: "{colors.ledger-blue-hover}"
  button-secondary:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "34px"
  button-danger:
    backgroundColor: "{colors.danger-red}"
    textColor: "{colors.paper-white}"
    rounded: "{rounded.sm}"
    padding: "0 9px"
    height: "28px"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.slate-secondary}"
    rounded: "{rounded.sm}"
    padding: "0 9px"
    height: "28px"
  input-field:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.sm}"
    padding: "0 10px"
    height: "34px"
  select-trigger:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.slate-ink}"
    rounded: "{rounded.sm}"
    padding: "0 10px 0 12px"
    height: "34px"
  status-chip:
    backgroundColor: "{colors.slate-chrome}"
    textColor: "{colors.slate-secondary}"
    rounded: "{rounded.sm}"
    padding: "0 11px"
    height: "32px"
  status-chip-active:
    backgroundColor: "{colors.selection-ice}"
    textColor: "{colors.ledger-blue-hover}"
  page-button:
    backgroundColor: "{colors.paper-white}"
    textColor: "{colors.slate-secondary}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "30px"
  page-button-active:
    backgroundColor: "{colors.ledger-blue}"
    textColor: "{colors.paper-white}"
  table-container:
    backgroundColor: "{colors.paper-white}"
    rounded: "{rounded.md}"
  modal-dialog-sm:
    backgroundColor: "{colors.paper-white}"
    rounded: "{rounded.lg}"
    width: "500px"
  modal-panel:
    backgroundColor: "{colors.paper-white}"
    rounded: "{rounded.lg}"
    width: "780px"
---

# Design System: Mirage

## Overview

**Creative North Star: "The Offline Workbench Ledger"**

Mirage is a Windows desktop inventory utility designed for a single offline operator working under bright office or workshop lighting. Its visual language follows a crisp Category Standard desktop-ledger model: pure white table cells anchored inside cool slate chrome, hairline column and row dividers, subtle cool-tinted header differentiation, and zero marketing ornament. Every surface optimizes for immediate scanning of product codes, categories, product groups, stock quantities, and low-stock exceptions from a single paginated ledger.

Density is calibrated for rapid daily lookup and keyboard-friendly adjustment. Primary actions and rounded-rectangle status filter chips sit in a persistent command bar above a full-height scrollable ledger table with an anchored pagination footer, while secondary workflows—creating or editing a product, adjusting global thresholds and backups, or validating bulk spreadsheet imports—open in centered modal dialogs (`500px` compact form dialogs and `780px` pre-flight import previews) rather than side drawers. Color carries strict operational meaning: blue drives commitments and SKU identity, cool sky/teal hues distinguish taxonomy columns from neutral structure, and green/amber/red are reserved exclusively for stock health and destructive confirmation.

**Key Characteristics:**
- Crisp white ledger surface (`#ffffff`) framed by cool slate chrome (`#f8fafc`) and subtle 1px vertical/horizontal cell gridlines (`#e2e8f0` / `#f1f5f9`).
- Self-hosted variable `Plus Jakarta Sans` UI typography paired with `Cascadia Mono` tabular numerals for `PRD-XXXXX` codes, quantities, and pagination controls.
- Uniform rounded-rectangle geometry (`6px` radius) across filter chips, status badges, category/group tags, buttons, and inputs—eliminating pill shapes completely.
- Column-differentiated header and taxonomy tints (`#eff6ff` for Product ID, `#f0f9ff` for Active Category, `#f0fdfa` for Product Group) clearly separated from semantic In/Low/Out stock health badges.
- Centered modal dialogs (`500px` and `780px`) and custom-styled dropdown menus (`CustomSelect`) replacing native browser `<select>` popups.

## Colors

The palette pairs a cool-slate neutral architecture with Ledger Blue for commitment actions, cool sky/teal taxonomy tints for structural column differentiation, and three semantic stock-health triads.

### Primary
- **Ledger Blue** (`#2563eb`): Primary CTA fills (`Add Product`, `Create Product`, `Save Settings`, `Import`), the `MirageLogo` icon tile, active pagination page buttons, native `accent-color` for checkboxes, active focus outlines, and text caret accents.
- **Ledger Blue Hover** (`#1d4ed8`): Hover fill on primary buttons, foreground text on active filter chips/options and bulk bars, and `PRD-XXXXX` code badge text.
- **Ledger Blue Deep** (`#1e40af`): `Product ID` sticky table column header text on `#eff6ff`.
- **Selection Ice** (`#eff6ff`): Soft blue wash for selected table rows, `Product ID` column header and `.code-badge` fill, active `All` status filter chips, bulk selection toolbars, and selected `CustomSelect` options.
- **Selection Border** (`#bfdbfe`): 1px border on `.code-badge`, bulk selection bars, and the chevron accent inside `MirageLogo`.
- **Selection Focus Border** (`#93c5fd`): 1px border on active `.status-chip.is-active` filter tabs.

### Secondary (Taxonomy Differentiation)
- **Active Category Triad** — **Cat Active Ink** (`#0369a1`), **Cat Active Wash** (`#f0f9ff`), **Cat Active Edge** (`#bae6fd`): `Category` column header tint (`#f0f9ff` / `#0369a1`) and `Active` category chips (`is-cat-active`).
- **Passive Category Pairing** — **Slate Deep** (`#334155`), **Slate Mist** (`#f1f5f9`), **Slate Border** (`#cbd5e1`): Neutral slate chip (`is-cat-passive`) for `Passive` components.
- **Product Group & Custom Category Triad** — **Teal Ink** (`#0f766e`), **Teal Wash** (`#f0fdfa`), **Teal Edge** (`#99f6e4`): `Product Group` column header (`#f0fdfa` / `#0f766e`), custom category chips (`is-cat-custom`), and `.group-chip` text (`#0f766e` on `#f8fafc` with `#e2e8f0` border).

### Neutral
- **Paper White** (`#ffffff`): Primary table surface, command header, modal dialogs, popover/select menus, and form controls.
- **Slate Chrome** (`#f8fafc`): Outer application shell background, filter toolbar, pagination footer, resting `.status-chip` fills, `Qty`/`Status` column headers, modal footers, and stepper side buttons.
- **Slate Mist** (`#f1f5f9`): Default sticky `thead` background, subtle vertical `tbody td` column dividers, hover fills on buttons/chips/menus, and empty-state icon wells.
- **Slate Hairline** (`#e2e8f0`): Structural dividers across top/filter/pagination bars, table row bottoms, sticky header column borders, and modal seams.
- **Slate Border** (`#cbd5e1`): Higher-contrast 1px stroke for interactive control boundaries (buttons, text inputs, `CustomSelect` triggers, quantity steppers, and scrollbar thumbs).
- **Slate Ink** (`#0f172a`): Primary product names, headings, form inputs, quantity stepper text, and dark undo-toast background.
- **Slate Deep** (`#334155`): `Status` column header text, `Passive` category chip text, and toast hover button background.
- **Slate Secondary** (`#475569`): Resting filter chips, sticky column headers, pagination info text, and ghost button labels.
- **Slate Muted** (`#64748b`): Search/chevron icons, helper hints, empty ungrouped dashes (`—`), custom threshold hints (`≤N`), and popover section labels.

### Semantic Status
- **In Stock Triad** — **Stock In Ink** (`#166534`), **Stock In Wash** (`#f0fdf4`), **Stock In Edge** (`#bbf7d0`), **Stock In Dot** (`#16a34a`): Used for `In Stock` status chips/badges and `New Valid` counts in the pre-flight import modal.
- **Low Stock Triad** — **Stock Low Ink** (`#92400e`), **Stock Low Wash** (`#fffbeb`), **Stock Low Edge** (`#fde68a`), **Stock Low Dot** (`#d97706`): Used for `Low Stock` chips/badges, low-stock stepper numbers (`is-low`), warning alert banners, and `Potential Duplicates` import counts, paired with subtle `#fffdf5` / `#fef9e7` row highlighting.
- **Out of Stock & Danger Triad** — **Stock Out Ink** (`#991b1b`), **Stock Out Wash** (`#fef2f2`), **Stock Out Edge** (`#fecaca`), **Danger Red** (`#dc2626`), **Danger Red Hover** (`#b91c1c`): Used for `Out of Stock` chips/badges, `Out of Stock` stepper numbers (`is-out`), `#fff9f9` / `#fef2f2` row highlights, validation errors, and destructive `Delete Selected` buttons.

### Named Rules
**The Semantic Isolation Rule.** Green, amber, and red tints are restricted strictly to stock health indicators, import validation states, and destructive deletion controls; SKU, Category, and Product Group columns use cool blue/sky/teal/slate hues so taxonomy never competes with stock urgency.
**The Blue-for-Commitment Rule.** Ledger Blue (`#2563eb`) appears only on primary commitment actions, active page buttons, focus rings, native checkboxes, and the `MirageLogo` tile—never as decorative section banners or multi-card backgrounds.

## Typography

**Display / Headline Font:** `"Plus Jakarta Sans", "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif` (self-hosted variable `.woff2`, weights `400–700`)
**Body Font:** `"Plus Jakarta Sans", "Segoe UI Variable Text", "Segoe UI", system-ui, -apple-system, sans-serif`
**Mono Font:** `"Cascadia Mono", "Consolas", ui-monospace, monospace`

**Character:** Crisp geometric human-scale sans-serif (`Plus Jakarta Sans`) engineered for dense interface legibility, paired with `Cascadia Mono` tabular numerals so every `PRD-XXXXX` code, inventory count, and page button locks to fixed character widths.

### Hierarchy
- **Headline** (`700`, `1.125rem` / `18px`, `1.45` line-height, `-0.02em` letter-spacing): Application identity (`Mirage`) in the top command bar.
- **Title** (`700`, `1rem` / `16px`, `1.45` line-height, `-0.01em` letter-spacing; `600` on empty-state headings): Modal dialog titles and empty-state titles.
- **Body** (`400` / `600` for product names, `0.875rem` / `14px`, `1.45` line-height): Table cell values, empty-state copy (capped at `46ch`), and general UI copy.
- **Label** (`500`–`700`, `0.75rem`–`0.8125rem` / `12px`–`13px`, `1.45` line-height): Sticky table column headers (`12px`, `700`, `0.01em` tracking), form field labels (`13px`, `600`), buttons (`13px`, `500`/`600`), status/category chips (`12px`, `600`), and field hints (`12px`, `400`).
- **Mono** (`500`–`700`, `0.75rem`–`0.8125rem` / `12px`–`13px`, `font-variant-numeric: tabular-nums`): `PRD-XXXXX` badges (`600`), status chip counters (`12px`), inline quantity steppers (`700`), pagination buttons (`12px`, `600`), preview table row numbers, and `%APPDATA%` paths.

### Named Rules
**The Tabular Alignment Rule.** Every numeric counter, quantity stepper, SKU identifier (`PRD-XXXXX`), summary count, and pagination button must use `Cascadia Mono` with `font-variant-numeric: tabular-nums` so rapid `+`/`-` adjustments and paging never shift column alignment.

## Layout

Mirage uses a locked full-viewport flex column (`height: 100%`) composed of three stacked bands:
1. **Top Command Bar** (`.top-bar`): White surface (`#ffffff`) with `12px 20px` padding, housing `<MirageLogo size={30} />`, the `Mirage` title, rounded-rectangle `.status-chip` filter tabs (`All`, `In Stock`, `Low Stock`, `Out of Stock`), and right-aligned action buttons (`Import`, `Export`, `Settings`, `Add Product`).
2. **Filter & Bulk Meta Bar** (`.filter-bar`): Slate Chrome (`#f8fafc`) strip with `10px 20px` padding, housing the `310px` search input (`/` shortcut), `CustomSelect` dropdowns for `Category` (`154px` min-width) and `Product Group` (`176px` min-width), conditional `Reset filters` ghost button, and right-aligned total items/units summary or contextual bulk-selection bar.
3. **Paginated Ledger Workspace** (`.workspace-main`): Fills remaining vertical height (`flex: 1; min-height: 0`) with `14px 20px 18px` outer padding framing a single `.table-card`. Inside, `.table-scroll` hosts `.inv-table` (`table-layout: fixed`, `min-width: 1080px`, `40px` sticky header), anchored above `.table-pagination` (`10px 14px` `#f8fafc` footer with `Showing X–Y of Z`, compact `CustomSelect` row-size picker `25/50/100/200`, and `.page-btn` controls). Fixed column widths reserve `44px` (checkbox), `130px` (ID), flexible `min-width: 220px` (Name), `142px` (Category), `176px` (Product Group), `196px` (Qty stepper + threshold hint), `136px` (Status), and `92px` (Actions).

Below `720px` viewport width, outer horizontal padding tightens from `20px` to `14px`, `.filter-controls` wraps to `100%`, the search box expands to `100%`, header actions span full width with `Add Product` pushed right, `.import-policy-grid` collapses from two columns to `1fr`, and `.inv-table` reflows rows into a stacked 3-column CSS Grid (`auto 1fr auto`, `12px` padding, `8px 10px` gap) with wrapped product names and visually hidden table headers.

### Named Rules
**The Single-Table Viewport Rule.** The main workspace holds one full-height paginated ledger table inside `.workspace-main` rather than splitting inventory across multi-column cards or dashboard widgets; secondary forms open in centered modal dialogs (`.modal-panel`) without navigating away from the ledger.

## Elevation & Depth

At rest, Mirage is flat and line-driven: depth inside the primary workspace comes from tonal contrast between Slate Chrome (`#f8fafc`), Slate Mist (`#f1f5f9`), and Paper White (`#ffffff`) bounded by 1px `#e2e8f0` / `#f1f5f9` gridlines, with zero drop shadows on buttons, filter bars, or the main table container. Shadows appear strictly when a layer detaches above the ledger plane (centered modals, `CustomSelect` listboxes, export popovers, and undo toasts).

### Shadow Vocabulary
- **Popover Lift** (`box-shadow: 0 10px 24px -6px rgba(15, 23, 42, 0.14), 0 2px 6px -1px rgba(15, 23, 42, 0.06)`): Applied to fixed-position overlays—the Export format menu (`.popover-menu`, `z-index: 80`) and `CustomSelect` dropdown listboxes (`.custom-select-menu`, `z-index: 80`).
- **Overlay Lift** (`box-shadow: 0 16px 36px -10px rgba(15, 23, 42, 0.2), 0 4px 14px -4px rgba(15, 23, 42, 0.08)`): Applied to centered modal dialogs (`.modal-panel`, `z-index: 60`) and dark bottom-right undo toasts (`.toast`, `z-index: 90`).

### Named Rules
**The Flat-By-Default Rule.** Resting ledger surfaces, cards, chips, inputs, and buttons carry zero drop shadow; elevation shadows are reserved exclusively for transient overlays (`z-index >= 60`).

## Shapes

The system enforces unified rounded-rectangle geometry (`6px` primary control radius) paired with 1px crisp borders (`--border-default` for structural containers, `--border-strong` for interactive inputs and buttons), completely avoiding `999px` capsule pills:
- **2px (`xxs`)**: Small status square dots (`.status-dot`) inside status filter chips and table status badges.
- **4px (`xs`)**: `.count-num` counter chips inside filter tabs, `.search-clear` icon button, and thin `9px` custom scrollbar thumbs.
- **6px (`sm`)**: Universal interactive component radius—`.status-chip` filter tabs, `.status-badge` row badges, `.code-badge` SKU chips, `.category-chip` and `.group-chip` tags, all `.btn` buttons, `.input` / `.custom-select-trigger` / `.custom-select-option`, `.qty-stepper`, `.page-btn`, `.preset-btn`, `.info-box`, `.alert-banner`, `.toast-action`, and `.preview-table-wrap`.
- **8px (`md`)**: Primary `.table-card`, floating `.popover-menu` / `.custom-select-menu`, `.empty-icon` frame, and `.toast` notification bar.
- **12px (`lg`)**: Centered `.modal-panel` dialogs (`500px` and `780px`).

## Components

Controls feel crisp, immediate, and keyboard-accessible, using subtle `120ms`–`150ms ease-out` color transitions and zero bouncy overshoot.

### Buttons
- **Shape:** Rounded rectangle (`6px` radius) with `1px` solid border.
- **Primary:** Ledger Blue (`#2563eb`) background and border, Paper White (`#ffffff`) text, `34px` height, `0 12px` horizontal padding, `13px` (`0.8125rem`) weight `600`.
- **Hover / Focus:** Background shifts to `#1d4ed8`; `:active` applies a crisp `translateY(0.5px)` press; `:focus-visible` shows a `2px` solid `#2563eb` outline with `2px` offset; `:disabled` drops opacity to `0.45`.
- **Secondary / Danger / Ghost / Icon:** Secondary uses `#ffffff` fill with `#cbd5e1` border and `#0f172a` text (hover `#f1f5f9`); Danger uses `#dc2626` fill (`#b91c1c` hover); Ghost uses transparent fill with `#475569` text; small variant shrinks to `28px` height (`0 9px` padding, `12px` font); header `.btn-icon` is `34px × 34px` and row `.btn-icon-sm` is `30px × 30px`.

### Chips & Status Badges
- **Stock Status Filter Chips (`.status-chip`):** `32px` height, `6px` radius, `0 11px` padding, `#f8fafc` fill with `#e2e8f0` border, `7px × 7px` square `.status-dot` (`2px` radius), and boxed `.count-num` (`rgba(15, 23, 42, 0.05)` fill, `4px` radius); active state adopts `#eff6ff` / `#93c5fd` or the semantic wash/border/ink triad with weight `600`.
- **Row Status Badges (`.status-badge`):** `6px` radius, `3px 9px` padding, `12px` weight `600`, pairing a `7px × 7px` square `.status-dot` with semantic In/Low/Out triads (also reused for Pre-Flight Import summary counts).
- **SKU, Category & Product Group Chips:** All use `6px` radius (`var(--radius-sm)`): `.code-badge` (`#eff6ff` / `#bfdbfe` / `#1d4ed8`, `Cascadia Mono`), `.category-chip` (`is-cat-active` sky, `is-cat-passive` slate, `is-cat-custom` teal), and `.group-chip` (`#f8fafc` / `#e2e8f0` / `#0f766e`).

### Containers & Centered Modal Dialogs
- **Table Card:** `#ffffff` fill, `1px solid #e2e8f0` border, `8px` radius, `overflow: hidden` wrapping `.table-scroll` and `.table-pagination`.
- **Compact Modal Dialogs (`ProductDrawer`, `SettingsDrawer`):** Centered `.modal-panel.modal-dialog-sm` (`500px` width, `88vh` max-height, `12px` radius, `rgba(15, 23, 42, 0.38)` backdrop, `modalScaleIn 150ms cubic-bezier(0.16, 1, 0.3, 1)`), `16px 20px` header, `18px 20px` scrollable body (`15px` gap), and `#f8fafc` `14px 20px` footer.
- **Pre-Flight Import Modal (`ImportModal`):** Centered `.modal-panel` (`780px` width, `88vh` max-height, `12px` radius), containing a 2-column `.import-policy-grid` (`1fr 1fr`, `12px` gap; collapses to `1fr` at `<= 720px`), `.status-chip` tablist (`Ready`, `Duplicates`, `Errors`), and a `260px` max-height sticky-header `.preview-table-wrap`.

### Inputs, CustomSelect & Quantity Stepper
- **Text Inputs:** `34px` height, `6px` radius, `1px solid #cbd5e1` border on `#ffffff` fill, `0 10px` padding (`32px` left / `30px` right on `.search-input`), `#94a3b8` hover border, `#2563eb` focus border and caret.
- **CustomSelect (`CustomSelect.tsx`):** `34px` (`30px` `.is-compact`) trigger button (`6px` radius, `1px solid #cbd5e1`) with animated `180deg` chevron and keyboard-navigable (`ArrowUp`/`ArrowDown`/`Home`/`End`/`Enter`/`Escape`) fixed portal `.custom-select-menu` (`8px` radius, `z-index: 80`, auto flip-up positioning) and `6px`-rounded `.custom-select-option` items.
- **Inline Quantity Stepper:** Composite `28px`-tall inline control (`6px` radius, `1px solid #cbd5e1`, no overflow clipping so `:focus-visible` outlines stay intact) joining `-` and `+` `28px` square `#f8fafc` step buttons (outer corners rounded to `calc(var(--radius-sm) - 1px)`) around a `52px`-minimum monospace count button (weight `700`, tinted amber/red when low/out) that swaps to a `58px` (or `84px` in modal) `#2563eb`-bordered inline numeric input on click.

### Pagination, Popovers & Toasts
- **Table Pagination Footer (`.table-pagination`):** `#f8fafc` strip (`10px 14px`) with `Showing X–Y of Z`, compact `CustomSelect` rows-per-page selector, and `30px`-tall `Cascadia Mono` `.page-btn` controls (`6px` radius, active page `#2563eb` fill with `#ffffff` text).
- **Export Popover & Undo Toast:** Fixed `224px`-min-width white menu (`8px` radius, `6px` padding, `z-index: 80`); bottom-right dark toast (`#0f172a` background, `#f8fafc` text, `8px` radius, `z-index: 90`) with `#1e293b` (`6px` radius) inline `Undo` action button.

## Do's and Don'ts

### Do:
- **Do** preserve `1px solid #e2e8f0` hairline dividers and `#ffffff` over `#f8fafc` tonal separation across all ledger views and centered modal dialogs.
- **Do** render every `PRD-XXXXX` code, item count, status chip counter, pagination button, and quantity control in `Cascadia Mono` with `font-variant-numeric: tabular-nums`.
- **Do** maintain uniform `6px` rounded-rectangle geometry (`var(--radius-sm)`) across filter chips, status badges, category/group tags, buttons, and inputs.
- **Do** keep taxonomy differentiation tints (blue/sky/teal/slate) visually distinct from semantic green/amber/red stock health badges.
- **Do** use `CustomSelect` instead of native `<select>` elements so dropdown menus stay matched to the slate surface palette and `Shadow Vocabulary`.

### Don't:
- **Don't** introduce `999px` pill badges, marketing hero banners, decorative card grids, dark-mode neon accents, or gradient fills anywhere in the desktop workspace.
- **Don't** apply drop shadows to the main `.table-card`, toolbar chips, pagination buttons, or form fields at rest (shadows belong only on `z-index >= 60` overlays).
- **Don't** reuse semantic green, amber, or red hues for neutral product categories, groups, or decorative icons.
- **Don't** replace the inline `+`/`-` quantity stepper or click-to-edit count cell with a modal confirmation dialog for routine stock adjustments.
