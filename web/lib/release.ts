export function shouldReloadRelease(current: string, served: unknown, previousAttempt: string | null, now = Date.now()) {
  const [last, timestamp] = previousAttempt?.split(":") ?? [];
  const age = now - Number(timestamp);
  return typeof served === "string" && /^[a-f0-9]{64}$/.test(served) && served !== current && !(served === last && age >= 0 && age < 60_000);
}
