import { useState } from 'react';
import { Download, MoreVertical, PlusSquare, Share, X } from 'lucide-react';
import appIconUrl from '@/src/assets/images/app_icon_emblem_1798574424508.jpg';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) return;
      return;
    }
    setShowGuide(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label="تثبيت اللعبة كتطبيق"
        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/12 bg-white/5 px-3 text-xs font-medium text-slate-200 hover:bg-white/10 hover:text-white active:scale-95 transition cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <Download className="h-3.5 w-3.5 text-amber-300" />
        <span>تثبيت</span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          onClick={() => setShowGuide(false)}
        >
          <div
            dir="rtl"
            className="animate-overlay-in w-full max-w-sm rounded-2xl border border-white/12 bg-[#0b1026] p-6 text-right shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <img
                  src={appIconUrl}
                  alt="شعار صائد النجوم"
                  className="h-11 w-11 shrink-0 rounded-xl border border-amber-300/40 object-cover shadow-[0_6px_18px_rgba(245,158,11,0.25)]"
                />
                <div>
                  <h3
                    id="pwa-install-title"
                    className="font-display text-lg font-extrabold text-white leading-tight"
                  >
                    تثبيت صائد النجوم على هاتفك
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    افتح رابط اللعبة مباشرة في المتصفح ثم اتبع الخطوة المناسبة لجهازك:
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="إغلاق"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white/10 hover:text-white transition cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div
                className={`rounded-xl border p-3.5 ${
                  isIOS
                    ? 'border-amber-400/35 bg-amber-400/5'
                    : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <div className="font-display text-sm font-bold text-amber-300">
                  آيفون (Safari)
                </div>
                <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
                  <li className="flex items-center gap-2">
                    <span>1. اضغط على زر المشاركة</span>
                    <Share className="h-3.5 w-3.5 shrink-0 text-sky-300" />
                    <span>في شريط المتصفح.</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <span>2. اختر</span>
                    <PlusSquare className="h-3.5 w-3.5 shrink-0 text-slate-200" />
                    <strong className="text-white">إضافة إلى الشاشة الرئيسية</strong>.
                  </li>
                  <li>3. اضغط <strong className="text-white">إضافة</strong> للتثبيت.</li>
                </ol>
              </div>

              <div
                className={`rounded-xl border p-3.5 ${
                  !isIOS
                    ? 'border-amber-400/35 bg-amber-400/5'
                    : 'border-white/10 bg-white/[0.03]'
                }`}
              >
                <div className="font-display text-sm font-bold text-amber-300">
                  أندرويد (Chrome)
                </div>
                <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-300">
                  <li className="flex items-center gap-2">
                    <span>1. اضغط على قائمة المتصفح</span>
                    <MoreVertical className="h-3.5 w-3.5 shrink-0 text-slate-200" />
                    <span>في الأعلى.</span>
                  </li>
                  <li>
                    2. اختر <strong className="text-white">تثبيت التطبيق</strong> أو{' '}
                    <strong className="text-white">إضافة إلى الشاشة الرئيسية</strong>.
                  </li>
                </ol>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-amber-400 px-4 py-2 font-display text-sm font-extrabold text-slate-950 hover:bg-amber-300 transition cursor-pointer"
            >
              حسنًا
            </button>
          </div>
        </div>
      )}
    </>
  );
}
