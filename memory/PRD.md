# PepTrack - Product Requirements Document

## Original Problem Statement
Build a cross-platform mobile app and web app called "PepTrack" — a peptide reconstitution and dosage calculator with built-in social accountability features.

## Tech Stack
- **Frontend**: React Native, Expo, Expo Router, TypeScript
- **Backend**: Python, FastAPI
- **Database**: MongoDB (motor async driver)
- **Authentication**: JWT-based email/password
- **Styling**: Custom dark theme with dynamic color presets (8 themes)

## Core Features

### Implemented (Complete)
1. **Authentication** - Email/password login & registration with JWT tokens
2. **Peptide Database** - 26 common peptides seeded on startup with full info cards
3. **Reconstitution Calculator** - Select vial size + BAC water = concentration per unit
4. **Dosage Calculator** - Enter dose + concentration = draw amount with interactive syringe visual
5. **Interactive Syringe Diagram** - SVG with animated fill, gradient, tick marks, draw line indicator
6. **Peptide Selector Dropdown** - Top of calculator with search, categories
7. **Protocol Management** - Create, edit, toggle, delete protocols
8. **Dose Logging** - Log doses with date tracking, auto-increment user stats
9. **Streak Calculation** - Current streak, longest streak, total days tracked
10. **Friends System** - Send/accept/decline friend requests, view friends list
11. **Privacy Settings** - Public friends list, show peptides, leaderboard visibility, motivation opt-out
12. **Leaderboard** - Streak and adherence leaderboards respecting privacy settings
13. **Motivations** - Send motivational messages with 3/day per-friend rate limiting
14. **User Onboarding** - Multi-step questionnaire for peptide selection
15. **Profile Screen** - Profile picture upload, bio, stats, privacy toggles
16. **Theme Color Switcher** - 8 preset accent colors persisted via AsyncStorage
17. **Settings** - Notification toggles, syringe size preference, unit preference, theme color
18. **Analytics Tab** - Dose history bar chart (7D/30D/3M/Custom up to 6 months), summary stats (total doses, adherence %, active days), day-of-week analysis, top peptides ranking
19. **Shareable Progress** - Share progress card via Web Share API / clipboard
20. **Daily Reminders** - Per-peptide reminder management with configurable time (HH:MM), enable/disable toggle, persisted to backend
21. **Peptide Request** - Community feature to request new peptides with upvoting, **duplicate detection (case-insensitive), requestor identity hidden**
22. **Push Notifications** - Framework set up (expo-notifications)
23. **Resources/Safety Guide** - Peptide safety information
24. **Keyboard Handling** - Proper KeyboardAvoidingView with scroll-to-input across all form screens

## Architecture
```
/app
├── backend/
│   ├── server.py          # All API routes
│   ├── tests/             # pytest test files
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── app/
│   │   ├── (tabs)/
│   │   │   ├── index.tsx       # Calculator
│   │   │   ├── protocol.tsx    # Protocol management
│   │   │   ├── analytics.tsx   # NEW: Analytics dashboard
│   │   │   ├── social.tsx      # Social feed
│   │   │   └── profile.tsx     # User profile
│   │   ├── auth/               # Login, Register, Onboarding
│   │   ├── social/             # Leaderboard, Requests, Search
│   │   └── settings.tsx        # Settings with theme picker
│   ├── src/
│   │   ├── components/         # SyringeVisual, etc.
│   │   ├── services/           # API client, notifications
│   │   ├── store/              # authStore, themeStore (Zustand)
│   │   ├── types/              # TypeScript interfaces
│   │   └── utils/              # theme.ts (static + dynamic)
│   └── package.json
└── memory/
    └── PRD.md
```

## Key API Endpoints
- Auth: `/api/auth/register`, `/api/auth/login`, `/api/auth/me`, `/api/auth/profile`
- Peptides: `/api/peptides`, `/api/peptides/search/{query}`
- Protocols: `/api/protocols` (CRUD)
- Doses: `/api/doses` (CRUD)
- Friends: `/api/friends`, `/api/friends/request/{id}`
- Motivations: `/api/motivations` (with 3/day rate limit)
- Leaderboard: `/api/leaderboard`
- **Analytics**: `/api/analytics/dose-history`, `/api/analytics/share-card`
- **Reminders**: `/api/reminders` (GET/PUT)

## Upcoming Tasks
- **P2**: Deployment
- **P2**: Sync syringe size preference with calculator
- **P3**: Social logins (Google/Apple)
- **P3**: UI/UX animation polish
- **P3**: Backend refactoring (break server.py into route modules)

## Test Credentials
- testuser@test.com / password123

## Last Updated
February 13, 2026 - Added Analytics tab, shareable progress, daily reminders
