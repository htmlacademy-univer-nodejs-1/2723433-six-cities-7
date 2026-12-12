import { Schema, type Connection, type HydratedDocument, type Types } from 'mongoose';
import type { Offer } from '../types/offer.js';

export type NewOffer = Omit<Offer, 'id' | 'authorId' | 'commentsCount'> & { authorId: Types.ObjectId };
type StoredOffer = NewOffer & { commentsCount: number; createdAt: Date; updatedAt: Date };
export type OfferDocument = HydratedDocument<StoredOffer>;

export const OfferModel = Symbol('OfferModel');

const offerSchema = new Schema<StoredOffer>({
  title: String,
  description: String,
  publicationDate: Date,
  city: {
    name: String,
    location: { latitude: Number, longitude: Number },
  },
  previewImage: String,
  images: [String],
  isPremium: Boolean,
  isFavorite: Boolean,
  rating: Number,
  type: String,
  rooms: Number,
  guests: Number,
  price: Number,
  amenities: [String],
  authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  commentsCount: { type: Number, default: 0 },
  location: { latitude: Number, longitude: Number },
}, { collection: 'offers', timestamps: true });

export const createOfferModel = (connection: Connection) =>
  connection.model<StoredOffer>('Offer', offerSchema);
