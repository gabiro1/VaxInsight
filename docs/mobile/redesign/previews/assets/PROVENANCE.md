# Asset provenance & licensing (preview bundle and proposed mobile bundle)

## Rive runtime state icons: `clean_icon_set.riv`
- Upstream repository: `https://github.com/rive-app/rive-ios` (MIT License, Copyright (c) 2020 Rive � full text in `LICENSE-rive-ios-MIT.txt`)
- Upstream path: `Example-iOS/Assets/clean_icon_set.riv`
- Raw URL: `https://raw.githubusercontent.com/rive-app/rive-ios/main/Example-iOS/Assets/clean_icon_set.riv`
- Size: 10,066 bytes
- SHA-256: `ba9453b515097b33396dedd772f0a5c4f4fefdff28d42dfcefeaf843dc5a89da`
- License coverage: root `LICENSE` of `rive-ios` (single MIT license file for the entire repository; verified via GitHub Trees API, no per-folder override).
- Verified properties: individual icon artboards (`BELL`, `CHAT`, `REFRESH/RELOAD`, `LIKE/STAR`, `TIMER`, `USER`, `SETTINGS`, `HOME`, `SEARCH`, `AUDIO`) are transparent, monochrome white linework, each with a classic State Machine Boolean input `active` (exact SM names: `BELL_Interactivity`, `CHAT_Interactivity`, `RELOAD_Interactivity`, `STAR_Interactivity`, `TIMER_Interactivity`, `USER_Interactivity`, `SETTINGS_Interactivity`, `HOME_interactivity`, `SEARCH_Interactivity`, `AUDIO_Interactivity`). The `Icons` artboard is a contact-sheet overview and is NOT used directly.
- Placement rule: because strokes are white (~RGB 228), icons are placed on Ink `#111111` wells (or Burnt Orange `#D9541E` active badges), never directly on Cream `#F3EEE3`.

## Celebration burst: `confetti.riv`
- Upstream repository: `https://github.com/rive-app/rive-ios` (MIT License, Copyright (c) 2020 Rive � same root `LICENSE`)
- Upstream path: `Demo-App/RiveExampleSPM/Rive Files/confetti.riv`
- Raw URL: `https://raw.githubusercontent.com/rive-app/rive-ios/main/Demo-App/RiveExampleSPM/Rive%20Files/confetti.riv`
- Size: 4,597 bytes
- SHA-256: `efdbdcb87ef4a9e937e4dd7e1c7f112de651b10fea3b5667921cfeb8f5eae49d`
- Verified properties: transparent at rest (0 non-background pixels), State Machine `State Machine 1` with Trigger input `Trigger explosion`. Firing once produces a ~1.3s rainbow paper confetti burst that returns to 0% coverage by ~1.5s. Confetti is ephemeral celebration feedback, not persistent UI chrome.

## Fonts
- Space Grotesk 600/700 and DM Sans 400/500/600 from `@expo-google-fonts/space-grotesk` and `@expo-google-fonts/dm-sans` (SIL Open Font License 1.1 � `LICENSE-SpaceGrotesk-OFL.txt` and `LICENSE-DMSans-OFL.txt` copied alongside when present).

## Rive web WASM runtime in previews
- `@rive-app/canvas@2.39.2` (`rive.js` + `rive.wasm`), Rive community/runtimes license (MIT). Used in browser previews so the exact `.riv` files render as real Rive graphics. Proposed native dependencies include `@rive-app/react-native@0.5.20` + `react-native-nitro-modules` (MIT).

