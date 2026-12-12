import { inject, injectable } from 'inversify';
import pino, { type Logger } from 'pino';

export const PrettyLogs = Symbol('PrettyLogs');

@injectable()
export class PinoLogger {
  private readonly logger: Logger;

  constructor(@inject(PrettyLogs) pretty: boolean) {
    this.logger = pino(pretty ? { transport: { target: 'pino-pretty' } } : {});
  }

  public info(fields: Record<string, unknown>, message: string): void {
    this.logger.info(fields, message);
  }
}
