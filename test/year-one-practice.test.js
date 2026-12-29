const test = require('node:test');
const assert = require('node:assert/strict');

test('all Year 1 skills are reachable and objective questions have valid answers', async () => {
  const {bank, subjects} = await import('../assets/year-one/questions.mjs');
  const {allSkills, score, selectQuestions, subjectPlan} = await import('../assets/year-one/practice.mjs');
  const ids = new Set();
  for (const key of allSkills) {
    assert.ok(bank[key]?.length, key);
    for (const question of bank[key]) {
      assert.ok(!ids.has(question.id), question.id);
      ids.add(question.id);
      if (question.type === 'choice') assert.ok(question.options.includes(question.answer), question.id);
      if (question.type === 'line') assert.ok(Number(question.answer) >= 0 && Number(question.answer) <= 10, question.id);
      if (question.type === 'observe') assert.equal(score({question,response:null}), 'pending');
    }
  }
  for (const subject of Object.keys(subjects)) {
    const items = selectQuestions(subjectPlan(subject),[]);
    for (const key of allSkills.filter(skill => skill.startsWith(subject + ':'))) {
      assert.ok(items.some(({question}) => question.subject + ':' + question.skill === key), key);
    }
  }
  const dailyMaths = selectQuestions(subjectPlan('maths'),[]);
  for (const skill of ['place','parity','names','line','order']) {
    const variants = dailyMaths.filter(({question}) => question.skill === skill).map(({question}) => question.variant);
    assert.equal(new Set(variants).size,2,skill);
  }
});

test('high-frequency dictation scores individual spellings and retries missed words', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {latestSpellingResults,outcomes,reviewPlan,score,selectQuestions,skillResult,subjectPlan} =
    await import('../assets/year-one/practice.mjs');
  const key = 'english:high-frequency';
  const questions = bank[key];
  assert.equal(questions.length,100);
  assert.equal(new Set(questions.map(q => q.answer)).size,100);
  assert.equal(selectQuestions(subjectPlan('english','high-frequency'),[]).length,10);
  const word = answer => questions.find(q => q.answer === answer);
  assert.match(word('their').dictation,/their bags/);
  assert.equal(score({question:word('don’t'),response:"Don't"}),'correct');
  assert.equal(score({question:word('don’t'),response:'dont'}),'incorrect');
  const wrong = ['there','their','too'].map(answer => ({question:word(answer),response:'to'}));
  const history = outcomes([{status:'submitted',items:[
    ...wrong,{question:word('their'),response:'their'},{question:word('too'),response:null},
  ]}]);
  assert.equal(skillResult(history,key).attempts,3);
  assert.equal(latestSpellingResults(history).get(word('their').id).result,'correct');
  const retry = selectQuestions(reviewPlan(history),history);
  assert.deepEqual(new Set(retry.slice(0,2).map(item => item.question.answer)),new Set(['there','too']));
  assert.ok(!retry.some(item => item.question.answer === 'their'));
  const olderMiss = outcomes([{status:'submitted',items:[
    wrong[0],...questions.slice(0,9).map(question => ({question,response:question.answer})),
  ]}]);
  assert.equal(skillResult(olderMiss,key).misses,0);
  assert.equal(selectQuestions(reviewPlan(olderMiss),olderMiss)[0].question.answer,'there');
});

test('every high-frequency word has a bundled audio clip', async () => {
  const {stat} = require('node:fs/promises');
  const {join} = require('node:path');
  const {bank} = await import('../assets/year-one/questions.mjs');
  for (const question of bank['english:high-frequency']) {
    const file = join(__dirname,'../assets/year-one/dictation',question.id.split(':').at(-1) + '.m4a');
    assert.ok((await stat(file)).size > 1000,question.id);
  }
});

test('Geography covers the five book lessons and scores map taps by the selected point', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {score,selectQuestions,subjectPlan,focusPlan,eveningPlan} = await import('../assets/year-one/practice.mjs');
  const {questionBankView} = await import('../assets/year-one/bank-view.mjs');
  const items = selectQuestions(subjectPlan('geography'),[]);
  for (const topic of ['earth','continents','oceans','directions','position','classroom']) {
    const questions = items.filter(({question}) => question.skill === topic).map(({question}) => question);
    assert.ok(questions.some(q => q.visual),topic);
    assert.ok(questions.some(q => q.variant === 'recall'),topic);
  }
  for (const [topic,count] of [['continents',7],['oceans',5]]) {
    const maps = bank['geography:' + topic].filter(q => q.visual?.kind === 'geo-map');
    assert.equal(maps.length,count);
    for (const question of maps) {
      assert.deepEqual(question.visual.pins.map(pin => pin.label),question.options);
      assert.equal(score({question,response:question.answer}),'correct');
      assert.equal(score({question,response:question.options.find(option => option !== question.answer)}),'incorrect');
    }
  }
  assert.ok(items.some(({question}) => question.skill === 'classroom' && question.type === 'observe'));
  const evening = selectQuestions(eveningPlan(focusPlan('geography')),[]);
  assert.equal(evening.filter(({question}) => question.type !== 'observe' && question.subject === 'geography').length,20);
  const parentPreview = questionBankView('geography','continents');
  assert.match(parentPreview,/geography-world\.png/);
  assert.match(parentPreview,/Expected answer/);
  assert.doesNotMatch(parentPreview,/data-action="choose"/);
});

test('Robotics reviews all three school projects with diagrams and parent-marked observations', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {pickCustomQuestions,score} = await import('../assets/year-one/practice.mjs');
  const {questionBankView} = await import('../assets/year-one/bank-view.mjs');
  for (const skill of ['walking','fan','carousel']) {
    const key = 'robotics:' + skill;
    const questions = bank[key];
    assert.ok(pickCustomQuestions(key,10,[]).length===10);
    assert.ok(questions.some(q=>q.variant==='motion'));
    assert.ok(questions.some(q=>q.type==='observe'));
    const diagram = questions.find(q=>q.visual?.diagram===skill);
    assert.equal(score({question:diagram,response:diagram.answer}),'correct');
    assert.ok(questionBankView('robotics',skill).includes('robotics-'+skill+'.png'));
  }
  const circuit = bank['robotics:fan'].find(q=>q.visual?.diagram==='circuit');
  assert.equal(score({question:circuit,response:'A'}),'incorrect');
  assert.equal(score({question:circuit,response:'B'}),'correct');
});

test('skill reports keep distinct recent evidence and review gives missed skills another set', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {practicePlan, outcomes, reviewPlan, selectQuestions, skillResult} = await import('../assets/year-one/practice.mjs');
  const parity = bank['maths:parity'];
  const sequence = bank['maths:sequence'];
  const history = outcomes([{status:'submitted',items:[
    ...parity.slice(0,3).map(question => ({question,response:question.answer})),
    {question:parity[0],response:parity[0].answer},
    ...sequence.slice(0,2).map(question => ({question,response:'999'})),
    {question:sequence[2],response:null},
  ]}]);
  assert.deepEqual(skillResult(history,'maths:parity'),{
    label:'Looks strong', hits:3, misses:0, attempts:3, total:4, correct:4, incorrect:0, skipped:0, pending:0,
  });
  assert.equal(skillResult(history,'maths:sequence').label,'Needs practice');
  assert.equal(skillResult(history,'maths:sequence').skipped,1);
  const review = reviewPlan(history);
  assert.deepEqual(review.counts,[['maths:sequence',3]]);
  assert.ok(selectQuestions(review,history).every(({question}) =>
    !sequence.slice(0,3).some(previous => previous.id === question.id)));
  assert.ok(practicePlan(history).counts.some(([key, count]) => key === 'maths:sequence' && count >= 2));
});

test('robot scoring checks position, orientation, and staying within the board', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {score} = await import('../assets/year-one/practice.mjs');
  const question = bank['computing:grid'][0];
  assert.equal(score({question,response:['forward','forward','right','forward','forward']}),'correct');
  assert.equal(score({question,response:['right','forward','forward','left','forward','forward']}),'correct');
  assert.equal(score({question,response:['forward','forward','forward','right','forward','forward']}),'incorrect');
  assert.equal(score({question,response:['right','forward','forward']}),'incorrect');
  assert.equal(score({question,response:[]}), 'skipped');
});

test('AI planner sends skill totals and can target weak variants without sending answers', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {outcomes,selectQuestions} = await import('../assets/year-one/practice.mjs');
  const {planningEvidence,validateEvidence,planningPool,validateSuggestion,completeSuggestion,approvedPlan} =
    await import('../assets/year-one/planner.mjs');
  const sequence = bank['maths:sequence'][0];
  const writing = bank['english:writing'].find(question => question.type === 'writing');
  const history = outcomes([{status:'submitted',items:[
    {question:sequence,response:'999'},
    {question:writing,response:'Private writing example',mark:'correct'},
  ]}]);
  const evidence = planningEvidence(history);
  assert.deepEqual(evidence,[
    {key:'maths:sequence',variant:'all',right:0,wrong:1},
    {key:'maths:sequence',variant:'up',right:0,wrong:1},
  ]);
  assert.deepEqual(validateEvidence([{...evidence[0], response:'Private'}]),[evidence[0]]);
  assert.equal(validateEvidence([{...evidence[0],wrong:500}]),null);
  const pool = planningPool('maths',evidence);
  const suggestion = {
    insight:'One forward sequence needs another check.',
    morningPrompt:'Count from 12 to 15.',
    selections:[{id:'maths:sequence/up',count:2},{id:'maths:parity/all',count:2}],
  };
  assert.equal(validateSuggestion({...suggestion,selections:[{id:'made-up',count:2},suggestion.selections[1]]},pool),null);
  const draft = validateSuggestion(suggestion,pool);
  assert.equal(draft.total,4);
  const repaired = completeSuggestion({...suggestion,selections:[suggestion.selections[0],suggestion.selections[0]]},pool);
  assert.ok(repaired.total >= 4 && repaired.total <= 10);
  assert.ok(repaired.selections.some(option => option.id === 'maths:sequence/up'));

  const items = selectQuestions(approvedPlan({...draft,date:'2026-11-26'}),history);
  assert.equal(items.length,20);
  assert.ok(items.filter(item => item.question.skill === 'sequence').every(item =>
    item.question.variant === 'up' && item.question.id !== sequence.id));
});

test('number-line steps distinguish wrong direction, start, size and count', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {score} = await import('../assets/year-one/practice.mjs');
  const {describeWorking,numberLineLimit} = await import('../assets/year-one/working.mjs');
  const question = bank['maths:line'].find(q => q.start === 8 && q.answer === '5');
  const mistakes = response => describeWorking({question,response}).checks.filter(check => !check.pass).map(check => check.id);
  assert.equal(numberLineLimit(question),11);
  assert.equal(score({question,response:'5'}),'correct');
  assert.equal(score({question,response:[8]}),'skipped');
  assert.equal(score({question,response:[8,7,6,5]}),'correct');
  assert.deepEqual(mistakes([8,9,10,11]),['working-direction','working-landing']);
  assert.deepEqual(mistakes([8,7,6]),['working-count','working-landing']);
  assert.deepEqual(mistakes([8,5]),['working-size','working-count']);
  assert.deepEqual(mistakes([9,8,7,6]),['working-start','working-landing']);
  assert.equal(score({question,response:[8,5]}),'incorrect');
});

test('sequences count forward by one without requiring a step size and keep past scores', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {outcomes,refreshDraftQuestions,score,selectQuestions} = await import('../assets/year-one/practice.mjs');
  const {approvedPlan,planningEvidence,validateEvidence} = await import('../assets/year-one/planner.mjs');
  const {describeWorking} = await import('../assets/year-one/working.mjs');
  for (const question of bank['maths:sequence']) {
    assert.equal(question.variant,'up');
    assert.equal(question.step,1);
    const values = question.prompt.split('\n')[1].split(',').map(value =>
      Number(value.includes('_') ? question.answer : value));
    assert.ok(values.slice(1).every((value,index) => value === values[index]+1));
  }
  const current = bank['maths:sequence'][0];
  const attempt = {question:current,response:{value:current.answer,direction:'up'}};
  assert.equal(score(attempt),'correct');
  assert.equal(score({...attempt,response:{...attempt.response,value:'999'}}),'incorrect');
  assert.ok(!describeWorking(attempt).checks.some(check => check.id === 'working-size'));
  const question = {type:'entry',mode:'numeric',skill:'sequence',subject:'maths',id:'maths:sequence:1',
    variant:'down',step:2,answer:'1',prompt:'Fill in the missing number.\n7,  5,  3,  ___'};
  const correct = {question,response:{value:'1',direction:'down',size:'2'}};
  const wrongStep = {question,response:{value:'1',direction:'down',size:'3'}};
  assert.equal(score(correct),'correct');
  assert.equal(score(wrongStep),'incorrect');
  assert.equal(score({question,response:question.answer}),'correct');
  assert.equal(score({question,response:{value:question.answer,direction:'down',size:''}}),'skipped');
  assert.ok(describeWorking(wrongStep).checks.some(check => check.id === 'working-size' && !check.pass));
  const history = outcomes([{status:'submitted',items:[wrongStep,attempt]}]);
  const evidence = planningEvidence(history);
  assert.ok(evidence.every(row => row.variant !== 'working-size' && row.variant !== 'down'));
  assert.deepEqual(validateEvidence(evidence),evidence);
  const resumed = refreshDraftQuestions({items:[correct,{question,response:null}]},history);
  assert.equal(resumed[0],correct);
  assert.equal(resumed[1].question.askStep,false);
  assert.notEqual(resumed[1].question.id,current.id);
  const oldPlan = approvedPlan({selections:[{key:'maths:sequence',count:2,variant:'down'}],focusSubject:'maths'});
  const sequences = selectQuestions(oldPlan,history).filter(item => item.question.skill === 'sequence');
  assert.ok(sequences.length >= 2 && sequences.every(item => item.question.askStep === false));
});

test('a finished Maths follow-up makes a fresh recheck immediately available', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {outcomes,selectQuestions} = await import('../assets/year-one/practice.mjs');
  const {availableRecheck} = await import('../assets/year-one/planner.mjs');
  const question = bank['maths:line'].find(q => q.start === 8 && q.answer === '5');
  const source = {id:'approved',status:'submitted',mode:'planned',submitted:Date.parse('2026-11-26T18:00Z'),
    items:[{question,response:[8,7,6,5]}]};
  const plan = availableRecheck([source]);
  assert.equal(plan.sourceId,'approved');
  const items = selectQuestions(plan,outcomes([source]));
  assert.equal(items.length,2);
  assert.ok(items.every(item => item.question.id !== question.id && item.question.variant === '−'));
  assert.equal(availableRecheck([source,{status:'submitted',mode:'recheck',sourceId:'approved'}]),null);
});

test('evening sets have twenty distinct solo questions and keep parent activities separate', async () => {
  const {subjects} = await import('../assets/year-one/questions.mjs');
  const {focusPlan,eveningPlan,outcomes,practicePlan,selectQuestions,EVENING_TOTAL} = await import('../assets/year-one/practice.mjs');
  for (const subject of Object.keys(subjects)) {
    const items = selectQuestions(eveningPlan(focusPlan(subject)),[]);
    const solo = items.slice(0,EVENING_TOTAL).map(item => item.question);
    assert.equal(solo.length,20,subject);
    assert.ok(solo.every(question => question.type !== 'observe'),subject);
    assert.equal(new Set(solo.map(question => question.id)).size,20,subject);
    assert.ok(items.slice(EVENING_TOTAL).every(item => item.question.type === 'observe'),subject);
    if (subject === 'english') assert.ok(solo.some(q => q.type === 'writing'));
    if (subject === 'robotics') {
      assert.equal(solo.filter(q => q.subject === 'robotics').length,20);
      assert.equal(items.length,24);
    }
  }
  const initial = selectQuestions(practicePlan([]),[]);
  const history = outcomes([{status:'submitted',items:initial}]);
  const next = selectQuestions(practicePlan(history),history);
  assert.equal(next.filter(item => item.question.type !== 'observe').length,20);
  assert.notEqual(practicePlan(history).title,practicePlan([]).title);
});

test('Tens and ones is available again with the same skill for saved attempts', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {outcomes,practicePlan,refreshDraftQuestions,selectQuestions,skillName,skillResult,subjectPlan} =
    await import('../assets/year-one/practice.mjs');
  const {approvedPlan,planningEvidence,validateEvidence} = await import('../assets/year-one/planner.mjs');
  assert.equal(skillName('maths:place'),'Tens and ones');
  const old = {question:{id:'maths:place:21',subject:'maths',skill:'place',type:'entry',mode:'numeric',
    variant:'tens',answer:'2',prompt:'How many tens are in 21?'},response:'2'};
  const history = outcomes([{status:'submitted',items:[old]}]);
  assert.equal(skillResult(history,'maths:place').correct,1);
  const evidence = planningEvidence(history);
  assert.ok(evidence.some(row => row.key === 'maths:place' && row.variant === 'tens' && row.right === 1));
  assert.deepEqual(validateEvidence(evidence),evidence);
  const draft = [{...old,response:null}];
  assert.equal(refreshDraftQuestions({items:draft},history),draft);
  const selected = selectQuestions(approvedPlan({selections:[{key:'maths:place',count:2,variant:'ones'}]}),history);
  assert.equal(selected.length,20);
  assert.equal(selected.filter(({question}) => question.skill === 'place' && question.variant === 'ones').length,2);
  assert.equal(selectQuestions(subjectPlan('maths','place'),history).length,4);
  assert.equal(bank['maths:place'].find(q => q.id === 'maths:place:ones-50').answer,'0');
  assert.ok(practicePlan([]).counts.some(([key]) => key === 'maths:place'));
});

test('the workbook skills appear in practice', async () => {
  const {bank} = await import('../assets/year-one/questions.mjs');
  const {focusPlan,eveningPlan,selectQuestions,score} = await import('../assets/year-one/practice.mjs');
  const workbookSkills = new Set(['maths','english','science'].flatMap(subject => selectQuestions(eveningPlan(focusPlan(subject)),[])
    .map(({question}) => question.subject + ':' + question.skill)));
  for (const skill of ['counting','compare','doubles','halving','bonds','calculation','patterns','line-shapes','money']) {
    assert.ok(workbookSkills.has('maths:'+skill),skill);
  }
  for (const skill of ['english:reading','english:grammar','english:alphabet','english:syllables','science:body','science:senses','science:sound']) {
    assert.ok(workbookSkills.has(skill),skill);
  }
  const words = bank['english:grammar'].find(q => q.words?.includes('garden'));
  assert.equal(score({question:words,response:'Garden and class'}),'correct');
  assert.equal(score({question:words,response:'class, class'}),'incorrect');
});

test('Year 1 practice and plans stay scoped, and assigned history feeds native progress once', async () => {
  const data = new Map();
  const previousStorage = Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
    get length() {return data.size;},
    key:index => [...data.keys()][index] ?? null,
    getItem:key => data.get(key) ?? null,
    setItem:(key,value) => data.set(key,String(value)),
    removeItem:key => data.delete(key),
  }});
  try {
    const {assignLegacyPlan,assignLegacyRun,clearProfilePractice,readyPlan,runs,savePlan,saveRun} =
      await import('../assets/year-one/storage.mjs');
    const {practiceAttempts,practiceProgress} = await import('../assets/year-one/hub-progress.mjs');
    const {bank} = await import('../assets/year-one/questions.mjs');
    const warning = message => assert.fail(message);
    const question = bank['maths:parity'][0];
    const record = {id:'old',revision:0,status:'submitted',title:'Maths',submitted:Date.parse('2026-11-26T18:00Z'),
      activeMs:61000,items:[{question,response:question.answer}]};
    assert.ok(saveRun(record,warning));
    assert.equal(runs('a').length,0);
    assert.equal(runs(null).length,1);
    assert.ok(assignLegacyRun('old','a',warning));
    assert.equal(assignLegacyRun('old','b',warning),false);
    assert.equal(runs('b').length,0);
    const plan = {date:'2026-11-27',selections:[]};
    localStorage.setItem('gamehub.year-one-plans.v1.'+plan.date,JSON.stringify(plan));
    assert.ok(assignLegacyPlan(plan.date,'a'));
    savePlan('b',{...plan,note:'Different child'});
    assert.equal(readyPlan('a').legacyDate,plan.date);
    const firstPlan = readyPlan('b');
    assert.equal(firstPlan.note,'Different child');
    assert.equal(readyPlan('b',[{planId:firstPlan.id,status:'draft'}]),null);
    savePlan('b',{...plan,note:'Second same-day plan'});
    assert.notEqual(readyPlan('b').id,firstPlan.id);
    assert.equal(readyPlan('b').note,'Second same-day plan');
    assert.deepEqual(practiceProgress('a'),{plays:1,bestScore:100,gradedPlays:1,totalSeconds:61,lastPlayed:'2026-11-26T18:00:00.000Z'});
    assert.equal(practiceAttempts('b').length,0);
    clearProfilePractice('a');
    assert.equal(practiceProgress('a').plays,0);
    assert.equal(readyPlan('a'),null);
    assert.equal(readyPlan('b').note,'Second same-day plan');
  } finally {
    if (previousStorage) Object.defineProperty(globalThis,'localStorage',previousStorage);
    else delete globalThis.localStorage;
  }
});
