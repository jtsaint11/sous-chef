# Sous Chef for iPhone

Native Xcode project for Sous Chef. The app talks to `https://sous-chef.apps.grok.bot` until DNS for `souschefsocial.com` is pointed. No Expo or EAS account is required.

## Open it in Xcode

On a Mac with Xcode and CocoaPods:

```bash
git clone https://github.com/jtsaint11/sous-chef.git
cd sous-chef/mobile
npm install
cd ios
pod install
open SousChef.xcworkspace
```

`pod install` creates `SousChef.xcworkspace`. Open that workspace, not the `.xcodeproj`.

## Sign and upload to TestFlight

1. In Xcode, select the **SousChef** target, then **Signing & Capabilities**.
2. Choose your Apple Developer Team.
3. Confirm the Bundle Identifier is `com.souschefsocial.app`.
4. At the top of Xcode, set the run destination to **Any iOS Device (arm64)**.
5. Choose **Product → Archive**.
6. In the Organizer, choose **Distribute App → App Store Connect → Upload**.

The archive uses the App Store icon and the privacy strings already in the project. `ITSAppUsesNonExemptEncryption` is set to false, so App Store Connect should not stop the build on the export-compliance question.

Support: `support@souschefsocial.com`
