import {moneyAmount,MONEY_TOPIC,topicKey} from './custom-questions.mjs';
import {bank,skills,subjects} from './questions.mjs';
import {escape,questionVisual} from './format.mjs';
import {expectedNumberLine} from './working.mjs';
import {questionPool} from './custom-questions.mjs';

const typeLabels = {
  choice:'Choice', entry:'Typed answer', line:'Number-line working',
  grid:'Directional programming', observe:'Adult observation', writing:'Written response',
};
export function questionBankView(subject,topic) {
  const topics = Object.entries(skills[subject]);
  const visibleTopics = topics.filter(([key]) => !topic || key === topic);
  const total = Object.keys(bank).reduce((sum,key) => sum+questionPool(key).length,0);
  const count = visibleTopics.reduce((sum,[key]) => sum+questionPool(subject+':'+key).length,0);
  return `<section class="panel stack">
    <h1 tabindex="-1">Year 1 Question Bank</h1>
    <div class="question-bank-filters">
      <div><label for="bank-subject">Subject</label><select id="bank-subject">
        ${Object.entries(subjects).map(([key,[name]]) =>
          `<option value="${key}" ${key === subject ? 'selected' : ''}>${escape(name)}</option>`).join('')}
      </select></div>
      <div><label for="bank-topic">Topic</label><select id="bank-topic">
        <option value="">All topics</option>
        ${topics.map(([key,name]) => `<option value="${key}" ${key === topic ? 'selected' : ''}>${escape(name)} (${questionPool(subject+':'+key).length})</option>`).join('')}
      </select></div>
    </div>
    <p class="muted">${count} items shown · ${total} questions and activities in the bank</p>
    ${visibleTopics.map(([key,name]) => `<section class="bank-topic">
      <h2>${escape(name)} · ${questionPool(subject+':'+key).length}</h2>
      ${questionPool(subject+':'+key).map(question => {
        let expected = question.answer || question.rubric;
        if (question.type === 'entry' && topicKey(question) === MONEY_TOPIC) {
          expected = moneyAmount(question.answer)?.number || expected;
        }
        if (question.type === 'line') expected = expectedNumberLine(question).join(' → ');
        else if (question.type === 'grid') expected = 'Any route that stays on the grid and reaches the star.';
        else if (question.skill === 'sequence' && Number.isInteger(question.step)) {
          expected += ' · ' + (question.variant === 'up' ? 'Forward' : 'Backward') + ' by ' + question.step;
        }
        return `<details class="details">
          <summary><span>${escape(question.dictation ? question.answer : question.prompt)}</span>
            ${question.origin === 'ai' ? '<span class="muted"> · AI-generated</span>' : ''}
            ${question.visual?.kind === 'bond' ? `<span class="muted">Whole ${escape(question.visual.numbers[0])} · Parts ${escape(question.visual.numbers[1])} and ${escape(question.visual.numbers[2])}</span>` : ''}
          </summary>
          <div class="stack bank-answer">
            <p class="muted">${escape(question.dictation ? 'Listen and type' : typeLabels[question.type])}</p>
            ${question.dictation ? `<p>${escape(question.dictation)}</p>` : ''}
            ${question.passage ? `<p class="passage">${escape(question.passage)}</p>` : ''}
            ${questionVisual(question.visual)}
            ${question.type === 'grid' ? `<p>Start at row ${question.start[0]+1}, column ${question.start[1]+1}, facing ${['up','right','down','left'][question.start[2]]}. The star is at row ${question.goal[0]+1}, column ${question.goal[1]+1}.</p>` : ''}
            ${question.options ? `<p><b>Choices</b> ${escape(question.options.join(' · '))}</p>` : ''}
            <p><b>${question.rubric ? 'How to mark' : 'Expected answer'}</b> ${escape(expected)}</p>
          </div>
        </details>`;
      }).join('')}
    </section>`).join('')}
  </section>`;
}
