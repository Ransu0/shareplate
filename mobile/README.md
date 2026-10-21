# SharePlate Mobile

Expo + React Native + TypeScript mobile client for SharePlate.

## Implemented

- Supabase Auth session persistence
- Role-aware donor / recipient experience
- Organization switching for same-type memberships
- Donor quick-publish listings
- Donor listing lifecycle controls
- Recipient browse + claim
- Donor approve/reject claims
- Pickup confirmation / failed pickup
- Recipient distribution recording
- In-app notifications + mark read
- Shared Supabase RLS / SECURITY DEFINER domain rules
- EAS preview/production build profiles
- GitHub CI validation

## Local setup

1. Copy `.env.example` to `.env`.
2. Put the SharePlate publishable key in `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
3. Run `npm install`.
4. Run `npx expo start`.

Only use the public/publishable Supabase key in the app. Never place a service-role key in mobile code.

## Builds

`eas.json` contains development, preview and production profiles. The preview Android profile produces an APK.

For cloud native builds, create/link the project in Expo EAS and connect the GitHub repository with the project root set to `/mobile`. Then the included `.eas/workflows/build-preview.yml` can build Android and iOS previews.

GitHub Actions in the repository root runs web checks and an Android Expo export as a compile/bundle validation on every push and pull request.
