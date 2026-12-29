import {resultTotals} from './practice.mjs';
import {clearProfilePractice,runs} from './storage.mjs';

const gameId = 'year-one-practice';

export function practiceAttempts(profileId) {
  if (!profileId) return [];
  return runs(profileId).filter(record => record.status === 'submitted').map(record => {
    const totals = resultTotals(record.items);
    const graded = totals.correct + totals.incorrect;
    return {
      id:record.id, title:record.title, playedAt:new Date(record.submitted).toISOString(),
      seconds:Math.round((record.activeMs || 0)/1000),
      score:graded ? Math.round(totals.correct / graded * 100) : null,
    };
  });
}

export function practiceProgress(profileId) {
  const attempts = practiceAttempts(profileId);
  const graded = attempts.filter(attempt => attempt.score !== null);
  return {
    plays:attempts.length,
    bestScore:Math.max(0,...graded.map(attempt => attempt.score)),
    gradedPlays:graded.length,
    totalSeconds:attempts.reduce((sum,attempt) => sum + attempt.seconds,0),
    lastPlayed:attempts.at(-1)?.playedAt || null,
  };
}

if (typeof window !== 'undefined') {
  window.Hub.registerLocalGameProgress(gameId,{
    progress:practiceProgress, attempts:practiceAttempts, reset:clearProfilePractice,
  });
}
