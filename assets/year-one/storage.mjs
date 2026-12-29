const prefix = 'gamehub.year-one-practice.v1.';
const planPrefix = 'gamehub.year-one-plans.v1.';

export function isPracticeStorageKey(key) {
  return key === null || key.startsWith(prefix) || key.startsWith(planPrefix);
}

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}

function storageKeys(prefix) {
  return Array.from({length:localStorage.length},(_,i) => localStorage.key(i))
    .filter(key => key?.startsWith(prefix));
}

export function runs(profileId) {
  return storageKeys(prefix).map(read)
    .filter(record => record?.items && record.id && (record.profileId || null) === (profileId || null))
    .sort((a,b) => (a.submitted || a.created) - (b.submitted || b.created));
}

function planKey(profileId,date) {
  return planPrefix + (profileId ? profileId + '.' : '') + date;
}

export function readyPlan(profileId,records = runs(profileId)) {
  if (!profileId) return null;
  const queued = read(planKey(profileId,'next'));
  if (queued?.id && !records.some(record => record.planId === queued.id)) return queued;
  // Older approved plans used date keys. Offer unused ones irrespective of date.
  const ownerPrefix = planKey(profileId,'');
  for (const key of storageKeys(ownerPrefix).sort()) {
    const date = key.slice(ownerPrefix.length);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue;
    const id = 'legacy-' + date;
    const used = records.some(record => record.planId === id ||
      (record.mode === 'planned' && !record.planId && record.date === date));
    const plan = used ? null : read(key);
    if (plan?.selections) return {...plan,id,legacyDate:date};
  }
  return null;
}

export function legacyPlans() {
  return storageKeys(planPrefix).filter(key => /^\d{4}-\d{2}-\d{2}$/.test(key.slice(planPrefix.length)))
    .map(read).filter(plan => plan?.date && Array.isArray(plan.selections)).sort((a,b) => a.date.localeCompare(b.date));
}

export function saveRun(record, warn) {
  const key = prefix + record.id;
  try {
    const previous = read(key);
    if ((previous?.revision || 0) !== record.revision ||
        (previous?.profileId && previous.profileId !== record.profileId)) {
      warn('This set changed in another tab. Reload here to pick up the saved version.');
      return false;
    }
    const next = {...record, revision:record.revision + 1};
    localStorage.setItem(key, JSON.stringify(next));
    Object.assign(record,next);
    return true;
  } catch {
    warn('Safari could not save. Leave this tab open and check the device storage.');
    return false;
  }
}

export function mergeCustomResults(records, profileId) {
  let changed = false;
  for (const record of records) {
    if (record.profileId !== profileId || record.status !== 'submitted' || record.mode !== 'custom') continue;
    const key = prefix + record.id;
    const previous = read(key);
    if (previous?.customSynced && previous.submitted === record.submitted) continue;
    localStorage.setItem(key,JSON.stringify({...record,revision:(previous?.revision || 0)+1,customSynced:true}));
    changed = true;
  }
  return changed;
}

export function savePlan(profileId,plan) {
  const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  localStorage.setItem(planKey(profileId,'next'),JSON.stringify({...plan,id}));
}

export function deletePlan(profileId,plan) {
  const key = planKey(profileId,plan.legacyDate || 'next');
  if (plan.legacyDate || read(key)?.id === plan.id) localStorage.removeItem(key);
}

export function assignLegacyRun(id, profileId, warn) {
  const record = read(prefix + id);
  if (!profileId || !record?.items || record.profileId) return false;
  return saveRun({...record,profileId},warn);
}

export function assignLegacyPlan(date, profileId) {
  if (!profileId || read(planKey(profileId,date))) return false;
  const key = planKey(null,date);
  const plan = read(key);
  if (!plan || plan.date !== date) return false;
  localStorage.setItem(planKey(profileId,date),JSON.stringify(plan));
  localStorage.removeItem(key);
  return true;
}

export function clearProfilePractice(profileId) {
  if (!profileId) return;
  for (const record of runs(profileId)) localStorage.removeItem(prefix + record.id);
  for (const key of storageKeys(planPrefix + profileId + '.')) localStorage.removeItem(key);
}
