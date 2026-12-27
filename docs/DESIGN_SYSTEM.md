Use only these tokens and components. Don't introduce new colours or fonts.

# revizora Design System

This document captures the exact visual tokens, typography, layout metrics, components, icons, motion, accessibility patterns, and coding rules currently implemented in this repository. Every value cites the source file it comes from. Items that do not exist in the codebase are marked **not found**.

---

## 1. Colours

There is no `tailwind.config.*` file (Tailwind v4 CSS-first setup configured via `components.json` with `"config": ""` and `"css": "src/app/globals.css"`). Colour tokens live in `src/app/globals.css` and `src/lib/theme.ts`. Dark mode uses the `.dark` class selector (`@custom-variant dark (&:is(.dark *));` in `src/app/globals.css`).

### 1.1 Core CSS Tokens (`src/app/globals.css`)

| Token | Light (`:root`) | Dark (`.dark`) | Tailwind `@theme inline` alias |
| --- | --- | --- | --- |
| `--app-bg` | `#E6ECF5` | `#0B1220` | — (set dynamically by `ThemeProvider`) |
| `--app-accent` | `#0B6A80` | `#5FD3F3` | — (set dynamically by `ThemeProvider`) |
| `--app-accent-foreground` | `#FFFFFF` | `#0B1220` | — (set dynamically by `ThemeProvider`) |
| `--background` | `#E6ECF5` | `#0B1220` | `--color-background` |
| `--foreground` | `#14142B` | `#F4F5FF` | `--color-foreground` |
| `--card` | `rgba(255, 255, 255, 0.70)` | `rgba(255, 255, 255, 0.10)` | `--color-card` |
| `--card-foreground` | `#14142B` | `#F4F5FF` | `--color-card-foreground` |
| `--popover` | `#FFFFFF` | `#14142B` | `--color-popover` |
| `--popover-foreground` | `#14142B` | `#F4F5FF` | `--color-popover-foreground` |
| `--primary` | `#0B6A80` | `#5FD3F3` | `--color-primary` |
| `--primary-foreground` | `#FFFFFF` | `#0B1220` | `--color-primary-foreground` |
| `--secondary` | `#ECEEFA` | `#1E1F3D` | `--color-secondary` |
| `--secondary-foreground` | `#1B1A4B` | `#F4F5FF` | `--color-secondary-foreground` |
| `--muted` | `#DCDFEA` | `#1E1F3D` | `--color-muted` |
| `--muted-foreground` | `#8A8DA6` | `#8A8DA6` | `--color-muted-foreground` |
| `--accent` | `#0B6A80` | `#5FD3F3` | `--color-accent` |
| `--accent-foreground` | `#FFFFFF` | `#0B1220` | `--color-accent-foreground` |
| `--destructive` | `#E5484D` | `#E5484D` | `--color-destructive` |
| `--border` | `rgba(255, 255, 255, 0.65)` | `rgba(255, 255, 255, 0.14)` | `--color-border` |
| `--input` | `rgba(0, 0, 0, 0.08)` | `rgba(255, 255, 255, 0.12)` | `--color-input` |
| `--ring` | `#0B6A80` | `#5FD3F3` | `--color-ring` |

**Unassigned `@theme inline` tokens (values not found):**
- `--sidebar`, `--sidebar-foreground`, `--sidebar-primary`, `--sidebar-primary-foreground`, `--sidebar-accent`, `--sidebar-accent-foreground`, `--sidebar-border`, `--sidebar-ring` are mapped in `@theme inline` (`src/app/globals.css:13-20`) but have no definitions in `:root` or `.dark` (**not found**).
- `--chart-1`, `--chart-2`, `--chart-3`, `--chart-4`, `--chart-5` are mapped in `@theme inline` (`src/app/globals.css:21-25`) but have no definitions in `:root` or `.dark` (**not found**).

### 1.2 Theme Backgrounds & Glass Surface Spec (`src/lib/theme.ts`)

| Spec | Light | Dark |
| --- | --- | --- |
| `THEME_BACKGROUNDS` | `#E6ECF5` | `#0B1220` |
| `GLASS_SPEC.fill` | `rgba(255, 255, 255, 0.70)` | `rgba(255, 255, 255, 0.10)` |
| `GLASS_SPEC.gradient` | `linear-gradient(135deg, rgba(255, 255, 255, 0.78) 0%, rgba(255, 255, 255, 0.62) 100%)` | `linear-gradient(135deg, rgba(255, 255, 255, 0.13) 0%, rgba(255, 255, 255, 0.07) 100%)` |
| `GLASS_SPEC.border` | `rgba(255, 255, 255, 0.65)` | `rgba(255, 255, 255, 0.14)` |
| `GLASS_SPEC.shadow` | `0 8px 32px 0 rgba(11, 18, 32, 0.06)` | `0 8px 32px 0 rgba(0, 0, 0, 0.38)` |

Initial page background is also set pre-hydration in `src/app/layout.tsx:52-58` (`#0B1220` / `#E6ECF5`) and in `src/app/manifest.ts:13-14` (`#0B1220`).

### 1.3 Accent Colour Options (Settings)

Defined in `ACCENT_PALETTES` (`src/lib/theme.ts:17-58`). Default mode is `'system'`, default accent is `'Aqua'` (`src/lib/theme.ts:84-85`). Selected via `ThemeSwitcher` (`src/components/shared/theme-switcher.tsx`) and persisted to `localStorage` keys `upsc_theme_mode` and `upsc_theme_accent` (overridable by `?mode=` and `?accent=` URL params in `src/context/theme-context.tsx:42-62`). `ThemeProvider` writes `--app-bg`, `--app-accent`, and `--app-accent-foreground` directly onto `document.documentElement`.

| Name | Light (`--app-accent`) | Light Foreground | Dark (`--app-accent`) | Dark Foreground |
| --- | --- | --- | --- | --- |
| `Aqua` (default) | `#0B6A80` | `#FFFFFF` | `#5FD3F3` | `#0B1220` |
| `Navy` | `#1B1A4B` | `#FFFFFF` | `#818CF8` | `#0B1220` |
| `Indigo` | `#3730A3` | `#FFFFFF` | `#A5B4FC` | `#0B1220` |
| `Violet` | `#6D28D9` | `#FFFFFF` | `#C4B5FD` | `#0B1220` |
| `Amber` | `#B45309` | `#FFFFFF` | `#FFD93B` | `#0B1220` |

> Note: `ThemeProvider` updates `--app-accent` and `--app-accent-foreground`, not `--primary` or `--accent` (those stay `#0B6A80` / `#5FD3F3` in `src/app/globals.css`). Use `var(--app-accent)` / `useAppTheme().currentAccentColor` when you want Settings accent switching to apply.

### 1.4 Semantic Colours (Success, Warning, Error, Muted Text)

| Role | CSS Variable | Hex / Tailwind Classes Actually Used | Source |
| --- | --- | --- | --- |
| Success | **not found** | `#10B981` (progress bar, mastered toast, analytics), `#16A34A` (completed exam border), `emerald-500` / `emerald-600` / `emerald-400` (`bg-emerald-500/15`, `text-emerald-600 dark:text-emerald-400`, `bg-emerald-100 text-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300`) | `src/components/features/syllabus/topic-card.tsx:217,228`, `src/components/features/notifications/notification-provider.tsx:121,134`, `src/components/features/pts/pts-test-card.tsx:80-81`, `src/components/features/revise/revision-action-button.tsx:94` |
| Warning / Pending | **not found** | `#D97706` (pending exam border), `#F59E0B` (warning/accent in feature code), `amber-500` / `amber-600` / `amber-700` / `amber-300` (`border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300`) | `src/components/features/pts/pts-test-card.tsx:71-72`, `src/components/shared/offline-notice.tsx:15`, `src/components/features/notifications/notifications-view.tsx:81,96` |
| Error / Destructive | `--destructive: #E5484D` (light & dark) | `#E5484D` (`bg-destructive/10 text-destructive`), `#EF4444` (error toast icon), `red-500` / `red-600` / `red-700` / `red-400` (`border-l-red-500`, `bg-red-500/10 text-red-600 dark:text-red-400`) | `src/app/globals.css:69,94`, `src/components/ui/button.tsx:17-18`, `src/components/shared/error-message.tsx:42,58,83,129,135`, `src/components/layout/app-layout.tsx:253-255` |
| Info / Upcoming | **not found** | `#2563EB` (upcoming exam border), `#3B82F6` (analytics demo split), `blue-500` / `blue-600` / `blue-400` (`bg-blue-100 text-blue-900 dark:bg-blue-950/60 dark:text-blue-300`) | `src/components/features/pts/pts-test-card.tsx:76-77`, `src/hooks/use-analytics-data.ts:59`, `src/components/features/notifications/notifications-view.tsx:87,98` |
| Muted text | `--muted-foreground: #8A8DA6` (light & dark) | `text-muted-foreground` (`#8A8DA6`), plus widespread Slate utilities: `text-slate-500 dark:text-slate-400`, `text-slate-400 dark:text-slate-500`, `text-slate-600 dark:text-slate-400` | `src/app/globals.css:66,91`, `src/components/ui/input.tsx:12`, `src/components/ui/custom-select.tsx:298`, `src/components/layout/app-layout.tsx:205,381` |

### 1.5 Other Hardcoded Hex Values in `src/`

| Hex | Usage | Source |
| --- | --- | --- |
| `#1D4ED8`, `#2563EB` | Global error boundary fallback buttons | `src/app/global-error.tsx:95,100` |
| `#FEF3C7`, `#FACC15`, `#EAB308`, `#4A2C1A` | Buy me a coffee button SVG, halo, and pill | `src/components/shared/coffee-button.tsx:235,262,306-336` |
| `#5A5BD6`, `#94A3B8`, `#E2E8F0`, `#FF5A5F` | Feature-level inline hex values | Various files in `src/` |

---

## 2. Typography

### 2.1 Font Loading & Families

| Token / Role | Font Family | Where Loaded / Defined |
| --- | --- | --- |
| Primary (`--font-sans`) | `Inter` (`subsets: ['latin']`, `display: 'swap'`), variable `--font-sans` | Loaded via `next/font/google` in `src/app/layout.tsx:2,9-23` and applied to `<html>` (`${inter.variable} font-sans h-full antialiased`) |
| Fallback stack | `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` | `src/app/layout.tsx:13-22` and `src/app/globals.css:10,12,105` |
| Heading (`--font-heading`) | Same as `--font-sans` (`Inter` + fallback stack) | `src/app/globals.css:12` |
| Monospace (`--font-mono`) | Aliases `--font-sans` (`Inter`, `ui-sans-serif`, `system-ui`, `monospace`) — no dedicated monospace webfont loaded | `src/app/globals.css:11` |

Form elements (`input, button, textarea, select, optgroup`) inherit the body font via `font-family: inherit;` (`src/app/globals.css:136-138`).

### 2.2 Base & Heading Scale (`src/app/globals.css:104-135`)

| Element | Size | Weight | Line Height | Letter Spacing |
| --- | --- | --- | --- | --- |
| `html` / `body` | `15px` | `400` | `1.5` | default |
| `h1` | `clamp(28px, 4vw, 32px)` | `700` | `1.25` | `-0.02em` |
| `h2` | `clamp(20px, 3vw, 22px)` | `600` | `1.35` | `-0.01em` |
| `h3` | `clamp(16px, 2.5vw, 18px)` | `600` | `1.4` | default |
| `h4` | **not found** in `globals.css` | — | — | — |

Numeric alignment uses `.tabular-nums` (`font-variant-numeric: tabular-nums;`, `src/app/globals.css:141-143`).

### 2.3 Common Component Text Sizes

- Micro / uppercase labels & badges: `text-[10px]`, `text-[11px]`, `tracking-[0.08em]`, `tracking-wider` (e.g., `src/components/shared/theme-switcher.tsx:42`, `src/components/ui/date-picker.tsx:420,467`).
- Secondary / compact controls: `text-xs` (`12px`), `text-[13px]` / `text-[0.8rem]`.
- Body / buttons / inputs: `text-sm` (`14px`) and base `15px`.
- Page titles (overriding base `h1` in some views): `text-2xl sm:text-3xl font-extrabold tracking-tight` (e.g., `src/components/features/notifications/notifications-view.tsx:110`).
- Font weights in use: `400` (`font-normal`), `500` (`font-medium`), `600` (`font-semibold`), `700` (`font-bold`), `800` (`font-extrabold`).

---

## 3. Spacing, Radius, Shadows, Borders, and Breakpoints

### 3.1 Border Radius (`src/app/globals.css:42-48,73`)

Base `--radius: 1rem` (`16px`). Derived tokens in `@theme inline`:

| Token | Formula | Computed Value |
| --- | --- | --- |
| `--radius-sm` | `calc(var(--radius) * 0.6)` | `0.6rem` (`9.6px`) |
| `--radius-md` | `calc(var(--radius) * 0.8)` | `0.8rem` (`12.8px`) |
| `--radius-lg` | `var(--radius)` | `1rem` (`16px`) |
| `--radius-xl` | `calc(var(--radius) * 1.4)` | `1.4rem` (`22.4px`) |
| `--radius-2xl` | `calc(var(--radius) * 1.8)` | `1.8rem` (`28.8px`) |
| `--radius-3xl` | `calc(var(--radius) * 2.2)` | `2.2rem` (`35.2px`) |
| `--radius-4xl` | `calc(var(--radius) * 2.6)` | `2.6rem` (`41.6px`) |

Component usage: `rounded-md` (`Input`), `rounded-lg` (`Button`, chips), `rounded-xl` (selects, date/time pickers, mobile nav items), `rounded-2xl` (`GlassCardInner`, error/toast cards, dropdown popovers), `rounded-3xl` (`GlassCard`, desktop sidebar edge), `rounded-full` (FAB, avatars, switches, badges, coffee pill).

### 3.2 Shadows

| Surface | Light | Dark | Source |
| --- | --- | --- | --- |
| Glass card | `0 8px 32px 0 rgba(11,18,32,0.06)` | `0 8px 32px 0 rgba(0,0,0,0.38)` | `src/lib/theme.ts:73,80`, `src/components/ui/glass-card.tsx:28` |
| Desktop sidebar | `4px 0 32px rgba(11,18,32,0.06)` | `4px 0 32px rgba(0,0,0,0.4)` | `src/components/layout/app-layout.tsx:123` |
| Mobile bottom bar | `0 -4px 24px rgba(11,18,32,0.06)` | `0 -4px 24px rgba(0,0,0,0.4)` | `src/components/layout/mobile-bottom-nav.tsx:212` |
| Mobile "More" sheet | `0 -8px 32px rgba(11,18,32,0.14)` | `0 -8px 32px rgba(0,0,0,0.55)` | `src/components/layout/mobile-bottom-nav.tsx:138` |
| Dropdown popover | `0 16px 40px rgba(0,0,0,0.16)` | `0 20px 48px rgba(0,0,0,0.7)` | `src/components/ui/custom-select.tsx:329` |
| Notification toast | `0 12px 32px rgba(0,0,0,0.15)` | same | `src/components/features/notifications/notification-provider.tsx:118` |
| Floating action button | `0 8px 24px rgba(0,0,0,0.22)` (hover `0 12px 32px rgba(0,0,0,0.32)`) | same | `src/components/features/todos/todo-fab.tsx:36` |
| Coffee pill | `0 4px 16px rgba(74,44,26,0.2)` | — | `src/components/shared/coffee-button.tsx:235` |

### 3.3 Borders

- Glass cards, sidebar, mobile top/bottom bars, FAB: `1.2px` solid (`border-[1.2px]` + inline `borderWidth: '1.2px'`).
  - Light: `border-white/65` (cards), `border-white/70` (sidebar), `border-white/60` (bars), `border-white/50` (FAB).
  - Dark: `border-white/14` (cards), `border-white/10` (sidebar/bars), `border-white/25` (FAB).
- Inner cards (`GlassCardInner`): `border-[1.2px] border-black/5 dark:border-white/10`.
- Status/alert left accent: `border-l-4` (`4px` left border on `ErrorMessage`, `showError()` toasts, `NotificationToastItem`, `PtsTestCard`).
- Form inputs & pickers: `1px` `border-input` (`Input`) or `border-slate-200 dark:border-slate-800` / `dark:border-slate-700/80`.
- Empty/add-action slots: `border border-dashed border-black/15 dark:border-white/15` or `border-black/20 dark:border-white/20`.

### 3.4 Spacing & Layout Shell (`src/components/layout/app-layout.tsx`)

- Main content container: `max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-3 sm:pt-4 pb-8 sm:pb-12` (line 455).
- Main bottom clearance for mobile bottom nav & FAB: `pb-36 sm:pb-32 lg:pb-12` (line 448).
- Desktop sidebar width: `w-20` (`80px`) collapsed, `w-64` (`256px`) expanded on hover or pin (line 125); matching `lg:pl-20` / `lg:pl-64` on `<main>` (line 449).
- Mobile bottom bar safe area: `paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom))'` (`src/components/layout/mobile-bottom-nav.tsx:217`).
- Floating stack on bottom-right:
  - `TodoFab`: `bottom-20 right-5 sm:right-6 lg:bottom-8 lg:right-8` (`h-[56px]`) (`src/components/features/todos/todo-fab.tsx:29-30`).
  - `CoffeeButton`: `bottom-[148px] right-5 sm:right-6 lg:bottom-[100px] lg:right-8` (`12px` gap above FAB) (`src/components/shared/coffee-button.tsx:227`).

### 3.5 Breakpoints

No custom breakpoints defined (**not found** in CSS or config). Standard Tailwind v4 breakpoints are used:
- `sm`: `640px`
- `md`: `768px`
- `lg`: `1024px` — primary shell switch (mobile top/bottom nav + drawer `< 1024px`, collapsible left sidebar `>= 1024px`)
- `xl`: `1280px`
- `2xl`: `1536px`

---

## 4. Component Inventory

### 4.1 Buttons (`src/components/ui/button.tsx`)

Built with `@base-ui/react/button` and `class-variance-authority` (`cva`). Base classes include `inline-flex shrink-0 items-center justify-center rounded-lg border border-transparent text-sm font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:translate-y-px disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 [&_svg:not([class*='size-'])]:size-4`.

| Variant | Classes | When to use |
| --- | --- | --- |
| `default` | `bg-primary text-primary-foreground hover:bg-primary/80` | Primary action inside a card, form, or modal |
| `outline` | `border-border bg-background hover:bg-muted hover:text-foreground dark:border-input dark:bg-input/30 dark:hover:bg-input/50` | Secondary bordered actions |
| `secondary` | `bg-secondary text-secondary-foreground hover:bg-[color-mix(in_oklch,var(--secondary),var(--foreground)_5%)]` | Low-emphasis secondary action |
| `ghost` | `hover:bg-muted hover:text-foreground dark:hover:bg-muted/50` | Toolbar, inline, or icon-only actions |
| `destructive` | `bg-destructive/10 text-destructive hover:bg-destructive/20 dark:bg-destructive/20 dark:hover:bg-destructive/30 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40` | Delete, remove, or destructive confirmation actions |
| `link` | `text-primary underline-offset-4 hover:underline` | Text-style navigation or inline links |

Sizes: `default` (`h-8 px-2.5 gap-1.5`), `xs` (`h-6 px-2 text-xs`), `sm` (`h-7 px-2.5 text-[0.8rem]`), `lg` (`h-9 px-2.5`), `icon` (`size-8`), `icon-xs` (`size-6`), `icon-sm` (`size-7`), `icon-lg` (`size-9`).

### 4.2 Cards (`src/components/ui/glass-card.tsx`)

- **`GlassCard`**: `rounded-3xl border-[1.2px] border-white/65 dark:border-white/14 bg-gradient-to-br from-white/78 via-white/70 to-white/62 dark:from-white/[0.13] dark:via-white/[0.10] dark:to-white/[0.07] backdrop-blur-xl shadow-[0_8px_32px_0_rgba(11,18,32,0.06)] dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.38)] transition-all duration-200`. Use for top-level content panels, sections, and modal surfaces.
- **`GlassCardInner`**: `rounded-2xl border-[1.2px] border-black/5 dark:border-white/10 bg-white/45 dark:bg-white/[0.04] transition-colors` (no `backdrop-blur`). Use for any tile or nested section **inside** a `GlassCard`.

### 4.3 Modals

Shared `Modal` / `Dialog` primitive in `src/components/ui/`: **not found**.

Feature modals (e.g., `src/components/features/syllabus/add-topic-modal.tsx`, `src/components/features/todos/todo-popup.tsx`, and the mobile "More" sheet in `src/components/layout/mobile-bottom-nav.tsx:120-203`) render a fixed backdrop overlay (`fixed inset-0 z-50 bg-black/40 backdrop-blur-sm` or `bg-black/35 backdrop-blur-[2px]`) with a `GlassCard` container (`role="dialog" aria-modal="true"` on the More sheet). Use for focused create/edit/delete flows and overflow sheets.

### 4.4 Inputs (`src/components/ui/input.tsx`)

- **`Input`**: `flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50`. Use for standard single-line text and numeric form fields.

### 4.5 Selects

- **`CustomSelect`** (`src/components/ui/custom-select.tsx`): Portalled popover (`zIndex: 9999`) with auto-flipping (`direction: 'auto' | 'down' | 'up'`) and auto-enabled search when `options.length > 6`. Trigger: `rounded-xl`, `min-h-[36px]` (`sm`) or `min-h-[42px]` (`md`), `bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80`. Selected option uses `${currentAccentColor}14` background and `currentAccentColor` text + checkmark. Use for single-value dropdowns, especially inside scrollable cards or modals (avoids clipping).
- **`SearchableMultiSelect`** (`src/components/ui/searchable-multi-select.tsx`): Inline searchable listbox (`role="listbox" aria-multiselectable="true"`) with optional topic grouping, "Select all" / "Clear all" controls, removable selected chips, and keyboard navigation (`ArrowDown`, `ArrowUp`, `Enter`/`Space`, `Escape`). Use for batch selection (e.g., adding multiple syllabus or exam items to To-do).

### 4.6 Date Picker & Time Picker

- **`DatePicker`** (`src/components/ui/date-picker.tsx`): Portalled calendar popover (`w-[280px] sm:w-[300px]`, `zIndex: 9999`, `bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl rounded-2xl shadow-xl`). Includes "Today" / "Tomorrow" quick buttons, clear (`X`) button, 42-cell grid (`size-8 rounded-xl`), and selected day styled with `currentAccentColor` / `currentAccentForeground`. Trigger uses `rounded-xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md`. Use for `YYYY-MM-DD` date inputs.
- **`TimePicker`** (`src/components/ui/time-picker.tsx`): Portalled popover (`w-[290px]`, `zIndex: 9999`) with "Current Time" button, preset chips (`9:00 AM`, `11:30 AM`, `2:00 PM`, `5:00 PM`, `8:00 PM`), AM/PM segmented control, and dual Hour/Minute grids (5-minute increments). Active controls use `currentAccentColor` / `currentAccentForeground`. Use for `HH:mm` 24-hour time inputs.

### 4.7 Toggles

Shared `Switch` / `Toggle` component in `src/components/ui/`: **not found**.

Inline pattern (`role="switch" aria-checked={...}`) is used in `src/components/features/settings/settings-view.tsx:1494-1514`, `src/components/features/notifications/enable-notifications.tsx:94-95`, and `src/components/features/classes/classes-view.tsx:1235,1428`:
- Track: `relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200` (`bg-[var(--app-accent)]` when on, `bg-slate-300 dark:bg-slate-700` when off).
- Thumb: `inline-block size-5 transform rounded-full bg-white shadow-md transition duration-200` (`translate-x-5` on, `translate-x-0` off).
- Use for binary settings such as notifications or calendar sync.

### 4.8 Tabs

Shared `Tabs` component in `src/components/ui/`: **not found**.

Segmented control pattern (`role="tablist"` / `role="tab"` / `aria-selected`) is used in `src/components/features/quiz/quiz-upload-panel.tsx:113-156` and for Appearance mode selection in `src/components/shared/theme-switcher.tsx:45-65`:
- Track: `inline-flex items-center gap-1 p-1 rounded-2xl bg-white/60 dark:bg-white/5 border border-black/5 dark:border-white/10`.
- Active tab: `h-[34px] px-3.5 rounded-xl text-[13px] font-semibold` with `backgroundColor: accentColor, color: accentForeground`.
- Use for switching between 2–3 mutually exclusive modes without layout shift.

### 4.9 Badges

Shared `Badge` component in `src/components/ui/`: **not found**.

Inline badge patterns in use:
- Accent option badge (`src/components/ui/custom-select.tsx:284-291`): `text-[10px] font-bold px-1.5 py-0.5 rounded-md` with `${currentAccentColor}1A` bg and `currentAccentColor` text.
- Notification count pill (`src/components/layout/app-layout.tsx:227-236`): `text-[10px] font-bold px-1.5 py-0.2 rounded-full`.
- Status/priority pills (`src/components/features/pts/pts-test-card.tsx:72-82`, `src/components/features/notifications/notifications-view.tsx:91-100`): tinted `bg-{color}-500/15 text-{color}-600 dark:text-{color}-400 border-{color}-500/30`.
- Use for short status labels, categories, or unread counts.

### 4.10 Chips

Shared `Chip` component in `src/components/ui/`: **not found**.

Inline chip patterns in use:
- Removable selection chip (`src/components/ui/searchable-multi-select.tsx:307-322`): `inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-lg text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-xs`.
- Preset chip (`src/components/ui/time-picker.tsx:315-320`): `text-[10px] font-semibold px-2 py-1 rounded-lg border`.
- Use for displaying selected multi-select items or quick preset values.

### 4.11 Toasts

No third-party toast library or `src/components/ui/` toast component (**not found**). Two custom implementations exist:
- **Error toast** — `showError(error, context)` in `src/components/shared/error-message.tsx:110-172`: mounts in `#upsc-toast-container` (`fixed bottom-5 right-5 z-[9999] max-w-sm sm:max-w-md`), `rounded-2xl border-[1.2px] border-l-4 border-l-red-500 bg-white/95 dark:bg-slate-900/95 backdrop-blur-xl shadow-xl p-4`, `role="alert"`, auto-dismisses after `4500ms`. Use for user-facing error feedback.
- **In-app notification toast** — `NotificationToastItem` in `src/components/features/notifications/notification-provider.tsx:81-160`: `rounded-2xl border p-4 shadow-xl backdrop-blur-xl`, `borderLeftWidth: '4px'` (`#10B981` mastered/complete, `#6366F1` exam, else `accentColor`), `role="alert"`, auto-dismisses after `6000ms`. Use for real-time study/exam alerts.

### 4.12 Empty States

Shared `EmptyState` component in `src/components/ui/`: **not found**.

Inline empty states use muted centered text inside subtle containers, e.g., `py-6 px-4 text-center text-xs text-slate-400` (`src/components/ui/custom-select.tsx:366`) and `p-4 text-center text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/40 rounded-xl border border-slate-200/60 dark:border-slate-700/60` (`src/components/ui/searchable-multi-select.tsx:360`).

### 4.13 Loaders

Shared `Spinner` / `Skeleton` component in `src/components/ui/`: **not found**.

Patterns in use:
- Page Suspense skeletons (`src/app/(app)/today/page.tsx:11-14`): `animate-pulse` blocks using `bg-slate-200 dark:bg-slate-800 rounded` / `rounded-3xl`.
- Action spinners: `Loader2` icon from `lucide-react` inside buttons/modals (`add-topic-modal.tsx`, `todo-popup.tsx`, `settings-view.tsx`).

### 4.14 Header

- **Desktop fixed header**: **not found** (pages render their own title block inside `<main>`).
- **Mobile top bar (`< 1024px`)** (`src/components/layout/app-layout.tsx:277-336`): `lg:hidden sticky top-0 z-20 flex items-center justify-between px-4 py-3 border-b-[1.2px] border-white/60 dark:border-white/10 bg-gradient-to-b from-white/80 via-white/70 to-white/60 dark:from-white/[0.08] dark:via-white/[0.05] dark:to-white/[0.03] backdrop-blur-xl`. Displays the `revizora` brand mark, user avatar link, and drawer menu toggle.

### 4.15 Navigation

- **Desktop sidebar (`>= 1024px`)** (`src/components/layout/app-layout.tsx:113-272`): fixed left rail (`rounded-r-3xl`, `backdrop-blur-xl`, `w-20` collapsed / `w-64` expanded on hover or pin), avatar header, 12 `NAV_ITEMS` (`Today`, `Focus`, `Revise`, `Exams`, `Try Again`, `Syllabus`, `Classes`, `NCERT`, `Groups`, `Notifications`, `Analytics`, `Settings`), active item uses `bg-[var(--app-accent)] text-[var(--app-accent-foreground)]`, bottom sign-out button.
- **Mobile drawer (`< 1024px`)** (`src/components/layout/app-layout.tsx:339-441`): slide-over panel (`w-4/5 max-w-xs z-50`) toggled from the mobile top bar.
- **Mobile bottom nav (`< 1024px`)** (`src/components/layout/mobile-bottom-nav.tsx`): fixed 5-column bar with 4 primary tabs (`today`, `focus`, `revise`, `quiz`) plus a `More` button that opens a `GlassCard` 4-column grid sheet containing the remaining routes. Respects `env(safe-area-inset-bottom)`.

### 4.16 Floating Action Button

- **`TodoFab`** (`src/components/features/todos/todo-fab.tsx`): `fixed bottom-20 right-5 sm:right-6 lg:bottom-8 lg:right-8 z-40 h-[56px] px-5 rounded-full backdrop-blur-xl border-[1.2px] border-white/50 dark:border-white/25 shadow-[0_8px_24px_rgba(0,0,0,0.22)] hover:shadow-[0_12px_32px_rgba(0,0,0,0.32)]`, styled with `currentAccentColor` / `currentAccentForeground`. Automatically hidden when the mobile "More" panel is open (`floatingActionsDisplayClass(moreOpen)`). Use solely for the global "Add To-do" trigger.
- **`CoffeeButton`** (`src/components/shared/coffee-button.tsx`): stacked `12px` above `TodoFab` on `/`, `/today`, `/revise`, `/focus`, `/syllabus` only; shows an animated SVG cup (`56×64px` / `60×68px`) and a periodic "Buy me a coffee" pill.

### 4.17 Other Shared Components (`src/components/shared/`)

- **`ErrorMessage`** (`src/components/shared/error-message.tsx:25-103`): inline accessible alert card (`role="alert"`) with red left accent, optional retry button, and dismiss button.
- **`OfflineNotice`** (`src/components/shared/offline-notice.tsx`): amber pill banner (`role="status" aria-live="polite"`) shown when offline.
- **`ShowAllList`** (`src/components/shared/show-all-list.tsx`): truncates lists to `initialLimit` (default `5`) with a full-width expand/collapse button (`min-h-[44px] sm:min-h-[38px]`).
- **`StudyBackground`** (`src/components/shared/study-background.tsx`): decorative floating translucent Lucide icons (`opacity: 0.07–0.11`, `color: var(--app-accent)`) behind page content.
- **`ThemeSwitcher`** (`src/components/shared/theme-switcher.tsx`): Appearance mode selector (`System`, `Light`, `Dark`) and Accent Palette picker.

---

## 5. Icons

- **Library:** `lucide-react` (`^1.66.0` in `package.json`, `"iconLibrary": "lucide"` in `components.json`).
- **Common sizes (usage frequency across `src/`):**
  - `size-4` (`16px`) — default button/UI icons (`button.tsx`, inputs, dropdown chevrons, close buttons) — most common (222 occurrences)
  - `size-3.5` (`14px`) — compact inline icons, search inputs, alert badges (147 occurrences)
  - `size-5` (`20px`) — navigation icons (`AppLayout`, `MobileBottomNav`), FAB `Plus` icon, notification icons (101 occurrences)
  - `size-6` (`24px`) — larger emphasis/header icons (34 occurrences)
  - `size-3` (`12px`) — micro icons inside checkboxes/chips (`SearchableMultiSelect`, `CustomSelect` clear) (26 occurrences)
  - `size-4.5` (`18px`) — notification toast icons (3 occurrences)
  - Decorative background icons (`StudyBackground`): `42px`–`56px`, `strokeWidth={1.75}`.

---

## 6. Motion and Accessibility

### 6.1 Animations

- **`tw-animate-css`** (`^1.4.0`, imported in `src/app/globals.css:2`) provides `animate-in`, `fade-in`, `zoom-in-95`, `slide-in-from-bottom-2`, `slide-in-from-top-4`.
- **Custom keyframes (`src/app/globals.css:146-281`):**
  - `study-float-1` to `study-float-4` (15s–24s `ease-in-out infinite`) — background decorative icons in `StudyBackground`.
  - `coffee-float` (3s), `coffee-glow` (3s), `coffee-wiggle` (4s), `coffee-steam` (2.5s staggered `0s`/`0.8s`/`1.6s`) — `CoffeeButton` (also duplicated inline in `coffee-button.tsx:120-214`).
- **Tailwind utilities:** `animate-pulse` (skeleton loaders and unread notification dot), `transition-all duration-200`, `transition-all duration-300 ease-in-out` (sidebar expand/collapse), `hover:scale-105 active:scale-95`.

### 6.2 Reduced-Motion Handling

- `@media (prefers-reduced-motion: reduce)` in `src/app/globals.css:186-207` and `src/components/shared/coffee-button.tsx:194-214` disables `.study-bg-icon`, `.animate-coffee-float`, `.animate-coffee-glow`, `.animate-coffee-wiggle`, and `.coffee-steam-1..3` (and hides glow/steam).
- `@media (prefers-reduced-motion: no-preference)` wraps the coffee animations (`globals.css:261-281`).
- `motion-reduce:animate-none` is applied to `.study-bg-icon` (`src/components/shared/study-background.tsx:153`).
- A global catch-all `prefers-reduced-motion` rule resetting transitions/animations on all elements: **not found**.

### 6.3 Focus Styles

- Global base rule (`src/app/globals.css:101-103`): `* { @apply border-border outline-ring/50; }`.
- `Button`: `focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50`.
- `Input`: `focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2`.
- `CustomSelect`, `DatePicker`, `TimePicker`, `TodoFab`: `focus:outline-none focus:ring-2 focus:ring-offset-1/2` (with `dark:focus:ring-offset-slate-900` on select/FAB).
- `CoffeeButton`: `focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2`.
- `MobileBottomNav` "More" sheet items: `group-focus-visible:ring-2 group-focus-visible:ring-[var(--app-accent)]`.
- Escape key closes dropdowns, date/time pickers, and the mobile "More" sheet; the "More" sheet also restores focus to its trigger button on dismiss (`src/components/layout/mobile-bottom-nav.tsx:72-96`).

### 6.4 Minimum Touch Target Size

- No global CSS rule enforcing a minimum touch target: **not found**.
- Mobile interactive controls explicitly use `min-h-[44px]` (and `min-w-[44px]` for icon buttons) across Settings, Classes, Today, Revise, NCERT, TodoCard, and `ShowAllList` (relaxing to `sm:min-h-[36px]` / `sm:min-h-[38px]` / `sm:h-9` on desktop).
- `TodoFab` is `h-[56px]`, mobile "More" sheet icons are `size-14` (`56px`).
- Note: shared `Button` sizes (`default` `h-8`, `sm` `h-7`, `xs` `h-6`) and calendar day cells (`size-8` = `32px`) are smaller than `44px`.

---

## 7. Do and Don't Rules

### Do
- **Use the user's accent colour (`var(--app-accent)` / `currentAccentColor` with `currentAccentForeground`)** for selected states, active nav items, active tabs, toggle switches, selected calendar/time cells, and the primary FAB.
- **Pair `GlassCard` with `GlassCardInner`** whenever nesting sections or tiles inside a card so backdrop blur is never doubled.
- **Use portalled pickers** (`CustomSelect`, `DatePicker`, `TimePicker`) instead of native `<select>` or inline-clipped popovers inside cards and modals.
- **Use `min-h-[44px]` (and `min-w-[44px]` for icon-only buttons)** on mobile-interactive controls, relaxing to compact sizes only at `sm:` and above.
- **Support both light and dark modes** using paired classes (`dark:...`) and theme tokens (`--background`, `--foreground`, `--app-bg`, `--app-accent`).
- **Use `tabular-nums`** on timers, counters, hours, and numeric inputs so digits don't jitter.
- **Respect `prefers-reduced-motion`** for any new keyframe or looping animation.
- **Use `lucide-react`** icons at the standard sizes (`size-3.5`, `size-4`, `size-5`).

### Don't
- **Don't introduce new colours or fonts** outside the tokens and palettes documented here.
- **Don't nest `GlassCard` (or any `backdrop-blur-*` card) inside another `GlassCard`.**
- **Don't hardcode `#0B6A80` or `#5FD3F3`** for accent-driven UI — use `var(--app-accent)` or `useAppTheme().currentAccentColor` so all five Settings accents work.
- **Don't omit dark-mode foreground contrast** — always pair `currentAccentColor` with `currentAccentForeground` (white on light accents, `#0B1220` on dark accents).
- **Don't add new toast libraries or custom z-index layers arbitrarily** — stick to `ErrorMessage` / `showError()` and existing layering (`z-20` top bar, `z-30` backdrops, `z-40` sidebar/bottom nav/FAB, `z-50` modals/drawers, `z-[9999]` portals/toasts).
- **Don't ignore bottom clearance on mobile** — keep `pb-36 sm:pb-32 lg:pb-12` (via `AppLayout`) so content clears the bottom nav bar, FAB, and `CoffeeButton`.
