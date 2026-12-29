import {bank, skills, subjects} from './questions.mjs';
import {describeWorking, hasCompleteWorking} from './working.mjs';
import {draftQuestionKey,moneyAmount,MONEY_TOPIC,questionPool,READING_TOPIC,topicKey} from './custom-questions.mjs';

const keys = (subject, names = Object.keys(skills[subject])) => names.map(skill => subject + ':' + skill);
export const allSkills = Object.keys(subjects).flatMap(subject => keys(subject));

export function localDay(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {timeZone:'Africa/Accra', year:'numeric', month:'2-digit', day:'2-digit'}).format(date);
}

export function skillName(key) {
  const [subject, skill] = key.split(':');
  return skills[subject]?.[skill];
}

export function outcomes(runs) {
  return runs.filter(run => run.status === 'submitted').flatMap(run => run.items.map(item => ({
    ...item, key: item.question.subject + ':' + item.question.skill, result: score(item),
  })));
}

export function skillResult(items, key) {
  const matching = items.filter(item => item.key === key);
  const measured = matching.filter(item => item.result === 'correct' || item.result === 'incorrect');
  const prompts = new Set();
  const recent = [];
  for (const item of [...measured].reverse()) {
    const question = item.question;
    const identity = question.type === 'grid' || question.visual || question.dictation ? question.id :
      key === READING_TOPIC ? draftQuestionKey(question) : question.prompt;
    if (prompts.has(identity)) continue;
    prompts.add(identity);
    recent.push(item);
    if (recent.length === 4) break;
  }
  const hits = recent.filter(item => item.result === 'correct').length;
  const misses = recent.length - hits;
  const label = misses >= 2 ? 'Needs practice' : hits >= 3 && !misses ? 'Looks strong' :
    recent.length < 2 ? 'More evidence needed' : 'Developing';
  return {
    label, hits, misses, attempts:recent.length, total:matching.length,
    correct:measured.filter(item => item.result === 'correct').length,
    incorrect:measured.filter(item => item.result === 'incorrect').length,
    skipped:matching.filter(item => item.result === 'skipped').length,
    pending:matching.filter(item => item.result === 'pending').length,
  };
}

export function reviewSkills(items, pool = allSkills) {
  return pool.map(key => ({key, ...skillResult(items,key)}))
    .filter(skill => skill.misses > 0)
    .sort((a,b) => b.misses - a.misses || a.hits - b.hits)
    .map(skill => skill.key);
}

export function practiceFocus(items) {
  const latest = new Map();
  items.forEach((item,index) => {
    if (allSkills.includes(item.key)) latest.set(item.question.subject,index);
  });
  return Object.keys(subjects).reduce((pick,subject) =>
    (latest.get(subject) ?? -1) < (latest.get(pick) ?? -1) ? subject : pick, 'maths');
}

export function focusPlan(subject) {
  if (!Object.hasOwn(subjects,subject)) subject = 'maths';
  const pool = keys(subject);
  const perSkill = pool.length >= 8 ? 1 : 2;
  return {title:subjects[subject][0] + ' practice',counts:pool.map(key => [key,perSkill]),manual:true};
}

export function practicePlan(items) {
  const focus = focusPlan(practiceFocus(items));
  if (focus.counts.length > EVENING_TOTAL) {
    const lastSeen = new Map(items.map((item,index) => [item.key,index]));
    focus.counts.sort(([a],[b]) => (lastSeen.get(a) ?? -1) - (lastSeen.get(b) ?? -1));
  }
  const review = reviewSkills(items).slice(0,3).map(key => [key,2]);
  return eveningPlan({...focus,counts:review},focus);
}

export const EVENING_SET_SIZE = 10;
export const EVENING_TOTAL = EVENING_SET_SIZE * 2;

const relatedSubjects = {
  robotics:['computing','english'], computing:['robotics','maths'],
  science:['geography','english'], history:['geography','english'],
  geography:['history','science'], french:['english','maths'],
};

function questionsFor(key, variant) {
  if (key === 'maths:sequence' && variant === 'down') variant = 'up';
  return questionPool(key).filter(question => variant === 'all' || question.variant === variant);
}

function markedAutomatically(question) {
  return question.type !== 'observe' && question.type !== 'writing';
}

export function eveningPlan(primary, scheduled = primary) {
  const bySkill = new Map();
  let remaining = EVENING_TOTAL;
  function add([key,wanted,variant = 'all']) {
    const existing = bySkill.get(key);
    variant = existing?.[2] ?? variant;
    const questions = questionsFor(key,variant);
    const writing = primary.manual && questions.some(q => q.type === 'writing') ? 1 : 0;
    const capacity = questions.filter(markedAutomatically).length + writing;
    const current = existing?.[1] || 0;
    const amount = Math.min(wanted,capacity-current,remaining);
    if (amount <= 0) return;
    bySkill.set(key,[key,current+amount,variant]);
    remaining -= amount;
  }
  function fill(pool) {
    while (remaining) {
      const before = remaining;
      for (const [key, ,variant] of pool) add([key,1,variant]);
      if (remaining === before) break;
    }
  }
  for (const row of primary.counts) add(row);
  for (const row of scheduled.counts) {
    if (!bySkill.has(row[0])) add(row);
  }
  const scheduleKeys = new Map(scheduled.counts.map(([key]) => [key,[key,1]]));
  for (const [key, ,variant] of primary.counts) scheduleKeys.set(key,[key,1,variant]);
  fill([...scheduleKeys.values()]);
  const subjects = new Set(scheduled.counts.flatMap(([key]) => relatedSubjects[key.split(':')[0]] || []));
  fill([...subjects].flatMap(subject => keys(subject)).map(key => [key,1]));
  fill(allSkills.map(key => [key,1]));
  return {...primary,counts:[...bySkill.values()],evening:true,expanded:[...bySkill.keys()].some(key => !scheduleKeys.has(key)),
    observeKeys:primary.manual ? [...scheduleKeys.keys()] : []};
}

export function subjectPlan(subject, skill) {
  if (subject === 'english' && skill === 'high-frequency') {
    return {title:skillName('english:high-frequency'),counts:[['english:high-frequency',10]],manual:false};
  }
  if (skill) return {title:skillName(subject + ':' + skill), counts:[[subject + ':' + skill,4]], manual:true};
  return {title:subjects[subject][0] + ' skill check', counts:keys(subject).map(key => [key,2]), manual:true};
}

export function reviewPlan(items) {
  const focus = reviewSkills(items).slice(0,3);
  const spelling = 'english:high-frequency';
  const hasMissedWord = [...latestSpellingResults(items).values()].some(item => item.result === 'incorrect');
  if (hasMissedWord && !focus.includes(spelling)) focus.splice(2,1,spelling);
  return {title:'Try again',counts:focus.map(key => [key,3]),manual:true,retryMissedWords:true};
}

export function latestSpellingResults(items) {
  const results = new Map();
  for (const {question,result} of items) {
    if (question.dictation && (result === 'correct' || result === 'incorrect')) results.set(question.id,{question,result});
  }
  return results;
}

function shuffle(values) {
  const copy = [...values];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i],copy[j]] = [copy[j],copy[i]];
  }
  return copy;
}

function rankedQuestions(items, seen) {
  return shuffle(items).sort((a,b) => (seen.get(a.id) ?? -1) - (seen.get(b.id) ?? -1));
}

function pickQuestions(questions, count, seen) {
  const ranked = rankedQuestions(questions,seen);
  const picked = [];
  const variants = new Set();
  while (ranked.length && picked.length < count) {
    const sameExposure = ranked.filter(q => seen.has(q.id) === seen.has(ranked[0].id));
    const next = sameExposure.find(q => q.variant && !variants.has(q.variant)) || ranked[0];
    picked.push(next);
    if (next.variant) variants.add(next.variant);
    ranked.splice(ranked.indexOf(next),1);
  }
  return picked;
}

export function selectQuestions(plan, history) {
  const seen = new Map(history.map((item,i) => [item.question.id,i]));
  const solo = [];
  const groups = [];
  const adult = [];
  for (const [key, count, variant = 'all'] of plan.counts) {
    let available = questionsFor(key,variant);
    const missed = plan.retryMissedWords && key === 'english:high-frequency' ? latestSpellingResults(history) : null;
    const retry = missed ? rankedQuestions(available.filter(q => missed.get(q.id)?.result === 'incorrect'),seen)
      .slice(0,count) : [];
    if (retry.length) available = available.filter(q => !retry.includes(q));
    const writing = plan.manual ? rankedQuestions(available.filter(q => q.type === 'writing'),seen).slice(0,1) : [];
    const autoCount = plan.evening ? count - writing.length : count;
    const selected = [...retry,...pickQuestions(available.filter(markedAutomatically),autoCount-retry.length,seen),...writing];
    if (plan.evening) groups.push(selected);
    else solo.push(...selected);
    if (plan.manual && !plan.evening) adult.push(...available.filter(q => q.type === 'observe'));
  }
  if (plan.evening) {
    const maxGroup = Math.max(0,...groups.map(group => group.length));
    for (let index = 0; index < maxGroup; index++) {
      for (const group of groups) {
        if (group[index]) solo.push(group[index]);
      }
    }
    for (const key of plan.observeKeys) adult.push(...bank[key].filter(q => q.type === 'observe'));
  }
  return practiceItems([...solo,...adult]);
}

export function practiceItems(questions) {
  return questions.map(question => ({
    question:question.options ? {...question,options:shuffle(question.options)} : question,response:null,
  }));
}

export function pickCustomQuestions(key,count,history) {
  const seen = new Map(history.map((item,i) => [item.question.id,i]));
  const pool = questionPool(key).filter(markedAutomatically);
  if (key !== READING_TOPIC) return pickQuestions(pool,count,seen);

  const passages = new Map();
  for (const question of rankedQuestions(pool,seen)) {
    const group = passages.get(question.passage) || [];
    group.push(question);
    passages.set(question.passage,group);
  }
  const unseenCount = group => group.filter(question=>!seen.has(question.id)).length;
  return [...passages.values()].sort((a,b)=>
    Math.min(count,unseenCount(b))-Math.min(count,unseenCount(a)) ||
    Math.min(count,b.length)-Math.min(count,a.length)).flat().slice(0,count);
}

export function refreshDraftQuestions(record, history) {
  const oldSequence = ({question,response}) => question.subject === 'maths' && question.skill === 'sequence' &&
    question.askStep !== false && (!response || hasCompleteWorking(question,response) === false);
  const sequenceCount = record.items.filter(oldSequence).length;
  if (!sequenceCount) return record.items;
  const seen = new Map(history.map(({question},i) => [question.id,i]));
  const existing = new Set(record.items.map(({question}) => question.id));
  const available = questionsFor('maths:sequence','all').filter(question => !existing.has(question.id));
  const sequences = pickQuestions(available,sequenceCount,seen);
  return record.items.map(item => oldSequence(item) && sequences.length ? {question:sequences.shift(),response:null} : item);
}

export const commands = {
  forward: ['↑','Forward'], back: ['↓','Back'], left: ['↰','Turn left'], right: ['↱','Turn right'],
};

export function walkGrid(question, sequence) {
  const position = [...question.start];
  const path = [position];
  const steps = [[-1,0],[0,1],[1,0],[0,-1]];
  for (const command of sequence) {
    const [row,col,direction] = path.at(-1);
    if (command === 'left' || command === 'right') {
      path.push([row,col,(direction + (command === 'left' ? 3 : 1)) % 4]);
      continue;
    }
    const [dr,dc] = steps[direction];
    const sign = command === 'back' ? -1 : 1;
    const next = [row + dr * sign, col + dc * sign, direction];
    if (next[0] < 0 || next[0] > 2 || next[1] < 0 || next[1] > 2) return {path, offGrid:true};
    path.push(next);
  }
  return {path, offGrid:false};
}

function normalise(value) {
  return String(value).trim().toLowerCase().replace(/[-‐‑]+/g,' ').replace(/\s+/g,' ');
}

export function resultTotals(items) {
  const totals = {correct:0,incorrect:0,skipped:0,pending:0};
  for (const item of items) totals[score(item)]++;
  return totals;
}

export function score(item) {
  const {question, response, mark} = item;
  if (question.type === 'observe') return mark || 'pending';
  if (response === null || response === '' || (Array.isArray(response) && !response.length)) return 'skipped';
  if (question.type === 'writing') return mark || 'pending';
  if (question.type === 'entry' && topicKey(question) === MONEY_TOPIC) {
    const expected = moneyAmount(question.answer);
    const entered = moneyAmount(response);
    if (expected) return entered && entered.number === expected.number &&
      (!expected.unit || !entered.unit || entered.unit === expected.unit) ? 'correct' : 'incorrect';
  }
  if (question.dictation) {
    const spelling = value => String(value).trim().toLowerCase().replaceAll('’',"'");
    return spelling(response) === spelling(question.answer) ? 'correct' : 'incorrect';
  }
  if (hasCompleteWorking(question,response) === false) return 'skipped';
  const working = describeWorking(item);
  if (working) return working.checks.every(check => check.pass) ? 'correct' : 'incorrect';
  if (question.type === 'grid') {
    const {path,offGrid} = walkGrid(question,response);
    const [row,col] = path.at(-1);
    return !offGrid && row === question.goal[0] && col === question.goal[1] ? 'correct' : 'incorrect';
  }
  if (question.words) {
    const submitted = normalise(response).split(/(?:[,\s]+and[,\s]+|[,\s]+)/).filter(Boolean).sort();
    return submitted.join(',') === [...question.words].sort().join(',') ? 'correct' : 'incorrect';
  }
  if (question.mode === 'numeric') return /^\d+$/.test(String(response).trim()) &&
    Number(response) === Number(question.answer) ? 'correct' : 'incorrect';
  return normalise(response) === normalise(question.answer) ? 'correct' : 'incorrect';
}
