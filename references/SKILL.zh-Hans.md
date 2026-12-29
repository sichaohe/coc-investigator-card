# COC 7e 调查员车卡（中文全文）

> 本文件是 `SKILL.md` 的中文全文。agent 实际加载的是仓库根的 `SKILL.md`（英文主文）；用户用中文交流时读这份。两份流程完全一致。

## 需要先问清的输入

以下几项都要**在掷骰之前**跟用户确认清楚。用户没给模组信息就先问，不要自己假定年代、背景与调性。

- **模组年代与背景**（模组公告、年代、地点、调性）。缺失就问：年代决定可用技能（1920s 没有电子学 / 计算机使用）和资产表述，背景决定人设与背景故事怎么写。
- **故事是否需要调查员动机**。不少模组要求每个调查员带着「为什么卷进来」的个人理由入场。先问这个模组要不要、要的话是用户自己给还是你来提。动机只在对话与交付说明里确认：**不进 `plan.json`，也不上卡**。
- **职业方向或人设线索**。用户没想法时先跑 `coc.js jobs` 列职业再让用户挑，不要替用户决定职业。
- **年龄**。缺失就问：年龄段决定属性扣点与教育增强次数。
- **姓名、性别、住所、出身**。缺失时按人设与模组背景作最小合理推断，并在交付时标明哪些是推断。
- **房规覆盖项**（技能上限、是否允许智力/体型低于 40、信用评级是投点还是直接定值）。用户没说就按默认走，并在卡片备注里写明。
- **是否照用户本人车卡**。是的话走第 0 步蒸馏人设；不是就直接从第 1 步开始。

## 语言

- `scripts/coc.js` 的每个子命令都支持 `--lang zh|en`（默认 `zh`）。用户用英文交流或要英文卡时加 `--lang en`。
- **中文名是规范键**。无论 `--lang` 传什么，`plan.json` 与数据文件里永远写中文技能名与职业名。`--lang en` 时查询输出会给出英文显示名与中文 `key`（几选一组还有 `candidate_keys` / `label_zh`）：写 plan 时用中文键。
- 你自己写的自由文本（姓名、背景、物品、武器）不会被翻译，按用户想要的卡片语言来写。
- 英文显示名来自 `data/i18n/en.json`（随仓库分发，GPL-3.0）。某个名称没有英文条目时保留中文名，CLI 会提示。

## 流程

上面的输入没确认完就不要进第 1 步。模组年代、背景、是否需要动机都还不清楚时，先问用户。

0. （仅当用户要照自己车卡）蒸馏人设，产出 `persona.md`，**等用户确认后才继续**。做法、禁区、时代转译与模板见 `references/persona.md`。
   memory 为主、聊天记录补充；姓名、年龄、背景故事结合时代背景与记录生成；人设与背景越有节目效果越好，但数值与规则部分必须严肃。
   用户没确认就掷骰等于白车一张——停在这里问。

1. 掷骰：`node scripts/roll.js --age <N> --out roll.json --pretty`
   骰点必须来自脚本。模型自己在对话里报的骰点是编的，而编出来的属性会让整张卡失去意义。
   脚本不会替你分配年龄段的「合计扣点」，只报告要求——规则书把这一项交给玩家决定怎么摊。

2. 查职业：`node scripts/coc.js job <职业名>`；不确定有哪些职业时先 `coc.js jobs [--era 1920s|modern]`。
   点数公式、本职技能、信用区间都来自数据文件，凭记忆写会出错。
   输出里的 `pick_one` 是职业说明中的「任一 / 几选一」结构（如「外语(任一)」「(取悦 或 话术 或 恐吓 或 说服)」）：同一组至多投 `allowed` 项职业点。`occupation_skills` 是平铺展开的全集，不带这个约束，别照着它一路投下去。

3. 查技能基础值：`node scripts/coc.js skills --era <era>`。
   最终值 = 基础值 + 投入点数，算预算前必须知道基础值。组基（科学、艺术/手艺、语言、母语、生存、格斗、射击、驾驶）不可直接投点，必须落到具体专精。

4. 分配年龄扣点：若 `roll.json` 的 `required.pool` 非空，把 `pool_delta` 摊到 pool 各属性，写进 `plan.age_adjust.pool`。
   填法三条：**填正数**（`"str": 5` = 力量减 5）；**合计必须等于 `-pool_delta`**；**池里每个属性都要有键**，分到 0 也写 `"dex": 0`。缺键报 `AGE_POOL_INCOMPLETE`，摊不平报 `AGE_POOL_MISMATCH`。
   教育与外貌的固定扣点已由脚本写进 `roll.fixed_after_age`，不要在 pool 里重复扣。

5. 写 `plan.json`（字段见 `references/plan-schema.md`），把 `roll.json` 整个塞进 `plan.roll`。
   verify 靠 roll 记录反查属性有没有被手改，没有 roll 记录只能给警告。

6. 校验：`node scripts/coc.js verify plan.json`，修到 `valid: true`。
   职业点只能投本职技能、点数不超预算、技能不超上限、信用评级在区间内、克苏鲁神话不可投点、时代与技能匹配——这些都由引擎判定，不要靠模型自觉。

7. 渲染：`node scripts/coc.js render plan.json -o <名字>_card.html`；需要手抄到官方卡时再跑 `coc.js sheet plan.json -o <名字>_抄卡清单.md`（不给 `-o` 就打到 stdout）。
   render 内部会再校验一次，不通过就拒绝出卡。

8. 交付时说明：掷骰来源（真随机还是 seed）、职业点与兴趣点用量、每条 warning 怎么处理、**选中的本职技能清单**（几选一组里各选了哪一项，供守密人核对）、以及至少 3 个数值选择的依据。

## 产出约定

- `persona.md`（仅照用户本人车卡时）：一页人设摘要，含来源清单与待确认项，用户确认后才掷骰。
- `plan.json`：完整角色数据，可复现、可再校验。
- `<名字>_card.html`：A4 双面可打印卡，浏览器打开后直接打印。
- 抄卡清单（Markdown）：按官方角色卡栏目顺序排列，供手抄到官方卡。
- 交付说明：掷骰来源、点数用量、warnings 处理、关键数值依据。

## 失败处理

- `ATTR_NOT_FROM_ROLL` / `LUCK_NOT_FROM_ROLL`：属性被改过。回到 `roll.json` 重填，不要反过来改 roll 记录去迁就属性。
- `PRO_SKILL_NOT_OCCUPATION`：职业点数投到了非本职技能。改投本职技能，或换职业。
- `SKILL_NEEDS_FIELD`：投到了未指定专精的组基。改成具体专精，例如 `科学(化学)`。
- `SKILL_ERA`：时代与技能不匹配。1920s 不能用电子学 / 计算机使用。
- `PRO_POINTS_OVER` / `INT_POINTS_OVER`：超预算。重新分配，或换一个点数公式更宽的职业。
- `OCC_PICK_ONE_OVER`：同一「任一 / 几选一」组投了多项职业点。退回 `coc.js job` 的 `pick_one`，每组只留 `allowed` 项，其余改投兴趣点或别的本职技能。
- `CUSTOM_OCCUPATION`：用了自创职业，规则书要求守密人同意，交付时必须说明。
- `CAPS_ARE_HOUSE_RULE`：技能上限是房规。守密人认可就照用，在 `plan.caps` 里显式写一次即可不再提示。
- `CREDIT_DIRECT_VALUE`：信用评级走了「直接定值」房规（`plan.credit`），交付时向守密人说明。
- `CREDIT_BOTH` / `CREDIT_INVALID`：`plan.credit` 与给「信用评级」投点二选一；定值必须是 0–99 的整数。
- `PERSONA_NOT_CONFIRMED`：`plan.persona` 记了人设来源但没记确认。人设必须先经用户确认再车卡，回第 0 步补确认，别硬出卡。
- 职业表里没有想要的职业：在 plan 里用 `custom_occupation` 自带 formula / credit / skills，并在交付时说明这是自创职业、需守密人同意。
- 年龄超出 15–89：规则书要求交守密人裁定，不要自己套用最近年龄段。
- 数据文件与用户的规则书或房规冲突：改 `data/*.json`，不要改脚本。来源与已知分歧见 `references/data-provenance.md`。

## 示例

Input: 「1923 年瑞士，模组是雪山修道院，我要一个来查失踪案的私家侦探，34 岁」

Output: `roll.js` 掷出属性 → 选私家侦探（教育×2 + 敏捷×2）→ 职业点投侦查 / 图书馆使用 / 心理学 / 法律 / 射击(手枪) / 信用评级，兴趣点投聆听 / 潜行 / 闪避 → verify 通过 → `card.html` + 抄卡清单，附 3 条以上数值依据。

Input: 「照我本人车一张，就用这个雪山模组」

Output: 先读 memory 与聊天记录 → 时代转译出 1923 年成立的身份 → 写 `persona.md`（含来源清单与待确认项）→ **停下来等用户确认** → 确认后掷骰、选职业、分配点数 → verify 通过 → `card.html` + 抄卡清单，交付说明里标明哪些字段来自记录、哪些是推断。

## 规则数据与许可证

数据来源、已修正的错值、已知来源分歧、许可证限制见 `references/data-provenance.md`。构建出的数据文件派生自 GPL-3.0 的上游仓库，只适合自用，不要原样发布；`data/i18n/en.json`（英文显示名）随仓库分发，按 GPL-3.0 处理。

## Windows (win32) 平台说明

脚本是纯 Node.js、无第三方依赖，PowerShell 下同样可跑，注意路径分隔符：

```powershell
node scripts\roll.js --age 34 --out roll.json --pretty
node scripts\coc.js verify plan.json
node scripts\coc.js render plan.json -o card.html
node scripts\coc.js sheet plan.json --lang en -o checklist.md
```
