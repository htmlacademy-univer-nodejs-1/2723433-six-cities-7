import { createSlice } from '@reduxjs/toolkit';

import type { SiteData } from '../../types/state';
import { StoreSlice, SubmitStatus } from '../../const';
import { loginUser, logoutUser, fetchOffers, fetchOffer, fetchPremiumOffers, fetchComments, postComment, postFavorite, fetchFavoriteOffers } from '../action';

const initialState: SiteData = {
  requests: {},
  favoriteChanges: {},
  offers: [],
  isOffersLoading: false,
  offer: null,
  isOfferLoading: false,
  favoriteOffers: [],
  isFavoriteOffersLoading: false,
  premiumOffers: [],
  comments: [],
  commentStatus: SubmitStatus.Still,
};

export const siteData = createSlice({
  name: StoreSlice.SiteData,
  initialState,
  reducers: {},
  extraReducers(builder) {
    builder
      .addCase(loginUser.pending, (state) => {
        state.favoriteOffers = [];
        state.favoriteChanges = {};
        state.isFavoriteOffersLoading = false;
        delete state.requests.favorites;
      })
      .addCase(logoutUser.fulfilled, () => initialState)
      .addCase(fetchOffers.pending, (state, action) => {
        state.requests.offers = action.meta.requestId;
        state.isOffersLoading = true;
      })
      .addCase(fetchOffers.fulfilled, (state, action) => {
        if (state.requests.offers !== action.meta.requestId) {
          return;
        }
        delete state.requests.offers;
        state.offers = action.payload;
        state.isOffersLoading = false;
      })
      .addCase(fetchOffers.rejected, (state, action) => {
        if (state.requests.offers !== action.meta.requestId) {
          return;
        }
        delete state.requests.offers;
        state.isOffersLoading = false;
      })
      .addCase(fetchFavoriteOffers.pending, (state, action) => {
        state.requests.favorites = action.meta.requestId;
        state.favoriteOffers = [];
        state.isFavoriteOffersLoading = true;
      })
      .addCase(fetchFavoriteOffers.fulfilled, (state, action) => {
        if (state.requests.favorites !== action.meta.requestId) {
          return;
        }
        delete state.requests.favorites;
        state.favoriteOffers = action.payload;
        state.isFavoriteOffersLoading = false;
      })
      .addCase(fetchFavoriteOffers.rejected, (state, action) => {
        if (state.requests.favorites !== action.meta.requestId) {
          return;
        }
        delete state.requests.favorites;
        state.isFavoriteOffersLoading = false;
      })
      .addCase(fetchOffer.pending, (state, action) => {
        state.requests.offer = action.meta.requestId;
        if (state.offer?.id !== action.meta.arg) {
          state.comments = [];
          state.premiumOffers = [];
          state.commentStatus = SubmitStatus.Still;
          delete state.requests.comments;
          delete state.requests.premium;
          delete state.requests.review;
          state.offer = null;
        }
        state.isOfferLoading = true;
      })
      .addCase(fetchOffer.fulfilled, (state, action) => {
        if (state.requests.offer !== action.meta.requestId) {
          return;
        }
        delete state.requests.offer;
        state.offer = action.payload;
        state.isOfferLoading = false;
      })
      .addCase(fetchOffer.rejected, (state, action) => {
        if (state.requests.offer !== action.meta.requestId) {
          return;
        }
        delete state.requests.offer;
        state.isOfferLoading = false;
      })
      .addCase(fetchPremiumOffers.pending, (state, action) => {
        state.requests.premium = action.meta.requestId;
      })
      .addCase(fetchPremiumOffers.fulfilled, (state, action) => {
        if (state.requests.premium !== action.meta.requestId) {
          return;
        }
        delete state.requests.premium;
        state.premiumOffers = action.payload;
      })
      .addCase(fetchComments.pending, (state, action) => {
        state.requests.comments = action.meta.requestId;
      })
      .addCase(fetchComments.fulfilled, (state, action) => {
        if (state.requests.comments !== action.meta.requestId) {
          return;
        }
        delete state.requests.comments;
        state.comments = action.payload;
      })
      .addCase(postComment.pending, (state, action) => {
        state.requests.review = action.meta.requestId;
        delete state.requests.comments;
        state.commentStatus = SubmitStatus.Pending;
      })
      .addCase(postComment.fulfilled, (state, action) => {
        if (state.requests.review !== action.meta.requestId) {
          return;
        }
        delete state.requests.review;
        state.comments = action.payload;
        state.commentStatus = SubmitStatus.Fullfilled;
      })
      .addCase(postComment.rejected, (state, action) => {
        if (state.requests.review !== action.meta.requestId) {
          return;
        }
        delete state.requests.review;
        state.commentStatus = SubmitStatus.Rejected;
      })
      .addCase(postFavorite.pending, (state, action) => {
        state.favoriteChanges[action.meta.arg.id] = action.meta.requestId;
      })
      .addCase(postFavorite.rejected, (state, action) => {
        if (state.favoriteChanges[action.meta.arg.id] === action.meta.requestId) {
          delete state.favoriteChanges[action.meta.arg.id];
        }
      })
      .addCase(postFavorite.fulfilled, (state, action) => {
        const { id } = action.meta.arg;
        if (state.favoriteChanges[id] !== action.meta.requestId) {
          return;
        }
        delete state.favoriteChanges[id];
        const updatedOffer = action.payload;
        state.offers = state.offers.map((offer) => offer.id === updatedOffer.id ? updatedOffer : offer);

        if (state.offer && state.offer.id === updatedOffer.id) {
          state.offer = updatedOffer;
        }

        if (updatedOffer.isFavorite) {
          state.favoriteOffers = state.favoriteOffers.concat(updatedOffer);
        } else {
          state.favoriteOffers = state.favoriteOffers.filter((favoriteOffer) => favoriteOffer.id !== updatedOffer.id);
        }
      });
  }
});
