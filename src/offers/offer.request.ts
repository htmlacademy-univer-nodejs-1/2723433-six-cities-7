import { Type } from 'class-transformer';
import {
  ArrayMaxSize, ArrayMinSize, ArrayUnique, IsArray, IsBoolean, IsDefined, IsIn,
  IsInt, IsISO8601, IsNumber, IsObject, IsString, Length, Matches, Max, Min, ValidateBy, ValidateIf, ValidateNested,
} from 'class-validator';
import { CITY_COORDINATES } from '../const.js';
import type { CityName, Location } from '../types/city.js';
import type { Amenity, Offer, OfferType } from '../types/offer.js';

const AMENITIES: Amenity[] = [
  'Breakfast', 'Air conditioning', 'Laptop friendly workspace', 'Baby seat', 'Washer', 'Towels', 'Fridge',
];
const TYPES: OfferType[] = ['apartment', 'house', 'room', 'hotel'];
const RATINGS = Array.from({ length: 41 }, (_, index) => (index + 10) / 10);
const PATCH = { groups: ['update'] };
const BOTH = { always: true };
const present = (_dto: object, value: unknown) => value !== undefined;
const imageReference = {
  name: 'imageReference',
  validator: {
    validate(value: unknown): boolean {
      if (typeof value !== 'string' || /[\s\\]/.test(value)) {
        return false;
      }
      const absolute = /^https?:\/\/[^/?#]/i.test(value);
      const relative = /^\/?[^/:?#][^:]*/.test(value) && !value.includes(':');
      if (!absolute && !relative) {
        return false;
      }
      try {
        const url = new URL(value, 'http://localhost');
        return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password;
      } catch {
        return false;
      }
    },
  },
};

class LocationBody implements Location {
  @IsNumber({}, BOTH)
  @Min(-90, BOTH)
  @Max(90, BOTH)
  public latitude!: number;

  @IsNumber({}, BOTH)
  @Min(-180, BOTH)
  @Max(180, BOTH)
  public longitude!: number;
}

export class OfferBody {
  @ValidateIf(present, PATCH)
  @IsString(BOTH)
  @Length(10, 100, BOTH)
  public title!: string;

  @ValidateIf(present, PATCH)
  @IsString(BOTH)
  @Length(20, 1024, BOTH)
  public description!: string;

  @ValidateIf(present, PATCH)
  @IsISO8601({ strict: true, strictSeparator: true }, BOTH)
  @Matches(/T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i, BOTH)
  public publicationDate!: string;

  @ValidateIf(present, PATCH)
  @IsIn(Object.keys(CITY_COORDINATES), BOTH)
  public city!: CityName;

  @ValidateIf(present, PATCH)
  @IsString(BOTH)
  @ValidateBy(imageReference, BOTH)
  public previewImage!: string;

  @ValidateIf(present, PATCH)
  @IsArray(BOTH)
  @ArrayMinSize(6, BOTH)
  @ArrayMaxSize(6, BOTH)
  @IsString({ ...BOTH, each: true })
  @ValidateBy(imageReference, { ...BOTH, each: true })
  public images!: Offer['images'];

  @ValidateIf(present, PATCH)
  @IsBoolean(BOTH)
  public isPremium!: boolean;

  @IsIn(RATINGS, { groups: ['create'] })
  public rating!: number;

  @ValidateIf(present, PATCH)
  @IsIn(TYPES, BOTH)
  public type!: OfferType;

  @ValidateIf(present, PATCH)
  @IsInt(BOTH)
  @Min(1, BOTH)
  @Max(8, BOTH)
  public rooms!: number;

  @ValidateIf(present, PATCH)
  @IsInt(BOTH)
  @Min(1, BOTH)
  @Max(10, BOTH)
  public guests!: number;

  @ValidateIf(present, PATCH)
  @IsInt(BOTH)
  @Min(100, BOTH)
  @Max(100000, BOTH)
  public price!: number;

  @ValidateIf(present, PATCH)
  @IsArray(BOTH)
  @ArrayMinSize(1, BOTH)
  @ArrayUnique(BOTH)
  @IsIn(AMENITIES, { ...BOTH, each: true })
  public amenities!: Amenity[];

  @ValidateIf(present, PATCH)
  @IsDefined(BOTH)
  @IsObject(BOTH)
  @ValidateNested(BOTH)
  @Type(() => LocationBody)
  public location!: Location;
}
