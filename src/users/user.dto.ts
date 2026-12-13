import type { User } from '../types/user.js';

export type LoginDto = { email: string; password: string };
export type CreateUserDto = Pick<User, 'name' | 'avatarUrl' | 'type'> & LoginDto;
export type UpdateAvatarDto = { avatarUrl: string };
