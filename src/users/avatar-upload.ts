import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { NextFunction, Request, Response } from 'express';
import { StatusCodes } from 'http-status-codes';
import { inject, injectable } from 'inversify';
import { extension } from 'mime-types';
import multer from 'multer';
import { nanoid } from 'nanoid';
import { Config } from '../shared/config/config.js';
import { HttpError } from '../shared/http/http-error.js';
import type { Middleware } from '../shared/http/middleware.js';

const parseUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 4, fieldSize: 4096 },
}).single('avatar');

@injectable()
export class AvatarUpload {
  constructor(@inject(Config) private readonly config: Config) {}

  public middleware(required: boolean): Middleware {
    return { execute: (request, response, next) => this.parse(request, response, next, required) };
  }

  public async save(file: Express.Multer.File): Promise<string> {
    await mkdir(this.config.avatarDirectory, { recursive: true });
    await writeFile(join(this.config.avatarDirectory, file.filename), file.buffer, { flag: 'wx' });
    return `/avatars/${file.filename}`;
  }

  public remove(file: Express.Multer.File): Promise<void> {
    return unlink(join(this.config.avatarDirectory, file.filename));
  }

  private async parse(request: Request, response: Response, next: NextFunction, required: boolean): Promise<void> {
    if (!request.is('multipart/form-data')) {
      throw new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'Ожидается multipart/form-data.');
    }

    try {
      await new Promise<void>((resolve, reject) => {
        parseUpload(request, response, (error: unknown) => error ? reject(error) : resolve());
      });
    } catch (error) {
      if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
        throw new HttpError(StatusCodes.REQUEST_TOO_LONG, 'Размер аватара превышает 2 МБ.');
      }
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Некорректная форма загрузки.');
    }

    const file = request.file;
    if (file) {
      const isJpeg = file.mimetype === 'image/jpeg' && file.buffer.subarray(0, 3).toString('hex') === 'ffd8ff';
      const isPng = file.mimetype === 'image/png' && file.buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
      const suffix = extension(file.mimetype);
      if ((!isJpeg && !isPng) || !suffix) {
        throw new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'Аватар должен быть изображением JPEG или PNG.');
      }
      file.filename = `${nanoid()}.${suffix}`;
    } else if (required) {
      throw new HttpError(StatusCodes.BAD_REQUEST, 'Передайте файл в поле avatar.');
    }

    next();
  }
}
