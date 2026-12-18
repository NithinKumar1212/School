import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, Lock, ShieldCheck, UserCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AuthUser } from '../types';

interface PortalLoginProps {
  onBackToSite: () => void;
  onAuthenticated: (token: string, user: AuthUser) => void;
}

interface AuthStatusResponse {
  needsSetup: boolean;
  envConfigured: boolean;
  hasAdmin: boolean;
  adminUsername: string;
  teacherCount: number;
}

export const PortalLogin: React.FC<PortalLoginProps> = ({ onBackToSite, onAuthenticated }) => {
  const [status, setStatus] = useState<AuthStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);

  // Login Form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // First-Run Setup Form
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminName, setAdminName] = useState('Dr. Rameshwar Rao (Principal)');
  const [adminPassword, setAdminPassword] = useState('');
  const [createSampleTeachers, setCreateSampleTeachers] = useState(true);
  const [teacherPassword, setTeacherPassword] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);
  const [setupDoneNotice, setSetupDoneNotice] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<AuthStatusResponse>('/api/auth/status')
      .then((res) => setStatus(res))
      .catch(() => {
        setStatus({
          needsSetup: false,
          envConfigured: false,
          hasAdmin: true,
          adminUsername: 'admin',
          teacherCount: 0,
        });
      })
      .finally(() => setLoadingStatus(false));
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleBootstrap(e: React.FormEvent) {
    e.preventDefault();
    setSetupError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        token: string;
        user: AuthUser;
        createdTeachers: Array<{ username: string; fullName: string }>;
      }>('/api/auth/bootstrap', {
        method: 'POST',
        body: JSON.stringify({
          adminUsername,
          adminName,
          adminPassword,
          createSampleTeachers,
          teacherPassword,
        }),
      });
      setSetupDoneNotice(
        res.createdTeachers.length > 0
          ? `Portal initialized with sample teacher accounts (${res.createdTeachers.map((t) => t.username).join(', ')}).`
          : 'Admin account initialized.'
      );
      onAuthenticated(res.token, res.user);
    } catch (err) {
      setSetupError(err instanceof Error ? err.message : 'Setup failed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <span className="font-display text-lg font-bold text-[#0b1f3a]">
            Sai Vineeth Education Institution
          </span>
          <button
            type="button"
            onClick={onBackToSite}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Public Website
          </button>
        </div>
      </div>

      <div className="mx-auto grid max-w-5xl grid-cols-1 gap-10 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:py-16">
        {/* Role Access Guide */}
        <div className="flex flex-col justify-between lg:col-span-5">
          <div>
            <p className="text-sm font-semibold text-amber-700">Restricted Academic Portal</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#0b1f3a]">
              Faculty & Administration Sign In
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              All portal routes enforce strict server-side role verification. Sign in with your institutional
              credentials to access your designated workspace.
            </p>

            <div className="mt-8 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              <div className="p-5">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#0b1f3a]">
                  <ShieldCheck className="h-4 w-4 text-amber-700" />
                  <span>Administration Portal (Super-Admin)</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Full institutional access: manage students, mark attendance &amp; exam marks across all cohorts,
                  create admin &amp; faculty accounts, configure cohorts &amp; fees, and manage website CMS.
                </p>
              </div>
              <div className="p-5">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#0b1f3a]">
                  <UserCheck className="h-4 w-4 text-amber-700" />
                  <span>Teacher Portal (Assigned Classes Only)</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  View assigned schedule, mark daily student attendance, and enter term exam marks strictly for your
                  assigned classes and subjects.
                </p>
              </div>
            </div>
          </div>

          {status && !status.needsSetup && status.teacherCount > 0 && (
            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-100 p-4 text-xs text-slate-700">
              <p className="font-semibold text-[#0b1f3a]">Registered Portal Accounts</p>
              <p className="mt-1">
                Admin username: <span className="font-mono font-semibold">{status.adminUsername}</span> · Active
                teachers: <span className="font-mono font-semibold">{status.teacherCount}</span> (sample usernames:{' '}
                <span className="font-mono">ananya.sharma</span>, <span className="font-mono">rajesh.iyer</span>)
              </p>
            </div>
          )}
        </div>

        {/* Auth Form Card */}
        <div className="lg:col-span-7">
          {loadingStatus ? (
            <div className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white p-8" />
          ) : status?.needsSetup ? (
            <form
              onSubmit={handleBootstrap}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="flex items-center gap-2.5 text-amber-700">
                <KeyRound className="h-5 w-5" />
                <span className="text-xs font-semibold">First-Run Portal Initialization</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#0b1f3a]">
                Claim Super-Admin Account
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Set your initial Super-Admin password to activate the portal. Passwords are hashed on the server and
                this setup locks permanently once claimed.
              </p>

              {setupError && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {setupError}
                </div>
              )}

              <div className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Admin Username</label>
                    <input
                      type="text"
                      required
                      value={adminUsername}
                      onChange={(e) => setAdminUsername(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#0b1f3a] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Principal / Admin Name</label>
                    <input
                      type="text"
                      required
                      value={adminName}
                      onChange={(e) => setAdminName(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0b1f3a] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Choose Super-Admin Password (min. 6 characters) *
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Enter a strong password"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0b1f3a] focus:outline-none"
                  />
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={createSampleTeachers}
                      onChange={(e) => setCreateSampleTeachers(e.target.checked)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0b1f3a]"
                    />
                    <span className="text-xs leading-relaxed text-slate-700">
                      <strong className="block text-sm text-[#0b1f3a]">
                        Also create 2 pre-assigned Faculty accounts for testing
                      </strong>
                      Creates <span className="font-mono font-semibold">ananya.sharma</span> (Mathematics & Physics)
                      and <span className="font-mono font-semibold">rajesh.iyer</span> (Computer Science &
                      Chemistry) with class assignments ready.
                    </span>
                  </label>

                  {createSampleTeachers && (
                    <div className="mt-3">
                      <label className="block text-xs font-semibold text-slate-700">
                        Initial Password for Sample Teachers (min. 6 characters) *
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={teacherPassword}
                        onChange={(e) => setTeacherPassword(e.target.value)}
                        placeholder="Password for ananya.sharma & rajesh.iyer"
                        className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-[#0b1f3a] focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#0b1f3a] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#132d52] disabled:opacity-60"
                >
                  {submitting ? 'Initializing Portal...' : 'Initialize Portal & Sign In as Admin'}
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={handleLogin}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
            >
              <div className="flex items-center gap-2 text-amber-700">
                <Lock className="h-4 w-4" />
                <span className="text-xs font-semibold">Role-Based Portal Authentication</span>
              </div>
              <h2 className="mt-2 font-display text-2xl font-bold text-[#0b1f3a]">
                Sign In to Your Account
              </h2>

              {setupDoneNotice && (
                <div className="mt-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                  <span>{setupDoneNotice}</span>
                </div>
              )}

              {loginError && (
                <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {loginError}
                </div>
              )}

              <div className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Username</label>
                  <input
                    type="text"
                    required
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin or ananya.sharma"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0b1f3a] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <input
                    type="password"
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0b1f3a] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-lg bg-[#0b1f3a] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#132d52] disabled:opacity-60"
                >
                  {submitting ? 'Verifying Credentials...' : 'Sign In to Portal'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
