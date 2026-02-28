export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--parchment)" }}>
      <div className="w-full max-w-md px-4">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold" style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}>
            map.fail
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--fog)" }}>
            The 404 Cartographer
          </p>
        </div>
        {children}
      </div>
    </div>
  );
}
