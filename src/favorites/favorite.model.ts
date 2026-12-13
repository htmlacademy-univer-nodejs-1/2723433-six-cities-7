import { Schema, type Connection } from 'mongoose';
import type { AddFavoriteDto } from './favorite.dto.js';

export type FavoriteEntity = AddFavoriteDto & { createdAt: Date; updatedAt: Date };

export const FavoriteModel = Symbol('FavoriteModel');
export const FAVORITES_COLLECTION = 'favorites';

const schema = new Schema<FavoriteEntity>({
  userId: { type: Schema.Types.ObjectId, ref: 'User' },
  offerId: { type: Schema.Types.ObjectId, ref: 'Offer' },
}, { collection: FAVORITES_COLLECTION, timestamps: true });

schema.index({ userId: 1, offerId: 1 }, { unique: true });
schema.index({ offerId: 1 });

export const createFavoriteModel = (connection: Connection) =>
  connection.model<FavoriteEntity>('Favorite', schema);
