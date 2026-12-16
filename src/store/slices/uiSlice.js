import { createSlice } from '@reduxjs/toolkit';
import {
  DEFAULT_PLAYER_THEME_ID,
  getPlayerTheme,
  isValidPlayerTheme,
} from '../../themes/playerThemes';

const PLAYER_THEME_STORAGE_KEY = 'bitchord_player_theme';

function getInitialPlayerTheme() {
  if (typeof window === 'undefined') return DEFAULT_PLAYER_THEME_ID;
  try {
    const saved = localStorage.getItem(PLAYER_THEME_STORAGE_KEY);
    return isValidPlayerTheme(saved) ? saved : DEFAULT_PLAYER_THEME_ID;
  } catch {
    return DEFAULT_PLAYER_THEME_ID;
  }
}

const initialState = {
  activeNav: 'Home',
  selectedAlbum: null,
  selectedArtist: null,
  isFullScreenOpen: false,
  isSearchOpen: false,
  isPartyModalOpen: false,
  isSidebarOpen: typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  playerTheme: getInitialPlayerTheme(),
};

export const uiSlice = createSlice({
  name: 'ui',
  initialState,
  reducers: {
    setActiveNav: (state, action) => {
      state.activeNav = action.payload;
      // Close overlays on main navigation change
      state.selectedAlbum = null;
      state.selectedArtist = null;
      state.isSearchOpen = false;
    },
    setSelectedAlbum: (state, action) => {
      state.selectedAlbum = action.payload;
    },
    setSelectedArtist: (state, action) => {
      state.selectedArtist = action.payload;
    },
    setIsFullScreenOpen: (state, action) => {
      state.isFullScreenOpen = typeof action.payload === 'boolean' ? action.payload : !state.isFullScreenOpen;
    },
    setIsSearchOpen: (state, action) => {
      state.isSearchOpen = typeof action.payload === 'boolean' ? action.payload : !state.isSearchOpen;
    },
    setIsPartyModalOpen: (state, action) => {
      state.isPartyModalOpen = typeof action.payload === 'boolean' ? action.payload : !state.isPartyModalOpen;
    },
    setIsSidebarOpen: (state, action) => {
      state.isSidebarOpen = typeof action.payload === 'boolean' ? action.payload : !state.isSidebarOpen;
    },
    toggleSidebar: (state) => {
      state.isSidebarOpen = !state.isSidebarOpen;
    },
    setPlayerTheme: (state, action) => {
      const nextTheme = isValidPlayerTheme(action.payload)
        ? action.payload
        : DEFAULT_PLAYER_THEME_ID;
      state.playerTheme = nextTheme;
      try {
        localStorage.setItem(PLAYER_THEME_STORAGE_KEY, nextTheme);
      } catch {
        // Ignore storage write errors in private browsing
      }
    },
  },
});

export const {
  setActiveNav,
  setSelectedAlbum,
  setSelectedArtist,
  setIsFullScreenOpen,
  setIsSearchOpen,
  setIsPartyModalOpen,
  setIsSidebarOpen,
  toggleSidebar,
  setPlayerTheme,
} = uiSlice.actions;

export const selectPlayerTheme = (state) => getPlayerTheme(state?.ui?.playerTheme);

export default uiSlice.reducer;
