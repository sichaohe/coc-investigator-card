#!/usr/bin/env node
// 掷骰：按 data/rules.json 掷出 8 项属性与幸运，并做确定性的年龄调整。
// 骰点来自 crypto.randomInt（真随机）或 --seed 指定的 mulberry32（可复现）。
// 需要玩家自行分配的部分（年龄段「合计扣点」）只报告要求，不替玩家决定。
import { randomInt } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { loadData, ATTRS, ageBand } from './lib/rules.js';

function parseArgs(argv) {
  const out = { age: 30, seed: null, out: null, pretty: false };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--age') out.age = Number(argv[++i]);
    else if (a === '--seed') out.seed = argv[++i];
    else if (a === '--out') out.out = argv[++i];
    else if (a === '--pretty') out.pretty = true;
    else if (a === '--help' || a === '-h') out.help = true;
    else {
      console.error(`未知参数: ${a}`);
      process.exit(2);
    }
  }
  return out;
}

function makeRng(seed) {
  if (seed === null || seed === undefined) {
    return { next: (sides) => randomInt(1, sides + 1), seeded: false };
  }
  let h = 2166136261 >>> 0;
  const s = String(seed);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  let a = h || 1;
  const nextFloat = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next: (sides) => Math.floor(nextFloat() * sides) + 1, seeded: true };
}

function rollSpec(rng, spec) {
  const m = /^(\d+)d(\d+)(?:\+(\d+))?$/.exec(spec);
  if (!m) throw new Error(`无法解析骰式: ${spec}`);
  const count = Number(m[1]);
  const sides = Number(m[2]);
  const bonus = Number(m[3] || 0);
  const dice = [];
  for (let i = 0; i < count; i++) dice.push(rng.next(sides));
  return { dice, bonus, total: dice.reduce((x, y) => x + y, 0) + bonus };
}

function main() {
  const args = parseArgs(process.argv);
  if (args.help) {
    console.log(`用法: node scripts/roll.js [--age N] [--seed S] [--out file] [--pretty]

  --age N     调查员年龄，默认 30。决定年龄段调整与教育增强次数。
  --seed S    用可复现的伪随机（mulberry32）。省略则用 crypto 真随机。
  --out file  写入 JSON 文件；省略则打印到 stdout。
  --pretty    同时打印人类可读的掷骰日志。

输出里的 required.pool / required.pool_delta 是需要玩家自行分配的扣点，
本脚本不替你分配——规则书把「合计减 N 点」交给玩家决定怎么摊到各项上。`);
    return;
  }

  const { rules } = loadData();
  if (!Number.isInteger(args.age)) {
    console.error('--age 必须是整数');
    process.exit(2);
  }
  const band = ageBand(rules, args.age);
  if (!band) {
    console.error(`年龄 ${args.age} 超出规则书支持的 ${rules.age_range.min}–${rules.age_range.max}；需守密人另行裁定。`);
    process.exit(2);
  }

  const rng = makeRng(args.seed);
  const log = [];

  const raw = {};
  for (const a of ATTRS) {
    const spec = rules.characteristics[a];
    const r = rollSpec(rng, spec.dice);
    const value = r.total * spec.mult;
    raw[a] = value;
    log.push({ step: a, label: spec.label, dice: r.dice, bonus: r.bonus, total: r.total, mult: spec.mult, value });
  }

  // 幸运：15–19 岁掷两次取高
  const luckRolls = [];
  const luckCount = band.luck_reroll ? 2 : 1;
  for (let i = 0; i < luckCount; i++) {
    const r = rollSpec(rng, rules.luck.dice);
    luckRolls.push({ dice: r.dice, total: r.total, value: r.total * rules.luck.mult });
  }
  const luck = Math.max(...luckRolls.map((x) => x.value));
  log.push({ step: 'luck', label: rules.luck.label, rolls: luckRolls, value: luck, took_best: luckCount > 1 });

  // 教育增强检定（确定性的部分，脚本直接结算）
  let edu = raw.edu + band.edu_delta;
  const eduChecks = [];
  for (let i = 0; i < band.edu_checks; i++) {
    const d100 = rng.next(100);
    const before = edu;
    let gain = 0;
    let d10 = null;
    if (d100 > edu) {
      d10 = rng.next(10);
      gain = d10;
      edu = Math.min(rules.edu_check.cap, edu + d10);
    }
    eduChecks.push({ roll: d100, before, d10, gain, after: edu });
  }
  const eduFinal = edu;

  // 外貌是固定扣点，不是池
  const appFinal = raw.app + band.app_delta;

  const result = {
    seed: args.seed === null ? null : String(args.seed),
    rng: rng.seeded ? 'mulberry32' : 'crypto',
    age: args.age,
    age_band: { min: band.min, max: band.max },
    raw,
    luck,
    luck_rolls: luckRolls,
    edu_checks: eduChecks,
    fixed_after_age: { edu: eduFinal, app: appFinal },
    required: {
      pool: band.pool,
      pool_delta: band.pool_delta,
      note: band.pool.length
        ? `需从 ${band.pool.join(' / ')} 合计减去 ${-band.pool_delta} 点，由你决定怎么摊；写进 plan.age_adjust.pool`
        : '该年龄段没有需要自行分配的扣点',
    },
    log,
  };

  const json = JSON.stringify(result, null, 2);
  if (args.out) writeFileSync(args.out, json + '\n', 'utf8');
  else console.log(json);

  if (args.pretty) {
    console.error('\n=== 掷骰日志 ===');
    for (const e of log) {
      if (e.step === 'luck') {
        const detail = e.rolls.map((r) => `[${r.dice.join('+')}=${r.total}]×5=${r.value}`).join('  ');
        console.error(`幸运  ${detail}${e.took_best ? '  → 取高' : ''}  = ${e.value}`);
      } else {
        const bonus = e.bonus ? `+${e.bonus}` : '';
        console.error(`${e.label}(${e.step})  [${e.dice.join('+')}${bonus}=${e.total}]×${e.mult} = ${e.value}`);
      }
    }
    if (eduChecks.length) {
      console.error('--- 教育增强检定 ---');
      for (const c of eduChecks) {
        console.error(`  1d100=${c.roll} ${c.roll > c.before ? `> ${c.before} → +1d10(${c.d10}) = ${c.after}` : `≤ ${c.before} → 无成长`}`);
      }
    }
    console.error(`--- 年龄 ${args.age}（${band.min}–${band.max}）调整 ---`);
    console.error(`  教育 ${raw.edu} → ${eduFinal}   外貌 ${raw.app} → ${appFinal}`);
    if (band.pool.length) console.error(`  ${result.required.note}`);
  }
}

main();
