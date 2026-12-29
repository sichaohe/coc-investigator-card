// i18n 覆盖测试：英文表不许漏键、不许留中文，消息模板不许缺英文。
// 纯库级检查，不起子进程；CLI 的 --lang en 另由人工冒烟。
import { readFileSync } from 'node:fs';
import { loadData, verify, pickOneGroups } from '../scripts/lib/rules.js';
import { createI18n, UI } from '../scripts/lib/i18n.js';
import { MESSAGES } from '../scripts/lib/messages.js';

const data = loadData();
const CJK = /[\u2E80-\u9FFF\uF900-\uFAFF\uFF00-\uFFEF\u3000-\u303F]/;
const problems = [];
const check = (ok, msg) => {
  if (!ok) problems.push(msg);
};

const en = data.i18n;
check(Boolean(en), 'data/i18n/en.json 没加载到');
const dict = en || {};

// ---- 1. 键集与源数据完全一致 ----
const srcSkills = Object.keys(data.skills);
const srcJobs = Object.keys(data.jobs.jobs);
const srcPh = Object.keys(data.jobs.placeholders || {});
const diff = (a, b) => a.filter((k) => !b.includes(k));
check(diff(srcSkills, Object.keys(dict.skills || {})).length === 0,
  `技能缺英文：${diff(srcSkills, Object.keys(dict.skills || {})).join('、')}`);
check(diff(Object.keys(dict.skills || {}), srcSkills).length === 0,
  `英文表多了技能：${diff(Object.keys(dict.skills || {}), srcSkills).join('、')}`);
check(diff(srcJobs, Object.keys(dict.jobs || {})).length === 0,
  `职业缺英文：${diff(srcJobs, Object.keys(dict.jobs || {})).join('、')}`);
check(diff(Object.keys(dict.jobs || {}), srcJobs).length === 0,
  `英文表多了职业：${diff(Object.keys(dict.jobs || {}), srcJobs).join('、')}`);
check(diff(srcPh, Object.keys(dict.placeholders || {})).length === 0,
  `占位符缺英文：${diff(srcPh, Object.keys(dict.placeholders || {})).join('、')}`);

// ---- 2. 英文值里不许有中文 ----
for (const [k, v] of Object.entries(dict.skills || {})) {
  check(typeof v === 'string' && v.length > 0 && !CJK.test(v), `技能英文值有问题：${k} -> ${v}`);
}
for (const [k, v] of Object.entries(dict.jobs || {})) {
  check(v && typeof v.name === 'string' && v.name.length > 0 && !CJK.test(v.name), `职业英文名有问题：${k}`);
  check(v && typeof v.skill_description === 'string' && !CJK.test(v.skill_description), `职业说明含中文：${k}`);
}
for (const [k, v] of Object.entries(dict.placeholders || {})) {
  check(typeof v === 'string' && !CJK.test(v), `占位符英文值有问题：${k}`);
}
const rulesDict = dict.rules || {};
for (const [k, v] of Object.entries(rulesDict.characteristics || {})) {
  check(typeof v === 'string' && !CJK.test(v), `属性英文名有问题：${k}`);
}
for (const [k, v] of Object.entries(rulesDict.known_discrepancies || {})) {
  check(typeof v === 'string' && !CJK.test(v), `已知分歧英文缺：${k}`);
}
for (const k of ['luck', 'edu_check_rule', 'mov_rule', 'mov_age_note', 'caps_note', 'custom_occupation_note', 'credit_levels_note']) {
  check(typeof rulesDict[k] === 'string' && !CJK.test(rulesDict[k]), `规则文案英文缺：${k}`);
}

// ---- 3. 消息模板：每个 code 都要有 zh 与 en，英文里不许有中文 ----
for (const [code, tpl] of Object.entries(MESSAGES)) {
  check(typeof tpl.zh === 'string' && tpl.zh.length > 0, `消息缺中文：${code}`);
  check(typeof tpl.en === 'string' && tpl.en.length > 0, `消息缺英文：${code}`);
  if (typeof tpl.en === 'string') check(!CJK.test(tpl.en), `消息英文里混了中文：${code}`);
}
// rules.js 里用到的每个 code 都必须在模板表里
const rulesSrc = readFileSync(new URL('../scripts/lib/rules.js', import.meta.url), 'utf8');
const used = new Set([...rulesSrc.matchAll(/\bt\('([A-Z_0-9]+)'/g)].map((m) => m[1]));
for (const code of used) check(Boolean(MESSAGES[code]), `rules.js 用了但模板表没有：${code}`);

// ---- 3b. 界面文案：中英键集一致、英文里不许有中文、coc.js 引用的键必须存在 ----
const zhKeys = Object.keys(UI.zh).sort();
const enKeys = Object.keys(UI.en).sort();
check(zhKeys.join('|') === enKeys.join('|'),
  `界面文案中英键集不一致：英文缺 ${diff(zhKeys, enKeys).join('、')}；英文多 ${diff(enKeys, zhKeys).join('、')}`);
for (const [k, v] of Object.entries(UI.en)) check(!CJK.test(v), `界面英文文案含中文：${k}`);
const cocSrc = readFileSync(new URL('../scripts/coc.js', import.meta.url), 'utf8');
const uiPrefixes = ['bg_', 'lbl_', 'sheet_', 'sec_', 'th_', 'w_', 'a_', 'c_', 'd_', 'meta_', 'err_', 'custom_', 'render_'];
const uiExact = ['usage', 'job_note', 'none', 'unnamed', 'footer', 'mono_tag', 'card_title', 'untranslated'];
const quoted = new Set([...cocSrc.matchAll(/'([a-z][a-z_0-9]*)'/g)].map((m) => m[1]));
for (const k of quoted) {
  if (uiPrefixes.some((p) => k.startsWith(p)) || uiExact.includes(k)) {
    check(Boolean(UI.zh[k]), `coc.js 引用了不存在的界面文案键：${k}`);
  }
}

// ---- 4. 每个职业的英文显示（名称 / 说明 / 公式 / 几选一标签）都不许漏中文 ----
const L = createI18n(data, 'en');
for (const key of srcJobs) {
  const job = data.jobs.jobs[key];
  check(!CJK.test(L.job(key)), `职业英文名含中文：${key}`);
  check(!CJK.test(L.jobDesc(key, job.skill_description)), `职业说明英文含中文：${key}`);
  check(!CJK.test(L.formulaText(job)), `点数公式英文含中文：${key}`);
  for (const g of pickOneGroups(data, job)) {
    check(!CJK.test(L.pickOneLabel(g)), `几选一标签英文含中文：${key} / ${g.label}`);
  }
}
check(L.missing.size === 0, `显示层有未翻译项：${[...L.missing].join('、')}`);

// ---- 5. verify 的英文输出 ----
const fixture = JSON.parse(readFileSync(new URL('./fixtures/plan-smoke.json', import.meta.url), 'utf8'));
const zh = verify(data, fixture);
check(zh.valid === true, '基线 plan 在中文下应当 valid');
const res = verify(data, fixture, { lang: 'en' });
check(res.valid === true, '基线 plan 在英文下应当 valid');
check(res.lang === 'en', '英文输出缺 lang 字段');
check(Boolean(res.skill_finals_en), '英文输出缺 skill_finals_en');
check(!res.untranslated, `英文 verify 有未翻译项：${(res.untranslated || []).join('、')}`);
for (const item of [...res.errors, ...res.warnings]) {
  check(!CJK.test(item.message), `英文消息含中文：${item.code}`);
}
// 故意违规：英文消息也要能出
const bad = JSON.parse(JSON.stringify(fixture));
bad.characteristics.str = 90;
const badRes = verify(data, bad, { lang: 'en' });
check(badRes.valid === false && badRes.errors.some((e) => e.code === 'ATTR_NOT_FROM_ROLL'), '英文下应报 ATTR_NOT_FROM_ROLL');
check(badRes.errors.every((e) => !CJK.test(e.message)), '英文报错消息含中文');
// 同一份违规 plan，中英判定结果必须一致
const badZh = verify(data, bad);
check(badZh.valid === badRes.valid && badZh.errors.length === badRes.errors.length, '中英判定结果不一致');

if (problems.length) {
  for (const p of problems) console.error(`✘ ${p}`);
  console.error(`\n${problems.length} 项失败`);
  process.exit(1);
}
console.log(`✔ i18n 覆盖检查全过（技能 ${srcSkills.length} / 职业 ${srcJobs.length} / 占位符 ${srcPh.length} / 消息 ${Object.keys(MESSAGES).length}）`);
