export async function submitInitialAssignment(lock, request, api, narrative, expert) {
  if (lock.current || !narrative?.id || !expert?.id) return false;
  lock.current = true;
  try {
    await request(token => api.createAssignment(token, narrative.id, { reviewer_id: expert.id }));
    return true;
  } finally { lock.current = false; }
}
