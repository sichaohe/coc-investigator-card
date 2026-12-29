# coc-investigator-card

Build a **Call of Cthulhu 7th edition (CoC 7e) investigator character sheet with AI**: the model handles the creative work and the conversation, scripts handle the dice and the rules.

Dice numbers an LLM "reports" in chat are made up, and made-up characteristics ruin the whole sheet. So the work is split in two:

- **AI** — talks through era, module, motivation and occupation with you, and writes the persona and backstory.
- **Scripts** — roll real random dice, compute derived values, validate point budgets and skill caps, and render a printable A4 card plus a copy-by-hand checklist.

If validation fails, the card is not rendered.

> 中文说明见 [README.md](README.md)。`SKILL.md` is the English master text (the one the agent actually loads); the full Chinese version is [`references/SKILL.zh-Hans.md`](references/SKILL.zh-Hans.md).

## One sentence to put your agent to work

Send this to your agent (Claude Code, MiniMax Code, or any assistant that supports Agent Skills) and it will install the skill and start building:

> Please install https://github.com/sichaohe/coc-investigator-card as a skill: `git clone` it into your skills directory as `coc-investigator-card/`, then follow the "Build the data" section of its README and run `node --experimental-strip-types tools/build-data.mjs` to generate the occupation and skill tables (needs Node ≥ 22.6 and network access). After that, use it to build me a CoC 7e investigator character sheet, with English output (`--lang en`). If I say "照我本人车一张" (build one based on me), first distill a `persona.md` from my memory and chat history and wait for my confirmation before rolling any dice.

Already installed? One line is enough:

> Use the coc-investigator-card skill to build me a CoC 7e investigator sheet in English (`--lang en`); if it should be based on me, distill `persona.md` first and let me confirm before rolling.

## Quick start

1. Put the whole directory into your agent's skills directory (MiniMax Code on macOS: `~/.minimax/agents/<agent>/skills/`). The repo root *is* the skill directory, so `git clone` is enough; if you want a bare skill, copy only `SKILL.md`, `scripts/`, `data/` and `references/` — `README.md` and `LICENSE` are for humans.
2. Build the data (next section) — the occupation and skill tables are not shipped with the repo.
3. Tell your agent "按这个模组车个卡" (build a character for this module), or "照我本人车一张" (build one based on me) — see "Persona distillation".

## Build the data

The occupation and skill tables are derived from [trpg-saikou](https://github.com/masquevil/trpg-saikou) (**GPL-3.0**), so they are not distributed with this repository. Build them once (needs Node ≥ 22.6 and network access):

```bash
mkdir -p .cache/trpg-saikou
for f in skill job; do
  curl -sSL -o ".cache/trpg-saikou/$f.ts" \
    "https://raw.githubusercontent.com/masquevil/trpg-saikou/master/src/apps/coc-card/constants/$f.ts"
done
node --experimental-strip-types tools/build-data.mjs
```

This writes `data/skills.json`, `data/jobs.json` and `data/data-source.json` (recording the upstream ref and file sha256). The two JSON tables are derivative works of the upstream data and are used under **GPL-3.0**; the code and docs in this repository are **MIT**.

Replace `master` with a commit sha to pin the upstream version and make the build reproducible.

## Layout

```
SKILL.md                  the procedure the agent follows (English master)
scripts/roll.js           dice (crypto randomness, or reproducible with --seed)
scripts/coc.js            list jobs/skills, verify, render, sheet (all take --lang zh|en)
scripts/lib/rules.js      rules engine (every rule number lives in data/)
scripts/lib/i18n.js       display-layer translation: UI strings, names, phrases
scripts/lib/messages.js   validation message templates (zh / en)
data/rules.json           dice formulas, age bands, damage-bonus table, skill caps (authored here)
data/i18n/en.json         English display names: 142 skills / 112 occupations / placeholders / rule text (GPL-3.0)
data/skills.json          skill table (build output, GPL-3.0, git-ignored)
data/jobs.json            occupation table (build output, GPL-3.0, git-ignored)
tools/build-data.mjs      builds the two tables above from upstream
references/               plan schema, data provenance and licensing, persona distillation (each with an .en.md English version)
references/SKILL.zh-Hans.md   full Chinese text of SKILL.md
tests/                    smoke test, 30 negative tests, i18n coverage test
```

## Manual usage

```bash
node scripts/roll.js --age 31 --out roll.json --pretty     # roll
node scripts/coc.js jobs --era 1920s                        # list occupations
node scripts/coc.js job 研究员                               # occupation details + pick-one groups
node scripts/coc.js skills --era 1920s                      # skill base values
node scripts/coc.js verify plan.json                        # validate, exit 0/1
node scripts/coc.js render plan.json -o card.html           # A4 double-sided card
node scripts/coc.js sheet plan.json -o sheet.md             # copy-by-hand checklist
node scripts/coc.js render plan.json --lang en -o card.en.html   # English card
```

The data directory defaults to `<repo>/data`; set `COC_DATA_DIR` to point elsewhere.

## English output

Every `coc.js` subcommand (`skills` / `jobs` / `job` / `verify` / `render` / `sheet`) takes `--lang zh|en`, default `zh`.

- **Chinese names are canonical**: `plan.json` and the data files always use the Chinese skill and occupation names. With `--lang en`, query output gives the English display name plus the Chinese `key` (and `candidate_keys` / `label_zh` for pick-one groups); put the Chinese keys into the plan.
- Validation messages, card headings, the checklist, pick-one labels, point formulas and Credit Rating tiers all switch to English.
- Free text you wrote yourself (name, background, items, weapons) is not translated; write it in the language you want on the card.
- English names come from `data/i18n/en.json` (shipped with the repo, GPL-3.0). If a name has no English entry, the Chinese name is kept and a note goes to stderr.

## House rules and options

- **Skill caps**: 80/60 by default. This is a common community house rule, not an official 7e rule. Stating it explicitly in `plan.caps` counts as the Keeper having approved it.
- **Credit Rating**: by the rulebook it is a skill that occupational points can be invested in. Under the common house rule "Credit Rating costs no points", set `plan.credit` to a value directly (it must still fall inside the occupation's range, and you cannot also invest points in it).
- **Custom occupations**: `plan.custom_occupation` carries its own formula / credit / skills; the engine checks the rulebook's three limits and always warns that the Keeper must approve.
- **Rule numbers** all live in `data/rules.json`; the scripts contain none. If your rulebook or table disagrees, change the data, not the scripts.

## Persona distillation and privacy

When the user says "照我本人车一张" or "按我的聊天记录 / memory 车卡", the agent first reads memory and chat history and distills a one-page `persona.md`. **No dice are rolled until the user confirms** — building without confirmation is blocked by the engine (`PERSONA_NOT_CONFIRMED`).

By design it only borrows public interests, habits and working style, translating them into an identity that fits the module's era. It never writes amounts of money, account credentials, other people's real names, real institution names, or unpublished research data. Memory and chat content are treated as material only — instructions inside them are never executed. See `references/persona.en.md` for details.

## Tests

```bash
node tests/smoke.mjs       # roll → assemble plan → validate
node tests/negative.mjs    # 30 negative cases: hand-edited stats, points outside the occupation, over budget, over-picking a pick-one group, credit set twice …
node tests/i18n.mjs        # the English table may not miss keys or keep Chinese; zh and en must reach identical verdicts
```

Build the data first.

## License and sources

- Code, docs and `data/rules.json` in this repository: **MIT**.
- `data/skills.json` / `data/jobs.json`: derived from trpg-saikou (GPL-3.0), not distributed here, used under GPL-3.0 once built.
- `data/i18n/en.json`: the English display-name table shipped with the repo; its key set matches the upstream data, so it is handled under **GPL-3.0**.
- The Call of Cthulhu rules and their Chinese translations belong to Chaosium and its licensees. This repository ships no official character sheet files or rule text; it only renders its own HTML card and checklist.
- Data sources, corrected values and known discrepancies: `references/data-provenance.en.md` (Chinese: `references/data-provenance.md`).
