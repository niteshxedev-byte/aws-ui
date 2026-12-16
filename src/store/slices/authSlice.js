import { createSlice } from '@reduxjs/toolkit';
import { getStoredToken, getStoredUser, setStoredAuth, clearStoredAuth } from '../../services/api';

const initialToken = typeof window !== 'undefined' ? getStoredToken() : null;
const initialUser = typeof window !== 'undefined' ? getStoredUser() : null;

const initialState = {
  token: initialToken,
  user: initialUser,
  isAuthenticated: Boolean(initialToken && initialUser),
  isAuthModalOpen: false,
  authModalMode: 'signin', // 'signin' | 'signup'
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { token, user } = action.payload || {};
      if (typeof token !== 'string' || !token.trim() || !user || typeof user !== 'object') {
        return;
      }
      state.token = token;
      state.user = user;
      state.isAuthenticated = true;
      state.isAuthModalOpen = false;
      setStoredAuth(token, user);
    },
    logout: (state) => {
      state.token = null;
      state.user = null;
      state.isAuthenticated = false;
      clearStoredAuth();
    },
    openAuthModal: (state, action) => {
      state.isAuthModalOpen = true;
      const mode = action.payload?.mode;
      if (mode === 'signin' || mode === 'signup') {
        state.authModalMode = mode;
      }
    },
    closeAuthModal: (state) => {
      state.isAuthModalOpen = false;
    },
    setAuthModalMode: (state, action) => {
      if (action.payload === 'signin' || action.payload === 'signup') {
        state.authModalMode = action.payload;
      }
    },
  },
});

export const {
  setCredentials,
  logout,
  openAuthModal,
  closeAuthModal,
  setAuthModalMode,
} = authSlice.actions;

export default authSlice.reducer;
