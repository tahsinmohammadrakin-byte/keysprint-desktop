# KeySprint language and keyboard-layout import format

KeySprint imports **JSON** files using the format identifier `keysprint-language-v1`.
The in-app **Languages & layouts** screen can load a `.json` file or accept pasted JSON.

## Reusable prompt for creating a future language file

Copy this prompt into a future ChatGPT conversation and replace the language/layout name:

> Create a KeySprint language and keyboard-layout file for **[LANGUAGE]**, using the **[EXACT KEYBOARD STANDARD / REGION / VERSION]** layout. Return a downloadable `.json` file and show a short validation summary. The file must use the `keysprint-language-v1` JSON format. Required top-level fields: `format` (exactly `keysprint-language-v1`), `id` (unique lowercase-hyphen identifier), `language`, `languageCode`, `layoutName`, `direction` (`ltr` or `rtl`), `rows` (an array of physical keyboard rows; each key is an object with `key`, `base`, optional `shift`, and optional `altGr`), `lessonPlan` (`maxNewCharactersPerLesson`, `includeShiftAsSeparateStage`, and `stages`), and `samplePractice` (short, natural practice strings in the language). Map every key and modifier layer from a reliable reference for the exact layout. Do not guess missing mappings: mark uncertain or dead keys in a `notes` field and ask me to verify them. Include punctuation, digits, and any relevant modifier layers where supported. Design a progressive touch-typing course whose lesson count scales with the number of unique characters: divide each physical row and each modifier layer into manageable groups no larger than `maxNewCharactersPerLesson`; teach base and Shift layers separately when applicable; then add finger-position drills, combinations, common words, punctuation, and progressively longer sentences. For scripts with combining marks, contextual letter forms, ligatures, or right-to-left writing, explain and account for those behaviours in `notes` and the lesson stages. Include enough native-language sample text for beginner practice. Return valid JSON only as the file content, with no comments or trailing commas.

## JSON structure

```json
{
  "format": "keysprint-language-v1",
  "id": "example-language-layout",
  "language": "Example language",
  "languageCode": "xx",
  "layoutName": "Example keyboard standard",
  "direction": "ltr",
  "rows": [
    [
      { "key": "A", "base": "a", "shift": "A", "altGr": "@" },
      { "key": "S", "base": "s", "shift": "S" }
    ]
  ],
  "lessonPlan": {
    "maxNewCharactersPerLesson": 5,
    "includeShiftAsSeparateStage": true,
    "stages": ["Finger positions", "Combinations", "Words", "Sentences"]
  },
  "samplePractice": ["A short native-language practice sentence."]
}
```

## Lesson-sizing rules

- Count distinct `base` characters per physical row and split them into groups of at most `maxNewCharactersPerLesson`.
- If `includeShiftAsSeparateStage` is true, count and split Shift characters separately.
- Add the listed curriculum stages after key-by-key learning: finger positions, combinations, common words, punctuation, and longer passages as appropriate.
- Use a smaller group size for large or complex scripts; use larger groups only when characters are easy to distinguish and learn.
- A layout's `samplePractice` should contain real text in that language. For Arabic and other right-to-left scripts, set `direction` to `rtl`.

## Important notes

- `key` is the physical key label; `base`, `shift`, and `altGr` are the output characters for those modifier states.
- This describes a keyboard mapping; it does not install an operating-system input method. The learner must have a compatible input method enabled to type the language into the practice field.
- Some scripts need composition rules beyond one-key/one-character mapping. The current starter import preview stores the mapping and displays the layers; advanced composition-aware scoring and a complete generated curriculum are later development work.
- Always verify the mapping against the learner's exact software and layout version. Regional variants can differ.
