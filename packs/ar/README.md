# Arabic (العربية)

The Arabic pack for Markooj: Modern Standard Arabic as it is written in Saudi Arabia.

## What this pack does

- **Spelling (near-miss):** Markooj underlines a word only when it is not in the word list and is one letter away from a
  common word, for example هاذا next to هذا. Words with و، ف، ب، ل، ك، ال in front or a pronoun ending such as ـه، ـها،
  ـهم، ـنا behind them are understood too. Words that are simply not in the list yet are left alone, so a small list gives
  few false alarms.
- **Writing rules** (`rules.tsv`, 47 rules): Arabic letters instead of the look-alike Persian and Urdu ones (ي ك ه ة),
  Arabic digits ٠١٢٣٤٥٦٧٨٩ instead of the Persian and Urdu ۰۱۲۳۴۵۶۷۸۹, one kind of digit in one number, the Arabic comma ،,
  semicolon ؛ and question mark ؟, no space before punctuation and one after it, و joined to the next word, the same word
  twice, the stretching line ـ inside words, double spaces, Latin letters glued to Arabic words, and إن شاء الله.
- **Common misspellings** (`confusables.tsv`, 105): clear mistakes only, such as الى → إلى, هذة → هذه, شئ → شيء,
  إستخدام → استخدام and الجامعه → الجامعة.
- **Style hints** (`style.tsv`, 94): shorter wording for academic writing (قام بدراسة → درس, تم استخدام → استُخدم,
  بشكل واضح → بوضوح) and formal words for spoken ones (عشان → لأن). These are suggestions; Markooj never changes them on its own.
- **Word list** (`words.tsv`, 2,493 words): the most common words of everyday and academic writing, with their vowel marks
  (aarab), Roman spellings, how common they are (1 to 5), the part of speech and a short English meaning. It includes
  function words, pronouns, numbers, days, Gregorian and Hijri months, research words (دراسة، نتيجة، منهج، بيانات، جدول …),
  common verbs in their most used forms, countries and major cities of the region.
- **Roman letters** (`roman.tsv`): which Arabic letters a Roman letter or pair (kh, sh, gh, th, aa …) most likely stands for,
  including chat spellings such as 3 for ع and 7 for ح. Markooj will use it for Roman typing in a later version.
- **Font:** Noto Naskh Arabic, bundled with Markooj.

## Drafts until a native speaker checks them

Everything here was written from scratch for Markooj. Every word has the status `seed`, which means it is a draft that a
native speaker has not checked yet. When you check a row and it is right, change `seed` to `checked`.

A few things to know when you check the word list:

- Nouns and adjectives are written without the case ending (كِتَاب, not كِتَابٌ); verbs keep their usual ending
  (كَتَبَ، يَكْتُبُ).
- When two words share one spelling (عِلْم and عَلِمَ), the row shows the more common one and the `note` column names the other.
- The Roman spellings were made by simple rules; better or more common spellings are welcome.

## How to help

You do not need to code. Open `words.tsv` (or any other `.tsv` file) in Google Sheets, Excel or the GitHub web editor,
fix or add rows, and send the change. [CONTRIBUTING.md](../../CONTRIBUTING.md) walks through each way step by step.
You can also suggest a single word or fix with the "Suggest a word or a fix" form on the repository's Issues page.

## License

The word list, rules, misspellings, style hints and Roman letter map in this folder are licensed CC BY-SA 4.0
(see `LICENSE-DATA.md` at the top of the repository).
