import { Logger } from '@nestjs/common';

/**
 * Collects the lines the `HTTP` logger writes during an E2E test, so the
 * Testing API can inspect the access and error log lines of its request id.
 */
export class AccessLogSpy {
  private readonly spy = jest
    .spyOn(Logger.prototype, 'log')
    .mockImplementation(() => undefined);

  private readonly errorSpy = jest
    .spyOn(Logger.prototype, 'error')
    .mockImplementation(() => undefined);

  /** The error lines logged for `requestId`, each with its stack. */
  errorsOf(requestId: string): { message: string; stack: string }[] {
    return this.errorSpy.mock.calls
      .map(([message, stack]) => ({
        message: String(message),
        stack: String(stack),
      }))
      .filter(({ message }) => message.startsWith(`[${requestId}]`));
  }

  /**
   * The lines logged for `requestId`. The line is written when the server
   * closes the response, which may come after the client has the answer, so
   * it waits for a line for up to about 50 ms.
   */
  async linesOf(requestId: string): Promise<string[]> {
    for (let wait = 0; wait < 50; wait++) {
      const lines = this.loggedFor(requestId);
      if (lines.length > 0) {
        return lines;
      }
      await new Promise((resolve) => setTimeout(resolve, 1));
    }
    return this.loggedFor(requestId);
  }

  private loggedFor(requestId: string): string[] {
    return this.spy.mock.calls
      .map(([message]) => String(message))
      .filter((line) => line.startsWith(`[${requestId}]`));
  }

  restore(): void {
    this.spy.mockRestore();
    this.errorSpy.mockRestore();
  }
}
