"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { useAuthStore } from "@/store/useAuthStore";

export function LoginScreen() {
  const { login } = useAuthStore();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    // Simulate network delay
    await new Promise((resolve) => setTimeout(resolve, 300));

    if (!login(username, password)) {
      setError("Invalid username or password");
      setIsLoading(false);
      return;
    }

    setIsLoading(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-background via-background to-purple-900/20 px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-sm space-y-8"
      >
        {/* Logo/Title */}
        <div className="space-y-2 text-center">
          <h1 className="text-4xl font-black text-ink">Cars24</h1>
          <p className="text-sm text-steel">AI Reel Generator</p>
        </div>

        {/* Login Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1, duration: 0.3 }}
          className="space-y-6 rounded-2xl border border-white/10 bg-surface/50 p-6 backdrop-blur-xl sm:p-8"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Username Field */}
            <div className="space-y-2">
              <label htmlFor="username" className="block text-xs font-bold uppercase tracking-wider text-steel">
                Username
              </label>
              <input
                id="username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="admin"
                className="w-full rounded-lg border border-white/10 bg-black/20 px-4 py-3 text-ink placeholder-steel/50 transition focus:border-signal focus:outline-none focus:ring-1 focus:ring-signal/50"
                disabled={isLoading}
              />
            </div>

            {/* Password Field */}
            <div className="space-y-2">
              <label htmlFor="password" className="block text-xs font-bold uppercase tracking-wider text-steel">
                Password
              </label>
              <input
                id="password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-lg border border-white/10 bg-black/20 px-4 py-3 text-ink placeholder-steel/50 transition focus:border-signal focus:outline-none focus:ring-1 focus:ring-signal/50"
                disabled={isLoading}
              />
            </div>

            {/* Error Message */}
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                className="rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-2 text-xs text-red-300"
              >
                {error}
              </motion.div>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading || !username || !password}
              className="w-full rounded-lg bg-gradient-to-r from-cyan-500 to-fuchsia-500 px-4 py-3 font-bold text-white transition hover:shadow-glow disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoading ? "Logging in..." : "Login"}
            </button>
          </form>

          {/* Demo Credentials Info */}
          <div className="space-y-2 rounded-lg border border-blue-500/20 bg-blue-500/10 p-3">
            <p className="text-xs font-bold uppercase tracking-wider text-blue-300">Demo Credentials</p>
            <p className="text-xs text-blue-200/70">
              <strong>Username:</strong> admin
            </p>
            <p className="text-xs text-blue-200/70">
              <strong>Password:</strong> password
            </p>
          </div>
        </motion.div>

        {/* Footer */}
        <p className="text-center text-xs text-steel">© 2024 Cars24. All rights reserved.</p>
      </motion.div>
    </div>
  );
}
