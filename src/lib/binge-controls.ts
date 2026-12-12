export const BINGE_EPISODES = 3;
export const SLEEP_CHOICES = [15, 30, 45, 60] as const;
export function shouldCheckBinge(completed: number, enabled: boolean) { return enabled && completed >= BINGE_EPISODES; }
export function sleepExpired(deadline: number | null, now: number) { return deadline !== null && now >= deadline; }
