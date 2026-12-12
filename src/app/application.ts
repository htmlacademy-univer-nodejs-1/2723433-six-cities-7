import { inject, injectable } from 'inversify';
import { Config } from '../shared/config/config.js';
import { PinoLogger } from '../shared/logger/pino.logger.js';

@injectable()
export class Application {
  constructor(
    @inject(PinoLogger) private readonly logger: PinoLogger,
    @inject(Config) private readonly config: Config,
  ) {}

  public init(): void {
    this.logger.info({ port: this.config.port }, `Приложение инициализировано. Порт: ${this.config.port}`);
  }
}
