import React, { useState } from 'react';
import { PhotoItem } from '../types/photo';
import { X, Lock, ExternalLink, RefreshCw, AlertCircle, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { AdminDashboard } from './AdminDashboard';
import { loginAdmin, logoutAdmin } from '../services/adminAuth';
import { useNavigate } from 'react-router-dom';

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  photos: PhotoItem[];
  isAdmin: boolean;
  setIsAdmin: (isAdmin: boolean) => void;
}

export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  photos,
  isAdmin,
  setIsAdmin,
}) => {
  const navigate = useNavigate();
  const [passcode, setPasscode] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  if (!isOpen) return null;

  const handleLogout = async () => {
    await logoutAdmin('unauthenticated');
    setIsAdmin(false);
    onClose();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handlePasscodeSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim()) {
      setLoginError('يرجى إدخال رمز الدخول.');
      return;
    }
    setIsLoggingIn(true);
    setLoginError('');
    try {
      await loginAdmin(passcode);
      setPasscode('');
      setIsAdmin(true);
    } catch (err: any) {
      setLoginError(err?.userMessage || err?.message || 'رمز الدخول غير صحيح.');
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#050A14]/75 backdrop-blur-xl overflow-y-auto">
      <div className="relative w-full max-w-4xl max-h-[92vh] luxury-glass-modal rounded-3xl flex flex-col overflow-hidden text-right">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-white/10 flex items-center justify-between bg-white/[0.03]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl glass-icon-box-blue flex items-center justify-center text-sky-300">
              <Lock className="w-5 h-5 glass-icon" />
            </div>
            <div>
              <h3 className="text-lg sm:text-xl font-extrabold text-white">
                لوحة تحكم المشرف — Al Mekawy Home UPVC
              </h3>
              <p className="text-xs text-slate-300/80">
                رفع دائم عبر Cloudinary ومزامنة فورية عبر Firestore
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onClose();
                navigate('/developer');
              }}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-slate-200 text-xs font-bold border border-white/14 transition-colors"
            >
              <span>فتح في صفحة مستقلة</span>
              <ExternalLink className="w-3 h-3 glass-icon" />
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-white/[0.07] hover:bg-white/[0.15] text-slate-300 hover:text-white border border-white/12 transition-colors"
            >
              <X className="w-5 h-5 glass-icon" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!isAdmin ? (
            <div className="max-w-md mx-auto py-10 text-right space-y-5">
              <div className="text-center">
                <div className="w-16 h-16 mx-auto rounded-2xl glass-icon-box-blue flex items-center justify-center text-sky-300 mb-3">
                  <Lock className="w-8 h-8 glass-icon" />
                </div>
                <h4 className="text-lg font-bold text-white mb-1">تسجيل دخول المشرف</h4>
                <p className="text-xs text-slate-300/80">
                  أدخل رمز الدخول للوصول إلى لوحة إدارة الصور
                </p>
              </div>

              <form onSubmit={handlePasscodeSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    رمز الدخول:
                  </label>
                  <div className="relative">
                    <input
                      type={showPasscode ? 'text' : 'password'}
                      inputMode="numeric"
                      value={passcode}
                      onChange={(e) => setPasscode(e.target.value)}
                      placeholder="••••••"
                      className="w-full pr-4 pl-12 py-3 rounded-xl bg-white/[0.05] border border-white/14 text-white placeholder-slate-500 focus:outline-none focus:border-sky-400/60 text-sm tracking-widest text-center font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPasscode(!showPasscode)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-white"
                      title={showPasscode ? 'إخفاء' : 'إظهار'}
                    >
                      {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {loginError && (
                  <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{loginError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full py-3.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/45 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isLoggingIn ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>جاري التحقق...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4" />
                      <span>دخول</span>
                    </>
                  )}
                </button>
              </form>
            </div>
          ) : (
            <AdminDashboard photos={photos} onLogout={handleLogout} onGoHome={onClose} />
          )}
        </div>
      </div>
    </div>
  );
};
