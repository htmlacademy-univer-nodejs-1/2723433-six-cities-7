import type { Types } from 'mongoose';
import type { Offer } from '../types/offer.js';

type OfferFields = Omit<Offer, 'id' | 'authorId' | 'commentsCount' | 'isFavorite'>;

export type CreateOfferDto = OfferFields & { authorId: Types.ObjectId };
export type UpdateOfferDto = Partial<Omit<OfferFields, 'rating'>>;
