import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { SessionProvider, useSession } from "@/lib/session";
import LoginPage from "@/pages/Login";
import ShellPage from "@/pages/Shell";
import { Toaster } from "sonner";

function RequireAuth({ children }) {
  const { session } = useSession();
  if (!session) return <Navigate to="/login" replace />;
  return children;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/shell/*"
        element={
          <RequireAuth>
            <ShellPage />
          </RequireAuth>
        }
      />
      <Route path="*" element={<Navigate to="/shell/home" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <SessionProvider>
        <AppRoutes />
        <Toaster position="top-right" richColors />
      </SessionProvider>
    </BrowserRouter>
  );
}
