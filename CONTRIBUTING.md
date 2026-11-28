# Helping with the language packs

Thank you for helping. You do not need to know how to code. If you can use a spreadsheet, you can improve a language pack.

There are three ways to help, from easiest to most hands-on:

1. [Suggest a word or a fix](#1-suggest-a-word-or-a-fix) with a short form.
2. [Edit a word in your browser](#2-edit-a-word-in-your-browser) on GitHub.
3. [Edit a whole list in Google Sheets or Excel](#3-edit-a-whole-list-in-a-spreadsheet).

All of them need a free GitHub account. Make one at https://github.com/signup if you do not have one yet.

---

## 1. Suggest a word or a fix

1. Open https://github.com/datakeen/markooj-language-packs/issues/new/choose
2. Click **Get started** next to **Suggest a word or a fix**.
3. Pick the language, type the word, and fill in what you know. Empty boxes are fine.
4. Click **Submit new issue**.

That is all. A reviewer adds it to the list and thanks you there.

## 2. Edit a word in your browser

Good for fixing one or a few words.

1. Open the repository: https://github.com/datakeen/markooj-language-packs
2. Click the folder **packs**, then your language: **ur** (Urdu), **ar** (Arabic), **pnb** (Punjabi, Shahmukhi) or **fa** (Persian).
3. Click the file **words.tsv**. You see the list as a table.
4. Click the **pencil** icon at the top right of the file ("Edit this file").
   The first time, GitHub asks you to **Fork this repository**. Click it. This makes your own copy, so you cannot break anything.
5. Press **Ctrl+F** (on a Mac, **Cmd+F**) and type the word to find its line.
6. Make your change. Columns are separated by a **Tab**: press the Tab key between cells, never spaces.
   If the Tab key moves you out of the editor, set **Indent mode** to **Tabs** in the bar above the text.
7. Click the green **Commit changes…** button. Write a short note, such as `Urdu: fix spelling of زیادہ`.
8. Click **Propose changes**, then **Create pull request**, and once more **Create pull request**.

Done. See [What happens next](#what-happens-next).

## 3. Edit a whole list in a spreadsheet

Good for adding or checking many words at once.

### Get the file

1. Open the file on GitHub (for example **packs > ur > words.tsv**).
2. Click the **Download raw file** button (a small arrow pointing down, at the top right of the file).

### Google Sheets (recommended)

1. Open https://sheets.google.com and start a **Blank** spreadsheet.
2. Click **File > Import > Upload** and pick the `words.tsv` file you downloaded.
3. Set **Separator type** to **Tab**. Untick **Convert text to numbers, dates, and formulas**. Click **Import data**.
4. Edit the words. Keep the first row (the column names) as it is.
5. Click **File > Download > Tab-separated values (.tsv)**. Google Sheets saves it as UTF-8, which is what we need.
6. Rename the downloaded file back to exactly `words.tsv` if your computer added something to the name.

### Microsoft Excel

1. Open a blank workbook and click **Data > From Text/CSV**. Pick `words.tsv`.
2. Set **File Origin** to **65001: Unicode (UTF-8)** and **Delimiter** to **Tab**. Click **Load**.
3. Edit the words. Keep the first row as it is.
4. Click **File > Save As** and choose **Unicode Text (\*.txt)**. Rename the file to `words.tsv`.

   Do not choose "Text (Tab delimited)": it cannot keep Urdu, Arabic or Punjabi letters and turns them into question marks.
   "Unicode Text" works; the automatic check may add a friendly note asking for UTF-8, which you can ignore.

### LibreOffice Calc

Open the file, choose **Character set: Unicode (UTF-8)** and **Separated by: Tab**. To save, use
**File > Save As**, type **Text CSV**, check **Edit filter settings**, and pick **Tab** as the field delimiter and
**Unicode (UTF-8)** as the character set.

### Send it back

1. On GitHub, open your language folder (for example **packs > ur**).
2. Click **Add file > Upload files** and drag your `words.tsv` into the page. It replaces the old one.
3. Write a short note, then click **Propose changes** and **Create pull request**.

---

## What the columns mean

### words.tsv: the word list

| Column | What to write | Urdu | Arabic | Punjabi (Shahmukhi) |
|---|---|---|---|---|
| `word` | The word, plain, without aarab | کتاب | كتاب | کڑی |
| `aarab` | The same word with zabar, zer, pesh, shadd or jazm, if it helps reading. Leave it empty when not needed. | کِتاب | كِتَاب | کُڑی |
| `roman` | How people type it in Roman letters, in small letters. Several spellings are separated by `\|` | kitab\|kitaab | kitab\|kitaab | kuri\|kudi |
| `freq` | How common the word is, from **1** (rare) to **5** (very common) | 5 | 5 | 4 |
| `pos` | The kind of word (see below) | noun-f | noun-m | noun-f |
| `meaning` | A short meaning in English | book | book | girl |
| `status` | `seed` (not yet checked) or `checked` (a native speaker checked it) | checked | checked | seed |
| `note` | Anything else, for other reviewers | | | |

Kinds of words for `pos`: `noun-m` (masculine noun), `noun-f` (feminine noun), `noun`, `verb`, `adj` (adjective),
`adv` (adverb), `pron` (pronoun), `postp` (postposition, like کا، نے، میں), `prep` (preposition, like في، على),
`conj` (conjunction), `part` (particle), `num` (number), `name` (a name of a person or place), `intj` (interjection),
`other`. A word that is two kinds at once can have both: `adj|adv`.

A word with two readings (for example Arabic عِلْم "knowledge" and عَلَم "flag", both written علم) gets two rows,
each with its own aarab.

#### How Markooj uses the aarab column

Since Markooj 1.2.0, **Home → Aarab → From Word List** adds aarab to a document from this column. It adds them only to
words that have **exactly one** reading in the list, so:

- **Fill in `aarab` only when you are sure.** What you write here goes into people's documents with one click.
- **Every reading gets its own row.** If a word can be read two ways, write both rows, each with its aarab. Markooj then
  leaves that word as the writer typed it (choosing between readings comes in roadmap part 4). One row with aarab for a
  word that has two readings would put the wrong marks on the other reading. Urdu اس (اِس "this" and اُس "that") and
  کل (کَل "tomorrow" and کُل "all") are examples.
- **Empty is fine.** A word with an empty `aarab` is left as typed. Most everyday words need no marks at all.
- **Mark the letters that help reading**, as a good dictionary does: usually zabar, zer, pesh, shadd and jazm, khari zabar
  where it is written (اللّٰہ), tanween where the word has it (فوراً). Do not add a mark that the word never takes.
- **Order of marks.** Put shadd before the vowel mark on the same letter (ّ then َ). Markooj reads either order, and the
  checks normalize the text, but one order keeps the list tidy.
- The madda of آ and the hamza of ۂ or ئ are part of the letter, not aarab: write them in `word` too.

### Marking a word as checked

Change `seed` to `checked` only when:

- the language is your own, or you write it every day, and
- you are sure of the spelling, and of the aarab if there is any (a good dictionary helps), and
- the meaning and the kind of word are right.

If you are not sure, leave it as `seed` and write your question in the `note` column. That helps too.

### confusables.tsv: common misspellings

Words that people often type wrong. Markooj underlines the wrong word and offers the right one.

| Column | What to write | Example (Urdu) |
|---|---|---|
| `wrong` | The misspelling | ذیادہ |
| `right` | The correct word (several separated by `\|`) | زیادہ |
| `why` | One short sentence | It is written with ز, not ذ. |
| `example_wrong` | A short sentence with the mistake | یہ بہت ذیادہ ہے |
| `example_right` | The same sentence, corrected | یہ بہت زیادہ ہے |

Only add a word here when it is wrong in every sentence. If it can be right in another meaning, leave it out.

### style.tsv: style tips

Phrases that are correct but could be better: wordy, too informal, or repeated. Markooj shows them as gentle
suggestions and never changes them by itself.

| Column | What to write |
|---|---|
| `phrase` | The phrase to point out |
| `better` | A better choice (several separated by `\|`), or empty |
| `why` | One short sentence |

### Words from outside word lists (the sources folder)

The Urdu pack also uses a large word list from the Urdu Spell Checker v1.0 by the Center for Language Engineering
(CLE), KICS, UET Lahore. It lives in `packs/ur/sources/cle-wordlist.tsv` and stays exactly as CLE published it.

- **Do not edit `cle-wordlist.tsv`.** Fixes go into the files you already know:
  - a CLE word that is spelled wrong: add the wrong spelling to `confusables.tsv` with the right word next to it;
  - a CLE word that needs aarab, Roman spellings, a meaning or a different `freq`: add it to `words.tsv`.
  `words.tsv` and `confusables.tsv` always win over a source list.
- **Adding another outside list** (for a maintainer): put the `.tsv` file in the pack's `sources` folder with a
  `.json` file that names it, its license, its authors, a link and the exact credit sentence, plus a `NOTICE.md` that
  says where it comes from and what was changed (for example a new encoding). Only lists under a free license that
  allows this use can come in; the credit then shows in Markooj, in every pack zip and on the release page.
  [docs/FORMAT.md](docs/FORMAT.md#source-word-lists-sources) lists the fields.

### rules.tsv, roman.tsv and similar.tsv

`rules.tsv` holds letter and punctuation checks, such as "use ی, not ي". `roman.tsv` maps Roman letters to letters of
the script, for Roman typing. `similar.tsv` lists letters that sound alike or look alike, so the most likely spelling
suggestion comes first. A maintainer usually edits these; [docs/FORMAT.md](docs/FORMAT.md) explains them.

### Small rules for every file

- The first row holds the column names. Do not change it.
- Cells are separated by **Tab**.
- A line that starts with `#` is a comment and is skipped.
- Spaces at the start or end of a cell are removed. If you really need one, write `\u0020`. The half space
  (zero-width non-joiner) is written `\u200C`.
- Save as **UTF-8**.

---

## What happens next

1. **GitHub checks your change by itself**, within a few minutes. On your pull request you see a yellow dot, then:
   - a **green check**: everything is fine;
   - a **red cross**: click **Details**. Each message says the file, the line, and what to change, for example
     `packs/ur/words.tsv line 214: the freq column must be a number from 1 to 5, found 'high'.`
     Fix it the same way you made the change; the check runs again.
   Notes (not problems) can appear too. They are hints and do not block anything.
2. **A reviewer reads your change**, may ask a question, and merges it.
3. **GitHub builds and publishes the packs.** The next time someone opens **File > Options > Language** in Markooj,
   the new version is there.

Your name stays in the history of the repository. Thank you for making writing in your language a little easier.

## For developers

```
npm install
npm run check          # check every pack
npm test               # test the build tools
npm run build          # build every pack into dist/
node tools/build.js --only ur,ar      # build some packs
node tools/build.js --check pnb       # check one pack
```

The format is described in [docs/FORMAT.md](docs/FORMAT.md). Code contributions are under AGPL-3.0-or-later;
word lists and rules under CC BY-SA 4.0 (see [LICENSE-DATA.md](LICENSE-DATA.md)). Lists in a `sources` folder keep
their own license (the CLE Urdu list: GPL-3.0).
