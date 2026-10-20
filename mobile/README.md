# SharePlate Mobile

Expo + React Native + TypeScript mobile client for SharePlate.

## Current foundation

- Expo Router
- Supabase Auth session persistence
- Same Supabase project / RLS model as the web app
- Sign in / sign out
- Organization membership context
- SharePlate green visual foundation

## Local setup

1. Copy `.env.example` to `.env`.
2. Put the SharePlate publishable key in `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Run `npm install`.
4. Run `npx expo start`.

The mobile app intentionally uses the public/publishable Supabase key only. Never put a service-role key in the app.

## Next build steps

Add role-aware navigation, donor listings, recipient browse/claims, pickup, distribution, notifications, onboarding, and mobile deep-link handling.
