# PepTrack - Product Requirements Document

## Original Problem Statement
Build a cross-platform mobile app and web app called "PepTrack" — a peptide reconstitution and dosage calculator with built-in social accountability features.

## Tech Stack
- **Frontend**: React Native, Expo, Expo Router, TypeScript
- **Backend**: Python, FastAPI
- **Database**: MongoDB (motor async driver)
- **Authentication**: JWT-based email/password
- **Styling**: Custom dark theme with dynamic color presets

## Core Features

### Implemented (Complete)
1. **Authentication** - Email/password login & registration with JWT tokens
2. **Peptide Database** - 26 common peptides seeded on startup with full info cards
3. **Reconstitution Calculator** - Select vial size + BAC water = concentration per unit
4. **Dosage Calculator** - Enter dose + concentration = draw amount with interactive syringe visual
5. **Interactive Syringe Diagram** - SVG with animated fill, gradient, tick marks, draw line indicator
6. **Peptide Selector Dropdown** - Top of calculator with search, categories, user's peptides sorted first
7. **Protocol Management** - Create, edit, toggle, delete protocols with multiple peptides
8. **Dose Logging** - Log doses with date tracking, auto-increment user stats
9. **Streak Calculation** - Current streak, longest streak, total days tracked (backend aggregation)
10. **Friends System** - Send/accept/decline friend requests, view friends list
11. **Privacy Settings** - Public friends list, show peptides, leaderboard visibility, motivation opt-out
12. **Leaderboard** - Streak and adherence leaderboards respecting privacy settings
13. **Motivations** - Send motivational messages with 3/day per-friend rate limiting
14. **User Onboarding** - Multi-step questionnaire for peptide selection after registration
15. **Profile Screen** - Profile picture upload (base64), bio, stats, privacy toggles
16. **Theme Color Switcher** - 8 preset accent colors (Cyan, Emerald, Violet, Rose, Amber, Sky Blue, Lime, Fuchsia) persisted via AsyncStorage
17. **Settings** - Notification toggles, syringe size preference, unit preference, theme color
18. **Peptide Request** - Community feature to request new peptides with upvoting
19. **Push Notifications** - Framework set up (expo-notifications)
20. **Resources/Safety Guide** - Peptide safety information

### Privacy Enforcement (Backend)
- `/api/friends` - Respects `show_peptides_to_friends` and `show_only_streak_data`
- `/api/leaderboard` - Filters users where `appear_on_leaderboards` is false
- `/api/users/{id}/friends` - Checks `friends_list_public` flag
- `/api/motivations` - Checks `allow_motivations` flag + 3/day rate limit

## Architecture
```
/app
├── backend/
│   ├── server.py          # All API routes (1415 lines)
│   ├── requirements.txt
│   └── .env
├── frontend/
│   ├── app/
│   │   ├── (tabs)/        # Calculator, Protocol, Social, Profile tabs
│   │   ├── auth/          # Login, Register
│   │   ├── social/        # Leaderboard, Requests, Search
│   │   └── *.tsx          # Settings, Resources, Onboarding, etc.
│   ├── src/
│   │   ├── components/    # SyringeVisual, DoseCard, FriendCard
│   │   ├── services/      # API client, notifications
│   │   ├── store/         # authStore, themeStore (Zustand)
│   │   ├── types/         # TypeScript interfaces
│   │   └── utils/         # theme.ts (static + dynamic)
│   └── package.json
└── memory/
    └── PRD.md
```

## Key API Endpoints
- `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `PUT /api/auth/profile`, `PUT /api/auth/profile-picture`
- `POST /api/auth/onboarding`, `POST /api/auth/skip-onboarding`
- `GET /api/peptides`, `GET /api/peptides/search/{query}`
- `GET/POST /api/protocols`, `PUT/DELETE /api/protocols/{id}`
- `GET/POST /api/doses`, `DELETE /api/doses/{id}`
- `GET /api/friends`, `POST /api/friends/request/{id}`
- `POST /api/motivations`, `GET /api/motivations/received`
- `GET /api/leaderboard`, `GET /api/dashboard`
- `POST /api/peptide-requests`

## Upcoming Tasks (P1-P3)
- **P2**: Deploy the application
- **P2**: Add syringe type preference syncing with calculator
- **P3**: Social logins (Google/Apple)
- **P3**: UI/UX polish with animations and transitions
- **P3**: Backend refactoring (break server.py into route modules)

## Test Credentials
- testuser@test.com / password123

## Last Updated
February 13, 2026
