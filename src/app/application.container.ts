import { Container } from 'inversify';
import { createConnection, type Connection } from 'mongoose';
import { ImportCommand } from '../cli/commands/import.js';
import { OfferModel, createOfferModel } from '../offers/offer.model.js';
import { OfferRepository, OfferService } from '../offers/offer.service.js';
import { Config } from '../shared/config/config.js';
import { MongoConnection, MongoDatabase } from '../shared/database/mongo-database.js';
import { PrettyLogs, PinoLogger } from '../shared/logger/pino.logger.js';
import { UserModel, createUserModel } from '../users/user.model.js';
import { UserRepository, UserService } from '../users/user.service.js';
import { Application } from './application.js';

export function createApplicationContainer(pretty: boolean): Container {
  const container = new Container({ defaultScope: 'Singleton' });
  container.bind<boolean>(PrettyLogs).toConstantValue(pretty);
  container.bind(PinoLogger).toSelf();
  container.bind(Config).toSelf();
  container.bind(Application).toSelf();
  container.bind<Connection>(MongoConnection).toDynamicValue(() => createConnection());
  container.bind(MongoDatabase).toSelf();
  container.bind(UserModel).toDynamicValue(({ container: dependencies }) =>
    createUserModel(dependencies.get<Connection>(MongoConnection)));
  container.bind(OfferModel).toDynamicValue(({ container: dependencies }) =>
    createOfferModel(dependencies.get<Connection>(MongoConnection)));
  container.bind<UserRepository>(UserRepository).to(UserService);
  container.bind<OfferRepository>(OfferRepository).to(OfferService);
  container.bind(ImportCommand).toSelf();

  return container;
}
