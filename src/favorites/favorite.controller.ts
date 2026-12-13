import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { Types } from 'mongoose';
import { offerSummaries } from '../offers/offer.http-dto.js';
import { Controller } from '../shared/http/controller.js';
import { HttpError } from '../shared/http/http-error.js';
import { validateOfferId } from '../shared/http/offer-id.js';
import { SessionAuth } from '../shared/http/session-auth.js';
import { FavoriteService } from './favorite.service.js';

@injectable()
export class FavoriteController extends Controller {
  constructor(
    @inject(FavoriteService) private readonly favorites: FavoriteService,
    @inject(SessionAuth) private readonly auth: SessionAuth,
  ) {
    super('/favorites');
    this.register({ method: 'get', path: '/', handler: this.index.bind(this) });
    this.register({ method: 'put', path: '/:offerId', middleware: [validateOfferId], handler: this.create.bind(this) });
    this.register({ method: 'delete', path: '/:offerId', middleware: [validateOfferId], handler: this.delete.bind(this) });
  }

  private async index(request: Request, response: Response): Promise<void> {
    const user = await this.auth.currentUser(request);
    this.ok(response, offerSummaries(await this.favorites.findByUserId(user._id)));
  }

  private async create(request: Request, response: Response): Promise<void> {
    const user = await this.auth.currentUser(request);
    const offerId = new Types.ObjectId(request.params.offerId);
    if (!await this.favorites.add({ userId: user._id, offerId })) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено.');
    }
    this.noContent(response);
  }

  private async delete(request: Request, response: Response): Promise<void> {
    const user = await this.auth.currentUser(request);
    const offerId = new Types.ObjectId(request.params.offerId);
    if (!await this.favorites.remove(user._id, offerId)) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено.');
    }
    this.noContent(response);
  }
}
