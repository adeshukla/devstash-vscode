import type { Disposable, Event, Listener } from "@devstack/api";

/** Tiny event emitter with the same shape as vscode.EventEmitter, testable without VS Code. */
export class Emitter<T> {
  private listeners = new Set<Listener<T>>();

  readonly event: Event<T> = (listener) => {
    this.listeners.add(listener);
    return { dispose: () => this.listeners.delete(listener) } satisfies Disposable;
  };

  fire(value: T): void {
    for (const listener of [...this.listeners]) {
      try {
        listener(value);
      } catch {
        // A faulty listener must never break Core.
      }
    }
  }

  dispose(): void {
    this.listeners.clear();
  }
}
