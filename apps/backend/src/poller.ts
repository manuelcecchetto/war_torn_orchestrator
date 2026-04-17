type PollHandler = () => Promise<void>;

export class Poller {
  private timer?: NodeJS.Timeout;

  constructor(
    private readonly name: string,
    private readonly intervalMs: number,
    private readonly handler: PollHandler
  ) {}

  start() {
    if (this.timer) return;
    const tick = async () => {
      try {
        await this.handler();
      } catch (error) {
        console.error(`[poller:${this.name}] error`, error);
      } finally {
        this.timer = setTimeout(tick, this.intervalMs);
      }
    };
    tick();
  }

  stop() {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = undefined;
    }
  }
}
