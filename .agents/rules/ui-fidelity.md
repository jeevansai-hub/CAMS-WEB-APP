# Rule: Stitch UI Fidelity

1. **Color Palette:** Use only semantic tokens from `tailwind.config.ts`:
   - `primary` (`#005FCC`), `primary-blue` (`#007BFF`), `primary-container` (`#E6F7FF`), `on-primary-container` (`#123047`)
   - `surface` (`#FFFFFF`), `surface-variant` (`#F7FAFC`), `on-surface` (`#123047`), `on-surface-variant` (`#526A7A`)
   - `outline` (`#D7E7F0`), `muted-blue` (`#A3C1DA`), `soft-cyan` (`#B0E0E6`)
   - `success` (`#168759`), `success-container` (`#E8F6F0`), `warning` (`#A56A00`), `warning-container` (`#FFF6E5`), `error` (`#C83C4A`), `error-container` (`#FDECEF`)
2. **Typography:** `Inter` (`font-display`, `font-headline`, `font-title`, `font-body`, `font-label`, `font-caption`) with exact size tokens (`display-lg`, `headline-lg`, `title-lg`, `body-lg`, `body-md`, `label-lg`, `label-md`, `label-sm`, `caption`) and `tabular-nums` on all numeric/time/registration-number displays.
3. **Icons:** `Material Symbols Outlined` via `<Icon name="..." />` helper. Active bottom-nav icons use `FILL: 1`.
4. **Card Elevation:** `bg-surface border border-outline rounded-lg shadow-[0_2px_10px_rgba(18,48,71,0.06)]`.
