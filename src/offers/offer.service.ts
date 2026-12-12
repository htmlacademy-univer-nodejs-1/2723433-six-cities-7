import { inject, injectable } from 'inversify';
import { OfferModel, type createOfferModel, type NewOffer, type OfferDocument } from './offer.model.js';

type Model = ReturnType<typeof createOfferModel>;
export const OfferRepository = Symbol('OfferRepository');

export interface OfferRepository {
  findById(id: string): Promise<OfferDocument | null>;
  create(offer: NewOffer): Promise<OfferDocument>;
}

@injectable()
export class OfferService implements OfferRepository {
  constructor(@inject(OfferModel) private readonly model: Model) {}

  public findById(id: string) {
    return this.model.findById(id).exec();
  }

  public create(offer: NewOffer) {
    return this.model.create(offer);
  }
}
