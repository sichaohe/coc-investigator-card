// 显示层翻译：中文键是规范键（plan 与数据文件都用中文），英文只在输出时替换。
// 技能 / 职业 / 占位符 / 规则文案的英文来自 data/i18n/en.json；
// 界面文案在本文件，校验消息模板在 messages.js。
// 规则引擎的判定逻辑始终跑在中文键上，翻译不会影响校验结果。
import { MESSAGES } from './messages.js';

export const LANGS = ['zh', 'en'];

// 短语里命中不了字典的连接词
const WORDS = {
  任一: 'any',
  任意: 'any',
  或: ' or ',
  '、': ', ',
  '，': ', ',
  '（': '(',
  '）': ')',
  等: 'etc.',
};

export const UI = {
  zh: {
    usage: `用法: node scripts/coc.js <子命令> [--lang zh|en]

  skills [--era 1920s|modern]     列出技能表与基础值（组基会标注不可直接投点）
  jobs   [--era 1920s|modern]     列出全部职业名
  job <职业名>                     职业详情：点数公式、信用区间、本职技能（含基础值）、几选一结构
  verify <plan.json>              校验 plan，输出 valid / errors / warnings / derived / budget
  render <plan.json> -o out.html  渲染可打印的 A4 角色卡（先 verify，不通过则拒绝渲染）
  sheet  <plan.json> [-o out.md]  输出按官方卡栏目顺序排列的抄卡清单（Markdown）

--era 只影响现代专有技能（电子学 / 计算机使用）的过滤，默认不过滤。
--lang 输出语言，默认 zh；en 需要 data/i18n/en.json（随仓库分发）。`,
    err_unknown_cmd: '未知子命令: {cmd}',
    err_read_plan: '读不出 plan {path}: {msg}',
    err_lang: '不支持的语言 {lang}（可选 zh / en）',
    err_job_missing: '职业表里没有「{name}」。用 `node scripts/coc.js jobs` 看可选职业。',
    untranslated: '注意：{n} 个名称没有英文翻译，已保留中文：{names}',
    render_refuse: '校验未通过，拒绝渲染。先修这些：',
    render_done: '角色卡已生成: {out}',
    render_warn: '注意：{n} 条备注需与守密人确认（已写进卡片）。',
    sheet_done: '抄卡清单已写入 {out}',
    job_note:
      'formula 每组是一组「几选一」，verify 时用 plan.formula_choice 指定每组选哪项（顺序与 formula 一致）。pick_one 是 skill_description 里的「任一 / 或」结构：同一组至多投 allowed 项职业点，verify 会检查。',
    custom_formula: '自创职业公式',
    // ---- 卡片 ----
    card_title: '{name} · COC 7e 角色卡',
    unnamed: '未命名调查员',
    mono_tag: '黑白打印版',
    sec_basic: '基本资料',
    sec_attrs: '属性',
    sec_derived: '派生值',
    sec_skills: '技能（{n} 项有投入）',
    sec_weapons: '武器',
    sec_background: '背景故事',
    sec_items: '装备和物品',
    sec_assets: '资产',
    sec_companions: '调查员同伴',
    sec_intro: '个人介绍',
    sec_notes: '建卡备注（需与守密人确认）',
    lbl_name: '姓名',
    lbl_player: '玩家',
    lbl_occupation: '职业',
    lbl_age: '年龄',
    lbl_gender: '性别',
    lbl_residence: '住所',
    lbl_birthplace: '出身',
    lbl_era: '时代',
    th_attr: '属性',
    th_full: '全值',
    th_half: '半值',
    th_fifth: '五分之一',
    d_hp: '生命值 HP',
    d_mp: '魔法值 MP',
    d_san: '理智 SAN',
    d_luck: '幸运',
    d_mov: '移动 MOV',
    d_db: '伤害加值 DB',
    d_build: '体格 Build',
    d_dodge: '闪避',
    d_own_language: '母语',
    th_skill: '技能',
    th_base: '基础',
    th_occ: '职业点',
    th_int: '兴趣点',
    th_final: '最终',
    w_name: '武器',
    w_skill: '技能',
    w_regular: '常规',
    w_hard: '困难',
    w_extreme: '极难',
    w_damage: '伤害',
    w_range: '射程',
    w_attacks: '次数',
    w_ammo: '弹容量',
    w_malf: '故障值',
    none: '无',
    a_spending: '消费水平',
    a_cash: '现金',
    a_assets: '资产',
    a_notes: '备注',
    c_char: '角色',
    c_player: '玩家',
    meta_roll: '掷骰',
    meta_no_roll: '无记录',
    meta_occ_pts: '职业点',
    meta_int_pts: '兴趣点',
    footer: '由 coc-investigator-card skill 生成 · 规则数值以 data/*.json 为准 · 建卡前请与守密人确认房规',
    bg_appearance: '形象描述',
    bg_trait: '特质',
    bg_belief: '思想与信念',
    bg_scar: '创伤和疤痕',
    bg_important_person: '重要之人',
    bg_phobia: '恐惧症和躁狂症',
    bg_important_place: '意义非凡之地',
    bg_books_magic: '典籍、法术和神话遗物',
    bg_treasure: '宝贵之物',
    bg_third_contact: '第三类接触',
    // ---- 抄卡清单 ----
    sheet_title: '抄卡清单 · {name}',
    sheet_intro: '> 按官方角色卡的栏目顺序排列。逐栏手抄到卡上即可。',
    sheet_sec_basic: '一、基本资料',
    sheet_sec_attrs: '二、属性（全值 / 半值 / 五分之一）',
    sheet_sec_derived: '三、派生值',
    sheet_sec_skills: '四、技能',
    sheet_sec_weapons: '五、武器',
    sheet_sec_background: '六、背景故事',
    sheet_sec_items: '七、装备和物品',
    sheet_sec_assets: '八、资产',
    sheet_sec_companions: '九、调查员同伴',
    sheet_sec_notes: '十、需与守密人确认',
    sheet_sec_invalid: '校验未通过（先修再抄）',
    sheet_col: '栏位',
    sheet_fill: '填入',
    sheet_skills_note: '> 有投入的技能按最终值降序。基础值一栏供核对；未列出的技能保持卡上印的基础值。',
    sheet_empty: '（空）',
    sheet_none: '（无）',
    sheet_assets_line: '- {label}：{value}',
    sheet_companion_line: '- 角色 {char} / 玩家 {player}',
    sheet_bg_line: '**{label}**：{value}',
  },
  en: {
    usage: `Usage: node scripts/coc.js <subcommand> [--lang zh|en]

  skills [--era 1920s|modern]     list the skill table with base values (group bases are marked as not directly investable)
  jobs   [--era 1920s|modern]     list every occupation name
  job <occupation>                 occupation details: point formula, Credit Rating range, occupation skills (with base values), pick-one structure
  verify <plan.json>              validate a plan; prints valid / errors / warnings / derived / budget
  render <plan.json> -o out.html  render a printable A4 character sheet (verifies first and refuses to render if invalid)
  sheet  <plan.json> [-o out.md]  print a copy-by-hand checklist in the official sheet's field order (Markdown)

--era only filters modern-only skills (Electronics / Computer Use); no filtering by default.
--lang selects the output language, zh by default; en needs data/i18n/en.json (shipped with the repo).`,
    err_unknown_cmd: 'Unknown subcommand: {cmd}',
    err_read_plan: 'Cannot read plan {path}: {msg}',
    err_lang: 'Unsupported language {lang} (use zh or en)',
    err_job_missing: 'No occupation named "{name}" in the occupation table. Run `node scripts/coc.js jobs` to see the available occupations.',
    untranslated: 'Note: {n} name(s) have no English translation and were left in Chinese: {names}',
    render_refuse: 'Validation failed, refusing to render. Fix these first:',
    render_done: 'Card written: {out}',
    render_warn: 'Note: {n} warning(s) need Keeper confirmation (they are written into the card).',
    sheet_done: 'Checklist written to {out}',
    job_note:
      'Each entry of formula is one "pick one of" group; use plan.formula_choice to say which option each group takes (in the same order as formula). pick_one is the "any / or" structure inside skill_description: at most allowed occupation skill(s) from the same group may receive occupation points, and verify checks it.',
    custom_formula: 'custom occupation formula',
    // ---- card ----
    card_title: '{name} · CoC 7e character sheet',
    unnamed: 'Unnamed Investigator',
    mono_tag: 'black & white print version',
    sec_basic: 'Basic Information',
    sec_attrs: 'Characteristics',
    sec_derived: 'Derived Values',
    sec_skills: 'Skills ({n} with points invested)',
    sec_weapons: 'Weapons',
    sec_background: 'Background',
    sec_items: 'Gear & Possessions',
    sec_assets: 'Assets',
    sec_companions: 'Investigator Companions',
    sec_intro: 'Personal Introduction',
    sec_notes: 'Build notes (confirm with the Keeper)',
    lbl_name: 'Name',
    lbl_player: 'Player',
    lbl_occupation: 'Occupation',
    lbl_age: 'Age',
    lbl_gender: 'Gender',
    lbl_residence: 'Residence',
    lbl_birthplace: 'Birthplace',
    lbl_era: 'Era',
    th_attr: 'Characteristic',
    th_full: 'Full',
    th_half: 'Half',
    th_fifth: 'Fifth',
    d_hp: 'Hit Points HP',
    d_mp: 'Magic Points MP',
    d_san: 'Sanity SAN',
    d_luck: 'Luck',
    d_mov: 'Movement MOV',
    d_db: 'Damage Bonus DB',
    d_build: 'Build',
    d_dodge: 'Dodge',
    d_own_language: 'Own Language',
    th_skill: 'Skill',
    th_base: 'Base',
    th_occ: 'Occ.',
    th_int: 'Int.',
    th_final: 'Final',
    w_name: 'Weapon',
    w_skill: 'Skill',
    w_regular: 'Regular',
    w_hard: 'Hard',
    w_extreme: 'Extreme',
    w_damage: 'Damage',
    w_range: 'Range',
    w_attacks: 'Attacks',
    w_ammo: 'Ammo',
    w_malf: 'Malfunction',
    none: 'None',
    a_spending: 'Spending level',
    a_cash: 'Cash',
    a_assets: 'Assets',
    a_notes: 'Notes',
    c_char: 'Character',
    c_player: 'Player',
    meta_roll: 'Rolls',
    meta_no_roll: 'no record',
    meta_occ_pts: 'Occupation points',
    meta_int_pts: 'Interest points',
    footer: 'Generated by the coc-investigator-card skill · rule values come from data/*.json · confirm house rules with your Keeper before play',
    bg_appearance: 'Personal Description',
    bg_trait: 'Traits',
    bg_belief: 'Ideology/Beliefs',
    bg_scar: 'Injuries & Scars',
    bg_important_person: 'Significant People',
    bg_phobia: 'Phobias & Manias',
    bg_important_place: 'Meaningful Locations',
    bg_books_magic: 'Arcane Tomes, Spells & Artifacts',
    bg_treasure: 'Treasured Possessions',
    bg_third_contact: 'Encounters with Strange Entities',
    // ---- checklist ----
    sheet_title: 'Transcription checklist · {name}',
    sheet_intro: '> Fields are in the official character sheet order. Copy them onto the sheet one block at a time.',
    sheet_sec_basic: '1. Basic Information',
    sheet_sec_attrs: '2. Characteristics (full / half / fifth)',
    sheet_sec_derived: '3. Derived Values',
    sheet_sec_skills: '4. Skills',
    sheet_sec_weapons: '5. Weapons',
    sheet_sec_background: '6. Background',
    sheet_sec_items: '7. Gear & Possessions',
    sheet_sec_assets: '8. Assets',
    sheet_sec_companions: '9. Investigator Companions',
    sheet_sec_notes: '10. Confirm with the Keeper',
    sheet_sec_invalid: 'Validation failed (fix before copying)',
    sheet_col: 'Field',
    sheet_fill: 'Enter',
    sheet_skills_note: '> Skills with points invested, highest final value first. The base column is there for checking; skills not listed keep the base value printed on the sheet.',
    sheet_empty: '(blank)',
    sheet_none: '(none)',
    sheet_assets_line: '- {label}: {value}',
    sheet_companion_line: '- Character {char} / Player {player}',
    sheet_bg_line: '**{label}**: {value}',
  },
};

function interpolate(tpl, params) {
  return String(tpl).replace(/\{(\w+)\}/g, (m, k) => (k in params ? String(params[k]) : m));
}

// 贪心最长匹配：把一段含中文技能名的短语换成英文（几选一标签、职业说明回退都走这里）
function buildPhrase(flat) {
  const keys = Object.keys(flat).filter(Boolean).sort((a, b) => b.length - a.length);
  const wordKeys = Object.keys(WORDS).sort((a, b) => b.length - a.length);
  return (s) => {
    if (!s) return s;
    let out = '';
    for (let i = 0; i < s.length; ) {
      let hit = null;
      for (const k of keys) {
        if (s.startsWith(k, i)) {
          hit = k;
          break;
        }
      }
      if (hit) {
        out += flat[hit];
        i += hit.length;
        continue;
      }
      let word = null;
      for (const k of wordKeys) {
        if (s.startsWith(k, i)) {
          word = k;
          break;
        }
      }
      if (word) {
        out += WORDS[word];
        i += word.length;
        continue;
      }
      out += s[i];
      i += 1;
    }
    return out.replace(/(\S)\(/g, '$1 (').replace(/[ \t]{2,}/g, ' ').trim();
  };
}

export function createI18n(data, lang = 'zh') {
  if (!LANGS.includes(lang)) throw new Error(`unsupported language: ${lang}`);
  const isEn = lang === 'en';
  const dict = (isEn && data && data.i18n) || {};
  const skillDict = dict.skills || {};
  const jobDict = dict.jobs || {};
  const phDict = dict.placeholders || {};
  const rulesDict = dict.rules || {};
  const missing = new Set();

  const flat = { ...skillDict, ...phDict };
  for (const [k, v] of Object.entries(jobDict)) if (v && v.name) flat[k] = v.name;
  const phrase = buildPhrase(flat);

  const note = (key) => {
    if (isEn && key != null && key !== '') missing.add(String(key));
  };

  const skill = (name) => {
    if (!isEn || name == null) return name;
    const v = skillDict[name];
    if (v) return v;
    note(name);
    return name;
  };

  const job = (name) => {
    if (!isEn || name == null) return name;
    const v = jobDict[name];
    if (v && v.name) return v.name;
    note(name);
    return name;
  };

  const jobDesc = (name, fallback) => {
    if (!isEn) return fallback ?? '';
    const v = jobDict[name];
    if (v && v.skill_description) return v.skill_description;
    note(name);
    return phrase(fallback ?? '');
  };

  const placeholder = (name) => {
    if (!isEn || name == null) return name;
    const v = phDict[name];
    if (v) return v;
    note(name);
    return phrase(name);
  };

  // 消息里的属性名：中文沿用小写键（与既有输出一致），英文用大写缩写
  const attr = (a) => (isEn ? String(a).toUpperCase() : a);

  const attrLabel = (a) => {
    const base = data?.rules?.characteristics?.[a]?.label ?? a;
    if (!isEn) return base;
    return rulesDict.characteristics?.[a] ?? String(a).toUpperCase();
  };

  const luckLabel = () => {
    const base = data?.rules?.luck?.label ?? 'luck';
    return isEn ? rulesDict.luck ?? 'Luck' : base;
  };

  // 已知分歧的提醒文案按 field 取英文，缺了就退回中文原文
  const discrepancy = (field, fallback) => {
    if (!isEn) return fallback;
    const v = rulesDict.known_discrepancies?.[field];
    if (v) return v;
    note(field);
    return fallback;
  };

  const formulaText = (jobData) => {
    if (!isEn) return jobData?.formula_text || UI.zh.custom_formula;
    const groups = Array.isArray(jobData?.formula) ? jobData.formula : [];
    if (!groups.length) return UI.en.custom_formula;
    return groups
      .map((g) => {
        const opts = (g || []).map((o) => `${String(o?.attr ?? '?').toUpperCase()}×${o?.mult ?? '?'}`);
        return opts.length > 1 ? `(${opts.join(' or ')})` : opts[0] ?? '?';
      })
      .join(' + ');
  };

  const pickOneLabel = (group) => (isEn ? phrase(group?.label ?? '') : group?.label);

  const list = (names) => (isEn ? names.join(', ') : names.join('、'));

  const t = (code, params = {}) => {
    const tpl = MESSAGES[code]?.[lang] ?? MESSAGES[code]?.zh ?? code;
    return interpolate(tpl, params);
  };

  const ui = (key, params = {}) => {
    const tpl = UI[lang][key] ?? UI.zh[key] ?? key;
    return interpolate(tpl, params);
  };

  return {
    lang,
    isEn,
    t,
    ui,
    skill,
    job,
    jobDesc,
    placeholder,
    attr,
    attrLabel,
    luckLabel,
    discrepancy,
    formulaText,
    pickOneLabel,
    phrase,
    list,
    missing,
  };
}
