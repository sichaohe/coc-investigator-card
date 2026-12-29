#!/usr/bin/env node
// 把 trpg-saikou（GPL-3.0）的 COC 7 版技能/职业数据转成本引擎用的 JSON。
//
// 本脚本只读写文件，不联网、不起子进程：上游文件请先自己下载到 --src 目录。
//
//   mkdir -p .cache/trpg-saikou && cd .cache/trpg-saikou
//   for f in skill job; do
//     curl -sSL -o $f.ts \
//       https://raw.githubusercontent.com/masquevil/trpg-saikou/master/src/apps/coc-card/constants/$f.ts
//   done
//   cd -
//
//   node --experimental-strip-types tools/build-data.mjs
//
// 在仓库根目录运行：上游文件固定读 .cache/trpg-saikou/，产物固定写 data/。
//
// 参数：
//   --ref <ref>   记进 data-source.json 的上游 ref，默认 master
//
// 产物 skills.json / jobs.json 是上游数据的派生作品，按 GPL-3.0 处理，
// 因此不随本仓库（MIT）分发；本脚本只含本仓库自己的归一化与修正规则。

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// ---------- 固定约定路径（不接命令行参数，避免把任意路径当代码执行） ----------
const SRC_DIR = '.cache/trpg-saikou';
const OUT_DIR = 'data';

const argv = process.argv.slice(2);
const refIdx = argv.indexOf('--ref');
const REF = refIdx >= 0 && argv[refIdx + 1] ? argv[refIdx + 1] : 'master';

const UPSTREAM = {
  repo: 'masquevil/trpg-saikou',
  license: 'GPL-3.0',
  files: {
    'skill.ts': 'src/apps/coc-card/constants/skill.ts',
    'job.ts': 'src/apps/coc-card/constants/job.ts',
  },
};

// ---------- 本仓库自己的归一化与修正（不含上游数据） ----------
// 规范名以官方中文 7 版卡的写法为准
const BASE_RENAMES = { 技艺: '艺术/手艺', 外语: '语言', 操作重型机械: '操纵重机' };
const CHILD_RENAMES = { '步/霰': '步枪/霰弹枪' };
// 上游把「生存」基础值写成 5，官方 7 版是 10
const BASE_FIXES = [{ match: (n) => n === '生存' || n.startsWith('生存('), base: 10 }];
// 职业表引用了但上游技能表没有的真实专精
const EXTRA_SKILLS = { '艺术/手艺(文学)': { base: 5, group: '艺术/手艺' } };
// 译名变体 -> 规范名
const SKILL_ALIASES = { '生存(高山/冰山)': '生存(高山)' };
// 上游职业表里的「任选其一」占位符 -> 具体专精（不是真实技能名，引擎按 placeholders 展开）
const PLACEHOLDERS = {
  '艺术/手艺(木工、焊接、管道工等)': ['艺术/手艺(木工)', '艺术/手艺(焊接)', '艺术/手艺(管道工)'],
  '艺术/手艺(生活类，如烹饪、裁缝、理发)': ['艺术/手艺(烹饪)', '艺术/手艺(裁缝)', '艺术/手艺(理发)'],
  '艺术/手艺(表演类，如表演、演唱、喜剧等)': ['艺术/手艺(表演)', '艺术/手艺(音乐)'],
};
// 上游 initPlaceholder -> 引擎的动态值标记
const DYNAMIC = { '1/2敏捷': 'dex_half', 教育: 'edu' };

const ATTR_LABEL = {
  str: '力量', con: '体质', siz: '体型', dex: '敏捷',
  app: '外貌', int: '智力', pow: '意志', edu: '教育',
};

const canonBase = (n) => {
  const t = String(n).replace(/Ω/g, '').trim();
  if (BASE_RENAMES[t]) return BASE_RENAMES[t];
  const m = t.match(/^(技艺|外语)\((.+)\)$/);
  if (m) return `${BASE_RENAMES[m[1]]}(${m[2]})`;
  return t;
};
const canonChild = (parentRaw, childRaw) => {
  const c = CHILD_RENAMES[String(childRaw).trim()] || String(childRaw).trim();
  return `${canonBase(parentRaw)}(${c})`;
};

const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// ---------- 读上游文件 ----------
const srcDir = SRC_DIR;
const hashes = {};
for (const name of Object.keys(UPSTREAM.files)) {
  const p = join(srcDir, name);
  if (!existsSync(p)) {
    console.error(`缺少上游文件：${p}`);
    process.exit(2);
  }
  hashes[name] = sha256(readFileSync(p));
}

let upstreamSkills;
let upstreamJobs;
try {
  ({ skills: upstreamSkills } = await import(pathToFileURL(join(srcDir, 'skill.ts')).href));
  ({ jobs: upstreamJobs } = await import(pathToFileURL(join(srcDir, 'job.ts')).href));
} catch (e) {
  if (e && (e.code === 'ERR_UNKNOWN_FILE_EXTENSION' || /Unknown file extension/.test(String(e.message)))) {
    console.error('当前 Node 不能直接 import .ts。请用 Node ≥ 22.6 并加 --experimental-strip-types 重跑。');
    process.exit(2);
  }
  throw e;
}

// ---------- 构建技能表 ----------
function buildSkills(list) {
  const skills = {};
  const groupChildren = {}; // 规范组名 -> [子技能名]
  for (const s of list) {
    if (!s.name && (!s.group || !s.group.skills.length)) continue; // 上游的「自定义技能」空位
    const raw = String(s.name);
    const name = canonBase(raw);
    const modern = raw.includes('Ω');
    if (s.group && s.group.skills.length) {
      const children = [];
      skills[name] = { base: s.init ?? 0, group: name, selectable: false };
      if (modern) skills[name].eras = ['modern'];
      for (const c of s.group.skills) {
        const cn = canonChild(raw, c.name);
        const entry = { base: c.init ?? s.init ?? 0, group: name };
        if (modern) entry.eras = ['modern'];
        skills[cn] = entry;
        children.push(cn);
      }
      groupChildren[name] = children;
    } else {
      const entry = { base: s.init ?? 0 };
      if (s.initPlaceholder && DYNAMIC[s.initPlaceholder]) entry.dynamic = DYNAMIC[s.initPlaceholder];
      if (modern) entry.eras = ['modern'];
      skills[name] = entry;
    }
  }
  for (const fix of BASE_FIXES) {
    for (const [n, e] of Object.entries(skills)) if (fix.match(n)) e.base = fix.base;
  }
  for (const [n, e] of Object.entries(EXTRA_SKILLS)) if (!skills[n]) skills[n] = { ...e };
  for (const [alias, target] of Object.entries(SKILL_ALIASES)) {
    if (skills[target]) skills[alias] = { ...skills[target], alias_of: target };
  }
  return { skills, groupChildren };
}

// ---------- 构建职业表 ----------
function renderUnit(u) {
  if (typeof u === 'string') return canonBase(u);
  const [k, v] = Object.entries(u)[0];
  const base = canonBase(k);
  if (PLACEHOLDERS[base]) return base;
  return v === '' ? `${base}(任一)` : `${base}(${CHILD_RENAMES[v] || v})`;
}

function expandUnit(u, skills, groupChildren, jobName, problems, usedPlaceholders) {
  if (Array.isArray(u)) {
    const keys = [];
    const cands = [];
    for (const m of u) {
      const r = expandUnit(m, skills, groupChildren, jobName, problems, usedPlaceholders);
      for (const k of r.keys) if (!keys.includes(k)) keys.push(k);
      for (const c of r.cands) if (!cands.includes(c)) cands.push(c);
    }
    return { keys, cands };
  }
  if (typeof u === 'string') {
    const n = canonBase(u);
    if (PLACEHOLDERS[n]) {
      usedPlaceholders[n] = PLACEHOLDERS[n];
      return { keys: [n], cands: [...PLACEHOLDERS[n]] };
    }
    if (skills[n] && skills[n].selectable === false && groupChildren[n]) {
      return { keys: [...groupChildren[n]], cands: [...groupChildren[n]] };
    }
    if (!skills[n]) problems.push(`${jobName}: 技能表里没有「${n}」`);
    return { keys: [n], cands: [n] };
  }
  const [k, v] = Object.entries(u)[0];
  const base = canonBase(k);
  // 占位符：上游写成 { '技艺(木工、焊接、管道工等)': '' }
  if (PLACEHOLDERS[base]) {
    usedPlaceholders[base] = PLACEHOLDERS[base];
    return { keys: [base], cands: [...PLACEHOLDERS[base]] };
  }
  const children = groupChildren[base];
  if (!children) {
    problems.push(`${jobName}: 「${base}」不是带子技能的分组`);
    return { keys: [], cands: [] };
  }
  if (v === '') return { keys: [...children], cands: [...children] };
  let target = canonChild(k, v);
  if (!skills[target] && SKILL_ALIASES[target]) target = SKILL_ALIASES[target];
  if (!skills[target]) {
    problems.push(`${jobName}: 分组「${base}」里没有子技能「${v}」`);
    return { keys: [], cands: [] };
  }
  return { keys: [target], cands: [target] };
}

function formulaText(point) {
  return point
    .map((group) => {
      const parts = group.map(([a, m]) => `${ATTR_LABEL[a] || a.toUpperCase()}×${m}`);
      return parts.length > 1 ? `(${parts.join(' 或 ')})` : parts[0];
    })
    .join(' + ');
}

function buildJobs(list, skills, groupChildren) {
  const jobs = {};
  const problems = [];
  const usedPlaceholders = {};
  for (const j of list) {
    const allowed = [];
    const groupsByKey = new Map(); // 候选集合 -> { label, candidates, allowed }
    const desc = [];
    for (const u of j.skills) {
      const { keys, cands } = expandUnit(u, skills, groupChildren, j.name, problems, usedPlaceholders);
      for (const k of keys) if (!allowed.includes(k)) allowed.push(k);
      const isPickOne =
        Array.isArray(u) ||
        (typeof u === 'object' && Object.values(u)[0] === '') ||
        (typeof u === 'string' && Boolean(PLACEHOLDERS[canonBase(u)]));
      const label = Array.isArray(u) ? `(${u.map(renderUnit).join(' 或 ')})` : renderUnit(u);
      desc.push(label);
      if (isPickOne && cands.length > 1) {
        const key = [...cands].sort().join('|');
        if (!groupsByKey.has(key)) groupsByKey.set(key, { label, candidates: [...cands], allowed: 0 });
        groupsByKey.get(key).allowed += 1;
      }
    }
    jobs[j.name] = {
      formula: j.point.map((group) => group.map(([attr, mult]) => ({ attr, mult }))),
      formula_text: formulaText(j.point),
      credit: [...j.wealth],
      skills: allowed,
      skill_description: desc.join('，'),
      pick_one: [...groupsByKey.values()],
    };
  }
  return { jobs, problems, usedPlaceholders };
}

// ---------- 主流程 ----------
const { skills, groupChildren } = buildSkills(upstreamSkills);
const { jobs, problems, usedPlaceholders } = buildJobs(upstreamJobs, skills, groupChildren);

if (problems.length) {
  console.error(`发现 ${problems.length} 处悬空引用，先修转换规则或换上游 ref：`);
  for (const p of problems.slice(0, 40)) console.error('  ' + p);
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(join(OUT_DIR, 'skills.json'), JSON.stringify(skills, null, 1));
writeFileSync(join(OUT_DIR, 'jobs.json'), JSON.stringify({ jobs, placeholders: usedPlaceholders }, null, 1));
writeFileSync(
  join(OUT_DIR, 'data-source.json'),
  JSON.stringify(
    {
      upstream: UPSTREAM.repo,
      upstream_license: UPSTREAM.license,
      ref: REF,
      files: Object.fromEntries(
        Object.entries(UPSTREAM.files).map(([n, p]) => [p, { sha256: hashes[n] }]),
      ),
      note: 'skills.json / jobs.json 是上游数据的派生作品，按 GPL-3.0 处理；本仓库（MIT）不分发这两个文件。',
    },
    null,
    1,
  ),
);

console.log(`skills: ${Object.keys(skills).length}（其中组基 ${Object.keys(groupChildren).length} 个，不可直接投点）`);
console.log(`jobs:   ${Object.keys(jobs).length}`);
console.log(`pick_one 组合计: ${Object.values(jobs).reduce((a, j) => a + j.pick_one.length, 0)}`);
console.log(`输出: ${OUT_DIR}`);
