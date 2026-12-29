import {setGeneratedQuestions} from './custom-questions.mjs';
import {mergeCustomResults,runs,saveRun} from './storage.mjs';

const endpoint = '/api/year-one/custom';

export async function customRequest(path,body) {
  const response = await fetch(endpoint + path,body === undefined ? {cache:'no-store'} : {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'unavailable'),{status:response.status});
  return data;
}

export async function loadCustomCatalog() {
  const data = await customRequest('/catalog');
  if (!Array.isArray(data.questions)) throw new Error('unavailable');
  setGeneratedQuestions(data.questions);
  return data;
}

export async function shareCustomResult(record) {
  if (!record.assignmentId || record.status !== 'submitted' || record.customSynced) return;
  await customRequest('/submit/'+encodeURIComponent(record.assignmentId),{
    profileId:record.profileId,activeMs:record.activeMs,responses:record.items.map(item=>item.response),
  });
  record.customSynced = true;
  if (!saveRun(record,() => {})) delete record.customSynced;
}

export async function loadAssignedPractice(profileId) {
  const pending = runs(profileId).filter(record=>record.mode==='custom' && record.status==='submitted' && !record.customSynced);
  await Promise.allSettled(pending.map(shareCustomResult));
  const data = await customRequest('/assignments/'+encodeURIComponent(profileId));
  if (!Array.isArray(data.sets) || !Array.isArray(data.completed)) throw new Error('unavailable');
  return data;
}

export async function loadCustomResults(profileId) {
  const data = await customRequest('/reports/'+encodeURIComponent(profileId));
  return Array.isArray(data.records) && mergeCustomResults(data.records,profileId);
}

export function customError(error) {
  if (error.status===429) return 'Too many requests. Try again in a few minutes.';
  return {
    wrong_pin:'Enter your existing 6–12 digit AI planner code.',
    unsupported_topic:'This topic uses the existing bank for practice.',
    draft_shortfall:'AI couldn’t make enough distinct questions for this topic. Try fewer questions or pick from the bank.',
    duplicate_question:'One of these questions is already in the bank. Replace it before assigning.',
    invalid_question:'Check that every draft has a question, a valid answer and distinct choices.',
    invalid_reading_question:'Use an answer that appears in the passage and check that all choices are distinct.',
    invalid_set:'This set is incomplete. Preview the questions again before assigning.',
    planner_disabled:'AI drafting is unavailable on this GameHub server. You can still use the bank.',
    insufficient_quota:'The AI account has no available quota. You can still use the bank.',
    key_rejected:'The server’s AI key was rejected. You can still use the bank.',
    provider_busy:'AI is busy. Try again or pick from the bank.',
    model_unavailable:'The configured AI model is unavailable. You can still use the bank.',
    provider_error:'AI couldn’t draft the questions. Try again or pick from the bank.',
  }[error.message] || 'GameHub couldn’t complete the request. Check the Mac server and try again.';
}
