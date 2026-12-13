import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { SessionService } from '../sessions/session.service.js';
import { Controller } from '../shared/http/controller.js';
import { HttpError } from '../shared/http/http-error.js';
import { SessionAuth } from '../shared/http/session-auth.js';
import { ValidateBody } from '../shared/http/validate-body.js';
import { AvatarUpload } from './avatar-upload.js';
import { LoginBody, RegisterBody } from './user.request.js';
import { currentUser } from './user.response.js';
import { GUEST_EMAIL, UserRepository } from './user.service.js';

@injectable()
export class UserController extends Controller {
  constructor(
    @inject(UserRepository) private readonly users: UserRepository,
    @inject(SessionService) private readonly sessions: SessionService,
    @inject(SessionAuth) private readonly auth: SessionAuth,
    @inject(AvatarUpload) private readonly avatars: AvatarUpload,
  ) {
    super('/users');
    this.register({ method: 'post', path: '/register', middleware: [this.avatars.middleware(false), new ValidateBody(RegisterBody)], handler: this.create.bind(this) });
    this.register({ method: 'post', path: '/login', middleware: [new ValidateBody(LoginBody)], handler: this.login.bind(this) });
    this.register({ method: 'get', path: '/login', middleware: this.auth.protect(), handler: this.show.bind(this) });
    this.register({ method: 'post', path: '/logout', middleware: this.auth.protect(), handler: this.logout.bind(this) });
    this.register({
      method: 'post',
      path: '/avatar',
      middleware: this.auth.protect(this.avatars.middleware(true)),
      handler: this.uploadAvatar.bind(this),
    });
  }

  private async create(request: Request, response: Response): Promise<void> {
    if (await this.auth.optionalUser(request)) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Регистрация доступна только анонимным клиентам.');
    }

    const { name, email, password, type } = request.body as RegisterBody;
    if (email.toLowerCase() === GUEST_EMAIL || await this.users.findByEmail(email)) {
      throw new HttpError(StatusCodes.CONFLICT, 'Пользователь с таким email уже существует.');
    }

    const avatarUrl = request.file ? await this.avatars.save(request.file) : undefined;
    let user;
    try {
      user = await this.users.create({ name, email, password, type, avatarUrl });
    } catch (error) {
      if (request.file) {
        await this.avatars.remove(request.file);
      }
      if ((error as { code?: number } | null)?.code === 11000) {
        throw new HttpError(StatusCodes.CONFLICT, 'Пользователь с таким email уже существует.');
      }
      throw error;
    }
    this.created(response, currentUser(user));
  }

  private async uploadAvatar(request: Request, response: Response): Promise<void> {
    const { user } = this.auth.current(request);

    const file = request.file;
    if (!file) {
      throw new Error('Middleware загрузки не подготовила файл.');
    }

    const avatarUrl = await this.avatars.save(file);
    try {
      if (!await this.users.updateAvatar(user.id, { avatarUrl })) {
        throw new HttpError(StatusCodes.NOT_FOUND, 'Пользователь не найден.');
      }
    } catch (error) {
      await this.avatars.remove(file);
      throw error;
    }
    this.created(response, { avatarUrl });
  }

  private async login(request: Request, response: Response): Promise<void> {
    const { email, password } = request.body as LoginBody;
    const session = await this.sessions.login({ email, password });
    if (!session) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Неверный email или пароль.');
    }
    this.ok(response, { token: session.token, user: currentUser(session.user) });
  }

  private show(request: Request, response: Response): void {
    this.ok(response, currentUser(this.auth.current(request).user));
  }

  private async logout(request: Request, response: Response): Promise<void> {
    if (!await this.sessions.logout(this.auth.current(request).token)) {
      throw new HttpError(StatusCodes.UNAUTHORIZED, 'Сессия недействительна.');
    }
    this.noContent(response);
  }
}
