import { create } from 'zustand';
import { authAPI } from '../api';

const useAuthStore = create((set, get) => ({
  user: null,
  token: localStorage.getItem('token') || null,
  loading: false,
  initialized: false,

  login: async (credentials) => {
    set({ loading: true });
    const res = await authAPI.login(credentials);
    const { token, user } = res.data.data;
    localStorage.setItem('token', token);
    set({ token, user, loading: false });
    return user;
  },

  register: async (data) => {
    set({ loading: true });
    const res = await authAPI.register(data);
    const { token, user } = res.data.data;
    localStorage.setItem('token', token);
    set({ token, user, loading: false });
    return user;
  },

  logout: () => {
    localStorage.removeItem('token');
    set({ user: null, token: null });
  },

  fetchMe: async () => {
    const token = localStorage.getItem('token');
    if (!token) { set({ initialized: true }); return; }
    try {
      const res = await authAPI.getMe();
      set({ user: res.data.data, initialized: true });
    } catch {
      localStorage.removeItem('token');
      set({ user: null, token: null, initialized: true });
    }
  },

  updateUser: (user) => set({ user }),
}));

export default useAuthStore;
