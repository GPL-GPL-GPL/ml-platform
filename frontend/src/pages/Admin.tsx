import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, authApi, suggestionsApi } from "@/api/client";
import { formatDate } from "@/lib/utils";
import { UserPlus } from "lucide-react";

interface User {
  id: string;
  email: string;
  full_name: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

interface AuditEntry {
  id: string;
  user_email: string;
  action: string;
  resource_type: string;
  resource_id: string;
  ip_address: string;
  timestamp: string;
}

interface SuggestionEntry {
  id: string;
  author: string;
  module: string;
  body: string;
  status: string;
  created_at: string;
}

const ROLES = ["VIEWER", "ANALYST", "TRAINER", "ADMIN"];

function UserRow({ user, onUpdate }: { user: User; onUpdate: (id: string, data: Partial<User>) => void }) {
  return (
    <tr className="border-b hover:bg-muted/20">
      <td className="py-2 px-4">
        <p className="text-sm font-medium">{user.full_name}</p>
        <p className="text-xs text-muted-foreground">{user.email}</p>
      </td>
      <td className="py-2 px-4">
        <select
          value={user.role}
          onChange={(e) => onUpdate(user.id, { role: e.target.value })}
          className="text-xs border rounded px-2 py-1 bg-background"
        >
          {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </td>
      <td className="py-2 px-4">
        <button
          onClick={() => onUpdate(user.id, { is_active: !user.is_active })}
          className={`text-xs px-2 py-1 rounded font-medium ${
            user.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
          }`}
        >
          {user.is_active ? "Active" : "Disabled"}
        </button>
      </td>
      <td className="py-2 px-4 text-xs text-muted-foreground">{formatDate(user.created_at)}</td>
    </tr>
  );
}

export default function Admin() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"users" | "audit" | "suggestions">("users");
  const [showAddUser, setShowAddUser] = useState(false);
  const [newUser, setNewUser] = useState({ email: "", full_name: "", password: "", role: "ANALYST" });
  const [auditOffset, setAuditOffset] = useState(0);

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["admin-users"],
    queryFn: adminApi.listUsers,
  });

  const { data: auditLog = [] } = useQuery<AuditEntry[]>({
    queryKey: ["audit-log", auditOffset],
    queryFn: () => adminApi.auditLog(50, auditOffset),
    enabled: activeTab === "audit",
  });

  const [suggestionsSearch, setSuggestionsSearch] = useState("");
  const { data: suggestions = [] } = useQuery<SuggestionEntry[]>({
    queryKey: ["admin-suggestions"],
    queryFn: suggestionsApi.list,
    enabled: activeTab === "suggestions",
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<User> }) => adminApi.updateUser(id, data),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-users"] }),
  });

  const addUserMutation = useMutation({
    mutationFn: () => authApi.register(newUser),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-users"] });
      setShowAddUser(false);
      setNewUser({ email: "", full_name: "", password: "", role: "ANALYST" });
    },
  });

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Admin Panel</h1>
          <p className="text-sm text-muted-foreground">User management and audit log</p>
        </div>
        {activeTab === "users" && (
          <button
            onClick={() => setShowAddUser(!showAddUser)}
            className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-md text-sm font-medium hover:bg-primary/90 transition-colors"
          >
            <UserPlus className="h-4 w-4" />
            Add User
          </button>
        )}
      </div>

      {/* Add user form */}
      {showAddUser && (
        <div className="border rounded-lg p-4 space-y-3 bg-muted/20">
          <p className="text-sm font-medium">New User</p>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium block mb-1">Full Name</label>
              <input
                type="text" value={newUser.full_name}
                onChange={(e) => setNewUser((p) => ({ ...p, full_name: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Email</label>
              <input
                type="email" value={newUser.email}
                onChange={(e) => setNewUser((p) => ({ ...p, email: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Password</label>
              <input
                type="password" value={newUser.password}
                onChange={(e) => setNewUser((p) => ({ ...p, password: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
            </div>
            <div>
              <label className="text-xs font-medium block mb-1">Role</label>
              <select
                value={newUser.role}
                onChange={(e) => setNewUser((p) => ({ ...p, role: e.target.value }))}
                className="w-full border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => addUserMutation.mutate()}
              disabled={addUserMutation.isPending || !newUser.email || !newUser.password}
              className="bg-primary text-primary-foreground px-4 py-1.5 rounded-md text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {addUserMutation.isPending ? "Creating..." : "Create User"}
            </button>
            <button
              onClick={() => setShowAddUser(false)}
              className="border px-4 py-1.5 rounded-md text-sm font-medium hover:bg-muted/50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b">
        {([["users", "Users"], ["audit", "Audit Log"], ["suggestions", "Suggestions"]] as const).map(([tab, label]) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${
              activeTab === tab ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {label}
            {tab === "suggestions" && suggestions.length > 0 && (
              <span className="ml-1.5 text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded-full">
                {suggestions.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {activeTab === "users" && (
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="text-left py-2 px-4 text-sm font-medium">User</th>
                <th className="text-left py-2 px-4 text-sm font-medium">Role</th>
                <th className="text-left py-2 px-4 text-sm font-medium">Status</th>
                <th className="text-left py-2 px-4 text-sm font-medium">Joined</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <UserRow
                  key={user.id}
                  user={user}
                  onUpdate={(id, data) => updateMutation.mutate({ id, data })}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "audit" && (
        <div className="space-y-3">
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left py-2 px-4 font-medium">Time</th>
                  <th className="text-left py-2 px-4 font-medium">User</th>
                  <th className="text-left py-2 px-4 font-medium">Action</th>
                  <th className="text-left py-2 px-4 font-medium">Resource</th>
                  <th className="text-left py-2 px-4 font-medium">IP</th>
                </tr>
              </thead>
              <tbody>
                {auditLog.map((entry) => (
                  <tr key={entry.id} className="border-b hover:bg-muted/20">
                    <td className="py-2 px-4 text-xs text-muted-foreground whitespace-nowrap">
                      {entry.timestamp ? formatDate(entry.timestamp) : "-"}
                    </td>
                    <td className="py-2 px-4 text-xs">{entry.user_email || "-"}</td>
                    <td className="py-2 px-4">
                      <span className="text-xs bg-muted px-2 py-0.5 rounded font-mono">{entry.action}</span>
                    </td>
                    <td className="py-2 px-4 text-xs text-muted-foreground font-mono">
                      {entry.resource_type && `${entry.resource_type}:`}
                      {entry.resource_id?.slice(0, 8)}
                    </td>
                    <td className="py-2 px-4 text-xs text-muted-foreground">{entry.ip_address || "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setAuditOffset(Math.max(0, auditOffset - 50))}
              disabled={auditOffset === 0}
              className="border px-3 py-1.5 rounded-md text-sm hover:bg-muted/50 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => setAuditOffset(auditOffset + 50)}
              disabled={auditLog.length < 50}
              className="border px-3 py-1.5 rounded-md text-sm hover:bg-muted/50 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {activeTab === "suggestions" && (
        <div className="space-y-3">
          <input
            type="text"
            value={suggestionsSearch}
            onChange={(e) => setSuggestionsSearch(e.target.value)}
            placeholder="Search suggestions..."
            className="w-full border rounded-lg px-3 py-2 text-sm bg-background focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
          />
          {(() => {
            const q = suggestionsSearch.toLowerCase();
            const filtered = q
              ? suggestions.filter(
                  (s) =>
                    s.author.toLowerCase().includes(q) ||
                    s.module.toLowerCase().includes(q) ||
                    s.body.toLowerCase().includes(q)
                )
              : suggestions;

            // Group by module
            const grouped = new Map<string, SuggestionEntry[]>();
            for (const s of filtered) {
              const arr = grouped.get(s.module) || [];
              arr.push(s);
              grouped.set(s.module, arr);
            }

            if (filtered.length === 0) {
              return (
                <p className="text-sm text-muted-foreground py-8 text-center">
                  {suggestions.length === 0 ? "No suggestions yet." : "No matches."}
                </p>
              );
            }

            return Array.from(grouped.entries()).map(([mod, items]) => (
              <div key={mod}>
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground/60">
                    {mod}
                  </h3>
                  <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full text-muted-foreground">
                    {items.length}
                  </span>
                </div>
                <div className="space-y-2 mb-4">
                  {items.map((s) => (
                    <div key={s.id} className="border rounded-lg p-3 hover:bg-muted/20 transition-colors">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium">{s.author}</span>
                        <span className="text-[10px] text-muted-foreground">
                          {s.created_at ? formatDate(s.created_at) : ""}
                        </span>
                      </div>
                      <p className="text-sm text-foreground/90 whitespace-pre-wrap">{s.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            ));
          })()}
        </div>
      )}
    </div>
  );
}
