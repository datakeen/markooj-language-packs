# License for the word lists and rules

The word lists, rules, misspelling lists, style tips, Roman letter maps and letter groups written in this repository
are licensed under the **Creative Commons Attribution-ShareAlike 4.0 International License** (CC BY-SA 4.0).

This covers the `.tsv` files and `README.md` files in:

- `packs/ur` (Urdu), except the `sources` folder (see below)
- `packs/ar` (Arabic)
- `packs/pnb` (Punjabi, Shahmukhi)
- `packs/fa/rules.tsv` (Persian writing rules)

and the same data inside the built packs (`rules.json`, `lexicon.json`, `roman.json`, `similar.json`, and the `.aff` /
`.dic` files made from `words.tsv`).

You may share and adapt this material for any purpose, even commercially, as long as you:

- **give credit:** name "Markooj language packs contributors", link to https://github.com/datakeen/markooj-language-packs,
  and say if you made changes;
- **share alike:** release your changed version under the same license (CC BY-SA 4.0 or a compatible license).

The full legal text is in [licenses/CC-BY-SA-4.0.txt](licenses/CC-BY-SA-4.0.txt) and at
https://creativecommons.org/licenses/by-sa/4.0/legalcode

## Other material in this repository

- **The Urdu word list from CLE** (`packs/ur/sources/cle-wordlist.tsv`) is licensed under the GNU General Public
  License, version 3 ([licenses/GPL-3.0.txt](licenses/GPL-3.0.txt)), not under CC BY-SA 4.0. Credit: Urdu word list
  from the Urdu Spell Checker v1.0 by the Center for Language Engineering (CLE), KICS, UET Lahore (originally CRULP),
  used under the GNU GPL v3 (https://www.cle.org.pk/software/langproc/spellcheck.htm). The words it adds to the
  built Urdu pack (`lexicon.json`, `ur.dic`) stay under the GPL v3 too, so the Urdu pack's license reads
  "CC BY-SA 4.0 (Markooj words and rules); GPL-3.0 (CLE word list)". What was changed is in
  [packs/ur/sources/NOTICE.md](packs/ur/sources/NOTICE.md).
- Any other list in a pack's `sources` folder keeps the license named in its `.json` file and `NOTICE.md`.
- The build tools and workflows are under the GNU Affero General Public License, version 3 or later: see [LICENSE](LICENSE).
- The Persian spelling list (Lilak) is not stored here. It is downloaded during the build under the Apache License 2.0
  ([licenses/Apache-2.0.txt](licenses/Apache-2.0.txt)); its notice ships inside the Persian pack.
- The font licenses in `licenses/fonts` are the SIL Open Font License 1.1 texts of the fonts Markooj bundles.

By contributing words or rules to this repository, you agree that your contribution is released under CC BY-SA 4.0.
