import 'reflect-metadata';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { promisify } from 'node:util';
import { MongoMemoryServer } from 'mongodb-memory-server-core';
import { createApplicationContainer } from '../dist/app/application.container.js';
import { Application } from '../dist/app/application.js';
import { Config } from '../dist/shared/config/config.js';
import { generateOffer } from '../dist/offers/generate-offer.js';
import { serializeOffer } from '../dist/offers/serialize-offer.js';

test('Импорт TSV и полный цикл REST API', async (t) => {
  const db = await MongoMemoryServer.create();
  const dir = await mkdtemp(join(tmpdir(), 'six-cities-'));
  const env = { ...process.env, PORT: '4000', DB_URI: db.getUri('test'), UPLOAD_DIRECTORY: dir };
  const container = createApplicationContainer(false);
  container.rebind(Config).toConstantValue({ port: 0, dbUri: env.DB_URI, avatarDirectory: join(dir, 'avatars') });
  const app = container.get(Application);
  t.after(async () => {
    await app.close();
    await db.stop();
    await rm(dir, { recursive: true, force: true });
  });
  await app.init();
  const base = 'http://127.0.0.1:' + app.server.address().port;
  const call = async (method, path, status, body, token) => {
    const headers = token ? { Authorization: 'Bearer ' + token } : {};
    if (body && !(body instanceof FormData)) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }
    const response = await fetch(base + path, { method, headers, body });
    const result = await response.text();
    assert.equal(response.status, status, method + ' ' + path + ' ' + result.slice(0, 200));
    return result && JSON.parse(result);
  };
  const source = JSON.parse(await readFile('mocks/mock-server-data.json', 'utf8')).offers;
  const sample = generateOffer(source);
  const file = join(dir, 'offers.tsv');
  const runImport = () => promisify(execFile)(process.execPath, ['dist/cli/cli.js', '--import', file], { env });
  await writeFile(file, serializeOffer({ ...sample, price: -1 }));
  await assert.rejects(runImport(), /price/);
  assert.deepEqual(await call('GET', '/offers', 200), []);
  await writeFile(file, serializeOffer(sample));
  await runImport();
  assert.equal((await call('GET', '/offers', 200)).length, 1);

  const register = async (email) => {
    const form = new FormData();
    const credentials = { email, password: 'secret123' };
    for (const [key, value] of Object.entries({ ...credentials, name: 'Alex', type: 'pro' })) {
      form.append(key, value);
    }
    const user = await call('POST', '/users/register', 201, form);
    assert.ok(!('passwordHash' in user));
    const { token } = await call('POST', '/users/login', 200, credentials);
    assert.equal((await call('GET', '/users/login', 200, null, token)).email, email);
    return token;
  };
  const owner = await register('owner@example.org');
  const guest = await register('guest2@example.org');
  const avatar = new FormData();
  avatar.append('avatar', new Blob([await readFile('markup/img/avatar-max.jpg')], { type: 'image/jpeg' }), 'avatar.jpg');
  const { avatarUrl } = await call('POST', '/users/avatar', 201, avatar, owner);
  assert.equal((await fetch(base + avatarUrl)).status, 200);
  const { author, isFavorite, ...fields } = sample;
  const offer = { ...fields, city: 'Paris', publicationDate: new Date(), isPremium: true };
  const { id } = await call('POST', '/offers', 201, offer, owner);
  const path = '/offers/' + id;
  await call('POST', '/offers', 400, { ...offer, previewImage: 'https://?' }, owner);
  await call('PATCH', path, 400, { images: [...offer.images.slice(1), 'https://['] }, owner);
  await call('PATCH', path, 200, { previewImage: 'https://example.org/photo.jpg?v=1' }, owner);
  assert.equal((await call('GET', '/offers/premium?city=Paris', 200))[0].id, id);
  await call('PATCH', path, 403, { price: 500 }, guest);
  await call('DELETE', path, 403, null, guest);
  assert.equal((await call('PATCH', path, 200, { price: 500 }, owner)).price, 500);
  await call('POST', path + '/comments', 201, { text: 'Great stay', rating: 4 }, guest);
  assert.equal((await call('GET', path + '/comments', 200))[0].text, 'Great stay');
  assert.equal((await call('GET', path, 200)).commentsCount, 1);
  await call('PUT', '/favorites/' + id, 204, null, guest);
  assert.equal((await call('GET', '/favorites', 200, null, guest))[0].id, id);
  await call('DELETE', '/favorites/' + id, 204, null, guest);
  assert.deepEqual(await call('GET', '/favorites', 200, null, guest), []);
  await call('DELETE', path, 204, null, owner);
  await call('GET', path, 404);
  await call('POST', '/users/logout', 204, null, owner);
  await call('GET', '/users/login', 401, null, owner);
});
