# PepTrack - Product Requirements Document

## Original Problem Statement
Build a cross-platform mobile app and web app called "PepTrack" — a peptide reconstitution and dosage calculator with built-in social accountability features.

## Tech Stack
- **Frontend**: React Native, Expo, Expo Router, TypeScript, Zustand
- **Backend**: Python, FastAPI
- **Database**: MongoDB (motor async driver)
- **UI**: Custom dark theme with green accent, glassmorphism, 4px border-radius (12px on auth inputs)
- **Native**: SwiftUI widgets, expo-apple-targets

## Architecture
```
/app
├── backend/
│   ├── .env
│   ├── models.py          # Extracted Pydantic models
│   ├── requirements.txt
│   └── server.py          # FastAPI app (routes + helpers)
├── frontend/
│   ├── app/
│   │   ├── (tabs)/        # Main tab screens
│   │   ├── auth/           # Login, Register, Callbacks
│   │   ├── bloodwork.tsx
│   │   ├── health-integration.tsx
│   │   ├── injection-sites.tsx
│   │   ├── insights.tsx    # Rule-based Insights screen
│   │   ├── progress-photos.tsx
│   │   ├── side-effects.tsx
│   │   ├── stacking-presets.tsx
│   │   └── settings.tsx    # Includes SECURITY section with passcode lock
│   ├── src/
│   │   ├── components/
│   │   │   └── PasscodePad.tsx  # 4-digit PIN entry component
│   │   ├── services/       # API, health, weekly summary
│   │   ├── store/
│   │   │   └── passcodeStore.ts # Zustand passcode state management
│   │   └── utils/          # Theme, animations
│   └── widgets/            # iOS SwiftUI widgets
└── memory/
    └── PRD.md
```

## Core Features (Implemented)
1. **Authentication**: JWT-based login/register + Google OAuth + Apple Sign-In
2. **Calculators**: Reconstitution + Dosage calculators with visual syringe
3. **Protocol Management**: Create/edit protocols with peptide schedules
4. **Dose Logging**: Log doses with optional photo capture
5. **Analytics**: Dose history charts, adherence stats, shareable progress cards
6. **Social Features**: Friends system, activity feed, motivations, leaderboard
7. **Peptide Database**: 40+ peptides with info cards, community requests
8. **Inventory**: Vial tracking with cost analysis
9. **Stacking Presets**: Save and manage peptide combinations
10. **Insights**: Rule-based analysis of dosing patterns, adherence, side effects
11. **Tracking Features**: Side Effects, Blood Work, Injection Sites, Progress Photos
12. **Health Integration**: Apple Health / Google Fit (native only)
13. **Weekly Summary**: Configurable notifications (native only)
14. **iOS Widgets**: Home/Lock screen widgets with countdown timers
15. **Passcode Lock**: 4-digit PIN to protect app access (Settings > Security)

## Key API Endpoints
- Auth: `/api/auth/login`, `/api/auth/register`, `/api/auth/me`
- Protocols: `/api/protocols`, `/api/doses`
- Analytics: `/api/analytics/dose-history`, `/api/analytics/share-card`
- Social: `/api/users/{id}/friends`, `/api/friend-requests`, `/api/motivations`
- Tracking: `/api/side-effects`, `/api/bloodwork`, `/api/injection-sites`, `/api/progress-photos`
- Insights: `/api/insights`
- Inventory: `/api/vials`, `/api/stacks`

## Test Credentials
- testuser@test.com / password123
- testuser2 (same password)

## What's Been Implemented (Feb 28, 2026)

### Session 1 Changes
- Curved border-radius (12px) on login/register inputs and buttons
- TRACKING section added to Profile page with navigation to all tracking screens
- Insights screen created with rule-based analysis
- Backend models extracted to `models.py`
- Social page action button contrast improved

### Session 2 Changes (Current)
- **Passcode Lock Feature**: Full implementation including:
  - SECURITY section in Settings with Passcode Lock toggle
  - 4-digit PIN setup flow (set -> confirm) using PasscodePad component
  - Full-screen lock screen overlay in root layout when app opens (if enabled)
  - AppState listener to re-lock when app goes to background (native)
  - Verification required to disable passcode
  - Secure local storage via expo-secure-store (AsyncStorage fallback on web)
  - Error handling for wrong PIN with shake animation

### Testing Summary
- Iteration 12: 100% pass - tracking features
- Iteration 13: 100% pass - insights, refactor, social fixes
- Iteration 14: 100% pass - passcode lock feature (all flows verified)

## Remaining Backlog
- **P2**: AI-powered insights with LLM integration (currently rule-based)
- **P2**: Further backend refactoring (split routes into separate files)
- **P3**: App deployment to App Store / Google Play
- **P3**: Fix ngrok tunnel issue (deprioritized by user)
- **P3**: Frontend protocol/index.tsx decomposition (600+ lines)
