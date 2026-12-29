import {moneyAmount,MONEY_TOPIC,topicKey} from './custom-questions.mjs';
import {skills,subjects} from './questions.mjs';
import {commands,EVENING_SET_SIZE,EVENING_TOTAL,latestSpellingResults,localDay,outcomes,practiceFocus,reviewPlan,resultTotals,score,skillName,skillResult} from './practice.mjs';
import {approvedPlan,planningEvidence} from './planner.mjs';
import {describeWorking,expectedNumberLine,workingCounts,workingLabels} from './working.mjs';
import {assignLegacyPlan,assignLegacyRun,deletePlan,legacyPlans,readyPlan,runs,savePlan,saveRun} from './storage.mjs';
import {action,escape,humanDate,questionVisual} from './format.mjs';

import {questionBankView} from './bank-view.mjs';
import {mountCustomBuilder} from './custom-builder.mjs';
import {loadCustomCatalog,loadCustomResults} from './custom-api.mjs';

const labels = {correct:'Correct',incorrect:'Incorrect',skipped:'Skipped',pending:'To mark'};
const resultClasses = {correct:'good',incorrect:'needs',pending:'pending'};

export function mountYearOneReport(overview, app, {onOpen,onSelectProfile,onDataChange,notify:warn}) {
  let profile = null;
  let profiles = [];
  let area = 'report';
  let bankSubject = 'maths';
  let bankTopic = 'names';
  let reportId = '';
  let plannerBusy = false;
  let plannerError = '';
  let plannerDraft = null;
  let plannerRequest = null;
  let customResultsRequest = null;

  async function syncAssignedResults() {
    const id = profile?.id;
    if (!id || document.hidden || customResultsRequest === id) return;
    customResultsRequest = id;
    try {
      const changed = await loadCustomResults(id);
      if (changed && profile?.id === id) {
        renderCard();
        if (area === 'report' && app.offsetParent !== null) renderReport();
        onDataChange();
      }
    } catch {
      // The existing local report remains available before connecting the Mac.
    } finally {
      if (customResultsRequest === id) customResultsRequest = null;
    }
  }
  setInterval(syncAssignedResults,15000);

  function readable(item) {
    const working = describeWorking(item);
    if (working) return working.answer;
    if (item.question.type === 'grid' && Array.isArray(item.response)) return item.response.map(key => commands[key][1]).join(' → ');
    if (typeof item.response === 'object') return '';
    return item.response ?? '';
  }

  function expected(item) {
    if (item.question.type === 'grid') return 'A route that stays in the grid and finishes on the star.';
    const working = describeWorking(item);
    if (working) return working.expected;
    if (item.question.type === 'line') return expectedNumberLine(item.question).join(' → ');
    const {question} = item;
    if (question.type === 'entry' && topicKey(question) === MONEY_TOPIC) {
      return moneyAmount(question.answer)?.number || question.answer;
    }
    return question.answer || question.rubric;
  }

  function workingDetails(item) {
    const working = describeWorking(item);
    if (!working) return '';
    const issues = working.checks.filter(check => !check.pass);
    return issues.length ? '<ul class="working-issues">' + issues.map(check =>
      `<li><b>${escape(workingLabels[item.key][check.id])}</b> · ${escape(check.note)}</li>`).join('') + '</ul>' :
      '<p class="good">Working and answer both correct.</p>';
  }

  function workingSummary(history) {
    const counts = workingCounts(history);
    if (!counts.length) return '';
    return `<div class="working-summary stack">
      <h3>Maths working</h3>
      <p class="muted">Up to four recent questions per skill with working recorded.</p>
      ${Object.entries(workingLabels).map(([key,checks]) => {
        const rows = counts.filter(row => row.key === key);
        if (!rows.length) return '';
        return `<div><p><b>${escape(skillName(key))}</b></p><dl>${rows.map(row =>
          `<div><dt>${escape(checks[row.variant])}</dt><dd>${row.right}/${row.right+row.wrong} correct</dd></div>`).join('')}</dl></div>`;
      }).join('')}
    </div>`;
  }

  function profilePicker(id) {
    if (!profiles.length) return '<p class="muted">Add a child profile to view practice results.</p>';
    return `<label for="${id}">Child profile</label><select id="${id}" data-year-one-child>
      ${profiles.map(kid => `<option value="${escape(kid.id)}" ${kid.id === profile?.id ? 'selected' : ''}>${escape(kid.name)}</option>`).join('')}
    </select>`;
  }

  function reportNavigation() {
    return `<div class="actions year-one-nav" aria-label="Year 1 dashboard">
      ${action('Practice report','show-report','quiet','aria-pressed="' + (area === 'report') + '"')}
      ${action('Question bank','show-bank','quiet','aria-pressed="' + (area === 'bank') + '"')}
      ${action('Create custom set','show-custom','quiet','aria-pressed="' + (area === 'custom') + '"')}
    </div>`;
  }

  function renderReport() {
    if (area === 'custom') {
      if (app.querySelector('#custom-builder')) return;
      app.innerHTML = reportNavigation() + `<section class="panel stack">
        <div class="year-one-profile">${profilePicker('custom-child')}</div>
        <div id="custom-builder" class="stack"></div>
      </section>`;
      const panel = app.querySelector('#custom-builder');
      if (profile) mountCustomBuilder(panel,profile,message => warn(message),syncAssignedResults);
      else panel.textContent = 'Add a child profile before assigning a set.';
      return;
    }
    if (area === 'bank') {
      app.innerHTML = reportNavigation() + questionBankView(bankSubject,bankTopic);
      return;
    }
    const records = profile ? runs(profile.id).filter(record => record.status === 'submitted') : [];
    const history = outcomes(records);
    const selected = records.find(record => record.id === reportId) || records.at(-1);
    const recent = selected ? outcomes([selected]) : [];
    const totals = resultTotals(recent);
    reportId = selected?.id || '';
    const focus = reviewPlan(history).counts.map(([key]) => skillName(key));
    const spelling = [...latestSpellingResults(history).values()];
    const missedWords = spelling.filter(item => item.result === 'incorrect').map(item => item.question.answer);
    app.innerHTML = reportNavigation() + `
      <section class="panel stack">
        <h1 tabindex="-1">Year 1 Progress</h1>
        <div class="year-one-profile">${profilePicker('year-one-report-child')}</div>
        <p class="muted">Local practice and synced assigned sets.</p>
        ${profile ? previousPractice() : ''}
        ${markingQueue(records)}
        ${!selected ? '<p>Finish a practice set to see the results here.</p>' : `
          <div class="actions">${action('Copy progress report','copy','primary')}${action('Save text file','export')}</div>
          <label for="report-session">Practice session</label>
          <select id="report-session">${[...records].reverse().map(record =>
            `<option value="${escape(record.id)}" ${record.id === reportId ? 'selected' : ''}>${escape(humanDate(record.date) + ' · ' + record.title + ' · ' +
              new Intl.DateTimeFormat('en-GB',{timeZone:'Africa/Accra',hour:'2-digit',minute:'2-digit'}).format(record.submitted))}</option>`).join('')}</select>
          <div class="summary-grid">${Object.entries(labels).map(([key,label]) =>
            `<p><strong>${totals[key]}</strong>${label}</p>`).join('')}</div>
          <section id="planner-panel" class="planner stack" aria-label="Practice planner"></section>
          <h2 id="year-one-session-heading" tabindex="-1">Answers in this session</h2>
          <div class="report-list">${recent.map((item,index) => `
            ${selected.evening && [0,EVENING_SET_SIZE,EVENING_TOTAL].includes(index) ?
              '<h3>' + (index === 0 ? 'Set 1' : index === EVENING_SET_SIZE ? 'Set 2' : 'Parent activities') + '</h3>' : ''}
            <div class="result-item" id="result-${index}" tabindex="-1">
              <p class="eyebrow ${resultClasses[item.result] || ''}">${escape(skillName(item.key))} · ${labels[item.result]}</p>
              ${item.question.passage ? `<p class="passage">${escape(item.question.passage)}</p>` : ''}
              <p>${escape(item.question.prompt)}</p>
              ${questionVisual(item.question.visual)}
              ${item.response !== null && item.response !== '' && readable(item) ? `<p><b>His answer</b> ${escape(readable(item))}</p>` : ''}
              <p><b>${item.question.rubric ? 'How to mark' : 'Expected'} </b>${escape(expected(item))}</p>
              ${workingDetails(item)}
              ${item.question.rubric && item.result !== 'skipped' ? `<div class="actions" aria-label="Mark question ${index+1}">${[
                ['correct','Correct'],['incorrect','Incorrect'],['pending','To mark'],
              ].map(([key,label]) => action(label,'mark','quiet',
                'data-index="' + index + '" data-key="' + key + '" aria-pressed="' + (item.result === key) + '"')).join('')}</div>` : ''}
            </div>`).join('')}</div>`}
      </section>
      ${selected ? `<section class="panel section stack">
        <h2>Skills across all sessions</h2>
        ${workingSummary(history)}
        ${spelling.length ? `<div class="working-summary stack">
          <h3>High-frequency spelling</h3>
          <p>${spelling.length} different words tried · ${spelling.length-missedWords.length} correct on the latest try</p>
          ${missedWords.length ? `<p><b>Words to revisit</b> ${escape(missedWords.join(' · '))}</p>` : ''}
        </div>` : ''}
        ${focus.length ? '<p><b>Practise next</b> ' + escape(focus.join(' · ')) + '</p>' : ''}
        <p class="muted">“Looks strong” means at least three different recent questions correct with no recent misses. Two recent misses flag a skill for practice. Skipped and unmarked tasks don’t count toward these judgements.</p>
        ${Object.entries(subjects).map(([id,[title]]) => {
          const summaries = Object.keys(skills[id]).map(skill => [skills[id][skill],skillResult(history,id + ':' + skill)]);
          const count = summaries.filter(([,result]) => result.total > 0).length;
          return `<details class="details" ${count ? 'open' : ''}>
            <summary>${title} · ${count}/${summaries.length} skills seen</summary>
            ${summaries.map(([name,result]) => `<p><b>${escape(name)}</b> · ${result.total ? escape(result.label) +
              ' · ' + result.correct + ' right, ' + result.incorrect + ' wrong' +
              (result.skipped ? ', ' + result.skipped + ' skipped' : '') + (result.pending ? ', ' + result.pending + ' to mark' : '') : 'Not yet tested'}</p>`).join('')}
          </details>`;
        }).join('')}
      </section>` : ''}`;
    renderPlanner(history);

  }

  function renderPlanner(history = outcomes(runs(profile?.id))) {
    const panel = app.querySelector('#planner-panel');
    if (!panel) return;
    const saved = readyPlan(profile.id);
    const evidence = planningEvidence(history);
    const draft = plannerDraft;
    const draftEvening = draft ? approvedPlan(draft) : null;
    panel.innerHTML = `
      <h2>Plan the next practice</h2>
      ${saved ? `<div class="plan-card stack">
        <p><b>Ready to start</b> · ${EVENING_TOTAL} questions · two sets of ${EVENING_SET_SIZE}</p>
        <p>${escape(saved.insight)}</p>
        <p><b>Quick warm-up</b> ${escape(saved.morningPrompt)}</p>
        ${action('Remove approved set','remove-plan')}
      </div>` : ''}
      ${evidence.length ? `<p class="muted">OpenAI uses recent right and wrong counts by skill. Written answers and identifying details stay in this browser.</p>
        <form id="planner-form" class="stack" novalidate>
          <label for="planner-pin">Planner code</label>
          <p id="planner-pin-help" class="muted">Enter your separate AI planner code. Use 6–12 digits, with no letters or spaces.</p>
          <div class="actions">
            <input id="planner-pin" name="pin" type="password" inputmode="numeric" autocomplete="off" aria-describedby="planner-pin-help planner-error">
            ${action('Show code','toggle-planner-code')}
          </div>
          <div class="actions"><button type="submit" class="primary" ${plannerBusy ? 'disabled' : ''}>${plannerBusy ? 'Drafting the plan…' : 'Draft with AI'}</button></div>
        </form>` : '<p>Finish a few marked questions before drafting a plan.</p>'}
      <p id="planner-error" class="needs" role="status" ${plannerError ? '' : 'hidden'}>${escape(plannerError)}</p>
      ${draft ? `<div class="plan-card stack" aria-live="polite">
        <h3>Draft practice</h3>
        <p>${escape(draft.insight)}</p>
        <p><b>Quick warm-up</b> ${escape(draft.morningPrompt)}</p>
        <p><b>${EVENING_TOTAL} questions in two sets of ${EVENING_SET_SIZE}</b></p>
        <ul>${draftEvening.counts.map(([key,count,variant]) => {
          const label = draft.selections.find(row => row.key === key && row.variant === variant)?.label || skillName(key);
          return `<li>${escape(label)} · ${count}</li>`;
        }).join('')}</ul>
        <div class="actions">${action(saved ? 'Approve and replace set' : 'Approve for next practice','approve-plan','primary')}</div>
      </div>` : ''}`;
  }

  const plannerErrors = {
    wrong_pin:'That code didn’t match the AI planner code on the Mac.',
    planner_disabled:'The AI planner is unavailable on this GameHub server.',
    no_evidence:'Finish a few marked questions before drafting a plan.',
    key_rejected:'OpenAI rejected the server’s API key.',
    insufficient_quota:'The OpenAI project has no available API quota.',
    provider_busy:'OpenAI is busy. Try again in a moment.',
    model_unavailable:'The OpenAI project can’t access the planner model.',
    invalid_plan:'The draft didn’t fit the practice set. Try drafting again.',
  };

  async function requestPlan(form) {
    const input = form.elements.pin;
    const pin = input.value.trim();
    if (!/^[0-9]{6,12}$/.test(pin)) {
      const error = app.querySelector('#planner-error');
      error.hidden = false;
      error.textContent = 'Enter 6–12 digits for the AI planner code, with no letters or spaces.';
      input.setAttribute('aria-invalid','true');
      input.focus({preventScroll:true});
      return;
    }
    const history = outcomes(runs(profile?.id));
    const evidence = planningEvidence(history);
    if (!evidence.length || plannerBusy) return;
    const controller = new AbortController();
    plannerRequest = controller;
    plannerBusy = true;
    plannerError = '';
    renderPlanner();
    try {
      const response = await fetch('/api/year-one/planner',{
        method:'POST', headers:{'Content-Type':'application/json'}, signal:controller.signal,
        body:JSON.stringify({pin,evidence,focusSubject:practiceFocus(history)}),
      });
      const result = await response.json().catch(() => ({}));
      if (controller.signal.aborted) return;
      if (!response.ok) {
        plannerError = plannerErrors[result.error] || (response.status === 429 ?
          'Too many requests. Try again later.' : 'GameHub couldn’t draft the plan. Try again shortly.');
        return;
      }
      if (!result.selections?.length) {
        plannerError = 'GameHub received an incomplete draft. Please try again.';
        return;
      }
      plannerDraft = result;
    } catch {
      if (!controller.signal.aborted) plannerError = 'GameHub couldn’t reach the planner. Check that the Mac server is running.';
    } finally {
      if (plannerRequest === controller) {
        plannerRequest = null;
        plannerBusy = false;
        renderPlanner();
        app.querySelector(plannerError ? '#planner-pin' : '[data-action="approve-plan"]')?.focus({preventScroll:true});
      }
    }
  }

  function approveDraft() {
    if (!plannerDraft || !profile) return;
    try {
      const previous = readyPlan(profile.id);
      savePlan(profile.id,plannerDraft);
      if (previous?.legacyDate) deletePlan(profile.id,previous);
      plannerDraft = null;
      renderPlanner();
      warn('The approved practice is ready to start.');
    } catch {
      warn('Safari could not save this practice.');
    }
  }

  function removePlan() {
    try {
      const plan = readyPlan(profile.id);
      if (!plan) return;
      deletePlan(profile.id,plan);
      renderPlanner();
      warn('Approved practice removed.');
    } catch {
      warn('Safari could not remove the plan.');
    }
  }

  function reportText() {
    const records = runs(profile?.id).filter(record => record.status === 'submitted');
    const history = outcomes(records);
    const lines = ['GameHub · Year 1 practice progress', '', 'Skill summary across ' + records.length + ' sessions'];
    for (const [id,[title]] of Object.entries(subjects)) {
      lines.push('',title);
      for (const [skill,name] of Object.entries(skills[id])) {
        const result = skillResult(history,id + ':' + skill);
        lines.push('- ' + name + ' — ' + (result.total ? result.label + ' | ' + result.correct +
          ' right, ' + result.incorrect + ' wrong, ' + result.skipped + ' skipped, ' + result.pending + ' to mark' : 'Not yet tested'));
      }
    }
    const methods = workingCounts(history);
    if (methods.length) {
      lines.push('', 'Maths working (up to four recent questions per skill)');
      for (const row of methods) {
        lines.push('- ' + skillName(row.key) + ' · ' + workingLabels[row.key][row.variant] + ': ' +
          row.right + '/' + (row.right + row.wrong) + ' correct');
      }
    }
    const focus = reviewPlan(history).counts.map(([key]) => skillName(key));
    if (focus.length) lines.push('', 'Practise next: ' + focus.join(', '));
    const selected = records.find(record => record.id === reportId);
    if (selected) {
      lines.push('', 'Selected session: ' + humanDate(selected.date) + ' · ' + selected.title);
      for (const item of outcomes([selected])) {
        lines.push('- ' + skillName(item.key) + ' | ' + labels[item.result] + ' | ' + item.question.prompt +
          (readable(item) ? ' | Answer: ' + readable(item) : '') + ' | Expected or marking guide: ' + expected(item));
        const working = describeWorking(item);
        for (const check of working?.checks || []) {
          if (!check.pass) lines.push('  ' + workingLabels[item.key][check.id] + ' · ' + check.note);
        }
      }
    }
    return lines.join('\n') + '\n';
  }

  async function copyReport() {
    const text = reportText();
    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(text);
        warn('Report copied.');
        return;
      }
    } catch {
      // The selectable version also works on a non-HTTPS local network.
    }
    const section = app.querySelector('section');
    if (!section) return;
    let copy = app.querySelector('#copy-text');
    if (!copy) {
      copy = document.createElement('textarea');
      copy.id = 'copy-text';
      copy.rows = 6;
      copy.readOnly = true;
      copy.setAttribute('aria-label','Text report to copy');
      section.append(copy);
    }
    copy.value = text;
    copy.focus();
    copy.setSelectionRange(0,copy.value.length);
    warn('Select the report text and tap Copy, or use Save text file.');
  }

  function exportReport() {
    const url = URL.createObjectURL(new Blob([reportText()],{type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'year-1-practice-' + localDay() + '.txt';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 3000);
  }

  function mark(button) {
    const record = runs(profile?.id).find(item => item.id === reportId);
    const index = Number(button.dataset.index);
    const item = record?.items[index];
    if (!item?.question.rubric || score(item) === 'skipped') return;
    item.mark = button.dataset.key === 'pending' ? null : button.dataset.key;
    if (saveRun(record,warn)) {
      renderCard();
      renderReport();
      onDataChange();
      app.querySelector('#result-' + index + ' [data-key="' + button.dataset.key + '"]')?.focus({preventScroll:true});
    }
  }

  function pendingTasks(records) {
    return [...records].reverse().flatMap(record => record.items.flatMap((item,index) => score(item) === 'pending'
      ? [{record,item,index}] : []));
  }

  function markingQueue(records) {
    const tasks = pendingTasks(records);
    if (!tasks.length) return '';
    return `<section class="marking-queue stack">
      <h2 id="year-one-to-mark" tabindex="-1">Waiting to be marked · ${tasks.length}</h2>
      <ul>${tasks.map(({record,item,index}) => `<li>
        <div><b>${escape(skillName(item.question.subject + ':' + item.question.skill))}</b>
          <span class="muted">${escape(humanDate(record.date))} · ${escape(record.title)}</span></div>
        ${action('Review','review-task','quiet','data-session="' + escape(record.id) + '" data-index="' + index + '"')}
      </li>`).join('')}</ul>
    </section>`;
  }

  function previousPractice() {
    const records = runs(null);
    const plans = legacyPlans();
    if (!records.length && !plans.length) return '';
    return `<details class="marking-queue stack previous-practice">
      <summary>Assign earlier practice · ${records.length + plans.length} unassigned</summary>
      <p>Assign each item to ${escape(profile.name)} if it belongs to this child. Choose a different child above to assign their items.</p>
      ${records.length + plans.length > 1 ? `<div class="actions">${action('Assign all to ' + profile.name,'assign-all')}</div>` : ''}

      <ul>${records.map(record => `<li><div><b>${escape(record.title)}</b>
        <span class="muted">${escape(humanDate(record.date))} · ${record.status === 'draft' ? 'In progress' : record.items.length + ' items'}</span></div>
        ${action('Assign session','assign-session','quiet','data-key="' + escape(record.id) + '"')}</li>`).join('')}
        ${plans.map(plan => `<li><div><b>Approved practice plan</b><span class="muted">${escape(humanDate(plan.date))}</span></div>
        ${action('Assign plan','assign-plan','quiet','data-key="' + escape(plan.date) + '"')}</li>`).join('')}</ul>
    </details>`;
  }

  function renderCard() {
    const records = profile ? runs(profile.id).filter(record => record.status === 'submitted') : [];
    const latest = records.at(-1);
    const focus = reviewPlan(outcomes(records)).counts.map(([key]) => skillName(key));
    const tasks = pendingTasks(records);
    const writing = tasks.filter(({item}) => item.question.type === 'writing').length;
    const other = tasks.length - writing;
    const totals = latest ? resultTotals(outcomes([latest])) : null;
    overview.innerHTML = `
      <section class="panel stack">
        <h2>Year 1 Progress</h2>
        <div class="year-one-profile">${profilePicker('year-one-card-child')}</div>
        ${latest ? `<dl class="year-one-card-details">
          <div><dt>Latest session</dt><dd><b>${escape(latest.title)}</b> · ${escape(humanDate(latest.date))}
            <span class="muted">${totals.correct} right · ${totals.incorrect} wrong · ${totals.skipped} skipped</span></dd></div>
          <div><dt>Skills to revisit</dt><dd>${focus.length ? escape(focus.join(' · ')) : 'No follow-up skills flagged'}</dd></div>
          <div><dt>Waiting for your mark</dt><dd>${tasks.length ? [
            writing ? writing + (writing === 1 ? ' writing answer' : ' writing answers') : '',
            other ? other + (other === 1 ? ' oral or practical task' : ' oral or practical tasks') : '',
          ].filter(Boolean).join(' · ') : 'All caught up'}</dd></div>
        </dl>` : '<p class="muted">Completed local practice and synced assigned sets will appear here.</p>'}
        <div class="actions">${action('View report','open-report','primary')}
          ${tasks.length ? action('Mark tasks','open-marking') : ''}
          ${profile && (runs(null).length || legacyPlans().length) ? action('Assign earlier practice','open-assignment') : ''}</div>
      </section>`;
  }

  overview.addEventListener('click',event => {
    const action = event.target.closest('button[data-action]')?.dataset.action;
    if (action === 'open-report') onOpen('report');
    if (action === 'open-marking') onOpen('marking');
    if (action === 'open-assignment') onOpen('assignment');
  });

  function selectProfile(event) {
    if (event.target.matches('[data-year-one-child]')) onSelectProfile(event.target.value);
  }

  overview.addEventListener('change',selectProfile);
  app.addEventListener('change',event => {
    selectProfile(event);
    if (event.target.id === 'bank-subject' || event.target.id === 'bank-topic') {
      if (event.target.id === 'bank-subject') {
        bankSubject = event.target.value;
        bankTopic = Object.keys(skills[bankSubject])[0];
      } else {
        bankTopic = event.target.value;
      }
      renderReport();
      app.querySelector('#' + event.target.id)?.focus({preventScroll:true});
      return;
    }
    if (event.target.id !== 'report-session') return;
    reportId = event.target.value;
    renderReport();
    app.querySelector('#report-session')?.focus({preventScroll:true});
  });

  app.addEventListener('submit',event => {
    if (event.target.id !== 'planner-form') return;
    event.preventDefault();
    void requestPlan(event.target);
  });

  app.addEventListener('click',event => {
    const button = event.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    switch (button.dataset.action) {
      case 'show-report':
      case 'show-bank':
      case 'show-custom':
        area = {'show-bank':'bank','show-custom':'custom','show-report':'report'}[button.dataset.action];
        renderReport();
        app.querySelector('h1')?.focus({preventScroll:true});
        if (area === 'bank') void loadCustomCatalog().then(() => {
          if (area === 'bank' && profile) renderReport();
        }).catch(() => {});
        if (area === 'report') void syncAssignedResults();
        break;
      case 'assign-session':
      case 'assign-plan':
      case 'assign-all': {
        if (!profile) break;
        let assigned = 0;
        let requested = 1;
        try {
          if (button.dataset.action === 'assign-all') {
            const records = runs(null);
            const plans = legacyPlans();
            requested = records.length + plans.length;
            for (const record of records) assigned += Number(assignLegacyRun(record.id,profile.id,warn));
            for (const plan of plans) assigned += Number(assignLegacyPlan(plan.date,profile.id));
          } else {
            assigned = Number(button.dataset.action === 'assign-session'
              ? assignLegacyRun(button.dataset.key,profile.id,warn)
              : assignLegacyPlan(button.dataset.key,profile.id));
          }
        } catch {
          // The unassigned item is kept if its new copy could not be saved.
        }
        refreshAfterAssignment();
        if (assigned) warn('Assigned ' + assigned + ' to ' + profile.name +
          (assigned < requested ? '. The other items remain unassigned.' : '.'));
        else warn('Could not assign this item. It may already be assigned or this child already has a plan for that day.');
        break;
      }
      case 'toggle-planner-code': {
        const input = app.querySelector('#planner-pin');
        const show = input.type === 'password';
        input.type = show ? 'text' : 'password';
        button.textContent = show ? 'Hide code' : 'Show code';
        break;
      }
      case 'approve-plan': approveDraft(); break;
      case 'remove-plan': removePlan(); break;
      case 'mark': mark(button); break;
      case 'copy': void copyReport(); break;
      case 'export': exportReport(); break;
      case 'review-task': {
        reportId = button.dataset.session;
        renderReport();
        const row = app.querySelector('#result-' + Number(button.dataset.index));
        row?.focus({preventScroll:true});
        row?.scrollIntoView({block:'start'});
        break;
      }
    }
  });

  function refreshAfterAssignment() {
    renderCard();
    renderReport();
    onDataChange();
    const queue = app.querySelector('.previous-practice');
    if (queue) queue.open = true;
  }

  function clearProfileView() {
    if (area === 'custom') app.replaceChildren();
    plannerRequest?.abort();
    plannerRequest = null;
    plannerBusy = false;
    plannerError = '';
    plannerDraft = null;
    reportId = '';
  }

  return {
    refresh({showReport = false,focus = '',child = null,children = [],sessionId = ''} = {}) {
      if (profile?.id !== child?.id) clearProfileView();
      profile = child;
      profiles = children;
      renderCard();
      void syncAssignedResults();
      if (!showReport) return;
      if (focus || sessionId) area = 'report';
      if (sessionId) reportId = sessionId;
      renderReport();
      if (focus === 'assignment') {
        const queue = app.querySelector('.previous-practice');
        if (queue) queue.open = true;
        queue?.querySelector('summary').focus({preventScroll:true});
        queue?.scrollIntoView({block:'start'});
      } else if (focus) {
        const heading = app.querySelector(focus === 'marking' ? '#year-one-to-mark' : sessionId ? '#year-one-session-heading' : 'h1');
        heading?.focus({preventScroll:true});
        heading?.scrollIntoView({block:'start'});
      }
    },
    lock() {
      clearProfileView();
      profile = null;
      profiles = [];
      area = 'report';
      overview.replaceChildren();
      app.replaceChildren();
    },
  };
}
