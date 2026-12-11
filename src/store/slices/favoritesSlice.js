import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  favoriteIds: [], // array of videoId / id strings
};

export const favoritesSlice = createSlice({
  name: 'favorites',
  initialState,
  reducers: {
    setFavoriteIds: (state, action) => {
      state.favoriteIds = Array.isArray(action.payload) ? action.payload : [];
    },
    toggleFavoriteId: (state, action) => {
      const id = action.payload;
      if (!id) return;
      const index = state.favoriteIds.indexOf(id);
      if (index >= 0) {
        state.favoriteIds.splice(index, 1);
      } else {
        state.favoriteIds.push(id);
      }
    },
    addFavoriteId: (state, action) => {
      const id = action.payload;
      if (id && !state.favoriteIds.includes(id)) {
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
