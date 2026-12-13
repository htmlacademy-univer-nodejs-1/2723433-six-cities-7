import type { Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { CITY_COORDINATES } from '../const.js';
import { Controller } from '../shared/http/controller.js';
import { HttpError } from '../shared/http/http-error.js';
import { LoadDocument } from '../shared/http/load-document.js';
import { validateOfferId } from '../shared/http/validate-object-id.js';
import { SessionAuth } from '../shared/http/session-auth.js';
import type { CityName } from '../types/city.js';
import { UserRepository } from '../users/user.service.js';
import { offerDetails, offerSummaries } from './offer.http-dto.js';
import { OfferBody } from './offer.request.js';
import { ValidateBody } from '../shared/http/validate-body.js';
import type { OfferDocument } from './offer.model.js';
import { OfferRepository } from './offer.service.js';

@injectable()
export class OfferController extends Controller {
  private readonly storedOffer: LoadDocument<OfferDocument>;
  private readonly detailedOffer: LoadDocument<OfferDocument>;

  constructor(
    @inject(OfferRepository) private readonly offers: OfferRepository,
    @inject(UserRepository) private readonly users: UserRepository,
    @inject(SessionAuth) private readonly auth: SessionAuth,
  ) {
    super('/offers');
    this.storedOffer = new LoadDocument('offerId', this.offers.findStoredById.bind(this.offers), 'Предложение не найдено.');
    this.detailedOffer = new LoadDocument('offerId', async (id, request) => {
      const viewer = await this.auth.viewer(request);
      return this.offers.findById(id, viewer?._id);
    }, 'Предложение не найдено.');
    this.register({ method: 'get', path: '/', handler: this.index.bind(this) });
    this.register({ method: 'get', path: '/premium', handler: this.premium.bind(this) });
    this.register({ method: 'get', path: '/:offerId', middleware: [validateOfferId, this.detailedOffer], handler: this.show.bind(this) });
    this.register({ method: 'post', path: '/', middleware: [new ValidateBody(OfferBody, ['create'])], handler: this.create.bind(this) });
    this.register({ method: 'patch', path: '/:offerId', middleware: [validateOfferId, new ValidateBody(OfferBody, ['update']), this.storedOffer], handler: this.update.bind(this) });
    this.register({ method: 'delete', path: '/:offerId', middleware: [validateOfferId, this.storedOffer], handler: this.delete.bind(this) });
  }

  private async index(request: Request, response: Response): Promise<void> {
    const viewer = await this.auth.viewer(request);
    const query = request.query.limit;
    const limit = query === undefined ? undefined : Number(query);
    if (query !== undefined && (typeof query !== 'string' || !/^\d+$/.test(query) ||
      limit === undefined || !Number.isSafeInteger(limit) || limit < 1)) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Параметр limit должен быть положительным целым числом.');
    }

    this.ok(response, offerSummaries(await this.offers.find(limit, viewer?._id)));
  }

  private async premium(request: Request, response: Response): Promise<void> {
    const viewer = await this.auth.viewer(request);
    const city = request.query.city;
    if (typeof city !== 'string' || !Object.hasOwn(CITY_COORDINATES, city)) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Укажите один из шести городов.');
    }

    this.ok(response, offerSummaries(await this.offers.findPremium(city as CityName, viewer?._id)));
  }

  private async show(_request: Request, response: Response): Promise<void> {
    this.ok(response, await this.detailsResponse(this.detailedOffer.document(response)));
  }

  private async create(request: Request, response: Response): Promise<void> {
    const user = await this.auth.currentUser(request);
    const { city, publicationDate, ...fields } = request.body as OfferBody;
    const offer = await this.offers.create({
      ...fields,
      city: { name: city, location: CITY_COORDINATES[city] },
      publicationDate: new Date(publicationDate),
      authorId: user._id,
    });
    this.created(response, offerDetails(offer, user));
  }

  private async update(request: Request, response: Response): Promise<void> {
    const user = await this.auth.optionalUser(request);
    const offer = this.storedOffer.document(response);
    if (user) {
      this.checkOwner(offer, user.id);
    }
    const viewer = user ?? await this.auth.viewer(request);
    const { city, publicationDate, ...fields } = request.body as OfferBody;
    const updated = await this.offers.update(offer._id, offer.authorId, {
      ...fields,
      ...(city === undefined ? {} : { city: { name: city, location: CITY_COORDINATES[city] } }),
      ...(publicationDate === undefined ? {} : { publicationDate: new Date(publicationDate) }),
    }, viewer?._id);

    if (!updated) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено.');
    }
    this.ok(response, await this.detailsResponse(updated));
  }

  private async delete(request: Request, response: Response): Promise<void> {
    const user = await this.auth.optionalUser(request);
    const offer = this.storedOffer.document(response);
    if (user) {
      this.checkOwner(offer, user.id);
    }
    if (!await this.offers.delete(offer._id, offer.authorId)) {
      throw new HttpError(StatusCodes.NOT_FOUND, 'Предложение не найдено.');
    }
    this.noContent(response);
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
