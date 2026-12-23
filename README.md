# BloodDono Mobile

The Android app for BloodDono, which connects blood donors in Egypt with the patients who need them. Built with React Native and Expo on a Supabase backend, in English and Arabic.

[Download the APK](https://github.com/amrogad/blooddono-mobile/releases/latest/download/app-release.apk) · [Website](https://blooddono-two.vercel.app/) · [Web repo](https://github.com/amrogad/blooddono)

[![CI](https://github.com/amrogad/blooddono-mobile/actions/workflows/ci.yml/badge.svg)](https://github.com/amrogad/blooddono-mobile/actions/workflows/ci.yml)

To look around, press **User** on the sign-in screen. It opens a demo account with one tap.

## An assistant that drafts the request for you

The request form has nine fields, and someone looking for blood is usually in a hurry. So you can tell the assistant what you need in your own words. It asks for whatever is missing and shows you a card to check. Nothing is saved until you press Confirm.

<img src="screenshots/assistant-draft.png" alt="The assistant asks why the blood is needed, then shows the finished request as a card with a Confirm and post button" width="300" />

It also answers questions about who can donate and how to prepare. The model has two tools:

- `find_compatible_donors` counts the real donors in a city by blood type. The model only sees the counts, never names or photos.
- `draft_donation_request` checks the details and returns a draft. A missing field or a date in the past comes back as a question to you.

The model runs in a [Supabase Edge Function](supabase/functions/ask-assistant), so the API key never ships in the app. I test it with 24 questions of my own (`npm run eval`). An early run caught the model leaving A- and O- donors out for an A+ patient, so it now gets the full compatibility table with every question instead of working from memory.

## Screenshots

| Open requests | A request | Find donors | Arabic, dark |
|---|---|---|---|
| <img src="screenshots/requests.png" alt="Open requests, the user's own city first" width="200" /> | <img src="screenshots/request-detail.png" alt="A request with the hospital on a map" width="200" /> | <img src="screenshots/donors.png" alt="Donors who can give to an A+ patient in Nasr City" width="200" /> | <img src="screenshots/requests-ar.png" alt="Open requests in Arabic, dark mode, right to left" width="200" /> |

## How it's built

- **Requests** are grouped by when the blood is needed. Inside each group your own city comes first, then the rest of your governorate.
- **Accepting** checks again that the request is still open, because the screen may have been open for a while. Then you both know: the donor sees it on the request, and the person who posted it sees who accepted and their email.
- **Maps** use Leaflet and OpenStreetMap inside a WebView, so there is no maps key to manage. If a hospital isn't on the map, the pin moves to its city and the screen says so.
- **Arabic** mirrors the whole layout. Android only applies a new direction when an app starts, so changing the language restarts it.
- **Server data** goes through TanStack Query. The signed-in user, theme and language live in React Context.
- **The website** uses the same Supabase project, so a request posted in one shows up in the other.

React Native 0.85, Expo SDK 56, TypeScript, expo-router, TanStack Query and react-i18next. Supabase provides sign-in, the database, file storage and Edge Functions as a managed service. The assistant runs on Groq (`openai/gpt-oss-20b`).

## Tests

214 Jest and React Native Testing Library tests cover the main screens, the services and the assistant's tools. Lint, type check and tests run on every push.

## Known limits

- Push notifications are written but not live. The APK has no Firebase project behind it, so open the app and pull down to see new requests.
- You create an account on the website. The app only signs you in.
- The community fund is a demo. Donations are recorded, but no card is charged.
- It isn't on Google Play, and I've only run it on Android.

## Run it

You need Node 24, Android Studio with an emulator or a phone, and a Supabase project. The base database setup isn't in this repo, so the quickest way to try the app is the APK.

```bash
npm install
cp .env.example .env      # add your Supabase URL and anon key
npx expo run:android
```

```bash
npm test                  # unit and screen tests
npm run eval              # the 24 assistant questions, against the deployed function
```
