import 'reflect-metadata';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Types } from 'mongoose';
import { Application } from '../dist/app/application.js';
import { CommentController } from '../dist/comments/comment.controller.js';
import { FavoriteController } from '../dist/favorites/favorite.controller.js';
import { OfferController } from '../dist/offers/offer.controller.js';
import { UserController } from '../dist/users/user.controller.js';
import { SessionAuth } from '../dist/shared/http/session-auth.js';
import { ExceptionFilter } from '../dist/shared/http/exception-filter.js';

test('Права доступа и CORS', async (t) => {
  const logger = { info() {}, warn() {}, error() {} };
  const database = { async connect() {}, async disconnect() {} };
  const token = 'a'.repeat(43);
  const user = { id: new Types.ObjectId().toHexString() };
  const sessions = { findUser: async (value) => value === token ? user : null };
  const auth = new SessionAuth(sessions);
  const offers = {
    find: async () => [],
    findById: async () => null,
    findStoredById: async () => ({ authorId: new Types.ObjectId() }),
  };
  const avatars = { middleware: () => ({ execute() { assert.fail('Unexpected upload'); } }) };
  const app = new Application(
    logger, { port: 0, avatarDirectory: 'avatars' }, database, new ExceptionFilter(logger),
    new OfferController(offers, {}, auth),
    new CommentController({}, {}, auth, offers),
    new FavoriteController({ findByUserId: async () => [] }, auth, offers),
    new UserController({}, sessions, auth, avatars),
  );
  await app.init();
  t.after(() => app.close());
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const request = async (method, path, headers = {}) => {
    const response = await fetch(base + path, { method, headers: { Origin: 'http://localhost:3000', ...headers } });
    await response.text();
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
    return response;
  };
  const id = new Types.ObjectId();
  const routes = [
    ['POST', '/offers'], ['PATCH', `/offers/${id}`], ['DELETE', `/offers/${id}`],
    ['POST', `/offers/${id}/comments`], ['GET', '/favorites'],
    ['PUT', `/favorites/${id}`], ['DELETE', `/favorites/${id}`],
    ['GET', '/users/login'], ['POST', '/users/logout'], ['POST', '/users/avatar'],
  ];
  for (const [method, path] of routes) {
    for (const headers of [{}, { Authorization: `Bearer ${'b'.repeat(43)}` }]) {
      assert.equal((await request(method, path, headers)).status, 401, `${method} ${path}`);
    }
  }
  const authorized = { Authorization: `Bearer ${token}` };
  assert.equal((await request('GET', '/offers')).status, 200);
  assert.equal((await request('GET', '/favorites', authorized)).status, 200);
  assert.equal((await request('POST', '/users/register', authorized)).status, 403);
  assert.equal((await request('DELETE', `/offers/${id}`, authorized)).status, 403);
  const preflight = await request('OPTIONS', `/offers/${id}`, {
    'Access-Control-Request-Method': 'PATCH',
    'Access-Control-Request-Headers': 'authorization,content-type',
  });
  assert.equal(preflight.status, 204);
  assert.match(preflight.headers.get('access-control-allow-methods'), /PATCH/);
  assert.match(preflight.headers.get('access-control-allow-headers'), /authorization/i);
});
