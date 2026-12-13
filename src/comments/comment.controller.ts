import { Expose, plainToInstance, Type } from 'class-transformer';
import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Types } from 'mongoose';
import { OfferRepository } from '../offers/offer.service.js';
import { Controller } from '../shared/http/controller.js';
import { HttpError } from '../shared/http/http-error.js';
import { LoadDocument } from '../shared/http/load-document.js';
import { validateOfferId } from '../shared/http/validate-object-id.js';
import { SessionAuth } from '../shared/http/session-auth.js';
import { ValidateBody } from '../shared/http/validate-body.js';
import type { UserDocument } from '../users/user.model.js';
import { PublicUserResponse } from '../users/user.response.js';
import { UserRepository } from '../users/user.service.js';
import type { CommentDocument } from './comment.model.js';
import { CommentBody } from './comment.request.js';
import { CommentRepository } from './comment.service.js';

class CommentResponse {
  @Expose() public id!: string;
  @Expose() public text!: string;
  @Expose() public rating!: number;
  @Expose() public offerId!: string;
  @Expose() public publicationDate!: Date;
  @Expose() @Type(() => PublicUserResponse) public author!: PublicUserResponse;
}

@injectable()
export class CommentController extends Controller {
  constructor(
    @inject(CommentRepository) private readonly comments: CommentRepository,
    @inject(UserRepository) private readonly users: UserRepository,
    @inject(SessionAuth) private readonly auth: SessionAuth,
    @inject(OfferRepository) offers: OfferRepository,
  ) {
    super('/offers');
    const path = '/:offerId/comments';
    const offer = new LoadDocument('offerId', offers.findStoredById.bind(offers), 'Предложение не найдено.');
    this.register({ method: 'get', path, middleware: [validateOfferId, offer], handler: this.index.bind(this) });
    this.register({ method: 'post', path, middleware: [...this.auth.protect(validateOfferId, new ValidateBody(CommentBody)), offer], handler: this.create.bind(this) });
  }

  private async index(request: Request, response: Response): Promise<void> {
    await this.auth.optionalUser(request);
    const comments = await this.comments.findByOfferId(new Types.ObjectId(request.params.offerId));
    const authors = await this.users.findByIds(comments.map(({ authorId }) => authorId));
    const authorsById = new Map(authors.map((author) => [author.id, author]));
    this.ok(response, comments.map((comment) => this.serialize(comment, authorsById.get(comment.authorId.toHexString()))));
  }

  private async create(request: Request, response: Response): Promise<void> {
    const { user: author } = this.auth.current(request);
    const dto = request.body as CommentBody;
    const comment = await this.comments.create({
      ...dto, authorId: author._id, offerId: new Types.ObjectId(request.params.offerId),
    });
    if (!comment) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено.');
    }

    this.created(response, this.serialize(comment, author));
  }

  private serialize(comment: CommentDocument, author: UserDocument | undefined): CommentResponse {
    if (!author) {
      throw new Error('Автор сохранённого комментария не найден.');
    }

    return plainToInstance(CommentResponse, {
      ...comment.toObject({ virtuals: true }),
      offerId: comment.offerId.toHexString(),
      author: author.toObject({ virtuals: true }),
    }, { excludeExtraneousValues: true });
  }
}
