import { randomBytes, scrypt } from 'node:crypto';
import { inject, injectable } from 'inversify';
import type { MockUser } from '../types/mock.js';
import { UserModel, type createUserModel, type UserDocument } from './user.model.js';

type Model = ReturnType<typeof createUserModel>;
export const UserRepository = Symbol('UserRepository');

export interface UserRepository {
  findById(id: string): Promise<UserDocument | null>;
  findByEmail(email: string): Promise<UserDocument | null>;
  create(user: MockUser): Promise<UserDocument>;
  findOrCreate(user: MockUser): Promise<UserDocument>;
}

@injectable()
export class UserService implements UserRepository {
  constructor(@inject(UserModel) private readonly model: Model) {}

  public findById(id: string) {
    return this.model.findById(id).exec();
  }

  public findByEmail(email: string) {
    return this.model.findOne({ email: email.trim().toLowerCase() }).exec();
  }

  public async create(user: MockUser) {
    return this.model.create(await this.prepareUser(user));
  }

  public async findOrCreate(user: MockUser) {
    const existingUser = await this.findByEmail(user.email);
    if (existingUser) {
      return existingUser;
    }

    await this.model.init();
    const document = await this.prepareUser(user);
    const now = new Date();

    const savedUser = await this.model.findOneAndUpdate(
      { email: document.email },
      { $setOnInsert: { ...document, createdAt: now, updatedAt: now } },
      { upsert: true, new: true, timestamps: false, runValidators: true },
    ).exec();

    if (!savedUser) {
      throw new Error('MongoDB не вернула сохранённого пользователя');
    }
    return savedUser;
  }

  private async prepareUser({ password, ...user }: MockUser) {
    const salt = randomBytes(16).toString('hex');
    const key = await new Promise<Buffer>((resolve, reject) => {
      scrypt(password, salt, 64, (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(result);
      });
    });
    return {
      ...user,
      email: user.email.trim().toLowerCase(),
      passwordHash: `scrypt:${salt}:${key.toString('hex')}`,
    };
  }
}
