import {bank,skills,subjects} from './questions.mjs';

export const MAX_CUSTOM_QUESTIONS = 20;
export const READING_TOPIC = 'english:reading';
export const MONEY_TOPIC = 'maths:money';
let generated = [];

export function setGeneratedQuestions(questions) {
  generated = questions;
}

export function questionPool(key) {
  return [...(bank[key] || []),...generated.filter(q => q.subject + ':' + q.skill === key)];
}

export function isSoloQuestion(question) {
  return question.type !== 'observe' && question.type !== 'writing';
}

export function allowsGeneration(subject, skill) {
  const key = topicKey({subject,skill});
  return key === READING_TOPIC || (bank[key] || []).some(q =>
    isSoloQuestion(q) && ['entry','choice'].includes(q.type) && !q.visual && !q.dictation && !q.passage);
}

export function customTopic(input) {
  const {subject,skill,count} = input || {};
  return typeof subject === 'string' && typeof skill === 'string' &&
    Object.hasOwn(skills,subject) && Object.hasOwn(skills[subject],skill) &&
    Number.isInteger(count) && count >= 1 && count <= MAX_CUSTOM_QUESTIONS ?
    {subject,skill,count,title:subjects[subject][0] + ' · ' + skills[subject][skill]} : null;
}

export function customTopics(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > MAX_CUSTOM_QUESTIONS) return null;
  const topics = rows.map(customTopic);
  if (topics.some(topic => !topic) ||
    topics.reduce((total,topic) => total + topic.count,0) > MAX_CUSTOM_QUESTIONS ||
    new Set(topics.map(topicKey)).size !== topics.length) return null;
  return topics;
}

export function topicKey({subject,skill}) {
  return subject + ':' + skill;
}

export function promptKey(prompt) {
  return prompt.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}_]+/gu,' ').trim();
}

export function draftQuestionKey(question) {
  return [question.passage,question.prompt].filter(Boolean).map(promptKey).join('\n');
}

export function readingPassage(value) {
  if (typeof value !== 'string') return null;
  const passage = value.trim();
  const wordCount = promptKey(passage).split(/\s+/).length;
  return passage.length <= 1000 && wordCount >= 12 && wordCount <= 100 ? passage : null;
}

export function moneyAmount(value) {
  if (typeof value !== 'string') return null;
  const match = /^(?:(gh₵|₵|ghs)\s*)?(\d+)(?:\.(\d+))?(?:\s*(cedis?|pesewas?|ghp))?$/i.exec(value.trim());
  if (!match || (match[1] && match[4])) return null;
  const [,prefix,whole,decimal,suffix] = match;
  const fraction = decimal?.replace(/0+$/,'');
  return {number:whole.replace(/^0+(?=\d)/,'') + (fraction ? '.'+fraction : ''),
    unit:prefix || /^cedis?$/i.test(suffix || '') ? 'cedi' : suffix ? 'pesewa' : null};
}

function mathsAnswer(skill,prompt) {
  if (skill === 'sequence') {
    const match = /^Fill in the missing number\.\n([\d_, ]+)$/i.exec(prompt);
    const values = match?.[1].split(',').map(value => value.trim());
    if (values?.length !== 4 || values.filter(value => value === '___').length !== 1 ||
      !values.every(value => /^(\d+|___)$/.test(value))) return null;
    const gap = values.indexOf('___');
    const start = Number(values.find(value => value !== '___')) - (gap === 0 ? 1 : 0);
    return start >= 0 && start + 3 <= 50 &&
      values.every((value,index) => index === gap || Number(value) === start + index) ?
      String(start + gap) : null;
  }
  if (skill === 'place') {
    const digit = /^(?:in (\d+),? how many (tens|ones) are there|how many (tens|ones) (?:are (?:there )?in|does) (\d+)(?: have)?)\?$/i.exec(prompt);
    if (digit) {
      const number = Number(digit[1] ?? digit[4]);
      const kind = (digit[2] ?? digit[3]).toLowerCase();
      return number >= 10 && number <= 50 ? String(kind === 'tens' ? Math.floor(number/10) : number%10) : null;
    }
    const build = /^what number (?:has|is made of) (\d) tens? and (\d) ones?\?$/i.exec(prompt);
    const number = build ? Number(build[1]+build[2]) : 0;
    return number >= 10 && number <= 50 ? String(number) : null;
  }
  if (skill === 'parity') {
    const values = prompt.match(/\b\d+\b/g);
    if (values?.length !== 1 || Number(values[0]) > 50 || !/\bodd\b/i.test(prompt) || !/\beven\b/i.test(prompt)) return null;
    return Number(values[0])%2 ? 'odd' : 'even';
  }
  return undefined;
}

export function validateDraftQuestion(row,topic) {
  if (!row || typeof row.prompt !== 'string' || typeof row.answer !== 'string' ||
    !Array.isArray(row.options) || !row.options.every(option => typeof option === 'string')) return null;
  const prompt = row.prompt.trim();
  let answer = row.answer.trim();
  let options = row.options.map(option => option.trim());
  if (!promptKey(prompt) || prompt.length > 260 || !answer || answer.length > 80 || options.some(option => !option || option.length > 80)) return null;
  if (topicKey(topic) === MONEY_TOPIC) {
    answer = moneyAmount(answer)?.number;
    options = options.map(option=>moneyAmount(option)?.number);
    if (!answer || options.some(option=>!option)) return null;
  }
  const optionKey = option => promptKey(option) || option;
  if (options.length && (options.length < 2 || options.length > 4 || !options.includes(answer) ||
    new Set(options.map(optionKey)).size !== options.length)) return null;
  const expected = topic.subject === 'maths' ? mathsAnswer(topic.skill,prompt) : undefined;
  if (expected === null || (expected !== undefined && answer.toLowerCase() !== expected)) return null;
  if (topicKey(topic) === READING_TOPIC) {
    const passage = readingPassage(row.passage);
    const phrase = promptKey(answer);
    if (!passage || !phrase || !(' '+promptKey(passage)+' ').includes(' '+phrase+' ')) return null;
    return {prompt,answer,options,passage};
  }
  return {prompt,answer,options};
}
