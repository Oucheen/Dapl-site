import type { Metadata } from "next";
import { AdminRuntimeShell } from "@/components/admin/admin-runtime-shell";
import { WorkProvider } from "./tasks/client";

export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminRuntimeShell><WorkProvider>{children}</WorkProvider></AdminRuntimeShell>;
}
