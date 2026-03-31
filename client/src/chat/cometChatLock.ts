/**
 * CometChat UI Kit only allows one login/logout at a time. Queue work so sessions never overlap.
 */
let chain: Promise<unknown> = Promise.resolve();

export function enqueueCometChat<T>(fn: () => Promise<T>): Promise<T> {
  const next = chain.then(() => fn());
  chain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}
