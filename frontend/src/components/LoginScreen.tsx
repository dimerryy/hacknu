import React, { useState } from 'react';

interface Props {
  onSuccess: (token: string, locoId?: string) => void;
  engineerMode?: boolean;
}

export function LoginScreen({ onSuccess, engineerMode = false }: Props) {
  const [user, setUser]       = useState('');
  const [pass, setPass]       = useState('');
  const [error, setError]     = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !pass) {
      setError(engineerMode ? 'Введите ID локомотива и пароль' : 'Введите логин и пароль');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const token = btoa(`${user}:${pass}`);
      const res   = await fetch('/api/health', {
        headers: { Authorization: `Basic ${token}` },
      });

      if (res.ok) {
        sessionStorage.setItem('auth_token', token);
        if (engineerMode) {
          sessionStorage.setItem('engineer_loco_id', user.trim());
        }
        onSuccess(token, engineerMode ? user.trim() : undefined);
      } else if (res.status === 401) {
        setError(engineerMode ? 'Неверный ID локомотива или пароль' : 'Неверный логин или пароль');
      } else {
        setError(`Ошибка сервера: ${res.status}`);
      }
    } catch {
      setError('Нет соединения с сервером');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex items-center justify-center h-screen bg-slate-950">
      <div className="w-full max-w-sm">

        {/* Logo */}
        <div className="flex flex-col items-center mb-8 gap-3">
          <div className={`w-14 h-14 rounded-2xl flex items-center justify-center text-white font-black text-xl shadow-lg ${
            engineerMode ? 'bg-emerald-700 shadow-emerald-900/40' : 'bg-blue-600 shadow-blue-900/40'
          }`}>
            {engineerMode ? 'КМ' : 'CC'}
          </div>
          <div className="text-center">
            <div className="text-lg font-bold text-white">
              {engineerMode ? 'Кабина машиниста' : 'Центр управления'}
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              {engineerMode ? 'Бортовая система локомотива' : 'Система мониторинга локомотивов'}
            </div>
          </div>
        </div>

        {/* Card */}
        <form
          onSubmit={handleSubmit}
          className="bg-slate-900 border border-slate-800 rounded-2xl p-8 flex flex-col gap-5 shadow-2xl"
        >
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              {engineerMode ? 'ID Локомотива' : 'Логин'}
            </label>
            <input
              type="text"
              autoComplete="username"
              value={user}
              onChange={e => setUser(e.target.value)}
              disabled={loading}
              placeholder={engineerMode ? 'TE33A-017' : 'admin'}
              className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-slate-100
                         placeholder:text-slate-600 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
              Пароль
            </label>
            <input
              type="password"
              autoComplete="current-password"
              value={pass}
              onChange={e => setPass(e.target.value)}
              disabled={loading}
              placeholder="••••••••"
              className="bg-slate-800 border border-slate-700 rounded-lg px-4 py-2.5 text-sm text-slate-100
                         placeholder:text-slate-600 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {error && (
            <div className="text-xs text-red-400 bg-red-950/50 border border-red-800/50 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className={`mt-1 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm rounded-lg px-4 py-2.5 transition-colors cursor-pointer ${
              engineerMode
                ? 'bg-emerald-700 hover:bg-emerald-600'
                : 'bg-blue-600 hover:bg-blue-500'
            }`}
          >
            {loading ? 'Проверка…' : 'Войти'}
          </button>
        </form>

        <div className="text-center text-xs text-slate-700 mt-6">
          КТЖ · Цифровой двойник локомотива
        </div>
      </div>
    </div>
  );
}
