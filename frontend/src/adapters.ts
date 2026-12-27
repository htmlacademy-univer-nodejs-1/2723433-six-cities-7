import { BACKEND_URL } from './api';
import type { Comment, NewOffer, Offer, User } from './types/types';

export type ApiUser = Omit<User, 'isPro'> & { type: 'regular' | 'pro' };
export type ApiComment = Pick<Comment, 'id' | 'rating'> & {
  text: string;
  publicationDate: string;
  author: ApiUser;
};
export type ApiOffer = Omit<Offer, 'host' | 'bedrooms' | 'maxAdults' | 'goods' | 'description' | 'images'> & {
  author?: ApiUser;
  rooms?: number;
  guests?: number;
  amenities?: string[];
  description?: string;
  images?: string[];
};

function imageUrl(path: string): string {
  try {
    const url = new URL(path, BACKEND_URL);
    if (path && ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password) {
      return url.href;
    }
  } catch {
    // Older records can contain malformed image references.
  }
  return '/img/apartment-01.jpg';
}

export const readUser = ({ type, avatarUrl, ...user }: ApiUser): User => ({
  ...user, avatarUrl: imageUrl(avatarUrl), isPro: type === 'pro',
});

export const readComment = ({ id, text, rating, publicationDate, author }: ApiComment): Comment => ({
  id, rating, comment: text, date: publicationDate, user: readUser(author),
});

export const readOffer = (offer: ApiOffer): Offer => ({
  ...offer,
  previewImage: imageUrl(offer.previewImage),
  images: offer.images?.map(imageUrl) ?? [],
  bedrooms: offer.rooms ?? 0,
  maxAdults: offer.guests ?? 0,
  goods: offer.amenities ?? [],
  description: offer.description ?? '',
  host: offer.author ? readUser(offer.author) : undefined,
});

export const writeOffer = (offer: NewOffer) => ({
  title: offer.title,
  description: offer.description,
  city: offer.city.name,
  previewImage: offer.previewImage,
  images: offer.images,
  isPremium: offer.isPremium,
  type: offer.type,
  rooms: offer.bedrooms,
  guests: offer.maxAdults,
  price: offer.price,
  amenities: offer.goods,
  location: offer.location,
});
