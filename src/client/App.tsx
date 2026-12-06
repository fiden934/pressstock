import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { Spinner } from "./components/ui";
import { RequireAuth } from "./lib/auth";
import Login from "./pages/Login";

const Dashboard = lazy(() => import("./pages/Dashboard"));
const Items = lazy(() => import("./pages/Items"));
const Receipts = lazy(() => import("./pages/Receipts"));
const Indents = lazy(() => import("./pages/Indents"));
const Transfers = lazy(() => import("./pages/Transfers"));
const Ledger = lazy(() => import("./pages/Ledger"));
const Reports = lazy(() => import("./pages/Reports"));
const MasterData = lazy(() => import("./pages/MasterData"));
const UsersPage = lazy(() => import("./pages/Users"));
const Audit = lazy(() => import("./pages/Audit"));
const Pilot = lazy(() => import("./pages/Pilot"));

function PageFallback() {
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <div className="flex flex-col items-center gap-3">
        <Spinner />
        <p className="text-xs font-semibold text-slate-400">Loading…</p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageFallback />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route
          element={
            <RequireAuth>
              <Layout />
            </RequireAuth>
          }
        >
          <Route path="/" element={<Dashboard />} />
          <Route path="/items" element={<Items />} />
          <Route path="/receipts" element={<Receipts />} />
          <Route path="/indents" element={<Indents />} />
          <Route path="/transfers" element={<Transfers />} />
          <Route path="/ledger" element={<Ledger />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/master" element={<MasterData />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/audit" element={<Audit />} />
          <Route path="/pilot" element={<Pilot />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
