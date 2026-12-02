import React, { useState } from 'react';
import { Bell, Download, Moon, RefreshCw, Shield, Sun } from 'lucide-react';
import { api } from '../lib/api';
import type { SystemCapabilities, ThemeMode, UserProfile } from '../types';

interface SettingsPageProps {
  user: UserProfile;
  capabilities: SystemCapabilities | null;
  onUserUpdated: (user: UserProfile) => void;
  onRefreshAll: () => Promise<void>;
  notificationPermission: NotificationPermission | 'unsupported';
  onRequestNotificationPermission: () => Promise<void>;
  onSendTestNotification: () => void;
}

export function SettingsPage({
  user,
  capabilities,
  onUserUpdated,
  onRefreshAll,
  notificationPermission,
  onRequestNotificationPermission,
  onSendTestNotification,
}: SettingsPageProps) {
  const [name, setName] = useState(user.name);
  const [timezone, setTimezone] = useState(user.timezone);
  const [dailyTaskGoal, setDailyTaskGoal] = useState(user.dailyTaskGoal);
  const [theme, setTheme] = useState<ThemeMode>(user.theme);
  const [savingProfile, setSavingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingPw, setSavingPw] = useState(false);

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    setNotice(null);
    setError(null);
    try {
      const { user: updated } = await api.updateProfile({
        name,
        timezone,
        theme,
        dailyTaskGoal: Number(dailyTaskGoal),
      });
      onUserUpdated(updated);
      setNotice('Profile and preferences saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleThemeToggle(nextTheme: ThemeMode) {
    setTheme(nextTheme);
    const { user: updated } = await api.updateProfile({ theme: nextTheme });
    onUserUpdated(updated);
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setSavingPw(true);
    setNotice(null);
    setError(null);
    try {
      await api.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setNotice('Password updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update password.');
    } finally {
      setSavingPw(false);
    }
  }

  async function handleExportData() {
    const data = await api.exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lifesync-notes-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleResetDemo() {
    await api.resetDemo();
    await onRefreshAll();
    setNotice('Demo sample data reset to initial state.');
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">Settings</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Manage your account profile, appearance, notification permissions, data export, and system configuration.
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-lg bg-teal-50 dark:bg-teal-950/40 border border-teal-200 dark:border-teal-800 text-xs text-teal-800 dark:text-teal-300">
          {notice}
        </div>
      )}
      {error && (
        <div role="alert" className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Profile & Preferences */}
      <form
        onSubmit={handleSaveProfile}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          User Profile &amp; Goals
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email Address</label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Timezone</label>
            <input
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Daily Task Goal</label>
            <input
              type="number"
              min={1}
              max={50}
              value={dailyTaskGoal}
              onChange={(e) => setDailyTaskGoal(Number(e.target.value))}
              className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 font-mono tabular-nums"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingProfile}
            className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-medium"
          >
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>

      {/* Appearance & Notifications */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Appearance</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Choose light or dark workspace mode. Saved to your user profile.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleThemeToggle('light')}
              className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-medium ${
                theme === 'light'
                  ? 'border-teal-600 bg-teal-50 text-teal-800'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Light</span>
            </button>
            <button
              type="button"
              onClick={() => handleThemeToggle('dark')}
              className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg border text-xs font-medium ${
                theme === 'dark'
                  ? 'border-teal-600 bg-teal-950/60 text-teal-300'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Dark</span>
            </button>
          </div>
        </section>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Browser Notifications
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Permission status: <span className="font-medium capitalize">{notificationPermission}</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {notificationPermission === 'default' && (
              <button
                type="button"
                onClick={onRequestNotificationPermission}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-teal-700 text-white text-xs font-medium"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Grant Permission</span>
              </button>
            )}
            {notificationPermission === 'granted' && (
              <button
                type="button"
                onClick={onSendTestNotification}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Send Test Alert</span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Password & Data Management */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {!user.isDemo && (
          <form
            onSubmit={handleChangePassword}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Change Password</h2>
            <div>
              <label className="block text-xs font-medium mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">New Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              disabled={savingPw}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-teal-700 text-white text-xs font-medium"
            >
              {savingPw ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">Data Portability</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Download a complete JSON backup of your notes, tasks, reminders, ProofVault metadata, decisions, and habits.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export My Data (JSON)</span>
            </button>
            {user.isDemo && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 text-xs font-medium"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Reset Demo Data</span>
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Configuration & External Services Disclosure */}
      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Environment &amp; Integration Status
          </h2>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs pt-2">
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Database &amp; File Persistence</dt>
            <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
              {capabilities?.firebaseConfigured
                ? 'Firebase Cloud Firestore & Storage'
                : 'Local Persistent Mode (Server SQLite + Disk File Vault)'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500 dark:text-slate-400">Gemini AI Features</dt>
            <dd className="mt-0.5 font-medium text-slate-900 dark:text-white">
              {capabilities?.geminiConfigured
                ? 'Active (Server-side Gemini 4 Hydrogen)'
                : 'Manual Fallback Active (Set GEMINI_API_KEY in Secrets for AI extraction & synthesis)'}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-slate-500 dark:text-slate-400">External Services Required for Cloud Sync &amp; Closed-App Push</dt>
            <dd className="mt-0.5 text-slate-700 dark:text-slate-300 leading-relaxed">
              Multi-device cloud sync requires Firebase Authentication, Cloud Firestore, and Firebase Storage provisioning.
              Delivering reminders while the browser is completely closed requires an external push/email relay such as Firebase Cloud Messaging (FCM), Web Push VAPID keys, or an SMTP email provider.
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
