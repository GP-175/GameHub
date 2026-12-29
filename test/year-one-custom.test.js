const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const express = require('express');
const {mountYearOneCustom} = require('../server/year-one-custom');

test('custom sets approve new questions once and deliver an exact set and results across devices',async t => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(),'gamehub-custom-test-'));
  const file = path.join(folder,'sets.json');
  process.env.OPENAI_API_KEY = 'fixture';
  process.env.YEAR_ONE_PLANNER_PIN = '123456';
  const first = {prompt:'What number has 2 tens and 4 ones?',answer:'24',options:[]};
  const second = {prompt:'In 30, how many ones are there?',answer:'0',options:['0','1','3']};
  const groupedMaths = {prompt:'What number has 4 tens and 3 ones?',answer:'43',options:[]};
  const groupedEnglish = {prompt:'Which word is the plural of raincoat?',answer:'raincoats',options:['raincoat','raincoats','raincoates']};
  let attempts = 0;
  const app = express();
  app.use(express.json());
  mountYearOneCustom(app,()=>(_req,_res,next)=>next(),{file,generate:async (_instructions,input,name,schema) => {
    if (name==='year_one_custom_groups') {
      assert.ok(schema.properties.groups);
      assert.deepEqual(input.groups.map(({key,count})=>({key,count})),[
        {key:'maths:place',count:1},{key:'english:plurals',count:1},
      ]);
      return {groups:[
        {key:'english:plurals',questions:[groupedEnglish]},
        {key:'maths:place',questions:[groupedMaths]},
      ]};
    }
    assert.equal(name,'year_one_custom_questions');
    assert.ok(schema.properties.questions);
    assert.equal(input.topic,'Tens and ones');
    assert.equal(input.count,attempts===0 ? 2 : 1);
    return {questions:attempts++===0 ? [first,first,{...second,answer:'3'}] : [second]};
  }});
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(async () => {
    await new Promise((resolve,reject)=>server.close(error=>error ? reject(error) : resolve()));
    await fs.rm(folder,{force:true,recursive:true});
  });
  const url = 'http://127.0.0.1:'+server.address().port+'/api/year-one/custom';
  let cookie;
  async function call(route,body,{parent = false,expected = 200} = {}) {
    const headers = {};
    if (parent && cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(url+route,{headers,...(body===undefined ? {} : {method:'POST',body:JSON.stringify(body)})});
    assert.equal(response.status,expected,route + ' returned '+response.status+' '+(response.status!==expected ? await response.clone().text() : ''));
    const session = response.headers.get('set-cookie');
    if (session && response.ok) cookie = session.split(';')[0];
    return response.json();
  }

  const topic = {subject:'maths',skill:'place',count:2};
  await call('/draft',{...topic,pin:'654321'},{expected:403});
  const {questions} = await call('/draft',{...topic,pin:'123456'});
  assert.deepEqual(questions,[first,second]);
  assert.deepEqual((await call('/catalog')).questions,[]);
  const assignment = {...topic,profileId:'child-a',requestId:'first',items:questions};
  await call('/assign',assignment,{expected:403});
  const saved = await call('/assign',assignment,{parent:true});
  assert.deepEqual(await call('/assign',assignment,{parent:true}),saved);
  const catalog = await call('/catalog');
  assert.equal(catalog.questions.length,2);
  assert.ok(catalog.questions.every(row=>row.origin==='ai'));
  await call('/assign',{...assignment,requestId:'dupe'},{parent:true,expected:409});
  const pending = await call('/assignments/child-a');
  assert.deepEqual(pending.sets[0].questions,catalog.questions);
  assert.deepEqual((await call('/assignments/child-b')).sets,[]);
  await call('/submit/'+saved.id,{profileId:'child-b',responses:['24','0']},{expected:404});
  await call('/submit/'+saved.id,{profileId:'child-a',responses:['24','0'],activeMs:2000});
  await call('/submit/'+saved.id,{profileId:'child-a',responses:['2','3']});
  assert.deepEqual(await call('/assignments/child-a'),{sets:[],completed:[saved.id]});
  await call('/reports/child-a',undefined,{expected:403});
  const {records} = await call('/reports/child-a',undefined,{parent:true});
  const {resultTotals} = await import('../assets/year-one/practice.mjs');
  assert.deepEqual(resultTotals(records[0].items),{correct:2,incorrect:0,skipped:0,pending:0});
  const bankSet = await call('/assign',{...topic,profileId:'child-a',requestId:'bank-set',
    items:catalog.questions.map(row=>({id:row.id}))},{parent:true});
  assert.notEqual(bankSet.id,saved.id);

  const {bank} = await import('../assets/year-one/questions.mjs');
  const maths = {...topic,count:1};
  const english = {subject:'english',skill:'plurals',count:1};
  const science = {subject:'science',skill:'senses',count:1};
  const grouped = await call('/draft',{groups:[maths,english]},{parent:true});
  assert.deepEqual(grouped.groups,[{key:'maths:place',questions:[groupedMaths]},
    {key:'english:plurals',questions:[groupedEnglish]}]);
  const existing = bank['science:senses'][0];
  const mixed = {profileId:'child-a',requestId:'mixed-set',groups:[
    {...maths,items:[groupedMaths]},{...english,items:[groupedEnglish]},{...science,items:[{id:existing.id}]},
  ]};
  await call('/assign',{...mixed,groups:[mixed.groups[0],mixed.groups[0]]},{parent:true,expected:400});
  await call('/assign',{...mixed,groups:[
    mixed.groups[0],{...english,items:[{id:existing.id}]},
  ]},{parent:true,expected:400});
  const mixedSet = await call('/assign',mixed,{parent:true});
  assert.match(mixedSet.title,/Maths, English, Science/);
  const loaded = (await call('/assignments/child-a')).sets.find(set=>set.id===mixedSet.id);
  assert.deepEqual(loaded.questions.map(({subject,skill,answer})=>[subject,skill,answer]),[
    ['maths','place','43'],['english','plurals','raincoats'],['science','senses',existing.answer],
  ]);
  await call('/submit/'+mixedSet.id,{profileId:'child-a',responses:['43','raincoats',existing.answer]});
  const mixedReport = await call('/reports/child-a',undefined,{parent:true});
  assert.equal(resultTotals(mixedReport.records.find(row=>row.assignmentId===mixedSet.id).items).correct,3);
  assert.equal((await call('/catalog')).questions.length,4);
  assert.equal(JSON.parse(await fs.readFile(file,'utf8')).assignments.length,3);
});

test('custom maths sequence drafts count forward by one and have the correct answer',async () => {
  const {validateDraftQuestion} = await import('../assets/year-one/custom-questions.mjs');
  const topic = {subject:'maths',skill:'sequence'};
  const row = {prompt:'Fill in the missing number.\n___, 41, 42, 43',answer:'40',options:[]};
  assert.deepEqual(validateDraftQuestion(row,topic),row);
  assert.equal(validateDraftQuestion({...row,answer:'39'},topic),null);
  assert.equal(validateDraftQuestion({...row,prompt:'Fill in the missing number.\n4, 6, ___, 10'},topic),null);
});

test('AI reading drafts keep one passage per group, including replacements, bank reuse and reports',async t => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(),'gamehub-reading-test-'));
  const file = path.join(folder,'sets.json');
  process.env.OPENAI_API_KEY = 'fixture';
  process.env.YEAR_ONE_PLANNER_PIN = '123456';
  const passage = 'Ama packed a blue kite in her bag. She went to the park with her dad. They sat next to a tall tree before she flew the kite.';
  const secondPassage = 'Yaw put a red book into his bag. He walked to the library with his sister. They sat near the window and read together.';
  const first = [
    {prompt:'What colour was it?',answer:'blue',options:['blue','green','red']},
    {prompt:'Where did she go?',answer:'the park',options:[]},
    {prompt:'Who went with Ama?',answer:'her dad',options:[]},
  ];
  const second = [
    {prompt:'What colour was it?',answer:'red',options:['blue','green','red']},
    {prompt:'Where did Yaw walk?',answer:'the library',options:[]},
    {prompt:'Who went with Yaw?',answer:'his sister',options:[]},
  ];
  const replacement = {prompt:'What did Ama fly?',answer:'the kite',options:['the kite','a balloon','a plane']};
  const app = express();
  app.use(express.json());
  mountYearOneCustom(app,()=>(_req,_res,next)=>next(),{file,generate:async (_instructions,input,name,schema) => {
    if (name==='year_one_reading_question') {
      assert.equal(input.passage,passage);
      assert.ok(input.avoid.includes(first[0].prompt));
      return {questions:[first[0],replacement]};
    }
    assert.equal(name,'year_one_reading_passages');
    assert.deepEqual(input.questionsPerPassage,[3,3]);
    assert.ok(schema.properties.passages);
    return {passages:[
      {passage,questions:[{...first[0],answer:'green'},...first]},
      {passage:secondPassage,questions:second},
    ]};
  }});
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(async () => {
    await new Promise((resolve,reject)=>server.close(error=>error ? reject(error) : resolve()));
    await fs.rm(folder,{force:true,recursive:true});
  });
  const url = 'http://127.0.0.1:'+server.address().port+'/api/year-one/custom';
  let cookie;
  async function call(route,body,expected=200) {
    const headers = cookie ? {Cookie:cookie} : {};
    if (body!==undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(url+route,{headers,...(body===undefined ? {} : {method:'POST',body:JSON.stringify(body)})});
    assert.equal(response.status,expected,route);
    const session = response.headers.get('set-cookie');
    if (session) cookie = session.split(';')[0];
    return response.json();
  }

  const topic = {subject:'english',skill:'reading',count:6};
  const draft = await call('/draft',{pin:'123456',groups:[topic]});
  const expected = [...first.map(q=>({...q,passage})),...second.map(q=>({...q,passage:secondPassage}))];
  assert.deepEqual(draft.groups,[{key:'english:reading',questions:expected}]);
  const replaced = await call('/draft',{...topic,count:1,passage,exclude:first.map(q=>q.prompt)});
  assert.deepEqual(replaced.questions,[{...replacement,passage}]);
  const items = [...expected];
  items[2] = replaced.questions[0];
  const assignment = {requestId:'reading-set',profileId:'p_reader',groups:[{...topic,items}]};
  await call('/assign',{...assignment,groups:[{...topic,items:[{...items[0],passage:''},...items.slice(1)]}]},400);
  const saved = await call('/assign',assignment);
  const catalog = await call('/catalog');
  assert.deepEqual(catalog.questions.map(q=>q.passage),items.map(q=>q.passage));
  const {setGeneratedQuestions} = await import('../assets/year-one/custom-questions.mjs');
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {pickCustomQuestions,resultTotals,skillResult,outcomes} = await import('../assets/year-one/practice.mjs');
  setGeneratedQuestions(catalog.questions);
  try {
    const seen = bank['english:reading'].map(question=>({question}));
    const picked = pickCustomQuestions('english:reading',3,seen);
    assert.equal(new Set(picked.map(q=>q.passage)).size,1);
    assert.ok(picked.every(q=>q.origin==='ai'));
  } finally { setGeneratedQuestions([]); }
  const pending = await call('/assignments/p_reader');
  assert.deepEqual(pending.sets[0].questions,catalog.questions);
  await call('/submit/'+saved.id,{profileId:'p_reader',responses:items.map(q=>q.answer)});
  const {records} = await call('/reports/p_reader');
  assert.deepEqual(records[0].items.map(item=>item.question.passage),items.map(q=>q.passage));
  assert.equal(resultTotals(records[0].items).correct,6);

  const samePrompt = [records[0].items[0],records[0].items[3]];
  assert.equal(skillResult(outcomes([{status:'submitted',items:samePrompt}]),'english:reading').attempts,2);
});

test('money answers are numeric in new drafts and saved answers are rescored',async () => {
  const {validateDraftQuestion} = await import('../assets/year-one/custom-questions.mjs');
  const {score} = await import('../assets/year-one/practice.mjs');
  const topic = {subject:'maths',skill:'money'};
  const draft = {prompt:'How many cedis are left?',answer:'4 cedis',options:[]};
  assert.equal(validateDraftQuestion(draft,topic).answer,'4');
  assert.equal(validateDraftQuestion({...draft,answer:'4 cedis and 2 pesewas'},topic),null);
  const question = {...draft,...topic,type:'entry',mode:'text'};
  for (const response of ['4','4.00','GH₵4']) assert.equal(score({question,response}),'correct');
  for (const response of ['5','4 pesewas','-4','4 and 5']) assert.equal(score({question,response}),'incorrect');
});
