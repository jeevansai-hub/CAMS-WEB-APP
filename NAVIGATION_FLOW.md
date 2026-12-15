# Navigation Flow — Vignan SCAMS Mobile

```text
Splash (01)
  └─▶ Sign In (02)
        └─▶ Faculty Home (03) [Tab: Home]
              ├─▶ Attendance List (04) [Tab: Attendance]
              │     ├─▶ Start Attendance Session (05)
              │     │     ├─▶ Attendance Processing (06) ──▶ Attendance Review (07)
              │     │     └─▶ Manual Fallback ────────────▶ Attendance Review (07)
              │     └─▶ Attendance Review (07)
              │           └─▶ Attendance Approval (08) ──▶ (Locks & Syncs to ECAP)
              ├─▶ Student Onboarding Entry (09)
              │     └─▶ Academic Scope Selection (10)
              │           └─▶ Registration Number Entry (11)
              │                 └─▶ ECAP Lookup Loading (12)
              │                       └─▶ ECAP Student Record (13)
              │                             └─▶ Student Identity Confirmation (14)
              │                                   └─▶ Consent (Step 3) ──▶ Face Scan (Step 4) ──▶ Finish (Step 5)
              ├─▶ Students Directory [Tab: Students] ──▶ Student Onboarding Entry (09)
              ├─▶ Reports & Audit [Tab: Reports] ──▶ Attendance Review/Summary
              └─▶ More & Diagnostics [Tab: More] ──▶ Reset Demo / Sign Out
```
