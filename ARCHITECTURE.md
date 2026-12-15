# Architecture — Vignan SCAMS Mobile Web

## Layering

1. **App Shell (`src/app/`):**
   - `MobileShell.tsx`: Enforces Android mobile dimensions (`390px` width) with sticky/fixed Top App Bar and Bottom Navigation contained inside the mobile viewport.
   - `router.tsx`: Typed screen router + history stack supporting Android back navigation.
2. **Design System (`src/design-system/`):**
   - Reusable primitives (`TopAppBar`, `BottomNav`, `Stepper`, `Badge`, `Card`, `Icon`) mapped 1:1 to Stitch `data-component-id` tokens.
3. **State Store (`src/state/`):**
   - `AppStateContext.tsx`: Centralized state persisted to `localStorage` (`vignan_scams_state_v1`), with `resetDemo()` support.
   - Mutations: `signIn`, `signOut`, `startSession`, `completeProcessing`, `updateStudentAttendance`, `approveSession`, `setOnboardingScope`, `setOnboardingRegNumber`, `completeOnboarding`, `markNotificationRead`, `markAllNotificationsRead`.
4. **Feature Modules (`src/modules/`):**
   - `auth/`, `home/`, `attendance/`, `onboarding/`, `students/`, `reports/`, `more/`, `shared/`.
