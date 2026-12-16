import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  queue: [],
  historyList: [],
  liveLyrics: {},
};

export const queueSlice = createSlice({
  name: 'queue',
  initialState,
  reducers: {
    setQueue: (state, action) => {
      state.queue = Array.isArray(action.payload)
        ? action.payload.filter((t) => t && typeof t === 'object')
        : [];
    },
    addToQueue: (state, action) => {
      if (action.payload) {
        state.queue.push(action.payload);
      }
    },
    removeFromQueue: (state, action) => {
      const id = action.payload;
      state.queue = state.queue.filter(
        (track) => (track.id || track.videoId) !== id
      );
    },
    clearQueue: (state) => {
      state.queue = [];
    },
    setHistoryList: (state, action) => {
      state.historyList = Array.isArray(action.payload)
        ? action.payload.filter((t) => t && typeof t === 'object')
        : [];
    },
    addToHistory: (state, action) => {
      if (!action.payload) return;
      const id = action.payload.id || action.payload.videoId;
      const filtered = state.historyList.filter(
        (item) => (item.id || item.videoId || item.songId) !== id
      );
      state.historyList = [action.payload, ...filtered].slice(0, 30);
    },
    setTrackLyrics: (state, action) => {
      const { trackKey, lyrics } = action.payload || {};
      if (
        typeof trackKey === 'string' &&
        trackKey.length > 0 &&
        trackKey !== '__proto__' &&
        trackKey !== 'constructor' &&
        trackKey !== 'prototype' &&
        Array.isArray(lyrics)
      ) {
        state.liveLyrics[trackKey] = lyrics;
      }
    },
  },
});

export const {
  setQueue,
  addToQueue,
  removeFromQueue,
  clearQueue,
  setHistoryList,
  addToHistory,
  setTrackLyrics,
} = queueSlice.actions;

export default queueSlice.reducer;
