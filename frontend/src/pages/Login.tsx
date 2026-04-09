import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { FlaskConical, Zap } from "lucide-react";

// Dev shortcut: a one-click login that uses the seeded admin account.
// Only intended for local development — gated by import.meta.env.DEV.
const DEV_LOGIN_EMAIL = "admin@local.dev";
const DEV_LOGIN_PASSWORD = "admin1234";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await login(email, password);
      navigate("/");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const devLogin = async () => {
    setError("");
    setLoading(true);
    try {
      await login(DEV_LOGIN_EMAIL, DEV_LOGIN_PASSWORD);
      navigate("/");
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { detail?: string } } })?.response?.data?.detail;
      setError(msg || "Dev login failed (is the seed admin user present?)");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background relative">
      <div className="bg-card border rounded-xl shadow-sm p-8 w-full max-w-sm">
        <div className="flex items-center gap-2.5 mb-6">
          <FlaskConical className="h-5 w-5 text-primary" />
          <span className="font-semibold text-base">ML Platform</span>
        </div>
        <h1 className="text-lg font-semibold mb-1">Sign in</h1>
        <p className="text-sm text-muted-foreground mb-6">Enter your credentials to continue</p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm font-medium block mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              placeholder="you@company.com"
            />
          </div>
          <div>
            <label className="text-sm font-medium block mb-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>

          {error && <p className="text-sm text-destructive">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-primary text-primary-foreground rounded-lg py-2.5 text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>
      </div>

      {/* Dev shortcut: one-click login as the seeded admin account.
          Gated to vite dev builds only — production builds drop this entirely. */}
      {import.meta.env.DEV && (
        <button
          type="button"
          onClick={devLogin}
          disabled={loading}
          title={`One-click login as ${DEV_LOGIN_EMAIL} (dev only)`}
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-full bg-amber-500 px-5 py-2.5 text-sm font-medium text-white shadow-lg transition-all hover:bg-amber-600 hover:shadow-xl disabled:opacity-60"
        >
          <Zap className="h-6 w-6" />
          DEV LOGIN
        </button>
      )}
    </div>
  );
}
