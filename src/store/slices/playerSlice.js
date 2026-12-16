import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  currentTrack: null,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 80,
  isMuted: false,
  isShuffle: false,
  isRepeat: false,
  isVideoMode: false,
  isTheaterMode: false,
};

export const playerSlice = createSlice({
  name: 'player',
  initialState,
  reducers: {
    setCurrentTrack: (state, action) => {
      state.currentTrack = action.payload;
      state.currentTime = 0;
      if (action.payload?.durationSecs) {
        state.duration = action.payload.durationSecs;
      }
    },
    setIsPlaying: (state, action) => {
      state.isPlaying = action.payload;
    },
    setCurrentTime: (state, action) => {
      const time = Number(action.payload);
      if (Number.isFinite(time) && time >= 0) {
        state.currentTime = time;
      }
    },
    setDuration: (state, action) => {
      const dur = Number(action.payload);
      if (Number.isFinite(dur) && dur >= 0) {
        state.duration = dur;
      }
    },
    setVolume: (state, action) => {
      const vol = Number(action.payload);
      if (!Number.isFinite(vol)) return;
      state.volume = Math.max(0, Math.min(100, vol));
      if (state.volume > 0 && state.isMuted) {
        state.isMuted = false;
      }
    },
    toggleMute: (state) => {
      state.isMuted = !state.isMuted;
    },
    setIsMuted: (state, action) => {
      state.isMuted = action.payload;
    },
    toggleShuffle: (state) => {
      state.isShuffle = !state.isShuffle;
    },
    toggleRepeat: (state) => {
      state.isRepeat = !state.isRepeat;
    },
    setVideoMode: (state, action) => {
      state.isVideoMode = typeof action.payload === 'boolean' ? action.payload : !state.isVideoMode;
      if (!state.isVideoMode) {
        state.isTheaterMode = false;
      }
    },
    setTheaterMode: (state, action) => {
      state.isTheaterMode = typeof action.payload === 'boolean' ? action.payload : !state.isTheaterMode;
    },
  },
});

export const {
  setCurrentTrack,
  setIsPlaying,
  setCurrentTime,
  setDuration,
  setVolume,
  toggleMute,
  setIsMuted,
  toggleShuffle,
  toggleRepeat,
  setVideoMode,
  setTheaterMode,
} = playerSlice.actions;

export default playerSlice.reducer;
