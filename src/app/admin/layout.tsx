import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const role = session?.user?.role;

  if (!session?.user?.id) redirect("/login?callbackUrl=/admin");
  if (role !== "ADMIN" && role !== "MODERATOR") redirect("/");

  return <AdminShell>{children}</AdminShell>;
}
