import { configureStore } from '@reduxjs/toolkit';
import playerReducer from './slices/playerSlice';
import uiReducer from './slices/uiSlice';
import queueReducer from './slices/queueSlice';
import favoritesReducer from './slices/favoritesSlice';
import authReducer from './slices/authSlice';

export const store = configureStore({
  reducer: {
    player: playerReducer,
    ui: uiReducer,
    queue: queueReducer,
    favorites: favoritesReducer,
    auth: authReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: false, // Allows rich track metadata without serialization warnings
    }),
});

export default store;
