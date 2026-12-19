import { redirect } from "next/navigation";
import { getCurrentAdminUser } from "@/lib/admin-auth";

export default async function TasksLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!(await getCurrentAdminUser()))
    redirect("/admin/leads/login?returnTo=/admin/tasks");
  return children;
}
