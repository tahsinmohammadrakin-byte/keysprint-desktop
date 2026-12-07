# KeySprint

An offline-first desktop typing tutor foundation for English, Bangla and Arabic practice.

## Included in this revised starter

- React + TypeScript interface and Tauri 2 desktop shell
- English (US QWERTY), Bangla (traditional Bijoy reference mapping), and Arabic (101 reference mapping) layout choices
- Virtual keyboard preview showing base and Shift characters
- Language & Layout Manager with JSON file import and pasted-JSON import
- Reusable future-language prompt in the app and in `IMPORT_GUIDE.md`
- JSON schema template in `templates/language-layout.template.json`
- A lesson-sizing estimate based on characters per physical row and modifier layer
- Prototype typing practice, WPM/accuracy feedback, local browser storage, and Windows GitHub Actions workflow

## Important scope note

This is still a starter milestone, not a finished typing tutor. The language manager stores and previews layouts, and the practice screen can display sample text for the selected language. A complete curriculum dynamically generated from every imported layout, script-aware composition handling (especially Bangla conjuncts and Arabic joining/diacritics), robust timed tests, and migration from browser storage to SQLite remain future implementation milestones. The current English lesson list and scoring logic are still prototype-level.

The built-in Bangla mapping is a traditional Bijoy-style reference chart and should be checked against the exact Bijoy software/version the learner intends to use. The Arabic choice is Arabic (101), a widely deployed Windows layout; variants such as Arabic (102) exist. The virtual keyboard is a learning aid and does not install an operating-system input method. The relevant input method must be enabled on the computer for actual language typing.

## Importing another language

1. Open **Languages & layouts**.
2. Use **Download template** or prepare a `.json` file following `keysprint-language-v1`.
3. Import the file or paste its JSON contents.
4. Read `IMPORT_GUIDE.md` for the reusable ChatGPT prompt and full schema explanation.

## Build locally

Requirements: Node.js 20+, Rust stable, and the Windows prerequisites for Tauri 2.

```bash
npm install
npm run tauri dev
```

Build:

```bash
npm run tauri build
```

The interface uses system fonts and does not load external resources. Ordinary app use is designed to work offline.

## Mapping references used for the initial built-in examples

- Traditional Bijoy key rows: [Typing.bd Bijoy keyboard guide](https://typing.bd/guide/bijoy-keyboard). Check against the exact Bijoy version installed on the target PC before relying on every symbol position.
- Arabic (101): [Microsoft Windows keyboard layout list](https://learn.microsoft.com/en-us/globalization/windows-keyboard-layouts) and [Arabic (101) layout reference](https://kbdlayout.info/KBDA1/overview%2Btext).
