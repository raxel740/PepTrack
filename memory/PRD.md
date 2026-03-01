# PepTrack - Product Requirements Document

## Original Problem Statement
Build a cross-platform mobile app and web app called "PepTrack" — a peptide reconstitution and dosage calculator with built-in social accountability features.

## Tech Stack
- **Frontend**: React Native, Expo, Expo Router, TypeScript, Zustand
- **Backend**: Python, FastAPI, emergentintegrations (GPT-5.2 via Emergent LLM key)
- **Database**: MongoDB (motor async driver)
- **UI**: Dark theme with green accent, glassmorphism, 4px border-radius (12px on auth inputs)
- **Native**: SwiftUI widgets, expo-apple-targets

## Architecture
```
/app
├── backend/
│   ├── .env                # MONGO_URL, DB_NAME, EMERGENT_LLM_KEY
│   ├── models.py           # Extracted Pydantic models
│   ├── requirements.txt
│   └── server.py           # FastAPI app (routes + helpers + AI insights)
├── frontend/
│   ├── app/
│   │   ├── (tabs)/         # Main tab screens (6 tabs)
│   │   ├── auth/            # Login, Register, Callbacks
│   │   ├── insights.tsx     # AI Insights screen with adherence circle
│   │   ├── bloodwork.tsx, injection-sites.tsx, side-effects.tsx, progress-photos.tsx
│   │   └── settings.tsx     # Includes SECURITY section with passcode lock
│   ├── src/
│   │   ├── components/
│   │   │   └── PasscodePad.tsx  # 4-digit PIN entry component
│   │   ├── services/        # API, widgetSync, healthService, weeklySummary
│   │   ├── store/
│   │   │   └── passcodeStore.ts # Zustand passcode state management
│   │   └── utils/           # Theme, animations
│   └── widgets/
│       ├── PepTrackWidget.swift   # Versatile SwiftUI widgets (all families)
│       └── expo-target.config.js
└── memory/
    └── PRD.md
```

## Core Features (Implemented)
1. **Authentication**: JWT + Google OAuth + Apple Sign-In
2. **Calculators**: Reconstitution + Dosage with visual syringe
3. **Protocol Management**: Create/edit protocols with peptide schedules
4. **Dose Logging**: With optional photo capture
5. **Analytics**: Charts, adherence stats, shareable progress cards
6. **Social Features**: Friends, activity feed, motivations, leaderboard
7. **Peptide Database**: 40+ peptides with info cards
8. **Inventory**: Vial tracking with cost analysis
9. **Stacking Presets**: Peptide combinations
10. **AI-Powered Insights**: GPT-5.2 via Emergent LLM key with rule-based fallback
11. **Tracking**: Side Effects, Blood Work, Injection Sites, Progress Photos
12. **Health Integration**: Apple Health / Google Fit (native only)
13. **Weekly Summary**: Configurable notifications (native only)
14. **iOS Widgets**: Versatile home + lock screen widgets
    - Home Screen: Small (next dose), Medium (schedule), Large (weekly chart + schedule)
    - Lock Screen: Circular (adherence %), Rectangular (next dose / weekly chart), Inline (streak / adherence)
15. **Passcode Lock**: 4-digit PIN in Settings > Security
16. **Backend Models Extracted**: `models.py` for cleaner architecture

## Key API Endpoints
- Auth: `/api/auth/login`, `/api/auth/register`, `/api/auth/me`
- Protocols: `/api/protocols`, `/api/doses`
- Analytics: `/api/analytics/dose-history`, `/api/analytics/share-card`
- Social: `/api/users/{id}/friends`, `/api/friend-requests`, `/api/motivations`
- Tracking: `/api/side-effects`, `/api/bloodwork`, `/api/injection-sites`, `/api/progress-photos`
- **Insights**: `/api/insights` (AI-powered with rule-based fallback, returns adherence_pct + source)
- **Widget Data**: `/api/widget/data` (enhanced with adherence_pct, weekly_adherence array)
- Inventory: `/api/vials`, `/api/stacks`

## Test Credentials
- testuser@test.com / password123
- testuser2 (same password)

## Implementation History

### Feb 28, 2026 - Session 1
- Curved border-radius (12px) on login/register inputs and buttons
- TRACKING section added to Profile with navigation to all tracking screens
- Insights screen created, backend models extracted
- Social page button contrast improved

### Feb 28, 2026 - Session 2
- **Passcode Lock Feature**: Full 4-digit PIN with setup/verify/lock flows
- **AI-Powered Insights**: GPT-5.2 integration via emergentintegrations library
  - Gathers user context: adherence, side effects, injection sites, blood work
  - Falls back to comprehensive rule-based insights when AI unavailable
  - Frontend shows adherence circle with % + source label
- **Versatile iOS Widgets**: Complete SwiftUI implementation
  - Home Screen: Small, Medium, Large with next dose, schedule, weekly chart
  - Lock Screen: Circular, Rectangular, Inline with adherence, streak, countdown
  - Rectangular and Inline alternate content every 30 minutes
- **Enhanced Widget Data API**: Now includes adherence_pct and weekly_adherence array
- **Widget Sync Service**: Updated to pass full data payload to native widgets

### Testing Summary
- Iteration 12: 100% (tracking features)
- Iteration 13: 100% (insights, refactor, social)
- Iteration 14: 100% (passcode lock)
- Iteration 15: Backend 100% (17/17), Frontend verified via screenshots

## AI Integration Notes
- **LLM Key**: Emergent LLM key (`EMERGENT_LLM_KEY` in backend/.env)
- **Model**: OpenAI GPT-5.2 via emergentintegrations library
- **Status**: Key currently inactive (needs balance). Rule-based fallback works perfectly.
- **To activate**: Go to Profile -> Universal Key -> Add Balance

## Remaining Backlog
- **P2**: Further backend refactoring (split routes into separate files)
- **P3**: App deployment to App Store / Google Play
- **P3**: Fix ngrok tunnel issue (deprioritized by user)
- **P3**: Frontend protocol/index.tsx decomposition (600+ lines)
