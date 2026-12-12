import { Container } from 'inversify';
import { Config } from '../shared/config/config.js';
import { PrettyLogs, PinoLogger } from '../shared/logger/pino.logger.js';
import { Application } from './application.js';

export function createApplicationContainer(pretty: boolean): Container {
  const container = new Container({ defaultScope: 'Singleton' });
  container.bind<boolean>(PrettyLogs).toConstantValue(pretty);
  container.bind(PinoLogger).toSelf();
  container.bind(Config).toSelf();
  container.bind(Application).toSelf();

  return container;
}
