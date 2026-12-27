import type { History } from 'history';
import type { AxiosInstance, AxiosError } from 'axios';
import { createAsyncThunk } from '@reduxjs/toolkit';

import type { UserAuth, User, Offer, Comment, CommentAuth, FavoriteAuth, UserRegister, NewOffer } from '../types/types';
import type { State } from '../types/state';
import { ApiRoute, AppRoute, HttpCode, StoreSlice } from '../const';
import { ApiUser, ApiOffer, ApiComment, readOffer, readUser, readComment, writeOffer } from '../adapters';
import { Token } from '../utils';

type Extra = {
  api: AxiosInstance;
  history: History;
}

export const Action = {
  FETCH_OFFERS: 'offers/fetch',
  FETCH_OFFER: 'offer/fetch',
  POST_OFFER: 'offer/post-offer',
  EDIT_OFFER: 'offer/edit-offer',
  DELETE_OFFER: 'offer/delete-offer',
  FETCH_FAVORITE_OFFERS: 'offers/fetch-favorite',
  FETCH_PREMIUM_OFFERS: 'offers/fetch-premium',
  FETCH_COMMENTS: 'offer/fetch-comments',
  POST_COMMENT: 'offer/post-comment',
  POST_FAVORITE: 'offer/post-favorite',
  LOGIN_USER: 'user/login',
  LOGOUT_USER: 'user/logout',
  FETCH_USER_STATUS: 'user/fetch-status',
  REGISTER_USER: 'user/register'
};

export const fetchOffers = createAsyncThunk<Offer[], undefined, { extra: Extra }>(
  Action.FETCH_OFFERS,
  async (_, { extra }) => {
    const { api } = extra;
    const { data } = await api.get<ApiOffer[]>(ApiRoute.Offers);

    return data.map(readOffer);
  });

export const fetchFavoriteOffers = createAsyncThunk<Offer[], undefined, { extra: Extra }>(
  Action.FETCH_FAVORITE_OFFERS,
  async (_, { extra }) => {
    const { api } = extra;
    const { data } = await api.get<ApiOffer[]>(ApiRoute.Favorite);

    return data.map(readOffer);
  });

export const fetchOffer = createAsyncThunk<Offer, Offer['id'], { extra: Extra }>(
  Action.FETCH_OFFER,
  async (id, { extra, getState, requestId }) => {
    const { api, history } = extra;

    try {
      const { data } = await api.get<ApiOffer>(`${ApiRoute.Offers}/${id}`);

      return readOffer(data);
    } catch (error) {
      const axiosError = error as AxiosError;

      const path = `${AppRoute.Property}/${id}`;
      const currentPath = history.location.pathname.replace(/\/$/, '');
      if (axiosError.response?.status === HttpCode.NotFound &&
        (currentPath === path || currentPath === path + AppRoute.Edit) &&
        (getState() as State)[StoreSlice.SiteData].requests.offer === requestId) {
        history.push(AppRoute.NotFound);
      }

      return Promise.reject(error);
    }
  });

export const postOffer = createAsyncThunk<void, NewOffer, { extra: Extra }>(
  Action.POST_OFFER,
  async (newOffer, { extra, dispatch }) => {
    const { api, history } = extra;
    const { data } = await api.post<Offer>(ApiRoute.Offers, { ...writeOffer(newOffer), publicationDate: new Date().toISOString(), rating: newOffer.rating });
    dispatch(fetchOffers());
    history.push(`${AppRoute.Property}/${data.id}`);
  });

export const editOffer = createAsyncThunk<void, Offer, { extra: Extra }>(
  Action.EDIT_OFFER,
  async (offer, { extra, dispatch }) => {
    const { api, history } = extra;
    const { data } = await api.patch<Offer>(`${ApiRoute.Offers}/${offer.id}`, writeOffer(offer));
    dispatch(fetchOffers());
    history.push(`${AppRoute.Property}/${data.id}`);
  });

export const deleteOffer = createAsyncThunk<void, string, { extra: Extra }>(
  Action.DELETE_OFFER,
  async (id, { extra, dispatch }) => {
    const { api, history } = extra;
    await api.delete(`${ApiRoute.Offers}/${id}`);
    dispatch(fetchOffers());
    history.push(AppRoute.Root);
  });

export const fetchPremiumOffers = createAsyncThunk<Offer[], string, { extra: Extra }>(
  Action.FETCH_PREMIUM_OFFERS,
  async (cityName, { extra }) => {
    const { api } = extra;
    const { data } = await api.get<ApiOffer[]>(`${ApiRoute.Premium}?city=${cityName}`);

    return data.map(readOffer);
  });

export const fetchComments = createAsyncThunk<Comment[], Offer['id'], { extra: Extra }>(
  Action.FETCH_COMMENTS,
  async (id, { extra }) => {
    const { api } = extra;
    const { data } = await api.get<ApiComment[]>(`${ApiRoute.Offers}/${id}/comments`);

    return data.map(readComment);
  });

export const fetchUserStatus = createAsyncThunk<User, undefined, { extra: Extra }>(
  Action.FETCH_USER_STATUS,
  async (_, { extra }) => {
    const { api } = extra;

    try {
      if (!Token.get()) {
        return Promise.reject();
      }
      const { data } = await api.get<ApiUser>(ApiRoute.Login);

      return readUser(data);
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.response?.status === HttpCode.NoAuth) {
        Token.drop();
      }

      return Promise.reject(error);
    }
  });

export const loginUser = createAsyncThunk<User, UserAuth, { extra: Extra }>(
  Action.LOGIN_USER,
  async ({ email, password }, { extra, dispatch }) => {
    const { api, history } = extra;
    const { data } = await api.post<{ user: ApiUser; token: string }>(ApiRoute.Login, { email, password });
    const { token } = data;

    Token.save(token);
    dispatch(fetchOffers());
    dispatch(fetchFavoriteOffers());
    history.push(AppRoute.Root);

    return readUser(data.user);
  });

export const logoutUser = createAsyncThunk<void, undefined, { extra: Extra }>(
  Action.LOGOUT_USER,
  async (_, { extra, rejectWithValue }) => {
    const { api } = extra;
    const token = Token.get();
    try {
      await api.post(ApiRoute.Logout);
    } catch (error) {
      if ((error as AxiosError).response?.status !== HttpCode.NoAuth) {
        throw error;
      }
    }

    if (Token.get() !== token) {
      return rejectWithValue('Session changed');
    }
    Token.drop();
  });

export const registerUser = createAsyncThunk<void, UserRegister, { extra: Extra }>(
  Action.REGISTER_USER,
  async ({ email, password, name, avatar, isPro }, { extra }) => {
    const { api, history } = extra;
    const payload = new FormData();
    payload.append('email', email);
    payload.append('password', password);
    payload.append('name', name);
    payload.append('type', isPro ? 'pro' : 'regular');
    if (avatar?.size) {
      payload.append('avatar', avatar);
    }
    await api.post(ApiRoute.Register, payload);
    history.push(AppRoute.Login);
  });


export const postComment = createAsyncThunk<Comment[], CommentAuth, { extra: Extra }>(
  Action.POST_COMMENT,
  async ({ id, comment, rating }, { extra, dispatch, getState, requestId }) => {
    const { api } = extra;
    const path = `${ApiRoute.Offers}/${id}/comments`;
    await api.post(path, { text: comment, rating });
    if ((getState() as State)[StoreSlice.SiteData].requests.review !== requestId) {
      return [];
    }
    dispatch(fetchOffer(id));
    dispatch(fetchOffers());
    const { data } = await api.get<ApiComment[]>(path);
    return data.map(readComment);
  });

export const postFavorite = createAsyncThunk<Offer, FavoriteAuth, { extra: Extra }>(
  Action.POST_FAVORITE,
  async ({ id, status }, { extra }) => {
    const { api, history } = extra;

    try {
      const path = `${ApiRoute.Favorite}/${id}`;
      await (status ? api.put(path) : api.delete(path));
      const { data } = await api.get<ApiOffer>(`${ApiRoute.Offers}/${id}`);

      return readOffer(data);
    } catch (error) {
      const axiosError = error as AxiosError;

      if (axiosError.response?.status === HttpCode.NoAuth) {
        history.push(AppRoute.Login);
      }

      return Promise.reject(error);
    }
  });

