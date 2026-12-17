// Keep the local session available for retry if server revocation fails.
export async function endAllSessions(revoke, finish) {
  await revoke();
  await finish();
}
