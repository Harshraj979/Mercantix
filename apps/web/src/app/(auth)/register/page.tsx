'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/lib/api-client';
import { useAuthStore } from '@/store/use-auth-store';
import { AuthTokenResponse, RoleName } from '@mercantix/contracts';
import { Lock, Mail, Store, User, Loader2, AlertCircle } from 'lucide-react';

export default function RegisterPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<RoleName>(RoleName.BUYER);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await apiClient<AuthTokenResponse>('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, role }),
      });

      setAuth(response.user, response.accessToken);
      if (role === RoleName.VENDOR) {
        router.push('/vendor/apply');
      } else {
        router.push('/products');
      }
    } catch (err: any) {
      setError(err?.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-sm mx-auto py-14">
      <div className="bg-surface border border-edge rounded-2xl p-7 space-y-6">
        <div>
          <h1 className="font-display text-[26px] font-bold text-ink tracking-tight">Create account</h1>
          <p className="text-[13px] text-ink-secondary mt-1">Join as a shopper or open a store</p>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-[13px] text-danger bg-danger/10 border border-danger/20 p-3 rounded-lg">
            <AlertCircle className="h-4 w-4 flex-shrink-0" strokeWidth={1.5} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleRegister} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole(RoleName.BUYER)}
              className={`p-3 rounded-lg border text-center flex flex-col items-center gap-1.5 transition-colors duration-150 ease-craft ${
                role === RoleName.BUYER
                  ? 'border-ink bg-ink text-surface'
                  : 'border-edge bg-canvas text-ink-secondary hover:border-ink/40'
              }`}
            >
              <User className="h-4 w-4" strokeWidth={1.5} />
              <span className="text-[12px] font-medium">Shopper</span>
            </button>

            <button
              type="button"
              onClick={() => setRole(RoleName.VENDOR)}
              className={`p-3 rounded-lg border text-center flex flex-col items-center gap-1.5 transition-colors duration-150 ease-craft ${
                role === RoleName.VENDOR
                  ? 'border-ink bg-ink text-surface'
                  : 'border-edge bg-canvas text-ink-secondary hover:border-ink/40'
              }`}
            >
              <Store className="h-4 w-4" strokeWidth={1.5} />
              <span className="text-[12px] font-medium">Seller</span>
            </button>
          </div>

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
            <label className="block text-[12px] font-medium text-ink-secondary mb-1.5">Password (min. 8 chars)</label>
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
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Create account'}
          </button>
        </form>

        <p className="text-center text-[12px] text-ink-muted pt-3 border-t border-edge">
          Already have an account?{' '}
          <Link href="/login" className="text-accent hover:text-accent-hover font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
