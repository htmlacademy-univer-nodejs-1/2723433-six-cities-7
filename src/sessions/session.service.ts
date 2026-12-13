import { createHash, randomBytes } from 'node:crypto';
import { inject, injectable } from 'inversify';
import type { LoginDto } from '../users/user.dto.js';
import { UserRepository } from '../users/user.service.js';
import { SessionModel, type createSessionModel } from './session.model.js';

const SESSION_DURATION_MS = 24 * 60 * 60 * 1000;

@injectable()
export class SessionService {
  constructor(
    @inject(SessionModel) private readonly sessions: ReturnType<typeof createSessionModel>,
    @inject(UserRepository) private readonly users: UserRepository,
  ) {}

  public async login(dto: LoginDto) {
    const user = await this.users.verifyCredentials(dto);
    if (!user) {
      return null;
    }

    const token = randomBytes(32).toString('base64url');
    await this.sessions.create({
      userId: user._id,
      tokenHash: this.hashToken(token),
      expiresAt: new Date(Date.now() + SESSION_DURATION_MS),
    });
    return { token, user };
  }

  public async findUser(token: string) {
    const session = await this.sessions.findOne({
      tokenHash: this.hashToken(token),
      expiresAt: { $gt: new Date() },
    }).exec();
    return session ? this.users.findById(session.userId.toHexString()) : null;
  }

  public async logout(token: string): Promise<boolean> {
    const result = await this.sessions.deleteOne({
      tokenHash: this.hashToken(token),
      expiresAt: { $gt: new Date() },
    }).exec();
    return result.deletedCount === 1;
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
