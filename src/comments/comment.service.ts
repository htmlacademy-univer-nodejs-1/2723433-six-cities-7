import { inject, injectable } from 'inversify';
import type { Types } from 'mongoose';
import { OfferModel, type createOfferModel } from '../offers/offer.model.js';
import type { CreateCommentDto } from './comment.dto.js';
import { CommentModel, type CommentDocument, type createCommentModel } from './comment.model.js';

export const CommentRepository = Symbol('CommentRepository');

export interface CommentRepository {
  findByOfferId(offerId: Types.ObjectId): Promise<CommentDocument[] | null>;
  create(dto: CreateCommentDto): Promise<CommentDocument | null>;
}

@injectable()
export class CommentService implements CommentRepository {
  constructor(
    @inject(CommentModel) private readonly comments: ReturnType<typeof createCommentModel>,
    @inject(OfferModel) private readonly offers: ReturnType<typeof createOfferModel>,
  ) {}

  public async findByOfferId(offerId: Types.ObjectId) {
    if (!await this.offers.exists({ _id: offerId })) {
      return null;
    }

    return this.comments.find({ offerId }).sort({ createdAt: -1, _id: -1 }).limit(50).exec();
  }

  public async create(dto: CreateCommentDto) {
    if (!await this.offers.exists({ _id: dto.offerId })) {
      return null;
    }

    const comment = await this.comments.create(dto);
    // На MongoDB без replica set удаление предложения может идти одновременно с записью.
    if (!await this.offers.exists({ _id: dto.offerId })) {
      await comment.deleteOne();
      return null;
    }

    return comment;
  }
}
