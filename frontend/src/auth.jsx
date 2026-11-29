import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!getToken());

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); return null; }
    try {
      const me = await api('/user/me');
      setUser(me);
      return me;
    } catch (err) {
      if (err.status === 401) { setToken(null); setUser(null); }
      return null;
    }
  }, []);

  useEffect(() => { refresh().finally(() => setReady(true)); }, [refresh]);

  const login = async (phone, password) => {
    const data = await api('/user/login', { method: 'POST', body: { phone, password } });
    setToken(data.token);
    await refresh();
    return data.user;
  };
  const register = async (name, phone, password) => {
    await api('/user/register', { method: 'POST', body: { name, phone, password } });
    return login(phone, password);
  };
  const logout = () => { setToken(null); setUser(null); };

  return <Ctx.Provider value={{ user, ready, login, register, logout, refresh }}>{children}</Ctx.Provider>;
}
