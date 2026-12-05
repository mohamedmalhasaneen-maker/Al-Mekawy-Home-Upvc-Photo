import React, { useState } from 'react';
import { PhotoItem } from '../types/photo';
import { X, Lock, ExternalLink, RefreshCw, AlertCircle } from 'lucide-react';
import { AdminDashboard } from './AdminDashboard';
import { loginAdminWithGoogle, logoutAdmin } from '../services/adminAuth';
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
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState('');

  if (!isOpen) return null;

  const handleLogout = async () => {
    await logoutAdmin('unauthenticated');
    setIsAdmin(false);
    onClose();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoogleSignIn = async () => {
    setIsLoggingIn(true);
    setLoginError('');
    try {
      await loginAdminWithGoogle();
      setIsAdmin(true);
    } catch (err: any) {
      setLoginError(err?.userMessage || err?.message || 'تعذر تسجيل الدخول.');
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
                رفع دائم عبر Cloudinary ومزامنة موثقة عبر Firestore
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
            <div className="max-w-md mx-auto py-12 text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-2xl glass-icon-box-blue flex items-center justify-center text-sky-300 mb-3">
                <Lock className="w-8 h-8 glass-icon" />
              </div>
              <h4 className="text-lg font-bold text-white">تسجيل الدخول مطلوب</h4>
              <p className="text-xs text-slate-300/80">
                لوحة الإدارة مخصصة فقط للمطور المصرح له. سجّل الدخول بحساب Google المعتمد للمتابعة.
              </p>

              {loginError && (
                <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-center gap-2 text-right">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{loginError}</span>
                </div>
              )}

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={isLoggingIn}
                className="w-full py-3.5 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isLoggingIn ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-sky-600" />
                    <span>جاري التحقق...</span>
                  </>
                ) : (
                  <span>تسجيل الدخول بحساب Google للمطور</span>
                )}
              </button>

              <button
                onClick={() => {
                  onClose();
                  navigate('/developer');
                }}
                className="w-full py-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/14 text-slate-200 font-bold text-xs transition-all"
              >
                الانتقال إلى صفحة إعدادات المطور (/developer)
              </button>
            </div>
          ) : (
            <AdminDashboard photos={photos} onLogout={handleLogout} onGoHome={onClose} />
          )}
        </div>
      </div>
    </div>
  );
};
