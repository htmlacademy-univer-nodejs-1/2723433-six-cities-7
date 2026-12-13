import { inject, injectable } from 'inversify';
import { Types, type FilterQuery, type PipelineStage } from 'mongoose';
import { COMMENTS_COLLECTION, CommentModel, type createCommentModel } from '../comments/comment.model.js';
import { FAVORITES_COLLECTION, FavoriteModel, type createFavoriteModel } from '../favorites/favorite.model.js';
import type { CityName } from '../types/city.js';
import type { CreateOfferDto, UpdateOfferDto } from './offer.dto.js';
import { OfferModel, type createOfferModel, type OfferDocument, type OfferEntity } from './offer.model.js';

export const OfferRepository = Symbol('OfferRepository');

export interface OfferRepository {
  findById(id: string, viewerId?: Types.ObjectId): Promise<OfferDocument | null>;
  findStoredById(id: string): Promise<OfferDocument | null>;
  find(limit?: number, viewerId?: Types.ObjectId): Promise<OfferDocument[]>;
  findPremium(city: CityName, viewerId?: Types.ObjectId): Promise<OfferDocument[]>;
  findFavorites(userId: Types.ObjectId): Promise<OfferDocument[]>;
  create(dto: CreateOfferDto): Promise<OfferDocument>;
  update(id: Types.ObjectId, authorId: Types.ObjectId, dto: UpdateOfferDto, viewerId?: Types.ObjectId): Promise<OfferDocument | null>;
  delete(id: Types.ObjectId, authorId: Types.ObjectId): Promise<boolean>;
}

@injectable()
export class OfferService implements OfferRepository {
  constructor(
    @inject(OfferModel) private readonly model: ReturnType<typeof createOfferModel>,
    @inject(CommentModel) private readonly comments: ReturnType<typeof createCommentModel>,
    @inject(FavoriteModel) private readonly favorites: ReturnType<typeof createFavoriteModel>,
  ) {}

  public async findById(id: string, viewerId?: Types.ObjectId) {
    if (!/^[a-f\d]{24}$/i.test(id)) {
      return null;
    }

    const [offer] = await this.read({ _id: new Types.ObjectId(id) }, viewerId, 1);
    return offer ?? null;
  }

  public findStoredById(id: string) {
    return this.model.findById(id).exec();
  }

  public find(limit = 60, viewerId?: Types.ObjectId) {
    return this.read({}, viewerId, limit);
  }

  public findPremium(city: CityName, viewerId?: Types.ObjectId) {
    return this.read({ 'city.name': city, isPremium: true }, viewerId, 3);
  }

  public findFavorites(userId: Types.ObjectId) {
    return this.read({}, userId, undefined, true);
  }

  public create(dto: CreateOfferDto) {
    return this.model.create({ ...dto, isFavorite: false });
  }

  public async update(id: Types.ObjectId, authorId: Types.ObjectId, dto: UpdateOfferDto, viewerId?: Types.ObjectId) {
    const offer = await this.model.findOneAndUpdate({ _id: id, authorId }, { $set: dto }, { new: true }).exec();
    return offer ? this.findById(offer.id, viewerId) : null;
  }

  public async delete(id: Types.ObjectId, authorId: Types.ObjectId): Promise<boolean> {
    const offer = await this.model.findOneAndDelete({ _id: id, authorId }).exec();
    if (!offer) {
      return false;
    }

    await Promise.all([
      this.comments.deleteMany({ offerId: id }).exec(),
      this.favorites.deleteMany({ offerId: id }).exec(),
    ]);
    return true;
  }

  private async read(
    filter: FilterQuery<OfferEntity>,
    viewerId?: Types.ObjectId,
    limit?: number,
    favoritesOnly = false,
  ): Promise<OfferDocument[]> {
    const pipeline: PipelineStage[] = [{ $match: filter }, { $sort: { publicationDate: -1, _id: -1 } }];
    if (limit !== undefined) {
      pipeline.push({ $limit: limit });
    }

    if (viewerId) {
      pipeline.push(
        { $lookup: {
          from: FAVORITES_COLLECTION,
          let: { offerId: '$_id' },
          pipeline: [
            { $match: { userId: viewerId, $expr: { $eq: ['$offerId', '$$offerId'] } } },
            { $limit: 1 },
          ],
          as: 'favorite',
        } },
        { $set: { isFavorite: { $gt: [{ $size: '$favorite' }, 0] } } },
        { $unset: 'favorite' },
      );
      if (favoritesOnly) {
        pipeline.push({ $match: { isFavorite: true } });
      }
    } else {
      pipeline.push({ $set: { isFavorite: false } });
    }

    // Комментарии — источник рейтинга и счётчика, без отдельной записи в offers.
    pipeline.push(
      { $lookup: {
        from: COMMENTS_COLLECTION,
        let: { offerId: '$_id' },
        pipeline: [
          { $match: { $expr: { $eq: ['$offerId', '$$offerId'] } } },
          { $group: { _id: null, count: { $sum: 1 }, average: { $avg: '$rating' } } },
        ],
        as: 'commentStats',
      } },
      { $set: {
        commentsCount: { $ifNull: [{ $arrayElemAt: ['$commentStats.count', 0] }, 0] },
        rating: { $round: [{ $ifNull: [{ $arrayElemAt: ['$commentStats.average', 0] }, '$rating'] }, 1] },
      } },
      { $unset: 'commentStats' },
    );

    const offers = await this.model.aggregate<OfferEntity>(pipeline).exec();
    return offers.map((offer) => this.model.hydrate(offer));
  }
}
