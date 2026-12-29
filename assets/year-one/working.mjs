export const workingLabels = {
  'maths:line': {
    'working-start':'Starting number',
    'working-direction':'Jump direction',
    'working-size':'One number per jump',
    'working-count':'Number of jumps',
    'working-landing':'Landing number',
  },
  'maths:sequence': {
    'working-direction':'Pattern direction',
    'working-size':'Pattern step size',
    'working-missing':'Missing number',
  },
};

const directionLabel = direction => direction === 'up' ? 'Forward' : 'Backward';
const numberMatches = (value, expected) => /^\d+$/.test(String(value).trim()) &&
  Number(value) === Number(expected);

export function sequenceChoices(response) {
  return response && typeof response === 'object' ? response : {value:response ?? '',direction:''};
}

export function expectedNumberLine(question) {
  const distance = Number(question.answer) - question.start;
  return Array.from({length:Math.abs(distance)+1},(_,index) => question.start + index * Math.sign(distance));
}

export function numberLineLimit(question) {
  return Math.max(10, question.start + Math.abs(Number(question.answer) - question.start));
}

export function hasCompleteWorking(question,response) {
  if (question.type === 'line' && Array.isArray(response)) return response.length >= 2;
  if (question.skill === 'sequence' && response && typeof response === 'object') {
    return Boolean(response.value?.trim() && response.direction &&
      (question.askStep === false || response.size?.trim()));
  }
  return null;
}

export function describeWorking(item) {
  const {question:q,response} = item;
  if (hasCompleteWorking(q,response) !== true) return null;
  const check = (id,pass,note) => ({id,pass,note});
  if (q.type === 'line') {
    const route = expectedNumberLine(q);
    const direction = Math.sign(route[1] - route[0]);
    const jumps = response.slice(1).map((position,index) => position - response[index]);
    const current = response.at(-1);
    const amount = route.length - 1;
    return {
      expected:route.join(' → '),
      answer:response.join(' → '),
      checks:[
        check('working-start',response[0] === q.start,'Started at ' + response[0] + '. The starting number was ' + q.start + '.'),
        check('working-direction',jumps.every(jump => Math.sign(jump) === direction),
          direction === -1 ? 'For subtraction, each jump should go left.' : 'For addition, each jump should go right.'),
        check('working-size',jumps.every(jump => Math.abs(jump) === 1),'Each jump should move one number.'),
        check('working-count',jumps.length === amount,'Made ' + jumps.length + ' jumps. The question asked for ' + amount + '.'),
        check('working-landing',current === Number(q.answer),'Landed on ' + current + '. The result was ' + q.answer + '.'),
      ],
    };
  }
  if (q.skill === 'sequence' && Number.isInteger(q.step)) {
    const includesStep = q.askStep !== false;
    return {
      expected:q.answer + ' · ' + directionLabel(q.variant) + ' by ' + q.step,
      answer:response.value + ' · ' + directionLabel(response.direction) + (includesStep ? ' by ' + response.size : ''),
      checks:[
        check('working-direction',response.direction === q.variant,'The pattern counts ' + directionLabel(q.variant).toLowerCase() + '.'),
        ...(includesStep ? [check('working-size',numberMatches(response.size,q.step),'The pattern moves by ' + q.step + ' each time.')] : []),
        check('working-missing',numberMatches(response.value,q.answer),'The missing number was ' + q.answer + '.'),
      ],
    };
  }
  return null;
}

export function workingCounts(items) {
  const counts = [];
  for (const [key,labels] of Object.entries(workingLabels)) {
    const seen = new Set();
    const recent = [];
    for (const item of [...items].reverse()) {
      if (item.key !== key || seen.has(item.question.id)) continue;
      const working = describeWorking(item);
      if (!working) continue;
      recent.push(working);
      seen.add(item.question.id);
      if (recent.length === 4) break;
    }
    if (!recent.length) continue;
    for (const variant of Object.keys(labels)) {
      const checks = recent.flatMap(item => item.checks.filter(check => check.id === variant));
      const right = checks.filter(check => check.pass).length;
      if (checks.length) counts.push({key,variant,right,wrong:checks.length-right});
    }
  }
  return counts;
}
