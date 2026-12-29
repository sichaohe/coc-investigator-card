// 校验消息模板：按 code 取文案，zh / en 两套。
// 规则数值一律由调用方以参数传入，本文件不含任何规则数字。
// 参数里的技能 / 职业名由调用方先过 i18n 的显示层翻译，模板只负责排版。
export const MESSAGES = {
  // ---- 职业 ----
  OCCUPATION_UNKNOWN: {
    zh: '职业表里没有「{occupation}」。用 coc.js jobs 看可选职业，或在 plan 里给 custom_occupation（需自带 formula / credit / skills）。',
    en: 'No occupation named "{occupation}" in the occupation table. Run `coc.js jobs` to see the available occupations, or supply custom_occupation in the plan (it must carry formula / credit / skills).',
  },
  CUSTOM_OCC_SHAPE_FORMULA: {
    zh: 'custom_occupation.formula 必须是数组，每项是一组「几选一」，如 [[{"attr":"edu","mult":2}]]。',
    en: 'custom_occupation.formula must be an array in which each item is one "pick one of" group, e.g. [[{"attr":"edu","mult":2}]].',
  },
  CUSTOM_OCC_SHAPE_ATTRS: {
    zh: 'formula 里的属性名无效：{bad}。',
    en: 'Invalid characteristic name(s) in formula: {bad}.',
  },
  CUSTOM_OCC_TOO_MANY_ATTRS: {
    zh: '自创职业至多选 {max} 个属性作点数基准，当前用了 {used} 个。',
    en: 'A custom occupation may use at most {max} characteristics as point bases; this one uses {used}.',
  },
  CUSTOM_OCC_SHAPE_SKILLS: {
    zh: 'custom_occupation.skills 必须是非空数组。',
    en: 'custom_occupation.skills must be a non-empty array.',
  },
  CUSTOM_OCC_TOO_MANY_SKILLS: {
    zh: '自创职业的专属技能至多 {max} 项，当前 {used} 项。',
    en: 'A custom occupation may list at most {max} occupation skills; this one lists {used}.',
  },
  CUSTOM_OCC_SHAPE_CREDIT: {
    zh: 'custom_occupation.credit 必须是 [下限, 上限] 两个整数。',
    en: 'custom_occupation.credit must be two integers, [min, max].',
  },
  CUSTOM_OCCUPATION: {
    zh: '「{occupation}」是自创职业，不在职业表里；规则书要求自创职业须经守密人同意，交付时要说明。',
    en: '"{occupation}" is a custom occupation and is not in the occupation table; the rulebook requires Keeper approval for custom occupations, so say so when you hand the character over.',
  },
  // ---- 年龄 / 属性 / 幸运 ----
  AGE_INVALID: {
    zh: '年龄必须是整数。',
    en: 'Age must be an integer.',
  },
  AGE_OUT_OF_RANGE: {
    zh: '年龄 {age} 超出规则书支持的 {min}–{max}；超出需守密人另行裁定。',
    en: 'Age {age} is outside the {min}–{max} range the rulebook supports; anything else needs a Keeper ruling.',
  },
  ATTR_INVALID: {
    zh: '{attr} 必须是整数，当前 {value}。',
    en: '{attr} must be an integer, got {value}.',
  },
  ATTR_RANGE: {
    zh: '{attr}={value} 超出 1–99。',
    en: '{attr}={value} is outside 1–99.',
  },
  INT_LOW: {
    zh: '智力 {value} 低于 40；规则书要求智力与体型不低于 40，除非守密人允许。',
    en: 'INT {value} is below 40; the rulebook requires INT and SIZ of at least 40 unless the Keeper allows otherwise.',
  },
  SIZ_LOW: {
    zh: '体型 {value} 低于 40；规则书要求智力与体型不低于 40，除非守密人允许。',
    en: 'SIZ {value} is below 40; the rulebook requires INT and SIZ of at least 40 unless the Keeper allows otherwise.',
  },
  LUCK_RANGE: {
    zh: '幸运 {luck} 超出 3D6×5 的 15–90。',
    en: 'Luck {luck} is outside the 15–90 range of 3D6×5.',
  },
  AGE_POOL_MISMATCH: {
    zh: '年龄 {age} 需从 {pool} 合计减 {need} 点，plan.age_adjust.pool 合计为 {sum}。',
    en: 'Age {age} requires removing {need} points in total from {pool}; plan.age_adjust.pool currently sums to {sum}.',
  },
  AGE_POOL_INCOMPLETE: {
    zh: 'age_adjust.pool 缺少 {attr} 的分配。',
    en: 'age_adjust.pool is missing an allocation for {attr}.',
  },
  ATTR_NOT_FROM_ROLL: {
    zh: '{attr}={value} 与掷骰结果推算的 {expect} 不符（原始 {raw}）。属性只能来自掷骰 + 年龄调整，不能手工改写。',
    en: '{attr}={value} does not match the {expect} derived from the roll (raw {raw}). Characteristics may only come from the roll plus age adjustments; never edit them by hand.',
  },
  LUCK_NOT_FROM_ROLL: {
    zh: '幸运 {luck} 与掷骰结果 {rollLuck} 不符。',
    en: 'Luck {luck} does not match the rolled {rollLuck}.',
  },
  NO_ROLL_RECORD: {
    zh: 'plan 里没有 roll 记录，无法校验属性是否来自真实掷骰。建卡应先跑 scripts/roll.js 并把输出写进 plan.roll。',
    en: 'The plan has no roll record, so the engine cannot check whether the characteristics came from a real roll. Run scripts/roll.js first and put its output into plan.roll.',
  },
  // ---- 技能 ----
  SKILL_UNKNOWN: {
    zh: '技能表里没有「{name}」。',
    en: 'No skill named "{name}" in the skill table.',
  },
  POINTS_INVALID: {
    zh: '点数必须是正整数，当前 {pts}。',
    en: 'Points must be a positive integer, got {pts}.',
  },
  SKILL_NEEDS_FIELD: {
    zh: '「{name}」是未指定专精的组基，必须投到具体专精（如 {example}）。',
    en: '"{name}" is a group base with no specialization; points must go to a specific field (e.g. {example}).',
  },
  SKILL_NEEDS_FIELD_INT: {
    zh: '「{name}」是未指定专精的组基，必须投到具体专精。',
    en: '"{name}" is a group base with no specialization; points must go to a specific field.',
  },
  MYTHOS_FORBIDDEN: {
    zh: '克苏鲁神话不得在建卡时投入点数。',
    en: 'Cthulhu Mythos cannot receive points during character creation.',
  },
  PRO_SKILL_NOT_OCCUPATION: {
    zh: '「{name}」不是「{occupation}」的本职技能，职业点数不能投给它。',
    en: '"{name}" is not an occupation skill of "{occupation}", so occupation points cannot go into it.',
  },
  SKILL_ERA: {
    zh: '「{name}」是 {eras} 时代专有技能，当前时代为 {era}。',
    en: '"{name}" is a {eras}-era-only skill; this character is set in {era}.',
  },
  PRO_SKILL_CAP: {
    zh: '「{name}」最终值 {final}（基础 {base} + 职业点 {pts}）超过上限 {cap}。',
    en: '"{name}" ends at {final} (base {base} + occupation points {pts}), above the cap of {cap}.',
  },
  INT_SKILL_CAP: {
    zh: '「{name}」最终值 {final} 超过兴趣技能上限 {cap}。',
    en: '"{name}" ends at {final}, above the interest-skill cap of {cap}.',
  },
  // ---- 信用评级 ----
  CREDIT_INVALID: {
    zh: 'plan.credit 必须是 0–99 的整数，当前 {value}。',
    en: 'plan.credit must be an integer from 0 to 99, got {value}.',
  },
  CREDIT_BOTH: {
    zh: 'plan.credit 已直接定值（{credit}），就不要再给「信用评级」投 {pts} 点技能点。二选一。',
    en: 'plan.credit already sets Credit Rating directly ({credit}); do not also put {pts} skill points into "Credit Rating". Pick one.',
  },
  CREDIT_DIRECT_VALUE: {
    zh: '信用评级 {value} 是直接定值（plan.credit），没有花技能点；规则书默认由本职技能点投入，这是房规，请与守密人确认。',
    en: 'Credit Rating {value} was set directly (plan.credit) without spending skill points; the rulebook default is to buy it with occupation points. This is a house rule, so confirm it with the Keeper.',
  },
  CREDIT_TOO_LOW: {
    zh: '信用评级 {value} 低于「{occupation}」的下限 {lo}。',
    en: 'Credit Rating {value} is below the minimum of {lo} for "{occupation}".',
  },
  CREDIT_TOO_HIGH: {
    zh: '信用评级 {value} 高于「{occupation}」的上限 {hi}。',
    en: 'Credit Rating {value} is above the maximum of {hi} for "{occupation}".',
  },
  // ---- 点数预算 ----
  FORMULA_CHOICE_MISSING: {
    zh: '「{occupation}」的点数公式含多选一（{formula}），但 plan 没给 formula_choice；已按各组最大值估算预算。',
    en: 'The point formula for "{occupation}" contains pick-one groups ({formula}), but the plan has no formula_choice; the budget was estimated with the largest option in each group.',
  },
  PRO_POINTS_OVER: {
    zh: '职业点数用了 {used}，超过预算 {total}（{formula}）。',
    en: 'Occupation points used {used}, over the budget of {total} ({formula}).',
  },
  INT_POINTS_OVER: {
    zh: '兴趣点数用了 {used}，超过智力×2 = {budget}。',
    en: 'Interest points used {used}, over INT×2 = {budget}.',
  },
  // ---- 武器 / 几选一 / 房规 / 人设 / 可追溯性 ----
  WEAPON_SKILL_UNKNOWN: {
    zh: '武器「{weapon}」用的技能「{skill}」不在技能表里。',
    en: 'The skill "{skill}" used by the weapon "{weapon}" is not in the skill table.',
  },
  OCC_PICK_ONE_OVER: {
    zh: '「{occupation}」的「{label}」是几选一（至多投 {allowed} 项），职业点却投了 {count} 项：{picked}。请只留 {allowed} 项，其余改投兴趣点或别的本职技能；若守密人允许多选，在交付说明里写明。',
    en: '"{label}" for "{occupation}" is a pick-one group (at most {allowed} occupation skill(s)), but {count} of them received occupation points: {picked}. Keep only {allowed} and move the rest to interest points or another occupation skill; if the Keeper allows more, say so in the hand-over notes.',
  },
  CAPS_ARE_HOUSE_RULE: {
    zh: '技能上限 {capOcc}/{capInt} 是常见房规，不是 7 版官方硬规则；规则书只提供可选的「保险」规则（一般 75%）。若守密人已认可，在 plan.caps 里显式写一次即可消除本条。',
    en: 'The skill caps {capOcc}/{capInt} are a common house rule, not an official 7th edition rule; the rulebook only offers an optional "insurance" rule (usually 75%). If the Keeper has approved them, state them once in plan.caps to silence this note.',
  },
  PERSONA_NOT_CONFIRMED: {
    zh: 'plan.persona 记了人设来源（{source}），但 confirmed 不为 true。人设必须先经用户确认再车卡，见 references/persona.md。',
    en: 'plan.persona records a persona source ({source}) but confirmed is not true. The persona must be confirmed by the user before any dice are rolled; see references/persona.md.',
  },
  RATIONALE_THIN: {
    zh: 'rationale 只有 {count} 条；建议至少给 3 个关键数值（职业选择、核心技能、信用评级）写明依据。',
    en: 'rationale has only {count} entries; write down the basis for at least 3 key values (occupation choice, core skills, Credit Rating).',
  },
};
