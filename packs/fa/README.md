# Persian (فارسی)

The Persian pack for Markooj.

- **Spelling:** full spelling with the Lilak word list (Apache-2.0), taken from the hunspell files of the npm package
  `dictionary-fa` 2.0.0. The build downloads them; the exact addresses and checksums are in `pack.json`.
- **Writing rules:** Persian letters ی and ک instead of the Arabic ي and ك, the Persian comma، question mark ؟ and
  semicolon ؛, and the half space after می. They are in `rules.tsv`.
- **Font:** Vazirmatn, bundled with Markooj.

## How to help

Spot a wrong suggestion or a missing rule? Open an issue with the "Suggest a word or a fix" form, or edit `rules.tsv`
(see [CONTRIBUTING.md](../../CONTRIBUTING.md)). Missing words belong to the Lilak project: https://github.com/b00f/lilak
