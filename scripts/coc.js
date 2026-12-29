#!/usr/bin/env node
// 主 CLI：查职业/技能、校验 plan、渲染 HTML 卡、生成抄卡清单。
// 规则与数据全部来自 data/*.json；本文件不含任何规则数字。
// --lang 只切换显示语言（中文键始终是规范键），判定逻辑不受影响。
import { readFileSync, writeFileSync } from 'node:fs';
import { loadData, ATTRS, verify, skillBase, expandJobSkills, pickOneGroups } from './lib/rules.js';
import { createI18n, LANGS } from './lib/i18n.js';

function parse(argv) {
  const pos = [];
  const flags = {};
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--era') flags.era = argv[++i];
    else if (a === '-o' || a === '--out') flags.out = argv[++i];
    else if (a === '--style') flags.style = argv[++i];
    else if (a === '--lang') flags.lang = argv[++i];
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

function baseText(s) {
  if (!s) return null;
  return s.dynamic === 'dex_half' ? 'DEX/2' : s.dynamic === 'edu' ? 'EDU' : s.base;
}

function cmdSkills(data, flags, L) {
  const era = flags.era;
  const rows = Object.entries(data.skills)
    .filter(([, s]) => eraOk(s, era))
    .map(([key, s]) => ({
      key,
      name: L.skill(key),
      base: baseText(s),
      group: s.group ? L.skill(s.group) : null,
      selectable: s.selectable !== false,
      eras: s.eras || ['1920s', 'modern'],
      alias_of: s.alias_of ? L.skill(s.alias_of) : null,
    }));
  console.log(JSON.stringify(rows, null, 1));
}

function cmdJobs(data, flags, L) {
  const era = flags.era;
  const rows = Object.keys(data.jobs.jobs)
    .filter((n) => {
      if (!era) return true;
      const job = data.jobs.jobs[n];
      return expandJobSkills(data, job).some((s) => eraOk(data.skills[s] || {}, era));
    })
    .map((key) => ({ key, name: L.job(key) }));
  console.log(JSON.stringify(rows, null, 1));
}

function cmdJob(data, args, flags, L) {
  const key = args[0];
  const job = data.jobs.jobs[key];
  if (!job) {
    console.error(L.ui('err_job_missing', { name: key }));
    process.exit(2);
  }
  const expanded = expandJobSkills(data, job);
  const out = {
    key,
    name: L.job(key),
    formula_text: L.formulaText(job),
    formula: job.formula,
    credit_range: job.credit,
    skill_description: L.jobDesc(key, job.skill_description),
    pick_one: pickOneGroups(data, job).map((g) => {
      const cands = [...g.cands];
      const row = {
        label: L.pickOneLabel(g),
        allowed: g.allowed,
        candidates: cands.map((c) => L.skill(c)),
      };
      // 英文输出附带中文键，plan 里仍然要写中文键
      if (L.isEn) {
        row.label_zh = g.label;
        row.candidate_keys = cands;
      }
      return row;
    }),
    occupation_skills: expanded.map((s) => ({
      key: s,
      name: L.skill(s),
      base: data.skills[s] ? baseText(data.skills[s]) : null,
      selectable: data.skills[s] ? data.skills[s].selectable !== false : false,
      era_ok: eraOk(data.skills[s] || {}, flags.era),
    })),
    note: L.ui('job_note'),
  };
  console.log(JSON.stringify(out, null, 1));
}

function loadPlan(path, L) {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    console.error(L.ui('err_read_plan', { path, msg: e.message }));
    process.exit(2);
  }
}

function cmdVerify(data, args, flags, L) {
  const plan = loadPlan(args[0], L);
  const res = verify(data, plan, { lang: L.lang });
  console.log(JSON.stringify(res, null, 1));
  process.exit(res.valid ? 0 : 1);
}

// ---- 技能汇总 ----
function collectSkills(data, plan, ch, L) {
  const occ = (plan.skills && plan.skills.occupation) || {};
  const int = (plan.skills && plan.skills.interest) || {};
  const names = new Set([...Object.keys(occ), ...Object.keys(int)]);
  const rows = [];
  for (const key of names) {
    const s = data.skills[key];
    if (!s) continue;
    const base = skillBase(data, key, ch);
    const o = occ[key] || 0;
    const i = int[key] || 0;
    const final = base + o + i;
    rows.push({ key, name: L.skill(key), base, occ: o, int: i, final, half: Math.floor(final / 2), fifth: Math.floor(final / 5) });
  }
  const locale = L.isEn ? 'en' : 'zh';
  rows.sort((a, b) => b.final - a.final || a.name.localeCompare(b.name, locale));
  return rows;
}

const BG_FIELDS = [
  ['appearance', 'bg_appearance'],
  ['trait', 'bg_trait'],
  ['belief', 'bg_belief'],
  ['scar', 'bg_scar'],
  ['important_person', 'bg_important_person'],
  ['phobia', 'bg_phobia'],
  ['important_place', 'bg_important_place'],
  ['books_magic', 'bg_books_magic'],
  ['treasure', 'bg_treasure'],
  ['third_contact', 'bg_third_contact'],
];

function reportMissing(L) {
  if (L.missing.size) {
    console.error(L.ui('untranslated', { n: L.missing.size, names: L.list([...L.missing]) }));
  }
}

function cmdRender(data, args, flags, L) {
  const plan = loadPlan(args[0], L);
  const res = verify(data, plan, { lang: L.lang });
  if (!res.valid) {
    console.error(L.ui('render_refuse'));
    for (const e of res.errors) console.error(`  [${e.code}] ${e.field}: ${e.message}`);
    process.exit(1);
  }
  const ch = plan.characteristics;
  const b = plan.basic || {};
  const d = res.derived;
  const rows = collectSkills(data, plan, ch, L);
  const mono = flags.style === 'mono';
  const ui = (k, p) => L.ui(k, p);
  const dispSkill = (name) => (name && data.skills[name] ? L.skill(name) : name);

  const attrRows = ATTRS.map((a) => {
    const label = L.attrLabel(a);
    const v = ch[a];
    return `<tr><th>${esc(label)} <span class="k">${a.toUpperCase()}</span></th><td class="n">${v}</td><td class="n">${Math.floor(v / 2)}</td><td class="n">${Math.floor(v / 5)}</td></tr>`;
  }).join('');

  const skillRows = rows.map((r) => `<tr>
      <td>${esc(r.name)}</td>
      <td class="n">${r.base}</td><td class="n">${r.occ || ''}</td><td class="n">${r.int || ''}</td>
      <td class="n b">${r.final}</td><td class="n">${r.half}</td><td class="n">${r.fifth}</td>
    </tr>`).join('');

  const weaponRows = (plan.weapons || []).map((w) => `<tr>
      <td>${esc(w.name)}</td><td>${esc(dispSkill(w.skill))}</td>
      <td class="n">${esc(w.regular ?? '')}</td><td class="n">${esc(w.hard ?? '')}</td><td class="n">${esc(w.extreme ?? '')}</td>
      <td>${esc(w.damage)}</td><td>${esc(w.range)}</td><td class="n">${esc(w.attacks)}</td><td class="n">${esc(w.ammo)}</td><td class="n">${esc(w.malf)}</td>
    </tr>`).join('');

  const bgBlocks = BG_FIELDS.map(([k, labelKey]) => {
    const v = (plan.background || {})[k] || '';
    return `<div class="bg"><div class="bg-h">${esc(ui(labelKey))}</div><div class="bg-b">${esc(v) || '&nbsp;'}</div></div>`;
  }).join('');

  const items = (plan.items || []).map((x) => `<li>${esc(x)}</li>`).join('');
  const assets = plan.assets || {};
  const comps = (plan.companions || []).map((c) => `<tr><td>${esc(c.char)}</td><td>${esc(c.player)}</td></tr>`).join('');

  const warnHtml = res.warnings.length
    ? `<div class="warn"><b>${esc(ui('sec_notes'))}</b><ul>${res.warnings.map((w) => `<li>${esc(w.message)}</li>`).join('')}</ul></div>`
    : '';

  const name = b.name || ui('unnamed');
  const rollText = plan.roll
    ? `${plan.roll.rng}${plan.roll.seed ? ` seed=${plan.roll.seed}` : ''}`
    : ui('meta_no_roll');

  const html = `<!doctype html>
<html lang="${L.isEn ? 'en' : 'zh-CN'}"><head><meta charset="utf-8">
<title>${esc(ui('card_title', { name }))}</title>
<style>
:root{--ink:#1a1a1a;--line:#999;--soft:#f4f4f2;--accent:${mono ? '#000' : '#2f5d4a'};}
*{box-sizing:border-box}
body{margin:0;font-family:"PingFang SC","Noto Sans CJK SC","Microsoft YaHei","Helvetica Neue",Arial,sans-serif;color:var(--ink);font-size:11px;line-height:1.45}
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
  <h1>${esc(name)}</h1>
  <div class="sub">${esc(L.job(b.occupation) || '')} · ${esc(b.era || '')} · COC 7e${mono ? ` · ${esc(ui('mono_tag'))}` : ''}</div>

  <h2>${esc(ui('sec_basic'))}</h2>
  <table class="info">
    <tr><td class="l">${esc(ui('lbl_name'))}</td><td>${esc(b.name)}</td><td class="l">${esc(ui('lbl_player'))}</td><td>${esc(b.player)}</td></tr>
    <tr><td class="l">${esc(ui('lbl_occupation'))}</td><td>${esc(L.job(b.occupation))}</td><td class="l">${esc(ui('lbl_age'))}</td><td>${esc(b.age)}</td></tr>
    <tr><td class="l">${esc(ui('lbl_gender'))}</td><td>${esc(b.gender)}</td><td class="l">${esc(ui('lbl_residence'))}</td><td>${esc(b.residence)}</td></tr>
    <tr><td class="l">${esc(ui('lbl_birthplace'))}</td><td>${esc(b.birthplace)}</td><td class="l">${esc(ui('lbl_era'))}</td><td>${esc(b.era)}</td></tr>
  </table>

  <h2>${esc(ui('sec_attrs'))}</h2>
  <table class="attr">
    <tr><th>${esc(ui('th_attr'))}</th><th>${esc(ui('th_full'))}</th><th>${esc(ui('th_half'))}</th><th>${esc(ui('th_fifth'))}</th></tr>
    ${attrRows}
  </table>

  <h2>${esc(ui('sec_derived'))}</h2>
  <table>
    <tr><th>${esc(ui('d_hp'))}</th><th>${esc(ui('d_mp'))}</th><th>${esc(ui('d_san'))}</th><th>${esc(ui('d_luck'))}</th><th>${esc(ui('d_mov'))}</th><th>${esc(ui('d_db'))}</th><th>${esc(ui('d_build'))}</th><th>${esc(ui('d_dodge'))}</th><th>${esc(ui('d_own_language'))}</th></tr>
    <tr><td class="n b">${d.hp}</td><td class="n b">${d.mp}</td><td class="n b">${d.san}</td><td class="n b">${plan.luck}</td>
        <td class="n b">${d.mov}</td><td class="n">${esc(d.db)}</td><td class="n">${d.build}</td>
        <td class="n">${d.dodge}</td><td class="n">${d.own_language}</td></tr>
  </table>

  <h2>${esc(ui('sec_skills', { n: rows.length }))}</h2>
  <table>
    <tr><th>${esc(ui('th_skill'))}</th><th>${esc(ui('th_base'))}</th><th>${esc(ui('th_occ'))}</th><th>${esc(ui('th_int'))}</th><th>${esc(ui('th_final'))}</th><th>${esc(ui('th_half'))}</th><th>${esc(ui('th_fifth'))}</th></tr>
    ${skillRows}
  </table>

  <h2>${esc(ui('sec_weapons'))}</h2>
  <table>
    <tr><th>${esc(ui('w_name'))}</th><th>${esc(ui('w_skill'))}</th><th>${esc(ui('w_regular'))}</th><th>${esc(ui('w_hard'))}</th><th>${esc(ui('w_extreme'))}</th><th>${esc(ui('w_damage'))}</th><th>${esc(ui('w_range'))}</th><th>${esc(ui('w_attacks'))}</th><th>${esc(ui('w_ammo'))}</th><th>${esc(ui('w_malf'))}</th></tr>
    ${weaponRows || `<tr><td colspan="10">${esc(ui('none'))}</td></tr>`}
  </table>
  ${warnHtml}
  <div class="meta">${esc(ui('meta_roll'))}${L.isEn ? ': ' : '：'}${esc(rollText)} · ${esc(ui('meta_occ_pts'))} ${res.budget.occupation ? `${res.budget.occupation.used}/${res.budget.occupation.total}` : '—'} · ${esc(ui('meta_int_pts'))} ${res.budget.interest.used}/${res.budget.interest.total}</div>
</div>

<div class="page">
  <h1>${esc(name)} · ${esc(ui('sec_background'))}</h1>
  <div class="sub">${esc(L.job(b.occupation) || '')} · ${esc(b.era || '')}</div>

  <h2>${esc(ui('sec_background'))}</h2>
  ${bgBlocks}

  <h2>${esc(ui('sec_items'))}</h2>
  <ul>${items || `<li>${esc(ui('none'))}</li>`}</ul>

  <h2>${esc(ui('sec_assets'))}</h2>
  <table class="info">
    <tr><td class="l">${esc(ui('a_spending'))}</td><td>${esc(assets.spending_level)}</td></tr>
    <tr><td class="l">${esc(ui('a_cash'))}</td><td>${esc(assets.cash)}</td></tr>
    <tr><td class="l">${esc(ui('a_assets'))}</td><td>${esc(assets.assets)}</td></tr>
    <tr><td class="l">${esc(ui('a_notes'))}</td><td>${esc(assets.notes)}</td></tr>
  </table>

  <h2>${esc(ui('sec_companions'))}</h2>
  <table><tr><th>${esc(ui('c_char'))}</th><th>${esc(ui('c_player'))}</th></tr>${comps || `<tr><td colspan="2">${esc(ui('none'))}</td></tr>`}</table>

  ${(plan.background && plan.background.description) ? `<h2>${esc(ui('sec_intro'))}</h2><div class="bg"><div class="bg-b">${esc(plan.background.description)}</div></div>` : ''}
  <div class="meta">${esc(ui('footer'))}</div>
</div>
</body></html>
`;

  const out = flags.out || 'investigator_card.html';
  writeFileSync(out, html, 'utf8');
  console.log(L.ui('render_done', { out }));
  if (res.warnings.length) {
    console.error(L.ui('render_warn', { n: res.warnings.length }));
  }
  reportMissing(L);
}

function cmdSheet(data, args, flags, L) {
  const plan = loadPlan(args[0], L);
  const res = verify(data, plan, { lang: L.lang });
  const ch = plan.characteristics;
  const b = plan.basic || {};
  const d = res.derived;
  const rows = collectSkills(data, plan, ch, L);
  const ui = (k, p) => L.ui(k, p);
  const dispSkill = (name) => (name && data.skills[name] ? L.skill(name) : name);
  const L2 = [];

  L2.push(`# ${ui('sheet_title', { name: b.name || ui('unnamed') })}`);
  L2.push('');
  L2.push(ui('sheet_intro'));
  L2.push('');
  L2.push(`## ${ui('sheet_sec_basic')}`);
  L2.push(`| ${ui('sheet_col')} | ${ui('sheet_fill')} |`);
  L2.push('|---|---|');
  for (const [k, labelKey] of [['name', 'lbl_name'], ['player', 'lbl_player'], ['occupation', 'lbl_occupation'], ['age', 'lbl_age'], ['gender', 'lbl_gender'], ['residence', 'lbl_residence'], ['birthplace', 'lbl_birthplace']]) {
    const value = k === 'occupation' ? L.job(b[k]) : b[k];
    L2.push(`| ${ui(labelKey)} | ${value ?? ''} |`);
  }
  L2.push('');
  L2.push(`## ${ui('sheet_sec_attrs')}`);
  L2.push(`| ${ui('th_attr')} | ${ui('th_full')} | ${ui('th_half')} | ${ui('th_fifth')} |`);
  L2.push('|---|---|---|---|');
  for (const a of ATTRS) {
    const v = ch[a];
    L2.push(`| ${L.attrLabel(a)} ${a.toUpperCase()} | ${v} | ${Math.floor(v / 2)} | ${Math.floor(v / 5)} |`);
  }
  L2.push('');
  L2.push(`## ${ui('sheet_sec_derived')}`);
  L2.push(`| ${ui('sheet_col')} | ${ui('sheet_fill')} |`);
  L2.push('|---|---|');
  L2.push(`| ${ui('d_hp')} | ${d.hp} |`);
  L2.push(`| ${ui('d_mp')} | ${d.mp} |`);
  L2.push(`| ${ui('d_san')} | ${d.san} |`);
  L2.push(`| ${ui('d_luck')} | ${plan.luck} |`);
  L2.push(`| ${ui('d_mov')} | ${d.mov} |`);
  L2.push(`| ${ui('d_db')} | ${d.db} |`);
  L2.push(`| ${ui('d_build')} | ${d.build} |`);
  L2.push(`| ${ui('d_dodge')} | ${d.dodge} |`);
  L2.push(`| ${ui('d_own_language')} | ${d.own_language} |`);
  L2.push('');
  L2.push(`## ${ui('sheet_sec_skills')}`);
  L2.push(ui('sheet_skills_note'));
  L2.push('');
  L2.push(`| ${ui('th_skill')} | ${ui('th_base')} | ${ui('th_occ')} | ${ui('th_int')} | ${ui('th_final')} | ${ui('th_half')} | ${ui('th_fifth')} |`);
  L2.push('|---|---|---|---|---|---|---|');
  for (const r of rows) {
    L2.push(`| ${r.name} | ${r.base} | ${r.occ || ''} | ${r.int || ''} | **${r.final}** | ${r.half} | ${r.fifth} |`);
  }
  L2.push('');
  L2.push(`## ${ui('sheet_sec_weapons')}`);
  L2.push(`| ${ui('w_name')} | ${ui('w_skill')} | ${ui('w_regular')} | ${ui('w_hard')} | ${ui('w_extreme')} | ${ui('w_damage')} | ${ui('w_range')} | ${ui('w_attacks')} | ${ui('w_ammo')} | ${ui('w_malf')} |`);
  L2.push('|---|---|---|---|---|---|---|---|---|---|');
  for (const w of plan.weapons || []) {
    L2.push(`| ${w.name ?? ''} | ${dispSkill(w.skill) ?? ''} | ${w.regular ?? ''} | ${w.hard ?? ''} | ${w.extreme ?? ''} | ${w.damage ?? ''} | ${w.range ?? ''} | ${w.attacks ?? ''} | ${w.ammo ?? ''} | ${w.malf ?? ''} |`);
  }
  if (!(plan.weapons || []).length) L2.push(`| ${ui('none')} | | | | | | | | | |`);
  L2.push('');
  L2.push(`## ${ui('sheet_sec_background')}`);
  for (const [k, labelKey] of BG_FIELDS) {
    L2.push(ui('sheet_bg_line', { label: ui(labelKey), value: (plan.background || {})[k] || ui('sheet_empty') }));
    L2.push('');
  }
  if ((plan.background || {}).description) {
    L2.push(ui('sheet_bg_line', { label: ui('sec_intro'), value: plan.background.description }));
    L2.push('');
  }
  L2.push(`## ${ui('sheet_sec_items')}`);
  for (const x of plan.items || []) L2.push(`- ${x}`);
  if (!(plan.items || []).length) L2.push(`- ${ui('sheet_none')}`);
  L2.push('');
  L2.push(`## ${ui('sheet_sec_assets')}`);
  const as = plan.assets || {};
  L2.push(ui('sheet_assets_line', { label: ui('a_spending'), value: as.spending_level ?? '' }));
  L2.push(ui('sheet_assets_line', { label: ui('a_cash'), value: as.cash ?? '' }));
  L2.push(ui('sheet_assets_line', { label: ui('a_assets'), value: as.assets ?? '' }));
  if (as.notes) L2.push(ui('sheet_assets_line', { label: ui('a_notes'), value: as.notes }));
  L2.push('');
  L2.push(`## ${ui('sheet_sec_companions')}`);
  for (const c of plan.companions || []) L2.push(ui('sheet_companion_line', { char: c.char ?? '', player: c.player ?? '' }));
  if (!(plan.companions || []).length) L2.push(`- ${ui('sheet_none')}`);
  L2.push('');
  if (res.warnings.length) {
    L2.push(`## ${ui('sheet_sec_notes')}`);
    for (const w of res.warnings) L2.push(`- ${w.message}`);
    L2.push('');
  }
  if (!res.valid) {
    L2.push(`## ${ui('sheet_sec_invalid')}`);
    for (const e of res.errors) L2.push(`- [${e.code}] ${e.field}: ${e.message}`);
    L2.push('');
  }
  const text = L2.join('\n');
  if (flags.out) {
    writeFileSync(flags.out, text + '\n');
    console.error(L.ui('sheet_done', { out: flags.out }));
  } else {
    console.log(text);
  }
  reportMissing(L);
}

function main() {
  const { cmd, args, flags } = parse(process.argv);
  const lang = flags.lang || 'zh';
  if (!LANGS.includes(lang)) {
    const L0 = createI18n(null, 'zh');
    console.error(L0.ui('err_lang', { lang }));
    process.exit(2);
  }
  if (flags.help || !cmd) {
    console.log(createI18n(null, lang).ui('usage'));
    return;
  }
  const data = loadData();
  const L = createI18n(data, lang);
  switch (cmd) {
    case 'skills': return cmdSkills(data, flags, L);
    case 'jobs': return cmdJobs(data, flags, L);
    case 'job': return cmdJob(data, args, flags, L);
    case 'verify': return cmdVerify(data, args, flags, L);
    case 'render': return cmdRender(data, args, flags, L);
    case 'sheet': return cmdSheet(data, args, flags, L);
    default:
      console.error(L.ui('err_unknown_cmd', { cmd }));
      console.error(L.ui('usage'));
      process.exit(2);
  }
}

main();
