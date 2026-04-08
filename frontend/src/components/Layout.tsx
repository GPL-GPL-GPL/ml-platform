import { Outlet, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import {
  LayoutDashboard,
  Database,
  Sparkles,
  BarChart3,
  Settings,
  LogOut,
  FlaskConical,
  HelpCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import WelcomeTour, { replayTour } from "@/components/WelcomeTour";

const navItems = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { to: "/datasets", label: "Datasets", icon: Database },
  { to: "/wizard", label: "Train a Model", icon: Sparkles },
  { to: "/models", label: "Models", icon: BarChart3 },
];

export default function Layout() {
  const { user, logout, isRole } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex h-screen bg-background">
      {/* Sidebar */}
      <aside className="w-60 flex flex-col border-r bg-card">
        <div className="flex items-center gap-2 px-4 py-5 border-b">
          <FlaskConical className="h-6 w-6 text-primary" />
          <span className="font-semibold text-sm">ML Platform</span>
        </div>

        <nav className="flex-1 py-4 px-2 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.exact}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )
              }
            >
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}

          {isRole("ADMIN") && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors",
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                )
              }
            >
              <Settings className="h-4 w-4" />
              Admin
            </NavLink>
          )}
        </nav>

        <div className="border-t px-3 py-3 space-y-2">
          <button
            onClick={replayTour}
            className="w-full flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 rounded-md hover:bg-accent transition-colors"
            title="Replay welcome tour"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            Replay tour
          </button>
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{user?.full_name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.role}</p>
            </div>
            <button
              onClick={handleLogout}
              className="ml-2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
              title="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>

      <WelcomeTour />
    </div>
  );
}
