import {skills,subjects} from './questions.mjs';
import {allowsGeneration,customTopics,isSoloQuestion,MAX_CUSTOM_QUESTIONS,questionPool,READING_TOPIC,topicKey,validateDraftQuestion} from './custom-questions.mjs';
import {customError,customRequest,loadCustomCatalog} from './custom-api.mjs';
import {action,escape,questionVisual} from './format.mjs';
import {outcomes,pickCustomQuestions} from './practice.mjs';
import {runs} from './storage.mjs';

export function mountCustomBuilder(panel,profile,onAssigned,onConnect) {
  const settings = [{subject:'maths',skill:Object.keys(skills.maths)[0],source:'bank',count:10}];
  let draft = [];
  let requestId;
  let busy = false;
  let ai = false;
  let message = '';
  let pin = '';
  const option = (id,label,selected) =>
    `<option value="${escape(id)}" ${selected ? 'selected' : ''}>${escape(label)}</option>`;

  function totalQuestions() {
    return settings.reduce((total,row)=>total+(Number(row.count) || 0),0);
  }

  function totalText() {
    const total = totalQuestions();
    return total + ' of ' + MAX_CUSTOM_QUESTIONS + ' questions' +
      (total===MAX_CUSTOM_QUESTIONS ? ' · Two sets of 10 with a break' : '');
  }

  function renderTopic({subject,skill,source,count},index) {
    const available = questionPool(topicKey({subject,skill})).filter(isSoloQuestion).length;
    const canGenerate = ai && allowsGeneration(subject,skill);
    return `<fieldset class="custom-topic-row stack" data-topic-index="${index}">
      <legend>Topic ${index+1}</legend>
      <div class="custom-grid">
        <div><label for="custom-subject-${index}">Subject</label><select id="custom-subject-${index}" data-topic-field="subject">
          ${Object.entries(subjects).map(([id,[label]])=>option(id,label,id===subject)).join('')}
        </select></div>
        <div><label for="custom-topic-${index}">Topic</label><select id="custom-topic-${index}" data-topic-field="skill">
          ${Object.entries(skills[subject]).map(([id,label])=>option(id,label,id===skill)).join('')}
        </select></div>
        <div><label for="custom-count-${index}">Number of questions</label>
          <input id="custom-count-${index}" data-topic-field="count" type="number" inputmode="numeric" min="1" max="${MAX_CUSTOM_QUESTIONS}" value="${escape(count)}">
        </div>
        <div><label for="custom-source-${index}">Question source</label><select id="custom-source-${index}" data-topic-field="source">
          ${option('bank','Pick from the bank',source==='bank')}
          <option value="ai" ${source==='ai' ? 'selected' : ''} ${canGenerate ? '' : 'disabled'}>Generate with AI</option>
        </select></div>
      </div>
      <div class="actions custom-topic-info">
        <p class="muted">${available} available in the bank${!canGenerate ? ' · ' + (ai ? 'This topic uses bank questions.' : 'AI drafting unavailable.') : ''}</p>
        ${settings.length>1 ? action('Remove','custom-remove','quiet','data-index="'+index+'" aria-label="Remove topic '+(index+1)+'"') : ''}
      </div>
    </fieldset>`;
  }

  function renderQuestion(question,index,group) {
    const id = group+'-'+index;
    const showPassage = question.passage && draft[group].items[index-1]?.passage !== question.passage;
    return `<li class="details stack" data-draft-group="${group}" data-draft-index="${index}">
      ${showPassage ? `<div class="stack custom-passage"><b>Reading passage</b><p class="passage">${escape(question.passage)}</p></div>` : ''}
      <div><b>${escape(question.dictation ? 'Spell “'+question.answer+'”' : question.prompt)}</b></div>
      ${questionVisual(question.visual)}
      ${question.options?.length ? `<p>${escape(question.options.join(' · '))}</p>` : ''}
      <p><b>Answer</b> ${escape(question.type==='grid' ? 'A route that reaches the star' : question.answer || '')}</p>
      ${settings[group].source==='ai' ? `<details>
        <summary>Edit or replace</summary>
        <div class="stack custom-editor">
          <div><label for="custom-prompt-${id}">Question</label><textarea id="custom-prompt-${id}" data-draft-field="prompt" rows="2" maxlength="260">${escape(question.prompt)}</textarea></div>
          <div><label for="custom-answer-${id}">Answer</label><input id="custom-answer-${id}" data-draft-field="answer" maxlength="80" value="${escape(question.answer)}"></div>
          <div><label for="custom-options-${id}">Choices, one per line. Leave blank for a typed answer.</label><textarea id="custom-options-${id}" data-draft-field="options" rows="3">${escape(question.options.join('\n'))}</textarea></div>
          <div class="actions">${action('Replace question','custom-replace','quiet','data-index="'+index+'" data-group="'+group+'"')}</div>
        </div>
      </details>` : ''}
    </li>`;
  }

  function render() {
    const usesAI = settings.some(row=>row.source==='ai');
    panel.innerHTML = `
      <h1 tabindex="-1">Create custom set</h1>
      <fieldset class="stack custom-fields" ${busy ? 'disabled' : ''}>
        <legend class="muted">Questions and source</legend>
        ${settings.map(renderTopic).join('')}
        <div class="actions">
          ${action('Add topic','custom-add','quiet',settings.length===MAX_CUSTOM_QUESTIONS ? 'disabled' : '')}
          <p id="custom-total" aria-live="polite">${escape(totalText())}</p>
        </div>
        <div>
          <label for="custom-pin">Planner code</label>
          <input id="custom-pin" type="password" inputmode="numeric" autocomplete="off" maxlength="12" aria-describedby="custom-pin-help">
          <p id="custom-pin-help" class="muted">Use your existing 6–12 digit code to connect this browser for assigning sets and viewing their results.</p>
        </div>
        <div class="actions">
          ${action(busy ? 'Working…' : usesAI ? 'Draft questions' : 'Preview questions','custom-preview','primary')}
          ${action('Connect reports','custom-connect')}
        </div>
      </fieldset>
      ${draft.length ? `<fieldset class="stack custom-fields custom-draft" ${busy ? 'disabled' : ''}>
        <legend>Preview · ${totalQuestions()} questions</legend>
        ${usesAI ? '<p class="muted">Check the AI answers. Assigning adds those questions to the bank.</p>' : ''}
        ${draft.map((group,index)=>`<section aria-label="${escape(group.title)}">
          <h3>${escape(group.title)} · ${group.items.length}</h3>
          <ol class="custom-preview">${group.items.map((question,i)=>renderQuestion(question,i,index)).join('')}</ol>
        </section>`).join('')}
        <div class="actions">${action('Save and assign to '+profile.name,'custom-assign','primary')}</div>
      </fieldset>` : ''}
      <p role="status" class="custom-status" ${message ? '' : 'hidden'}>${escape(message)}</p>`;
    panel.querySelector('#custom-pin').value = pin;
  }

  function readEdits() {
    for (const row of panel.querySelectorAll('[data-draft-group]')) {
      const prompt = row.querySelector('[data-draft-field="prompt"]');
      if (!prompt) continue;
      const answer = row.querySelector('[data-draft-field="answer"]').value;
      const options = row.querySelector('[data-draft-field="options"]').value.split(/\r?\n/).filter(option=>option.trim());
      Object.assign(draft[Number(row.dataset.draftGroup)].items[Number(row.dataset.draftIndex)],{prompt:prompt.value,answer,options});
    }
  }

  function clearDraft() {
    draft = [];
    message = '';
    panel.querySelector('.custom-draft')?.remove();
    panel.querySelector('.custom-status').hidden = true;
  }

  panel.addEventListener('input',event => {
    if (event.target.id==='custom-pin') pin = event.target.value.trim();
    if (event.target.dataset.topicField==='count') {
      settings[Number(event.target.closest('[data-topic-index]').dataset.topicIndex)].count = event.target.value;
      clearDraft();
      panel.querySelector('#custom-total').textContent = totalText();
    }
  });
  panel.addEventListener('change',event => {
    const field = event.target.dataset.topicField;
    if (!field || field==='count') return;
    const row = settings[Number(event.target.closest('[data-topic-index]').dataset.topicIndex)];
    row[field] = event.target.value;
    if (field==='subject') row.skill = Object.keys(skills[row.subject])[0];
    if (!allowsGeneration(row.subject,row.skill)) row.source = 'bank';
    clearDraft();
    render();
    panel.querySelector('#'+event.target.id)?.focus({preventScroll:true});
  });

  function addTopic() {
    const chosen = new Set(settings.map(topicKey));
    const subject = settings.at(-1).subject;
    const options = [subject,...Object.keys(subjects).filter(key=>key!==subject)];
    const next = options.flatMap(key=>Object.keys(skills[key]).map(skill=>({subject:key,skill})))
      .find(topic=>!chosen.has(topicKey(topic)) && questionPool(topicKey(topic)).some(isSoloQuestion));
    const count = Math.max(1,Math.min(5,MAX_CUSTOM_QUESTIONS-totalQuestions()));
    settings.push({...next,source:'bank',count});
  }

  async function preview(topics) {
    const history = outcomes(runs(profile.id));
    const groups = topics.map((topic,index)=>({...topic,items:settings[index].source==='bank' ?
      pickCustomQuestions(topicKey(topic),topic.count,history) : []}));
    const short = groups.find((group,index)=>settings[index].source==='bank' && group.items.length<group.count);
    if (short) {
      message = short.title + ' has '+short.items.length+' questions available for independent practice.';
      return;
    }
    const aiTopics = topics.filter((_,index)=>settings[index].source==='ai');
    if (aiTopics.length) {
      const {groups:generated} = await customRequest('/draft',{pin,groups:aiTopics});
      const byTopic = new Map(generated.map(group=>[group.key,group.questions]));
      for (const [index,topic] of groups.entries()) {
        if (settings[index].source!=='ai') continue;
        const questions = byTopic.get(topicKey(topic));
        if (!Array.isArray(questions) || questions.length!==topic.count) throw new Error('draft_shortfall');
        topic.items = questions;
      }
    }
    draft = groups;
    requestId = newRequestId();
  }

  panel.addEventListener('click',async event => {
    const button = event.target.closest('button[data-action]');
    if (!button || busy || button.disabled) return;
    const task = button.dataset.action;
    const index = Number(button.dataset.index);
    if (task==='custom-add' || task==='custom-remove') {
      if (task==='custom-add') addTopic();
      else settings.splice(index,1);
      clearDraft();
      render();
      panel.querySelector(task==='custom-add' ? '#custom-subject-'+(settings.length-1) : '[data-action="custom-add"]')?.focus();
      return;
    }
    const topics = customTopics(settings.map(row=>({...row,count:Number(row.count)})));
    if (!topics && task!=='custom-connect') {
      message = new Set(settings.map(topicKey)).size!==settings.length ?
        'Choose a different topic for each row.' : 'Enter at least one question per topic and keep the total at '+MAX_CUSTOM_QUESTIONS+' or fewer.';
      render();
      return;
    }
    readEdits();
    busy = true;
    message = '';
    if (task==='custom-preview') draft = [];
    render();
    try {
      if (task==='custom-connect') {
        await customRequest('/parent',{pin});
        message = 'Connected. Assigned results will appear in Year 1 Progress.';
        onConnect();
      } else if (task==='custom-preview') {
        await preview(topics);
      } else if (task==='custom-replace') {
        const group = draft[Number(button.dataset.group)];
        const passage = topicKey(group)===READING_TOPIC ? group.items[index].passage : undefined;
        const {questions} = await customRequest('/draft',{pin,subject:group.subject,skill:group.skill,count:1,
          passage,exclude:group.items.filter(question=>!passage || question.passage===passage).map(question=>question.prompt)});
        group.items[index] = questions[0];
      } else if (task==='custom-assign') {
        const groups = draft.map((group,index)=>({...topics[index],items:settings[index].source==='bank' ?
          group.items.map(({id})=>({id})) : group.items.map(question=>validateDraftQuestion(question,group))}));
        const invalid = groups.find(group=>group.items.some(item=>!item));
        if (invalid) throw new Error(topicKey(invalid)===READING_TOPIC ? 'invalid_reading_question' : 'invalid_question');
        await customRequest('/assign',{pin,groups,requestId,profileId:profile.id});
        message = 'Assigned to '+profile.name+'. It is ready on the Year 1 Practice screen.';
        draft = [];
        onAssigned(message);
      }
      if (task!=='custom-preview' || settings.some(row=>row.source==='ai')) pin = '';
    } catch (error) {
      message = customError(error);
    } finally {
      busy = false;
      render();
    }
  });

  render();
  void loadCustomCatalog().then(catalog => {
    ai = catalog.ai;
    if (!busy && !draft.length) render();
  }).catch(() => {
    message = 'The Mac server is unavailable. Reopen this page when GameHub is running.';
    if (!busy) render();
  });
}

function newRequestId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
}
