import { Router, type RequestHandler, type Response } from 'express';
import asyncHandler from 'express-async-handler';
import { StatusCodes } from 'http-status-codes';

export interface Route {
  method: 'get' | 'post' | 'patch' | 'put' | 'delete';
  path: string;
  handler: RequestHandler;
  middleware?: RequestHandler[];
}

export interface HttpController {
  readonly path: string;
  readonly router: Router;
}

export abstract class Controller implements HttpController {
  public readonly router = Router();

  constructor(public readonly path: string) {}

  protected register({ method, path, handler, middleware = [] }: Route): void {
    this.router[method](path, ...middleware, asyncHandler(handler));
  }

  protected ok(response: Response, body: unknown): void {
    response.status(StatusCodes.OK).json(body);
  }

  protected created(response: Response, body: unknown): void {
    response.status(StatusCodes.CREATED).json(body);
  }

  protected noContent(response: Response): void {
    response.status(StatusCodes.NO_CONTENT).end();
  }
}
