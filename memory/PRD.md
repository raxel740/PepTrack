# PepTrack - Product Requirements Document

## Original Problem Statement
Build a cross-platform mobile app and web app called "PepTrack" — a peptide reconstitution and dosage calculator with built-in social accountability features.

## Core Requirements
- **Core Calculator**: Reconstitution and Dosage calculators with visual syringe diagram and peptide selector dropdown
- **Dose Tracking & Scheduling**: Personal protocols, calendar view, dose logging, streaks, and configurable push notification reminders
- **Analytics**: Dedicated tab with dose history charts, adherence stats, and shareable progress cards
- **Social & Accountability**: Friends system with privacy controls, activity feed, "Motivate" button, and optional leaderboard
- **User Onboarding**: Questionnaire for new users to pre-select peptides of interest
- **User Profile & Settings**: Profile with stats, profile picture, bio, theme switcher, and privacy controls
- **Peptide Database**: Info cards for peptides and community request feature with duplicate detection
- **Tech Stack**: Expo for mobile/web, FastAPI backend, MongoDB database
- **Design**: Dark theme with clean, modern, minimal UI and customizable accent colors

## Tech Stack
- **Frontend**: React Native, Expo, Expo Router, TypeScript
- **Backend**: Python, FastAPI
- **Database**: MongoDB with pymongo
- **State Management**: Zustand, React Context
- **UI/Styling**: Custom StyleSheet, Dynamic theming, Animated API for micro-interactions
- **Authentication**: JWT (email/password), Emergent-managed Google OAuth, Apple Sign-In (JWKS verification)
- **Push Notifications**: expo-notifications

## Architecture
```
/app
├── backend/
│   ├── .env (MONGO_URL, DB_NAME, APPLE_CLIENT_ID)
│   ├── requirements.txt
│   ├── server.py
│   └── tests/
├── frontend/
│   ├── app/
│   │   ├── (tabs)/ - Main tab screens (calculator, protocol, inventory, analytics, social, profile)
│   │   ├── auth/ - Login, Register, Callback, Apple Callback
│   │   ├── protocol/ - Protocol CRUD screens
│   │   ├── social/ - Search, Requests, Leaderboard screens
│   │   ├── widget-reminders.tsx - Widget & manual reminders management
│   │   └── ... other screens
│   ├── src/
│   │   ├── components/ - Reusable components (SyringeVisual, DoseCard, FriendCard, AnimatedButton)
│   │   ├── services/
│   │   │   ├── api.ts - API client (includes widgetAPI, manualRemindersAPI)
│   │   │   ├── notifications.ts - Push notification service
│   │   │   └── widgetSync.ts - iOS widget data sync service
│   │   ├── store/authStore.ts - Auth state management
│   │   └── utils/ - Theme, animations
│   ├── targets/
│   │   └── widget/ - iOS widget target
│   │       ├── expo-target.config.js - Widget configuration
│   │       └── widget.swift - SwiftUI WidgetKit implementation
│   ├── app.json - Expo config with iOS entitlements
│   ├── eas.json - EAS build configuration
│   └── .env
└── memory/
    └── PRD.md
```

## Key DB Schema
- `users`: {id, email, display_name, password_hash, google_id, apple_id, push_token, theme, profile_picture, bio, streak stats, privacy settings, onboarding state}
- `dose_logs`: {user_id, peptide_id, peptide_name, amount, unit, timestamp}
- `protocols`: {user_id, name, peptides[], is_active, schedule}
- `peptide_requests`: {name, timestamp, votes}
- `friends`: {user_id, friend_id, status}

## Key API Endpoints
- POST /api/auth/register, POST /api/auth/login, GET /api/auth/me
- POST /api/auth/google (Emergent Google OAuth)
- POST /api/auth/apple (Apple Sign-In with JWKS verification)
- CRUD: /api/protocols, /api/doses, /api/peptides
- GET /api/dashboard, GET /api/analytics
- /api/friends (CRUD + motivate)
- POST /api/users/me/push-token

## Completed Features (as of Feb 13, 2026)

### Core Features
- [x] Email/password authentication with JWT
- [x] Google Social Login (Emergent-managed OAuth)
- [x] Apple Social Login (JWKS-based identity token verification)
- [x] Multi-step onboarding flow
- [x] Unified calculator (reconstitution + dosage merged into single scrollable page, no tabs)
- [x] Visual tuberculin syringe diagram with mL markings (not IU)
- [x] Syringe size preference (0.5mL/1mL) connected to calculator
- [x] Calculator math verified: concentration=vialMg*1000/bacML, doseML=desiredMcg/concentration
- [x] Keyboard-aware scroll: inputs scroll above keyboard on focus
- [x] Quick Dose preset buttons (parsed from common_dose_range, 3 presets: min/mid/max)
- [x] Oil-Based Injectables section in peptide modal (15 compounds)
- [x] Oil-based mode: hides reconstitution, uses mg dosing, shows vial concentration (mg/mL)
- [x] Testosterone variants: Test A, Test E, Test C, Test P, Undecanoate, Sustanon 250
- [x] Other oil-based: Tren A/E, Deca, NPP, EQ, Masteron P/E, Primobolan, DHB
- [x] Cycle Builder sub-tab in Protocol tab
- [x] Cycle CRUD: create, list, view detail, update, delete (backend + frontend)
- [x] Cycle calendar: week selector pills, Mon-Sun grid with color-coded injection events
- [x] Cycle weekly summary: compound, injection count, total dose/week, total volume/week
- [x] Cycle creator: name, duration, start date, multi-compound support, frequency per compound
- [x] Compound picker with sections (Peptides + Oil-Based Injectables)
- [x] Per-compound config: dose, concentration, start/end week, frequency (daily/eod/e3d/2x_wk/weekly)
- [x] Protocol management (create, edit, delete, toggle)
- [x] Dose logging and tracking
- [x] Streak system (current, best)
- [x] Analytics dashboard with charts and adherence stats
- [x] Shareable progress cards
- [x] Daily reminders system
- [x] Friends system with search, requests, privacy controls
- [x] Activity feed with friend cards
- [x] "Motivate" button with push notifications
- [x] Leaderboard
- [x] Profile with stats, picture upload, bio editing
- [x] Theme customization with accent colors
- [x] Peptide database with community request feature (duplicate detection)
- [x] Keyboard visibility fixes across input screens

### UI/UX Polish
- [x] AnimatedCard wrapper for fade-in animations across all tabs
- [x] Staggered list entrance animations (dose cards, protocol cards, friend cards)
- [x] Result card scale-in animations (calculator)
- [x] AnimatedButton component with press animations
- [x] Animation utilities library (useFadeIn, useScaleIn, useStaggeredList, usePulse, useShake)

### Glassmorphism UI Overhaul (Feb 21, 2026)
- [x] Enhanced theme system with expanded color palette (glass effects, glow colors, shadows)
- [x] Professional Settings screen with:
  - Section headers with icons (NOTIFICATIONS, APPEARANCE, CALCULATOR, ACCOUNT)
  - Glassmorphism cards with sharp edges
  - Enhanced toggle rows with icon boxes
  - Segmented controls for syringe/unit preferences
  - Theme color grid with 8 presets (Cyan Ice, Emerald, Violet, Rose, Amber, Sky Blue, Lime, Fuchsia)
  - Account info display with avatar and email
  - App footer with version info
- [x] Enhanced Calculator dropdown modal with:
  - Header with icon box and compound count
  - Enhanced search bar with result count
  - Category filter tabs (All, Peptides, Oil-Based)
  - Section headers with badges showing counts
  - Item rows with status badges (USING, INTERESTED)
  - Compound request link with enhanced styling
- [x] Enhanced Profile screen with:
  - GlassCard component for consistent styling
  - Stats grid with color-coded numbers
  - Streak cards with StatBox component
  - Privacy toggles with toggle boxes
  - Menu rows with icon boxes
- [x] Enhanced Social screen with:
  - ActionButton component with icon boxes
  - Quick actions row (Add, Requests, Ranks)
  - Motivations card with trend indicator
  - Enhanced empty state with centered icon box
- [x] Enhanced Auth screens (Login/Register) with:
  - Logo box with glassmorphism
  - Input fields with icon boxes
  - Password requirements indicators with visual dots
  - Social login buttons with consistent styling
  - Sharp edges (borderRadius: 0) throughout

### Phase 1 Features (Feb 23, 2026)
- [x] **Vial Inventory Tracker**
  - New Inventory tab with sub-tabs (Vials, Stacks, Costs)
  - Add/edit/delete vials with peptide selection
  - Track remaining amount with progress bars
  - Low stock warnings (<20%)
  - Auto-deduct from inventory when logging doses
  - Concentration calculator (mcg/mL)
- [x] **Stacking Presets**
  - Save peptide combinations with doses and frequencies
  - Apply stacks to create protocols with one tap
  - Stack cards with peptide breakdown
- [x] **Cost Tracking**
  - Cost per vial tracking
  - Total spent, monthly average, cost per dose analytics
  - Breakdown by peptide

### Phase 2 Features - Frontend Complete (Feb 26, 2026)
- [x] Photo Logging (backend: photo_url field in DoseLog, API ready)
- [x] Export Reports API (GET /api/export/report with comprehensive data)
- [x] Export CSV API (GET /api/export/doses-csv for dose data export)
- [x] **Photo Logging Service** - Created photoService.ts with camera/gallery support
- [x] **Export Reports Screen** - Full UI with format selection (Summary/CSV/Detailed), date range picker, and share functionality
- [x] Export Reports link added to Profile page under Account section
- [x] **Photo Capture in Dose Logging** - New DoseLogModal with:
  - Photo capture option (camera or gallery)
  - Tip: "Include your syringe with the dose drawn and the vial in the photo for accurate tracking"
  - Photo preview with retake/remove options
  - Notes field for additional context
  - Widget data sync after logging
- [x] **Stacking Presets UI** - Full frontend implementation:
  - Create/Edit/Delete stacks with compound combinations
  - "Apply to New Cycle" button to quickly create cycles from presets
  - Accessible from Protocol → Cycle Builder → "Stacking Presets" button
  - Searchable peptide picker for adding compounds
  - Dose and unit configuration per compound

### iOS Widget Feature (Feb 23, 2026)
- [x] **iOS Home Screen & Lock Screen Widgets**
  - SwiftUI WidgetKit implementation with countdown timer to next dose
  - Live timer that automatically updates and switches to next dose when timer hits 0
  - Small widget: Shows peptide name, dose, countdown, and streak
  - Medium widget: Enhanced layout with stats panel (streak, doses remaining)
  - Lock screen widgets: Circular, rectangular, and inline formats
  - App groups data sharing (group.com.peptrack.app.widget)
- [x] **Quick Log Feature**
  - Tap widget's "Quick Log" button to open app with pre-filled dose
  - Deep link support (peptrack://quicklog?peptide_name=...&dose=...&unit=...)
  - Dedicated Quick Log screen with one-tap confirmation
  - Auto-sync widget data after logging
  - Success animation and streak encouragement
- [x] **Manual Reminders System**
  - Create custom reminders independent of protocols
  - Select peptide from database or enter custom name
  - Configure dose, time, and repeat days
  - Toggle reminders on/off
  - Backend API: GET/POST/PUT/DELETE /api/reminders/manual
- [x] **Widget Data Sync**
  - Backend API: GET /api/widget/data, GET /api/widget/next-dose
  - Combines protocol schedules + manual reminders
  - Auto-sync on app foreground/background
  - Data sharing via react-native-shared-group-preferences
- [x] **Widget Reminders Screen**
  - New screen accessible from Settings (iOS only)
  - Widget preview showing next dose and stats
  - Manual reminder management with add/edit/delete
  - Day picker for custom schedules (weekdays/weekends/every day)
  - Instructions for adding widget to Home/Lock Screen
- [x] **Notification Integration**
  - Notifications fire when widget countdown reaches 0
  - Smart nudge reminder 30 min after scheduled time
  - Push tokens synced with backend for remote notifications

## Remaining Tasks

### UI Polish
- [x] All boxes and dropdown menus have 4px border radius (sharp edges as requested)

### Phase 3 - Platform Integrations (Feb 27, 2026)
- [x] iOS Home Screen Widget (completed - SwiftUI WidgetKit)
- [x] iOS Lock Screen Widget (completed - accessory widgets)
- [x] Quick Log from Widget (completed - deep link support)
- [x] **Apple Health / Google Health Connect Integration**
  - `healthService.ts` with cross-platform support
  - iOS: react-native-health with HealthKit
  - Android: react-native-health-connect
  - Tracks steps, distance, active calories
  - App permissions configured in app.json
  - Settings screen: Settings → Health & Fitness → Apple Health/Health Connect
- [x] **Weekly Progress Summary Notifications**
  - `weeklySummaryService.ts` with scheduled notifications
  - Configurable day (Monday-Sunday) and time
  - Summary includes: total doses, adherence rate, streak, top peptide
  - Test notification feature
  - Settings screen: Settings → Health & Fitness → Weekly Progress Summary

### Deployment
- [ ] Deploy the Application
- [ ] Backend refactoring: Break server.py into route modules

## 3rd Party Integrations
- expo-notifications (push notifications)
- expo-image-picker (profile pictures)
- expo-auth-session + expo-web-browser (Google OAuth)
- zustand (state management)
- react-native-svg (vector graphics)
- Emergent-managed Google Auth
- Apple Sign-In (JWKS verification via appleid.apple.com)
- @bacons/apple-targets (iOS widget native target)
- react-native-shared-group-preferences (widget data sharing)
- react-native-health (Apple HealthKit integration)
- react-native-health-connect (Google Health Connect integration)
- expo-sharing (export/share reports)
- expo-file-system (file operations)

## Test Credentials
- testuser@test.com / password123
- testuser2 (same password)
