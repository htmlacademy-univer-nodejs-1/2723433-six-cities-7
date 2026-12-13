import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { HttpError } from './http-error.js';
import type { Middleware } from './middleware.js';

export class ValidateObjectId implements Middleware {
  constructor(private readonly parameter: string) {}

  public execute(request: Request, _response: Response, next: NextFunction): void {
    if (!/^[a-f\d]{24}$/i.test(request.params[this.parameter])) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Некорректный идентификатор ресурса.');
    }
    next();
  }
}

export const validateOfferId = new ValidateObjectId('offerId');
