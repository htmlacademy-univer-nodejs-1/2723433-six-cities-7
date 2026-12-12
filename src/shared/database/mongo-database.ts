import { inject, injectable } from 'inversify';
import type { Connection } from 'mongoose';
import { PinoLogger } from '../logger/pino.logger.js';

export const MongoConnection = Symbol('MongoConnection');

@injectable()
export class MongoDatabase {
  constructor(
    @inject(MongoConnection) private readonly connection: Connection,
    @inject(PinoLogger) private readonly logger: PinoLogger,
  ) {}

  public async connect(uri: string): Promise<void> {
    this.logger.info({}, 'Подключение к MongoDB');
    try {
      await this.connection.openUri(uri, { serverSelectionTimeoutMS: 5000 });
    } catch (error) {
      throw new Error('Не удалось подключиться к MongoDB. Проверьте URI, учётные данные и доступность сервера.', { cause: error });
    }
    this.logger.info({ database: this.connection.name }, 'Соединение с MongoDB установлено');
  }

  public async disconnect(): Promise<void> {
    await this.connection.close();
  }
}
