'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/use-auth-store';
import { AuthTokenResponse } from '@mercantix/contracts';
import { Lock, Mail, Loader2, AlertCircle } from 'lucide-react';

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await apiClient<AuthTokenResponse>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      setAuth(response.user, response.accessToken);
      router.push('/products');
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto py-14">
      <div className="bg-surface border border-edge rounded-2xl p-7 space-y-6">
        <div>
          <h1 className="font-display text-[26px] font-bold text-ink tracking-tight">Sign in</h1>
          <p className="text-[13px] text-ink-secondary mt-1">Access your orders and saved bag</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-[13px] text-danger bg-danger/10 border border-danger/20 p-3 rounded-lg">
            <AlertCircle className="h-4 w-4 flex-shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Email</label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" strokeWidth={1.5} />
              <input
                type="email"
                required
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full pl-9 pr-3 h-10 bg-canvas border border-edge text-[13px] text-ink placeholder:text-ink-muted rounded-lg focus:outline-none focus:border-ink transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Password</label>
            <div className="relative">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-muted" strokeWidth={1.5} />
              <input
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-9 pr-3 h-10 bg-canvas border border-edge text-[13px] text-ink placeholder:text-ink-muted rounded-lg focus:outline-none focus:border-ink transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-10 bg-accent hover:bg-accent-hover text-white text-[13px] font-medium rounded-lg flex items-center justify-center gap-2 transition-colors duration-150 ease-craft"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
          </button>
        </form>

        <p className="text-center text-[12px] text-ink-muted pt-3 border-t border-edge">
          New to Mercantix?{' '}
          <Link href="/register" className="text-accent hover:text-accent-hover font-medium">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
