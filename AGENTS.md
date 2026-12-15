# Vignan SCAMS Mobile Web — Agent Rules & Engineering Contract

This directory (`vignan-scams-mobile`) is a standalone, production-oriented React + TypeScript + Tailwind CSS web application engineered to Android mobile dimensions (`390px` viewport width) with exact visual fidelity to the Stitch `Vignan Attendance Design System` wireframes.

## Normative Rules

1. **Read `.agents/rules/` before modifying UI or state:**
   - [ui-fidelity.md](./.agents/rules/ui-fidelity.md)
   - [mobile-dimensions.md](./.agents/rules/mobile-dimensions.md)
   - [modular-architecture.md](./.agents/rules/modular-architecture.md)
2. **Design System First:** Never invent hex colors, ad-hoc spacing, or custom font families outside `tailwind.config.ts` and `src/design-system/tokens.ts`.
3. **Every Control Functional:** No dead links, no static placeholder buttons. Every interactive element must route, toggle, filter, validate, or mutate centralized state.
4. **Domain Boundaries:**
   - Faculty & authorized institutional staff workflow only.
   - ECAP student records are read-only; no manual editing of authoritative ECAP fields.
   - Manual attendance overrides require an explicit audit reason and preserve original system status.
   - Final attendance approval requires explicit faculty confirmation before locking and queuing ECAP sync.
5. **Verification Gate:** Run `npm run typecheck` and `npm run build` after any code change before reporting completion.
