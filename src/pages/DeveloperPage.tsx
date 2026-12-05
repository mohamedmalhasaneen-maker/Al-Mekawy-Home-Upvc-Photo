import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Lock,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Home,
  LogOut,
  Trash2,
  Edit3,
  Upload,
  Layers,
  Image as ImageIcon,
  ShieldCheck,
  Search,
  Check,
  X,
  RotateCcw,
  UserCheck,
} from 'lucide-react';
import {
  AdminAuthState,
  BOOTSTRAPPED_ADMIN_EMAIL,
  ensureAuthenticatedAdmin,
  getAuthState,
  loginAdminWithGoogle,
  logoutAdmin,
  subscribeAdminAuthState,
} from '../services/adminAuth';
import {
  PhotoItem,
  PhotoCategory,
  CATEGORIES,
} from '../types/photo';
import {
  uploadProductPhoto,
  deleteProductPhoto,
  updatePhotoMetadata,
  setPhotosPublicationBatch,
  backfillLegacyPhotosPublished,
  subscribeToPhotos,
  validatePhotoFile,
  getPendingFirestorePhotos,
  retryPendingFirestorePhoto,
  removePendingFirestorePhoto,
  PendingFirestorePhoto,
  PhotoUploadError,
  mapFirestoreErrorToArabic,
} from '../services/photoService';
import {
  PublishingSettings,
  DEFAULT_PUBLISHING_SETTINGS,
  subscribeToPublishingSettings,
  savePublishingSettings,
} from '../services/settingsService';
import { LuxuryBackdrop } from '../components/LuxuryBackdrop';

const OFFICIAL_LOGO_URL =
  '/assets/aistudio/491860561_122202906014188380_8332700486618369108_n_4374716b.jpg';

export const DeveloperPage: React.FC = () => {
  const navigate = useNavigate();

  // Persistent Firebase Auth State
  const [authState, setAuthState] = useState<AdminAuthState>(() => getAuthState());
  const [isVerifyingAuth, setIsVerifyingAuth] = useState(false);
  const [authError, setAuthError] = useState('');

  // Photos & Settings State
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [publishingSettings, setPublishingSettings] = useState<PublishingSettings>(
    DEFAULT_PUBLISHING_SETTINGS
  );
  const [categoryFilter, setCategoryFilter] = useState<PhotoCategory | 'all'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [actionFeedback, setActionFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Selection state for batch deletion / publishing
  const [selectedPhotoIds, setSelectedPhotoIds] = useState<string[]>([]);
  const [showBatchDeleteModal, setShowBatchDeleteModal] = useState(false);

  // Upload state (Supports multiple images)
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [filePreviews, setFilePreviews] = useState<{ file: File; previewUrl: string }[]>([]);
  const [uploadCategory, setUploadCategory] = useState<PhotoCategory>('windows');
  const [uploadTitle, setUploadTitle] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadStepText, setUploadStepText] = useState('');
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'success' | 'error' | 'partial'>('idle');
  const [uploadErrorMessage, setUploadErrorMessage] = useState('');
  const [errorDetails, setErrorDetails] = useState('');
  const [currentFileIndex, setCurrentFileIndex] = useState(0);

  // Orphaned Cloudinary uploads waiting for Firestore retry
  const [pendingRetries, setPendingRetries] = useState<PendingFirestorePhoto[]>(() =>
    getPendingFirestorePhotos()
  );
  const [retryingPhotoId, setRetryingPhotoId] = useState<string | null>(null);
  const [isRetryingAll, setIsRetryingAll] = useState(false);

  // Delete & Edit modal states
  const [photoToDelete, setPhotoToDelete] = useState<PhotoItem | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isBatchDeleting, setIsBatchDeleting] = useState(false);

  const [photoToEdit, setPhotoToEdit] = useState<PhotoItem | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCategory, setEditCategory] = useState<PhotoCategory>('windows');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const legacyBackfillAttemptedRef = useRef(false);

  // Subscribe to persistent Firebase Admin Auth state
  useEffect(() => {
    const unsubscribe = subscribeAdminAuthState((nextState) => {
      setAuthState(nextState);
      if (nextState.isAdmin) {
        setAuthError('');
      }
    });
    return () => unsubscribe();
  }, []);

  // Subscribe to public publishing settings
  useEffect(() => {
    const unsubscribeSettings = subscribeToPublishingSettings((settings) => {
      setPublishingSettings(settings);
    });
    return () => unsubscribeSettings();
  }, []);

  // Fetch all photos ONLY after authReady is true AND user is authorized admin
  useEffect(() => {
    if (!authState.authReady || !authState.isAdmin) {
      setPhotos([]);
      legacyBackfillAttemptedRef.current = false;
      return;
    }

    const unsubscribePhotos = subscribeToPhotos(
      (items) => {
        setPhotos(items);
        if (!legacyBackfillAttemptedRef.current) {
          const hasLegacy = items.some((item) => item.published === undefined);
          if (hasLegacy) {
            legacyBackfillAttemptedRef.current = true;
            void backfillLegacyPhotosPublished(
              items,
              publishingSettings.unpublishedPhotoIds
            );
          }
        }
      },
      (err) => {
        setActionFeedback({
          type: 'error',
          message: mapFirestoreErrorToArabic(err),
        });
      },
      { isAdmin: true }
    );

    return () => unsubscribePhotos();
  }, [authState.authReady, authState.isAdmin, publishingSettings.unpublishedPhotoIds]);

  const refreshPendingRetries = () => {
    setPendingRetries(getPendingFirestorePhotos());
  };

  // Google Sign-In Submit handler
  const handleGoogleLogin = async () => {
    setIsVerifyingAuth(true);
    setAuthError('');

    try {
      await loginAdminWithGoogle();
      setActionFeedback({
        type: 'success',
        message: 'تم تسجيل الدخول وتوثيق جلسة المطور بنجاح.',
      });
    } catch (err: any) {
      setAuthError(
        err?.userMessage || err?.message || 'تعذر تسجيل الدخول. يرجى المحاولة مرة أخرى.'
      );
    } finally {
      setIsVerifyingAuth(false);
    }
  };

  const handleLogout = async () => {
    await logoutAdmin('unauthenticated');
    setActionFeedback(null);
  };

  // Validate and stage selected image files
  const addFiles = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    const validFiles: File[] = [];
    const rejectedReasons: string[] = [];

    for (const file of fileArray) {
      const check = validatePhotoFile(file);
      if (check.valid) {
        validFiles.push(file);
      } else if (check.error) {
        rejectedReasons.push(check.error);
      }
    }

    if (rejectedReasons.length > 0) {
      setUploadStatus('error');
      setUploadErrorMessage(
        validFiles.length > 0
          ? `تم استبعاد ${rejectedReasons.length} ملف غير صالح وتجهيز ${validFiles.length} صورة صالحة.`
          : rejectedReasons[0]
      );
      setErrorDetails(rejectedReasons.join('\n'));
    } else {
      setUploadStatus('idle');
      setUploadErrorMessage('');
      setErrorDetails('');
    }

    if (validFiles.length === 0) return;

    setSelectedFiles((prev) => [...prev, ...validFiles]);

    validFiles.forEach((file) => {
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

  // Upload handler: checks auth -> uploads to Cloudinary -> verifies auth -> saves to Firestore
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedFiles.length === 0) {
      setUploadErrorMessage('يرجى اختيار صورة واحدة على الأقل من جهازك.');
      setUploadStatus('error');
      return;
    }

    // Verify auth session BEFORE starting uploads
    try {
      await ensureAuthenticatedAdmin();
    } catch (authErr: any) {
      setUploadStatus('error');
      setUploadErrorMessage(
        authErr?.userMessage ||
          'يجب تسجيل الدخول بحساب المطور المصرح له قبل بدء رفع الصور.'
      );
      setErrorDetails('');
      return;
    }

    setIsUploading(true);
    setUploadStatus('idle');
    setUploadErrorMessage('');
    setErrorDetails('');
    setCurrentFileIndex(0);

    const totalCount = selectedFiles.length;
    const successfullyUploaded: string[] = [];
    const failedFileIndices = new Set<number>();
    const errorsList: string[] = [];

    for (let i = 0; i < totalCount; i++) {
      const file = selectedFiles[i];
      setCurrentFileIndex(i + 1);

      const basePercent = Math.round((i / totalCount) * 100);
      setUploadProgress(basePercent);
      setUploadStepText(`جاري معالجة الصورة (${i + 1} من ${totalCount}): ${file.name}...`);

      try {
        const titleForThisPhoto = uploadTitle.trim()
          ? totalCount > 1
            ? `${uploadTitle.trim()} - (${i + 1})`
            : uploadTitle.trim()
          : file.name.replace(/\.[^/.]+$/, '');

        await uploadProductPhoto({
          file,
          category: uploadCategory,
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
        failedFileIndices.add(i);
        const directMsg =
          err instanceof PhotoUploadError
            ? err.userMessage
            : err?.cloudinaryMessage || err?.message || 'فشل رفع الصورة.';
        errorsList.push(`ملف ${file.name}: ${directMsg}`);

        refreshPendingRetries();

        // Halt remaining batch if session expired or user unauthenticated
        if (err instanceof PhotoUploadError && err.stage === 'auth') {
          for (let rem = i + 1; rem < totalCount; rem++) {
            failedFileIndices.add(rem);
          }
          break;
        }
      }
    }

    refreshPendingRetries();
    setIsUploading(false);
    setUploadProgress(100);

    if (successfullyUploaded.length === totalCount) {
      setUploadStatus('success');
      setUploadStepText(`تم رفع جميع الصور (${totalCount} صور) بنجاح وحفظها في المعرض.`);
      setSelectedFiles([]);
      setFilePreviews([]);
      setUploadTitle('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } else {
      // Keep only failed files in selection if they haven't reached Cloudinary retry queue
      setSelectedFiles((prev) => prev.filter((_, idx) => failedFileIndices.has(idx)));
      setFilePreviews((prev) => prev.filter((_, idx) => failedFileIndices.has(idx)));

      if (successfullyUploaded.length > 0) {
        setUploadStatus('partial');
        setUploadErrorMessage(
          `تم رفع ونشر ${successfullyUploaded.length} صور من أصل ${totalCount}. تعذر إكمال ${errorsList.length} صور.`
        );
        setErrorDetails(errorsList.join('\n'));
      } else {
        setUploadStatus('error');
        setUploadErrorMessage(errorsList[0] || 'فشل رفع الصور.');
        setErrorDetails(errorsList.join('\n'));
      }
    }
  };

  // Retry saving a pending Cloudinary photo into Firestore
  const handleRetrySinglePending = async (entry: PendingFirestorePhoto) => {
    setRetryingPhotoId(entry.photo.id);
    setActionFeedback(null);
    try {
      await retryPendingFirestorePhoto(entry.photo);
      refreshPendingRetries();
      setActionFeedback({
        type: 'success',
        message: `تم حفظ الصورة "${entry.photo.title}" في Firestore ونشرها بنجاح.`,
      });
    } catch (err: any) {
      refreshPendingRetries();
      setActionFeedback({
        type: 'error',
        message: err?.userMessage || mapFirestoreErrorToArabic(err),
      });
    } finally {
      setRetryingPhotoId(null);
    }
  };

  const handleRetryAllPending = async () => {
    if (pendingRetries.length === 0) return;
    setIsRetryingAll(true);
    setActionFeedback(null);

    let successCount = 0;
    let lastError = '';

    for (const entry of pendingRetries) {
      try {
        await retryPendingFirestorePhoto(entry.photo);
        successCount++;
      } catch (err: any) {
        lastError = err?.userMessage || mapFirestoreErrorToArabic(err);
      }
    }

    refreshPendingRetries();
    setIsRetryingAll(false);

    if (successCount === pendingRetries.length) {
      setActionFeedback({
        type: 'success',
        message: `تم استعادة وحفظ جميع الصور المعلقة (${successCount}) في Firestore بنجاح.`,
      });
    } else if (successCount > 0) {
      setActionFeedback({
        type: 'error',
        message: `تم حفظ ${successCount} صور، ولا تزال هناك صور تحتاج لإعادة المحاولة: ${lastError}`,
      });
    } else {
      setActionFeedback({
        type: 'error',
        message: lastError || 'تعذر حفظ الصور المعلقة في Firestore.',
      });
    }
  };

  const handleDiscardPending = (photoId: string) => {
    removePendingFirestorePhoto(photoId);
    refreshPendingRetries();
  };

  // Toggle single photo publication (syncs BOTH photo doc `published` and settings doc)
  const togglePhotoPublish = async (photo: PhotoItem) => {
    const currentlyPublished =
      photo.published !== false && !publishingSettings.unpublishedPhotoIds.includes(photo.id);
    const nextPublished = !currentlyPublished;

    const updatedUnpublishedList = nextPublished
      ? publishingSettings.unpublishedPhotoIds.filter((id) => id !== photo.id)
      : Array.from(new Set([...publishingSettings.unpublishedPhotoIds, photo.id]));

    try {
      await updatePhotoMetadata(photo.id, { published: nextPublished });
      await savePublishingSettings({ unpublishedPhotoIds: updatedUnpublishedList });
      setActionFeedback({
        type: 'success',
        message: nextPublished
          ? `تم نشر الصورة "${photo.title}" للزوار.`
          : `تم إيقاف نشر الصورة "${photo.title}" وإخفاؤها عن الزوار.`,
      });
    } catch (err: any) {
      console.error('Failed to update publication status:', err);
      setActionFeedback({
        type: 'error',
        message: err?.userMessage || mapFirestoreErrorToArabic(err),
      });
    }
  };

  // Publish all filtered photos
  const publishAllFiltered = async () => {
    const targetIds = filteredPhotos.map((p) => p.id);
    if (targetIds.length === 0) return;

    const filteredIdSet = new Set(targetIds);
    const updatedList = publishingSettings.unpublishedPhotoIds.filter(
      (id) => !filteredIdSet.has(id)
    );
    try {
      await setPhotosPublicationBatch(targetIds, true);
      await savePublishingSettings({ unpublishedPhotoIds: updatedList });
      setActionFeedback({
        type: 'success',
        message: `تم نشر جميع الصور المحددة (${targetIds.length} صورة) للزوار.`,
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        message: err?.userMessage || mapFirestoreErrorToArabic(err),
      });
    }
  };

  // Unpublish all filtered photos
  const unpublishAllFiltered = async () => {
    const targetIds = filteredPhotos.map((p) => p.id);
    if (targetIds.length === 0) return;

    const updatedList = Array.from(
      new Set([...publishingSettings.unpublishedPhotoIds, ...targetIds])
    );
    try {
      await setPhotosPublicationBatch(targetIds, false);
      await savePublishingSettings({ unpublishedPhotoIds: updatedList });
      setActionFeedback({
        type: 'success',
        message: `تم إيقاف نشر ${targetIds.length} صورة وإخفاؤها عن الزوار.`,
      });
    } catch (err: any) {
      setActionFeedback({
        type: 'error',
        message: err?.userMessage || mapFirestoreErrorToArabic(err),
      });
    }
  };

  // Delete single photo permanently
  const confirmDelete = async () => {
    if (!photoToDelete) return;
    setIsDeleting(true);
    try {
      await deleteProductPhoto(photoToDelete);
      setPhotoToDelete(null);
      setActionFeedback({
        type: 'success',
        message: 'تم حذف الصورة نهائياً من قاعدة البيانات.',
      });
    } catch (err: any) {
      console.error('Delete error:', err);
      setActionFeedback({
        type: 'error',
        message: err?.userMessage || mapFirestoreErrorToArabic(err),
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Batch delete selected photos (after confirmation modal)
  const confirmBatchDelete = async () => {
    if (selectedPhotoIds.length === 0) return;

    setIsBatchDeleting(true);
    try {
      const photosToDelete = photos.filter((p) => selectedPhotoIds.includes(p.id));
      for (const p of photosToDelete) {
        await deleteProductPhoto(p);
      }
      setSelectedPhotoIds([]);
      setShowBatchDeleteModal(false);
      setActionFeedback({
        type: 'success',
        message: `تم حذف ${photosToDelete.length} صورة نهائياً.`,
      });
    } catch (err: any) {
      console.error('Batch delete error:', err);
      setActionFeedback({
        type: 'error',
        message: err?.userMessage || mapFirestoreErrorToArabic(err),
      });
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
      });
      setPhotoToEdit(null);
      setActionFeedback({
        type: 'success',
        message: 'تم تحديث بيانات الصورة بنجاح.',
      });
    } catch (err: any) {
      console.error('Edit error:', err);
      setActionFeedback({
        type: 'error',
        message: err?.userMessage || mapFirestoreErrorToArabic(err),
      });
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

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (p) =>
          p.title?.toLowerCase().includes(q) ||
          CATEGORIES[p.category]?.titleAr.includes(q)
      );
    }

    return result;
  }, [photos, categoryFilter, searchQuery]);

  const effectiveError = authError || authState.errorMessage || '';

  return (
    <div
      className="min-h-screen text-slate-100 flex flex-col selection:bg-sky-500/40 selection:text-white relative overflow-hidden"
      dir="rtl"
    >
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
              <div className="flex flex-wrap items-center gap-2">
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

          <div className="flex flex-wrap items-center gap-2">
            {authState.authReady && authState.isAdmin && authState.user?.email && (
              <div className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30 text-emerald-200 text-xs font-semibold">
                <UserCheck className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                <span className="font-mono text-[11px]">{authState.user.email}</span>
              </div>
            )}

            <button
              onClick={() => navigate('/')}
              className="flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-xl bg-white/[0.07] hover:bg-white/[0.14] text-slate-100 text-xs sm:text-sm font-bold border border-white/14 transition-all"
              title="العودة إلى المعرض الرئيسي"
            >
              <Home className="w-4 h-4 glass-icon" />
              <span>المعرض الرئيسي</span>
            </button>

            {authState.isAdmin && (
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

        {/* Auth Session Bootstrapping State */}
        {!authState.authReady ? (
          <div className="max-w-md mx-auto py-16">
            <div className="rounded-3xl luxury-glass-panel p-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl glass-icon-box-blue flex items-center justify-center text-sky-300">
                <RefreshCw className="w-7 h-7 animate-spin" />
              </div>
              <h2 className="text-lg font-bold text-white">جاري التحقق من جلسة المصادقة</h2>
              <p className="text-xs text-slate-300/80">
                يتم استعادة جلسة Firebase Authentication والتحقق من صلاحيات المطور...
              </p>
            </div>
          </div>
        ) : !authState.isAdmin ? (
          /* Real Firebase Authentication Gate */
          <div className="max-w-md mx-auto py-12">
            <div className="rounded-3xl luxury-glass-panel p-6 sm:p-8 text-right space-y-5">
              <div className="text-center">
                <div className="w-14 h-14 mx-auto rounded-2xl glass-icon-box-blue flex items-center justify-center text-sky-300 mb-3">
                  <Lock className="w-7 h-7 glass-icon" />
                </div>
                <h2 className="text-xl font-bold text-white mb-1">تسجيل دخول المطور</h2>
                <p className="text-xs text-slate-300/85 leading-relaxed">
                  سجّل الدخول بحساب Google المعتمد للمطور لرفع الصور ونشرها وتعديلها بأمان عبر Firebase Authentication.
                </p>
              </div>

              {effectiveError && (
                <div
                  className={`p-3.5 rounded-xl text-xs flex items-start gap-2.5 leading-relaxed ${
                    authState.reason === 'session_expired'
                      ? 'bg-amber-500/15 border border-amber-400/40 text-amber-200'
                      : 'bg-red-500/15 border border-red-400/40 text-red-200'
                  }`}
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 glass-icon" />
                  <span>{effectiveError}</span>
                </div>
              )}

              <div className="p-3.5 rounded-2xl bg-white/[0.04] border border-white/10 text-xs text-slate-300 space-y-1.5">
                <div className="font-bold text-slate-200 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-sky-300" />
                  <span>الحساب المصرح له بالإدارة:</span>
                </div>
                <div className="font-mono text-[11px] text-sky-300 break-all" dir="ltr">
                  {BOOTSTRAPPED_ADMIN_EMAIL}
                </div>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={isVerifyingAuth}
                  className="w-full py-3.5 px-4 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-bold text-sm transition-all flex items-center justify-center gap-2.5 shadow-lg disabled:opacity-60"
                >
                  {isVerifyingAuth ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin text-sky-600" />
                      <span>جاري التوثيق عبر Google...</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      <span>تسجيل الدخول بحساب Google للمطور</span>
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
              </div>
            </div>
          </div>
        ) : (
          /* Authorized Dashboard */
          <div className="space-y-8">
            {/* Global Action Feedback Banner */}
            {actionFeedback && (
              <div
                className={`p-4 rounded-2xl border flex items-center justify-between gap-3 text-xs sm:text-sm ${
                  actionFeedback.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-200'
                    : 'bg-red-950/60 border-red-700/60 text-red-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {actionFeedback.type === 'success' ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
                  )}
                  <span>{actionFeedback.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setActionFeedback(null)}
                  className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Admin Navigation Tab */}
            <div className="grid grid-cols-1 p-1.5 rounded-2xl luxury-glass-panel">
              <button
                type="button"
                className="min-h-[44px] py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 font-arabic bg-white/[0.14] border border-sky-300/45 text-white"
              >
                <ImageIcon className="w-4 h-4 glass-icon shrink-0" />
                <span>إدارة الصور ونشر المعرض</span>
              </button>
            </div>

            {/* Pending Retry Queue Recovery Section (Cloudinary succeeded, Firestore failed) */}
            {pendingRetries.length > 0 && (
              <div className="p-5 sm:p-6 rounded-3xl bg-amber-950/40 backdrop-blur-xl border border-amber-500/45 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300">
                      <AlertCircle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-amber-200">
                        صور مرفوعة سحابياً بانتظار الحفظ في Firestore ({pendingRetries.length})
                      </h3>
                      <p className="text-xs text-amber-200/80">
                        تم حفظ هذه الصور في Cloudinary لكن تعذر تسجيلها في قاعدة البيانات. يمكنك إعادة الحفظ مباشرة دون إعادة رفع الملفات.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRetryAllPending}
                    disabled={isRetryingAll}
                    className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-all disabled:opacity-60"
                  >
                    {isRetryingAll ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RotateCcw className="w-3.5 h-3.5" />
                    )}
                    <span>إعادة حفظ الكل في Firestore</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {pendingRetries.map((entry) => (
                    <div
                      key={entry.photo.id}
                      className="p-3 rounded-2xl bg-black/40 border border-amber-500/25 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={entry.photo.imageUrl}
                          alt={entry.photo.title}
                          className="w-14 h-14 rounded-xl object-cover shrink-0 border border-white/15"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {entry.photo.title}
                          </div>
                          <div className="text-[11px] text-amber-300/90 line-clamp-2 mt-0.5">
                            {entry.errorReason}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRetrySinglePending(entry)}
                          disabled={retryingPhotoId === entry.photo.id || isRetryingAll}
                          className="px-2.5 py-1.5 rounded-lg bg-emerald-500/25 hover:bg-emerald-500/40 border border-emerald-400/40 text-emerald-200 text-[11px] font-bold flex items-center gap-1"
                        >
                          {retryingPhotoId === entry.photo.id ? (
                            <RefreshCw className="w-3 h-3 animate-spin" />
                          ) : (
                            <RotateCcw className="w-3 h-3" />
                          )}
                          <span>إعادة الحفظ</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDiscardPending(entry.photo.id)}
                          className="p-1.5 rounded-lg bg-white/5 hover:bg-red-500/25 text-slate-400 hover:text-red-200"
                          title="إزالة من قائمة الانتظار"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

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
                      رفع مباشر ودائم عبر Cloudinary وحفظ فوري موثق في Firebase Firestore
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

                  {/* Title Input */}
                  <div>
                    <label className="block text-xs sm:text-sm font-bold text-slate-200 mb-1.5 font-arabic">
                      2. عنوان أو وصف الصورة (اختياري):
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
                        3. اختر الصور من جهازك (حد أقصى 15 ميجابايت لكل صورة):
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
                        accept="image/jpeg,image/png,image/webp,image/avif,image/heic,image/heif"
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
                        الصيغ المدعومة: JPG, PNG, WEBP, AVIF, HEIC — بحد أقصى 15 MB للصورة
                      </div>
                    </div>

                    {/* Previews Grid */}
                    {filePreviews.length > 0 && (
                      <div className="mt-4 p-4 rounded-2xl bg-slate-950 border border-slate-800">
                        <div className="flex items-center justify-between mb-3 text-xs text-slate-300 font-bold">
                          <span>الصور المحددة للرفع ونشرها ({filePreviews.length}):</span>
                          <span className="text-slate-500 font-normal">
                            انقر على × لإزالة أي صورة
                          </span>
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
                          <pre className="text-[11px] font-mono text-red-300 whitespace-pre-wrap">
                            {errorDetails}
                          </pre>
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
                        <span>
                          جاري رفع ونشر الصور ({currentFileIndex} من {selectedFiles.length}) —{' '}
                          {uploadProgress}%
                        </span>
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
                      إيقاف النشر يخفي الصورة عن الزوار في قاعدة البيانات دون حذفها. الحذف يزيلها نهائياً.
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
                        onClick={() => setShowBatchDeleteModal(true)}
                        disabled={isBatchDeleting}
                        className="px-3.5 py-1.5 rounded-xl bg-red-500/30 hover:bg-red-500/45 border border-red-400/45 text-white text-xs font-bold transition-all flex items-center gap-1.5"
                      >
                        {isBatchDeleting ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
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
                      const isPublished =
                        photo.published !== false &&
                        !publishingSettings.unpublishedPhotoIds.includes(photo.id);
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
                                  isSelected
                                    ? prev.filter((id) => id !== photo.id)
                                    : [...prev, photo.id]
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
                                  {photo.createdAt
                                    ? new Date(photo.createdAt).toLocaleDateString('ar-EG')
                                    : ''}
                                </span>
                              </div>
                            </div>

                            <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-800">
                              {/* Publish / Unpublish Toggle */}
                              <button
                                type="button"
                                onClick={() => togglePhotoPublish(photo)}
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
          </div>
        )}
      </main>

      {/* Delete Single Photo Confirmation Modal */}
      {photoToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050A14]/75 backdrop-blur-xl">
          <div className="max-w-md w-full luxury-glass-modal border-red-400/35 rounded-3xl p-6 text-right">
            <div className="w-12 h-12 rounded-2xl glass-icon-box-red flex items-center justify-center text-red-300 mb-4">
              <Trash2 className="w-6 h-6 glass-icon" />
            </div>

            <h4 className="text-lg font-bold text-white mb-2">تأكيد حذف الصورة</h4>
            <p className="text-xs sm:text-sm text-slate-300 mb-4">
              هل أنت متأكد من حذف هذه الصورة؟ سيتم إزالتها نهائياً من قاعدة بيانات <b>Firestore</b> ولن تظهر في المعرض.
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
                {isDeleting ? (
                  <RefreshCw className="w-4 h-4 animate-spin glass-icon" />
                ) : (
                  <Trash2 className="w-4 h-4 glass-icon" />
                )}
                <span>{isDeleting ? 'جاري الحذف...' : 'نعم، احذف نهائياً'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Delete Confirmation Modal */}
      {showBatchDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050A14]/75 backdrop-blur-xl">
          <div className="max-w-md w-full luxury-glass-modal border-red-400/35 rounded-3xl p-6 text-right">
            <div className="w-12 h-12 rounded-2xl glass-icon-box-red flex items-center justify-center text-red-300 mb-4">
              <Trash2 className="w-6 h-6 glass-icon" />
            </div>

            <h4 className="text-lg font-bold text-white mb-2">تأكيد الحذف الجماعي</h4>
            <p className="text-xs sm:text-sm text-slate-300 mb-6">
              هل أنت متأكد من حذف <b>{selectedPhotoIds.length}</b> صورة محددة نهائياً من قاعدة البيانات؟ لا يمكن التراجع عن هذه العملية.
            </p>

            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowBatchDeleteModal(false)}
                disabled={isBatchDeleting}
                className="px-4 py-2.5 rounded-xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-slate-200 text-xs sm:text-sm font-bold transition-colors"
              >
                إلغاء
              </button>
              <button
                type="button"
                onClick={confirmBatchDelete}
                disabled={isBatchDeleting}
                className="px-5 py-2.5 rounded-xl bg-red-500/25 hover:bg-red-500/40 border border-red-400/45 text-white text-xs sm:text-sm font-bold transition-colors flex items-center gap-2"
              >
                {isBatchDeleting ? (
                  <RefreshCw className="w-4 h-4 animate-spin glass-icon" />
                ) : (
                  <Trash2 className="w-4 h-4 glass-icon" />
                )}
                <span>{isBatchDeleting ? 'جاري الحذف...' : 'نعم، احذف المحدد'}</span>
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
