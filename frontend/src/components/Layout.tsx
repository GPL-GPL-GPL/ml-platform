import { useState } from "react";
import { Outlet, NavLink, useNavigate, Link } from "react-router-dom";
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
  BookOpen,
  MessageSquarePlus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import WelcomeTour, { replayTour } from "@/components/WelcomeTour";
import HoverHelp from "@/components/HoverHelp";
import DarkModeToggle from "@/components/DarkModeToggle";
import SuggestionsPanel from "@/components/SuggestionsPanel";

const navItems = [
  {
    to: "/",
    label: "Dashboard",
    icon: LayoutDashboard,
    exact: true,
    help: "Home screen. Shows your active training jobs, recent runs, and a snapshot of how many datasets and models you've created.",
  },
  {
    to: "/datasets",
    label: "Datasets",
    icon: Database,
    help: "Upload and browse your training data. Drop in CSV, Excel, Parquet, or JSON and the platform will auto-profile every column.",
  },
  {
    to: "/wizard",
    label: "Train a Model",
    icon: Sparkles,
    help: "Guided 7-step wizard that walks you through picking data, choosing a target, selecting features, and launching a training run.",
  },
  {
    to: "/models",
    label: "Models",
    icon: BarChart3,
    help: "Every model you've trained, with metrics. Promote a model to Staging or Production from here.",
  },
];

const learnLinks = [
  { label: "What is ML?", conceptId: "task_type" },
  { label: "Avoiding overfitting", conceptId: "overfitting" },
  { label: "Data leakage", conceptId: "data_leakage" },
];

export default function Layout() {
  const { user, logout, isRole } = useAuth();
  const navigate = useNavigate();
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate("/login");
  };

  return (
    <div className="flex h-screen bg-background font-body">
      {/* Sidebar */}
      <aside className="w-56 flex flex-col border-r bg-card/80">
        <div className="flex items-center gap-2.5 px-4 py-4 border-b">
          <FlaskConical className="h-5 w-5 text-primary" />
          <span className="font-semibold text-sm tracking-tight">ML Platform</span>
        </div>

        <nav className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
          {navItems.map((item) => (
            <HoverHelp key={item.to} help={item.help} side="right">
              <NavLink
                to={item.to}
                end={item.exact}
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors w-full",
                    isActive
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )
                }
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            </HoverHelp>
          ))}

          {isRole("ADMIN") && (
            <HoverHelp
              help="Admin-only. Manage user accounts, view the audit log, and review system activity."
              side="right"
            >
              <NavLink
                to="/admin"
                className={({ isActive }) =>
                  cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-[13px] transition-colors w-full",
                    isActive
                      ? "bg-primary/10 text-primary font-medium"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )
                }
              >
                <Settings className="h-4 w-4" />
                Admin
              </NavLink>
            </HoverHelp>
          )}

          {/* Learn section */}
          <div className="pt-3 mt-3 border-t">
            <p className="px-3 mb-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground/50">
              Learn
            </p>
            {learnLinks.map((link) => (
              <HoverHelp key={link.conceptId} help={`Quick explainer: ${link.label}`} side="right">
                <Link
                  to={`/learn#${link.conceptId}`}
                  className="flex items-center gap-3 px-3 py-1.5 rounded-md text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground transition-colors w-full"
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  {link.label}
                </Link>
              </HoverHelp>
            ))}
            <Link
              to="/learn"
              className="flex items-center gap-3 px-3 py-1.5 rounded-md text-[10px] text-muted-foreground/60 hover:text-muted-foreground hover:bg-accent transition-colors w-full"
            >
              View all guides &rarr;
            </Link>
          </div>
        </nav>

        <div className="border-t px-3 py-3 space-y-1.5">
          <DarkModeToggle className="w-full" />
          <HoverHelp
            help="Submit a suggestion, bug report, or feature idea."
            side="top"
          >
            <button
              onClick={() => setSuggestionsOpen(true)}
              className="w-full flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 rounded-md hover:bg-accent transition-colors"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Suggestions
            </button>
          </HoverHelp>
          <HoverHelp
            help="Re-runs the first-time welcome tour from the beginning. Useful if you missed it or want a refresher."
            side="top"
          >
            <button
              onClick={replayTour}
              className="w-full flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground px-2 py-1.5 rounded-md hover:bg-accent transition-colors"
            >
              <HelpCircle className="h-3.5 w-3.5" />
              Replay tour
            </button>
          </HoverHelp>
          <div className="flex items-center justify-between pt-1">
            <div className="min-w-0">
              <p className="text-sm font-medium truncate">{user?.full_name}</p>
              <p className="text-xs text-muted-foreground truncate">{user?.role}</p>
            </div>
            <HoverHelp
              help="Sign out and return to the login screen."
              side="left"
            >
              <button
                onClick={handleLogout}
                className="ml-2 p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-accent transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </HoverHelp>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>

      <WelcomeTour />
      <SuggestionsPanel open={suggestionsOpen} onClose={() => setSuggestionsOpen(false)} />
    </div>
  );
}
