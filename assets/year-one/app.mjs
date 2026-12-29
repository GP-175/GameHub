import {moneyAmount,MONEY_TOPIC,topicKey} from './custom-questions.mjs';
import {bank, skills, subjects} from './questions.mjs';
import {commands, EVENING_SET_SIZE, EVENING_TOTAL, localDay, outcomes, practiceItems, practicePlan, refreshDraftQuestions, resultTotals, reviewPlan, score, selectQuestions, skillName, subjectPlan} from './practice.mjs';
import {approvedPlan, availableRecheck} from './planner.mjs';
import {hasCompleteWorking, numberLineLimit, sequenceChoices} from './working.mjs';
import {isPracticeStorageKey,readyPlan,runs,saveRun} from './storage.mjs';
import {action,escape,questionVisual} from './format.mjs';
import {loadAssignedPractice,loadCustomCatalog,shareCustomResult} from './custom-api.mjs';

const app = document.querySelector('#app');
const notice = document.querySelector('#notice');
const parentButton = document.querySelector('#parent');
let view = 'home';
let profile = null;
let clockAt = null;
let subject = null;
let run = null;
let warningTimer;
let dictationPlayer = null;
let assignedSets = [];
let completedAssignments = [];
let assignedProfile = null;
let assignedRequest = null;

function warn(message) {
  notice.textContent = message;
  notice.hidden = false;
  clearTimeout(warningTimer);
  warningTimer = setTimeout(() => {notice.hidden = true;}, 6500);
}

function stopQuestionAudio() {
  const player = dictationPlayer;
  dictationPlayer = null;
  player?.pause();
  window.speechSynthesis?.cancel();
}

function playDictation(question) {
  stopQuestionAudio();
  const clip = encodeURIComponent(question.id.split(':').at(-1)) + '.m4a';
  const player = new Audio(new URL('./dictation/' + clip,import.meta.url).href);
  dictationPlayer = player;
  function fallback() {
    if (dictationPlayer !== player) return;
    stopQuestionAudio();
    if (window.speechSynthesis) window.Hub?.speak(question.dictation,{rate:.85});
    else warn('The audio could not play. Ask a grown-up to read from the Question Bank.');
  }
  player.addEventListener('error',fallback,{once:true});
  player.play().catch(fallback);
}

function savePractice() {
  const before = run.activeMs || 0;
  const now = performance.now();
  if (clockAt !== null) run.activeMs = before + now - clockAt;
  if (!saveRun(run,warn)) {
    run.activeMs = before;
    return false;
  }
  if (clockAt !== null) clockAt = now;
  return true;
}

function stopClock() {
  if (clockAt !== null && run?.status === 'draft') savePractice();
  clockAt = null;
}

function startClock() {
  if (view === 'practice' && !document.hidden && app.querySelector('#question')) clockAt = performance.now();
}

function practiceProfiles() {
  return window.Hub.getProfiles().filter(kid => window.Hub.isGameEnabled(kid.id,'year-one-practice'));
}

function renderProfiles() {
  const profiles = practiceProfiles();
  app.innerHTML = `<section class="panel stack">
    <h1 tabindex="-1">Who’s practising?</h1>
    ${profiles.length ? `<div class="subjects">${profiles.map(kid =>
      action(kid.name,'select-profile','tile','data-key="' + escape(kid.id) + '"')).join('')}</div>` :
      '<p>Open GameHub to add a child profile or enable Year 1 Practice for an existing profile.</p>'}
  </section>`;
}

function changeView(next) {
  stopQuestionAudio();
  if (next !== 'practice' || atEveningBreak(run)) stopClock();
  view = next;
  render();
  if (next === 'home') void refreshAssigned();
  app.querySelector('h1')?.focus({preventScroll:true});
  window.scrollTo(0,0);
  if (clockAt === null) startClock();
}

function render() {
  parentButton.hidden = view === 'practice';
  parentButton.href = '../parent.html' + (profile ? '?child=' + encodeURIComponent(profile.id) : '') + '#year-one';
  if (!profile || view === 'profiles') {
    renderProfiles();
    return;
  }
  if (view === 'practice') {
    if (atEveningBreak(run)) renderBreak();
    else renderQuestion();
  }
  else if (view === 'submitted') renderSubmitted();
  else if (view === 'subject') renderSubject();
  else renderHome();
}

function renderHome() {
  const records = runs(profile.id);
  const history = outcomes(records);
  const plan = practicePlan(history);
  const draft = records.findLast(record => record.status === 'draft' && record.mode !== 'custom');
  const personal = readyPlan(profile.id,records);
  const review = reviewPlan(history);
  const recheck = availableRecheck(records);
  const customDrafts = records.filter(record=>record.mode==='custom' && record.status==='draft' &&
    (assignedProfile!==profile.id || !completedAssignments.includes(record.assignmentId)));
  const assignments = assignedProfile===profile.id ? assignedSets.filter(set=>!records.some(record=>record.assignmentId===set.id)) : [];
  app.innerHTML = `
    ${assignments.length || customDrafts.length ? `<section class="panel stack section assigned-practice" aria-label="Assigned practice">
      <h2>Assigned practice</h2>
      ${[...customDrafts,...assignments].map(set=>`<div class="actions">
        <div><b>${escape(set.title)}</b><p class="muted">${(set.items || set.questions).length} questions</p></div>
        ${action(set.assignmentId ? 'Resume' : 'Start','assigned','primary','data-key="'+escape(set.assignmentId || set.id)+'"')}
      </div>`).join('')}
    </section>` : ''}
    <section class="hero stack">
      <p class="eyebrow">Playing as ${escape(profile.name)}</p>
      <h1 tabindex="-1">Year 1 Practice</h1>
      <p>${escape(draft ? 'Ready to pick up where you left off?' : personal ? 'Personalised practice is ready' :
        plan.title + ' and review')}</p>
      ${!draft ? '<p>Two sets of 10, with a break in between.</p>' : ''}
      <div class="actions">
        ${draft ? action(draft.evening ? 'Resume Set ' + (draft.index < EVENING_SET_SIZE ? '1' : '2') : 'Resume ' + draft.title,'resume','primary') :
          action('Start Set 1',personal ? 'planned' : 'start-practice','primary')}
        ${practiceProfiles().length > 1 ? action('Switch child','profiles','quiet secondary') : ''}
      </div>
    </section>
    <section class="section stack">
      <h2>Choose a subject</h2>
      <div class="subjects">${Object.entries(subjects).map(([id,[title,icon]]) =>
        `<button class="tile" data-action="subject" data-key="${id}"><span aria-hidden="true">${icon}</span>${title}</button>`).join('')}</div>
      ${recheck ? `<div class="panel stack">
        <h2>Maths recheck</h2><p>${escape(recheck.counts.map(([key]) => skillName(key)).join(' · '))}</p>
        <div class="actions">${action('Start quick recheck','recheck','primary')}</div></div>` : ''}
      ${review.counts.length ? `<div class="panel stack">
        <h2>Try again</h2><p>${escape(review.counts.map(([key]) => skillName(key)).join(' · '))}</p>
        <div class="actions">${action('Practise these skills','review','primary')}</div></div>` : ''}
    </section>`;
}

function renderSubject() {
  const [title, icon] = subjects[subject];
  app.innerHTML = `
    <section class="panel stack">
      <div class="actions">${action('← Practice','home')}</div>
      <h1 tabindex="-1"><span aria-hidden="true">${icon}</span> ${title}</h1>
      <p>Try the whole skill check or pick one skill.</p>
      <div class="actions">${action('Start skill check','subject-check','primary')}</div>
      <div class="subjects">${Object.entries(skills[subject]).map(([id,label]) =>
        action(label,'skill','tile','data-key="' + id + '"')).join('')}</div>
    </section>`;
}

function soloCount(record) {
  return record.items.filter(item => item.question.type !== 'observe').length;
}

function atEveningBreak(record) {
  return record?.evening && record.index === EVENING_SET_SIZE && !record.breakTaken;
}

function renderBreak() {
  app.innerHTML = `
    <section class="hero stack">
      <p class="eyebrow">1 of 2 sets</p>
      <h1 tabindex="-1">Set 1 complete! ⭐</h1>
      <p>Take a break. Your answers are saved. Come back when you’re ready for Set 2.</p>
      <div class="actions">
        ${action('Continue to Set 2','continue-evening','primary')}
        ${action('Finish later','home','quiet secondary')}
      </div>
    </section>`;
}

function resumeDraft(draft,records) {
  const replacements = refreshDraftQuestions(draft,outcomes(records));
  run = draft;
  if (replacements !== draft.items) {
    const updated = {...draft,items:replacements};
    if (!saveRun(updated,warn)) return;
    run = updated;
  }
  changeView('practice');
}

function start(plan, mode, planId = null) {
  const records = runs(profile.id);
  const draft = records.findLast(record => record.status === 'draft' && record.mode !== 'custom');
  if (draft) {
    resumeDraft(draft,records);
    warn('Finish your saved set first. You can then start another one.');
    return;
  }
  const items = selectQuestions(plan,outcomes(records));
  if (!items.length) return;
  const created = Date.now();
  const id = planId ? 'plan-' + profile.id + '-' + planId : created.toString(36) + '-' + Math.random().toString(36).slice(2);
  run = {id, profileId:profile.id, date:localDay(), created, revision:0, title:plan.title, mode, status:'draft', items, index:0, sourceId:plan.sourceId, evening:plan.evening, planId};
  if (!soloCount(run)) {
    run.status = 'submitted';
    run.submitted = created;
    if (savePractice()) changeView('submitted');
  } else if (savePractice()) {
    changeView('practice');
  }
}

async function refreshAssigned() {
  if (!profile || view!=='home' || document.hidden || assignedRequest===profile.id) return;
  const id = profile.id;
  assignedRequest = id;
  try {
    const data = await loadAssignedPractice(id);
    if (profile?.id!==id) return;
    const changed = assignedProfile!==id || data.completed.join()!==completedAssignments.join() ||
      data.sets.map(set=>set.id).join()!==assignedSets.map(set=>set.id).join();
    assignedProfile = id;
    assignedSets = data.sets;
    completedAssignments = data.completed;
    if (changed && view==='home') renderHome();
  } catch {
    // The regular practice menu and saved drafts still work offline.
  } finally {
    if (assignedRequest===id) assignedRequest = null;
  }
}

function startAssigned(id) {
  const records = runs(profile.id);
  const existing = records.find(record=>record.assignmentId===id);
  if (existing) {
    if (existing.status==='draft') resumeDraft(existing,records);
    return;
  }
  const set = assignedProfile===profile.id && assignedSets.find(item=>item.id===id);
  if (!set) return;
  run = {id:'custom-'+set.id,assignmentId:set.id,profileId:profile.id,date:localDay(),created:Date.now(),
    revision:0,title:set.title,mode:'custom',status:'draft',items:practiceItems(set.questions),index:0,
    evening:set.questions.length===EVENING_TOTAL};
  if (savePractice()) changeView('practice');
}

function practicePrompt(question) {
  if (question.id.startsWith('maths:compare:sign-')) {
    return bank['maths:compare'].find(item=>item.id===question.id)?.prompt || question.prompt;
  }
  return question.prompt;
}

function renderQuestion() {
  const total = soloCount(run);
  const set = run.index < EVENING_SET_SIZE ? 1 : 2;
  const questionNumber = run.evening ? run.index % EVENING_SET_SIZE + 1 : run.index + 1;
  const visibleTotal = run.evening ? EVENING_SET_SIZE : total;
  const nextLabel = run.index + 1 === total ? 'Review & finish' :
    run.evening && run.index + 1 === EVENING_SET_SIZE && !run.breakTaken ? 'Finish Set 1' : 'Next';
  const {question:q, response} = run.items[run.index];
  const canListen = q.dictation || (window.speechSynthesis && q.subject !== 'french' &&
    !(q.subject === 'english' && ['reading','syllables','spelling'].includes(q.skill)));
  const money = q.type === 'entry' && topicKey(q) === MONEY_TOPIC ? moneyAmount(q.answer) : null;
  const tapMap = q.type === 'choice' && q.visual?.kind === 'geo-map';
  function option(value, css = 'option', label = value) {
    return action(value,'choose',css,'data-value="' + escape(value) + '" aria-label="' + escape(label) +
      '" aria-pressed="' + (response === value) + '"');
  }
  let control;
  if (tapMap) {
    control = questionVisual(q.visual,pin => option(pin.label,'geo-pin','Point ' + pin.label + ', ' + pin.description));
  } else if (q.type === 'choice') {
    control = '<div class="choices">' + q.options.map(value => option(value)).join('') + '</div>';
  } else if (q.type === 'line') {
    control = `
      <p>Tap your starting number, then tap where you land after each jump.</p>
      ${typeof response === 'string' ? `<p class="muted">Your earlier answer was ${escape(response)}. Tap a starting number to show your jumps.</p>` : ''}
      <div class="number-line" aria-label="Number line">${Array.from({length:numberLineLimit(q)+1},(_,i) =>
        action(String(i),'line-point','command','data-value="' + i + '"')).join('')}</div>
      <p class="muted line-scroll-hint" hidden>Swipe the line to see more numbers.</p>
      <ol class="sequence" aria-live="polite" aria-label="Your jumps"></ol>
      <div class="actions">${action('Undo last','undo')}${action('Clear jumps','clear')}</div>`;
  } else if (q.skill === 'sequence' && Number.isInteger(q.step)) {
    const pattern = sequenceChoices(response);
    control = `
      <div class="pattern stack">
        <div>
          <label for="response">Missing number</label>
          <input id="response" class="answer" inputmode="numeric" autocomplete="off" maxlength="3" value="${escape(pattern.value)}">
        </div>
        <div class="stack">
          <p><b>Which way does the pattern count?</b></p>
          <div class="actions" aria-label="Pattern direction">
            ${action('Forward','sequence-direction','option','data-value="up" aria-pressed="false"')}
            ${action('Backward','sequence-direction','option','data-value="down" aria-pressed="false"')}
          </div>
        </div>
      </div>`;
  } else if (q.type === 'grid') {
    const [row,col,direction] = q.start;
    const [goalRow,goalCol] = q.goal;
    const arrows = ['↑','→','↓','←'];
    control = `
      <p class="muted">The green arrow is your robot. A turn changes the way it faces.</p>
      <div class="grid" role="img" aria-label="Robot at row ${row+1}, column ${col+1}, facing ${['up','right','down','left'][direction]}. Star at row ${goalRow+1}, column ${goalCol+1}.">
        ${Array.from({length:9},(_,i) => {
          const goal = i === goalRow * 3 + goalCol;
          const robot = i === row * 3 + col;
          return '<span class="cell' + (goal ? ' goal' : robot ? ' robot' : '') + '">' + (goal ? '⭐' : robot ? arrows[direction] : '') + '</span>';
        }).join('')}
      </div>
      <div class="actions" aria-label="Commands">${Object.entries(commands).map(([key,[symbol,label]]) =>
        action(symbol + ' ' + label,'command','command','data-key="' + key + '"')).join('')}</div>
      <ol class="sequence" aria-live="polite" aria-label="Your program"></ol>
      <div class="actions">${action('Undo last','undo')}${action('Clear route','clear')}</div>`;
  } else {
    const props = 'id="response" class="answer" aria-labelledby="question" spellcheck="false" autocorrect="off" autocomplete="off" autocapitalize="off" maxlength="260"';
    control = q.type === 'writing' ? '<textarea ' + props + '>' + escape(response ?? '') + '</textarea>' :
      '<input ' + props + ' inputmode="' + (money ? 'decimal' : q.mode === 'numeric' ? 'numeric' : 'text') + '" value="' + escape(response ?? '') + '">';
  }
  app.innerHTML = `
    <section class="panel stack">
      <div class="question-head"><p class="eyebrow">${run.evening ? 'Set ' + set + ' of 2 · ' : ''}Question ${questionNumber} of ${visibleTotal}</p>
        <div class="actions question-tools">${action('Skip','skip')}${action('Pause','home')}</div>
      </div>
      <progress aria-label="Question position" max="${visibleTotal}" value="${questionNumber}"></progress>
      ${q.passage ? `<p class="passage">${escape(q.passage)}</p>` : ''}
      <h1 id="question" class="prompt" tabindex="-1">${escape(practicePrompt(q))}</h1>
      ${canListen ? `<div class="actions">${action(q.dictation ? '🔊 Hear word' : '🔊 Read question','listen',q.dictation ? 'primary' : 'quiet')}</div>` : ''}
      ${tapMap ? '' : questionVisual(q.visual)}
      ${money ? '<p class="muted">Type the number only.</p>' : ''}
      ${control}
      <div class="actions next-row">
        ${action('← Back','previous','quiet',run.index === 0 ? 'disabled' : '')}
        ${action(nextLabel,'next','primary')}
      </div>
    </section>`;
  refreshControls();
}

function refreshControls() {
  const {question,response} = run.items[run.index];
  const answered = hasCompleteWorking(question,response) ??
    (Array.isArray(response) ? response.length > 0 : response !== null && String(response).trim() !== '');
  app.querySelector('[data-action="next"]').disabled = !answered;
  const selection = question.skill === 'sequence' ? sequenceChoices(response).direction : response;
  for (const option of app.querySelectorAll('[data-action="choose"],[data-action="sequence-direction"]')) {
    option.setAttribute('aria-pressed', String(option.dataset.value === selection));
  }
  const sequence = app.querySelector('.sequence');
  if (!sequence) return;
  const route = Array.isArray(response) ? response : [];
  if (question.type === 'line') {
    const line = app.querySelector('.number-line');
    for (const point of line.querySelectorAll('button')) {
      const value = Number(point.dataset.value);
      point.dataset.visited = String(route.includes(value));
      if (value === route.at(-1)) point.setAttribute('aria-current','step');
      else point.removeAttribute('aria-current');
    }
    app.querySelector('.line-scroll-hint').hidden = line.scrollWidth <= line.clientWidth + 1;
    sequence.innerHTML = route.length ? route.map((value,index) =>
      '<li>' + (index === 0 ? 'Start ' : '→ ') + value + '</li>').join('') : '<li class="muted">Your jumps will appear here.</li>';
  } else {
    sequence.innerHTML = route.length ? route.map(key => '<li>' + commands[key][1] + '</li>').join('') :
      '<li class="muted">Your commands will appear here.</li>';
    for (const button of app.querySelectorAll('[data-action="command"]')) button.disabled = route.length >= 16;
  }
  app.querySelector('[data-action="undo"]').disabled = route.length === 0;
  app.querySelector('[data-action="clear"]').disabled = route.length === 0 && typeof response !== 'string';
}

function answer(response) {
  const item = run.items[run.index];
  const before = item.response;
  item.response = response;
  if (!savePractice()) item.response = before;
  refreshControls();
}

function advance(offset) {
  stopQuestionAudio();
  if (run.index + offset === soloCount(run)) {
    stopClock();
    const answered = run.items.slice(0,soloCount(run)).filter(item => score(item) !== 'skipped').length;
    app.innerHTML = `
      <section class="panel stack">
        <h1 tabindex="-1">Ready to finish?</h1>
        <p>You answered ${answered} of ${soloCount(run)} questions.</p>
        ${answered < soloCount(run) ? '<p>You can go back to answer skipped questions.</p>' : ''}
        <div class="actions">${action('← Check my answers','check')}${action('Finish and save','submit','primary')}</div>
      </section>`;
    app.querySelector('h1').focus();
    return;
  }
  const previous = run.index;
  run.index += offset;
  if (savePractice()) changeView('practice');
  else run.index = previous;
}

function submit() {
  run.status = 'submitted';
  run.submitted = Date.now();
  if (savePractice()) {
    const record = run;
    changeView('submitted');
    if (record.mode==='custom') void shareCustomResult(record).catch(() => {
      warn('Your answers are saved here. The report will sync when GameHub can connect.');
    });
  }
  else {
    run.status = 'draft';
    delete run.submitted;
  }
}

function renderSubmitted() {
  const {correct,incorrect,skipped,pending} = resultTotals(run.items);
  const answered = correct + incorrect;
  const reportQuery = new URLSearchParams({child:run.profileId,attempt:run.id});
  app.innerHTML = `
    <section class="hero stack">
      <h1 tabindex="-1">${soloCount(run) ? 'Practice complete! ⭐' : 'Task ready for a grown-up'}</h1>
      ${answered ? `<h2>${correct} out of ${answered} correct</h2><p>Score for the answers GameHub marked.</p>` :
        '<p>No answers scored yet.</p>'}
      ${skipped ? `<p>Skipped ${skipped} ${skipped === 1 ? 'question' : 'questions'}.</p>` : ''}
      ${pending ? `<p>${pending} ${pending === 1 ? 'task is' : 'tasks are'} waiting for your grown-up to mark.</p>` : ''}
      <div class="actions">
        ${action('Back to practice','home','primary')}
        <a class="quiet secondary full-report-link" href="../parent.html?${escape(reportQuery.toString())}#year-one">View full report</a>
      </div>
    </section>`;
}

app.addEventListener('input',event => {
  if (view !== 'practice' || event.target.id !== 'response') return;
  const item = run.items[run.index];
  if (item.question.skill === 'sequence' && Number.isInteger(item.question.step)) {
    answer({...sequenceChoices(item.response),value:event.target.value});
    return;
  }
  answer(event.target.value.trim() ? event.target.value : null);
});

app.addEventListener('click', event => {
  const button = event.target.closest('button[data-action]');
  if (!button || button.disabled) return;
  const history = () => outcomes(runs(profile.id));
  switch (button.dataset.action) {
    case 'profiles': changeView('profiles'); break;
    case 'select-profile': {
      const next = practiceProfiles().find(kid => kid.id === button.dataset.key);
      if (!next) break;
      profile = next;
      window.Hub.setActiveProfile(next.id);
      changeView('home');
      break;
    }
    case 'home': changeView('home'); break;
    case 'subject': subject = button.dataset.key; changeView('subject'); break;
    case 'start-practice': start(practicePlan(history()),'practice'); break;
    case 'planned': {
      const plan = readyPlan(profile.id);
      if (plan) start(approvedPlan(plan),'planned',plan.id);
      else changeView('home');
      break;
    }
    case 'review': start(reviewPlan(history()),'review'); break;
    case 'recheck': {
      const plan = availableRecheck(runs(profile.id));
      if (plan) start(plan,'recheck');
      break;
    }
    case 'skill': start(subjectPlan(subject,button.dataset.key),'skill'); break;
    case 'assigned': startAssigned(button.dataset.key); break;
    case 'subject-check': start(subjectPlan(subject),'subject'); break;
    case 'resume': {
      const records = runs(profile.id);
      const draft = records.findLast(record => record.status === 'draft' && record.mode !== 'custom');
      if (draft) resumeDraft(draft,records);
      else changeView('home');
      break;
    }
    case 'continue-evening':
      run.breakTaken = true;
      if (savePractice()) changeView('practice');
      else delete run.breakTaken;
      break;
    case 'listen': {
      const {question} = run.items[run.index];
      if (question.dictation) playDictation(question);
      else window.Hub?.speak(practicePrompt(question),{rate:.85});
      break;
    }
    case 'choose': answer(button.dataset.value); break;
    case 'sequence-direction': answer({
      ...sequenceChoices(run.items[run.index].response),direction:button.dataset.value,
    }); break;
    case 'line-point': {
      const response = run.items[run.index].response;
      const route = Array.isArray(response) ? response : [];
      const point = Number(button.dataset.value);
      if (route.at(-1) === point) break;
      if (route.length >= 24) warn('Use Undo last or Clear jumps to change your route.');
      else answer([...route,point]);
      break;
    }
    case 'command': answer([...(run.items[run.index].response || []),button.dataset.key]); break;
    case 'undo': answer(run.items[run.index].response.slice(0,-1)); break;
    case 'clear': answer(null); break;
    case 'next': advance(1); break;
    case 'previous': advance(-1); break;
    case 'skip': answer(null); advance(1); break;
    case 'check': changeView('practice'); break;
    case 'submit': submit(); break;
  }
});

window.addEventListener('storage',event => {
  if (view === 'home' && isPracticeStorageKey(event.key)) render();
});

document.addEventListener('visibilitychange',() => {
  if (document.hidden) {
    stopClock();
    stopQuestionAudio();
  }
  else {
    if (clockAt === null) startClock();
    void refreshAssigned();
  }
});
window.addEventListener('pagehide',stopClock);

async function init() {
  if (new URLSearchParams(location.search).get('report') === '1') {
    location.replace('../parent.html#year-one');
    return;
  }
  try {
    await window.Hub.whenReady();
    const active = window.Hub.getActiveProfile();
    const profiles = practiceProfiles();
    profile = profiles.find(kid => kid.id === active?.id) || (profiles.length === 1 ? profiles[0] : null);
    render();
    void refreshAssigned();
    void loadCustomCatalog().catch(() => {});
    setInterval(refreshAssigned,15000);
  } catch {
    app.textContent = 'Safari storage is unavailable. Open this game in a regular Safari tab to save practice.';
  }
}

void init();
