> 中文原文：[plan-schema.md](plan-schema.md)

# plan.json field reference

`verify` / `render` / `sheet` all read this file. Field names are fixed; typos are reported by verify.

## Top level

| Field | Required | Description |
|---|---|---|
| `basic` | Yes | Basic information, see below |
| `characteristics` | Yes | The 8 characteristics, taken from `roll.json` + age adjustments |
| `luck` | Yes | Luck, taken from `roll.json` |
| `roll` | Yes | The complete output of `scripts/roll.js`, pasted in as-is. verify uses it to cross-check whether the characteristics have been hand-edited |
| `age_adjust` | Depends on age | `{"pool": {"str": 3, "con": 2}}`, spreads the age band's "total deduction" across the characteristics. How to fill it in: see below |
| `formula_choice` | Depends on occupation | Array; each item corresponds to one pick-one group in the occupation points formula. Fill in the chosen characteristic name, in the same order as `formula` in the `coc.js job` output |
| `skills.occupation` | Yes | Occupation points allocation: `{"技能名": 点数}` |
| `skills.interest` | Yes | Interest points allocation: `{"技能名": 点数}` |
| `caps` | No | Override skill caps, e.g. `{"occupation_skill_max": 75, "interest_skill_max": 60}`. Once written explicitly, `CAPS_ARE_HOUSE_RULE` is no longer reported |
| `credit` | No | Under the house rule "Credit Rating costs no skill points", set the value directly: an integer 0–99 that must fall within the occupation's credit range. If it is given, no skill points may be put into Credit Rating as well |
| `weapons` | No | Array of weapons |
| `items` | No | Array of carried-item strings |
| `assets` | No | Assets |
| `background` | No | The 10 background story fields + personal introduction |
| `companions` | No | Investigator companions |
| `rationale` | Recommended | `{"键": "依据"}` (key: basis), at least 3 entries. verify only warns, it does not error |
| `persona` | As applicable | Given when building a character based on the user themselves: `{"source": "persona.md", "confirmed": true}`. See below |

## basic

| Field | Description |
|---|---|
| `name` | Investigator name |
| `player` | Player name |
| `occupation` | Occupation name; must be in the occupation table (otherwise use `custom_occupation`) |
| `age` | Age, integer, 15–89 |
| `gender` | Gender |
| `residence` | Residence |
| `birthplace` | Birthplace |
| `era` | `1920s` or `modern`; determines whether modern-only skills (Electronics / Computer Use) can be used |

## characteristics

`str` `con` `siz` `dex` `app` `int` `pow` `edu`, all integers.

These 8 values must equal `roll.raw` plus the age adjustments:

- `edu` = `roll.fixed_after_age.edu` (already includes the fixed deduction for ages 15–19 and the Education improvement check)
- `app` = `roll.fixed_after_age.app` (already includes the fixed deduction)
- characteristics in the age band's `pool` = `roll.raw[a]` − `age_adjust.pool[a]`
- the rest = `roll.raw[a]`

verify checks them one by one; a mismatch reports `ATTR_NOT_FROM_ROLL`.

## How to fill in age_adjust.pool

`required.pool` in `roll.json` lists the characteristics that may be deducted for that age band, and `required.pool_delta` is the total deduction (a negative number). When filling in `age_adjust.pool`:

1. **Use positive numbers.** `{"str": 5}` means Strength minus 5, not −5. The engine subtracts from `roll.raw[a]` itself.
2. **The total must equal `-pool_delta`.** Ages 40–49 have a total deduction of 5, so the spread must total 5 (for example `{"str": 3, "con": 2, "dex": 0}`). If it does not balance, you get `AGE_POOL_MISMATCH`.
3. **Every characteristic in the pool must have a key**, and one assigned 0 must still be written out (`"dex": 0`). A missing key reports `AGE_POOL_INCOMPLETE`.
4. For an age band with no pool (20–39), give `{"pool": {}}`.

The fixed deductions for Education and Appearance (`edu_delta` / `app_delta`) are applied by the script and written into `roll.fixed_after_age`; do not deduct them again in the pool.

## skills

The keys are the **canonical skill names** (look them up with `coc.js skills`). The canonical skill names in the data tables are Chinese; the names shown here are the English display names from `data/i18n/en.json`, and the key written into `skills.*` must be the canonical Chinese name. A few easy pitfalls:

- Group bases cannot be invested in directly: `Science`, `Art/Craft`, `Language`, `Own Language`, `Survival`, `Fighting`, `Firearms`, `Drive` must be written as a concrete specialization, such as `Science (Chemistry)`, `Art/Craft (Photography)`, `Language (English)`, `Own Language (Chinese)`, `Survival (Forest)`, `Fighting (Brawl)`, `Firearms (Handgun)`, `Drive (Boat)`.
- Credit Rating points are written in `skills.occupation` and/or `skills.interest`, and the final value must fall within the occupation's credit range. It is not a member of the occupation skill list, but the rulebook allows occupation points to be put into it. **Under the house rule "Credit Rating costs no skill points", use the top-level `credit` to set the value directly instead**; the two cannot be used together (using both reports `CREDIT_BOTH`).
- `Cthulhu Mythos` cannot receive any points during character creation.
- `Dodge` has a base value of DEX/2 and `Own Language` has a base value of EDU; the engine computes them automatically, so there is no need to fill them in by hand.
- **Pick-one**: "Language (any)" or "(Charm or Fast Talk or Intimidate or Persuade)" in an occupation description is a pick-one group; at most `allowed` items in the same group may receive occupation points. The `pick_one` output of `coc.js job` already lists the candidates for each group; over-investing gets you an `OCC_PICK_ONE_OVER` warning (warning only, non-blocking — the occupation table flattens the candidates; when the Keeper allows multiple picks, say so in the delivery notes).

## weapons

```json
[{ "name": "左轮手枪", "skill": "射击(手枪)", "regular": 45, "hard": 22, "extreme": 9,
   "damage": "1d10", "range": "15 码", "attacks": "1(3)", "ammo": 6, "malf": 100 }]
```

`skill` must be in the skill table. `regular` / `hard` / `extreme` may be left blank and filled in by hand.

## assets

`{ "spending_level": "平均", "cash": "信用×2", "assets": "信用×50", "notes": "" }`

For how amounts are expressed see `credit_levels` in `data/rules.json`. That table is in US dollars; non-US settings need the Keeper to adjudicate by local prices.

## background

Corresponds to the 10 fields of the official character sheet:

| Field | Official sheet field |
|---|---|
| `appearance` | Appearance description |
| `trait` | Traits |
| `belief` | Ideology and beliefs |
| `scar` | Wounds and scars |
| `important_person` | Significant people |
| `phobia` | Phobias and manias |
| `important_place` | Meaningful locations |
| `books_magic` | Tomes, spells and Mythos artifacts |
| `treasure` | Treasured possessions |
| `third_contact` | Third kind of contact |
| `description` | Personal introduction (no matching field on the sheet; rendered as a separate section) |

## persona

Only appears when building a character based on the user themselves; records the source and confirmation status of the persona summary:

```json
"persona": { "source": "persona.md", "confirmed": true }
```

If `confirmed` is not `true`, `PERSONA_NOT_CONFIRMED` is reported (an error; render refuses to produce the card): the persona must be confirmed by the user before building the character. For the procedure and template see `references/persona.md`. Ordinary character creation that does not involve a persona should not write this field.

## companions

`[{ "char": "角色名", "player": "玩家名" }]`

## custom_occupation

When `basic.occupation` is not found in the occupation table, the engine uses `plan.custom_occupation` instead:

```json
"custom_occupation": {
  "name": "自创职业名",
  "formula": [[{"attr": "edu", "mult": 2}], [{"attr": "dex", "mult": 2}]],
  "formula_text": "教育×2 + 敏捷×2",
  "credit": [10, 40],
  "skills": ["侦查", "图书馆使用", "心理学"],
  "skill_description": "（可选）侦查，图书馆使用，心理学，(取悦 或 话术)"
}
```

The rulebook's three limits on custom occupations are each checked by the engine (values in `custom_occupation` of `data/rules.json`):

- Only one or two characteristics may serve as the point base → exceeding reports `CUSTOM_OCC_TOO_MANY_ATTRS`;
- At most eight exclusive occupation skills → exceeding reports `CUSTOM_OCC_TOO_MANY_SKILLS`;
- A credit range must be set → missing, or not two integers, reports `CUSTOM_OCC_SHAPE`.

A wrong field shape reports `CUSTOM_OCC_SHAPE` in all cases. A custom occupation always carries a `CUSTOM_OCCUPATION` warning: the rulebook requires Keeper approval for a custom occupation, so say so on delivery.

`skill_description` is optional: if given, the same pick-one check is run; if not, it is skipped (the `pick_one` is empty).
