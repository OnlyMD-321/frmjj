import { DashboardShell } from "@/components/dashboard-shell";

export default function ClubLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell section="club" title="Club Portal">
      {children}
    </DashboardShell>
  );
}
