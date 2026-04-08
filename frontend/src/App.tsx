import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import Layout from "@/components/Layout";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Datasets from "@/pages/Datasets";
import NewJob from "@/pages/NewJob";
import JobMonitor from "@/pages/JobMonitor";
import ModelRegistry from "@/pages/ModelRegistry";
import ModelComparison from "@/pages/ModelComparison";
import Admin from "@/pages/Admin";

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
        <Route path="jobs/new" element={<NewJob />} />
        <Route path="jobs/:jobId" element={<JobMonitor />} />
        <Route path="models" element={<ModelRegistry />} />
        <Route path="models/compare" element={<ModelComparison />} />
        <Route path="admin" element={<Admin />} />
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
