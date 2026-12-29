import {bank} from './questions.mjs';
import {allSkills, eveningPlan, focusPlan, skillName, skillResult} from './practice.mjs';
import {describeWorking,workingCounts,workingLabels} from './working.mjs';

const isObjective = q => q.type !== 'observe' && q.type !== 'writing';
const objectiveQuestions = key => bank[key].filter(isObjective);
const variantNames = {
  'maths:names': {word:'Writing number names', figure:'Writing figures'},
  'maths:place': {tens:'Counting tens', ones:'Counting ones'},
  'maths:parity': {odd:'Odd numbers', even:'Even numbers'},
  'maths:sequence': {up:'Counting forward by one'},
  'maths:order': {ascending:'Smallest first', descending:'Biggest first'},
  'maths:compare': {bigger:'Recognising the bigger number',symbols:'Using <, > and ='},
  'maths:calculation': {'+':'Written addition','−':'Written subtraction'},
  'maths:line': {'+':'Addition on a number line', '−':'Subtraction on a number line'},
};

export function planningEvidence(history) {
  const clean = history.filter(({question}) => isObjective(question) &&
    (question.skill !== 'sequence' || (question.variant === 'up' && question.step === 1)));
  const evidence = [];
  for (const key of allSkills) {
    if (!objectiveQuestions(key).length) continue;
    const rows = ['all', ...Object.keys(variantNames[key] || {})];
    for (const variant of rows) {
      const items = variant === 'all' ? clean : clean.filter(item => item.question.variant === variant);
      const {hits, misses} = skillResult(items,key);
      if (hits || misses) evidence.push({key,variant,right:hits,wrong:misses});
    }
  }
  return [...evidence,...workingCounts(clean).filter(row =>
    row.key !== 'maths:sequence' || row.variant !== 'working-size')];
}

// Only repeatable curriculum IDs and small counts cross the server boundary.
export function validateEvidence(input) {
  const maxRows = allSkills.length + [...Object.values(variantNames), ...Object.values(workingLabels)]
    .reduce((total,variants) => total + Object.keys(variants).length,0);
  if (!Array.isArray(input) || input.length > maxRows) return null;
  const seen = new Set();
  const rows = [];
  for (const row of input) {
    if (!row || !allSkills.includes(row.key) || !objectiveQuestions(row.key).length) return null;
    const {key,variant,right,wrong} = row;
    if (key === 'maths:sequence' && (variant === 'down' || variant === 'working-size')) continue;
    if (variant !== 'all' && !Object.hasOwn(variantNames[key] || {},variant) &&
        !Object.hasOwn(workingLabels[key] || {},variant)) return null;
    if (![right,wrong].every(n => Number.isInteger(n) && n >= 0 && n <= 4) || right + wrong > 4 || right + wrong < 1) return null;
    const id = key + '/' + variant;
    if (seen.has(id)) return null;
    seen.add(id);
    rows.push({key,variant,right,wrong});
  }
  return rows;
}

export function planningPool(focusSubject,evidence) {
  const options = new Map();
  function add(key, variant, role) {
    const id = key + '/' + variant;
    const questions = objectiveQuestions(key).filter(q => variant === 'all' || q.variant === variant);
    if (!questions.length) return;
    const label = variant === 'all' ? skillName(key) : skillName(key) + ' · ' + variantNames[key][variant];
    if (options.has(id)) options.get(id).roles.push(role);
    else options.set(id,{id,key,variant,label,roles:[role],maximum:Math.min(3,questions.length)});
  }
  for (const [key] of focusPlan(focusSubject).counts) add(key,'all','scheduled');
  const missed = evidence.filter(row => row.wrong > 0 &&
    Object.hasOwn(variantNames[row.key] || {},row.variant));
  missed.push(...evidence.filter(row => row.variant === 'all' && row.wrong > 0 &&
    !missed.some(other => other.key === row.key)));
  for (const {key,variant} of missed.sort((a,b) => b.wrong - a.wrong || a.right - b.right).slice(0,5)) add(key,variant,'revisit');
  const strong = evidence.filter(row => row.variant === 'all' && row.right >= 3 && row.wrong === 0);
  for (const {key} of strong.slice(0,3)) add(key,'all','recall');
  return [...options.values()];
}

export function validateSuggestion(value, pool) {
  if (!value || typeof value.insight !== 'string' || typeof value.morningPrompt !== 'string' ||
      !Array.isArray(value.selections) || value.selections.length < 2 || value.selections.length > 8) return null;
  const insight = value.insight.trim();
  const morningPrompt = value.morningPrompt.trim();
  if (!insight || insight.length > 480 || !morningPrompt || morningPrompt.length > 220) return null;
  const roles = new Set();
  const keys = new Set();
  const selections = [];
  let total = 0;
  for (const row of value.selections) {
    const option = pool.find(item => item.id === row?.id);
    if (!option || keys.has(option.key) || !Number.isInteger(row.count) || row.count < 1 || row.count > option.maximum) return null;
    keys.add(option.key);
    option.roles.forEach(role => roles.add(role));
    selections.push({id:option.id,key:option.key,variant:option.variant,label:option.label,count:row.count});
    total += row.count;
  }
  if (total < 4 || total > 10 || !roles.has('scheduled') ||
    (pool.some(option => option.roles.includes('revisit')) && !roles.has('revisit'))) return null;
  return {insight,morningPrompt,selections,total};
}

export function completeSuggestion(value,pool) {
  const validated = validateSuggestion(value,pool);
  if (validated || !value) return validated;
  const selected = new Map();
  for (const [role,limit] of [['revisit',1],['recall',1],['scheduled',3]]) {
    let added = 0;
    for (const option of pool) {
      if (added >= limit || selected.size >= 4) break;
      if (!option.roles.includes(role) || selected.has(option.key)) continue;
      selected.set(option.key,{id:option.id,count:Math.min(2,option.maximum)});
      added++;
    }
  }
  return validateSuggestion({...value,selections:[...selected.values()]},pool);
}

export function approvedPlan(saved) {
  return eveningPlan({
    title:'Personalised practice',
    counts:saved.selections.filter(({key}) => allSkills.includes(key)).map(({key,count,variant}) => [key,count,variant]),
    manual:false,
  },focusPlan(saved.focusSubject || saved.selections[0]?.key.split(':')[0]));
}

export function availableRecheck(records) {
  const source = records.findLast(record => record.mode === 'planned' && record.status === 'submitted' &&
    record.items.some(item => describeWorking(item)));
  if (!source || records.some(record => record.mode === 'recheck' && record.status === 'submitted' &&
    record.sourceId === source.id)) return null;
  const variants = new Map();
  for (const item of source.items) {
    if (!describeWorking(item)) continue;
    const {question:q} = item;
    const key = 'maths:' + q.skill;
    const existing = variants.get(key);
    variants.set(key,existing && existing !== q.variant ? 'all' : q.variant);
  }
  return {
    sourceId:source.id,title:'Maths recheck',manual:false,
    counts:[...variants].map(([key,variant]) => [key,2,variant]),
  };
}
