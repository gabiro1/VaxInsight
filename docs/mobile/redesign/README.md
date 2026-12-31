# VaxInfo mobile redesign

## What changed

The app uses Expo 58, React Native 0.88.1, React Navigation 7 native stacks and React context for authentication, language, text size and theming. The original stack used a horizontal slide. Guest Home offered submission while tracking lived in Profile. White small text on the orange action failed normal-text contrast. The existing app already had skeletons, feedback animations, role shells and localized routes.

The implementation keeps the route structure, auth context, API client, consent handling, role checks, existing translations and response handling. No backend or database changes were made in this pass.

| Area | Changes |
| --- | --- |
| Home | Guest question panel, paired submit and track actions, scroll-linked header padding and article entry coordinates |
| Ask VaxInfo | Touch-origin entrance, assistant icons, Rive chat state during pending answers and 48 dp send control |
| Submit | Existing request progress and errors, animated check and Rive burst on the guest receipt after a successful response |
| Track | Result reveal and polite screen-reader announcement |
| Vaccine details | Article icon and title during loading from Home, expandable knowledge sections and conditional metadata |
| Profile | Guest summary, grouped actions and a dismissible sheet with a drag handle |
| Navigation | Native stack fades, a floating bar with one selected label and accessible icons, motion preferences for menus and selection feedback |
| Shared controls | Theme tokens, primary and danger labels, settings rows, notices, analysis accents and screen spacing |

In 1.0.11, Home measures the selected article or Ask action before navigation. RouteMotion clips the destination to an expanding rounded rectangle or a curved, expanding mask. The destination article icon and heading move together from the selected card while metadata fades in. Back reverses the motion to the saved bounds. Opening either destination without a measured origin uses the normal stack transition. The guest Ask panel is the entry point for the chat reveal. Reduced motion skips the measured transition.

The Expo web build was exercised in Chrome at 390 × 844 and at 360 × 780 with reduced motion. Article navigation used a synthetic news item to isolate the transitions from API availability. Both flows returned to Home. The captures below are individual frames from the web app.

[Ask reveal](evidence/ask-transition-web.png) · [Article expansion](evidence/article-transition-web.png) · [Article with reduced motion](evidence/article-reduced-web.png)

 Role buttons in the preview change the displayed role label only. The app retains its own role navigation.

## Navigation in 1.0.11

The selected destination expands into a neutral pill. The other icons retain their accessible names and 48 dp touch targets. Guest and staff destinations remain role-specific. The More menu uses the pill as its visual close control.

![Selected Home tab](evidence/bar-home.png)
![Selected Ask tab](evidence/bar-ask.png)
![Open More menu](evidence/bar-more.png)

## Review and evidence

Run `node docs/mobile/redesign/previews/serve.mjs` from the repository root. Open [the interactive proposal](http://127.0.0.1:8795). The five studies explain each trigger, animation and outcome. Submission and tracking are simulated. The original captures are in [baseline](evidence/baseline).

The following are static captures of the exported Expo web app in Chrome at 390 × 844. The app opened in Kinyarwanda. Some existing strings remain in English. The live API was unavailable during the browser check. For vaccine details only, the browser supplied a saved API row to the knowledge endpoint.

[Home](evidence/home-expo.png) · [Ask](evidence/ask-expo.png) · [Submit](evidence/submit-expo.png) · [Track](evidence/track-expo.png) · [Profile sheet](evidence/profile-expo.png) · [Account](evidence/account-expo.png) · [Collapsed detail](evidence/detail-snapshot-expo.png) · [Expanded detail](evidence/expanded-snapshot-expo.png)

## Dependencies and verification

Added Reanimated 4.7.1, Worklets 0.13.0, Rive React Native 0.5.20, Nitro Modules 0.37.2 and Rive Canvas 2.39.2. Gesture Handler was already installed. Metro now bundles riv files. See [asset provenance](previews/assets/PROVENANCE.md). Native Rive is disabled in Expo Go and web. The preview build uses runtime 1.0.11 and Android version code 13. This separates the native dependencies from the previous 1.0.9 runtime.

- Run `node docs/mobile/redesign/previews/contrast.cjs` to check 16 preview pairs. The mobile suite also checks 18 native theme pairs. These checks cover selected tokens only.
- From mobile, run `npm test`. All 109 tests passed. The chat tests now check structured answers and explanation rendering, parse the current and legacy evidence sections, and verify reference removal from visible chat copy. The previous test expected an obsolete variable name. Guest route tests now require the approved tracking shortcut and a floating bar with one selected label and accessible icons.
- Expo exports for Android and web verify bundling. No Android device, emulator or SDK was available. Native Rive playback, drag and back gestures, TalkBack, large text, frame pacing, battery use and memory still need device testing.
- Browser checks covered guest navigation, opening forms, the profile sheet, account and article expansion. No live sign-in, private role sessions, submission, tracking lookup or AI response was verified. No real data was submitted.

## Android preview release

[Install VaxInfo 1.0.11](https://expo.dev/artifacts/eas/sctwGvcJ9B0NhSWwidZz0-Ua4-o3Qf054k-OmdbV2Zg.apk) · [Expo build 13](https://expo.dev/accounts/jovial2/projects/vaxinsight-mobile/builds/1889eaa2-04aa-44db-af94-3fb5305c721d)

The downloaded APK passed archive integrity checks. Its manifest identifies com.VaxInfo.mobile, build 13, minimum Android API 24, and MainActivity. Both Rive assets matched the source files. The archive contains the Android JavaScript bundle, Reanimated, Worklets and Rive native libraries. Physical device testing remains outstanding.
