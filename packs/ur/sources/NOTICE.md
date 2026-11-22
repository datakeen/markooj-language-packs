# Notice for cle-wordlist.tsv

Urdu word list from the Urdu Spell Checker v1.0 by the Center for Language Engineering (CLE), KICS, UET Lahore
(originally CRULP), used under the GNU GPL v3.

- Project page: https://www.cle.org.pk/software/langproc/spellcheck.htm
- Download: https://www.cle.org.pk/Downloads/langproc/urdu_components/Urdu_SpellChecker_SourceCode_v1.0.zip
  (the word list is `data/wordlist.txt` in that zip; its `license.txt` is the GNU General Public License, version 3)

Markooj and its language packs are not made by CLE, and CLE does not endorse them. The credit above only names
where the word list comes from.

## License

`cle-wordlist.tsv` is licensed under the **GNU General Public License, version 3** (GPL-3.0). The full text is in
[licenses/GPL-3.0.txt](../../../licenses/GPL-3.0.txt) at the root of this repository, and every built Urdu pack
carries a copy in its `licenses` folder.

This file stays under the GNU GPL v3. The rest of the Urdu pack (`words.tsv`, `rules.tsv`, `confusables.tsv`,
`style.tsv`, `roman.tsv`, `similar.tsv`) was written for Markooj and is licensed under CC BY-SA 4.0.

## What was changed

On 2026-11-22 the original `data/wordlist.txt` was converted for this repository:

- converted from UTF-16 (little-endian, with a byte order mark) to UTF-8, and Windows line ends (CR LF) to LF;
- the first line, which held only the number of rows (149466), was replaced by the header row `word` and `count`;
- every word was put in Unicode normalization form C (NFC); no word needed a change;
- spaces at the start and end of each word were removed and double spaces inside phrases became one space
  (4 phrases); the 4 rows that then appeared twice were merged into one row each, adding their counts;
- rows that are not Arabic-script words (digits only, Latin letters, empty) were to be dropped: **0 junk rows** were
  found, so none was dropped.

The result has 149,462 rows: 94,653 single words and 54,809 phrases. The words and counts are otherwise as CLE
published them.

## How Markooj uses it

The build (`tools/build.js`) adds the single words to the Urdu spelling list. Words in `words.tsv` win: when a word is
in both files, its aarab, Roman spellings, part of speech and frequency come from `words.tsv`, and only the count is
taken from this file. The phrases stay in this file for later features (word completion and Roman typing).

Corrections to these words go into `words.tsv` (or `confusables.tsv` for a misspelling), not into this file, so this
file stays the same as CLE's list.

The letter groups in `similar.tsv` follow the ideas of CLE's `soundex.spl` and `shapex.spl` (letters that sound alike
or look alike), written again as data; no program code of the Urdu Spell Checker is used.
