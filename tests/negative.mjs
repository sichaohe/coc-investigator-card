// 反例测试：确认 verify 真的能拦住违规，而不是只会说 valid。
import { readFileSync } from 'node:fs';
import { loadData, verify } from '../scripts/lib/rules.js';

const data = loadData();
const base = JSON.parse(readFileSync(new URL('./fixtures/plan-smoke.json', import.meta.url), 'utf8'));
const clone = () => JSON.parse(JSON.stringify(base));

const cases = [
  ['基线应通过', (p) => p, true, null],
  ['手改属性', (p) => { p.characteristics.str = 90; return p; }, false, 'ATTR_NOT_FROM_ROLL'],
  ['手改幸运', (p) => { p.luck = 88; return p; }, false, 'LUCK_NOT_FROM_ROLL'],
  ['职业点投非本职技能', (p) => { p.skills.occupation['医学'] = 10; return p; }, false, 'PRO_SKILL_NOT_OCCUPATION'],
  ['职业点超预算', (p) => {
    p.skills.occupation = { 侦查: 55, 心理学: 55, 法律: 45, 图书馆使用: 60, '射击(手枪)': 40, 信用评级: 30 };
    return p;
  }, false, 'PRO_POINTS_OVER'],
  ['兴趣点超预算', (p) => { p.skills.interest['聆听'] = 60; p.skills.interest['潜行'] = 60; return p; }, false, 'INT_POINTS_OVER'],
  ['投到未指定专精的组基', (p) => { p.skills.interest['科学'] = 5; return p; }, false, 'SKILL_NEEDS_FIELD'],
  ['投克苏鲁神话', (p) => { p.skills.interest['克苏鲁神话'] = 5; return p; }, false, 'MYTHOS_FORBIDDEN'],
  ['1923 年用现代专有技能', (p) => { p.skills.interest['计算机使用'] = 5; return p; }, false, 'SKILL_ERA'],
  ['职业技能超上限', (p) => { p.skills.occupation['侦查'] = 60; return p; }, false, 'PRO_SKILL_CAP'],
  ['信用评级超区间', (p) => { p.skills.occupation['信用评级'] = 60; return p; }, false, 'CREDIT_TOO_HIGH'],
  ['信用评级低于下限', (p) => { p.skills.occupation['信用评级'] = 2; return p; }, false, 'CREDIT_TOO_LOW'],
  ['年龄越界', (p) => { p.basic.age = 95; return p; }, false, 'AGE_OUT_OF_RANGE'],
  ['删掉 roll 记录', (p) => { delete p.roll; return p; }, true, 'NO_ROLL_RECORD'],
  ['年龄池分配不平', (p) => { p.basic.age = 45; p.roll.age = 45; p.age_adjust = { pool: { str: 1 } }; return p; }, false, 'AGE_POOL_MISMATCH'],
  ['未知职业', (p) => { p.basic.occupation = '龙语者'; return p; }, false, 'OCCUPATION_UNKNOWN'],
  ['武器技能不存在', (p) => { p.weapons.push({ name: '激光枪', skill: '射击(激光)' }); return p; }, false, 'WEAPON_SKILL_UNKNOWN'],
  ['年龄池缺键（合计对但漏了属性）', (p) => {
    p.basic.age = 45; p.roll.age = 45; p.age_adjust = { pool: { str: 5 } };
    return p;
  }, false, 'AGE_POOL_INCOMPLETE'],
  ['几选一投超（射击(任一) 投了两项）', (p) => {
    p.skills.occupation['侦查'] = 20;
    p.skills.occupation['射击(步枪/霰弹枪)'] = 20;
    return p;
  }, true, 'OCC_PICK_ONE_OVER'],
  ['显式 caps 后不再提示房规', (p) => {
    p.caps = { occupation_skill_max: 80, interest_skill_max: 60 };
    return p;
  }, true, '!CAPS_ARE_HOUSE_RULE'],
  ['自创职业（形状合规）', (p) => {
    p.basic.occupation = '苏黎世私家侦探';
    p.custom_occupation = {
      name: '苏黎世私家侦探',
      formula: [[{ attr: 'edu', mult: 2 }], [{ attr: 'dex', mult: 2 }]],
      formula_text: '教育×2 + 敏捷×2',
      credit: [9, 30],
      skills: ['乔装', '侦查', '图书馆使用', '心理学', '法律', '射击(手枪)', '艺术/手艺(摄影)', '锁匠'],
      skill_description: '艺术/手艺(摄影)，乔装，法律，图书馆使用，心理学，侦查，射击(手枪)，锁匠',
    };
    return p;
  }, true, 'CUSTOM_OCCUPATION'],
  ['自创职业专属技能超八项', (p) => {
    p.basic.occupation = '苏黎世私家侦探';
    p.custom_occupation = {
      name: '苏黎世私家侦探',
      formula: [[{ attr: 'edu', mult: 2 }]],
      formula_text: '教育×2',
      credit: [9, 30],
      skills: ['乔装', '侦查', '图书馆使用', '心理学', '法律', '射击(手枪)', '艺术/手艺(摄影)', '锁匠', '追踪'],
    };
    return p;
  }, false, 'CUSTOM_OCC_TOO_MANY_SKILLS'],
  ['自创职业缺信用范围', (p) => {
    p.basic.occupation = '苏黎世私家侦探';
    p.custom_occupation = {
      name: '苏黎世私家侦探',
      formula: [[{ attr: 'edu', mult: 2 }]],
      formula_text: '教育×2',
      skills: ['侦查', '图书馆使用'],
    };
    return p;
  }, false, 'CUSTOM_OCC_SHAPE'],
  ['自创职业点数基准超两个属性', (p) => {
    p.basic.occupation = '苏黎世私家侦探';
    p.custom_occupation = {
      name: '苏黎世私家侦探',
      formula: [[{ attr: 'edu', mult: 2 }], [{ attr: 'dex', mult: 2 }], [{ attr: 'app', mult: 2 }]],
      formula_text: '教育×2 + 敏捷×2 + 外貌×2',
      credit: [9, 30],
      skills: ['侦查', '图书馆使用'],
    };
    return p;
  }, false, 'CUSTOM_OCC_TOO_MANY_ATTRS'],
  ['人设未确认就车卡', (p) => { p.persona = { source: 'persona.md' }; return p; }, false, 'PERSONA_NOT_CONFIRMED'],
  ['人设已确认', (p) => { p.persona = { source: 'persona.md', confirmed: true }; return p; }, true, '!PERSONA_NOT_CONFIRMED'],
  ['信用评级直接定值（不投点）', (p) => {
    delete p.skills.occupation['信用评级'];
    p.credit = 15;
    return p;
  }, true, 'CREDIT_DIRECT_VALUE'],
  ['直接定值又投点', (p) => { p.credit = 15; return p; }, false, 'CREDIT_BOTH'],
  ['直接定值越界', (p) => {
    delete p.skills.occupation['信用评级'];
    p.credit = 60;
    return p;
  }, false, 'CREDIT_TOO_HIGH'],
  ['直接定值不是整数', (p) => {
    delete p.skills.occupation['信用评级'];
    p.credit = 12.5;
    return p;
  }, false, 'CREDIT_INVALID'],
];

let pass = 0;
let fail = 0;
for (const [name, mutate, expectValid, expectCode] of cases) {
  const plan = mutate(clone());
  const res = verify(data, plan);
  const codes = [...res.errors.map((e) => e.code), ...res.warnings.map((w) => w.code)];
  const okValid = res.valid === expectValid;
  // expectCode 以 ! 开头表示「不应出现」
  const negated = typeof expectCode === 'string' && expectCode.startsWith('!');
  const wantCode = negated ? expectCode.slice(1) : expectCode;
  const okCode = wantCode === null ? true : negated ? !codes.includes(wantCode) : codes.includes(wantCode);
  const ok = okValid && okCode;
  if (ok) pass++; else fail++;
  const mark = ok ? '✔' : '✘';
  const detail = ok ? '' : `  期望 valid=${expectValid} code=${expectCode}；实际 valid=${res.valid} codes=[${codes.join(',')}]`;
  console.log(`${mark} ${name}${detail}`);
}
console.log(`\n${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
