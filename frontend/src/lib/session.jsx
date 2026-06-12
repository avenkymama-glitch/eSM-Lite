import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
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
  const [tabs, setTabs] = useState([{ key: "home", label: "Home" }]);
  const [activeTab, setActiveTab] = useState("home");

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
    setTabs([{ key: "home", label: "Home" }]);
    setActiveTab("home");
    window.location.href = "/login";
  }, []);

  const openTab = useCallback((key, label) => {
    setTabs((prev) =>
      prev.find((t) => t.key === key) ? prev : [...prev, { key, label }]
    );
    setActiveTab(key);
  }, []);

  const closeTab = useCallback(
    (key) => {
      setTabs((prev) => {
        const next = prev.filter((t) => t.key !== key);
        if (next.length === 0) next.push({ key: "home", label: "Home" });
        if (activeTab === key) setActiveTab(next[next.length - 1].key);
        return next;
      });
    },
    [activeTab]
  );

  return (
    <SessionContext.Provider
      value={{ session, login, logout, tabs, activeTab, setActiveTab, openTab, closeTab }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);
