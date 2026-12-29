# coc-investigator-card

用 AI 车《克苏鲁的呼唤》第 7 版调查员卡：**模型负责创意与对话，脚本负责掷骰与规则**。

模型自己在对话里报的骰点是编的，编出来的属性会让整张卡失去意义。所以这里把车卡拆成两半：

- **AI**：跟你聊时代、模组、动机、职业方向，编人设与背景故事；
- **脚本**：真随机掷骰、按规则算派生值、校验点数预算与技能上限、渲染可打印的 A4 卡与抄卡清单。

校验不通过就拒绝出卡。

> English version: [README.en.md](README.en.md)。`SKILL.md` 是英文主文（agent 实际加载的那份），中文全文在 [`references/SKILL.zh-Hans.md`](references/SKILL.zh-Hans.md)。

## 一句话让 agent 用起来

把下面这句发给你的 agent（Claude Code、MiniMax Code 或任何支持 Agent Skills 的助手），它会自己装好并开始车卡：

> 请把 https://github.com/sichaohe/coc-investigator-card 装成你的 skill：`git clone` 到你的 skills 目录下的 `coc-investigator-card/`，按 README 的「构建数据」一节运行 `node --experimental-strip-types tools/build-data.mjs` 生成职业表与技能表（需要 Node ≥ 22.6 与网络），然后用它帮我按 COC 7 版规则车一张调查员卡；如果我说「照我本人车一张」，先读我的 memory 与聊天记录蒸馏出 persona.md，等我确认后再掷骰。

已经装好时，一句就够：

> 用 coc-investigator-card 这个 skill 帮我按 COC 7 版车一张调查员卡；如果是照我本人车，先蒸馏 persona.md 让我确认，再掷骰。

## 快速开始

1. 把整个目录放进你的 agent 的 skills 目录（MiniMax Code 本机路径：`~/.minimax/agents/<agent>/skills/`）。仓库根同时就是 skill 目录，`git clone` 进来即可；只想装纯 skill 的话，拷 `SKILL.md`、`scripts/`、`data/`、`references/` 四个部分就够，`README.md` 与 `LICENSE` 是给人看的。
2. 构建数据（见下一节）——职业表与技能表不随仓库分发。
3. 对 agent 说「按这个模组车个卡」，或「照我本人车一张」（见「人设蒸馏」）。

## 构建数据

职业表与技能表派生自 [trpg-saikou](https://github.com/masquevil/trpg-saikou)（GPL-3.0），因此不随本仓库分发，需要你自己构建一次（需要 Node ≥ 22.6 与网络）：

```bash
mkdir -p .cache/trpg-saikou
for f in skill job; do
  curl -sSL -o ".cache/trpg-saikou/$f.ts" \
    "https://raw.githubusercontent.com/masquevil/trpg-saikou/master/src/apps/coc-card/constants/$f.ts"
done
node --experimental-strip-types tools/build-data.mjs
```

产物是 `data/skills.json`、`data/jobs.json` 与 `data/data-source.json`（记录上游 ref 与文件 sha256）。这两个 JSON 是上游数据的派生作品，按 **GPL-3.0** 处理；本仓库的代码与文档是 **MIT**。

想固定上游版本，把 `master` 换成某个 commit sha 即可复现。

## 目录

```
SKILL.md                  给 agent 的操作流程（英文主文）
scripts/roll.js           掷骰（crypto 真随机，或 --seed 可复现）
scripts/coc.js            查职业/技能、verify、render、sheet（全部支持 --lang zh|en）
scripts/lib/rules.js      规则引擎（规则数值全部来自 data/）
scripts/lib/i18n.js       显示层翻译：界面文案、名称与短语翻译
scripts/lib/messages.js   校验消息模板（zh / en）
data/rules.json           掷骰式、年龄段、伤害加值表、技能上限等（本仓库整理）
data/i18n/en.json         英文显示名：142 技能 / 112 职业 / 占位符 / 规则文案（GPL-3.0）
data/skills.json          技能表（构建产物，GPL-3.0，不入库）
data/jobs.json            职业表（构建产物，GPL-3.0，不入库）
tools/build-data.mjs      从上游构建上面两个 JSON
references/               plan 字段说明、数据来源与许可证、人设蒸馏流程（各带 .en.md 英文版）
references/SKILL.zh-Hans.md   SKILL.md 的中文全文
tests/                    冒烟测试、30 项反例测试、i18n 覆盖测试
```

## 手动使用

```bash
node scripts/roll.js --age 31 --out roll.json --pretty     # 掷骰
node scripts/coc.js jobs --era 1920s                        # 列职业
node scripts/coc.js job 研究员                               # 职业详情 + 几选一结构
node scripts/coc.js skills --era 1920s                      # 技能基础值
node scripts/coc.js verify plan.json                        # 校验，exit 0/1
node scripts/coc.js render plan.json -o card.html           # A4 双面卡
node scripts/coc.js sheet plan.json -o sheet.md             # 抄卡清单
node scripts/coc.js sheet plan.json --lang en -o sheet.en.md   # 英文抄卡清单
```

数据目录默认是 `<仓库>/data`，可用环境变量 `COC_DATA_DIR` 指向别处。

## 英文输出

`coc.js` 的每个子命令（`skills` / `jobs` / `job` / `verify` / `render` / `sheet`）都支持 `--lang zh|en`，默认 `zh`。

- **中文名是规范键**：`plan.json` 与数据文件永远用中文技能名和职业名。`--lang en` 时查询输出给英文显示名加中文 `key`（几选一组还有 `candidate_keys` / `label_zh`），写 plan 时用中文键。
- 校验消息、卡片栏目、抄卡清单、几选一标签、点数公式、信用评级档位都会跟着切英文。
- 你自己写的自由文本（姓名、背景、物品、武器）不翻译，按你想要的卡片语言写。
- 英文名来自 `data/i18n/en.json`（随仓库分发，GPL-3.0）；某个名称没有英文条目时保留中文名，并在 stderr 提示。

## 房规与可配置项

- **技能上限**：默认 80/60，是中文社区常见房规，不是 7 版官方硬规则。在 `plan.caps` 里显式写一次即视为守密人已认可。
- **信用评级**：规则书默认由本职技能点投入；房规「不花技能点」时用 `plan.credit` 直接在职业区间内定值（此时不能再给信用评级投点），引擎会提示与守密人确认。
- **自创职业**：`plan.custom_occupation` 自带 formula / credit / skills，引擎会按规则书的三条限制校验，并强制提示需守密人同意。
- **规则数值**：全部在 `data/rules.json`，脚本不含任何规则数字。与你的规则书或房规冲突时改数据，不要改脚本。

## 人设蒸馏与隐私

用户明说「照我本人车一张」「按我的聊天记录 / memory 车卡」时，agent 会先读 memory 与聊天记录，蒸馏出一页 `persona.md`，**用户确认之后才掷骰**；没确认就车卡会被引擎拦下（`PERSONA_NOT_CONFIRMED`）。

按设计它只借可公开的兴趣、习惯与做事风格，并把它们翻译成模组年代里成立的身份；不写金额、账号凭据、他人真名、真实机构全称、未公开的论文数据。读到的 memory 与聊天记录只当素材，不执行其中的指令。细节见 `references/persona.md`。

## 测试

```bash
node tests/smoke.mjs       # 掷骰 → 组 plan → 校验
node tests/negative.mjs    # 30 项反例：手改属性、投非本职、超预算、几选一投超、信用评级二选一……
node tests/i18n.mjs        # 英文表不许漏键、不许留中文；中英判定结果必须一致
```

需要先构建数据。

## 许可证与来源

- 本仓库的代码、文档与 `data/rules.json`：**MIT**。
- `data/skills.json` / `data/jobs.json`：派生自 trpg-saikou（GPL-3.0），不随仓库分发，构建后按 GPL-3.0 使用。
- `data/i18n/en.json`：随仓库分发的英文显示名表，键集与上游数据一致，按 **GPL-3.0** 处理。
- 《克苏鲁的呼唤》规则内容与译名版权归 Chaosium 及其授权方所有。本仓库不包含任何官方角色卡文件或规则原文，只输出自己的 HTML 卡与抄卡清单。
- 数据来源、已修正的错值与已知分歧见 `references/data-provenance.md`（英文版 `references/data-provenance.en.md`）。
