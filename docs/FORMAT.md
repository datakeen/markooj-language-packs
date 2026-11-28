# Pack format 2

This is the technical description of a Markooj language pack: the source files in `packs/<code>/`, how
`tools/build.js` checks and compiles them, and what the built zip and `index.json` contain. People who only edit
word lists need [CONTRIBUTING.md](../CONTRIBUTING.md) instead.

Format 2 arrives with Markooj 1.1.0 and pack version 2.0.0. Markooj keeps installing format-1 zips (pack 1.x).
Outside word lists (`sources/`), `similar.tsv`, the lexicon's `count` field, `similar.json`, `phrases.json` and
`credits` were added with the Urdu pack 2.1.0. They are optional, and Markooj 1.1.0 ignores what it does not use yet.

## Source folder: `packs/<code>/`

| File | Required | Edited by | Content |
|---|---|---|---|
| `pack.json` | yes | maintainer | name, direction, version, font, spelling mode, clitics, outside sources |
| `words.tsv` | no | anyone | the word list |
| `confusables.tsv` | no | anyone | whole-word misspellings |
| `style.tsv` | no | anyone | style tips (grammar enhancement) |
| `rules.tsv` | no | maintainer | letter, punctuation and other pattern rules |
| `roman.tsv` | no | maintainer | Roman-to-script letter map (for Roman typing) |
| `similar.tsv` | no | maintainer | letters that sound alike or look alike, used to rank spelling suggestions |
| `sources/` | no | maintainer | outside word lists, each described by a `.json` file (see [Source word lists](#source-word-lists-sources)) |
| `README.md` | recommended | maintainer | what the pack covers, sources, who checked it |

The folder name is the language code: `ur` (Urdu, Pakistan), `ar` (Arabic, Saudi Arabia / Modern Standard),
`pnb` (Punjabi, Pakistan, Shahmukhi), `fa` (Persian). A folder without `pack.json` is skipped.

### pack.json

```json
{
  "code": "ur",
  "name": "Urdu",
  "nativeName": "اردو",
  "region": "Pakistan",
  "dir": "rtl",
  "version": "2.1.0",
  "font": { "family": "Noto Nastaliq Urdu", "bundled": true, "lineHeight": 2.15 },
  "digits": "urdu",
  "spelling": { "mode": "full" },
  "clitics": { "prefix": [], "suffix": [] },
  "license": "CC BY-SA 4.0 (Markooj words and rules); GPL-3.0 (CLE word list)",
  "phrases": false,
  "maintainers": ["Name or GitHub user"]
}
```

| Field | Values |
|---|---|
| `code` | 2–3 lowercase letters (optionally `-Region`), the same as the folder name |
| `name`, `nativeName` | the language's name in English and in its own script |
| `region` | where this form of the language is used |
| `dir` | `rtl` or `ltr` |
| `version` | `major.minor.patch`; it is part of the zip name, so raise it when the content changes |
| `font` | `{family, bundled, lineHeight?}`. `bundled: true` only for fonts Markooj ships: Noto Nastaliq Urdu, Noto Naskh Arabic, Vazirmatn (their OFL text is added to the zip). A string is read as `{family}` |
| `digits` | `urdu`, `arabic`, `persian` or `latin` (default `latin`, with a note) |
| `spelling.mode` | `near-miss` (default), `full` or `off`; see [Spelling modes](#spelling-modes) |
| `clitics` | `{prefix: [], suffix: []}`: letters that attach to words (Arabic و، ف، ب، ل، ال، وال، بال …). Also accepted: `prefixes`, `suffixes` |
| `maintainers` | list of names |
| `script` | optional; the script words must be written in (`Arabic` by default for `rtl`, `Latin` for `ltr`) |
| `license` | optional; overrides the license string in the manifest (default `CC-BY-SA-4.0 (word list and rules)`). A pack with an outside word list names both parts, such as `CC BY-SA 4.0 (Markooj words and rules); GPL-3.0 (CLE word list)` |
| `phrases` | optional, `true` or `false` (default): ship the phrases of the source lists as `phrases.json`. Urdu keeps it `false` for now, so its zip stays small |
| `note` | optional; shown in the manifest |

Fields for packs that use an outside word list (Persian does):

| Field | Meaning |
|---|---|
| `sources` | `[{what, license, url}]`, copied into the manifest |
| `downloads` | `[{name, url, sha256, license, what}]`: files fetched at build time into `.cache/<code>/<name>`. With `sha256`, a changed upstream file stops the build instead of shipping silently |
| `hunspell` | `{aff, dic}`: names of two downloads used as the spelling list. Words from `words.tsv`, if any, are added to the `.dic` |
| `licenseFiles` | `{"<file name>": "<source>"}`: extra files for the zip's `licenses/` folder. The source is `download:<name>` or a path from the repository root, such as `licenses/Apache-2.0.txt` |

Unknown fields give a note and are ignored.

### TSV conventions (all `.tsv` files)

- UTF-8 text (a UTF-8 byte order mark is fine; UTF-16 from Excel's "Unicode Text" is read with a note).
- The first non-comment line is the header. Column names are case-insensitive; their order does not matter.
- Cells are separated by Tab. Lines starting with `#` are comments; empty lines are skipped. CR LF line ends are fine.
- Cells are trimmed. A cell wrapped in double quotes is unwrapped, and `""` becomes `"` (Excel writes cells like that).
- `|` separates several values in one cell (`roman`, `replace`, `right`, `better`, `letters`, `pos`).
- In `find` (text and word rules), `replace`, `wrong` and `right` of `rules.tsv`, `\u200C` or `\u{200C}` stands
  for that character. Use it for invisible characters (half space `\u200C`) and for a space at the end of a cell (`\u0020`).
- Bidirectional control characters (LRM, RLM, LRE … PDI, ALM) are removed with a note.
- Text that is not in Unicode NFC is normalized with a note.

### words.tsv

| Column | Rule |
|---|---|
| `word` | required. Letters (and marks, ZWNJ/ZWJ, tatweel, `'`, `-`) of the pack's script only. A phrase with spaces is allowed but stays out of the `.dic` and `lexicon.json`. At most 64 characters |
| `aarab` | optional. The same word with harakat; once the marks are removed it must equal `word`. Equal to `word` → dropped |
| `roman` | optional. Lowercase Latin spellings `a-z 0-9 ' -` and spaces, separated by `\|` |
| `freq` | 1 (rare) … 5 (very common). Empty → 3 with a note |
| `pos` | `noun-m`, `noun-f`, `noun`, `verb`, `adj`, `adv`, `pron`, `postp`, `prep`, `conj`, `part`, `num`, `name`, `intj`, `other`; several with `\|` |
| `meaning` | short English meaning (not shipped in the zip) |
| `status` | `seed` (default) or `checked` |
| `note` | free text (not shipped) |

Marks in the `word` column give a note (they belong in `aarab`). The same `word` + `aarab` twice is an error; the
same word with different aarab is two readings and is fine.

How Markooj reads `aarab` (from 1.2.0, `app.aarab` in Markooj): Home → Aarab → From Word List builds a map from `word`
to the set of its non-empty `aarab` values in `lexicon.json` (only values that equal `word` once zabar, zer, pesh,
tanween, shadd, jazm, khari zabar, khari zer and ulta pesh are removed). A word in a document without marks gets the
aarab only when the set has exactly one value; with two or more it is left alone and handed to the reading chooser
(roadmap part 4). Words from outside word lists (the CLE list in Urdu) take part with their marked form, but a
`words.tsv` row wins over them.

### rules.tsv

| Column | Rule |
|---|---|
| `id` | required, unique: lowercase `a-z 0-9 -` |
| `category` | `correctness`, `punctuation`, `style` or `clarity` |
| `type` | `text` (literal text anywhere), `word` (literal whole word or phrase), `regex` (JavaScript regular expression) |
| `find` | what to look for |
| `replace` | the fix; several choices with `\|`; empty for advice without a fix. Regex rules may use `$1` … |
| `message` | required: the short advice shown in Markooj |
| `why` | the longer explanation behind "Why?" |
| `wrong`, `right` | an example before and after the fix; both are used as tests |
| `safe` | `yes` when "Accept all safe fixes" may apply it without asking (only used when there is exactly one choice); default `no` |

Compiled patterns and flags:

| type | pattern | flags |
|---|---|---|
| `text` | `find` with regex characters escaped | `gu` |
| `word` | `(?<![W])` + escaped `find` + `(?![W])`, where W is word characters (`\w`, Latin \u00C0–\u024F), Arabic-script letters, marks and digits (not Arabic punctuation) and the joiners \u200C \u200D | `gu` |
| `regex` | `find` as written | `gmu` (so `^` and `$` match at line ends) |

### confusables.tsv

`wrong`, `right` (several with `\|`), `why`, `example_wrong`, `example_right`. Each row becomes a `word` rule:
id `confusable-<wrong>` (spaces become `-`), category `correctness`, message `Write <right>`, `safe` when there is one
choice, examples from `example_wrong`/`example_right` (or the words themselves). A word that is both in `words.tsv`
and a `wrong` here is an error.

### style.tsv

`phrase`, `better` (several with `\|`, or empty), `why`. Each row becomes a `word` rule: id `style-<phrase>`,
category `style`, message `Consider <better>` (or `Consider rewording <phrase>`), `safe: false`, examples
`phrase` → first `better`.

### roman.tsv

`roman` (lowercase `a-z 0-9 ' -`, unique), `letters` (letters of the pack's script, `\|`-separated, most likely
first), `note`.

### similar.tsv

Letters that sound alike or look alike. Markooj uses them to rank spelling suggestions and to reach a few words two
letters away (see [Spelling modes](#spelling-modes)).

| Column | Rule |
|---|---|
| `group` | required: 2 to 32 single letters of the pack's script, separated by spaces, each letter once |
| `kind` | required: `sound` (letters that sound alike) or `shape` (letters that look alike) |
| `note` | where the group comes from (not shipped) |

A letter may be in several groups. The same letters with the same kind twice is an error; at most 200 groups.
The Urdu groups follow the letter groups of the CLE Urdu Spell Checker (`soundex.spl` and `shapex.spl`), written
again as data, plus a few added groups (each row's `note` says which).

### Source word lists: `sources/`

A pack may use large outside word lists. Each list is a `.tsv` file in `packs/<code>/sources/` with a `.json` file
that describes it (any number of lists; the `.json` files are read in name order). The Urdu pack uses the word list
of the CLE Urdu Spell Checker v1.0:

```json
{
  "id": "cle-urdu-spellchecker",
  "name": "Urdu Spell Checker v1.0 word list",
  "by": "Center for Language Engineering (CLE), KICS, UET Lahore (originally CRULP)",
  "license": "GPL-3.0",
  "url": "https://www.cle.org.pk/software/langproc/spellcheck.htm",
  "download": "https://www.cle.org.pk/Downloads/langproc/urdu_components/Urdu_SpellChecker_SourceCode_v1.0.zip",
  "file": "cle-wordlist.tsv",
  "columns": { "word": "word", "count": "count" },
  "credit": "Urdu word list from the Urdu Spell Checker v1.0 by the Center for Language Engineering (CLE), KICS, UET Lahore (originally CRULP), used under the GNU GPL v3."
}
```

| Field | Rule |
|---|---|
| `id` | required, unique in the pack: lowercase `a-z 0-9 -` |
| `name`, `by` | the list's name (required) and its authors |
| `license` | required: `GPL-3.0` (also `GPL-3.0-only`, `GPL-3.0-or-later`), `AGPL-3.0-or-later`, `Apache-2.0` or `CC-BY-SA-4.0`. Its text from `licenses/` ships in the zip |
| `url`, `download` | the list's home page (a note when missing) and where the original file comes from |
| `file` | required: the `.tsv` file in the same folder |
| `columns` | required: `{word, count?}`, the names of the word column and of the count column (how often the word appears in the authors' texts) |
| `credit` | required: the credit sentence, shipped in the manifest, `README.txt` and `index.json` |

Also allowed: `note`, `$comment`. A `NOTICE.md` next to the list says where it comes from and what was changed.

How the build uses a list:

- Cells are trimmed (double spaces become one) and put in NFC. A count must be a whole number (a problem otherwise).
  A row that is not a word of the pack's script (digits only, Latin letters, punctuation, empty) is left out with a
  note. The same word twice is one word with the counts added.
- **Single words** go into `lexicon.json` and the `.dic`. A word with harakat becomes its plain form in `word`, and
  its marked form (the most frequent one) goes into `aarab`.
- **`words.tsv` wins.** A word in both keeps its `words.tsv` aarab, roman, freq and pos and only takes the count.
- A source word is left out when `confusables.tsv` lists it as a misspelling, when a correctness rule would flag it,
  or when it is longer than 64 characters. Each one is reported as an `Info:` line, which is neither a problem nor
  a note (so `--strict` still passes). To correct a source word, add the right word to `words.tsv` and the wrong one
  to `confusables.tsv`; the source file stays as its authors published it.
- A word only the sources have gets its freq from its count (10,000 or more: 5; 1,000 or more: 4; 100 or more: 3;
  10 or more: 2; else 1), pos `""`, roman `[]`, and the status `source` (it never counts as checked).
- **Phrases** (cells with a space) go to `phrases.json` only when `pack.json` says `"phrases": true`; otherwise they
  stay in the source file for later features (word completion, Roman typing).

## Checks

`npm run check` (or `node tools/build.js --check [codes]`) runs every check and builds nothing. Messages name the
file and line, for example:

```
packs/ur/words.tsv line 214: the freq column must be a number from 1 to 5, found 'high'.
```

Problems (errors) stop the pack from being built; notes (warnings) do not, unless `--strict` is given. On GitHub
Actions every message is also an annotation on the changed line. After 12 messages of the same kind in one file, the
rest are counted.

What is checked:

- `pack.json`: valid JSON, required fields and values, code equals the folder, bundled fonts are known, downloads and licenseFiles are consistent.
- Headers: required columns present, unknown and duplicate columns, rows with more cells than the header.
- Values: freq, pos, status, safe, category, type, ids, roman letters, letters of the right script, mixed scripts
  inside one word, aarab that is not the same word, characters that are not letters, NFC, direction marks.
- Duplicates: words (word + aarab), rule ids (also across files), misspellings, style phrases, Roman keys.
- Rule self-tests: every rule must find something in its `wrong` example; applying it (any of its choices) must give
  the `right` example; it must find nothing in its `right` example. Style rules whose better wording still contains
  the phrase get a note.
- Consistency: a `right` example that another correctness rule flags (note); a word from `words.tsv` that a
  correctness rule flags (note: a likely false alarm); a word listed as both correct and a misspelling (error).
- Speed: a regex rule that uses `\p{…}` gets a note. Markooj compiles pack rules while it checks, and Unicode
  property classes are far slower to compile than plain ranges.
- Spelling mode: `full` with a small list gives a note; no words and no hunspell list gives a note unless the mode is `off`.
- `similar.tsv`: kinds, single letters of the pack's script, 2–32 letters per group, no duplicates.
- `sources/`: every `.json` field, the file and its columns, whole-number counts, rows in the right script (notes).
- Sizes Markooj accepts: a word of at most 64 characters, at most 16 Roman spellings per word (64 letters each),
  Roman keys of at most 16 letters standing for at most 32 letter groups (16 characters each), and at most 400
  clitics per list (12 letters each). Anything larger is an error, because Markooj would refuse the whole pack.

## Build output: `dist/`

`npm run build` writes `dist/markooj-lang-<code>-<version>.zip` for every pack without problems, and `dist/index.json`.
With `--only <codes>`, `index.json` keeps the entries of other packs whose zips are still in `dist/`.

### Zip contents

| File | When |
|---|---|
| `manifest.json` | always |
| `rules.json` | always (may hold an empty list) |
| `lexicon.json` | when `words.tsv` or a source list has words |
| `roman.json` | when `roman.tsv` has rows |
| `similar.json` | when `similar.tsv` has groups |
| `phrases.json` | when `pack.json` says `"phrases": true` and a source list has phrases |
| `<code>.aff`, `<code>.dic` | when there are words or a hunspell download |
| `README.txt` | always: summary, sources, licenses, and the pack's README.md |
| `licenses/AGPL-3.0.txt` | always (build tools) |
| `licenses/CC-BY-SA-4.0.txt` | when the pack has words, rules, a Roman map or letter groups written here |
| `licenses/GPL-3.0.txt` (or the text of another source license) | when a source list has that license |
| `licenses/font-OFL-<font>.txt` | when the font is bundled |
| `licenses/<name>` | from `licenseFiles` |

Zips are reproducible: entries sorted by name, no folder entries, every date 2026-01-01 00:00 UTC, Unix permissions
0644, DEFLATE level 9. The same sources give the same SHA-256 on any computer and time zone.

### manifest.json

```json
{
  "format": 2,
  "code": "ur",
  "name": "Urdu",
  "nativeName": "اردو",
  "region": "Pakistan",
  "dir": "rtl",
  "version": "2.1.0",
  "license": "CC BY-SA 4.0 (Markooj words and rules); GPL-3.0 (CLE word list)",
  "minMarkooj": "1.1.0",
  "font": { "family": "Noto Nastaliq Urdu", "bundled": true, "lineHeight": 2.15, "license": "OFL-1.1" },
  "digits": "urdu",
  "spelling": { "mode": "full", "aff": "ur.aff", "dic": "ur.dic", "encoding": "UTF-8" },
  "clitics": { "prefix": [], "suffix": [] },
  "counts": { "words": 94674, "checked": 0, "rules": 203, "sourceWords": 92220 },
  "rules": "rules.json",
  "lexicon": "lexicon.json",
  "roman": "roman.json",
  "similar": "similar.json",
  "phrases": null,
  "sources": [
    { "what": "Word list, writing rules, Roman letter map and similar letter groups written by Markooj contributors", "license": "CC-BY-SA-4.0", "url": "https://github.com/datakeen/markooj-language-packs/tree/main/packs/ur" },
    { "what": "Urdu Spell Checker v1.0 word list, Center for Language Engineering (CLE), KICS, UET Lahore (originally CRULP)", "license": "GPL-3.0", "url": "https://www.cle.org.pk/software/langproc/spellcheck.htm", "credit": "Urdu word list from the Urdu Spell Checker v1.0 by …, used under the GNU GPL v3." }
  ],
  "credits": [ "Urdu word list from the Urdu Spell Checker v1.0 by the Center for Language Engineering (CLE), KICS, UET Lahore (originally CRULP), used under the GNU GPL v3." ],
  "files": { "README.txt": "<sha256>", "lexicon.json": "<sha256>", "…": "…" }
}
```

- `spelling` keeps the format-1 keys `aff`, `dic`, `encoding` (present only when the files exist), so Markooj 1.0
  can still read the hunspell pair. Without them it is `{ "mode": "off" }`.
- `spelling.mode` is the mode Markooj can use: `near-miss` without a word list, or `full` without a `.dic`, is built
  as `off` (Markooj refuses a near-miss pack that has no `lexicon.json`).
- `lexicon`, `roman`, `similar` and `phrases` are `null` when the pack has none.
- `counts.words` is the number of distinct words in `words.tsv` plus the words only the source lists have, or the
  `.dic` count for a hunspell-only pack. `counts.sourceWords` is the number of those source-only words (0 without
  sources). `counts.checked` counts rows with status `checked`. `counts.rules` is the length of `rules.json`'s list.
  `counts.phrases` appears when `phrases.json` ships.
- `sources` lists the pack's own data first, then each source list (with its `credit`), then downloads.
  `credits` lists the credit sentences of the source lists (`[]` without sources); Markooj shows them with the pack.
- `files` maps every other file in the zip to its SHA-256 (hex). Markooj refuses a zip with an unlisted, missing or changed file.
- `note` appears when `pack.json` has one.

### rules.json

```json
{ "format": 2, "language": "ur", "rules": [
  { "id": "farsi-yeh", "category": "correctness", "pattern": "ي", "flags": "gu", "replace": "ی",
    "message": "Use the Urdu letter ی", "why": "…", "wrong": "علي", "right": "علی", "safe": true }
] }
```

The same shape as format 1: Markooj's `checkCustom` reads `pattern`, `flags`, `replace` (a string, or an array for
several choices; absent for advice only), `message`, `why`, `wrong`, `right`, `safe` and `category` (`punctuation`
counts as correctness and `style` as clarity in Markooj's four groups). Order: `rules.tsv`, then `confusables.tsv`,
then `style.tsv`.

### lexicon.json

```json
{"format":2,"language":"ur","fields":["word","aarab","roman","freq","pos"],"rows":[
["کتاب","کِتاب",["kitab","kitaab"],5,"noun-f"],
["قلم","قَلَم",["qalam"],3,"noun-m"]
]}
```

One row per `words.tsv` row: `aarab` is `""` when there is none, `roman` is a list, `pos` is `""` or a
`|`-joined string. Rows are sorted by `freq` (highest first), then by their order in `words.tsv`. `meaning`,
`status` and `note` are not shipped.

A pack with source lists adds a trailing field `count` (an integer on every row: how often the word appears in the
source lists, `0` for a `words.tsv` word they do not have) and one row for every source-only word:

```json
{"format":2,"language":"ur","fields":["word","aarab","roman","freq","pos","count"],"rows":[
["کے","",["ke","kay"],5,"postp",743949],
["اتفاقا","اتفاقاً",[],2,"",33]
]}
```

Its rows are sorted by `freq`, then `count` (both highest first), then `words.tsv` words before source words, then
their order. Packs without source lists keep the five fields.

### similar.json

```json
{"format":2,"language":"ur","groups":[
{"kind":"sound","letters":["ث","س","ص","ش"]},
{"kind":"shape","letters":["ک","گ"]}
]}
```

One group per `similar.tsv` row, in file order. Two letters are similar when one group has both.

### phrases.json

```json
{"format":2,"language":"ur","fields":["phrase","count"],"rows":[
["نامہ نگار",3660]
]}
```

Sorted by count (highest first). Only when `pack.json` says `"phrases": true`.

### roman.json

```json
{ "format": 2, "language": "ur", "maxKey": 3, "map": { "kh": ["خ"], "s": ["س", "ص", "ث"] } }
```

`map` keys are sorted; `maxKey` is the longest key, for greedy matching.

### `<code>.aff` / `<code>.dic`

Made from `words.tsv` when there is no hunspell download:

```
SET UTF-8
TRY <letters of the list, most frequent first>
PFX P Y <n>        (when clitics.prefix is not empty: PFX P 0 <prefix> .)
SFX S Y <n>        (when clitics.suffix is not empty: SFX S 0 <suffix> .)
```

The `.dic` lists every distinct `word` without spaces or `/`, with the flags `P`/`S` when clitics exist.

### Spelling modes

- `near-miss`: Markooj underlines a word only when it is unknown **and** one edit away from a known common word
  (after removing clitics). Few false alarms with a list of a few thousand words.
- `full`: every unknown word is underlined (for large lists such as Persian and Urdu).

  For a format-2 pack **with a `lexicon.json`** (Urdu 2.1.0), `full` means:
  - **Flagged:** every Arabic-script word of 2 or more letters that is not known after removing harakat, tatweel
    (`ـ`) and ZWNJ and after splitting the pack's clitics. A word is known when it is in `lexicon.json` (or the `.dic`).
  - **Suggestions** come from `lexicon.json`: words one edit away (insert, delete, replace or swap one letter), and
    words two edits away only when both edits replace a letter with a similar one (`similar.json`).
  - **Ranking:** Markooj 1.1.0 ranks by the word's `count` (on a log scale) plus a bonus for suggestions reached
    through similar-letter replacements, so a similar-letter suggestion wins at equal counts but a very rare word does
    not push out a far more common one. `freq` breaks ties.
- `off`: no spelling.

## index.json

```json
{
  "format": 2,
  "updated": "2026-11-22",
  "release": "https://github.com/datakeen/markooj-language-packs/releases/download/packs/",
  "packs": [
    {
      "code": "ur", "name": "Urdu", "nativeName": "اردو", "region": "Pakistan", "dir": "rtl", "version": "2.1.0",
      "format": 2, "file": "markooj-lang-ur-2.1.0.zip",
      "url": "https://github.com/datakeen/markooj-language-packs/releases/download/packs/markooj-lang-ur-2.1.0.zip",
      "size": 123456, "sha256": "<sha256 of the zip>",
      "spelling": true, "spellingMode": "full", "words": 94674, "checked": 0, "rules": 203,
      "license": "CC BY-SA 4.0 (Markooj words and rules); GPL-3.0 (CLE word list)",
      "credits": ["Urdu word list from the Urdu Spell Checker v1.0 by …, used under the GNU GPL v3."],
      "sources": [
        { "what": "Word list, writing rules, … written by Markooj contributors", "license": "CC-BY-SA-4.0", "url": "https://github.com/datakeen/markooj-language-packs/tree/main/packs/ur" },
        { "what": "Urdu Spell Checker v1.0 word list, …", "license": "GPL-3.0", "url": "https://www.cle.org.pk/software/langproc/spellcheck.htm", "credit": "Urdu word list from …" }
      ],
      "sourceWords": 92220,
      "font": "Noto Nastaliq Urdu"
    }
  ]
}
```

`spelling` is true when the pack has a lexicon or a `.dic`. `credits` holds the credit sentences of the pack's source
lists (`[]` when it has none). `sources` is the same list as the manifest's `sources`, and `sourceWords` is
`counts.sourceWords` (0 without source lists), so Markooj can show linked credits and counts before a download.
Packs are sorted by code.

## Publishing

- `.github/workflows/build.yml` runs on every pull request and push: `npm ci`, `npm run check`, `npm test`,
  `npm run build`, and attaches `dist/` to the run as the artifact `language-packs`.
- `.github/workflows/release.yml` runs on pushes to `main` that touch `packs/`, `tools/`, `licenses/` or the
  package files, and by hand (**Actions > Publish packs > Run workflow**). It builds everything and uploads the zips,
  then `index.json`, to the release with the tag `packs` (created when missing, never marked "Latest"), replacing
  files with the same name. Zips of older versions stay on the release until someone deletes them.

Markooj reads `https://github.com/datakeen/markooj-language-packs/releases/download/packs/index.json`.

## Command line

```
node tools/build.js                     check and build every pack
node tools/build.js --only ur,ar        build some packs
node tools/build.js --check             check every pack, build nothing
node tools/build.js --check pnb         check some packs
  --offline        never download (outside lists must be in .cache/)
  --strict         notes count as problems
  --out <folder>   write somewhere else than dist/
  --packs <folder> read packs from somewhere else than packs/
  --cache <folder> keep downloads somewhere else than .cache/
node tools/test.js                      tests (no network)
```

Exit code 0 when there are no problems, 1 when there are, 2 for a wrong option.
