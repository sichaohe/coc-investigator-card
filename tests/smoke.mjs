// 端到端冒烟测试：掷骰 -> 组 plan -> verify -> render -> sheet
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadData, skillBase, occPoints } from '../scripts/lib/rules.js';

const SKILL = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const data = loadData();
const AGE = 34;
const JOB = '私家侦探';

const roll = JSON.parse(execFileSync('node', [`${SKILL}/scripts/roll.js`, '--age', String(AGE), '--seed', 'smoke-1'], { encoding: 'utf8' }));

const ch = { ...roll.raw, edu: roll.fixed_after_age.edu, app: roll.fixed_after_age.app };
const job = data.jobs.jobs[JOB];
const choice = ['edu', 'dex'];
const budget = occPoints(data, job, ch, choice);

console.log('raw:', roll.raw, 'luck:', roll.luck);
console.log('after age:', ch);
console.log(`职业点预算 ${budget.total}  (${job.formula_text}，选 ${choice.join('+')})`);

// 职业点：侦查 / 图书馆使用 / 心理学 / 法律 / 射击(手枪) / 信用评级
const occ = {
  侦查: 40,
  图书馆使用: 20,
  心理学: 30,
  法律: 20,
  '射击(手枪)': 25,
  信用评级: 15,
};
const occUsed = Object.values(occ).reduce((a, b) => a + b, 0);
console.log(`职业点已用 ${occUsed} / ${budget.total}`);
if (occUsed > budget.total) throw new Error('职业点超预算，测试用例本身要调');

const intBudget = ch.int * 2;
const int = { 聆听: 25, 潜行: 20, 闪避: 15, 话术: 20 };
const intUsed = Object.values(int).reduce((a, b) => a + b, 0);
console.log(`兴趣点已用 ${intUsed} / ${intBudget}`);
if (intUsed > intBudget) throw new Error('兴趣点超预算，测试用例本身要调');

// 上限自检
for (const [n, p] of Object.entries(occ)) {
  const f = skillBase(data, n, ch) + p;
  if (f > 80) throw new Error(`${n} 最终 ${f} 超 80`);
}
for (const [n, p] of Object.entries(int)) {
  const f = skillBase(data, n, ch) + p + (occ[n] || 0);
  if (f > 60) throw new Error(`${n} 最终 ${f} 超 60`);
}

const plan = {
  basic: {
    name: '测试调查员', player: 'smoke', occupation: JOB, age: AGE,
    gender: '男', residence: '苏黎世', birthplace: '伯尔尼', era: '1920s',
  },
  characteristics: ch,
  luck: roll.luck,
  roll,
  age_adjust: { pool: {} },
  formula_choice: choice,
  skills: { occupation: occ, interest: int },
  weapons: [{ name: '徒手战斗', skill: '格斗(斗殴)', regular: skillBase(data, '格斗(斗殴)', ch), damage: '1d3', range: '-', attacks: 1 }],
  items: ['笔记本', '手电筒', '怀表'],
  assets: { spending_level: '平均', cash: '信用×2', assets: '信用×50', notes: '1923 年瑞士，金额需守密人按当地物价裁定' },
  background: {
    appearance: '风衣，旧皮箱', trait: '记笔记成瘾', belief: '真相值得冒险',
    scar: '左肩旧伤', important_person: '失踪的搭档', phobia: '幽闭',
    important_place: '圣莱娜修道院', books_magic: '无', treasure: '搭档的怀表',
    third_contact: '无', description: '为追查十年间雪山失踪案而来。',
  },
  companions: [{ char: '同伴A', player: '玩家A' }],
  rationale: {
    职业: '模组动机 1 是侦探/警察，私家侦探最贴合',
    侦查: '十年失踪案的核心是找人，侦查是主技能',
    信用评级: '取区间 9–30 的中段，支撑一个能独立查案又不富裕的人',
  },
};

writeFileSync(new URL('./fixtures/plan-smoke.json', import.meta.url), JSON.stringify(plan, null, 1));
console.log('\nplan 已写 tests/fixtures/plan-smoke.json');
