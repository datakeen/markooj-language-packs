# Punjabi (Shahmukhi) language pack · پنجابی

This pack helps Markooj work with Punjabi as it is written in Pakistan, in the Shahmukhi script (right to left, the
Lahore standard). It is not for Gurmukhi or for Indian Punjabi.

## What it does

- **Direction and font.** Text runs right to left in the Noto Nastaliq Urdu font that comes with Markooj. Numbers use
  the Urdu digits ۰۱۲۳۴۵۶۷۸۹.
- **Spelling (careful mode).** The word list has about 1,600 common words of everyday and academic writing: pronouns,
  postpositions, verbs and their common forms (کرنا، کردا، کیتا ...), nouns, adjectives, numbers, days, months (the
  Gregorian, Punjabi and Islamic calendars), research words (تحقیق، نتیجہ، طریقہ، جدول، باب ...) and places. Because
  the list is still small, Markooj only marks a word when it is unknown **and** one letter away from a known word. That
  keeps false alarms rare.
- **Letter and punctuation checks.** Letters typed on an Arabic or Persian keyboard (ي ك ه ى ۀ) are changed to the
  Punjabi letters (ی ک ہ ھ ۂ); Latin , ? ; and . become ، ؟ ؛ ۔; stray spaces around punctuation, double spaces, the
  stretching line ـ, a word typed twice, Latin letters glued to a Punjabi word, and numbers that mix two digit systems
  are pointed out.
- **Common misspellings.** Clear mistakes such as ذیادہ → زیادہ or بلکل → بالکل.
- **Style hints.** Shorter or more formal wording for academic writing, for example ایس ویلے → ہݨ, or English
  loanwords such as ریسرچ → تحقیق.
- **Roman letters map.** Which Shahmukhi letters a Roman spelling such as kh, sh or aa can stand for. Markooj will use
  it later for typing Punjabi with Roman letters.

## About ݨ and ن

Many Punjabi words have a retroflex n, written ݨ: پاݨی، جاݨا، ہُݨ. Many writers use ن for the same sound: پانی، جانا،
ہن. Both are correct. The word list gives the ݨ form and its note names the ن form; the pack never marks either one as
a mistake.

## Drafts until checked

Every entry was written from scratch for Markooj and is marked `seed` in the `status` column. That means it is a draft:
a native speaker has not checked it yet. When someone who writes Punjabi checks a row, its status becomes `checked`.

## How to help

You do not need to know how to code.

1. Open `words.tsv` in Google Sheets, Excel or LibreOffice (or edit it on GitHub). Each row is one word: the plain
   word, the word with aarab (zabar, zer, pesh), Roman spellings separated by `|`, how common it is (1 to 5), the kind
   of word, a short English meaning, the status and a note.
2. Fix a spelling, add a missing word, or change `seed` to `checked` for rows you are sure of.
3. Save as "Tab-separated values (.tsv)" with the encoding UTF-8, and send it in.

The other files work the same way: `confusables.tsv` (wrong → right spellings), `style.tsv` (better wording) and
`roman.tsv` (the Roman letter map). `rules.tsv` holds the letter and punctuation checks.

See [../../CONTRIBUTING.md](../../CONTRIBUTING.md) for the full steps.

## Files

| File | Rows | What it holds |
|---|---|---|
| `pack.json` | | name, direction, font, digits, spelling mode |
| `words.tsv` | 1,624 | common words with aarab, Roman spellings, frequency, part of speech and meaning |
| `rules.tsv` | 42 | letter-form, punctuation, spacing, repeated-word and digit checks |
| `confusables.tsv` | 34 | common misspellings |
| `style.tsv` | 81 | wording suggestions for formal and academic writing |
| `roman.tsv` | 50 | Roman letters → Shahmukhi letters |

## License

The word list, rules, misspellings, style hints and letter map in this folder are licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), so other free projects can reuse them.
