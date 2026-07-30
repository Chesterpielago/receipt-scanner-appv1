import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { endpoints, saveToken, getToken, clearToken } from '../api/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [initializing, setInitializing] = useState(true);

  // On app startup, check for a stored token and validate it against the
  // backend so a stale/expired token doesn't silently keep someone "logged in".
  useEffect(() => {
    (async () => {
      try {
        const token = await getToken();
        if (token) {
          const { data } = await api.get(endpoints.me);
          setUser(data.user);
        }
      } catch (err) {
        // Token invalid/expired — clear it and fall back to the login screen.
        await clearToken();
        setUser(null);
      } finally {
        setInitializing(false);
      }
    })();
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post(endpoints.login, { email, password });
    await saveToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async (name, email, password) => {
    const { data } = await api.post(endpoints.register, { name, email, password });
    await saveToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    await clearToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, initializing, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
