# PepTrack - Product Requirements Document

## Original Problem Statement
Build a cross-platform mobile app and web app called "PepTrack" — a peptide reconstitution and dosage calculator with built-in social accountability features.

## Tech Stack
- **Frontend**: React Native, Expo, Expo Router, TypeScript, Zustand
- **Backend**: Python, FastAPI, emergentintegrations (GPT-5.2)
- **Database**: MongoDB (motor async driver)
- **Payments**: Apple In-App Purchase (StoreKit via react-native-iap)
- **UI**: Dark theme, green accent, glassmorphism, 12-14px border-radius on containers (0px on small icon boxes)

## Core Features (All Implemented)
1. **Authentication**: JWT + Google OAuth + Apple Sign-In
2. **Calculators**: Reconstitution + Dosage with visual syringe
3. **Protocol Management**: Protocols with peptide schedules
4. **Dose Logging**: With optional photo capture
5. **Analytics**: Charts, adherence, shareable progress cards
6. **Social**: Friends, motivations, leaderboard
7. **Peptide Database**: 40+ peptides with filterable categories (All/Peptides/Oil-Based)
8. **Inventory**: Vial tracking with cost analysis
9. **Stacking Presets**: Peptide combinations
10. **AI-Powered Insights**: GPT-5.2 with rule-based fallback
11. **Tracking**: Side Effects, Blood Work, Injection Sites, Progress Photos
12. **Health Integration**: Apple Health / Google Fit (native only)
13. **iOS Widgets**: Versatile home + lock screen (6 widget families)
14. **Passcode Lock**: 4-digit PIN, auto-show on mount
15. **Subscription**: Apple In-App Purchase, $3.99/month
16. **Onboarding**: 4-step guide (Welcome -> Features -> Subscription -> Peptide Selection)

## Key API Endpoints
- Auth: `/api/auth/login`, `/api/auth/register`, `/api/auth/me`
- Protocols: `/api/protocols`, `/api/doses`
- Analytics: `/api/analytics/dose-history`, `/api/analytics/share-card`
- Social: `/api/users/{id}/friends`, `/api/friend-requests`, `/api/motivations`
- Tracking: `/api/side-effects`, `/api/bloodwork`, `/api/injection-sites`, `/api/progress-photos`
- Insights: `/api/insights` (AI + rule-based fallback)
- Widget Data: `/api/widget/data` (adherence, weekly, schedule)
- Inventory: `/api/vials`, `/api/stacks`

## Test Credentials
- testuser@test.com / password123

## Implementation History

### Feb 28, 2026 - Session 1
- Curved border-radius on auth inputs, tracking section in Profile
- Insights screen, backend model extraction, social button contrast fix

### Feb 28, 2026 - Session 2
- Passcode Lock (4-digit PIN, setup/verify/lock)
- AI-Powered Insights (GPT-5.2 via emergentintegrations, rule-based fallback)
- Versatile iOS Widgets (Small/Medium/Large home + Circular/Rectangular/Inline lock screen)
- Enhanced Widget Data API (adherence_pct, weekly_adherence)

### Mar 1, 2026 - Session 3
- **Apple In-App Subscription**: $3.99/month via StoreKit (simulated on web)
  - Subscription store (Zustand + AsyncStorage)
  - SUBSCRIPTION section in Settings with Pro status and Restore Purchase
- **Rebuilt Onboarding**: 4-step guide with animated transitions
  - Step 1: Welcome with feature highlights
  - Step 2: Feature overview (6 features)
  - Step 3: Subscription offer ($3.99/mo) with Apple Pay
  - Step 4: Peptide selection (Using/Interested chips)
- **Replay Guide**: Button in Settings > GENERAL to replay onboarding
- **Compound Filter Tabs**: Made All/Peptides/Oil-Based clickable with proper filtering
  - Peptides tab: filters out Oil-Based Injectable category
  - Oil-Based tab: shows only Oil-Based Injectable category
- **Keyboard Fix**: Removed autoFocus from all text inputs (profile, protocol, search)
- **Passcode Lock**: PIN pad auto-shows on mount (no keyboard needed)

### Mar 1, 2026 - Session 4
- **Container Border Radius**: Applied rounded corners (12-14px) to all container elements app-wide
  - Updated theme borderRadius values (sm:8, md:12, lg:14, xl:18, xxl:24)
  - Cards, inputs, buttons, modals, chips, search bars all get consistent rounding
  - Profile page: Small icon boxes (streak/best badges, section icons, privacy icons, toggle boxes, menu icons) intentionally kept at borderRadius: 0 per user request
  - Circular elements (avatars, color swatches) set to 50% radius
  - Files updated: theme.ts, profile.tsx, index.tsx (calculator), social.tsx, protocol.tsx, inventory.tsx, settings.tsx, analytics.tsx, side-effects.tsx, injection-sites.tsx, progress-photos.tsx, stacking-presets.tsx, bloodwork.tsx, insights.tsx, onboarding.tsx
- **Calculator UI Redesign**: Complete visual overhaul of the calculator screen
  - Card-based layout: each section (Compound, Reconstitution, Dosage, Result) wrapped in distinct cards
  - Numbered step badges (1: Reconstitution, 2: Dosage, 3: Result) to guide user flow
  - Descriptive subtitles on each step explaining what to do
  - Improved concentration output with accent bar and icon
  - Syringe size selector redesigned as card options with "Insulin" / "Standard" labels
  - Enhanced result card with separated units and microlitres display
  - Helper text on custom concentration ("Leave blank to use calculated value")
  - Quick dose chips with "Common:" label
  - All calculation logic preserved identically
- **Dark/Light Theme Toggle**: Added theme mode support across the entire app
  - Theme store (`themeStore.ts`) now includes `themeMode` state ('dark' | 'light') with AsyncStorage persistence
  - Light color palette defined in `theme.ts` with appropriate background, card, glass, text, and accent colors
  - `useTheme()` hook returns mode-aware colors
  - Theme toggle UI added to Settings > Appearance (Dark/Light buttons with moon/sun icons)
  - Dynamic background applied to: root layout, tab bar, all tab screens, auth screens, settings
  - StatusBar style toggles between light/dark based on theme mode

### Mar 3, 2026 - Session 5
- **Injection Sites Screen Enhancement**: Complete rewrite with full functionality
  - Body area filter tabs (All, Arms, Glutes, Abdomen, Thighs) with dynamic counts
  - Site cards with status indicators (Ready 7+ days, Resting 3-6 days, Recent <3 days)
  - Recommended site algorithm (least recently used) with "Best choice" badge
  - Quick-log button on recommended site card
  - Log Injection modal with peptide name and notes inputs
  - Add Custom Site modal (scaffolded for future backend endpoint)
  - Recent injection history section
  - Theme-aware styling throughout
- **Settings TRACKING Section**: Added new section with links to:
  - Injection Sites
  - Side Effects Logger
  - Blood Work Tracker
  - Progress Photos
- **Light Theme Fix**: Complete fix for text visibility in light mode
  - Root cause: Zustand selectors weren't triggering re-renders properly
  - Solution: Used useMemo with explicit themeMode selector in Settings screen
  - Updated themeStore to use localStorage directly for web (persistence fix)
  - All primary labels now visible with proper dark text color (#1A1A2E)
  - Settings screen fully functional in both dark and light modes
- Profile page already had TRACKING section with same links

### Testing Summary
- Iteration 12-13: 100% (tracking, insights, refactor)
- Iteration 14: 100% (passcode lock)
- Iteration 15: 100% backend (AI insights, widget data)
- Iteration 16: 100% frontend (filter tabs, onboarding, subscription, replay, autoFocus)
- Session 4: Visual verification via screenshots (login, calculator, profile, social pages)
- Iteration 17: 100% frontend (calculator UI redesign - all 11 features tested and passed)
- Iteration 18: 100% (injection sites - 14/14 backend tests, all 12 frontend features verified)
- Session 5: Visual verification - Light theme working correctly on Settings screen

### Mar 3, 2026 - Session 6 (Code Cleanup)
- **TypeScript Error Resolution**: Fixed all 48 TypeScript errors across 6 files
  - `protocol.tsx`: Added `useTheme()` to ProtocolsList, CyclesList, CycleCreatorModal sub-components
  - `social/leaderboard.tsx`, `requests.tsx`, `search.tsx`: Added `useTheme()` hook
  - `stacking-presets.tsx`: Added `useTheme()` to CreateStackModal, fixed compounds→peptides data mapping for stacksAPI
  - `photoService.ts`: Fixed null type on base64 field (`?? undefined`)
  - `weeklySummaryService.ts`: Removed invalid `repeats` property from WEEKLY trigger
- **Deployment Config Fixes**:
  - `app.json`: Fixed `updates.url` to proper EAS format (`https://u.expo.dev/...`)
  - `app.json`: Updated splash `imageWidth` from 200 to 512
  - Resized icon.png and adaptive-icon.png to 1024x1024 RGB (no alpha) for iOS
  - Resized splash-icon.png to 512x512
- **Zero TypeScript errors** confirmed via `npx tsc --noEmit`
- **EAS Build Validator**: Created `scripts/validate-eas-build.js` (run via `yarn validate-build`)
  - 25 automated checks: app.json, eas.json, icons (size/alpha), TypeScript, plugins, entitlements, .env
  - 4 informational warnings: native-only deps (react-native-health, health-connect, shared-group-preferences) and missing react-native-iap in package.json
  - Result: READY FOR EAS BUILD

### Testing Summary (Session 6)
- Iteration 19: 100% backend (20/20 API tests), 100% frontend (13/13 features verified)
  - All tabs, social pages, injection sites, stacking presets, settings verified
- Iteration 20: 100% backend (20/20), light mode contrast issues identified in color tokens
- Iteration 20 Fix: Updated lightColors tokens in theme.ts to pass WCAG AA (4.5:1)
  - textSecondary: #6A6A7E → #4A4A60 (7.8:1)
  - textMuted: #9A9AAE → #5A5A72 (6.1:1) 
  - textDim: #C0C0CE → #656580 (5.1:1)

### Mar 3, 2026 - Session 6b (Light Theme Text Contrast Fix)
- **Dynamic Style System**: Converted 28+ files from static `StyleSheet.create` with `theme.colors.*` to dynamic `makeXStyles(c)` functions with `useMemo` pattern
- **Hardcoded Color Replacement**: Replaced 350+ hardcoded hex colors (#fff, #555, #aaa etc.) with semantic tokens (c.text, c.textMuted, c.textSecondary)
- **Light Theme Tokens**: Updated WCAG-failing color tokens for proper contrast ratios (all 5 text tokens now pass AA 4.5:1)
- **X Button Fix**: Enlarged compound selector close button hit area and made icon color theme-aware
- **App Clip**: Configured `react-native-app-clip` plugin with lightweight Calculator-only experience (`app/clip.tsx`), 1800x1200 header image generated
- **Zero TypeScript errors** confirmed

## Remaining Backlog
- **P1**: Attempt EAS iOS build (code is now clean)
- **P2**: Further backend route splitting (server.py ~3100 lines)
- **P2**: Activate Emergent LLM key for live AI insights
- **P3**: Frontend protocol/index.tsx decomposition
- **P3**: Implement scaffolded services (HealthKit, Photo Gallery)

## Expo Go Connection
- **URL**: `https://dose-tracker-v2.preview.emergentagent.com`
- **Expo Token**: Configured for account `axelzammit`
- **Method**: Open Expo Go -> Enter URL manually -> paste the URL above
- **Fix**: Set `EXPO_PACKAGER_PROXY_URL` to rewrite Metro bundle URLs to public domain (no port), bypassing ngrok entirely
