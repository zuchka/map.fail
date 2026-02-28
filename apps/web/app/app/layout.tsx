import { requireUser } from "~/lib/auth-helpers";
import { AppNav } from "~/components/AppNav";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  return (
    <div className="min-h-screen flex flex-col">
      <AppNav user={user} />
      <main className="flex-1">{children}</main>
    </div>
  );
}
