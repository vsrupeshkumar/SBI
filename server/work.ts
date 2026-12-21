// A short burst budget and a sustained rolling ceiling. One instance per process.
export class Admission {
  private clients = new Map<
    string,
    { credits: number; at: number; times: number[] }
  >();
  take(key: string, now = Date.now()) {
    const existing = this.clients.get(key);
    if (!existing && this.clients.size >= 4096) {
      for (const [k, v] of this.clients)
        if (now - v.at >= 60000) this.clients.delete(k);
      if (this.clients.size >= 4096) return 60;
    }
    const c = existing ?? { credits: 20000, at: now, times: [] };
    this.clients.set(key, c);
    const t = Math.max(now, c.at);
    c.credits = Math.min(20000, c.credits + t - c.at);
    c.at = t;
    while (c.times.length && c.times[0] <= t - 60000) c.times.shift();
    const delay = Math.max(
      1000 - c.credits,
      c.times.length >= 40 ? c.times[0] + 60000 - t : 0,
    );
    if (delay > 0) return Math.ceil(delay / 1000);
    c.credits -= 1000;
    c.times.push(t);
    return 0;
  }
}

// Identical in-flight requests share work. Full serialized input is the identity.
// Settled jobs leave the map immediately, including failures.
export class Pool<T> {
  private running = 0;
  private waiting: (() => void)[] = [];
  private jobs = new Map<string, Promise<T>>();
  constructor(privateLimit = 3, waitingLimit = 6) {
    if (
      !Number.isSafeInteger(privateLimit) ||
      privateLimit < 1 ||
      !Number.isSafeInteger(waitingLimit) ||
      waitingLimit < 0
    )
      throw Error("Invalid queue size");
    this.limit = privateLimit;
    this.capacity = waitingLimit;
  }
  private limit: number;
  private capacity: number;
  submit(key: string, job: () => Promise<T>) {
    const cached = this.jobs.get(key);
    if (cached) return cached;
    if (this.running >= this.limit && this.waiting.length >= this.capacity)
      return Promise.reject(new Error("Service busy"));
    const task = new Promise<T>((resolve, reject) => {
      const start = () => {
        this.running++;
        Promise.resolve()
          .then(job)
          .finally(() => {
            this.jobs.delete(key);
            this.running--;
            this.waiting.shift()?.();
          })
          .then(resolve, reject);
      };
      if (this.running < this.limit) start();
      else this.waiting.push(start);
    });
    this.jobs.set(key, task);
    return task;
  }
}
