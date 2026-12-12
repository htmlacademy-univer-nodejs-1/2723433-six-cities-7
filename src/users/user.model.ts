import { Schema, type Connection, type HydratedDocument } from 'mongoose';
import type { User } from '../types/user.js';

type StoredUser = Omit<User, 'id'> & { createdAt: Date; updatedAt: Date };
export type UserDocument = HydratedDocument<StoredUser>;

export const UserModel = Symbol('UserModel');

const userSchema = new Schema<StoredUser>({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  avatarUrl: String,
  passwordHash: { type: String, required: true, select: false },
  type: { type: String, required: true },
}, { collection: 'users', timestamps: true });

export const createUserModel = (connection: Connection) =>
  connection.model<StoredUser>('User', userSchema);
