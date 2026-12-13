import { StatusCodes } from 'http-status-codes';
import { Types } from 'mongoose';
import { HttpError } from './http-error.js';

export function parseOfferId(value: string): Types.ObjectId {
  if (!/^[a-f\d]{24}$/i.test(value)) {
    throw new HttpError(StatusCodes.BAD_REQUEST, 'Некорректный идентификатор предложения.');
  }
  return new Types.ObjectId(value);
}
