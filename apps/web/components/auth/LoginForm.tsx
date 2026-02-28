"use client";
import { useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
    if (result?.error) {
      setError("Invalid email or password");
      setLoading(false);
    } else {
      router.push("/app/dashboard");
    }
  }

  return (
    <div className="rounded-lg border p-8" style={{ background: "var(--card)", borderColor: "var(--border)" }}>
      <h2 className="text-xl font-semibold mb-6" style={{ color: "var(--ink)" }}>
        Sign in
      </h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1" style={{ color: "var(--ink)" }}>
            Email
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2"
            style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--ink)" }}
          />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1" style={{ color: "var(--ink)" }}>
            Password
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="w-full rounded-md border px-3 py-2 text-sm focus:outline-none focus:ring-2"
            style={{ borderColor: "var(--border)", background: "var(--background)", color: "var(--ink)" }}
          />
        </div>
        {error && (
          <p className="text-sm" style={{ color: "var(--sinkhole)" }}>
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-md py-2 text-sm font-medium disabled:opacity-50 transition-opacity"
          style={{ background: "var(--gold)", color: "var(--ink)" }}
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
      <div className="mt-4 text-center text-sm" style={{ color: "var(--fog)" }}>
        Don&apos;t have an account?{" "}
        <Link href="/register" className="font-medium" style={{ color: "var(--gold)" }}>
          Register
        </Link>
      </div>
    </div>
  );
}
