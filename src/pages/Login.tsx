import React from 'react';
import { LoginForm } from '../features/auth/LoginForm';
import { useLanguage } from '../context/LanguageContext';
export const LoginPage: React.FC = () => {
  const { t, dir, language } = useLanguage();
  const homeLabel = language === 'ar'
    ? 'العودة للصفحة الرئيسية'
    : 'Back to Home';

  return (
    <div
      className="relative flex min-h-screen flex-col items-center justify-between bg-slate-950 bg-contain bg-center bg-no-repeat p-4"
      // style={{ backgroundImage: "url('/mujeeb-splashscreen.jfif')" }}
      dir={dir}
    >
      <div className="absolute inset-0 bg-slate-950/45" />
      {/* <header className="relative z-10 w-full max-w-md py-2">
        <a href="/" className="inline-flex items-center gap-3 rounded-lg text-white transition hover:text-teal-200" aria-label={homeLabel}>
          <img src="/logo.png" alt="" className="h-11 w-11 rounded-full" />
          <span className="text-lg font-bold">مجيب | Mujeeb</span>
        </a>
      </header> */}
      <main className="relative z-10 my-6 w-full max-w-md rounded-lg bg-white/95 p-4 shadow-xl dark:bg-slate-900/95">
        {/* <h1 className="text-3xl font-bold text-gray-900 mb-2 text-center">
          {t('layout.appName')}
        </h1> */}
        <img src="/mujeeb-splashscreen.jfif" alt="Mujeeb" className="h-1/2 w-full rounded-lg" />
        <p className="my-4 text-center text-gray-600 dark:text-slate-300">
          {t('auth.welcomeTitle')}
        </p>
        <LoginForm />
        {/* <a href="/" className="mt-5 block text-center text-sm font-semibold text-teal-700 hover:underline">
          <span aria-hidden="true">← </span>{homeLabel}
        </a> */}
      </main>
      <footer className="relative z-10 w-full max-w-md py-2 text-center">
        <a href="/" className="text-sm font-medium text-slate-200 transition hover:text-white">
          {homeLabel}
        </a>
      </footer>
    </div>
  );
};
