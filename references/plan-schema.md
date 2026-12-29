# plan.json 字段说明

`verify` / `render` / `sheet` 都读这个文件。字段名固定，拼错会被 verify 报出来。

## 顶层

| 字段 | 必填 | 说明 |
|---|---|---|
| `basic` | 是 | 基本资料，见下 |
| `characteristics` | 是 | 8 项属性，取自 `roll.json` + 年龄调整 |
| `luck` | 是 | 幸运，取自 `roll.json` |
| `roll` | 是 | `scripts/roll.js` 的完整输出，原样塞进来。verify 靠它反查属性有没有被手改 |
| `age_adjust` | 视年龄 | `{"pool": {"str": 3, "con": 2}}`，把年龄段「合计扣点」摊到各属性。填法见下 |
| `formula_choice` | 视职业 | 数组，每项对应职业点数公式里的一个「几选一」组，填选中的属性名，顺序与 `coc.js job` 输出的 `formula` 一致 |
| `skills.occupation` | 是 | 职业点数分配：`{"技能名": 点数}` |
| `skills.interest` | 是 | 兴趣点数分配：`{"技能名": 点数}` |
| `caps` | 否 | 覆盖技能上限，如 `{"occupation_skill_max": 75, "interest_skill_max": 60}`。显式写了就不再提示 `CAPS_ARE_HOUSE_RULE` |
| `credit` | 否 | 房规「信用评级不花技能点」时直接定值：0–99 的整数，须落在职业信用区间内。给了它就不能再给「信用评级」投技能点 |
| `weapons` | 否 | 武器数组 |
| `items` | 否 | 随身物品字符串数组 |
| `assets` | 否 | 资产 |
| `background` | 否 | 背景故事 10 栏 + 个人介绍 |
| `companions` | 否 | 调查员同伴 |
| `rationale` | 建议 | `{"键": "依据"}`，至少 3 条。verify 只警告不报错 |
| `persona` | 视情况 | 照用户本人车卡时给：`{"source": "persona.md", "confirmed": true}`。见下 |

## basic

| 字段 | 说明 |
|---|---|
| `name` | 调查员姓名 |
| `player` | 玩家名 |
| `occupation` | 职业名，必须在职业表里（否则用 `custom_occupation`） |
| `age` | 年龄，整数，15–89 |
| `gender` | 性别 |
| `residence` | 住所 |
| `birthplace` | 出身 |
| `era` | `1920s` 或 `modern`，影响现代专有技能（电子学 / 计算机使用）能否使用 |

## characteristics

`str` `con` `siz` `dex` `app` `int` `pow` `edu`，全部是整数。

这 8 个值必须等于 `roll.raw` 加上年龄调整：

- `edu` = `roll.fixed_after_age.edu`（已含 15–19 岁的固定扣点与教育增强检定）
- `app` = `roll.fixed_after_age.app`（已含固定扣点）
- 落在年龄段 `pool` 里的属性 = `roll.raw[a]` − `age_adjust.pool[a]`
- 其余 = `roll.raw[a]`

verify 会逐项核对，对不上就报 `ATTR_NOT_FROM_ROLL`。

## age_adjust.pool 怎么填

`roll.json` 的 `required.pool` 列出该年龄段可扣的属性，`required.pool_delta` 是合计扣点（负数）。填 `age_adjust.pool` 时：

1. **填正数**。`{"str": 5}` 表示力量减 5，不是 −5。引擎自己从 `roll.raw[a]` 里减。
2. **合计必须等于 `-pool_delta`**。40–49 岁合计减 5，就只能摊出合计 5（例如 `{"str": 3, "con": 2, "dex": 0}`）。摊不平报 `AGE_POOL_MISMATCH`。
3. **池里每个属性都必须有键**，分到 0 也要写出来（`"dex": 0`）。缺键报 `AGE_POOL_INCOMPLETE`。
4. 年龄段没有池（20–39 岁）时给 `{"pool": {}}`。

教育与外貌的固定扣点（`edu_delta` / `app_delta`）由脚本处理完写进 `roll.fixed_after_age`，不要在 pool 里重复扣。

## skills

键是**规范技能名**（用 `coc.js skills` 查），而且永远是**中文名**：`--lang en` 只换输出里的显示名（来自 `data/i18n/en.json`），引擎校验跑的仍是中文键，plan 里写英文名会报 `SKILL_UNKNOWN`。几个容易踩的点：

- 组基不可直接投点：`科学` `艺术/手艺` `语言` `母语` `生存` `格斗` `射击` `驾驶` 必须写成具体专精，如 `科学(化学)` `艺术/手艺(摄影)` `语言(英语)` `母语(汉语)` `生存(森林)` `格斗(斗殴)` `射击(手枪)` `驾驶(船)`。
- `信用评级` 的点数写在 `skills.occupation` 和/或 `skills.interest` 里，最终值必须落在职业的信用区间内。它不是职业技能清单的一员，但规则书允许本职技能点投给它。**房规「信用评级不花技能点」时改用顶层 `credit` 直接定值**，两者不能同时用（同时用报 `CREDIT_BOTH`）。
- `克苏鲁神话` 建卡时不可投任何点数。
- `闪避` 基础值是 DEX/2，`母语` 基础值是 EDU，引擎自动算，不用手填。
- **几选一**：职业说明里的「外语(任一)」「(取悦 或 话术 或 恐吓 或 说服)」是几选一，同一组至多投 `allowed` 项职业点。`coc.js job` 输出的 `pick_one` 已把每组的候选列出来；投超会得到 `OCC_PICK_ONE_OVER` 警告（只警告，不阻断——职业表把候选平铺了，守密人允许多选时在交付说明里写明）。

## weapons

```json
[{ "name": "左轮手枪", "skill": "射击(手枪)", "regular": 45, "hard": 22, "extreme": 9,
   "damage": "1d10", "range": "15 码", "attacks": "1(3)", "ammo": 6, "malf": 100 }]
```

`skill` 必须在技能表里。`regular` / `hard` / `extreme` 可留空由人工填。

## assets

`{ "spending_level": "平均", "cash": "信用×2", "assets": "信用×50", "notes": "" }`

金额表述见 `data/rules.json` 的 `credit_levels`。该表单位是美元；非美国背景需守密人按当地物价裁定。

## background

对应官方角色卡的 10 个栏目：

| 字段 | 官方卡栏目 |
|---|---|
| `appearance` | 形象描述 |
| `trait` | 特质 |
| `belief` | 思想与信念 |
| `scar` | 创伤和疤痕 |
| `important_person` | 重要之人 |
| `phobia` | 恐惧症和躁狂症 |
| `important_place` | 意义非凡之地 |
| `books_magic` | 典籍、法术和神话遗物 |
| `treasure` | 宝贵之物 |
| `third_contact` | 第三类接触 |
| `description` | 个人介绍（卡上无对应栏，渲染时单独一节） |

## persona

只在「照用户本人车卡」时出现，记录人设摘要的来源与确认状态：

```json
"persona": { "source": "persona.md", "confirmed": true }
```

`confirmed` 不为 `true` 时报 `PERSONA_NOT_CONFIRMED`（错误，render 会拒绝出卡）：人设必须先经用户确认再车卡。流程与模板见 `references/persona.md`。不涉及人设的普通车卡不要写这个字段。

## companions

`[{ "char": "角色名", "player": "玩家名" }]`

## custom_occupation

`basic.occupation` 在职业表里找不到时，引擎改用 `plan.custom_occupation`：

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

规则书对自创职业的三条限制，引擎会逐条校验（数值在 `data/rules.json` 的 `custom_occupation`）：

- 只能选一到两个属性作为点数基准 → 超出报 `CUSTOM_OCC_TOO_MANY_ATTRS`；
- 专属职业技能至多八项 → 超出报 `CUSTOM_OCC_TOO_MANY_SKILLS`；
- 必须定出信用范围 → 缺失或不是两个整数报 `CUSTOM_OCC_SHAPE`。

字段形状不对统一报 `CUSTOM_OCC_SHAPE`。自创职业必定带一条 `CUSTOM_OCCUPATION` 警告：规则书要求自创职业须经守密人同意，交付时要说明。

`skill_description` 可选：给了就同样做几选一检查，不给就跳过（`pick_one` 为空）。
