'use strict';

const { timingSafeEqual } = require('node:crypto');

const MODEL = 'gpt-6-luna';
const SOURCE = 'https://api.openai.com/v1/responses';

function plannerEnabled() {
  return Boolean(process.env.OPENAI_API_KEY && /^\d{6,12}$/.test(process.env.YEAR_ONE_PLANNER_PIN || ''));
}

function correctPin(pin) {
  if (typeof pin !== 'string' || !/^\d{6,12}$/.test(pin)) return false;
  const expected = Buffer.from(process.env.YEAR_ONE_PLANNER_PIN);
  const actual = Buffer.from(pin);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function suggestionSchema(pool) {
  return {
    type:'object', additionalProperties:false,
    properties:{
      insight:{type:'string'},
      morningPrompt:{type:'string'},
      selections:{type:'array', minItems:2, maxItems:8, items:{
        type:'object', additionalProperties:false,
        properties:{id:{type:'string',enum:pool.map(item => item.id)},count:{type:'integer',minimum:1,maximum:3}},
        required:['id','count'],
      }},
    },
    required:['insight','morningPrompt','selections'],
  };
}

const instructions = [
  'Draft a parent-facing Year 1 practice plan based on anonymous curriculum counts.',
  'Explain one observed pattern in at most two short sentences (max 480 characters). Cite actual right/out-of-total counts, keep claims limited to the recent sample, and say if evidence is sparse. Use working-* rows as independent checks on the method (for example working-direction counts jump or pattern direction). Do not add these overlapping counts together or infer why a specific error happened.',
  'Write one self-contained oral practice question a parent can read aloud before the set as written (max 220 characters). Give all start numbers, steps or examples needed to answer it.',
  'If the oral question asks for a missing number in a sequence, use a sequence that increases by one each time. Ask for the missing number without asking for the step size.',
  'Select between 2 and 8 offered IDs, using at most one per skill key. Use a count from 1 to each option maximum. Select 4 to 10 questions altogether.',
  'Include at least one scheduled option, at least one revisit option when available, and a recall option when available and compatible. Prefer a variant with repeated misses over its general skill when possible.',
  'All output is for the parent. Use warm, plain British English and avoid names, diagnoses, links or external activities.',
].join(' ');

async function generateSuggestion(evidence, pool, fetchResponse = fetch) {
  return requestStructured(instructions,{evidence,options:pool},'year_one_practice_plan',suggestionSchema(pool),900,fetchResponse);
}

async function requestStructured(instructions,input,name,schema,maxOutputTokens,fetchResponse = fetch) {
  const response = await fetchResponse(SOURCE,{
    method:'POST',
    headers:{Authorization:'Bearer ' + process.env.OPENAI_API_KEY,'Content-Type':'application/json'},
    signal:AbortSignal.timeout(25000),
    body:JSON.stringify({
      model:MODEL, instructions, store:false, max_output_tokens:maxOutputTokens, reasoning:{effort:'low'},
      input:JSON.stringify(input),
      text:{format:{type:'json_schema',name,strict:true,schema}},
    }),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => ({}));
    const code = failure.error?.code;
    const error = new Error('Planner provider request failed');
    error.code = response.status === 401 ? 'key_rejected' :
      code === 'insufficient_quota' ? 'insufficient_quota' :
      response.status === 429 ? 'provider_busy' :
      (response.status === 403 || code === 'model_not_found') ? 'model_unavailable' : 'provider_error';
    throw error;
  }
  const result = await response.json();
  const text = (result.output || []).flatMap(part => part.type === 'message' ? part.content : [])
    .filter(part => part.type === 'output_text').map(part => part.text).join('');
  return JSON.parse(text);
}

function mountYearOnePlanner(app, rateLimit) {
  app.get('/api/year-one/planner', (_req,res) =>
    res.set('Cache-Control','no-store').json({enabled:plannerEnabled()}));
  app.post('/api/year-one/planner',
    (req,res,next) => {
      res.set('Cache-Control','no-store');
      if (!plannerEnabled()) return res.status(503).json({error:'planner_disabled'});
      const origin = req.get('origin');
      const host = req.get('host');
      if (origin && origin !== req.protocol + '://' + host) return res.status(403).json({error:'origin'});
      next();
    },
    rateLimit({name:'year-one-plan-ip',limit:8,windowMs:600000,key:req => req.socket.remoteAddress}),
    async (req,res,next) => {
      if (!correctPin(req.body?.pin)) return res.status(403).json({error:'wrong_pin'});
      const {subjects} = await import('../assets/year-one/questions.mjs');
      const {validateEvidence,planningPool} = await import('../assets/year-one/planner.mjs');
      const evidence = validateEvidence(req.body?.evidence);
      if (!evidence?.length) return res.status(400).json({error:'no_evidence'});
      const requestedFocus = req.body?.focusSubject;
      const focusSubject = typeof requestedFocus === 'string' && Object.hasOwn(subjects,requestedFocus) ? requestedFocus : 'maths';
      res.locals.practicePlan = {evidence,focusSubject,pool:planningPool(focusSubject,evidence)};
      next();
    },
    rateLimit({name:'year-one-plan-global',limit:24,windowMs:86400000,key:() => 'all'}),
    async (_req,res) => {
      const {evidence,focusSubject,pool} = res.locals.practicePlan;
      const {completeSuggestion} = await import('../assets/year-one/planner.mjs');
      try {
        const draft = completeSuggestion(await generateSuggestion(evidence,pool),pool);
        if (!draft) return res.status(502).json({error:'invalid_plan'});
        return res.json({focusSubject,...draft});
      } catch (error) {
        const allowed = ['key_rejected','insufficient_quota','provider_busy','model_unavailable','provider_error'];
        const reason = allowed.includes(error.code) ? error.code : 'provider_error';
        return res.status(502).json({error:reason});
      }
    });
}

module.exports = {correctPin,plannerEnabled,requestStructured,generateSuggestion,mountYearOnePlanner};
