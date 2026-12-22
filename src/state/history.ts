/** Undo by snapshot. Changes closer together than `wait` count as one step. */
export class History<T> {
  private past: T[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private held = false;
  private current: T;
  constructor(private settled: T, private changed: (canUndo: boolean) => void = () => {}, private wait = 350, private limit = 100) { this.current = settled; }
  push(next: T) {
    this.current = next;
    clearTimeout(this.timer);
    if (!this.held) this.timer = setTimeout(() => this.settle(), this.wait);
    this.tell();
  }
  settle() {
    clearTimeout(this.timer);
    if (this.current !== this.settled) { this.past.push(this.settled); if (this.past.length > this.limit) this.past.shift(); this.settled = this.current; }
    this.tell();
  }
  /** Everything between hold(true) and hold(false) is one step. */
  hold(on: boolean) { this.settle(); this.held = on; }
  undo(): T | null {
    this.settle();
    const last = this.past.pop();
    if (last === undefined) return null;
    this.settled = this.current = last;
    this.tell();
    return last;
  }
  reset(to: T) { clearTimeout(this.timer); this.past = []; this.settled = this.current = to; this.tell(); }
  private tell() { this.changed(this.past.length > 0 || this.current !== this.settled); }
}
