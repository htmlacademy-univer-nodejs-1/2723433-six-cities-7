import type { ReadStream } from 'node:fs';
import { open } from 'node:fs/promises';
import { createInterface } from 'node:readline';
import { plainToInstance } from 'class-transformer';
import { isISO8601, validateSync } from 'class-validator';
import { OfferBody } from '../../offers/offer.request.js';
import { RegisterBody } from '../../users/user.request.js';
import chalk from 'chalk';
import { inject, injectable } from 'inversify';
import { CITY_COORDINATES } from '../../const.js';
import { OfferRepository } from '../../offers/offer.service.js';
import { MongoDatabase } from '../../shared/database/mongo-database.js';
import { UserRepository } from '../../users/user.service.js';

import type {
  Amenity,
  CityName,
  MockOffer,
  OfferType,
  UserType
} from '../../types/index.js';

const parseBoolean = (value: string): boolean => {
  if (value === 'true') {
    return true;
  }

  if (value === 'false') {
    return false;
  }

  throw new Error(`Некорректное логическое значение: ${value}`);
};

const parseNumber = (value: string): number => {
  const result = Number(value);

  if (!value.trim() || !Number.isFinite(result)) {
    throw new Error(`Некорректное числовое значение: ${value}`);
  }

  return result;
};

const parseOffer = (line: string): MockOffer => {
  const columns = line.split('\t');

  if (columns.length !== 21) {
    throw new Error(
      `ожидалось 21 поле, получено ${columns.length}`
    );
  }

  const [
    title,
    description,
    publicationDate,
    city,
    previewImage,
    images,
    isPremium,
    isFavorite,
    rating,
    type,
    rooms,
    guests,
    price,
    amenities,
    authorName,
    authorEmail,
    authorAvatar,
    authorPassword,
    authorType,
    latitude,
    longitude
  ] = columns;

  const imageList = images.split(',');
  const amenityList = amenities.split(',') as Amenity[];

  if (imageList.length !== 6) {
    throw new Error('Должно быть ровно 6 изображений');
  }

  const cityName = city as CityName;
  if (!Object.hasOwn(CITY_COORDINATES, cityName)) {
    throw new Error(`Неизвестный город: ${city}`);
  }

  const date = new Date(publicationDate);

  if (!isISO8601(publicationDate, { strict: true }) || Number.isNaN(date.getTime())) {
    throw new Error('Некорректная дата');
  }

  return {
    title,
    description,
    publicationDate: date,
    city: {
      name: cityName,
      location: CITY_COORDINATES[cityName]
    },
    previewImage,
    images: imageList as MockOffer['images'],
    isPremium: parseBoolean(isPremium),
    isFavorite: parseBoolean(isFavorite),
    rating: parseNumber(rating),
    type: type as OfferType,
    rooms: parseNumber(rooms),
    guests: parseNumber(guests),
    price: parseNumber(price),
    amenities: amenityList,
    author: {
      name: authorName,
      email: authorEmail,
      avatarUrl: authorAvatar || undefined,
      password: authorPassword,
      type: authorType as UserType
    },
    location: {
      latitude: parseNumber(latitude),
      longitude: parseNumber(longitude)
    }
  };
};

@injectable()
export class ImportCommand {
  constructor(
    @inject(MongoDatabase) private readonly database: MongoDatabase,
    @inject(UserRepository) private readonly users: UserRepository,
    @inject(OfferRepository) private readonly offers: OfferRepository,
  ) {}

  public async execute(filePath: string, uri: string): Promise<void> {
    const file = await open(filePath, 'r');

    try {
      await this.database.connect(uri);
      const importedCount = await this.importLines(file.createReadStream({ encoding: 'utf8' }));
      console.log(chalk.bold.green(`Импортировано предложений: ${importedCount}`));
    } finally {
      await Promise.all([file.close(), this.database.disconnect()]);
    }
  }

  private async importLines(fileStream: ReadStream): Promise<number> {
    const lineReader = createInterface({ input: fileStream, crlfDelay: Infinity });
    let lineNumber = 0;
    let importedCount = 0;

    try {
      for await (const line of lineReader) {
        lineNumber += 1;
        if (!line.trim()) {
          continue;
        }

        const { author, ...offer } = parseOffer(line);
        const errors = [
          ...validateSync(plainToInstance(RegisterBody, author)),
          ...validateSync(plainToInstance(OfferBody, {
            ...offer, city: offer.city.name, publicationDate: offer.publicationDate.toISOString(),
          }), { groups: ['create'] }),
        ];
        if (errors.length) {
          throw new Error(`Некорректные поля: ${errors.map(({ property }) => property).join(', ')}`);
        }
        const user = await this.users.findOrCreate(author);
        await this.offers.create({ ...offer, authorId: user._id });
        importedCount += 1;
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Ошибка импорта на строке ${lineNumber}. Сохранено предложений: ${importedCount}. ${message}`, { cause: error });
    } finally {
      lineReader.close();
      fileStream.destroy();
    }

    return importedCount;
  }
}
