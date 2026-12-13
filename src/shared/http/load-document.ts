import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { HttpError } from './http-error.js';
import type { Middleware } from './middleware.js';

export class LoadDocument<Document extends object> implements Middleware {
  private readonly documents = new WeakMap<Response, Document>();

  constructor(
    private readonly parameter: string,
    private readonly load: (id: string, request: Request) => Promise<Document | null>,
    private readonly notFoundMessage: string,
  ) {}

  public async execute(request: Request, response: Response, next: NextFunction): Promise<void> {
    const document = await this.load(request.params[this.parameter], request);
    if (!document) {
      throw new HttpError(StatusCodes.NOT_FOUND, this.notFoundMessage);
    }

    this.documents.set(response, document);
    next();
  }

  public document(response: Response): Document {
    const document = this.documents.get(response);
    if (!document) {
      throw new Error('Middleware загрузки документа не выполнена.');
    }
    return document;
  }
}
