import type { Request } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { SessionService } from '../../sessions/session.service.js';
import type { UserDocument } from '../../users/user.model.js';
import { HttpError } from './http-error.js';
import type { Middleware } from './middleware.js';

@injectable()
export class SessionAuth {
  private readonly authorized = new WeakMap<Request, { token: string; user: UserDocument }>();

  constructor(@inject(SessionService) private readonly sessions: SessionService) {}

  public protect(...middleware: Middleware[]): Middleware[] {
    return [
      { execute: async (request, _response, next) => {
        const token = this.readToken(request);
        const user = await this.findUser(token);
        this.authorized.set(request, { token, user });
        next();
      } },
      ...middleware,
    ];
  }

  public guestOnly(): Middleware {
    return { execute: async (request, _response, next) => {
      if (await this.optionalUser(request)) {
        throw new HttpError(StatusCodes.FORBIDDEN, 'Регистрация доступна только анонимным клиентам.');
      }
      next();
    } };
  }

  public current(request: Request): { token: string; user: UserDocument } {
    const session = this.authorized.get(request);
    if (!session) {
      throw new Error('Middleware авторизации не выполнена.');
    }
    return session;
  }

  public async optionalUser(request: Request): Promise<UserDocument | null> {
    return request.get('authorization') === undefined ? null : this.findUser(this.readToken(request));
  }

  private readToken(request: Request): string {
    const match = /^Bearer ([a-zA-Z0-9_-]{43})$/i.exec(request.get('authorization') ?? '');
    if (!match) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Необходим действительный токен.');
    }
    return match[1];
  }

  private async findUser(token: string): Promise<UserDocument> {
    const user = await this.sessions.findUser(token);
    if (!user) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Сессия недействительна.');
    }
    return user;
  }
}
