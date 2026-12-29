#!/usr/bin/env node
// 主 CLI：查职业/技能、校验 plan、渲染 HTML 卡、生成抄卡清单。
// 规则与数据全部来自 data/*.json；本文件不含任何规则数字。
import { readFileSync, writeFileSync } from 'node:fs';
import { loadData, ATTRS, verify, skillBase, occPoints, expandJobSkills, computeDerived, pickOneGroups } from './lib/rules.js';

const USAGE = `用法: node scripts/coc.js <子命令>

  skills [--era 1920s|modern]     列出技能表与基础值（组基会标注不可直接投点）
  jobs   [--era 1920s|modern]     列出全部职业名
  job <职业名>                     职业详情：点数公式、信用区间、本职技能（含基础值）、几选一结构
  verify <plan.json>              校验 plan，输出 valid / errors / warnings / derived / budget
  render <plan.json> -o out.html  渲染可打印的 A4 角色卡（先 verify，不通过则拒绝渲染）
  sheet  <plan.json> [-o out.md]  输出按官方卡栏目顺序排列的抄卡清单（Markdown）

--era 只影响现代专有技能（电子学 / 计算机使用）的过滤，默认不过滤。`;

function parse(argv) {
  const pos = [];
  const flags = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--era') flags.era = argv[++i];
    else if (a === '-o' || a === '--out') flags.out = argv[++i];
    else if (a === '--style') flags.style = argv[++i];
    else if (a === '--help' || a === '-h') flags.help = true;
    else pos.push(a);
  }
  return { cmd: pos[0], args: pos.slice(1), flags };
}

const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function eraOk(skill, era) {
  if (!era || !skill.eras) return true;
  return skill.eras.includes(era);
}

function cmdSkills(data, flags) {
  const era = flags.era;
  const rows = Object.entries(data.skills)
    .filter(([, s]) => eraOk(s, era))
    .map(([name, s]) => ({
      name,
      base: s.dynamic === 'dex_half' ? 'DEX/2' : s.dynamic === 'edu' ? 'EDU' : s.base,
      group: s.group || null,
      selectable: s.selectable !== false,
      eras: s.eras || ['1920s', 'modern'],
      alias_of: s.alias_of || null,
    }));
  console.log(JSON.stringify(rows, null, 1));
}

function cmdJobs(data, flags) {
  const era = flags.era;
  const names = Object.keys(data.jobs.jobs).filter((n) => {
    if (!era) return true;
    const job = data.jobs.jobs[n];
    return expandJobSkills(data, job).some((s) => eraOk(data.skills[s] || {}, era));
  });
  console.log(JSON.stringify(names, null, 1));
}

function cmdJob(data, args, flags) {
  const name = args[0];
  const job = data.jobs.jobs[name];
  if (!job) {
    console.error(`职业表里没有「${name}」。用 \`node scripts/coc.js jobs\` 看可选职业。`);
    process.exit(2);
  }
  const expanded = expandJobSkills(data, job);
  console.log(JSON.stringify({
    name,
    formula_text: job.formula_text,
    formula: job.formula,
    credit_range: job.credit,
    skill_description: job.skill_description,
    pick_one: pickOneGroups(data, job).map((g) => ({
      label: g.label,
      allowed: g.allowed,
      candidates: [...g.cands],
    })),
    occupation_skills: expanded.map((s) => ({
      name: s,
      base: data.skills[s] ? (data.skills[s].dynamic === 'dex_half' ? 'DEX/2' : data.skills[s].dynamic === 'edu' ? 'EDU' : data.skills[s].base) : null,
      selectable: data.skills[s] ? data.skills[s].selectable !== false : false,
      era_ok: eraOk(data.skills[s] || {}, flags.era),
    })),
    note: 'formula 每组是一组「几选一」，verify 时用 plan.formula_choice 指定每组选哪项（顺序与 formula 一致）。pick_one 是 skill_description 里的「任一 / 或」结构：同一组至多投 allowed 项职业点，verify 会检查。',
  }, null, 1));
}

function loadPlan(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    console.error(`读不出 plan ${path}: ${e.message}`);
    process.exit(2);
  }
}

function cmdVerify(data, args) {
  const plan = loadPlan(args[0]);
  const res = verify(data, plan);
  console.log(JSON.stringify(res, null, 1));
  process.exit(res.valid ? 0 : 1);
}

// ---- 技能汇总 ----
function collectSkills(data, plan, ch) {
  const occ = (plan.skills && plan.skills.occupation) || {};
  const int = (plan.skills && plan.skills.interest) || {};
  const names = new Set([...Object.keys(occ), ...Object.keys(int)]);
  const rows = [];
  for (const name of names) {
    const s = data.skills[name];
    if (!s) continue;
    const base = skillBase(data, name, ch);
    const o = occ[name] || 0;
    const i = int[name] || 0;
    const final = base + o + i;
    rows.push({ name, base, occ: o, int: i, final, half: Math.floor(final / 2), fifth: Math.floor(final / 5) });
  }
  rows.sort((a, b) => b.final - a.final || a.name.localeCompare(b.name, 'zh'));
  return rows;
}

const BG_FIELDS = [
  ['appearance', '形象描述'],
  ['trait', '特质'],
  ['belief', '思想与信念'],
  ['scar', '创伤和疤痕'],
  ['important_person', '重要之人'],
  ['phobia', '恐惧症和躁狂症'],
  ['important_place', '意义非凡之地'],
  ['books_magic', '典籍、法术和神话遗物'],
  ['treasure', '宝贵之物'],
  ['third_contact', '第三类接触'],
];

function cmdRender(data, args, flags) {
  const plan = loadPlan(args[0]);
  const res = verify(data, plan);
  if (!res.valid) {
    console.error('校验未通过，拒绝渲染。先修这些：');
    for (const e of res.errors) console.error(`  [${e.code}] ${e.field}: ${e.message}`);
    process.exit(1);
  }
  const ch = plan.characteristics;
  const b = plan.basic || {};
  const d = res.derived;
  const rows = collectSkills(data, plan, ch);
  const mono = flags.style === 'mono';

  const attrRows = ATTRS.map((a) => {
    const label = data.rules.characteristics[a].label;
    const v = ch[a];
    return `<tr><th>${esc(label)} <span class="k">${a.toUpperCase()}</span></th><td class="n">${v}</td><td class="n">${Math.floor(v / 2)}</td><td class="n">${Math.floor(v / 5)}</td></tr>`;
  }).join('');

  const skillRows = rows.map((r) => `<tr>
      <td>${esc(r.name)}</td>
      <td class="n">${r.base}</td><td class="n">${r.occ || ''}</td><td class="n">${r.int || ''}</td>
      <td class="n b">${r.final}</td><td class="n">${r.half}</td><td class="n">${r.fifth}</td>
    </tr>`).join('');

  const weaponRows = (plan.weapons || []).map((w) => `<tr>
      <td>${esc(w.name)}</td><td>${esc(w.skill)}</td>
      <td class="n">${esc(w.regular ?? '')}</td><td class="n">${esc(w.hard ?? '')}</td><td class="n">${esc(w.extreme ?? '')}</td>
      <td>${esc(w.damage)}</td><td>${esc(w.range)}</td><td class="n">${esc(w.attacks)}</td><td class="n">${esc(w.ammo)}</td><td class="n">${esc(w.malf)}</td>
    </tr>`).join('');

  const bgBlocks = BG_FIELDS.map(([k, label]) => {
    const v = (plan.background || {})[k] || '';
    return `<div class="bg"><div class="bg-h">${esc(label)}</div><div class="bg-b">${esc(v) || '&nbsp;'}</div></div>`;
  }).join('');

  const items = (plan.items || []).map((x) => `<li>${esc(x)}</li>`).join('');
  const assets = plan.assets || {};
  const comps = (plan.companions || []).map((c) => `<tr><td>${esc(c.char)}</td><td>${esc(c.player)}</td></tr>`).join('');

  const warnHtml = res.warnings.length
    ? `<div class="warn"><b>建卡备注（需与守密人确认）</b><ul>${res.warnings.map((w) => `<li>${esc(w.message)}</li>`).join('')}</ul></div>`
    : '';

  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<title>${esc(b.name || '调查员')} · COC 7e 角色卡</title>
<style>
:root{--ink:#1a1a1a;--line:#999;--soft:#f4f4f2;--accent:${mono ? '#000' : '#2f5d4a'};}
*{box-sizing:border-box}
body{margin:0;font-family:"PingFang SC","Noto Sans CJK SC","Microsoft YaHei",sans-serif;color:var(--ink);font-size:11px;line-height:1.45}
.page{width:210mm;min-height:297mm;padding:12mm;margin:0 auto;page-break-after:always}
.page:last-child{page-break-after:auto}
h1{font-size:20px;margin:0 0 2px}
h2{font-size:13px;margin:10px 0 4px;padding:2px 6px;background:var(--accent);color:#fff}
.sub{color:#555;font-size:10px;margin-bottom:6px}
table{width:100%;border-collapse:collapse;margin-bottom:4px}
th,td{border:1px solid var(--line);padding:2px 4px;vertical-align:top}
th{background:var(--soft);font-weight:600;text-align:left;white-space:nowrap}
td.n{text-align:right;font-variant-numeric:tabular-nums;width:34px}
td.b{font-weight:700}
.k{color:#666;font-weight:400;font-size:9px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:6px}
.info td{border:none;padding:1px 0}
.info td.l{width:52px;color:#555}
.attr td.n{width:40px}
.bg{border:1px solid var(--line);margin-bottom:4px}
.bg-h{background:var(--soft);padding:2px 4px;font-weight:600;border-bottom:1px solid var(--line)}
.bg-b{padding:4px;min-height:38px;white-space:pre-wrap}
ul{margin:2px 0 2px 16px;padding:0}
li{margin:1px 0}
.warn{border:1px solid var(--line);padding:4px 6px;margin-top:8px;background:var(--soft)}
.warn ul{margin:2px 0 0 16px}
.meta{color:#666;font-size:9px;margin-top:6px}
@media print{.page{margin:0;padding:10mm}}
</style></head><body>

<div class="page">
  <h1>${esc(b.name || '未命名调查员')}</h1>
  <div class="sub">${esc(b.occupation || '')} · ${esc(b.era || '')} · COC 7e${mono ? ' · 黑白打印版' : ''}</div>

  <h2>基本资料</h2>
  <table class="info">
    <tr><td class="l">姓名</td><td>${esc(b.name)}</td><td class="l">玩家</td><td>${esc(b.player)}</td></tr>
    <tr><td class="l">职业</td><td>${esc(b.occupation)}</td><td class="l">年龄</td><td>${esc(b.age)}</td></tr>
    <tr><td class="l">性别</td><td>${esc(b.gender)}</td><td class="l">住所</td><td>${esc(b.residence)}</td></tr>
    <tr><td class="l">出身</td><td>${esc(b.birthplace)}</td><td class="l">时代</td><td>${esc(b.era)}</td></tr>
  </table>

  <h2>属性</h2>
  <table class="attr">
    <tr><th>属性</th><th>全值</th><th>半值</th><th>五分之一</th></tr>
    ${attrRows}
  </table>

  <h2>派生值</h2>
  <table>
    <tr><th>生命值 HP</th><th>魔法值 MP</th><th>理智 SAN</th><th>幸运</th><th>移动 MOV</th><th>伤害加值 DB</th><th>体格 Build</th><th>闪避</th><th>母语</th></tr>
    <tr><td class="n b">${d.hp}</td><td class="n b">${d.mp}</td><td class="n b">${d.san}</td><td class="n b">${plan.luck}</td>
        <td class="n b">${d.mov}</td><td class="n">${esc(d.db)}</td><td class="n">${d.build}</td>
        <td class="n">${d.dodge}</td><td class="n">${d.own_language}</td></tr>
  </table>

  <h2>技能（${rows.length} 项有投入）</h2>
  <table>
    <tr><th>技能</th><th>基础</th><th>职业点</th><th>兴趣点</th><th>最终</th><th>半值</th><th>五分之一</th></tr>
    ${skillRows}
  </table>

  <h2>武器</h2>
  <table>
    <tr><th>武器</th><th>技能</th><th>常规</th><th>困难</th><th>极难</th><th>伤害</th><th>射程</th><th>次数</th><th>弹容量</th><th>故障值</th></tr>
    ${weaponRows || '<tr><td colspan="10">无</td></tr>'}
  </table>
  ${warnHtml}
  <div class="meta">掷骰：${esc(plan.roll ? `${plan.roll.rng}${plan.roll.seed ? ` seed=${plan.roll.seed}` : ''}` : '无记录')} · 职业点 ${res.budget.occupation ? `${res.budget.occupation.used}/${res.budget.occupation.total}` : '—'} · 兴趣点 ${res.budget.interest.used}/${res.budget.interest.total}</div>
</div>

<div class="page">
  <h1>${esc(b.name || '未命名调查员')} · 背景</h1>
  <div class="sub">${esc(b.occupation || '')} · ${esc(b.era || '')}</div>

  <h2>背景故事</h2>
  ${bgBlocks}

  <h2>装备和物品</h2>
  <ul>${items || '<li>无</li>'}</ul>

  <h2>资产</h2>
  <table class="info">
    <tr><td class="l">消费水平</td><td>${esc(assets.spending_level)}</td></tr>
    <tr><td class="l">现金</td><td>${esc(assets.cash)}</td></tr>
    <tr><td class="l">资产</td><td>${esc(assets.assets)}</td></tr>
    <tr><td class="l">备注</td><td>${esc(assets.notes)}</td></tr>
  </table>

  <h2>调查员同伴</h2>
  <table><tr><th>角色</th><th>玩家</th></tr>${comps || '<tr><td colspan="2">无</td></tr>'}</table>

  ${(plan.background && plan.background.description) ? `<h2>个人介绍</h2><div class="bg"><div class="bg-b">${esc(plan.background.description)}</div></div>` : ''}
  <div class="meta">由 coc-investigator-card skill 生成 · 规则数值以 data/*.json 为准 · 建卡前请与守密人确认房规</div>
</div>
</body></html>
`;

  const out = flags.out || 'investigator_card.html';
  writeFileSync(out, html, 'utf8');
  console.log(`角色卡已生成: ${out}`);
  if (res.warnings.length) {
    console.error(`注意：${res.warnings.length} 条备注需与守密人确认（已写进卡片）。`);
  }
}

function cmdSheet(data, args, flags) {
  const plan = loadPlan(args[0]);
  const res = verify(data, plan);
  const ch = plan.characteristics;
  const b = plan.basic || {};
  const d = res.derived;
  const rows = collectSkills(data, plan, ch);
  const L = [];

  L.push(`# 抄卡清单 · ${b.name || '未命名调查员'}`);
  L.push('');
  L.push('> 按官方角色卡的栏目顺序排列。逐栏手抄到卡上即可。');
  L.push('');
  L.push('## 一、基本资料');
  L.push('| 栏位 | 填入 |');
  L.push('|---|---|');
  for (const [k, label] of [['name', '姓名'], ['player', '玩家'], ['occupation', '职业'], ['age', '年龄'], ['gender', '性别'], ['residence', '住所'], ['birthplace', '出身']]) {
    L.push(`| ${label} | ${b[k] ?? ''} |`);
  }
  L.push('');
  L.push('## 二、属性（全值 / 半值 / 五分之一）');
  L.push('| 属性 | 全值 | 半值 | 五分之一 |');
  L.push('|---|---|---|---|');
  for (const a of ATTRS) {
    const v = ch[a];
    L.push(`| ${data.rules.characteristics[a].label} ${a.toUpperCase()} | ${v} | ${Math.floor(v / 2)} | ${Math.floor(v / 5)} |`);
  }
  L.push('');
  L.push('## 三、派生值');
  L.push('| 栏位 | 填入 |');
  L.push('|---|---|');
  L.push(`| 生命值 HP | ${d.hp} |`);
  L.push(`| 魔法值 MP | ${d.mp} |`);
  L.push(`| 理智 SAN | ${d.san} |`);
  L.push(`| 幸运 | ${plan.luck} |`);
  L.push(`| 移动 MOV | ${d.mov} |`);
  L.push(`| 伤害加值 DB | ${d.db} |`);
  L.push(`| 体格 Build | ${d.build} |`);
  L.push(`| 闪避 | ${d.dodge} |`);
  L.push(`| 母语 | ${d.own_language} |`);
  L.push('');
  L.push('## 四、技能');
  L.push('> 有投入的技能按最终值降序。基础值一栏供核对；未列出的技能保持卡上印的基础值。');
  L.push('');
  L.push('| 技能 | 基础 | 职业点 | 兴趣点 | 最终 | 半值 | 五分之一 |');
  L.push('|---|---|---|---|---|---|---|');
  for (const r of rows) {
    L.push(`| ${r.name} | ${r.base} | ${r.occ || ''} | ${r.int || ''} | **${r.final}** | ${r.half} | ${r.fifth} |`);
  }
  L.push('');
  L.push('## 五、武器');
  L.push('| 武器 | 技能 | 常规 | 困难 | 极难 | 伤害 | 射程 | 次数 | 弹容量 | 故障值 |');
  L.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const w of plan.weapons || []) {
    L.push(`| ${w.name ?? ''} | ${w.skill ?? ''} | ${w.regular ?? ''} | ${w.hard ?? ''} | ${w.extreme ?? ''} | ${w.damage ?? ''} | ${w.range ?? ''} | ${w.attacks ?? ''} | ${w.ammo ?? ''} | ${w.malf ?? ''} |`);
  }
  if (!(plan.weapons || []).length) L.push('| 无 | | | | | | | | | |');
  L.push('');
  L.push('## 六、背景故事');
  for (const [k, label] of BG_FIELDS) {
    L.push(`**${label}**：${(plan.background || {})[k] || '（空）'}`);
    L.push('');
  }
  if ((plan.background || {}).description) {
    L.push(`**个人介绍**：${plan.background.description}`);
    L.push('');
  }
  L.push('## 七、装备和物品');
  for (const x of plan.items || []) L.push(`- ${x}`);
  if (!(plan.items || []).length) L.push('- （无）');
  L.push('');
  L.push('## 八、资产');
  const as = plan.assets || {};
  L.push(`- 消费水平：${as.spending_level ?? ''}`);
  L.push(`- 现金：${as.cash ?? ''}`);
  L.push(`- 资产：${as.assets ?? ''}`);
  if (as.notes) L.push(`- 备注：${as.notes}`);
  L.push('');
  L.push('## 九、调查员同伴');
  for (const c of plan.companions || []) L.push(`- 角色 ${c.char ?? ''} / 玩家 ${c.player ?? ''}`);
  if (!(plan.companions || []).length) L.push('- （无）');
  L.push('');
  if (res.warnings.length) {
    L.push('## 十、需与守密人确认');
    for (const w of res.warnings) L.push(`- ${w.message}`);
    L.push('');
  }
  if (!res.valid) {
    L.push('## 校验未通过（先修再抄）');
    for (const e of res.errors) L.push(`- [${e.code}] ${e.field}: ${e.message}`);
    L.push('');
  }
  const text = L.join('\n');
  if (flags.out) {
    writeFileSync(flags.out, text + '\n');
    console.error(`抄卡清单已写入 ${flags.out}`);
  } else {
    console.log(text);
  }
}

function main() {
  const { cmd, args, flags } = parse(process.argv);
  if (flags.help || !cmd) {
    console.log(USAGE);
    return;
  }
  const data = loadData();
  switch (cmd) {
    case 'skills': return cmdSkills(data, flags);
    case 'jobs': return cmdJobs(data, flags);
    case 'job': return cmdJob(data, args, flags);
    case 'verify': return cmdVerify(data, args);
    case 'render': return cmdRender(data, args, flags);
    case 'sheet': return cmdSheet(data, args, flags);
    default:
      console.error(`未知子命令: ${cmd}\n`);
      console.error(USAGE);
      process.exit(2);
  }
}

main();
