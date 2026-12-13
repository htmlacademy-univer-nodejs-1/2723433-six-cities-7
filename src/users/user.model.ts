import { Schema, type Connection, type HydratedDocument } from 'mongoose';
import type { User } from '../types/user.js';

export type UserEntity = Omit<User, 'id'> & { createdAt: Date; updatedAt: Date };
export type UserDocument = HydratedDocument<UserEntity>;

export const UserModel = Symbol('UserModel');

const userSchema = new Schema<UserEntity>({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  avatarUrl: { type: String, default: '/img/avatar.svg' },
  passwordHash: { type: String, required: true, select: false },
  type: { type: String, required: true },
}, { collection: 'users', timestamps: true });

userSchema.set('toJSON', {
  transform(_document, result) {
    delete result.passwordHash;
    return result;
  },
});

export const createUserModel = (connection: Connection) =>
  connection.model<UserEntity>('User', userSchema);
