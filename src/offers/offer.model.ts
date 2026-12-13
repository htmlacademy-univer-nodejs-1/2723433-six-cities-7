import { Schema, type Connection, type HydratedDocument } from 'mongoose';
import type { CreateOfferDto } from './offer.dto.js';

export type OfferEntity = CreateOfferDto & { isFavorite: boolean; commentsCount: number; createdAt: Date; updatedAt: Date };
export type OfferDocument = HydratedDocument<OfferEntity>;

export const OfferModel = Symbol('OfferModel');

const offerSchema = new Schema<OfferEntity>({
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
  isFavorite: { type: Boolean, default: false },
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

offerSchema.index({ publicationDate: -1, _id: -1 });
offerSchema.index({ 'city.name': 1, isPremium: 1, publicationDate: -1, _id: -1 });

export const createOfferModel = (connection: Connection) =>
  connection.model<OfferEntity>('Offer', offerSchema);
