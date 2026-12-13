import type { ErrorRequestHandler } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { PinoLogger } from '../logger/pino.logger.js';
import { HttpError } from './http-error.js';

@injectable()
export class ExceptionFilter {
  constructor(@inject(PinoLogger) private readonly logger: PinoLogger) {}

  public readonly handle: ErrorRequestHandler = (error: unknown, request, response, next) => {
    const failure = this.toHttpError(error);
    const fields = {
      method: request.method,
      path: request.path,
      status: failure.status,
    };

    if (failure.status >= StatusCodes.INTERNAL_SERVER_ERROR) {
      this.logger.error({
        ...fields,
        error: error instanceof Error ? error.name : typeof error,
        stack: error instanceof Error ? error.stack?.split('\n').filter((line) => /^\s+at /.test(line)) : undefined,
      }, failure.message);
    } else {
      this.logger.warn(fields, failure.message);
    }

    if (response.headersSent) {
      next(error);
      return;
    }

    if (failure.status === StatusCodes.UNAUTHORIZED) {
      response.setHeader('WWW-Authenticate', 'Bearer');
    }
    response.status(failure.status).json({ message: failure.message });
  };

  private toHttpError(error: unknown): HttpError {
    if (error instanceof HttpError) {
      return error;
    }

    const parserType = (error as { type?: string } | null)?.type;
    switch (parserType) {
      case 'entity.parse.failed':
      case 'request.size.invalid':
      case 'request.aborted':
        return new HttpError(StatusCodes.BAD_REQUEST, 'Некорректное тело запроса.');
      case 'entity.too.large':
        return new HttpError(StatusCodes.REQUEST_TOO_LONG, 'Тело запроса превышает допустимый размер.');
      case 'encoding.unsupported':
      case 'charset.unsupported':
        return new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'Кодировка запроса не поддерживается.');
      default:
        return new HttpError(StatusCodes.INTERNAL_SERVER_ERROR, 'Внутренняя ошибка сервера.');
    }
  }
}
