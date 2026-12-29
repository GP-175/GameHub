import {geographyVisual} from './geography-visuals.mjs';

export const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'})[char]);
export const humanDate = date => new Intl.DateTimeFormat('en-GB',{
  day:'numeric',month:'short',year:'numeric',timeZone:'UTC',
}).format(new Date(date + 'T00:00:00Z'));

export function action(label, key, css = 'quiet', extra = '') {
  return '<button type="button" class="' + css + '" data-action="' + key + '" ' + extra + '>' + escape(label) + '</button>';
}


export function questionVisual(visual, renderPin) {
  if (!visual) return '';
  if (visual.kind.startsWith('geo-')) return geographyVisual(visual,escape,renderPin);
  if (visual.kind === 'robotics-diagram') {
    const src = new URL('./robotics-' + encodeURIComponent(visual.diagram) + '.png',import.meta.url).href;
    return `<div class="question-visual robotics-diagram">
      <img src="${escape(src)}" width="720" height="${visual.diagram === 'circuit' ? 285 : 365}" alt="${escape(visual.description)}">
    </div>`;
  }
  if (visual.kind === 'bond') {
    const [whole,left,right] = visual.numbers.map(escape);
    return `<div class="question-visual number-bond" role="img" aria-label="Whole: ${whole}. Parts: ${left} and ${right}.">
      <span class="bond-whole">${whole}</span><span class="bond-branch" aria-hidden="true"></span>
      <span class="bond-part">${left}</span><span class="bond-part">${right}</span>
    </div>`;
  }
  if (visual.kind === 'fold') {
    const horizontal = visual.axis === 'horizontal';
    const description = horizontal ? 'Two horizontal lines. ' : 'Two vertical lines. ';
    const labels = visual.centred === 'A' ? 'A is in the middle and B is near one side.' : 'B is in the middle and A is near one side.';
    return `<div class="question-visual fold-diagram ${horizontal ? 'horizontal' : 'vertical'}" role="img" aria-label="${description + labels}">
      <span class="fold-mark centre">${visual.centred}</span><span class="fold-mark edge">${visual.centred === 'A' ? 'B' : 'A'}</span>
    </div>`;
  }
  const glyphs = {circle:'●',square:'■',triangle:'▲',diamond:'◆',heart:'♥',blank:'?'};
  const numbered = visual.kind === 'shape-line';
  const description = visual.symbols.map((name,index) => numbered ? (index+1) + ': ' + name : name).join(', ');
  return `<div class="question-visual shape-strip ${numbered ? 'shape-number-line' : ''}" role="img" aria-label="${escape(description)}">
    ${visual.symbols.map((name,index) => `<span class="shape-cell">
      <span class="shape-symbol">${glyphs[name]}</span>${numbered ? '<b>' + (index+1) + '</b>' : ''}
    </span>`).join('')}
  </div>`;
}
