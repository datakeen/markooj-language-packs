# Urdu (اردو), Pakistan

The Urdu pack for Markooj. It helps you write Urdu in Nastaliq: it underlines words it does not know and suggests
the right spelling, finds letters typed with an Arabic or Persian keyboard, fixes Urdu punctuation, catches common
misspellings and suggests clearer wording for academic writing.

Since version 2.1.0 the spelling list has about 95,000 words. Most of them come from the word list of the
**Urdu Spell Checker v1.0 by the Center for Language Engineering (CLE), KICS, UET Lahore (originally CRULP)**,
used under the GNU GPL v3 (see [sources/NOTICE.md](sources/NOTICE.md)). Everything else in this folder was written
for Markooj.

## What is in it

| File | What it holds | Rows |
|---|---|---|
| `words.tsv` | Common Urdu words of everyday and research writing, with aarab (zabar, zer, pesh) where useful, Roman spellings, how common each word is, part of speech (with gender for nouns) and an English meaning | 2,454 |
| `sources/cle-wordlist.tsv` | The CLE word list: words and phrases with how often each appears in CLE's Urdu texts. Not edited here | 149,462 (94,653 words, 54,809 phrases) |
| `rules.tsv` | Checks for letter forms (ی not ي، ک not ك، ہ and ھ not ه), Urdu punctuation (، ؛ ؟ ۔), spaces, repeated words, the stretching line ـ, mixed digits and Latin letters glued to Urdu words | 46 |
| `confusables.tsv` | Common misspellings and their correct form, such as ذیادہ → زیادہ and نہین → نہیں | 63 |
| `style.tsv` | Wordier, informal or repeated phrases and a clearer choice, such as سب سے بہترین → بہترین | 94 |
| `roman.tsv` | Which Urdu letters a Roman letter can stand for, for Roman typing in a later version | 54 |
| `similar.tsv` | Letters that sound alike (س ص ث) or look alike (ب پ ت), used to put the most likely suggestion first | 25 |
| `pack.json` | The pack's name, direction, font (Noto Nastaliq Urdu) and settings | |

The word list includes pronouns, postpositions, conjunctions, the most common forms of about 100 verbs (کرنا، کرتا،
کرتی، کرتے، کیا، کی، کیے، کریں ...), nouns, adjectives, numbers, the days of the week, the months of the Gregorian,
Hijri and Bikrami calendars, research words (تحقیق، مطالعہ، نتیجہ، طریقہ، جدول، باب ...), and countries, provinces,
rivers and cities of the region.

## How spelling works

The spelling check is "full": Markooj underlines every Urdu word of two or more letters that is not in the list
(after it sets aside aarab, the stretching line ـ and the half space). Suggestions are words one letter away, or two
letters away when both letters sound or look alike (`similar.tsv`). Words whose letters sound or look alike come
first, then the words that are most common in CLE's texts.

The build adds the single words of the CLE list to the words of `words.tsv`. When a word is in both, `words.tsv` wins
and keeps its aarab, Roman spellings, part of speech and frequency. A few CLE words that a rule or `confusables.tsv`
calls a misspelling (83 in this version, such as بکیھر for بکھیر) are left out. The CLE phrases are kept in the source
file for later features (word completion, Roman typing) and are not in the pack yet.

## These are drafts

Every entry of `words.tsv` has the status `seed`: it was drafted carefully but has not yet been checked by a native
speaker. When a native speaker has checked a row, its status becomes `checked`. Until then, please treat suggestions
as hints, not rulings. The `note` column marks words with more than one reading or spelling.

## How to help

You do not need to know how to code.

1. Open `words.tsv` (or another `.tsv` file) in Google Sheets, Excel or LibreOffice, or click the pencil icon on GitHub.
2. Fix a word, add a missing one, or change `seed` to `checked` on rows you have checked.
3. Save as "Tab-separated values" with the encoding UTF-8, and send it as a pull request or attach it to an issue.

Found a wrong word that comes from the CLE list? Do not change `sources/cle-wordlist.tsv`. Add the right word to
`words.tsv`, and the wrong one to `confusables.tsv` with the right word next to it. Both files win over the CLE list.

The full steps, click by click, are in [CONTRIBUTING.md](../../CONTRIBUTING.md). Each row needs the word without
marks in the `word` column; put the marked form in `aarab`. Several Roman spellings are separated by `|`.

## License

The pack has two parts:

- **Markooj words and rules** (`words.tsv`, `rules.tsv`, `confusables.tsv`, `style.tsv`, `roman.tsv`, `similar.tsv`):
  CC BY-SA 4.0 (https://creativecommons.org/licenses/by-sa/4.0/), so other free projects can reuse them.
- **CLE word list** (`sources/cle-wordlist.tsv`): the GNU General Public License, version 3 (GPL-3.0). Urdu word list
  from the Urdu Spell Checker v1.0 by the Center for Language Engineering (CLE), KICS, UET Lahore (originally CRULP),
  used under the GNU GPL v3. https://www.cle.org.pk/software/langproc/spellcheck.htm
  Changed for Markooj on 2026-11-22: converted from UTF-16 to UTF-8, a header row added, spaces tidied and 4 repeated
  rows merged (see [sources/NOTICE.md](sources/NOTICE.md)). The build adds its single words to the words of
  `words.tsv` and leaves out the words that `confusables.tsv` or a rule calls a misspelling. CLE did not make this
  pack and does not endorse it.

The built pack carries both license texts and the credit. The font, Noto Nastaliq Urdu, is bundled with Markooj under
the SIL Open Font License 1.1.
