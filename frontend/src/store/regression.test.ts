import axios from 'axios';
import { createMemoryHistory } from 'history';
import { configureStore } from '@reduxjs/toolkit';
import { readOffer, ApiOffer } from '../adapters';
import { AuthorizationStatus, StoreSlice } from '../const';
import type { Offer, Comment } from '../types/types';
import { Token } from '../utils';
import { fetchComments, fetchFavoriteOffers, fetchOffer, loginUser, logoutUser, postFavorite } from './action';
import { rootReducer } from './root-reducer';
import { siteData } from './site-data/site-data';

const aliceOffer = { id: 'A', isFavorite: true } as Offer;
const otherOffer = { id: 'B' } as Offer;
const reduce = siteData.reducer;

test('a malformed legacy preview does not break the list', () => {
  const offers = ['https://?', '/img/room.jpg'].map((previewImage) => readOffer({ previewImage } as ApiOffer));
  expect(offers[0].previewImage).toBe('/img/apartment-01.jpg');
  expect(offers[1].previewImage).toMatch(/\/img\/room.jpg$/);
});

test('late offer and comment responses cannot replace the current listing', () => {
  let state = reduce(undefined, fetchOffer.pending('a', 'A'));
  state = reduce(state, fetchComments.pending('ca', 'A'));
  state = reduce(state, fetchOffer.pending('b', 'B'));
  state = reduce(state, fetchComments.pending('cb', 'B'));
  state = reduce(state, fetchOffer.fulfilled(otherOffer, 'b', 'B'));
  state = reduce(state, fetchComments.fulfilled([{ id: '2' } as Comment], 'cb', 'B'));
  state = reduce(state, fetchOffer.fulfilled(aliceOffer, 'a', 'A'));
  state = reduce(state, fetchComments.fulfilled([], 'ca', 'A'));
  expect(state.offer?.id).toBe('B');
  expect(state.comments[0].id).toBe('2');
});

test('favorites and pending changes cannot cross sessions', () => {
  const change = { id: 'A', status: 1 as const };
  let state = reduce(undefined, fetchFavoriteOffers.pending('alice', undefined));
  state = reduce(state, fetchFavoriteOffers.fulfilled([aliceOffer], 'alice', undefined));
  expect(state.favoriteOffers).toHaveLength(1);
  state = reduce(state, postFavorite.pending('old', change));
  state = reduce(state, logoutUser.fulfilled(undefined, 'logout', undefined));
  expect(state.favoriteOffers).toEqual([]);
  state = reduce(state, loginUser.pending('login', { email: 'bob@example.org', password: 'secret' }));
  state = reduce(state, fetchFavoriteOffers.pending('bob', undefined));
  state = reduce(state, fetchFavoriteOffers.rejected(new Error(), 'bob', undefined));
  state = reduce(state, postFavorite.fulfilled(aliceOffer, 'old', change));
  expect(state.favoriteOffers).toEqual([]);
});

function setup() {
  const api = axios.create();
  const history = createMemoryHistory();
  const store = configureStore({
    reducer: rootReducer,
    middleware: (defaults) => defaults({ thunk: { extraArgument: { api, history } } }),
  });
  return { store, api, history };
}

test('a late 404 does not redirect after leaving the listing', async () => {
  const { store, api, history } = setup();
  jest.spyOn(api, 'get').mockRejectedValue({ response: { status: 404 } });
  history.push('/offer/A');
  const request = store.dispatch(fetchOffer('A'));
  history.push('/');
  await request;
  expect(history.location.pathname).toBe('/');
  history.push('/offer/B');
  await store.dispatch(fetchOffer('B'));
  expect(history.location.pathname).toBe('/404');
});

test('a late logout cannot clear a newer session', async () => {
  const { store, api } = setup();
  jest.spyOn(api, 'post').mockRejectedValue({ response: { status: 401 } });
  Token.save('old');
  const request = store.dispatch(logoutUser());
  Token.save('new');
  expect(logoutUser.rejected.match(await request)).toBe(true);
  expect(Token.get()).toBe('new');
  Token.drop();
});

test('logout with an expired token ends the local session', async () => {
  const { store, api } = setup();
  jest.spyOn(api, 'post').mockRejectedValue({ response: { status: 401 } });
  Token.save('expired');
  store.dispatch(loginUser.fulfilled(
    { id: 'a', name: 'Alice', avatarUrl: '', isPro: false }, 'login',
    { email: 'alice@example.org', password: 'secret' }
  ));
  await store.dispatch(logoutUser());
  expect(Token.get()).toBe('');
  expect(store.getState()[StoreSlice.UserProcess].authorizationStatus).toBe(AuthorizationStatus.NoAuth);
});
