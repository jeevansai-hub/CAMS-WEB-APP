# Rule: Responsive Mobile-First Web Layout

1. **Genuine Web Responsiveness (No Fake Device Chrome):**
   - Never render fake phone bezels, simulated OS status bars (battery, Wi-Fi, clock), or fake gesture bars.
   - Use a genuine mobile-first web shell (`w-full max-w-md mx-auto min-h-[100dvh] flex flex-col overflow-x-hidden`) that adapts seamlessly to any mobile viewport (`320px`–`448px`) and centers cleanly on larger screens.
2. **Touch Targets & No Overlap:**
   - Every clickable button, tab, icon button, and checkbox wrapper must have at least `min-h-[44px]` (and `min-w-[44px]` for icon buttons).
   - Top App Bar (`sticky top-0 z-30`) and Bottom Navigation (`sticky bottom-0 z-30`) remain in normal flex flow so main content never overlaps or hides behind fixed bars.
   - Modals and bottom sheets use `max-w-md w-full` and `max-h-[85dvh] overflow-y-auto`.
