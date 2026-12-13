import type { Request } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { SessionService } from '../../sessions/session.service.js';
import { GUEST_EMAIL, UserRepository } from '../../users/user.service.js';
import { HttpError } from './http-error.js';

@injectable()
export class SessionAuth {
  constructor(
    @inject(SessionService) private readonly sessions: SessionService,
    @inject(UserRepository) private readonly users: UserRepository,
  ) {}

  public token(request: Request): string {
    const match = /^Bearer ([^\s]+)$/i.exec(request.get('authorization') ?? '');
    if (!match) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Необходим действительный токен.');
    }
    return match[1];
  }

  public async requireUser(request: Request) {
    const user = await this.sessions.findUser(this.token(request));
    if (!user) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Сессия недействительна.');
    }
    return user;
  }

  public async optionalUser(request: Request) {
    return request.get('authorization') === undefined ? null : this.requireUser(request);
  }

  public async currentUser(request: Request) {
    return await this.optionalUser(request) ?? this.users.findGuest();
  }

  public async viewer(request: Request) {
    return await this.optionalUser(request) ?? this.users.findByEmail(GUEST_EMAIL);
  }
}
