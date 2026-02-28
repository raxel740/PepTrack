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
│   │   ├── insights.tsx    # AI Insights screen
│   │   ├── progress-photos.tsx
│   │   ├── side-effects.tsx
│   │   ├── stacking-presets.tsx
│   │   └── settings.tsx
│   ├── src/
│   │   ├── components/     # Reusable UI components
│   │   ├── services/       # API, health, weekly summary
│   │   ├── store/          # Zustand stores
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
11. **Tracking Features**:
    - Side Effects Logger
    - Blood Work Tracker
    - Injection Site Rotation
    - Progress Photos Gallery
12. **Health Integration**: Apple Health / Google Fit (native only)
13. **Weekly Summary**: Configurable notifications (native only)
14. **iOS Widgets**: Home/Lock screen widgets with countdown timers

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

### Session Changes
- **P0**: Curved border-radius (12px) on login/register input boxes, buttons, social buttons
- **P1**: TRACKING section added to Profile page with navigation to all tracking screens
- **P1**: Insights screen created with rule-based analysis display
- **P2**: Backend models extracted to `models.py` (reduced server.py by ~200 lines)
- **Low**: Social page action button contrast improved (cardElevated background, 4px radius)
- **Low**: Badge border-radius fixed on social page

### Testing
- Iteration 12: 100% pass (14/14 backend, all frontend) - tracking features
- Iteration 13: 100% pass (12/12 backend, all frontend) - insights, refactor, social fixes

## Remaining Backlog
- **P2**: AI-powered insights with LLM integration (currently rule-based)
- **P2**: Further backend refactoring (split routes into separate files)
- **P3**: App deployment to App Store / Google Play
- **P3**: Fix ngrok tunnel issue (deprioritized by user)
- **P3**: Frontend protocol/index.tsx decomposition (600+ lines)
