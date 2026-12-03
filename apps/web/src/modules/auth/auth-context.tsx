'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { apiFetch, clearSession, reportError } from '../../lib/api-client';
type Branch = { id: string | number; code: string; name: string };
type BranchAccess = { branchId: number; roles: string[]; permissions: string[] };
type Profile = {
  id: string | number;
  username: string;
  name: string;
  roles: string[];
  branches: Branch[];
  access: BranchAccess[];
};
type Context = {
  user: Profile | null;
  branch: Branch | null;
  roles: string[];
  permissions: string[];
  can: (...required: string[]) => boolean;
  setBranch: (branch: Branch) => void;
  logout: () => Promise<void>;
  loading: boolean;
};
const AuthContext = createContext<Context | null>(null);
const EMPTY: string[] = [];
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [branch, setBranchState] = useState<Branch | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();
  useEffect(() => {
    apiFetch<{ data: Profile }>('/auth/me')
      .then(({ data }) => {
        setUser(data);
        const saved = localStorage.getItem('active_branch_id');
        const selected = data.branches.find((x) => String(x.id) === saved) ?? data.branches[0] ?? null;
        if (selected) {
          localStorage.setItem('active_branch_id', String(selected.id));
          setBranchState(selected);
        }
      })
      .catch((e) => {
        reportError(e, 'AuthContext.loadProfile');
        if (pathname != '/login') router.replace('/login');
      })
      .finally(() => setLoading(false));
  }, [pathname, router]);
  function setBranch(value: Branch) {
    localStorage.setItem('active_branch_id', String(value.id));
    setBranchState(value);
  }
  async function logout() {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } finally {
      clearSession();
      router.replace('/login');
    }
  }
  const currentAccess = user?.access?.find((x) => String(x.branchId) === String(branch?.id));
  const roles = currentAccess?.roles ?? EMPTY;
  const permissions = currentAccess?.permissions ?? EMPTY;
  const can = (...required: string[]) => required.every((permission) => permissions.includes(permission));

  return (
    <AuthContext.Provider value={{ user, branch, roles, permissions, can, setBranch, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
}
export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth requiere AuthProvider');
  return value;
}
