# Sous Chef for iPhone

Native Expo app for Sous Chef at `souschefsocial.com`. Until DNS points there, it talks to `https://sous-chef.apps.grok.bot`.

## Run locally

```bash
cd mobile
npm install
npx expo start
```

Open the project in Expo Go, or press `i` for the iOS Simulator. The API address defaults to the live kitchen. To point at a machine on your network:

```bash
EXPO_PUBLIC_API_URL=http://127.0.0.1:3000 npx expo start
```

Sign in with an email account. The demo cooks on the website do not use email sign-in.

## TestFlight and the App Store

An Apple Developer account and an App Store Connect app for `com.souschefsocial.app` are required. The app is set up for links on `souschefsocial.com` and `www.souschefsocial.com`. From `mobile/`:

```bash
eas login
eas build --platform ios --profile production --auto-submit
```

`preview` builds an internal TestFlight or ad-hoc install:

```bash
eas build --platform ios --profile preview
```

Privacy Policy: `https://sous-chef.apps.grok.bot/privacy` (the `souschefsocial.com` address once DNS is pointed)

Terms: `https://sous-chef.apps.grok.bot/terms`

Support: `support@souschefsocial.com`
