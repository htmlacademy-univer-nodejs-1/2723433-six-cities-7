import { plainToInstance, type ClassConstructor } from 'class-transformer';
import { validate, type ValidationError } from 'class-validator';
import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { HttpError } from './http-error.js';
import type { Middleware } from './middleware.js';

function invalidFields(errors: ValidationError[], parent = ''): string[] {
  return errors.flatMap(({ property, constraints, children = [] }) => {
    const path = parent ? `${parent}.${property}` : property;
    return [...(constraints ? [path] : []), ...invalidFields(children, path)];
  });
}

export class ValidateBody<T extends object> implements Middleware {
  constructor(private readonly dto: ClassConstructor<T>, private readonly groups?: string[]) {}

  public async execute(request: Request, _response: Response, next: NextFunction): Promise<void> {
    const body: unknown = request.body;
    if (!body || typeof body !== 'object' || Array.isArray(body) || !Object.keys(body).length) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Передайте непустой объект в теле запроса.');
    }

    const dto = plainToInstance(this.dto, body);
    const errors = await validate(dto, {
      groups: this.groups,
      whitelist: true,
      forbidNonWhitelisted: true,
      forbidUnknownValues: true,
    });
    if (errors.length || !Object.keys(dto).length) {
      const fields = invalidFields(errors).join(', ');
      throw new HttpError(StatusCodes.BAD_REQUEST, fields ? `Некорректные поля: ${fields}.` : 'Некорректное тело запроса.');
    }

    request.body = dto;
    next();
  }
}
