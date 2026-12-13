import { Container } from 'inversify';
import { createConnection, type Connection } from 'mongoose';
import { ImportCommand } from '../cli/commands/import.js';
import { CommentController } from '../comments/comment.controller.js';
import { CommentModel, createCommentModel } from '../comments/comment.model.js';
import { CommentRepository, CommentService } from '../comments/comment.service.js';
import { FavoriteModel, createFavoriteModel } from '../favorites/favorite.model.js';
import { FavoriteService } from '../favorites/favorite.service.js';
import { FavoriteController } from '../favorites/favorite.controller.js';
import { OfferController } from '../offers/offer.controller.js';
import { OfferModel, createOfferModel } from '../offers/offer.model.js';
import { OfferRepository, OfferService } from '../offers/offer.service.js';
import { SessionModel, createSessionModel } from '../sessions/session.model.js';
import { SessionService } from '../sessions/session.service.js';
import { Config } from '../shared/config/config.js';
import { MongoConnection, MongoDatabase } from '../shared/database/mongo-database.js';
import { ExceptionFilter } from '../shared/http/exception-filter.js';
import { SessionAuth } from '../shared/http/session-auth.js';
import { PrettyLogs, PinoLogger } from '../shared/logger/pino.logger.js';
import { UserModel, createUserModel } from '../users/user.model.js';
import { UserController } from '../users/user.controller.js';
import { AvatarUpload } from '../users/avatar-upload.js';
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
  container.bind(CommentModel).toDynamicValue(({ container: dependencies }) =>
    createCommentModel(dependencies.get<Connection>(MongoConnection)));
  container.bind(FavoriteModel).toDynamicValue(({ container: dependencies }) =>
    createFavoriteModel(dependencies.get<Connection>(MongoConnection)));
  container.bind(SessionModel).toDynamicValue(({ container: dependencies }) =>
    createSessionModel(dependencies.get<Connection>(MongoConnection)));
  container.bind<UserRepository>(UserRepository).to(UserService);
  container.bind<OfferRepository>(OfferRepository).to(OfferService);
  container.bind<CommentRepository>(CommentRepository).to(CommentService);
  container.bind(FavoriteService).toSelf();
  container.bind(SessionService).toSelf();
  container.bind(SessionAuth).toSelf();
  container.bind(ExceptionFilter).toSelf();
  container.bind(OfferController).toSelf();
  container.bind(CommentController).toSelf();
  container.bind(FavoriteController).toSelf();
  container.bind(UserController).toSelf();
  container.bind(AvatarUpload).toSelf();
  container.bind(ImportCommand).toSelf();

  return container;
}
