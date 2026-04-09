import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Layout from "@/components/Layout";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Datasets from "@/pages/Datasets";
import DatasetDetail from "@/pages/DatasetDetail";
import NewJob from "@/pages/NewJob";
import Wizard from "@/pages/Wizard";
import JobMonitor from "@/pages/JobMonitor";
import TrainingRun from "@/pages/TrainingRun";
import TrainingResults from "@/pages/TrainingResults";
import ModelRegistry from "@/pages/ModelRegistry";
import ModelComparison from "@/pages/ModelComparison";
import Admin from "@/pages/Admin";
import Learn from "@/pages/Learn";

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="flex items-center justify-center h-screen">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route
        path="/"
        element={
          <PrivateRoute>
            <Layout />
          </PrivateRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="datasets" element={<Datasets />} />
        <Route path="datasets/:datasetId" element={<DatasetDetail />} />
        <Route path="wizard" element={<Wizard />} />
        <Route path="jobs/new" element={<NewJob />} />
        <Route path="jobs/:jobId" element={<TrainingRun />} />
        <Route path="jobs/:jobId/legacy" element={<JobMonitor />} />
        <Route path="jobs/:jobId/results" element={<TrainingResults />} />
        <Route path="models" element={<ModelRegistry />} />
        <Route path="models/compare" element={<ModelComparison />} />
        <Route path="admin" element={<Admin />} />
        <Route path="learn" element={<Learn />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}
