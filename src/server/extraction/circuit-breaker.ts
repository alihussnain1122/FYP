import { ModelNotConfiguredError } from "../providers/types";

export class ProviderCircuitOpenError extends Error {
  constructor() {
    super("The model provider circuit is open.");
    this.name = "ProviderCircuitOpenError";
  }
}

export class ProviderCircuitBreaker {
  private failures = 0;
  private openedUntil = 0;

  constructor(
    private readonly failureThreshold = 3,
    private readonly resetAfterMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {}

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    if (this.openedUntil > this.now()) {
      throw new ProviderCircuitOpenError();
    }
    if (this.openedUntil > 0) {
      this.openedUntil = 0;
      this.failures = 0;
    }

    try {
      const result = await operation();
      this.failures = 0;
      return result;
    } catch (error) {
      if (!(error instanceof ModelNotConfiguredError)) {
        this.failures += 1;
        if (this.failures >= this.failureThreshold) {
          this.openedUntil = this.now() + this.resetAfterMs;
        }
      }
      throw error;
    }
  }
}
