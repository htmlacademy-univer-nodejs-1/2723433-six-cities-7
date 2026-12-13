import 'reflect-metadata';
import { Application } from './app/application.js';
import { createApplicationContainer } from './app/application.container.js';
import { PinoLogger } from './shared/logger/pino.logger.js';

async function bootstrap(): Promise<void> {
  const container = createApplicationContainer(process.argv.includes('--pretty'));
  const logger = container.get(PinoLogger);

  try {
    const application = container.get(Application);
    await application.init();
    const stop = () => {
      void application.close().catch((error: unknown) => {
        logger.error({ error }, 'Ошибка при остановке приложения.');
        process.exitCode = 1;
      });
    };
    process.once('SIGINT', stop);
    process.once('SIGTERM', stop);
  } catch (error) {
    logger.error({}, error instanceof Error ? error.message : 'Ошибка запуска приложения.');
    process.exitCode = 1;
  }
}

void bootstrap();
