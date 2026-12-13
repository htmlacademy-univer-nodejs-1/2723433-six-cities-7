import type { Types } from 'mongoose';

export type AddFavoriteDto = { userId: Types.ObjectId; offerId: Types.ObjectId };
