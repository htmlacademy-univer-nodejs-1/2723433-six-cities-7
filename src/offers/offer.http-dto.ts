import { Expose, plainToInstance } from 'class-transformer';
import type { City, CityName, Location } from '../types/city.js';
import type { Amenity, Offer, OfferType } from '../types/offer.js';
import { PublicUserResponse } from '../users/user.response.js';
import type { OfferDocument } from './offer.model.js';
import type { UserDocument } from '../users/user.model.js';

export class OfferBody {
  @Expose() public title!: string;
  @Expose() public description!: string;
  @Expose() public publicationDate!: string;
  @Expose() public city!: CityName;
  @Expose() public previewImage!: string;
  @Expose() public images!: Offer['images'];
  @Expose() public isPremium!: boolean;
  @Expose({ groups: ['create'] }) public rating!: number;
  @Expose() public type!: OfferType;
  @Expose() public rooms!: number;
  @Expose() public guests!: number;
  @Expose() public price!: number;
  @Expose() public amenities!: Amenity[];
  @Expose() public location!: Location;
}

class OfferSummaryResponse {
  @Expose() public id!: string;
  @Expose() public title!: string;
  @Expose() public publicationDate!: Date;
  @Expose() public city!: City;
  @Expose() public previewImage!: string;
  @Expose() public isPremium!: boolean;
  @Expose() public isFavorite!: boolean;
  @Expose() public rating!: number;
  @Expose() public type!: OfferType;
  @Expose() public price!: number;
  @Expose() public commentsCount!: number;
}

class OfferDetailsResponse extends OfferSummaryResponse {
  @Expose() public description!: string;
  @Expose() public images!: Offer['images'];
  @Expose() public rooms!: number;
  @Expose() public guests!: number;
  @Expose() public amenities!: Amenity[];
  @Expose() public location!: Location;
  @Expose() public author!: PublicUserResponse;
}

export function offerSummaries(offers: OfferDocument[]): OfferSummaryResponse[] {
  return plainToInstance(OfferSummaryResponse, offers.map((offer) => offer.toObject({ virtuals: true })), {
    excludeExtraneousValues: true,
  });
}

export function offerDetails(offer: OfferDocument, author: UserDocument): OfferDetailsResponse {
  const publicAuthor = plainToInstance(PublicUserResponse, author.toObject({ virtuals: true }), {
    excludeExtraneousValues: true,
  });
  return plainToInstance(OfferDetailsResponse, { ...offer.toObject({ virtuals: true }), author: publicAuthor }, {
    excludeExtraneousValues: true,
  });
}
