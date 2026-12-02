import type { ReactNode } from 'react';
import { AuthProvider } from '../../modules/auth/auth-context';
import { AdminShell } from '../../modules/administration/admin-shell';
export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AdminShell>{children}</AdminShell>
    </AuthProvider>
  );
}
