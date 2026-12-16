import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  favoriteIds: [], // array of videoId / id strings
};

export const favoritesSlice = createSlice({
  name: 'favorites',
  initialState,
  reducers: {
    setFavoriteIds: (state, action) => {
      if (!Array.isArray(action.payload)) {
        state.favoriteIds = [];
        return;
      }
      state.favoriteIds = Array.from(
        new Set(action.payload.filter((id) => typeof id === 'string' && id.trim().length > 0))
      );
    },
    toggleFavoriteId: (state, action) => {
      const id = action.payload;
      if (typeof id !== 'string' || !id.trim()) return;
      const index = state.favoriteIds.indexOf(id);
      if (index >= 0) {
        state.favoriteIds.splice(index, 1);
      } else {
        state.favoriteIds.push(id);
      }
    },
    addFavoriteId: (state, action) => {
      const id = action.payload;
      if (typeof id === 'string' && id.trim() && !state.favoriteIds.includes(id)) {
        state.favoriteIds.push(id);
      }
    },
    removeFavoriteId: (state, action) => {
      const id = action.payload;
      state.favoriteIds = state.favoriteIds.filter((item) => item !== id);
    },
  },
});

export const {
  setFavoriteIds,
  toggleFavoriteId,
  addFavoriteId,
  removeFavoriteId,
} = favoritesSlice.actions;

export default favoritesSlice.reducer;
