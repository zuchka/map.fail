"use client";
import Link from "next/link";
import { signOut } from "next-auth/react";

interface AppNavProps {
  user: {
    name?: string | null;
    email?: string | null;
    image?: string | null;
  };
}

export function AppNav({ user }: AppNavProps) {
  return (
    <header
      className="h-14 flex items-center justify-between px-6 border-b"
      style={{ background: "var(--card)", borderColor: "var(--border)" }}
    >
      <Link
        href="/app/dashboard"
        className="text-lg font-bold"
        style={{ fontFamily: "var(--font-serif)", color: "var(--ink)" }}
      >
        map.fail
      </Link>
      <div className="flex items-center gap-4">
        <span className="text-sm" style={{ color: "var(--fog)" }}>
          {user.name ?? user.email}
        </span>
        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="text-sm px-3 py-1 rounded-md border"
          style={{ borderColor: "var(--border)", color: "var(--fog)" }}
        >
          Sign out
        </button>
      </div>
    </header>
  );
}
