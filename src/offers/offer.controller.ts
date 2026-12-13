import { plainToInstance } from 'class-transformer';
import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { CITY_COORDINATES } from '../const.js';
import { Controller } from '../shared/http/controller.js';
import { HttpError } from '../shared/http/http-error.js';
import { parseOfferId } from '../shared/http/offer-id.js';
import { SessionAuth } from '../shared/http/session-auth.js';
import type { CityName } from '../types/city.js';
import { UserRepository } from '../users/user.service.js';
import { OfferBody, offerDetails, offerSummaries } from './offer.http-dto.js';
import type { OfferDocument } from './offer.model.js';
import { OfferRepository } from './offer.service.js';

@injectable()
export class OfferController extends Controller {
  constructor(
    @inject(OfferRepository) private readonly offers: OfferRepository,
    @inject(UserRepository) private readonly users: UserRepository,
    @inject(SessionAuth) private readonly auth: SessionAuth,
  ) {
    super('/offers');
    this.register({ method: 'get', path: '/', handler: this.list.bind(this) });
    this.register({ method: 'get', path: '/premium', handler: this.premium.bind(this) });
    this.register({ method: 'get', path: '/:offerId', handler: this.details.bind(this) });
    this.register({ method: 'post', path: '/', handler: this.create.bind(this) });
    this.register({ method: 'patch', path: '/:offerId', handler: this.update.bind(this) });
    this.register({ method: 'delete', path: '/:offerId', handler: this.delete.bind(this) });
  }

  private async list(request: Request, response: Response): Promise<void> {
    const viewer = await this.auth.optionalUser(request);
    const query = request.query.limit;
    const limit = query === undefined ? undefined : Number(query);
    if (query !== undefined && (typeof query !== 'string' || !/^\d+$/.test(query) ||
      limit === undefined || !Number.isSafeInteger(limit) || limit < 1)) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Параметр limit должен быть положительным целым числом.');
    }

    this.ok(response, offerSummaries(await this.offers.find(limit, viewer?._id)));
  }

  private async premium(request: Request, response: Response): Promise<void> {
    const viewer = await this.auth.optionalUser(request);
    const city = request.query.city;
    if (typeof city !== 'string' || !Object.hasOwn(CITY_COORDINATES, city)) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Укажите один из шести городов.');
    }

    this.ok(response, offerSummaries(await this.offers.findPremium(city as CityName, viewer?._id)));
  }

  private async details(request: Request, response: Response): Promise<void> {
    const viewer = await this.auth.optionalUser(request);
    const offer = await this.findOffer(request.params.offerId, viewer?._id);
    this.ok(response, await this.detailsResponse(offer));
  }

  private async create(request: Request, response: Response): Promise<void> {
    const user = await this.auth.requireUser(request);
    const { city, publicationDate, ...fields } = plainToInstance(OfferBody, request.body as object, {
      excludeExtraneousValues: true, exposeUnsetFields: false, groups: ['create'],
    });
    const offer = await this.offers.create({
      ...fields,
      city: { name: city, location: CITY_COORDINATES[city] },
      publicationDate: new Date(publicationDate),
      authorId: user._id,
    });
    this.created(response, offerDetails(offer, user));
  }

  private async update(request: Request, response: Response): Promise<void> {
    const user = await this.auth.requireUser(request);
    const offer = await this.findOffer(request.params.offerId);
    this.checkOwner(offer, user.id);
    const { city, publicationDate, ...fields } = plainToInstance(OfferBody, request.body as object, {
      excludeExtraneousValues: true, exposeUnsetFields: false,
    });
    const updated = await this.offers.update(offer._id, user._id, {
      ...fields,
      ...(city === undefined ? {} : { city: { name: city, location: CITY_COORDINATES[city] } }),
      ...(publicationDate === undefined ? {} : { publicationDate: new Date(publicationDate) }),
    });

    if (!updated) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено.');
    }
    this.ok(response, offerDetails(updated, user));
  }

  private async delete(request: Request, response: Response): Promise<void> {
    const user = await this.auth.requireUser(request);
    const offer = await this.findOffer(request.params.offerId);
    this.checkOwner(offer, user.id);
    if (!await this.offers.delete(offer._id, user._id)) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено.');
    }
    this.noContent(response);
  }

  private async findOffer(value: string, viewerId?: OfferDocument['authorId']): Promise<OfferDocument> {
    const offer = await this.offers.findById(parseOfferId(value).toHexString(), viewerId);
    if (!offer) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено.');
    }
    return offer;
  }

  private checkOwner(offer: OfferDocument, userId: string): void {
    if (!offer.authorId.equals(userId)) {
      throw new HttpError(StatusCodes.FORBIDDEN, 'Операция доступна только автору предложения.');
    }
  }

  private async detailsResponse(offer: OfferDocument) {
    const author = await this.users.findById(offer.authorId.toHexString());
    if (!author) {
      throw new Error('Автор сохранённого предложения не найден.');
    }
    return offerDetails(offer, author);
  }
}
