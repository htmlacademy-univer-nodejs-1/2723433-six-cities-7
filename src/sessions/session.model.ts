import { Schema, type Connection, type Types } from 'mongoose';

export type SessionEntity = {
  userId: Types.ObjectId;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export const SessionModel = Symbol('SessionModel');

const schema = new Schema<SessionEntity>({
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  tokenHash: { type: String, unique: true },
  expiresAt: { type: Date, expires: 0 },
}, { collection: 'sessions', timestamps: true });

export const createSessionModel = (connection: Connection) =>
  connection.model<SessionEntity>('Session', schema);
