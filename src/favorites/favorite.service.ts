import { inject, injectable } from 'inversify';
import type { Types } from 'mongoose';
import { OfferModel, type createOfferModel } from '../offers/offer.model.js';
import { OfferRepository } from '../offers/offer.service.js';
import type { AddFavoriteDto } from './favorite.dto.js';
import { FavoriteModel, type createFavoriteModel } from './favorite.model.js';

@injectable()
export class FavoriteService {
  constructor(
    @inject(FavoriteModel) private readonly favorites: ReturnType<typeof createFavoriteModel>,
    @inject(OfferModel) private readonly offers: ReturnType<typeof createOfferModel>,
    @inject(OfferRepository) private readonly offerService: OfferRepository,
  ) {}

  public findByUserId(userId: Types.ObjectId) {
    return this.offerService.findFavorites(userId);
  }

  public async add(dto: AddFavoriteDto): Promise<boolean> {
    if (!await this.offers.exists({ _id: dto.offerId })) {
      return false;
    }

    await this.favorites.init();
    await this.favorites.updateOne(dto, { $setOnInsert: { createdAt: new Date() } }, { upsert: true }).exec();
    if (await this.offers.exists({ _id: dto.offerId })) {
      return true;
    }

    await this.favorites.deleteOne(dto).exec();
    return false;
  }

  public async remove(userId: Types.ObjectId, offerId: Types.ObjectId): Promise<boolean> {
    if (!await this.offers.exists({ _id: offerId })) {
      return false;
    }

    await this.favorites.deleteOne({ userId, offerId }).exec();
    return true;
  }
}
