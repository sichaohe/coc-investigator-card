---
name: coc-investigator-card
description: |
  Build a Call of Cthulhu 7th edition (CoC 7e) investigator character sheet: scripts roll the
  dice, a rules engine validates the build, and the result renders as a printable A4 card plus a
  copy-by-hand checklist. Use this skill when the user says "车卡", "做一张调查员", "COC 角色卡",
  "生成调查员", "按这个模组车个卡", or gives a module brief / era and asks for a character — and
  also when they say "照我本人车一张", "按我的聊天记录 / memory 车卡" or "把我做成调查员"; in that
  case distill a persona from memory and chat history first and wait for the user's confirmation
  before rolling any dice. Output is Chinese by default and English with `--lang en`. Do not use
  for running a game as Keeper (KP), in-play skill checks or between-session growth, other systems
  such as D&D, or editing an existing sheet that already has growth records.
descriptions:
  zh-Hans: >-
    按《克苏鲁的呼唤》7 版规则车调查员卡：脚本掷骰、规则引擎校验、渲染可打印的 A4 卡与抄卡清单。
    用户说「车卡」「做一张调查员」「COC 角色卡」「按这个模组车个卡」时使用；
    说「照我本人车一张」「按我的聊天记录 / memory 车卡」时先蒸馏人设，等用户确认后再掷骰。
    默认输出中文，加 --lang en 输出英文。
    不用于跑团主持（KP）、跑团中的检定与幕间成长、D&D 等其他规则系统，也不用于修改已跑过且有成长记录的旧卡。
displayNames:
  zh-Hans: "COC 调查员车卡"
---

# CoC 7e investigator character creation

> This file is the English master text. The full Chinese version is `references/SKILL.zh-Hans.md`; read that one when the user writes in Chinese. Both describe the same procedure.

## Inputs to collect

Settle all of these with the user **before any dice are rolled**. If the user has not given a module brief, ask for it first — never assume the era, the setting or the tone.

- **Module era and background** (module brief, year, location, tone). Ask if missing: the era decides which skills exist (no Electronics / Computer Use in the 1920s) and how assets are phrased, and the background drives the persona and the backstory.
- **Whether the story needs an investigator motive / hook**. Many modules expect each investigator to arrive with a personal reason to be involved. Ask whether this one does, and whether the user wants to supply the motive or have you propose one. The motive stays in the conversation and the hand-over notes: it is not a `plan.json` field and it does not go on the card.
- **Occupation direction or persona hints**. If the user has no idea, run `coc.js jobs` first and let them pick; never choose the occupation for them.
- **Age**. Ask if missing: the age band decides characteristic deductions and how many Education improvement checks apply.
- **Name, gender, residence, birthplace**. If missing, infer the minimum that fits the persona and module background, and say which fields were inferred when handing over.
- **House-rule overrides** (skill caps, whether INT/SIZ below 40 is allowed, whether Credit Rating is bought with points or set directly). If the user says nothing, use the defaults and note them on the card.
- **Whether the character is the user themself**. If yes, run step 0 (persona distillation); otherwise start at step 1.

## Language

- Every subcommand of `scripts/coc.js` takes `--lang zh|en` (default `zh`). Use `--lang en` when the user writes in English or asks for an English sheet.
- **Chinese names are canonical.** `plan.json` and the data files always use the Chinese skill and occupation names, whatever `--lang` you pass. With `--lang en` the query output shows the English display name plus the Chinese `key` (and `candidate_keys` / `label_zh` for pick-one groups): put the Chinese keys into the plan.
- Free text you wrote yourself (name, background, items, weapons) is never translated; write it in the language the user wants on the card.
- English display names come from `data/i18n/en.json` (shipped with the repo, GPL-3.0). If a name has no English entry, the Chinese name is kept and the CLI says so.

## Procedure

Do not start step 1 until the inputs above are settled. If the module era, the background or the motive requirement is still unknown, ask the user first.

0. (Only when the user wants a character of themself) Distil the persona into `persona.md` and **wait for the user's confirmation before continuing**. Method, forbidden content, era translation and the template are in `references/persona.en.md`.
   Memory first, chat history as a supplement; name, age and background story are generated from the era plus the records; the persona and background should be as entertaining as possible, but the numbers and rules must stay serious.
   Rolling dice before the user confirms wastes the whole character — stop here and ask.

1. Roll: `node scripts/roll.js --age <N> --out roll.json --pretty`
   Dice must come from the script. Numbers the model reports in chat are invented, and invented characteristics make the whole sheet meaningless.
   The script does not distribute the age-band "remove N points in total" for you; it only reports the requirement — the rulebook leaves that split to the player.

2. Look up the occupation: `node scripts/coc.js job <occupation>`; if you are unsure what exists, run `coc.js jobs [--era 1920s|modern]` first.
   The point formula, occupation skills and Credit Rating range all come from the data files; writing them from memory goes wrong.
   `pick_one` in the output is the "any / pick one of" structure from the occupation description (for example `外语(任一)` or `(取悦 或 话术 或 恐吓 或 说服)`): at most `allowed` occupation skill(s) from the same group may receive occupation points. `occupation_skills` is the flattened full set and carries no such constraint, so do not just invest along that list.

3. Look up skill base values: `node scripts/coc.js skills --era <era>`.
   Final value = base value + points invested, so you need the base values before budgeting. Group bases (Science, Art/Craft, Language, Own Language, Survival, Fighting, Firearms, Drive) cannot receive points directly; they must go to a specific specialization.

4. Distribute the age deduction: if `required.pool` in `roll.json` is non-empty, split `pool_delta` across the characteristics in the pool and write it into `plan.age_adjust.pool`.
   Three rules: **write positive numbers** (`"str": 5` means STR −5); **the total must equal `-pool_delta`**; **every characteristic in the pool needs a key**, even when it gets 0 (`"dex": 0`). A missing key raises `AGE_POOL_INCOMPLETE`, a wrong total raises `AGE_POOL_MISMATCH`.
   The fixed Education and Appearance deductions are already applied in `roll.fixed_after_age`; do not deduct them again in the pool.

5. Write `plan.json` (fields in `references/plan-schema.en.md`) and put the whole `roll.json` into `plan.roll`.
   verify re-derives the characteristics from the roll record to catch hand edits; without a roll record it can only warn.

6. Validate: `node scripts/coc.js verify plan.json`, and fix until `valid: true`.
   Occupation points only on occupation skills, points within budget, skills under the caps, Credit Rating inside the range, no points into Cthulhu Mythos, era and skills matching — the engine decides all of this, not the model's good intentions.

7. Render: `node scripts/coc.js render plan.json -o <name>_card.html`; when the player will copy onto an official sheet, also run `coc.js sheet plan.json -o <name>_checklist.md` (no `-o` prints to stdout).
   render verifies again internally and refuses to produce a card if validation fails.

8. When handing over, state: where the dice came from (true random or seed), occupation and interest point usage, how each warning was handled, **the chosen occupation skills** (which option was taken in each pick-one group, so the Keeper can check), and the basis for at least 3 numeric choices.

## Output contract

- `persona.md` (only when the character is the user themself): a one-page persona summary with a source list and open questions, confirmed by the user before any dice are rolled.
- `plan.json`: complete character data, reproducible and re-verifiable.
- `<name>_card.html`: printable A4 two-sided card; open it in a browser and print.
- Checklist (Markdown): in the official sheet's field order, for copying by hand.
- Hand-over notes: dice source, point usage, warning handling, basis for key numbers.

## Failure handling

- `ATTR_NOT_FROM_ROLL` / `LUCK_NOT_FROM_ROLL`: a characteristic was edited. Refill from `roll.json`; never edit the roll record to match the characteristics.
- `PRO_SKILL_NOT_OCCUPATION`: occupation points went to a non-occupation skill. Move them to an occupation skill, or change occupation.
- `SKILL_NEEDS_FIELD`: points went to a group base with no specialization. Use a specific field, for example `科学(化学)`.
- `SKILL_ERA`: era and skill do not match. The 1920s have no Electronics / Computer Use.
- `PRO_POINTS_OVER` / `INT_POINTS_OVER`: over budget. Reallocate, or pick an occupation with a wider point formula.
- `OCC_PICK_ONE_OVER`: several skills from one "any / pick one of" group received occupation points. Go back to `pick_one` from `coc.js job`, keep only `allowed` per group, and move the rest to interest points or another occupation skill.
- `CUSTOM_OCCUPATION`: a custom occupation was used; the rulebook requires Keeper approval, so say so when handing over.
- `CAPS_ARE_HOUSE_RULE`: the skill caps are a house rule. If the Keeper approves, use them and state them once in `plan.caps` to silence the note.
- `CREDIT_DIRECT_VALUE`: Credit Rating was set directly (`plan.credit`); tell the Keeper when handing over.
- `CREDIT_BOTH` / `CREDIT_INVALID`: `plan.credit` and buying Credit Rating with points are mutually exclusive; a direct value must be an integer from 0 to 99.
- `PERSONA_NOT_CONFIRMED`: `plan.persona` records a source but no confirmation. The persona must be confirmed before rolling; go back to step 0 and confirm rather than forcing a card out.
- The occupation table has nothing suitable: use `custom_occupation` in the plan with its own formula / credit / skills, and say that it is a custom occupation needing Keeper approval.
- Age outside 15–89: the rulebook wants a Keeper ruling; do not silently apply the nearest age band.
- The data files conflict with the user's rulebook or house rules: change `data/*.json`, not the scripts. Sources and known discrepancies are in `references/data-provenance.en.md`.

## Examples

Input: 「1923 年瑞士，模组是雪山修道院，我要一个来查失踪案的私家侦探，34 岁」

Output: `roll.js` rolls the characteristics → pick Private Investigator (EDU×2 + DEX×2) → occupation points into Spot Hidden / Library Use / Psychology / Law / Firearms (Handgun) / Credit Rating, interest points into Listen / Stealth / Dodge → verify passes → `card.html` plus the checklist, with 3 or more numeric justifications.

Input: 「照我本人车一张，就用这个雪山模组」

Output: read memory and chat history first → translate into an identity that works in 1923 → write `persona.md` (with a source list and open questions) → **stop and wait for the user's confirmation** → then roll, choose an occupation, allocate points → verify passes → `card.html` plus the checklist, with the hand-over notes marking which fields came from records and which were inferred.

## Rule data and licence

Data sources, corrected values, known source discrepancies and licence limits are in `references/data-provenance.en.md`. The built data files derive from a GPL-3.0 upstream repository, so they are for your own use and should not be republished as-is; `data/i18n/en.json` (the English display names) is shipped with the repo under GPL-3.0.

## Windows (win32) platform notes

The scripts are plain Node.js with no third-party dependencies and run under PowerShell too; mind the path separators:

```powershell
node scripts\roll.js --age 34 --out roll.json --pretty
node scripts\coc.js verify plan.json
node scripts\coc.js render plan.json -o card.html
node scripts\coc.js sheet plan.json --lang en -o checklist.md
```
