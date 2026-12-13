import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { StatusCodes } from 'http-status-codes';
import multer from 'multer';
import { HttpError } from '../shared/http/http-error.js';
import type { Middleware } from '../shared/http/middleware.js';

export const AVATAR_DIRECTORY = resolve('uploads', 'avatars');
const parseUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1, fields: 4, fieldSize: 4096 },
}).single('avatar');

export const avatarUpload: Middleware = { execute(request, response, next) {
  if (!request.is('multipart/form-data')) {
    next(new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'Ожидается multipart/form-data.'));
    return;
  }

  parseUpload(request, response, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      next(new HttpError(StatusCodes.REQUEST_TOO_LONG, 'Размер аватара превышает 2 МБ.'));
      return;
    }
    next(new HttpError(StatusCodes.BAD_REQUEST, 'Некорректная форма регистрации.'));
  });
} };

export async function saveAvatar(file: Express.Multer.File): Promise<string> {
  const isJpeg = file.mimetype === 'image/jpeg' && file.buffer.subarray(0, 3).toString('hex') === 'ffd8ff';
  const isPng = file.mimetype === 'image/png' && file.buffer.subarray(0, 8).toString('hex') === '89504e470d0a1a0a';
  if (!isJpeg && !isPng) {
    throw new HttpError(StatusCodes.UNSUPPORTED_MEDIA_TYPE, 'Аватар должен быть изображением JPEG или PNG.');
  }

  const name = `${randomUUID()}.${isJpeg ? 'jpg' : 'png'}`;
  await mkdir(AVATAR_DIRECTORY, { recursive: true });
  await writeFile(join(AVATAR_DIRECTORY, name), file.buffer, { flag: 'wx' });
  return name;
}

export function removeAvatar(name: string): Promise<void> {
  return unlink(join(AVATAR_DIRECTORY, name));
}
