// 规则引擎：加载数据、算派生值、校验 plan。
// 规则数值全部来自 data/*.json，本文件只做计算与校验，不内置任何规则数字。
// 判定逻辑始终跑在中文键上；消息与显示名的语言由 createI18n 决定（见 i18n.js）。
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createI18n } from './i18n.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SKILL_DATA = join(HERE, '..', '..', 'data');
// 数据目录：默认 <skill>/data，可用环境变量 COC_DATA_DIR 指向别处
// （职业表与技能表不随开源仓库分发时，方便指向自己构建的数据）
const DATA = process.env.COC_DATA_DIR || SKILL_DATA;

let cache = null;

function readJsonAt(dir, f) {
  try {
    return JSON.parse(readFileSync(join(dir, f), 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return undefined;
    throw e;
  }
}

function readJson(f) {
  const v = readJsonAt(DATA, f);
  if (v === undefined) {
    throw new Error(
      `缺少数据文件 ${join(DATA, f)}。职业表与技能表不随本仓库分发，请先构建数据（见 README 的「构建数据」一节）。`,
    );
  }
  return v;
}

export function loadData() {
  if (cache) return cache;
  cache = {
    rules: readJson('rules.json'),
    // 惰性加载：roll.js 只需要 rules.json，缺 skills/jobs 时不该连掷骰都跑不了
    get skills() {
      return (this._skills ??= readJson('skills.json'));
    },
    get jobs() {
      return (this._jobs ??= readJson('jobs.json'));
    },
    // 英文显示名是可选的：先找 COC_DATA_DIR，再退回 skill 自带的 data/i18n/en.json
    get i18n() {
      if (this._i18n !== undefined) return this._i18n;
      const dirs = DATA === SKILL_DATA ? [SKILL_DATA] : [DATA, SKILL_DATA];
      for (const d of dirs) {
        const v = readJsonAt(d, join('i18n', 'en.json'));
        if (v !== undefined) return (this._i18n = v);
      }
      return (this._i18n = null);
    },
  };
  return cache;
}

export const ATTRS = ['str', 'con', 'siz', 'dex', 'app', 'int', 'pow', 'edu'];

export function ageBand(rules, age) {
  return rules.age.find((b) => age >= b.min && age <= b.max) || null;
}

export function movBase(ch) {
  if (ch.dex < ch.siz && ch.str < ch.siz) return 7;
  if (ch.dex > ch.siz && ch.str > ch.siz) return 9;
  return 8;
}

export function dbBuild(rules, str, siz) {
  const sum = str + siz;
  const row = rules.db_build.find((r) => sum <= r.max);
  if (row) return { db: row.db, build: row.build, sum };
  const extra = Math.ceil((sum - 524) / 80);
  return { db: `+${5 + extra}d6`, build: 6 + extra, sum };
}

// 技能基础值：处理 dex_half / edu 这类动态值
export function skillBase(data, name, ch) {
  const s = data.skills[name];
  if (!s) return null;
  if (s.dynamic === 'dex_half') return Math.floor(ch.dex / 2);
  if (s.dynamic === 'edu') return ch.edu;
  return s.base;
}

export function skillLabel(data, name) {
  const s = data.skills[name];
  if (!s) return name;
  return s.alias_of ? `${name}（即 ${s.alias_of}）` : name;
}

// 职业点数总额：每组取 formula_choice 指定的项；未指定时取该组最大值
export function occPoints(data, job, ch, choice) {
  const groups = Array.isArray(job.formula) ? job.formula : [];
  const detail = [];
  let total = 0;
  let needsChoice = false;
  groups.forEach((group, i) => {
    const opts = group.map((o) => ({ ...o, value: ch[o.attr] * o.mult }));
    let pick = null;
    if (choice && choice[i]) {
      pick = opts.find((o) => o.attr === choice[i]) || null;
    }
    if (!pick) {
      if (opts.length > 1) needsChoice = true;
      pick = opts.reduce((a, b) => (b.value > a.value ? b : a));
    }
    total += pick.value;
    detail.push({ options: opts, picked: pick.attr, value: pick.value, chosen: Boolean(choice && choice[i]) });
  });
  return { total, detail, needsChoice };
}

export function computeDerived(data, ch, age) {
  const r = data.rules;
  const band = ageBand(r, age);
  const mov = movBase(ch) + (band ? band.mov_delta : 0);
  const { db, build } = dbBuild(r, ch.str, ch.siz);
  return {
    hp: Math.floor((ch.con + ch.siz) / 10),
    mp: Math.floor(ch.pow / 5),
    san: ch.pow,
    mov,
    db,
    build,
    dodge: Math.floor(ch.dex / 2),
    own_language: ch.edu,
  };
}

function err(list, code, field, message) {
  list.push({ code, field, message });
}
function warn(list, code, field, message) {
  list.push({ code, field, message });
}

// 展开职业表里的复合占位符（如「艺术/手艺(木工、焊接、管道工等)」）
export function expandJobSkills(data, job) {
  const out = [];
  for (const s of job.skills || []) {
    const ph = data.jobs.placeholders[s];
    if (ph) out.push(...ph);
    else out.push(s);
  }
  return out;
}

// 组基报错时举的专精例子：取同组第一个可直接投点的专精，取不到才退回老写法
function fieldExample(data, name) {
  const g = (data.skills[name] || {}).group;
  if (g) {
    const cand = Object.keys(data.skills).find(
      (n) => data.skills[n].group === g && data.skills[n].selectable !== false && !data.skills[n].alias_of,
    );
    if (cand) return cand;
  }
  return `${name}(摄影)`;
}

// ---- 职业说明里的「任一 / 或」几选一结构 ----
// jobs.json 的 skills 是平铺展开的全集，丢掉了「外语(任一)」这类几选一语义；
// 这里从 skill_description 原文把结构解析回来，供 verify 检查职业点有没有投超。
// 解析不出候选的片段直接跳过（只少一条警告，不会误报）。

// 职业说明沿用旧译名，技能表里是归一后的名字
const LEGACY_SKILL_NAMES = {
  技艺: '艺术/手艺',
  外语: '语言',
  其他语言: '语言',
  操作重型机械: '操纵重机',
};

const isOpenParen = (c) => c === '(' || c === '（';
const isCloseParen = (c) => c === ')' || c === '）';

// 按括号深度 0 切分，sep 为单字符
function splitTopLevel(s, sep) {
  const out = [];
  let depth = 0;
  let cur = '';
  for (const c of s) {
    if (isOpenParen(c)) depth++;
    else if (isCloseParen(c)) depth = Math.max(0, depth - 1);
    if (depth === 0 && c === sep) {
      out.push(cur);
      cur = '';
      continue;
    }
    cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

// 整段被同一对括号包住时剥掉外层
function stripOuterParens(s) {
  s = s.trim();
  if (!s || !isOpenParen(s[0]) || !isCloseParen(s[s.length - 1])) return s;
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (isOpenParen(c)) depth++;
    else if (isCloseParen(c)) {
      depth--;
      if (depth === 0 && i < s.length - 1) return s;
    }
  }
  return s.slice(1, -1).trim();
}

function mapLegacyName(tok) {
  const t = tok.replace(/Ω/g, '').trim();
  const m = t.match(/^(.+?)([（(].*)?$/);
  if (!m) return t;
  const head = m[1].trim();
  const rest = m[2] || '';
  return LEGACY_SKILL_NAMES[head] ? LEGACY_SKILL_NAMES[head] + rest : t;
}

// 把说明里的一个词解析成技能表里的候选技能名；解析不出来返回 null
function resolveSkillToken(data, tok) {
  const names = Object.keys(data.skills);
  const placeholders = data.jobs.placeholders || {};
  const t = mapLegacyName(stripOuterParens(tok));
  if (!t) return null;
  if (names.includes(t)) return [t];
  const anyMatch = t.match(/^(.*?)[（(]任[一意][）)]$/);
  if (anyMatch) {
    const base = mapLegacyName(anyMatch[1].trim());
    if (placeholders[base]) {
      const cands = placeholders[base].filter((n) => names.includes(n));
      return cands.length ? cands : null;
    }
    const cands = names.filter((n) => n.startsWith(base + '('));
    return cands.length ? cands : null;
  }
  const m = t.match(/^(.+?)[（(](.+)[）)]$/);
  if (m) {
    const base = m[1].trim();
    const field = m[2].trim();
    const exact = `${base}(${field})`;
    if (names.includes(exact)) return [exact];
    const alt = names.filter((n) => n.startsWith(base + '(') && n.includes(field));
    return alt.length ? alt : null;
  }
  return null;
}

// 返回 [{ label, cands:Set, allowed }]，allowed = 该组在说明里出现几次（同一组出现两次即允许投两项）
export function pickOneGroups(data, job) {
  const groups = new Map();
  // 优先用结构化的 pick_one（tools/build-data.mjs 从上游显式结构生成）
  if (Array.isArray(job.pick_one) && job.pick_one.length) {
    for (const g of job.pick_one) {
      const cands = new Set(g.candidates || []);
      if (!cands.size) continue;
      const key = [...cands].sort().join('|');
      if (!groups.has(key)) groups.set(key, { label: g.label, cands, allowed: 0 });
      groups.get(key).allowed += Number.isInteger(g.allowed) ? g.allowed : 1;
    }
    return [...groups.values()];
  }
  // 回退：从 skill_description 原文解析（自创职业或旧数据）
  const desc = job.skill_description || '';
  for (const rawSeg of splitTopLevel(desc, '，')) {
    const seg = stripOuterParens(rawSeg);
    if (!seg) continue;
    const alts = splitTopLevel(seg, '或');
    const isAny = /[（(]任[一意][）)]\s*$/.test(seg);
    if (!isAny && alts.length < 2) continue;
    const cands = new Set();
    for (const a of alts) {
      const resolved = resolveSkillToken(data, a);
      if (resolved) resolved.forEach((c) => cands.add(c));
    }
    if (!cands.size) continue;
    const key = [...cands].sort().join('|');
    if (!groups.has(key)) groups.set(key, { label: seg, cands, allowed: 0 });
    groups.get(key).allowed += 1;
  }
  return [...groups.values()];
}

// opts.lang：'zh'（默认）或 'en'，只影响消息与显示名，不影响判定结果
export function verify(data, plan, opts = {}) {
  const L = createI18n(data, opts.lang || 'zh');
  const t = L.t;
  const errors = [];
  const warnings = [];
  const r = data.rules;
  const ch = plan.characteristics || {};
  const basic = plan.basic || {};
  const age = basic.age;
  const era = basic.era || 'modern';
  const occName = L.job(basic.occupation);

  // --- 基本信息 ---
  let job = data.jobs.jobs[basic.occupation];
  let isCustomJob = false;
  if (!job && plan.custom_occupation) {
    job = plan.custom_occupation;
    isCustomJob = true;
  }
  if (!job) {
    err(errors, 'OCCUPATION_UNKNOWN', 'basic.occupation', t('OCCUPATION_UNKNOWN', { occupation: basic.occupation }));
  } else if (isCustomJob) {
    // 规则书对自创职业的三条限制：至多两个属性作点数基准、专属技能至多八项、必须定出信用范围
    const co = plan.custom_occupation;
    const lim = r.custom_occupation || {};
    if (!Array.isArray(co.formula) || !co.formula.length) {
      err(errors, 'CUSTOM_OCC_SHAPE', 'custom_occupation.formula', t('CUSTOM_OCC_SHAPE_FORMULA'));
    } else {
      const attrs = new Set(co.formula.flat().map((o) => o && o.attr));
      const bad = [...attrs].filter((a) => !ATTRS.includes(a));
      if (bad.length) {
        err(errors, 'CUSTOM_OCC_SHAPE', 'custom_occupation.formula',
          t('CUSTOM_OCC_SHAPE_ATTRS', { bad: L.list(bad.map(L.attr)) }));
      } else if (lim.max_attrs && attrs.size > lim.max_attrs) {
        err(errors, 'CUSTOM_OCC_TOO_MANY_ATTRS', 'custom_occupation.formula',
          t('CUSTOM_OCC_TOO_MANY_ATTRS', { max: lim.max_attrs, used: attrs.size }));
      }
    }
    if (!Array.isArray(co.skills) || !co.skills.length) {
      err(errors, 'CUSTOM_OCC_SHAPE', 'custom_occupation.skills', t('CUSTOM_OCC_SHAPE_SKILLS'));
    } else if (lim.max_skills && co.skills.length > lim.max_skills) {
      err(errors, 'CUSTOM_OCC_TOO_MANY_SKILLS', 'custom_occupation.skills',
        t('CUSTOM_OCC_TOO_MANY_SKILLS', { max: lim.max_skills, used: co.skills.length }));
    }
    if (!Array.isArray(co.credit) || co.credit.length !== 2 || !co.credit.every(Number.isInteger)) {
      err(errors, 'CUSTOM_OCC_SHAPE', 'custom_occupation.credit', t('CUSTOM_OCC_SHAPE_CREDIT'));
    }
    warn(warnings, 'CUSTOM_OCCUPATION', 'custom_occupation', t('CUSTOM_OCCUPATION', { occupation: occName }));
  }
  if (!Number.isInteger(age)) {
    err(errors, 'AGE_INVALID', 'basic.age', t('AGE_INVALID'));
  } else if (age < r.age_range.min || age > r.age_range.max) {
    err(errors, 'AGE_OUT_OF_RANGE', 'basic.age',
      t('AGE_OUT_OF_RANGE', { age, min: r.age_range.min, max: r.age_range.max }));
  }

  // --- 属性 ---
  for (const a of ATTRS) {
    const v = ch[a];
    if (!Number.isInteger(v)) {
      err(errors, 'ATTR_INVALID', `characteristics.${a}`, t('ATTR_INVALID', { attr: L.attr(a), value: v }));
    } else if (v < 1 || v > 99) {
      err(errors, 'ATTR_RANGE', `characteristics.${a}`, t('ATTR_RANGE', { attr: L.attr(a), value: v }));
    }
  }
  if (Number.isInteger(ch.int) && ch.int < 40) {
    warn(warnings, 'INT_LOW', 'characteristics.int', t('INT_LOW', { value: ch.int }));
  }
  if (Number.isInteger(ch.siz) && ch.siz < 40) {
    warn(warnings, 'SIZ_LOW', 'characteristics.siz', t('SIZ_LOW', { value: ch.siz }));
  }
  if (Number.isInteger(plan.luck) && (plan.luck < 15 || plan.luck > 90)) {
    err(errors, 'LUCK_RANGE', 'luck', t('LUCK_RANGE', { luck: plan.luck }));
  }

  // --- 派生值 ---
  const derived = computeDerived(data, ch, Number.isInteger(age) ? age : 30);

  // --- 属性溯源：characteristics 必须等于掷骰结果 + 年龄调整 ---
  if (plan.roll) {
    const roll = plan.roll;
    const band = Number.isInteger(age) ? ageBand(r, age) : null;
    const dist = (plan.age_adjust && plan.age_adjust.pool) || {};
    if (band && band.pool.length) {
      const sum = Object.values(dist).reduce((a, b) => a + b, 0);
      if (sum !== -band.pool_delta) {
        err(errors, 'AGE_POOL_MISMATCH', 'age_adjust.pool',
          t('AGE_POOL_MISMATCH', { age, pool: band.pool.map(L.attr).join('/'), need: -band.pool_delta, sum }));
      }
      for (const a of band.pool) {
        if (!(a in dist)) {
          err(errors, 'AGE_POOL_INCOMPLETE', 'age_adjust.pool', t('AGE_POOL_INCOMPLETE', { attr: L.attr(a) }));
        }
      }
    }
    for (const a of ATTRS) {
      let expect;
      if (a === 'edu') expect = roll.fixed_after_age.edu;
      else if (a === 'app') expect = roll.fixed_after_age.app;
      else if (band && band.pool.includes(a)) expect = roll.raw[a] - (dist[a] || 0);
      else expect = roll.raw[a];
      if (ch[a] !== expect) {
        err(errors, 'ATTR_NOT_FROM_ROLL', `characteristics.${a}`,
          t('ATTR_NOT_FROM_ROLL', { attr: L.attr(a), value: ch[a], expect, raw: roll.raw[a] }));
      }
    }
    if (plan.luck !== roll.luck) {
      err(errors, 'LUCK_NOT_FROM_ROLL', 'luck', t('LUCK_NOT_FROM_ROLL', { luck: plan.luck, rollLuck: roll.luck }));
    }
  } else {
    warn(warnings, 'NO_ROLL_RECORD', 'roll', t('NO_ROLL_RECORD'));
  }

  // --- 技能 ---
  const occ = (plan.skills && plan.skills.occupation) || {};
  const int = (plan.skills && plan.skills.interest) || {};
  const capOcc = plan.caps?.occupation_skill_max ?? r.caps.occupation_skill_max;
  const capInt = plan.caps?.interest_skill_max ?? r.caps.interest_skill_max;
  const allowed = job ? new Set(expandJobSkills(data, job)) : new Set();
  // 规则书：本职技能点也可以分配给信用等级（受职业信用区间约束）
  allowed.add('信用评级');

  let occUsed = 0;
  let intUsed = 0;
  const finals = {};

  for (const [name, pts] of Object.entries(occ)) {
    const s = data.skills[name];
    if (!s) {
      err(errors, 'SKILL_UNKNOWN', `skills.occupation.${name}`, t('SKILL_UNKNOWN', { name }));
      continue;
    }
    if (!Number.isInteger(pts) || pts < 0) {
      err(errors, 'POINTS_INVALID', `skills.occupation.${name}`, t('POINTS_INVALID', { name: L.skill(name), pts }));
      continue;
    }
    occUsed += pts;
    if (s.selectable === false) {
      err(errors, 'SKILL_NEEDS_FIELD', `skills.occupation.${name}`,
        t('SKILL_NEEDS_FIELD', { name: L.skill(name), example: L.skill(fieldExample(data, name)) }));
    }
    if (name === '克苏鲁神话') {
      err(errors, 'MYTHOS_FORBIDDEN', `skills.occupation.${name}`, t('MYTHOS_FORBIDDEN'));
    }
    if (job && !allowed.has(name)) {
      err(errors, 'PRO_SKILL_NOT_OCCUPATION', `skills.occupation.${name}`,
        t('PRO_SKILL_NOT_OCCUPATION', { name: L.skill(name), occupation: occName }));
    }
    if (s.eras && !s.eras.includes(era)) {
      err(errors, 'SKILL_ERA', `skills.occupation.${name}`,
        t('SKILL_ERA', { name: L.skill(name), eras: s.eras.join('/'), era }));
    }
    const base = skillBase(data, name, ch);
    const final = base + pts;
    finals[name] = final;
    if (final > capOcc) {
      err(errors, 'PRO_SKILL_CAP', `skills.occupation.${name}`,
        t('PRO_SKILL_CAP', { name: L.skill(name), final, base, pts, cap: capOcc }));
    }
  }

  for (const [name, pts] of Object.entries(int)) {
    const s = data.skills[name];
    if (!s) {
      err(errors, 'SKILL_UNKNOWN', `skills.interest.${name}`, t('SKILL_UNKNOWN', { name }));
      continue;
    }
    if (!Number.isInteger(pts) || pts < 0) {
      err(errors, 'POINTS_INVALID', `skills.interest.${name}`, t('POINTS_INVALID', { name: L.skill(name), pts }));
      continue;
    }
    intUsed += pts;
    if (s.selectable === false) {
      err(errors, 'SKILL_NEEDS_FIELD', `skills.interest.${name}`, t('SKILL_NEEDS_FIELD_INT', { name: L.skill(name) }));
    }
    if (name === '克苏鲁神话') {
      err(errors, 'MYTHOS_FORBIDDEN', `skills.interest.${name}`, t('MYTHOS_FORBIDDEN'));
    }
    if (s.eras && !s.eras.includes(era)) {
      err(errors, 'SKILL_ERA', `skills.interest.${name}`,
        t('SKILL_ERA', { name: L.skill(name), eras: s.eras.join('/'), era }));
    }
    const base = skillBase(data, name, ch);
    const final = base + pts + (occ[name] || 0);
    finals[name] = final;
    if (final > capInt) {
      err(errors, 'INT_SKILL_CAP', `skills.interest.${name}`,
        t('INT_SKILL_CAP', { name: L.skill(name), final, cap: capInt }));
    }
  }

  // 信用评级：职业点 + 兴趣点叠加，必须落在职业区间内
  const creditPts = (occ['信用评级'] || 0) + (int['信用评级'] || 0);
  let creditFinal = creditPts;
  if (plan.credit !== undefined && plan.credit !== null) {
    // 房规：信用评级不花技能点，直接在职业区间内定值
    if (!Number.isInteger(plan.credit) || plan.credit < 0 || plan.credit > 99) {
      err(errors, 'CREDIT_INVALID', 'credit', t('CREDIT_INVALID', { value: plan.credit }));
    } else if (creditPts > 0) {
      err(errors, 'CREDIT_BOTH', 'credit', t('CREDIT_BOTH', { credit: plan.credit, pts: creditPts }));
    } else {
      creditFinal = plan.credit;
      warn(warnings, 'CREDIT_DIRECT_VALUE', 'credit', t('CREDIT_DIRECT_VALUE', { value: creditFinal }));
    }
  }
  finals['信用评级'] = creditFinal;
  if (job && Array.isArray(job.credit) && job.credit.length === 2) {
    const [lo, hi] = job.credit;
    if (creditFinal < lo) {
      err(errors, 'CREDIT_TOO_LOW', 'credit_rating', t('CREDIT_TOO_LOW', { value: creditFinal, occupation: occName, lo }));
    }
    if (creditFinal > hi) {
      err(errors, 'CREDIT_TOO_HIGH', 'credit_rating', t('CREDIT_TOO_HIGH', { value: creditFinal, occupation: occName, hi }));
    }
  }

  // --- 点数预算 ---
  let occBudget = null;
  if (job) {
    const p = occPoints(data, job, ch, plan.formula_choice);
    occBudget = p.total;
    const formulaText = L.formulaText(job);
    if (p.needsChoice) {
      warn(warnings, 'FORMULA_CHOICE_MISSING', 'formula_choice',
        t('FORMULA_CHOICE_MISSING', { occupation: occName, formula: formulaText }));
    }
    if (occUsed > p.total) {
      err(errors, 'PRO_POINTS_OVER', 'skills.occupation',
        t('PRO_POINTS_OVER', { used: occUsed, total: p.total, formula: formulaText }));
    }
  }
  const intBudget = Number.isInteger(ch.int) ? ch.int * 2 : 0;
  if (intUsed > intBudget) {
    err(errors, 'INT_POINTS_OVER', 'skills.interest', t('INT_POINTS_OVER', { used: intUsed, budget: intBudget }));
  }

  // --- 武器 ---
  for (const [i, w] of (plan.weapons || []).entries()) {
    if (w.skill && !data.skills[w.skill]) {
      err(errors, 'WEAPON_SKILL_UNKNOWN', `weapons[${i}].skill`,
        t('WEAPON_SKILL_UNKNOWN', { weapon: w.name, skill: w.skill }));
    }
  }

  // --- 职业说明里的几选一：同一组投了多项 ---
  if (job) {
    for (const g of pickOneGroups(data, job)) {
      const picked = Object.entries(occ)
        .filter(([n, p]) => p > 0 && g.cands.has(n))
        .map(([n]) => n);
      if (picked.length > g.allowed) {
        warn(warnings, 'OCC_PICK_ONE_OVER', 'skills.occupation',
          t('OCC_PICK_ONE_OVER', {
            occupation: occName,
            label: L.pickOneLabel(g),
            allowed: g.allowed,
            count: picked.length,
            picked: L.list(picked.map(L.skill)),
          }));
      }
    }
  }

  // --- 已知分歧与数据来源提醒（按条件触发，避免无关警告刷屏） ---
  const allocated = new Set([...Object.keys(occ), ...Object.keys(int)]);
  const bandNow = Number.isInteger(age) ? ageBand(r, age) : null;
  const conds = {
    age_15_19: Boolean(bandNow && bandNow.min === 15),
    skill_survival: [...allocated].some((n) => n === '生存' || n.startsWith('生存(')),
  };
  for (const d of r.known_discrepancies || []) {
    if (d.when && !conds[d.when]) continue;
    warn(warnings, 'KNOWN_DISCREPANCY', d.field, L.discrepancy(d.field, d.message));
  }
  // 上限是房规：plan 显式给了 caps 视为玩家/守密人已认可，不再提醒
  if (!plan.caps && r.caps) {
    warn(warnings, 'CAPS_ARE_HOUSE_RULE', 'caps', t('CAPS_ARE_HOUSE_RULE', { capOcc, capInt }));
  }

  // --- 人设来源（照用户本人车卡时）---
  if (plan.persona && plan.persona.confirmed !== true) {
    err(errors, 'PERSONA_NOT_CONFIRMED', 'persona.confirmed',
      t('PERSONA_NOT_CONFIRMED', { source: plan.persona.source || (L.isEn ? 'not stated' : '未注明') }));
  }

  // --- 可追溯性 ---
  const rationale = plan.rationale || {};
  if (Object.keys(rationale).length < 3) {
    warn(warnings, 'RATIONALE_THIN', 'rationale', t('RATIONALE_THIN', { count: Object.keys(rationale).length }));
  }

  const out = {
    valid: errors.length === 0,
    errors,
    warnings,
    derived,
    budget: {
      occupation: occBudget !== null ? { total: occBudget, used: occUsed, remaining: occBudget - occUsed } : null,
      interest: { total: intBudget, used: intUsed, remaining: intBudget - intUsed },
    },
    skill_finals: finals,
  };
  if (L.isEn) {
    out.lang = 'en';
    out.skill_finals_en = Object.fromEntries(Object.entries(finals).map(([k, v]) => [L.skill(k), v]));
    if (L.missing.size) out.untranslated = [...L.missing];
  }
  return out;
}
