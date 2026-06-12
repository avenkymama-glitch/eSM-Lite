import React, { createContext, useContext, useState, useCallback } from "react";
import { api } from "./api";

const SessionContext = createContext(null);

export function SessionProvider({ children }) {
  const [session, setSession] = useState(() => {
    try {
      const raw = localStorage.getItem("esm_session");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [activeModule, setActiveModule] = useState("home");
  const [activeRibbonTab, setActiveRibbonTab] = useState("service-mode");

  const login = useCallback(async (payload) => {
    const { data } = await api.post("/auth/login", payload);
    localStorage.setItem("esm_token", data.token);
    localStorage.setItem("esm_session", JSON.stringify(data));
    setSession(data);
    return data;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("esm_token");
    localStorage.removeItem("esm_session");
    setSession(null);
    setActiveModule("home");
    window.location.href = "/login";
  }, []);

  return (
    <SessionContext.Provider
      value={{
        session,
        login,
        logout,
        activeModule,
        setActiveModule,
        activeRibbonTab,
        setActiveRibbonTab,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
