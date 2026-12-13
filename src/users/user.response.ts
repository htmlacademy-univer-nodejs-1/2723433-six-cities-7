import { Expose, plainToInstance } from 'class-transformer';
import type { UserType } from '../types/user.js';
import type { UserDocument } from './user.model.js';

export class PublicUserResponse {
  @Expose() public id!: string;
  @Expose() public name!: string;
  @Expose() public avatarUrl!: string;
  @Expose() public type!: UserType;
}

class CurrentUserResponse extends PublicUserResponse {
  @Expose() public email!: string;
}

export function currentUser(user: UserDocument): CurrentUserResponse {
  return plainToInstance(CurrentUserResponse, user.toObject({ virtuals: true }), {
    excludeExtraneousValues: true,
  });
}
