import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { inject, injectable } from 'inversify';
import type { Types } from 'mongoose';
import type { CreateUserDto, LoginDto, UpdateAvatarDto } from './user.dto.js';
import { UserModel, type createUserModel, type UserDocument } from './user.model.js';

type Model = ReturnType<typeof createUserModel>;
export const UserRepository = Symbol('UserRepository');
export const GUEST_EMAIL = 'guest@six-cities.invalid';

export interface UserRepository {
  findById(id: string): Promise<UserDocument | null>;
  findByIds(ids: Types.ObjectId[]): Promise<UserDocument[]>;
  findByEmail(email: string): Promise<UserDocument | null>;
  verifyCredentials(dto: LoginDto): Promise<UserDocument | null>;
  create(user: CreateUserDto): Promise<UserDocument>;
  findOrCreate(user: CreateUserDto): Promise<UserDocument>;
  findGuest(): Promise<UserDocument>;
  updateAvatar(id: string, dto: UpdateAvatarDto): Promise<UserDocument | null>;
}

@injectable()
export class UserService implements UserRepository {
  constructor(@inject(UserModel) private readonly model: Model) {}

  public findById(id: string) {
    return this.model.findById(id).exec();
  }

  public findByIds(ids: Types.ObjectId[]) {
    return this.model.find({ _id: { $in: ids } }).exec();
  }

  public updateAvatar(id: string, { avatarUrl }: UpdateAvatarDto) {
    return this.model.findByIdAndUpdate(id, { $set: { avatarUrl } }, { new: true }).exec();
  }

  public findByEmail(email: string) {
    return this.model.findOne({ email: email.trim().toLowerCase() }).exec();
  }

  public async create(user: CreateUserDto) {
    await this.model.init();
    return this.model.create(await this.prepareUser(user));
  }

  public async findOrCreate(user: CreateUserDto) {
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

  public async verifyCredentials({ email, password }: LoginDto) {
    if (email.trim().toLowerCase() === GUEST_EMAIL) {
      return null;
    }

    const user = await this.model.findOne({ email: email.trim().toLowerCase() })
      .select('+passwordHash')
      .exec();
    const [algorithm, salt, hash] = user?.passwordHash?.split(':') ?? [];
    if (!user || algorithm !== 'scrypt' || !salt || !/^[a-f\d]{128}$/i.test(hash ?? '')) {
      return null;
    }

    const key = await this.deriveKey(password, salt);
    return timingSafeEqual(key, Buffer.from(hash, 'hex')) ? this.findById(user.id) : null;
  }

  public findGuest(): Promise<UserDocument> {
    return this.findOrCreate({
      name: 'Гость',
      email: GUEST_EMAIL,
      password: randomBytes(32).toString('hex'),
      type: 'regular',
    });
  }

  private async prepareUser({ password, ...user }: CreateUserDto) {
    const salt = randomBytes(16).toString('hex');
    const key = await this.deriveKey(password, salt);
    return {
      ...user,
      email: user.email.trim().toLowerCase(),
      passwordHash: `scrypt:${salt}:${key.toString('hex')}`,
    };
  }

  private deriveKey(password: string, salt: string): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      scrypt(password, salt, 64, (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(result);
      });
    });
  }
}
