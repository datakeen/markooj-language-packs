# Markooj language packs

Word lists, spelling and writing rules for [Markooj](https://datakeen.github.io/markooj/), the free Markdown editor
that works like a word processor.

This repository holds the languages that do not come built in: **Urdu, Arabic, Punjabi (Shahmukhi) and Persian**.
Everything here is plain text that anyone can read and change in a spreadsheet. You do not need to write code to help.

## Languages

| Language | Code | Where | Pack | Words | What it does today |
|---|---|---|---|---|---|
| Urdu (اردو) | `ur` | Pakistan | 2.1.0 | about 95,000 | Full spelling with the CLE Urdu word list, suggestions ranked by letters that sound or look alike, starter word list with aarab and Roman spellings, letter and punctuation checks, common misspellings, style hints |
| Arabic (العربية) | `ar` | Saudi Arabia, Modern Standard Arabic | 2.0.0 | 2,493 | Starter word list with harakat and Roman spellings, letter and punctuation checks, common misspellings, style hints |
| Punjabi, Shahmukhi (پنجابی) | `pnb` | Pakistan, right to left | 2.0.0 | 1,624 | Starter word list with aarab and Roman spellings, letter and punctuation checks, common misspellings, style hints |
| Persian (فارسی) | `fa` | Iran | 2.0.0 | 104,024 | Full spelling (the Lilak list) and writing rules |

Urdu and Persian underline every word they do not know. The Arabic and Punjabi lists are new and small on purpose:
with a small list, Markooj only underlines a word when it is one letter away from a common word it knows, so you see
few false alarms. Every word written here carries a mark that says whether a native speaker has checked it yet. The
lists grow with every release; see the [roadmap](ROADMAP.md).

## How a pack reaches Markooj

1. Someone changes a word list or a rule here, in a spreadsheet or right in the browser.
2. GitHub checks the change on its own: every rule is tried on its own examples, and every word is checked for
   duplicates, mixed letters and typing slips. The result shows as a green check or a red cross with a plain message.
3. When the change is accepted, GitHub builds every pack and publishes it on the
   [packs release](https://github.com/datakeen/markooj-language-packs/releases/tag/packs).
4. In Markooj, open **File > Options > Language**, click **Check for language packs**, and click **Download** next
   to your language (or open **File > Add-ins > Language packs** and click **Install**). Markooj checks the
   download's SHA-256 checksum before it installs anything. You can also download a zip from the release page and use
   **Install from file**.

Packs are small (under 1 MB) and need very little computing power: the word lists load only when you write in
that language.

## How to help

- **Suggest a word or a fix.** Open an [issue](https://github.com/datakeen/markooj-language-packs/issues/new/choose)
  with the form "Suggest a word or a fix". No GitHub skills needed beyond a free account.
- **Check words.** If Urdu, Arabic or Punjabi is your language, look through a word list, fix what is wrong, and
  change `seed` to `checked` for the words you are sure of.
- **Add words, misspellings and style tips.** [CONTRIBUTING.md](CONTRIBUTING.md) explains it step by step, with every click.
- **Review regularly.** Language work needs patient native speakers. If you would like to review words now and then,
  [send a message](https://tally.so/r/Yj4Yr0?from=packs-readme).

Developers will find the file format in [docs/FORMAT.md](docs/FORMAT.md).

## Support the language work

Good language tools are slow, careful human work. Each word needs a native speaker to read it, check the spelling and
the aarab, and think about how people really type it. That takes time, and time is what support pays for.

If these packs help you, please consider supporting them. Donations go mainly to **paying native-speaker reviewers**
and to **buying time** for the next parts of the roadmap: larger word lists, grammar checks, aarab tools and Roman typing.

**[Send a message to support or sponsor a language](https://tally.so/r/Yj4Yr0?from=packs-readme)**. It is a short form: say how you
would like to help, and you will get a reply. You can support the work in general, or sponsor one language or one
roadmap part.

Not able to give? Sharing Markooj with someone who writes in Urdu, Arabic, Punjabi or Persian helps a lot too.

## Credits

- **Urdu word list:** Urdu word list from the Urdu Spell Checker v1.0 by the Center for Language Engineering (CLE),
  KICS, UET Lahore (originally CRULP), used under the GNU GPL v3.
  https://www.cle.org.pk/software/langproc/spellcheck.htm
  The Urdu letter groups in `similar.tsv` follow the sound-alike and look-alike groups of the same spell checker.
  CLE did not make these packs and does not endorse them.
- **Persian word list:** Lilak (https://github.com/b00f/lilak), Apache License 2.0, through the hunspell files of
  dictionary-fa (https://github.com/wooorm/dictionaries).
- **Fonts:** Noto Nastaliq Urdu and Noto Naskh Arabic (Google, the Noto project) and Vazirmatn (Saber Rastikerdar),
  SIL Open Font License 1.1.

Thank you to these authors for sharing their work under free licenses.

## License

- **Build tools** (the `tools` folder and the GitHub workflows): [GNU Affero General Public License](LICENSE),
  version 3 or any later version (AGPL-3.0-or-later), the same as Markooj.
- **Word lists and rules written here** (the `.tsv` files in `packs/ur` outside its `sources` folder, in
  `packs/ar` and `packs/pnb`, and the rules of `packs/fa`): [Creative Commons Attribution-ShareAlike 4.0](LICENSE-DATA.md)
  (CC BY-SA 4.0), so other free projects can reuse them with credit.
- **Urdu word list from CLE** (`packs/ur/sources/cle-wordlist.tsv`): the
  [GNU General Public License, version 3](licenses/GPL-3.0.txt) (GPL-3.0), as CLE published it. The built Urdu pack carries the GPL text and the credit, and its license reads
  "CC BY-SA 4.0 (Markooj words and rules); GPL-3.0 (CLE word list)". See [packs/ur/sources/NOTICE.md](packs/ur/sources/NOTICE.md).
- **Persian word list:** Lilak, under the Apache License 2.0. It is downloaded during the build and ships with its
  license notice inside the Persian pack.
- **Fonts** named by the packs (Noto Nastaliq Urdu, Noto Naskh Arabic, Vazirmatn) come with Markooj under the SIL Open
  Font License 1.1; each pack carries a copy of that license.

Every pack zip contains a `licenses` folder and a `README.txt` that lists its sources.

Copyright (C) 2026 Ahmed Bilal and contributors.
Markooj is made by [Ahmed Bilal](https://www.linkedin.com/in/abilal).
