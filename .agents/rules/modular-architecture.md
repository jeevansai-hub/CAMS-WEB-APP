# Rule: Modular Frontend Architecture

1. **Feature Isolation:** Screen components live in `src/modules/<domain>/`. Shared UI primitives live in `src/design-system/`.
2. **Single Source of Truth:** All session, roster, onboarding, and notification state lives in `src/state/AppStateContext.tsx` with typed actions. Screens never duplicate business state in disconnected local variables.
3. **Typed Navigation:** All route transitions go through `useRouter()` in `src/app/router.tsx` with proper back-stack history.
4. **No Side-Effect Leakage:** Timers (such as processing simulation or ECAP lookup) must clean up on unmount or cancellation.
