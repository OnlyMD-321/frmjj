import { DashboardShell } from "@/components/dashboard-shell";

export default function LeagueLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell section="league" title="League Portal">
      {children}
    </DashboardShell>
  );
}
