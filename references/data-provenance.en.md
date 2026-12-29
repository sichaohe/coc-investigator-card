> 中文原文：[data-provenance.md](data-provenance.md)

# Rule data sources, corrections and licenses

## License restriction (read this first)

`data/jobs.json` and `data/skills.json` in this repository are derived from **trpg-saikou** (GitHub `masquevil/trpg-saikou`), and that repository is **GPL-3.0**. These two files **are not distributed with this repository**; they are built locally by `tools/build-data.mjs`.

The intermediate layer `tanis90/coc-cardwright` extracted the same data into Python dictionaries; it has **no LICENSE file** on GitHub (the README claims MIT, but the repository API returns `license: null`, so there is no way to verify it). This package uses none of its code, only the data facts.

Therefore:

- The built `data/jobs.json` and `data/skills.json` are used under **GPL-3.0** and are only suitable for personal use; do not publish them as-is to a plugin marketplace or a public repository.
- `data/i18n/en.json` is distributed with the repository (its key set matches the upstream data) and is likewise treated as **GPL-3.0**.
- The code under `scripts/`, `tools/` and `tests/`, and the documentation in this repository, are original to this package, released under **MIT**, and not bound by the upstream license.

The character sheet itself (Chaosium's official sheet, translated into Chinese by 秋叶EXODUS) states in its footer: 「允许复印，但仅限个人及非商业使用」 ("copying is permitted, but only for personal and non-commercial use"). This skill bundles and modifies no official sheet file; it only outputs its own HTML card and copy-by-hand checklist.

## Sources cross-checked for the numeric rules

The core numeric rules were cross-checked against 4 independent sources and written into `data/rules.json` only once they agreed:

| Rule | Sources |
|---|---|
| Characteristic rolls (STR/CON/DEX/APP/POW = 3D6×5; SIZ/INT/EDU = (2D6+6)×5; Luck = 3D6×5) | Chinese translation of the rulebook's chapter 3, Alpha TRPG character creation tutorial, 魔都 Wiki (Modu Wiki) character build guide |
| Age adjustment table (15–19 / 20–39 / 40–49 / 50–59 / 60–69 / 70–79 / 80–89) | Rulebook chapter 3, Baidu Wenku "7th-edition build comparison table", CSDN 7e explainer, Alpha TRPG tutorial |
| Education improvement check (1d100 > current Education → +1d10, max 99) | Rulebook chapter 3, Bilibili rulebook notes |
| Damage bonus and build table, HP = (CON+SIZ)/10 rounded down, MP = POW/5, SAN = POW | Rulebook chapter 3, Alpha TRPG tutorial |
| Movement rate (both DEX and STR below SIZ = 7; both above = 9; otherwise = 8; reduced further by age band) | Rulebook chapter 3 |
| Occupation points (single characteristic ×4; two characteristics ×2 each), interest points = INT×2 | Rulebook chapter 3, Alpha TRPG tutorial |
| Credit Rating can receive occupation skill points, and must fall within the occupation's range | Rulebook chapter 3 |

## Corrections already made to the upstream data

| Item | Upstream value | Corrected to | Basis |
|---|---|---|---|
| Base value of `生存` (Survival) and `生存(*)` (Survival (*)) | 5 | **10** | 秋叶EXODUS modern sheet prints 10%; RPG Stack 7e skill table 10%; 小山貓 COC7 調查員產生器 (Xiaoshanmao COC7 Investigator Generator) 10% |

## Name normalization

The spellings on the official Chinese 7th-edition sheet (the 秋叶EXODUS modern sheet) are the canonical names; everything else is an alias:

| Upstream spelling | Canonical name |
|---|---|
| `技艺` (Craft) / `技艺(x)` (Craft (x)) | `艺术/手艺` (Art/Craft) / `艺术/手艺(x)` (Art/Craft (x)) |
| `外语` (Foreign Language) / `外语(x)` (Foreign Language (x)) | `语言` (Language) / `语言(x)` (Language (x)) |
| `射击(步/霰)` (Firearms (Rifle/Shotgun)) | `射击(步枪/霰弹枪)` (Firearms (Rifle/Shotgun)) |
| `操作重型机械` (Operate Heavy Machinery) | `操纵重机` (Operate Heavy Machinery) |
| `生存(高山/冰山)` (Survival (Mountains/Icebergs)) | `生存(高山)` (Survival (Mountains)) (kept as an alias) |
| Trailing `Ω` suffix | Removed (the suffix marked modern-only skills; the `eras` field is used instead) |

## Gaps filled in from upstream

- `艺术/手艺(文学)` (Art/Craft (Literature)): the occupation table's "Writer (Original)" (`作家(原作向)`) references it, but the upstream skill table does not have it. Base value 5, consistent with the other Art/Craft specializations.

## Composite placeholders in the occupation table

The following three names are not real skills; they are "pick any one" placeholders. The expansion rules live in `placeholders` of `data/jobs.json`, and the engine expands them automatically:

| Placeholder | Available specializations |
|---|---|
| `艺术/手艺(木工、焊接、管道工等)` (Art/Craft (woodworking, welding, plumbing, etc.)) | Woodworking / Welding / Plumbing |
| `艺术/手艺(生活类，如烹饪、裁缝、理发)` (Art/Craft (domestic, e.g. Cooking, Tailoring, Barbering)) | Cooking / Tailoring / Barbering |
| `艺术/手艺(表演类，如表演、演唱、喜剧等)` (Art/Craft (performance, e.g. Acting, Singing, Comedy, etc.)) | Acting / Music |

## English display-name table (`data/i18n/en.json`)

- Contents: English display names for 142 skills, 112 occupations (name + occupation description) and 3 placeholders, plus English for the characteristic names and explanatory text in `data/rules.json`.
- Keys are the Chinese canonical names, values are the English display names; **the Chinese key is always the canonical key** — `plan.json` and the data files are unaffected by `--lang`, translation happens only at the display layer.
- Skill names are aligned to the official 7th-edition English terminology, with specializations kept in parentheses (such as `艺术/手艺(摄影)` → `Art/Craft (Photography)`).
- Pick-one labels are not stored in a table of their own: in English output the engine assembles them on the fly from the candidate skills and the connectives (`任一` → `any`, `或` → `or`).
- The key set is derived from upstream GPL-3.0 data, so when distributed with the repository it is treated as **GPL-3.0**.
- `tests/i18n.mjs` checks that the key set exactly matches the source data, that no English value contains Chinese, and that the Chinese and English checks give the same verdicts.

## Known source discrepancies (the engine warns conditionally)

### Strength/Size deduction at ages 15–19

- Most Chinese sources (Baidu Wenku, CSDN, Alpha TRPG tutorial, Xiaoshanmao generator) say "**total** minus 5" (「**合计**减 5」).
- The Chinese translation of the rulebook says "Strength and Size **each** minus 5" (「力量和体型**各**减 5」).

This engine implements "total minus 5" (`age[0].pool_delta = -5`, `pool = ["str","siz"]` in `data/rules.json`). When the age falls in 15–19, verify emits a warning; if you need to change it, set `pool_delta` to `-10` or adjust `pool`.

### Two readings of Credit Rating

- **Rulebook**: Credit Rating is a skill, occupation skill points can be put into it, and the final value must fall within the occupation's credit range. The engine validates by this reading by default.
- **Common house rule**: Credit Rating costs no skill points; set a value directly within the occupation's range. The engine supports setting it directly with `plan.credit` (in which case points can no longer be put into Credit Rating), and emits a `CREDIT_DIRECT_VALUE` warning reminding you to confirm with the Keeper.

### Skill caps 80 / 60

This is a common house rule in the Chinese community, **not an official hard rule of 7th edition**. The rulebook only offers an optional "put an insurance policy on skill levels" (usually 75%), and in the quick-start scheme gives allocations of 70/60/50/40 directly.

This engine defaults to 80/60 and states this in every card's notes; to change it, give `caps` in the plan or edit `data/rules.json`.

## What the engine does not enforce

- **"How many items to pick / pick one" structure**: `skill_description` in the occupation table states the structure of the occupational skills (for example 「技艺(任一)，射击(任一)，外语(任一)，骑术，(取悦 或 话术 或 恐吓 或 说服)」 — "Art/Craft (any), Firearms (any), Language (any), Ride, (Charm or Fast Talk or Intimidate or Persuade)"), but `occupation_skills` is the flattened list after expansion. The engine prefers the structured `pick_one` and falls back to parsing `skill_description` when it is unavailable; over-investing in a group beyond the `allowed` number of items emits an `OCC_PICK_ONE_OVER` warning (warning only, it does not block the card). On delivery, still list the chosen occupational skills and ask the Keeper to verify them by hand.
- **Asset amounts**: the `credit_levels` table is in US dollars, taken from a Chinese paraphrase of the rulebook's 「现金和其它资产」 (Cash and Other Assets) table. Non-US settings such as 1923 Switzerland need the Keeper to adjudicate by local prices.

## Where to change the rules

All rules live in `data/`; the scripts contain no rule numbers:

- `data/rules.json`: dice formulas, age bands, damage bonus table, movement rate, skill caps, Credit Rating and assets, known discrepancies
- `data/skills.json`: skill base values, dynamic values (DEX/2, EDU), specialization groups, era flags
- `data/jobs.json`: occupation point formulas, credit ranges, occupational skills, placeholder expansion
- `data/i18n/en.json`: English display names (when an entry is missing, output falls back to the Chinese name and notes it on stderr)

After editing, run `node scripts/coc.js verify <plan.json>` to confirm there is no collateral breakage.
