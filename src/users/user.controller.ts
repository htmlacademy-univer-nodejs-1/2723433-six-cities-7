import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { SessionService } from '../sessions/session.service.js';
import { Controller } from '../shared/http/controller.js';
import { HttpError } from '../shared/http/http-error.js';
import { SessionAuth } from '../shared/http/session-auth.js';
import { ValidateBody } from '../shared/http/validate-body.js';
import { avatarUpload, removeAvatar, saveAvatar } from './avatar-upload.js';
import { LoginBody, RegisterBody } from './user.request.js';
import { currentUser } from './user.response.js';
import { GUEST_EMAIL, UserRepository } from './user.service.js';

@injectable()
export class UserController extends Controller {
  constructor(
    @inject(UserRepository) private readonly users: UserRepository,
    @inject(SessionService) private readonly sessions: SessionService,
    @inject(SessionAuth) private readonly auth: SessionAuth,
  ) {
    super('/users');
    this.register({ method: 'post', path: '/register', middleware: [avatarUpload, new ValidateBody(RegisterBody)], handler: this.create.bind(this) });
    this.register({ method: 'post', path: '/login', middleware: [new ValidateBody(LoginBody)], handler: this.login.bind(this) });
    this.register({ method: 'get', path: '/login', handler: this.show.bind(this) });
    this.register({ method: 'post', path: '/logout', handler: this.logout.bind(this) });
  }

  private async create(request: Request, response: Response): Promise<void> {
    const { name, email, password, type } = request.body as RegisterBody;
    if (email.toLowerCase() === GUEST_EMAIL || await this.users.findByEmail(email)) {
      throw new HttpError(StatusCodes.CONFLICT, 'Пользователь с таким email уже существует.');
    }

    const avatar = request.file ? await saveAvatar(request.file) : undefined;
    let user;
    try {
      user = await this.users.create({ name, email, password, type, avatarUrl: avatar ? `/avatars/${avatar}` : undefined });
    } catch (error) {
      if (avatar) {
        await removeAvatar(avatar);
      }
      if ((error as { code?: number } | null)?.code === 11000) {
        throw new HttpError(StatusCodes.CONFLICT, 'Пользователь с таким email уже существует.');
      }
      throw error;
    }
    this.created(response, currentUser(user));
  }

  private async login(request: Request, response: Response): Promise<void> {
    const { email, password } = request.body as LoginBody;
    const session = await this.sessions.login({ email, password });
    if (!session) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Неверный email или пароль.');
    }
    this.ok(response, { token: session.token, user: currentUser(session.user) });
  }

  private async show(request: Request, response: Response): Promise<void> {
    this.ok(response, currentUser(await this.auth.currentUser(request)));
  }

  private async logout(request: Request, response: Response): Promise<void> {
    if (request.get('authorization') !== undefined && !await this.sessions.logout(this.auth.token(request))) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Сессия недействительна.');
    }
    this.noContent(response);
  }
}
