'use strict';

const fs = require('node:fs');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const {correctPin,plannerEnabled,requestStructured} = require('./year-one-planner');

const endpoint = '/api/year-one/custom';
const validId = id => typeof id === 'string' && /^[a-z0-9_-]{1,100}$/i.test(id);
const questionsSchema = {type:'array',items:{
  type:'object',additionalProperties:false,required:['prompt','answer','options'],
  properties:{prompt:{type:'string'},answer:{type:'string'},options:{type:'array',items:{type:'string'}}},
}};
const schema = {type:'object',additionalProperties:false,required:['questions'],properties:{questions:questionsSchema}};
const groupedSchema = {type:'object',additionalProperties:false,required:['groups'],properties:{groups:{type:'array',items:{
  type:'object',additionalProperties:false,required:['key','questions'],
  properties:{key:{type:'string'},questions:questionsSchema},
}}}};
const readingSchema = {type:'object',additionalProperties:false,required:['passages'],properties:{passages:{type:'array',items:{
  type:'object',additionalProperties:false,required:['passage','questions'],
  properties:{passage:{type:'string'},questions:questionsSchema},
}}}};
const readingInstructions = [
  'Write original Year 1 reading comprehension in simple British English, using familiar settings, short sentences and everyday words.',
  'Read each passage request in order. Write one self-contained passage of about 30 to 75 words for it and the exact requested number of questions about that passage.',
  'Ask different questions about people, places, actions or the order of events. The correct answer must be a short word or phrase copied from the passage.',
  'Prefer three distinct choices, including the exact answer. Return an empty options array only when the typed answer is one unambiguous word. Distractors should be clearly wrong based on the passage.',
  'Use plain text. Avoid supplied old passages and omit headings, explanations, links and personal details.',
].join(' ');
const instructions = [
  'Draft the requested number of original questions for a Year 1 child in plain British English.',
  'Stay within the requested subject and topic. Do not refer to audio, images, passages, activities or external content.',
  'For French, write directions in English and use French spellings where needed.',
  'Use a short unambiguous question and answer. Return an empty options array for a typed answer, or two to four distinct options including the exact answer.',
  'For arithmetic use small whole numbers. For number sequences use the prompt Fill in the missing number. followed by a newline and exactly four comma-separated positions, counting forward by one from 0 to 50, with exactly one ___ in place of its number.',
  'For odd and even, include a single numeral from 0 to 50 and both words odd and even; the answer is Odd or Even.',
  'For tens and ones use numbers 10 to 50, phrased as In 24, how many ones are there? or What number has 2 tens and 4 ones?',
  'For money word problems name the currency in the question, use one unit throughout (cedis or pesewas), ask for a numerical amount and put only digits in the answer and any choices. Omit currency symbols and words from answers and choices.',
  'Avoid the supplied existing prompts, and never repeat a prompt within the batch. Omit explanations, markdown and personal details.',
].join(' ');

async function draftReading(generate,topic,prior,passage,excluded) {
  const {draftQuestionKey,promptKey,readingPassage,validateDraftQuestion} = await import('../assets/year-one/custom-questions.mjs');
  if (passage) {
    const result = await generate(
      'Write a different Year 1 reading comprehension question about the supplied passage. Keep the passage as written. The answer must be a short phrase copied from it. Return an empty options array for a typed answer or two to four distinct choices including the exact answer. Avoid the supplied question prompts.',
      {passage,count:1,avoid:[...excluded,...prior.filter(q=>q.passage===passage).map(q=>q.prompt)].slice(-40)},
      'year_one_reading_question',schema,1000);
    const known = new Set([...excluded,...prior.filter(q=>q.passage===passage).map(q=>q.prompt)].map(promptKey));
    const question = (Array.isArray(result?.questions) ? result.questions : [])
      .map(row=>validateDraftQuestion({...row,passage},topic)).find(row=>row && !known.has(promptKey(row.prompt)));
    return question ? [question] : [];
  }

  const passages = Math.ceil(topic.count/5);
  const counts = Array.from({length:passages},(_,index)=>Math.ceil((topic.count-index)/passages));
  const blocks = counts.map(count=>({count,questions:[]}));
  const existing = [...new Set(prior.map(q=>q.passage).filter(Boolean))];
  const knownPassages = new Set(existing.map(promptKey));
  for (let attempt=0; attempt<2; attempt++) {
    const remaining = blocks.filter(block=>!block.questions.length);
    if (!remaining.length) break;
    const result = await generate(readingInstructions,{
      questionsPerPassage:remaining.map(block=>block.count),
      avoidPassages:existing.slice(-10),
    },'year_one_reading_passages',readingSchema,5000);
    if (!Array.isArray(result?.passages)) continue;
    for (const [index,block] of remaining.entries()) {
      const row = result.passages[index];
      const text = readingPassage(row?.passage);
      if (!text || knownPassages.has(promptKey(text)) || !Array.isArray(row.questions)) continue;
      const unique = new Map();
      for (const item of row.questions) {
        const question = validateDraftQuestion({...item,passage:text},topic);
        if (question) unique.set(draftQuestionKey(question),question);
      }
      if (unique.size < block.count) continue;
      block.questions = [...unique.values()].slice(0,block.count);
      knownPassages.add(promptKey(text));
      existing.push(text);
    }
  }
  return blocks.flatMap(block=>block.questions);
}

async function draftTextQuestions(generate,drafts,skills,excluded) {
  const {promptKey,validateDraftQuestion} = await import('../assets/year-one/custom-questions.mjs');
  for (let attempt=0; attempt<2; attempt++) {
    const remaining = drafts.filter(draft=>draft.questions.length < draft.count);
    if (!remaining.length) break;
    const mixed = remaining.length>1;
    const inputs = remaining.map(({key,subject,skill,count,existing,questions})=>({
      ...(mixed ? {key} : {}),subject,topic:skills[subject][skill],count:count-questions.length,
      avoid:[...excluded,...questions.map(q=>q.prompt),...existing.slice(mixed ? -24 : -70)],
    }));
    const result = await generate(mixed ? instructions +
      ' Return one group for each supplied key, copying its key exactly and keeping its questions on that topic.' : instructions,
      mixed ? {groups:inputs} : inputs[0],mixed ? 'year_one_custom_groups' : 'year_one_custom_questions',
      mixed ? groupedSchema : schema,4000);
    const generated = mixed ? (Array.isArray(result?.groups) ? result.groups : []) :
      [{key:remaining[0].key,questions:result?.questions}];
    for (const draft of remaining) {
      const rows = generated.find(group=>group?.key===draft.key)?.questions;
      for (const row of Array.isArray(rows) ? rows : []) {
        const question = validateDraftQuestion(row,draft);
        if (!question || draft.known.has(promptKey(question.prompt))) continue;
        draft.known.add(promptKey(question.prompt));
        draft.questions.push(question);
        if (draft.questions.length===draft.count) break;
      }
    }
  }
}

function mountYearOneCustom(app, rateLimit, {
  file = process.env.YEAR_ONE_CUSTOM_PATH || path.join(__dirname,'../.data/year-one-custom.json'),
  generate = requestStructured,
} = {}) {
  const parentSessions = new Map();
  const cookieName = 'gamehub_year_one_parent';
  const lifetime = 12 * 3600000;

  function read() {
    try { return JSON.parse(fs.readFileSync(file,'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return {questions:[],assignments:[]};
    }
  }

  function write(data) {
    fs.mkdirSync(path.dirname(file),{recursive:true});
    const temp = file + '.' + randomUUID();
    try {
      fs.writeFileSync(temp,JSON.stringify(data),{mode:0o600,flag:'wx'});
      fs.renameSync(temp,file);
    } finally {
      fs.rmSync(temp,{force:true});
    }
  }

  function sameOrigin(req,res,next) {
    const origin = req.get('origin');
    if (origin && origin !== req.protocol + '://' + req.get('host')) return res.status(403).json({error:'origin'});
    next();
  }

  function parentAuthenticated(req) {
    const token = req.get('cookie')?.match(new RegExp('(?:^|;\\s*)' + cookieName + '=([a-f0-9-]+)(?:;|$)'))?.[1];
    return (parentSessions.get(token) || 0) > Date.now();
  }

  function parentAccess(req,res,next) {
    if (parentAuthenticated(req)) return next();
    if (!correctPin(req.body?.pin)) return res.status(403).json({error:'wrong_pin'});
    const now = Date.now();
    for (const [key,expires] of parentSessions) if (expires <= now) parentSessions.delete(key);
    const token = randomUUID();
    parentSessions.set(token,now+lifetime);
    res.cookie(cookieName,token,{httpOnly:true,sameSite:'strict',secure:req.secure,path:endpoint,maxAge:lifetime});
    next();
  }

  const limit = (name,count,windowMs = 600000) => rateLimit({name:'year-one-custom-'+name,limit:count,windowMs});
  app.use(endpoint,(_req,res,next) => {
    res.set('Cache-Control','no-store');
    next();
  });
  app.get(endpoint+'/catalog',(_req,res) => res.json({questions:read().questions,ai:plannerEnabled()}));
  app.post(endpoint+'/parent',sameOrigin,limit('pin',35),parentAccess,(_req,res) => res.json({ok:true}));

  app.post(endpoint+'/draft',sameOrigin,limit('pin',35),parentAccess,limit('draft',14),
    rateLimit({name:'year-one-custom-daily',limit:48,windowMs:86400000,key:()=> 'all'}),async (req,res) => {
    if (!plannerEnabled()) return res.status(503).json({error:'planner_disabled'});
    const {allowsGeneration,customTopics,promptKey,readingPassage,READING_TOPIC,topicKey} = await import('../assets/year-one/custom-questions.mjs');
    const {bank,skills} = await import('../assets/year-one/questions.mjs');
    const grouped = req.body?.groups !== undefined;
    const topics = customTopics(grouped ? req.body.groups : [req.body]);
    if (!topics || topics.some(({subject,skill}) => !allowsGeneration(subject,skill))) {
      return res.status(400).json({error:'unsupported_topic'});
    }
    const savedQuestions = read().questions;
    const excluded = !grouped && Array.isArray(req.body.exclude) ? req.body.exclude.slice(0,20)
      .filter(prompt => typeof prompt === 'string' && prompt.length <= 260) : [];
    const drafts = topics.map(topic => {
      const key = topicKey(topic);
      const prior = [...bank[key],...savedQuestions.filter(q=>topicKey(q)===key)];
      const existing = prior.map(q=>q.prompt);
      return {...topic,key,prior,existing,known:new Set([...existing,...excluded].map(promptKey)),questions:[]};
    });
    const reading = drafts.find(draft=>draft.key===READING_TOPIC);
    const passage = readingPassage(req.body.passage);
    if (req.body.passage !== undefined && (!passage || grouped || !reading || reading.count!==1)) {
      return res.status(400).json({error:'invalid_question'});
    }
    try {
      const readingPromise = reading ? draftReading(generate,reading,reading.prior,passage,excluded) : Promise.resolve([]);
      const textPromise = draftTextQuestions(generate,drafts.filter(draft=>draft!==reading),skills,excluded);
      const [readingQuestions] = await Promise.all([readingPromise,textPromise]);
      if (reading) reading.questions = readingQuestions;
      if (drafts.some(draft=>draft.questions.length!==draft.count)) return res.status(422).json({error:'draft_shortfall'});
      return res.json(grouped ? {groups:drafts.map(({key,questions})=>({key,questions}))} : {questions:drafts[0].questions});
    } catch (error) {
      return res.status(502).json({error:['key_rejected','insufficient_quota','provider_busy','model_unavailable'].includes(error.code) ? error.code : 'provider_error'});
    }
  });

  app.post(endpoint+'/assign',sameOrigin,limit('pin',35),parentAccess,async (req,res) => {
    const {customTopics,allowsGeneration,draftQuestionKey,isSoloQuestion,MONEY_TOPIC,promptKey,READING_TOPIC,topicKey,validateDraftQuestion} = await import('../assets/year-one/custom-questions.mjs');
    const {bank,subjects} = await import('../assets/year-one/questions.mjs');
    const {profileId,requestId} = req.body || {};
    const groups = req.body?.groups === undefined ? [req.body] : req.body.groups;
    const topics = customTopics(groups);
    if (!topics || !validId(profileId) || !validId(requestId) ||
      !groups.every((group,index)=>Array.isArray(group.items) && group.items.length===topics[index].count))
      return res.status(400).json({error:'invalid_set'});
    const data = read();
    const saved = data.assignments.find(set => set.requestId===requestId && set.profileId===profileId);
    if (saved) return res.json({id:saved.id,title:saved.title});
    const selected = [];
    const newQuestions = [];
    for (const [index,topic] of topics.entries()) {
      const {subject,skill} = topic;
      const key = topicKey(topic);
      const pool = [...bank[key],...data.questions.filter(q=>topicKey(q)===key)].filter(isSoloQuestion);
      const byId = new Map(pool.map(q=>[q.id,q]));
      const questionKey = key===READING_TOPIC ? draftQuestionKey : q=>promptKey(q.prompt);
      const byPrompt = new Set(pool.map(questionKey));
      for (const row of groups[index].items) {
        if (row?.id) {
          const question = byId.get(row.id);
          if (!question || selected.includes(question)) return res.status(400).json({error:'invalid_set'});
          selected.push(question);
          continue;
        }
        const draft = allowsGeneration(subject,skill) && validateDraftQuestion(row,topic);
        if (!draft) return res.status(400).json({error:'invalid_question'});
        const identity = questionKey(draft);
        if (byPrompt.has(identity)) return res.status(409).json({error:'duplicate_question'});
        byPrompt.add(identity);
        const {prompt,answer,options,passage} = draft;
        const question = {id:key+':ai-'+randomUUID(),subject,skill,prompt,answer,origin:'ai',...(passage ? {passage} : {}),
          ...(options.length ? {type:'choice',options} : {type:'entry',mode:key===MONEY_TOPIC || /^\d+$/.test(answer) ? 'numeric' : 'text'})};
        selected.push(question);
        newQuestions.push(question);
      }
    }
    const names = [...new Set(topics.map(topic=>subjects[topic.subject][0]))];
    const title = topics.length===1 ? topics[0].title : names.length===1 ?
      names[0] + ' · Mixed topics' : 'Mixed practice · ' + names.join(', ');
    const set = {id:randomUUID(),requestId,profileId,title,questions:selected,assigned:Date.now()};
    data.questions.push(...newQuestions);
    data.assignments.push(set);
    write(data);
    return res.json({id:set.id,title});
  });

  app.get(endpoint+'/assignments/:profileId',(req,res) => {
    const matches = read().assignments.filter(set => set.profileId===req.params.profileId);
    res.json({sets:matches.filter(set=>!set.result).map(({id,title,questions})=>({id,title,questions})),
      completed:matches.filter(set=>set.result).map(set=>set.id)});
  });
  app.get(endpoint+'/reports/:profileId',(req,res) => {
    if (!parentAuthenticated(req)) return res.status(403).json({error:'wrong_pin'});
    res.json({records:read().assignments.filter(set=>set.profileId===req.params.profileId && set.result).map(set=>set.result)});
  });
  app.post(endpoint+'/submit/:id',sameOrigin,limit('submit',100),async (req,res) => {
    const {EVENING_TOTAL,localDay} = await import('../assets/year-one/practice.mjs');
    const {profileId,responses,activeMs} = req.body || {};
    const data = read();
    const set = data.assignments.find(row=>row.id===req.params.id && row.profileId===profileId);
    if (!set) return res.status(404).json({error:'unknown_set'});
    if (set.result) return res.json({ok:true});
    if (!Array.isArray(responses) || responses.length!==set.questions.length ||
      !responses.every((response,index) => validResponse(set.questions[index],response)))
      return res.status(400).json({error:'invalid_answers'});
    const submitted = Date.now();
    set.result = {id:'custom-'+set.id,assignmentId:set.id,profileId,date:localDay(new Date(submitted)),
      mode:'custom',title:set.title,created:set.assigned,submitted,status:'submitted',evening:set.questions.length===EVENING_TOTAL,
      activeMs:Number.isFinite(activeMs) ? Math.min(Math.max(0,activeMs),86400000) : 0,
      items:set.questions.map((question,index)=>({question,response:responses[index]}))};
    write(data);
    res.json({ok:true});
  });
}

function validResponse(question,response) {
  if (response === null || (typeof response === 'string' && response.length<=260 &&
    !['line','grid'].includes(question.type))) return true;
  if (Array.isArray(response)) {
    if (question.type==='grid') return response.length<=16 && response.every(value=>['forward','back','left','right'].includes(value));
    if (question.type==='line') return response.length<=25 && response.every(value=>Number.isInteger(value) && value>=0 && value<=100);
  }
  return response && typeof response==='object' && question.skill==='sequence' && Number.isInteger(question.step) &&
    typeof response.value==='string' && response.value.length<=3 && ['', 'up','down'].includes(response.direction) &&
    (response.size===undefined || (typeof response.size==='string' && response.size.length<=3));
}

module.exports = {mountYearOneCustom};
