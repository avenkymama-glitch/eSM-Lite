import React from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { useSession } from "../lib/session";
import TitleBar from "../components/shell/TitleBar";
import RibbonBar from "../components/shell/RibbonBar";
import Sidebar from "../components/shell/Sidebar";
import { StatusBar } from "../components/shell/Workspace";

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
import ProjectManagementPage from "../modules/ProjectManagement";
import ReportsPage from "../modules/Reports";
import StudyTemplatesPage from "../modules/StudyTemplates";
import StudyConfigurationPage from "../modules/StudyConfiguration";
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
  "project-management": ProjectManagementPage,
  reports: ReportsPage,
  "study-templates": StudyTemplatesPage,
  "study-configuration": StudyConfigurationPage,
};

function ModuleRouter() {
  const { module } = useParams();
  const Comp = ROUTES[module];
  if (Comp) return <Comp />;
  return <GenericModule moduleKey={module} />;
}

export default function ShellPage() {
  const { session } = useSession();
  if (!session) return <Navigate to="/login" replace />;

  return (
    <div className="h-screen w-screen flex flex-col bg-[#f3f0e8]" data-testid="esm-shell">
      <TitleBar />
      <RibbonBar />
      <div className="flex-1 flex min-h-0 border-t border-[#c8c0a8]">
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0 workspace">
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
