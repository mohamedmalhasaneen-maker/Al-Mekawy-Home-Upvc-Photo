import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Home,
  LogOut,
  Plus,
  Trash2,
  Edit3,
  Upload,
  Layers,
  Image as ImageIcon,
  ShieldCheck,
  Search,
  Check,
  X,
  Sparkles,
  PhoneCall,
  Phone,
  Globe,
  Wifi,
  WifiOff,
  HardDrive,
  Database,
  Clock,
  Smartphone,
} from 'lucide-react';
import { getIsAdmin, loginAdmin, logoutAdmin, subscribeAdminAuth } from '../services/adminAuth';

import {
  PhotoItem,
  PhotoCategory,
  ProductColor,
  CATEGORIES,
  PRODUCT_COLORS,
} from '../types/photo';
import {
  uploadProductPhoto,
  deleteProductPhoto,
  updatePhotoMetadata,
  subscribeToPhotos,
} from '../services/photoService';
import {
  PublishingSettings,
  DEFAULT_PUBLISHING_SETTINGS,
  subscribeToPublishingSettings,
  savePublishingSettings,
} from '../services/settingsService';
import {
  ContactConfig,
  DEFAULT_CONTACT_CONFIG,
  subscribeToContactConfig,
  saveContactConfig,
} from '../services/contactService';
import {
  OfflineDiagnostics,
  getOfflineDiagnostics,
  clearLocalCachesOnly,
  subscribeToCacheChanges,
  updateLastSyncTimestamp,
  formatBytes,
} from '../services/offlineCacheService';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { LuxuryBackdrop } from '../components/LuxuryBackdrop';

const OFFICIAL_LOGO_URL = '/assets/aistudio/491860561_122202906014188380_8332700486618369108_n_4374716b.jpg';

export const DeveloperPage: React.FC = () => {
  const navigate = useNavigate();

  // Auth State
  const [isAdmin, setIsAdmin] = useState<boolean>(() => getIsAdmin());
  const [authCredential, setAuthCredential] = useState('');
  const [isVerifyingAuth, setIsVerifyingAuth] = useState(false);
  const [authError, setAuthError] = useState('');
  const [showAuthSecret, setShowAuthSecret] = useState(false);

  // Photos State
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [publishingSettings, setPublishingSettings] = useState<PublishingSettings>(DEFAULT_PUBLISHING_SETTINGS);
  const [categoryFilter, setCategoryFilter] = useState<PhotoCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Selection state for batch deletion / publishing
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);

  // Upload state (Supports multiple unlimited images)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [filePreviews, setFilePreviews] = useState<{ file: File; previewUrl: string }[]>([]);
  const [uploadCategory, setUploadCategory] = useState<PhotoCategory>('windows');
  const [uploadColor, setUploadColor] = useState<ProductColor>('white');
  const [uploadTitle, setUploadTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStepText, setUploadStepText] = useState('');
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error' | 'partial'>('idle');
  const [uploadErrorMessage, setUploadErrorMessage] = useState('');
  const [errorDetails, setErrorDetails] = useState('');
  const [currentFileIndex, setCurrentFileIndex] = useState(0);

  // Delete modal state
  const [photoToDelete, setPhotoToDelete] = useState<PhotoItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);

  // Edit modal state
  const [photoToEdit, setPhotoToEdit] = useState<PhotoItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<PhotoCategory>('windows');
  const [editColor, setEditColor] = useState<ProductColor>('white');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // Color Filter state for admin list
  const [colorFilter, setColorFilter] = useState<ProductColor | 'all'>('all');

  // Contact & Offline Diagnostics management state
  const [adminActiveTab, setAdminActiveTab] = useState<'photos' | 'contact' | 'offline'>('photos');
  const [contactConfig, setContactConfig] = useState<ContactConfig>(DEFAULT_CONTACT_CONFIG);
  const [isSavingContact, setIsSavingContact] = useState(false);
  const [contactSuccessMsg, setContactSuccessMsg] = useState('');
  const [contactErrorMsg, setContactErrorMsg] = useState('');

  // PWA & Offline Diagnostics state
  const { isOnline } = useOnlineStatus();
  const [diagnostics, setDiagnostics] = useState<OfflineDiagnostics | null>(null);
  const [isRefreshingDiagnostics, setIsRefreshingDiagnostics] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [cacheNoticeMsg, setCacheNoticeMsg] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Load PWA & Offline diagnostics on mount, tab change, and cache updates
  const refreshDiagnostics = async () => {
    setIsRefreshingDiagnostics(true);
    try {
      const data = await getOfflineDiagnostics();
      setDiagnostics(data);
    } finally {
      setIsRefreshingDiagnostics(false);
    }
  };

  useEffect(() => {
    refreshDiagnostics();
    const unsubCache = subscribeToCacheChanges(() => {
      refreshDiagnostics();
    });
    return () => unsubCache();
  }, [adminActiveTab]);

  const handleManualSyncRefresh = async () => {
    setCacheNoticeMsg('');
    if (isOnline) {
      await updateLastSyncTimestamp();
    }
    await refreshDiagnostics();
    setCacheNoticeMsg(
      isOnline
        ? 'تم تحديث الإحصائيات وتوقيت المزامنة المحلية بنجاح.'
        : 'تم تحديث قراءة التخزين المحلي (أنت حاليًا بدون إنترنت).'
    );
    setTimeout(() => setCacheNoticeMsg(''), 4000);
  };

  const handleClearLocalCache = async () => {
    const confirmed = window.confirm(
      'هل تريد مسح الكاش المحلي من هذا الجهاز فقط؟\nملاحظة: لن يتم حذف أي صور أو بيانات من Firebase أو Cloudinary.'
    );
    if (!confirmed) return;

    setIsClearingCache(true);
    setCacheNoticeMsg('');
    try {
      await clearLocalCachesOnly();
      await refreshDiagnostics();
      setCacheNoticeMsg('تم مسح الكاش المحلي بنجاح دون التأثير على الصور المحفوظة في السحابة.');
      setTimeout(() => setCacheNoticeMsg(''), 5000);
    } finally {
      setIsClearingCache(false);
    }
  };

  // Subscribe to persistent admin authentication
  useEffect(() => {
    const unsubscribe = subscribeAdminAuth((adminState) => {
      setIsAdmin(adminState);
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to publishing settings
  useEffect(() => {
    const unsubscribeSettings = subscribeToPublishingSettings((settings) => {
      setPublishingSettings(settings);
    });
    return () => unsubscribeSettings();
  }, []);

  // Subscribe to contact config
  useEffect(() => {
    const unsubscribeContact = subscribeToContactConfig((cfg) => {
      setContactConfig(cfg);
    });
    return () => unsubscribeContact();
  }, []);

  const handleAddPhone = () => {
    const newPhones = [
      ...contactConfig.phones,
      { id: 'phone-' + Date.now(), number: '', label: 'رقم جديد' },
    ];
    setContactConfig({ ...contactConfig, phones: newPhones });
  };

  const handleUpdatePhone = (index: number, field: 'number' | 'label', value: string) => {
    const newPhones = [...contactConfig.phones];
    newPhones[index] = { ...newPhones[index], [field]: value };
    setContactConfig({ ...contactConfig, phones: newPhones });
  };

  const handleDeletePhone = (index: number) => {
    const newPhones = contactConfig.phones.filter((_, idx) => idx !== index);
    setContactConfig({ ...contactConfig, phones: newPhones });
  };

  const handleAddSocial = () => {
    const newSocials = [
      ...contactConfig.socials,
      { id: 'soc-' + Date.now(), platform: 'other' as const, name: 'منصة جديدة', url: 'https://' },
    ];
    setContactConfig({ ...contactConfig, socials: newSocials });
  };

  const handleUpdateSocial = (index: number, field: 'name' | 'url' | 'platform', value: any) => {
    const newSocials = [...contactConfig.socials];
    newSocials[index] = { ...newSocials[index], [field]: value };
    setContactConfig({ ...contactConfig, socials: newSocials });
  };

  const handleDeleteSocial = (index: number) => {
    const newSocials = contactConfig.socials.filter((_, idx) => idx !== index);
    setContactConfig({ ...contactConfig, socials: newSocials });
  };

  const handleSaveContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingContact(true);
    setContactSuccessMsg('');
    setContactErrorMsg('');
    try {
      await saveContactConfig(contactConfig);
      setContactSuccessMsg('تم حفظ وتحديث أرقام التواصل وروابط السوشيال ميديا بنجاح في Firebase.');
      setTimeout(() => setContactSuccessMsg(''), 4000);
    } catch (err: any) {
      setContactErrorMsg(err?.message || 'فشل حفظ إعدادات التواصل.');
    } finally {
      setIsSavingContact(false);
    }
  };

  // Fetch photos only if admin is verified
  useEffect(() => {
    if (!isAdmin) {
      setPhotos([]);
      return;
    }

    const unsubscribePhotos = subscribeToPhotos((items) => {
      setPhotos(items);
    });
    return () => unsubscribePhotos();
  }, [isAdmin]);

  // Auth Submit handler
  const handleVerifyAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authCredential.trim()) {
      setAuthError('يرجى إدخال كلمة المرور أو رمز التحقق.');
      return;
    }

    setIsVerifyingAuth(true);
    setAuthError('');

    try {
      await loginAdmin(authCredential);
      setAuthCredential('');
    } catch (err: any) {
      setAuthError(err?.message || 'بيانات الاعتماد غير صحيحة. يرجى إعادة المحاولة.');
    } finally {
      setIsVerifyingAuth(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin();
  };

  // Multiple files selection
  const addFiles = (files: FileList | File[]) => {
    const validImageFiles = Array.from(files).filter((file) => file.type.startsWith('image/'));
    if (validImageFiles.length === 0) return;

    setUploadStatus('idle');
    setUploadErrorMessage('');
    setErrorDetails('');

    const newSelected = [...selectedFiles, ...validImageFiles];
    setSelectedFiles(newSelected);

    validImageFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        setFilePreviews((prev) => [
          ...prev,
          { file, previewUrl: reader.result as string },
        ]);
      };
      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      addFiles(e.target.files);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      addFiles(e.dataTransfer.files);
    }
  };

  const removeSelectedFile = (index: number) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== index));
    setFilePreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const clearAllSelectedFiles = () => {
    setSelectedFiles([]);
    setFilePreviews([]);
    setUploadStatus('idle');
    setUploadErrorMessage('');
    setErrorDetails('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Upload handler for unlimited images sequentially
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setUploadErrorMessage('يرجى اختيار صورة واحدة على الأقل من جهازك.');
      setUploadStatus('error');
      return;
    }

    setIsUploading(true);
    setUploadStatus('idle');
    setUploadErrorMessage('');
    setErrorDetails('');
    setCurrentFileIndex(0);

    const totalCount = selectedFiles.length;
    const successfullyUploaded: string[] = [];
    const errorsList: string[] = [];

    for (let i = 0; i < totalCount; i++) {
      const file = selectedFiles[i];
      setCurrentFileIndex(i + 1);

      const basePercent = Math.round((i / totalCount) * 100);
      setUploadProgress(basePercent);
      setUploadStepText(`جاري رفع الصورة (${i + 1} من ${totalCount}): ${file.name}...`);

      try {
        const titleForThisPhoto =
          uploadTitle.trim()
            ? (totalCount > 1 ? `${uploadTitle.trim()} - (${i + 1})` : uploadTitle.trim())
            : file.name.replace(/\.[^/.]+$/, '');

        await uploadProductPhoto({
          file,
          category: uploadCategory,
          color: uploadColor,
          title: titleForThisPhoto,
          onProgress: (percent, stepText) => {
            const currentItemWeight = 100 / totalCount;
            const overallPercent = Math.min(
              99,
              Math.round(basePercent + (percent / 100) * currentItemWeight)
            );
            setUploadProgress(overallPercent);
            if (stepText) {
              setUploadStepText(`[${i + 1}/${totalCount}] ${stepText}`);
            }
          },
        });

        successfullyUploaded.push(file.name);
      } catch (err: any) {
        console.error(`Failed uploading file [${i + 1}/${totalCount}] ${file.name}:`, err);
        const directMsg = err?.cloudinaryMessage || err?.message || 'فشل رفع الصورة إلى Cloudinary.';
        errorsList.push(`ملف ${file.name}: ${directMsg}`);
      }
    }

    setIsUploading(false);
    setUploadProgress(100);

    if (successfullyUploaded.length === totalCount) {
      setUploadStatus('success');
      setUploadStepText(`تم رفع جميع الصور (${totalCount} صور) بنجاح ونشرها في المعرض.`);
      setSelectedFiles([]);
      setFilePreviews([]);
      setUploadTitle('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } else if (successfullyUploaded.length > 0) {
      setUploadStatus('partial');
      setUploadErrorMessage(
        `تم رفع ${successfullyUploaded.length} صور من أصل ${totalCount}. فشل ${errorsList.length} صور.`
      );
      setErrorDetails(errorsList.join('\n'));
    } else {
      setUploadStatus('error');
      setUploadErrorMessage(errorsList[0] || 'فشل رفع الصور.');
      setErrorDetails(errorsList.join('\n'));
    }
  };

  // Toggle single photo publication (unpublish/publish without deleting)
  const togglePhotoPublish = async (photoId: string) => {
    const isUnpublished = publishingSettings.unpublishedPhotoIds.includes(photoId);
    const updatedList = isUnpublished
      ? publishingSettings.unpublishedPhotoIds.filter((id) => id !== photoId)
      : [...publishingSettings.unpublishedPhotoIds, photoId];

    try {
      await savePublishingSettings({ unpublishedPhotoIds: updatedList });
    } catch (err) {
      console.error('Failed to update publication status:', err);
      alert('حدث خطأ أثناء تحديث حالة النشر.');
    }
  };

  // Publish all filtered photos
  const publishAllFiltered = async () => {
    const filteredIds = new Set(filteredPhotos.map((p) => p.id));
    const updatedList = publishingSettings.unpublishedPhotoIds.filter((id) => !filteredIds.has(id));
    try {
      await savePublishingSettings({ unpublishedPhotoIds: updatedList });
    } catch (err) {
      alert('حدث خطأ أثناء النشر.');
    }
  };

  // Unpublish all filtered photos
  const unpublishAllFiltered = async () => {
    const filteredIds = filteredPhotos.map((p) => p.id);
    const updatedList = Array.from(new Set([...publishingSettings.unpublishedPhotoIds, ...filteredIds]));
    try {
      await savePublishingSettings({ unpublishedPhotoIds: updatedList });
    } catch (err) {
      alert('حدث خطأ أثناء إيقاف النشر.');
    }
  };

  // Delete single photo permanently
  const confirmDelete = async () => {
    if (!photoToDelete) return;
    setIsDeleting(true);
    try {
      await deleteProductPhoto(photoToDelete);
      setPhotoToDelete(null);
    } catch (err) {
      console.error('Delete error:', err);
      alert('تعذر حذف الصورة من قاعدة البيانات.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Batch delete selected photos
  const handleBatchDelete = async () => {
    if (selectedPhotoIds.length === 0) return;
    if (!window.confirm(`هل أنت متأكد من حذف ${selectedPhotoIds.length} صورة نهائياً؟`)) return;

    setIsBatchDeleting(true);
    try {
      const photosToDelete = photos.filter((p) => selectedPhotoIds.includes(p.id));
      for (const p of photosToDelete) {
        await deleteProductPhoto(p);
      }
      setSelectedPhotoIds([]);
    } catch (err) {
      console.error('Batch delete error:', err);
      alert('حدث خطأ أثناء الحذف الجماعي.');
    } finally {
      setIsBatchDeleting(false);
    }
  };

  // Save edit metadata
  const saveEdit = async () => {
    if (!photoToEdit) return;
    setIsSavingEdit(true);
    try {
      await updatePhotoMetadata(photoToEdit.id, {
        title: editTitle,
        category: editCategory,
        color: editColor,
      });
      setPhotoToEdit(null);
    } catch (err) {
      console.error('Edit error:', err);
      alert('حدث خطأ أثناء تحديث بيانات الصورة.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  // Filtered photos
  const filteredPhotos = useMemo(() => {
    let result = photos;

    if (categoryFilter !== 'all') {
      result = result.filter((p) => p.category === categoryFilter);
    }

    if (colorFilter !== 'all') {
      result = result.filter((p) => (p.color || 'white') === colorFilter);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.title?.toLowerCase().includes(q) ||
          CATEGORIES[p.category]?.titleAr.includes(q)
      );
    }

    return result;
  }, [photos, categoryFilter, colorFilter, searchQuery]);

  return (
    <div className="min-h-screen text-slate-100 flex flex-col selection:bg-sky-500/40 selection:text-white relative overflow-hidden" dir="rtl">
      {/* Unified Luxury Glass Ambient Backdrop */}
      <LuxuryBackdrop />

      {/* Main Container */}
      <main className="relative z-10 flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Navigation Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-5 rounded-3xl luxury-glass-panel mb-8">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white/[0.06] backdrop-blur-md border border-white/20 shadow-[0_4px_14px_rgba(0,0,0,0.22)] shrink-0 p-1 flex items-center justify-center">
              <img
                src={OFFICIAL_LOGO_URL}
                alt="Al-Mekawy Home Official Logo"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg sm:text-xl font-black text-white font-['Outfit',sans-serif]">
                  Al Mekawy Home <span className="text-sky-300">UPVC</span>
                </h1>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold bg-white/[0.08] text-sky-200 border border-white/14">
                  <Layers className="w-3.5 h-3.5 glass-icon" />
                  <span>إدارة الصور ونشرها</span>
                </span>
              </div>
              <p className="text-xs text-slate-300/80">
                لوحة التحكم المخصصة لرفع ونشر وإدارة صور المعرض
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-slate-100 text-xs sm:text-sm font-bold border border-white/14 transition-all"
              title="العودة إلى المعرض الرئيسي"
            >
              <Home className="w-4 h-4 glass-icon" />
              <span>المعرض الرئيسي</span>
            </button>

            {isAdmin && (
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3.5 py-2.5 min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-red-500/20 text-slate-200 hover:text-red-200 border border-white/14 hover:border-red-400/40 text-xs sm:text-sm font-bold transition-all"
                title="تسجيل الخروج"
              >
                <LogOut className="w-4 h-4 glass-icon" />
                <span className="hidden sm:inline">خروج</span>
              </button>
            )}
          </div>
        </div>

        {/* Protection Gate */}
        {!isAdmin ? (
          <div className="max-w-md mx-auto py-12">
            <div className="rounded-3xl luxury-glass-panel p-6 sm:p-8 text-right">
              <div className="text-center mb-6">
                <div className="w-14 h-14 mx-auto rounded-2xl glass-icon-box-blue flex items-center justify-center text-sky-300 mb-3">
                  <Lock className="w-7 h-7 glass-icon" />
                </div>
                <h2 className="text-xl font-bold text-white mb-1">
                  تسجيل دخول المشرف
                </h2>
                <p className="text-xs text-slate-300/80">
                  يرجى إدخال كلمة المرور للوصول إلى لوحة إدارة الصور ونشرها
                </p>
              </div>

              <form onSubmit={handleVerifyAccess} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-200 mb-1.5">
                    كلمة المرور / رمز المشرف:
                  </label>
                  <div className="relative">
                    <input
                      type={showAuthSecret ? 'text' : 'password'}
                      value={authCredential}
                      onChange={(e) => setAuthCredential(e.target.value)}
                      placeholder="••••••••"
                      autoFocus
                      className="w-full pr-4 pl-12 py-2.5 rounded-xl bg-white/[0.05] border border-white/14 text-white placeholder-slate-500 focus:outline-none focus:border-sky-400/60 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAuthSecret(!showAuthSecret)}
                      className="absolute left-3 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-white"
                      title={showAuthSecret ? 'إخفاء' : 'إظهار'}
                    >
                      {showAuthSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authError && (
                  <div className="p-3 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-xs flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 text-red-300 shrink-0 glass-icon" />
                    <span>{authError}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isVerifyingAuth}
                  className="w-full py-3 rounded-xl bg-sky-500/25 hover:bg-sky-500/35 border border-sky-400/45 text-white font-bold text-sm transition-all flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {isVerifyingAuth ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>جاري التحقق...</span>
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="w-4 h-4 glass-icon" />
                      <span>تسجيل الدخول للوحة الإدارة</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="w-full py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <Home className="w-4 h-4" />
                  <span>العودة إلى الصفحة الرئيسية</span>
                </button>
              </form>
            </div>
          </div>
        ) : (
          /* Authorized Dashboard with Tabs */
          <div className="space-y-8">
            {/* Admin Navigation Tabs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1.5 rounded-2xl luxury-glass-panel mb-8">
              <button
                type="button"
                onClick={() => setAdminActiveTab('photos')}
                className={`min-h-[44px] py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 font-arabic ${
                  adminActiveTab === 'photos'
                    ? 'bg-white/[0.14] border border-sky-300/45 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <ImageIcon className="w-4 h-4 glass-icon shrink-0" />
                <span>إدارة الصور ونشر المعرض</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminActiveTab('contact')}
                className={`min-h-[44px] py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 font-arabic ${
                  adminActiveTab === 'contact'
                    ? 'bg-white/[0.14] border border-sky-300/45 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <PhoneCall className="w-4 h-4 glass-icon shrink-0" />
                <span>إدارة أرقام التواصل والسوشيال ميديا</span>
              </button>
              <button
                type="button"
                onClick={() => setAdminActiveTab('offline')}
                className={`min-h-[44px] py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 font-arabic ${
                  adminActiveTab === 'offline'
                    ? 'bg-white/[0.14] border border-sky-300/45 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Smartphone className="w-4 h-4 glass-icon shrink-0" />
                <span>حالة التطبيق والـ Offline</span>
              </button>
            </div>

            {adminActiveTab === 'offline' ? (
              <div className="luxury-glass-panel rounded-3xl p-5 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl glass-icon-box-blue flex items-center justify-center text-sky-300 shrink-0">
                      <Smartphone className="w-6 h-6 glass-icon" />
                    </div>
                    <div>
                      <h3 className="text-lg sm:text-xl font-bold text-white font-arabic">
                        حالة التطبيق والعمل بدون إنترنت (PWA)
                      </h3>
                      <p className="text-xs text-slate-300/80 font-arabic">
                        مراقبة حالة Service Worker، مساحة الكاش المحلي، وعدد الصور المحفوظة على هذا الجهاز
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleManualSyncRefresh}
                      disabled={isRefreshingDiagnostics}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-xs sm:text-sm font-bold text-white transition-all flex items-center gap-2 font-arabic"
                    >
                      <RefreshCw className={`w-4 h-4 glass-icon ${isRefreshingDiagnostics ? 'animate-spin' : ''}`} />
                      <span>تحديث الإحصائيات</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleClearLocalCache}
                      disabled={isClearingCache}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-red-500/20 hover:bg-red-500/35 border border-red-400/40 text-xs sm:text-sm font-bold text-red-100 transition-all flex items-center gap-2 font-arabic"
                    >
                      {isClearingCache ? (
                        <RefreshCw className="w-4 h-4 animate-spin glass-icon" />
                      ) : (
                        <Trash2 className="w-4 h-4 glass-icon" />
                      )}
                      <span>مسح الكاش المحلي فقط</span>
                    </button>
                  </div>
                </div>

                {cacheNoticeMsg && (
                  <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-100 text-xs sm:text-sm flex items-center gap-2.5 font-arabic">
                    <CheckCircle2 className="w-5 h-5 text-emerald-300 shrink-0 glass-icon" />
                    <span>{cacheNoticeMsg}</span>
                  </div>
                )}

                {/* Diagnostics Metrics Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {/* Card 1: Connection & Offline Readiness */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/12 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-300 font-bold font-arabic">جاهزية العمل بدون إنترنت</span>
                      <span
                        className={`w-9 h-9 rounded-xl flex items-center justify-center border ${
                          diagnostics?.offlineReady
                            ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-300'
                            : 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                        }`}
                      >
                        {isOnline ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
                      </span>
                    </div>
                    <div className="text-base sm:text-lg font-extrabold text-white font-arabic">
                      {diagnostics?.offlineReady ? 'جاهز للعمل Offline' : 'بانتظار إكمال التجهيز'}
                    </div>
                    <div className="text-xs text-slate-300/80 font-arabic">
                      حالة الاتصال الحالية:{' '}
                      <span className={isOnline ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>
                        {isOnline ? 'متصل بالإنترنت' : 'غير متصل (Offline)'}
                      </span>
                    </div>
                  </div>

                  {/* Card 2: Service Worker State */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/12 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-300 font-bold font-arabic">حالة Service Worker</span>
                      <span className="w-9 h-9 rounded-xl glass-icon-box-blue flex items-center justify-center text-sky-300">
                        <ShieldCheck className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="text-base sm:text-lg font-extrabold text-white font-arabic">
                      {diagnostics?.swState === 'activated'
                        ? 'مفعّل ونشط'
                        : diagnostics?.swState === 'installing'
                        ? 'قيد التثبيت'
                        : diagnostics?.swState === 'waiting'
                        ? 'في انتظار التفعيل'
                        : diagnostics?.swState === 'unsupported'
                        ? 'غير مدعوم بالمتصفح'
                        : 'غير مسجل بعد'}
                    </div>
                    <div className="text-xs text-slate-300/80 font-mono" dir="ltr">
                      State: {diagnostics?.swState ?? 'checking...'}
                    </div>
                  </div>

                  {/* Card 3: Cached Images Count */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/12 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-300 font-bold font-arabic">الصور المحفوظة محليًا</span>
                      <span className="w-9 h-9 rounded-xl glass-icon-box-cyan flex items-center justify-center text-cyan-300">
                        <Database className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="text-2xl font-black text-white">
                      {diagnostics?.cachedImagesCount ?? 0}{' '}
                      <span className="text-xs font-semibold text-slate-300">صورة بجودتها الكاملة</span>
                    </div>
                    <div className="text-xs text-slate-300/80 font-arabic">
                      بيانات المعرض المخزنة: {diagnostics?.cachedPhotosMetadataCount ?? 0} عنصر
                    </div>
                  </div>

                  {/* Card 4: Storage Usage */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/12 space-y-3 sm:col-span-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-300 font-bold font-arabic">مساحة التخزين المستخدمة محليًا</span>
                      <span className="w-9 h-9 rounded-xl glass-icon-box flex items-center justify-center text-sky-300">
                        <HardDrive className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <div className="text-lg font-extrabold text-white font-arabic">
                        حجم كاش الصور:{' '}
                        <span className="text-sky-300 font-mono">
                          {formatBytes(diagnostics?.trackedImagesBytes)}
                        </span>
                      </div>
                      <div className="text-xs text-slate-300/85 font-arabic">
                        إجمالي مساحة التطبيق بالمتصفح:{' '}
                        <span className="font-mono text-white">
                          {formatBytes(diagnostics?.estimatedUsedBytes)}
                        </span>
                        {diagnostics?.estimatedQuotaBytes ? (
                          <span className="font-mono text-slate-400">
                            {' '}
                            / {formatBytes(diagnostics.estimatedQuotaBytes)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-sky-400 to-cyan-300 transition-all duration-500"
                        style={{
                          width:
                            diagnostics?.estimatedUsedBytes && diagnostics?.estimatedQuotaBytes
                              ? `${Math.min(
                                  100,
                                  Math.max(2, (diagnostics.estimatedUsedBytes / diagnostics.estimatedQuotaBytes) * 100)
                                )}%`
                              : '2%',
                        }}
                      />
                    </div>
                  </div>

                  {/* Card 5: Last Sync Timestamp */}
                  <div className="p-4 sm:p-5 rounded-2xl bg-white/[0.04] border border-white/12 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-slate-300 font-bold font-arabic">آخر وقت للمزامنة</span>
                      <span className="w-9 h-9 rounded-xl glass-icon-box flex items-center justify-center text-emerald-300">
                        <Clock className="w-4 h-4" />
                      </span>
                    </div>
                    <div className="text-sm sm:text-base font-bold text-white font-arabic">
                      {diagnostics?.lastSyncAt
                        ? new Date(diagnostics.lastSyncAt).toLocaleString('ar-EG', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })
                        : 'لم تتم المزامنة بعد'}
                    </div>
                    <div className="text-xs text-slate-300/80 font-arabic">
                      تتم المزامنة تلقائيًا فور توفر الاتصال بالإنترنت
                    </div>
                  </div>
                </div>

                {/* Clarification Box */}
                <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 text-xs text-slate-300/90 leading-relaxed font-arabic">
                  <strong className="text-white">آلية التخزين الذكي:</strong> يقوم التطبيق بتخزين الصور التي تمت معاينتها فعليًا فقط في ذاكرة هذا الجهاز دون تكرار التحميل أو تقليل الجودة، مع الحفاظ التام على جميع الصور الأصلية في Firebase وCloudinary عند استخدام زر مسح الكاش المحلي.
                </div>
              </div>
            ) : adminActiveTab === 'contact' ? (
              <>
                {/* Contact & Socials Management Panel */}
                <div className="luxury-glass-panel rounded-3xl p-6 sm:p-8 space-y-8">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl glass-icon-box-cyan flex items-center justify-center text-cyan-300">
                      <PhoneCall className="w-6 h-6 glass-icon" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white font-arabic">إدارة أرقام التواصل وحسابات السوشيال ميديا</h3>
                      <p className="text-xs text-slate-400 font-arabic">تعديل الأرقام والروابط وحفظها بشكل دائم في Firebase لتظهر للزوار فوراً</p>
                    </div>
                  </div>

                  {contactSuccessMsg && (
                    <div className="p-4 rounded-xl bg-emerald-950/80 border border-emerald-600 text-emerald-200 text-xs sm:text-sm flex items-center gap-2 font-arabic">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 glass-icon" />
                      <span>{contactSuccessMsg}</span>
                    </div>
                  )}

                  {contactErrorMsg && (
                    <div className="p-4 rounded-xl bg-red-950/80 border border-red-600 text-red-200 text-xs sm:text-sm flex items-center gap-2 font-arabic">
                      <AlertCircle className="w-5 h-5 text-red-400 shrink-0 glass-icon" />
                      <span>{contactErrorMsg}</span>
                    </div>
                  )}

                  <form onSubmit={handleSaveContactSubmit} className="space-y-8">
                    {/* Phone Numbers Management */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between">
                        <h4 className="text-base font-bold text-white font-arabic flex items-center gap-2">
                          <Phone className="w-5 h-5 text-cyan-400 glass-icon" />
                          <span>أرقام الهواتف والاتصال</span>
                        </h4>
                        <button
                          type="button"
                          onClick={handleAddPhone}
                          className="px-3 py-1.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/30 text-xs font-bold transition-all flex items-center gap-1.5 font-arabic"
                        >
                          <Plus className="w-4 h-4 glass-icon" />
                          <span>إضافة رقم جديد</span>
                        </button>
                      </div>

                      <div className="space-y-3">
                        {contactConfig.phones.map((phone, idx) => (
                          <div key={phone.id || idx} className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row items-center gap-4">
                            <div className="w-full sm:w-1/3">
                              <label className="block text-xs text-slate-400 mb-1 font-arabic">وصف الرقم (التسمية)</label>
                              <input
                                type="text"
                                value={phone.label}
                                onChange={(e) => handleUpdatePhone(idx, 'label', e.target.value)}
                                placeholder="مثال: الرقم الأول للمبيعات"
                                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-cyan-500"
                              />
                            </div>
                            <div className="w-full sm:flex-1">
                              <label className="block text-xs text-slate-400 mb-1 font-arabic">رقم الهاتف (مثال: 01141761261)</label>
                              <input
                                type="text"
                                value={phone.number}
                                onChange={(e) => handleUpdatePhone(idx, 'number', e.target.value)}
                                placeholder="01141761261"
                                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm font-mono direction-ltr text-right"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeletePhone(idx)}
                              className="p-2.5 rounded-xl bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/30 transition-all self-end sm:self-center mt-2 sm:mt-5"
                              title="حذف الرقم"
                            >
                              <Trash2 className="w-4 h-4 glass-icon" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Social Media Links Management */}
                    <div className="space-y-4 pt-6 border-t border-white/10">
                      <div className="flex items-center justify-between">
                        <h4 className="text-base font-bold text-white font-arabic flex items-center gap-2">
                          <Globe className="w-5 h-5 text-blue-400 glass-icon" />
                          <span>روابط السوشيال ميديا</span>
                        </h4>
                        <button
                          type="button"
                          onClick={handleAddSocial}
                          className="px-3 py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/30 text-xs font-bold transition-all flex items-center gap-1.5 font-arabic"
                        >
                          <Plus className="w-4 h-4 glass-icon" />
                          <span>إضافة منصة جديدة</span>
                        </button>
                      </div>

                      <div className="space-y-3">
                        {contactConfig.socials.map((social, idx) => (
                          <div key={social.id || idx} className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col sm:flex-row items-center gap-4">
                            <div className="w-full sm:w-1/4">
                              <label className="block text-xs text-slate-400 mb-1 font-arabic">المنصة</label>
                              <select
                                value={social.platform}
                                onChange={(e) => handleUpdateSocial(idx, 'platform', e.target.value)}
                                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-blue-500"
                              >
                                <option value="facebook">Facebook</option>
                                <option value="tiktok">TikTok</option>
                                <option value="instagram">Instagram</option>
                                <option value="other">أخرى</option>
                              </select>
                            </div>
                            <div className="w-full sm:w-1/4">
                              <label className="block text-xs text-slate-400 mb-1 font-arabic">اسم المنصة (عرض)</label>
                              <input
                                type="text"
                                value={social.name}
                                onChange={(e) => handleUpdateSocial(idx, 'name', e.target.value)}
                                placeholder="Facebook"
                                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm focus:outline-none focus:border-blue-500"
                              />
                            </div>
                            <div className="w-full sm:flex-1">
                              <label className="block text-xs text-slate-400 mb-1 font-arabic">رابط الصفحة (URL)</label>
                              <input
                                type="text"
                                value={social.url}
                                onChange={(e) => handleUpdateSocial(idx, 'url', e.target.value)}
                                placeholder="https://www.facebook.com/..."
                                className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700 text-white text-xs sm:text-sm font-mono direction-ltr text-left"
                              />
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDeleteSocial(idx)}
                              className="p-2.5 rounded-xl bg-red-600/20 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/30 transition-all self-end sm:self-center mt-2 sm:mt-5"
                              title="حذف المنصة"
                            >
                              <Trash2 className="w-4 h-4 glass-icon" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-end pt-4">
                      <button
                        type="submit"
                        disabled={isSavingContact}
                        className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-bold text-sm shadow-lg shadow-cyan-500/25 transition-all flex items-center gap-2 font-arabic"
                      >
                        {isSavingContact && <RefreshCw className="w-4 h-4 animate-spin glass-icon" />}
                        <span>حفظ وتحديث بيانات التواصل</span>
                      </button>
                    </div>
                  </form>
                </div>
              </>
            ) : (
              <div className="space-y-8">
                {/* 1. Upload Section */}
                <div className="p-6 rounded-3xl luxury-glass-panel">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 rounded-xl glass-icon-box-blue flex items-center justify-center text-sky-300">
                      <Upload className="w-5 h-5 glass-icon" />
                    </div>
                    <div>
                      <h3 className="text-base sm:text-lg font-extrabold text-white">
                        رفع ونشر صور جديدة على المعرض
                      </h3>
                      <p className="text-xs text-slate-300/80">
                        رفع مباشر ودائم عبر Cloudinary وحفظ فوري في Firebase Firestore
                      </p>
                    </div>
                  </div>

              <form onSubmit={handleUploadSubmit} className="space-y-5">
                {/* Category Selection */}
                <div>
                  <label className="block text-xs sm:text-sm font-bold text-slate-200 mb-2">
                    1. اختر القسم:
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {(['windows', 'doors', 'balconies'] as PhotoCategory[]).map((cat) => {
                      const info = CATEGORIES[cat];
                      const isSelected = uploadCategory === cat;
                      return (
                        <button
                          type="button"
                          key={cat}
                          onClick={() => setUploadCategory(cat)}
                          className={`p-3.5 rounded-xl border text-center transition-all flex flex-col items-center justify-center gap-1.5 ${
                            isSelected
                              ? 'bg-blue-600/20 border-blue-500 text-white font-bold ring-2 ring-blue-500/20'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          <span className="text-2xl glass-icon">{info.icon}</span>
                          <span className="text-xs sm:text-sm">{info.titleAr}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Color Selection */}
                <div>
                  <label className="block text-xs sm:text-sm font-bold text-slate-200 mb-2 font-arabic">
                    2. اختر تصنيف اللون للمنتج:
                  </label>
                  <div className="grid grid-cols-3 gap-2.5">
                    {(['white', 'beige', 'special'] as ProductColor[]).map((col) => {
                      const info = PRODUCT_COLORS[col];
                      const isSelected = uploadColor === col;
                      return (
                        <button
                          type="button"
                          key={col}
                          onClick={() => setUploadColor(col)}
                          className={`p-3 rounded-xl border text-center transition-all flex items-center justify-center gap-2 font-arabic ${
                            isSelected
                              ? 'bg-cyan-600/20 border-cyan-500 text-white font-bold ring-2 ring-cyan-500/20 shadow-md'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                        >
                          <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${info.dotColorClass}`} />
                          <span className="text-xs">{info.badgeLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Title Input */}
                <div>
                  <label className="block text-xs sm:text-sm font-bold text-slate-200 mb-1.5 font-arabic">
                    3. عنوان أو وصف الصورة (اختياري):
                  </label>
                  <input
                    type="text"
                    value={uploadTitle}
                    onChange={(e) => setUploadTitle(e.target.value)}
                    placeholder="مثال: شباك جرار دبل قطاع تركي عازل للصوت"
                    className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/14 text-white placeholder-slate-400 focus:outline-none focus:border-sky-400/60 text-sm"
                  />
                </div>

                {/* Dropzone */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-xs sm:text-sm font-bold text-slate-200">
                      4. اختر الصور من جهازك (يدعم رفع عدد لا نهائي من الصور دفعة واحدة):
                    </label>
                    {selectedFiles.length > 0 && (
                      <button
                        type="button"
                        onClick={clearAllSelectedFiles}
                        className="text-xs text-red-300 hover:text-red-200 font-semibold"
                      >
                        مسح الكل ({selectedFiles.length})
                      </button>
                    )}
                  </div>

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className="p-6 border-2 border-dashed border-white/18 hover:border-sky-400/60 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] cursor-pointer text-center transition-all group"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <div className="w-14 h-14 mx-auto rounded-2xl glass-icon-box-blue flex items-center justify-center text-blue-400 group-hover:scale-110 transition-transform mb-3 shadow-md">
                      <Upload className="w-6 h-6 glass-icon" />
                    </div>
                    <div className="text-sm font-bold text-white mb-1">
                      اضغط هنا لاختيار صور من جهازك أو اسحبها وأفلتها هنا
                    </div>
                    <div className="text-xs text-slate-400">
                      يمكنك تحديد صورة واحدة أو عدد لا نهائي من الصور معاً (JPG, PNG, WEBP)
                    </div>
                  </div>

                  {/* Previews Grid */}
                  {filePreviews.length > 0 && (
                    <div className="mt-4 p-4 rounded-2xl bg-slate-950 border border-slate-800">
                      <div className="flex items-center justify-between mb-3 text-xs text-slate-300 font-bold">
                        <span>الصور المحددة للرفع ونشرها ({filePreviews.length}):</span>
                        <span className="text-slate-500 font-normal">انقر على × لإزالة أي صورة</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 max-h-60 overflow-y-auto p-1">
                        {filePreviews.map((item, index) => (
                          <div
                            key={index}
                            className="relative group rounded-xl overflow-hidden border border-slate-700 aspect-square bg-slate-900"
                          >
                            <img
                              src={item.previewUrl}
                              alt={item.file.name}
                              className="w-full h-full object-cover"
                            />
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                removeSelectedFile(index);
                              }}
                              className="absolute top-1 left-1 p-1 rounded-full bg-red-600/90 text-white hover:bg-red-500 shadow-md transition-all opacity-80 group-hover:opacity-100"
                              title="إزالة"
                            >
                              <X className="w-3 h-3 glass-icon" />
                            </button>
                            <div className="absolute bottom-0 inset-x-0 bg-black/75 px-1 py-0.5 text-[9px] text-slate-300 truncate text-center">
                              {item.file.name}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Progress / Status */}
                {isUploading && (
                  <div className="p-4 rounded-xl bg-blue-950/40 border border-blue-800/60 space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-blue-300 font-bold">
                      <div className="flex items-center gap-2">
                        <RefreshCw className="w-4 h-4 animate-spin text-cyan-400 glass-icon" />
                        <span>{uploadStepText || 'جاري الرفع والنشر...'}</span>
                      </div>
                      <span className="font-mono text-cyan-300">{uploadProgress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 transition-all duration-300 rounded-full"
                        style={{ width: `${uploadProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {uploadStatus === 'success' && (
                  <div className="p-4 rounded-xl bg-emerald-950/60 border border-emerald-800 text-emerald-200 text-xs sm:text-sm flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 glass-icon" />
                    <span>{uploadStepText}</span>
                  </div>
                )}

                {(uploadStatus === 'error' || uploadStatus === 'partial') && (
                  <div className="p-4 rounded-xl bg-red-950/60 border border-red-800 text-red-200 text-xs sm:text-sm flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5 glass-icon" />
                    <div>
                      <div className="font-bold mb-1">{uploadErrorMessage}</div>
                      {errorDetails && (
                        <pre className="text-[11px] font-mono text-red-300 whitespace-pre-wrap">{errorDetails}</pre>
                      )}
                    </div>
                  </div>
                )}

                {/* Submit */}
                <button
                  type="submit"
                  disabled={isUploading || selectedFiles.length === 0}
                  className={`w-full py-3.5 rounded-xl font-bold text-sm sm:text-base flex items-center justify-center gap-2.5 transition-all ${
                    isUploading || selectedFiles.length === 0
                      ? 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700/50'
                      : 'bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30 active:scale-[0.99]'
                  }`}
                >
                  {isUploading ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin text-cyan-300 glass-icon" />
                      <span>جاري رفع ونشر الصور ({currentFileIndex} من {selectedFiles.length}) — {uploadProgress}%</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-5 h-5 glass-icon" />
                      <span>
                        {selectedFiles.length > 1
                          ? `رفع ونشر جميع الصور (${selectedFiles.length} صور) على الموقع الآن`
                          : selectedFiles.length === 1
                          ? 'رفع ونشر الصورة على الموقع الآن'
                          : 'اختر صوراً للرفع'}
                      </span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* 2. Photo Grid & Publication/Deletion Management */}
            <div className="p-6 rounded-3xl luxury-glass-panel">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold text-white mb-1 flex items-center gap-2">
                    <span className="p-1.5 rounded-lg glass-icon-box text-emerald-300">
                      <ImageIcon className="w-4 h-4 glass-icon" />
                    </span>
                    <span>إدارة ونشر صور المعرض ({photos.length} صورة)</span>
                  </h3>
                  <p className="text-xs text-slate-300/80">
                    إيقاف النشر يخفي الصورة عن الزوار دون حذفها. الحذف يزيلها نهائياً.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={publishAllFiltered}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 text-xs font-bold border border-emerald-400/35 transition-all"
                  >
                    نشر الكل ({filteredPhotos.length})
                  </button>
                  <button
                    type="button"
                    onClick={unpublishAllFiltered}
                    className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 text-xs font-bold border border-amber-400/35 transition-all"
                  >
                    إيقاف نشر الكل ({filteredPhotos.length})
                  </button>
                  {selectedPhotoIds.length > 0 && (
                    <button
                      type="button"
                      onClick={handleBatchDelete}
                      disabled={isBatchDeleting}
                      className="px-3.5 py-1.5 rounded-xl bg-red-500/30 hover:bg-red-500/45 border border-red-400/45 text-white text-xs font-bold transition-all flex items-center gap-1.5"
                    >
                      {isBatchDeleting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                      <span>حذف المحدد ({selectedPhotoIds.length})</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Filters Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-white/[0.04] border border-white/12 mb-6">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                      categoryFilter === 'all'
                        ? 'bg-sky-500/30 border border-sky-400/50 text-white'
                        : 'bg-white/[0.05] text-slate-300 hover:text-white'
                    }`}
                  >
                    الكل ({photos.length})
                  </button>
                  {(['windows', 'doors', 'balconies'] as PhotoCategory[]).map((cat) => {
                    const c = photos.filter((p) => p.category === cat).length;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCategoryFilter(cat)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                          categoryFilter === cat
                            ? 'bg-sky-500/30 border border-sky-400/50 text-white'
                            : 'bg-white/[0.05] text-slate-300 hover:text-white'
                        }`}
                      >
                        {CATEGORIES[cat].titleAr} ({c})
                      </button>
                    );
                  })}
                </div>

                {/* Color Filters */}
                <div className="flex flex-wrap items-center gap-1.5 pt-2 sm:pt-0 sm:border-r border-white/10 sm:pr-3">
                  <span className="text-xs text-slate-300 font-bold ml-1 font-arabic">اللون:</span>
                  {(['all', 'white', 'beige', 'special'] as (ProductColor | 'all')[]).map((col) => {
                    const info = PRODUCT_COLORS[col];
                    const isSel = colorFilter === col;
                    return (
                      <button
                        key={col}
                        type="button"
                        onClick={() => setColorFilter(col)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 font-arabic ${
                          isSel
                            ? 'bg-cyan-500/30 border border-cyan-400/50 text-white'
                            : 'bg-white/[0.05] text-slate-300 hover:text-white'
                        }`}
                      >
                        <span className={`w-2.5 h-2.5 rounded-full ${info.dotColorClass}`} />
                        <span>{info.badgeLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="w-full sm:w-64 relative">
                  <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="بحث في الصور..."
                    className="w-full pr-9 pl-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/14 text-xs text-white placeholder-slate-400 focus:outline-none focus:border-sky-400/60"
                  />
                </div>
              </div>

              {/* Photos Grid */}
              {filteredPhotos.length === 0 ? (
                <div className="py-12 text-center text-slate-400 bg-white/[0.03] rounded-2xl border border-white/10">
                  لا توجد صور مطابقة.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredPhotos.map((photo) => {
                    const isUnpublished = publishingSettings.unpublishedPhotoIds.includes(photo.id);
                    const isPublished = !isUnpublished;
                    const isSelected = selectedPhotoIds.includes(photo.id);
                    const cat = CATEGORIES[photo.category];

                    return (
                      <div
                        key={photo.id}
                        className={`relative rounded-2xl border overflow-hidden transition-all flex flex-col justify-between ${
                          isPublished
                            ? 'luxury-glass-card hover:border-white/25'
                            : 'bg-amber-950/20 backdrop-blur-md border-amber-500/35 opacity-85'
                        }`}
                      >
                        {/* Image preview */}
                        <div className="relative aspect-4/3 w-full bg-slate-900 overflow-hidden">
                          <img
                            src={photo.imageUrl}
                            alt={photo.title}
                            className="w-full h-full object-cover"
                          />

                          {/* Checkbox for batch select */}
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPhotoIds((prev) =>
                                isSelected ? prev.filter((id) => id !== photo.id) : [...prev, photo.id]
                              );
                            }}
                            className={`absolute top-2.5 right-2.5 w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                              isSelected
                                ? 'bg-blue-600 text-white shadow-md'
                                : 'bg-black/60 text-transparent hover:text-slate-300 border border-white/30'
                            }`}
                            title="تحديد الصورة"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>

                          {/* Status Badge */}
                          <div className="absolute top-2.5 left-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold shadow-md ${
                                isPublished
                                  ? 'bg-emerald-500/90 text-white'
                                  : 'bg-amber-600/90 text-white'
                              }`}
                            >
                              {isPublished ? 'منشورة ✓' : 'موقوفة النشر ✕'}
                            </span>
                          </div>
                        </div>

                        {/* Details & Actions */}
                        <div className="p-3.5 space-y-3">
                          <div>
                            <h5 className="text-xs font-bold text-white line-clamp-1">
                              {photo.title || cat.titleAr}
                            </h5>
                            <div className="flex items-center gap-2 mt-1">
                              <span className="text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-semibold">
                                {cat.icon} {cat.titleAr}
                              </span>
                              <span className="text-[10px] text-slate-500 font-mono">
                                {photo.createdAt ? new Date(photo.createdAt).toLocaleDateString('ar-EG') : ''}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-800">
                            {/* Publish / Unpublish Toggle */}
                            <button
                              type="button"
                              onClick={() => togglePhotoPublish(photo.id)}
                              className={`py-1.5 px-2 rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1 ${
                                isPublished
                                  ? 'bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-600/40'
                                  : 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-600/40'
                              }`}
                            >
                              <span>{isPublished ? 'إيقاف النشر' : 'نشر للزوار'}</span>
                            </button>

                            {/* Edit Metadata */}
                            <button
                              type="button"
                              onClick={() => {
                                setPhotoToEdit(photo);
                                setEditTitle(photo.title);
                                setEditCategory(photo.category);
                                setEditColor(photo.color || 'white');
                              }}
                              className="py-1.5 px-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold transition-all flex items-center justify-center gap-1"
                              title="تعديل العنوان"
                            >
                              <Edit3 className="w-3 h-3 text-blue-400" />
                              <span>تعديل</span>
                            </button>

                            {/* Delete */}
                            <button
                              type="button"
                              onClick={() => setPhotoToDelete(photo)}
                              className="py-1.5 px-2 rounded-xl bg-red-950/40 hover:bg-red-900/60 text-red-300 border border-red-800/40 text-[11px] font-bold transition-all flex items-center justify-center gap-1"
                              title="حذف نهائي"
                            >
                              <Trash2 className="w-3 h-3 text-red-400" />
                              <span>حذف</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    )}
  </main>

      {/* Delete Confirmation Modal */}
      {photoToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050A14]/75 backdrop-blur-xl">
          <div className="max-w-md w-full luxury-glass-modal border-red-400/35 rounded-3xl p-6 text-right">
            <div className="w-12 h-12 rounded-2xl glass-icon-box-red flex items-center justify-center text-red-300 mb-4">
              <Trash2 className="w-6 h-6 glass-icon" />
            </div>

            <h4 className="text-lg font-bold text-white mb-2">تأكيد حذف الصورة</h4>
            <p className="text-xs sm:text-sm text-slate-300 mb-4">
              هل أنت متأكد من حذف هذه الصورة؟ سيتم حذفها نهائياً من قاعدة بيانات <b>Firestore</b> ومن سحابة Cloudinary.
            </p>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-white/[0.04] mb-6 border border-white/10">
              <img
                src={photoToDelete.imageUrl}
                alt={photoToDelete.title}
                className="w-14 h-14 object-cover rounded-lg bg-[#091224]"
              />
              <span className="text-xs font-bold text-slate-200 line-clamp-1">
                {photoToDelete.title || 'صورة بدون عنوان'}
              </span>
            </div>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setPhotoToDelete(null)}
                disabled={isDeleting}
                className="px-4 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-slate-200 text-xs sm:text-sm font-bold transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="px-5 py-2.5 rounded-xl bg-red-500/25 hover:bg-red-500/40 border border-red-400/45 text-white text-xs sm:text-sm font-bold transition-colors flex items-center gap-2"
              >
                {isDeleting ? <RefreshCw className="w-4 h-4 animate-spin glass-icon" /> : <Trash2 className="w-4 h-4 glass-icon" />}
                <span>{isDeleting ? 'جاري الحذف...' : 'نعم، احذف نهائياً'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Photo Dialog */}
      {photoToEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050A14]/75 backdrop-blur-xl">
          <div className="max-w-md w-full luxury-glass-modal rounded-3xl p-6 text-right">
            <h4 className="text-lg font-bold text-white mb-4">تعديل بيانات الصورة</h4>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 font-arabic">
                  القسم:
                </label>
                <select
                  value={editCategory}
                  onChange={(e) => setEditCategory(e.target.value as PhotoCategory)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#091224]/90 border border-white/14 text-white text-sm font-arabic"
                >
                  <option value="windows">🪟 الشبابيك</option>
                  <option value="doors">🚪 الأبواب</option>
                  <option value="balconies">🏠 البلكونات</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5 font-arabic">
                  تصنيف اللون:
                </label>
                <select
                  value={editColor}
                  onChange={(e) => setEditColor(e.target.value as ProductColor)}
                  className="w-full px-4 py-2.5 rounded-xl bg-[#091224]/90 border border-white/14 text-white text-sm font-arabic"
                >
                  <option value="white">⚪ الأبيض (White)</option>
                  <option value="beige">🟡 البيج (Beige)</option>
                  <option value="special">🎨 الألوان الخاصة (Special Colors)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  العنوان / الوصف:
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-white/[0.05] border border-white/14 text-white text-sm"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={() => setPhotoToEdit(null)}
                disabled={isSavingEdit}
                className="px-4 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-slate-200 text-xs sm:text-sm font-bold"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={saveEdit}
                disabled={isSavingEdit}
                className="px-5 py-2.5 rounded-xl bg-sky-500/25 hover:bg-sky-500/40 border border-sky-400/45 text-white text-xs sm:text-sm font-bold flex items-center gap-2"
              >
                {isSavingEdit && <RefreshCw className="w-4 h-4 animate-spin glass-icon" />}
                <span>حفظ التعديلات</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
