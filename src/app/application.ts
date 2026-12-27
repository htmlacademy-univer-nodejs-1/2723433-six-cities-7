import { once } from 'node:events';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import cors from 'cors';
import express from 'express';
import { CommentController } from '../comments/comment.controller.js';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { FavoriteController } from '../favorites/favorite.controller.js';
import { OfferController } from '../offers/offer.controller.js';
import { Config } from '../shared/config/config.js';
import { MongoDatabase } from '../shared/database/mongo-database.js';
import type { HttpController } from '../shared/http/controller.js';
import { ExceptionFilter } from '../shared/http/exception-filter.js';
import { HttpError } from '../shared/http/http-error.js';
import { PinoLogger } from '../shared/logger/pino.logger.js';
import { UserController } from '../users/user.controller.js';

@injectable()
export class Application {
  private readonly express = express();
  private readonly server = createServer(this.express);
  private readonly controllers: HttpController[];

  constructor(
    @inject(PinoLogger) private readonly logger: PinoLogger,
    @inject(Config) private readonly config: Config,
    @inject(MongoDatabase) private readonly database: MongoDatabase,
    @inject(ExceptionFilter) private readonly exceptions: ExceptionFilter,
    @inject(OfferController) offers: OfferController,
    @inject(CommentController) comments: CommentController,
    @inject(FavoriteController) favorites: FavoriteController,
    @inject(UserController) users: UserController,
  ) {
    this.controllers = [offers, comments, favorites, users];
  }

  public async init(): Promise<void> {
    this.registerMiddleware();
    for (const controller of this.controllers) {
      this.express.use(controller.path, controller.router);
    }
    this.express.use((_request, _response, next) => {
      next(new HttpError(StatusCodes.NOT_FOUND, 'Маршрут не найден.'));
    });
    this.express.use(this.exceptions.handle);

    try {
      await this.database.connect(this.config.dbUri);
      const listening = once(this.server, 'listening');
      this.server.listen(this.config.port);
      await listening;
    } catch (error) {
      await this.database.disconnect();
      throw error;
    }
    this.logger.info({ port: this.config.port }, 'HTTP-сервер запущен.');
  }

  public async close(): Promise<void> {
    try {
      await new Promise<void>((resolveClose, reject) => {
        this.server.close((error) => error ? reject(error) : resolveClose());
        this.server.closeIdleConnections?.();
      });
    } finally {
      await this.database.disconnect();
    }
  }

  private registerMiddleware(): void {
    this.express.disable('x-powered-by');
    this.express.use(cors());
    this.express.use(express.json());
    this.express.use('/img', express.static(resolve('markup', 'img')));
    this.express.use('/avatars', express.static(this.config.avatarDirectory, {
      setHeaders: (response) => response.setHeader('X-Content-Type-Options', 'nosniff'),
    }));
  }
}
