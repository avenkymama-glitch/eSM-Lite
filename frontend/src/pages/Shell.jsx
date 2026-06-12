import React from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { useSession } from "../lib/session";
import RibbonBar from "../components/shell/RibbonBar";
import Sidebar from "../components/shell/Sidebar";
import WorkspaceTabs, { StatusBar } from "../components/shell/Workspace";

import HomePage from "../modules/Home";
import DashboardPage from "../modules/Dashboard";
import StudiesActivitiesPage from "../modules/StudiesActivities";
import FinancePage from "../modules/Finance";
import SpecimenManagementPage from "../modules/SpecimenManagement";
import StorageShipmentPage from "../modules/StorageShipment";
import WeighingSessionPage from "../modules/WeighingSession";
import MaterialsPage from "../modules/Materials";
import StudyClientsPage from "../modules/StudyClients";
import TimesheetPage from "../modules/Timesheet";
import AuditTrailPage from "../modules/AuditTrail";
import GenericModule from "../modules/GenericModule";

const ROUTES = {
  home: HomePage,
  dashboard: DashboardPage,
  "studies-activities": StudiesActivitiesPage,
  finance: FinancePage,
  "specimen-management": SpecimenManagementPage,
  "storage-shipment": StorageShipmentPage,
  "weighing-session": WeighingSessionPage,
  materials: MaterialsPage,
  "study-clients": StudyClientsPage,
  timesheet: TimesheetPage,
  "audit-trail": AuditTrailPage,
};

function ModuleRouter() {
  const { module } = useParams();
  const Comp = ROUTES[module];
  if (Comp) return <Comp />;
  return <GenericModule moduleKey={module} />;
}

export default function ShellPage() {
  const { session } = useSession();
  const location = useLocation();
  if (!session) return <Navigate to="/login" replace />;
  const active = location.pathname.split("/")[2] || "home";

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-100" data-testid="esm-shell">
      <RibbonBar activeModule={active} />
      <div className="flex-1 flex min-h-0">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0 bg-white">
          <WorkspaceTabs />
          <div className="flex-1 overflow-hidden min-h-0">
            <Routes>
              <Route index element={<Navigate to="home" replace />} />
              <Route path=":module" element={<ModuleRouter />} />
              <Route path=":module/:id" element={<ModuleRouter />} />
            </Routes>
          </div>
        </main>
      </div>
      <StatusBar />
    </div>
  );
}
