import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { Card, CardHeader, CardTitle, CardContent } from '../components/ui/Card';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import Alert from '../components/ui/Alert';
import UserAvatar from '../components/ui/UserAvatar';
import { Input } from '../components/ui/Input';
import Modal from '../components/ui/Modal';
import {
  updateFullProfileApi,
  updateAcademicPreferencesApi,
  updateAiPreferencesApi,
  updateNotificationPreferencesApi,
  updateAppearanceApi,
  changePasswordApi,
  exportUserDataApi,
  deleteAccountApi,
  uploadAvatarApi,
  deleteAvatarApi,
  resolveUrl,
} from '../services/api';

export default function ProfilePage() {
  const { user, updateCurrentUser, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const fileInputRef = useRef(null);

  // Primary Navigation: 'profile' | 'preferences' | 'security'
  const [activeTab, setActiveTab] = useState('profile');
  const [successMessage, setSuccessMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  // Avatar Upload State
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState(null);

  // Section 1: Profile & Academic Journey State
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [institution, setInstitution] = useState(user?.institution || '');
  const [degree, setDegree] = useState(user?.degree || '');
  const [graduationYear, setGraduationYear] = useState(user?.graduationYear || '');
  const [academicYear, setAcademicYear] = useState(user?.academicYear || '');
  const [currentSemester, setCurrentSemester] = useState(user?.currentSemester || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatarUrl || '');
  const [githubUrl, setGithubUrl] = useState(user?.githubUrl || '');
  const [linkedinUrl, setLinkedinUrl] = useState(user?.linkedinUrl || '');
  const [portfolioUrl, setPortfolioUrl] = useState(user?.portfolioUrl || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Section 2: Preferences State (Academic, AI, Notifications, Theme)
  const [primaryCareerTarget, setPrimaryCareerTarget] = useState('Software Development Engineer');
  const [weeklyDsaTarget, setWeeklyDsaTarget] = useState('10');
  const [dailyReadingMinutes, setDailyReadingMinutes] = useState('45');
  const [preferredStudyTime, setPreferredStudyTime] = useState('MORNING');
  const [interactionMode, setInteractionMode] = useState('BALANCED'); // 'CONCISE' | 'BALANCED' | 'DETAILED'
  const [groundingMode, setGroundingMode] = useState('HYBRID');       // 'STRICT' | 'HYBRID'
  const [proactiveSuggestions, setProactiveSuggestions] = useState(true);
  const [revisionReminders, setRevisionReminders] = useState(true);
  const [dailyStudyReminders, setDailyStudyReminders] = useState(true);
  const [careerActionAlerts, setCareerActionAlerts] = useState(true);
  const [processingFailureAlerts, setProcessingFailureAlerts] = useState(true);
  const [isSavingPreferences, setIsSavingPreferences] = useState(false);

  // Section 3: Account & Security State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // Synchronize state when user object updates
  useEffect(() => {
    if (user) {
      setFullName(user.fullName || '');
      setInstitution(user.institution || '');
      setDegree(user.degree || '');
      setGraduationYear(user.graduationYear || '');
      setAcademicYear(user.academicYear || '');
      setCurrentSemester(user.currentSemester || '');
      setBio(user.bio || '');
      setAvatarUrl(user.avatarUrl || '');
      setGithubUrl(user.githubUrl || '');
      setLinkedinUrl(user.linkedinUrl || '');
      setPortfolioUrl(user.portfolioUrl || '');

      if (user.academicPreferencesJson) {
        try {
          const ac = JSON.parse(user.academicPreferencesJson);
          if (ac.primaryCareerTarget) setPrimaryCareerTarget(ac.primaryCareerTarget);
          if (ac.weeklyDsaTarget) setWeeklyDsaTarget(String(ac.weeklyDsaTarget));
          if (ac.dailyReadingMinutes) setDailyReadingMinutes(String(ac.dailyReadingMinutes));
          if (ac.preferredStudyTime) setPreferredStudyTime(ac.preferredStudyTime);
        } catch {
          // ignore parsing error
        }
      }

      if (user.aiPreferencesJson) {
        try {
          const ai = JSON.parse(user.aiPreferencesJson);
          if (ai.interactionMode) setInteractionMode(ai.interactionMode);
          if (ai.groundingMode) setGroundingMode(ai.groundingMode);
          if (ai.proactiveSuggestions !== undefined) setProactiveSuggestions(Boolean(ai.proactiveSuggestions));
        } catch {
          // ignore parsing error
        }
      }

      if (user.notificationPreferencesJson) {
        try {
          const np = JSON.parse(user.notificationPreferencesJson);
          if (np.revisionReminders !== undefined) setRevisionReminders(Boolean(np.revisionReminders));
          if (np.dailyStudyReminders !== undefined) setDailyStudyReminders(Boolean(np.dailyStudyReminders));
          if (np.careerActionAlerts !== undefined) setCareerActionAlerts(Boolean(np.careerActionAlerts));
          if (np.processingFailureAlerts !== undefined) setProcessingFailureAlerts(Boolean(np.processingFailureAlerts));
        } catch {
          // ignore parsing error
        }
      }
    }
  }, [user]);

  if (!user) {
    return null;
  }

  const initials = user.fullName
    ? user.fullName
        .split(' ')
        .filter(Boolean)
        .map((n) => n[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : 'ST';

  // ---------------------------------------------------------------------------
  // AVATAR UPLOAD & REMOVAL
  // ---------------------------------------------------------------------------
  const handleAvatarFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setSuccessMessage('');
    setErrorMessage('');

    // Client-side file type validation
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!allowedTypes.includes(file.type.toLowerCase())) {
      setErrorMessage('Please select a valid image file (JPEG, PNG, WEBP, or GIF).');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // Client-side 5MB size limit validation
    const maxSizeBytes = 5 * 1024 * 1024;
    if (file.size > maxSizeBytes) {
      setErrorMessage('Image size must be less than 5MB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    // Generate local preview immediately
    const objectUrl = URL.createObjectURL(file);
    setAvatarPreview(objectUrl);
    setIsUploadingAvatar(true);

    try {
      const updatedUser = await uploadAvatarApi(file);
      updateCurrentUser(updatedUser);
      setAvatarUrl(updatedUser.avatarUrl || '');
      setAvatarPreview(null);
      setSuccessMessage('Profile photo updated successfully.');
    } catch (err) {
      setAvatarPreview(null);
      setErrorMessage(err.message || 'Failed to upload profile photo.');
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemoveAvatar = async () => {
    setSuccessMessage('');
    setErrorMessage('');
    setIsUploadingAvatar(true);

    try {
      const updatedUser = await deleteAvatarApi();
      updateCurrentUser(updatedUser);
      setAvatarUrl('');
      setAvatarPreview(null);
      setSuccessMessage('Profile photo removed.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to remove profile photo.');
    } finally {
      setIsUploadingAvatar(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // ---------------------------------------------------------------------------
  // PROFILE INFORMATION SAVE
  // ---------------------------------------------------------------------------
  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSuccessMessage('');
    setErrorMessage('');

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMessage('Full name must be at least 2 characters long.');
      return;
    }

    setIsSavingProfile(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        institution: institution.trim() || null,
        degree: degree.trim() || null,
        graduationYear: graduationYear ? Number(graduationYear) : null,
        academicYear: academicYear.trim() || null,
        currentSemester: currentSemester ? Number(currentSemester) : null,
        bio: bio.trim() || null,
        avatarUrl: avatarUrl ? avatarUrl.trim() : null,
        githubUrl: githubUrl.trim() || null,
        linkedinUrl: linkedinUrl.trim() || null,
        portfolioUrl: portfolioUrl.trim() || null,
      };
      const updated = await updateFullProfileApi(payload);
      updateCurrentUser(updated);
      setSuccessMessage('Profile information saved successfully.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save profile information.');
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleDiscardProfile = () => {
    if (user) {
      setFullName(user.fullName || '');
      setInstitution(user.institution || '');
      setDegree(user.degree || '');
      setGraduationYear(user.graduationYear || '');
      setAcademicYear(user.academicYear || '');
      setCurrentSemester(user.currentSemester || '');
      setBio(user.bio || '');
      setGithubUrl(user.githubUrl || '');
      setLinkedinUrl(user.linkedinUrl || '');
      setPortfolioUrl(user.portfolioUrl || '');
      setSuccessMessage('Changes reverted.');
    }
  };

  // ---------------------------------------------------------------------------
  // PREFERENCES SAVE (ACADEMIC, AI, NOTIFICATIONS)
  // ---------------------------------------------------------------------------
  const handleSaveAllPreferences = async (e) => {
    e.preventDefault();
    setSuccessMessage('');
    setErrorMessage('');
    setIsSavingPreferences(true);

    try {
      const academicPayload = {
        primaryCareerTarget: primaryCareerTarget.trim() || null,
        weeklyDsaTarget: weeklyDsaTarget ? Number(weeklyDsaTarget) : 10,
        dailyReadingMinutes: dailyReadingMinutes ? Number(dailyReadingMinutes) : 45,
        preferredStudyTime,
      };
      const aiPayload = {
        interactionMode,
        groundingMode,
        proactiveSuggestions,
      };
      const notificationPayload = {
        revisionReminders,
        dailyStudyReminders,
        careerActionAlerts,
        processingFailureAlerts,
      };

      // Sequential updates avoid concurrent optimistic/row lock contention on the shared user record.
      await updateAcademicPreferencesApi(academicPayload);
      await updateAiPreferencesApi(aiPayload);
      const updatedUser = await updateNotificationPreferencesApi(notificationPayload);
      updateCurrentUser(updatedUser);

      setSuccessMessage('Your preferences and study targets have been saved.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to save preferences.');
    } finally {
      setIsSavingPreferences(false);
    }
  };

  const handleThemeChange = async (newTheme) => {
    setTheme(newTheme);
    setErrorMessage('');
    try {
      const updated = await updateAppearanceApi(newTheme.toUpperCase());
      updateCurrentUser(updated);
      setSuccessMessage(`Theme switched to ${newTheme} mode.`);
    } catch (err) {
      setErrorMessage(err.message || 'Theme changed locally, but failed to save preference to server.');
    }
  };

  // ---------------------------------------------------------------------------
  // SECURITY & PASSWORD
  // ---------------------------------------------------------------------------
  const handleChangePassword = async (e) => {
    e.preventDefault();
    setSuccessMessage('');
    setErrorMessage('');

    if (!currentPassword) {
      setErrorMessage('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setErrorMessage('New password and confirmation do not match.');
      return;
    }

    setIsChangingPassword(true);
    try {
      await changePasswordApi(currentPassword, newPassword);
      setSuccessMessage('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to change password. Verify your current password.');
    } finally {
      setIsChangingPassword(false);
    }
  };

  // ---------------------------------------------------------------------------
  // DATA EXPORT & ACCOUNT DELETION
  // ---------------------------------------------------------------------------
  const handleExportData = async () => {
    setIsExporting(true);
    setErrorMessage('');
    try {
      const data = await exportUserDataApi();
      const jsonString = `data:text/json;charset=utf-8,${encodeURIComponent(
        JSON.stringify(data, null, 2)
      )}`;
      const downloadAnchor = document.createElement('a');
      downloadAnchor.setAttribute('href', jsonString);
      downloadAnchor.setAttribute(
        'download',
        `scholartwin-export-${user.email.replace(/[^a-zA-Z0-9]/g, '_')}-${new Date().toISOString().slice(0, 10)}.json`
      );
      document.body.appendChild(downloadAnchor);
      downloadAnchor.click();
      downloadAnchor.remove();
      setSuccessMessage('Personal data archive downloaded successfully.');
    } catch (err) {
      setErrorMessage(err.message || 'Failed to export personal data.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmationText.trim().toUpperCase() !== 'DELETE') {
      setErrorMessage('Please type DELETE in capital letters to confirm account deletion.');
      return;
    }

    setIsDeletingAccount(true);
    try {
      await deleteAccountApi();
      setIsDeleteModalOpen(false);
      await logout();
      window.location.href = '/';
    } catch (err) {
      setErrorMessage(err.message || 'Failed to delete account.');
      setIsDeletingAccount(false);
    }
  };

  const activeAvatarSrc = avatarPreview || (avatarUrl ? resolveUrl(avatarUrl) : null);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* -----------------------------------------------------------------------
          TOP PROFILE BANNER & AVATAR MANAGEMENT
         ----------------------------------------------------------------------- */}
      <div className="bg-bg-surface border border-border-default rounded-3xl p-6 sm:p-8 shadow-card">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5 text-center sm:text-left">
            {/* Interactive Avatar Container */}
            <div className="relative group shrink-0">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-3xl bg-brand-navy border-2 border-brand-teal/50 overflow-hidden shadow-lg flex items-center justify-center relative">
                <UserAvatar
                  src={activeAvatarSrc}
                  name={user.fullName}
                  fallbackText={<span className="text-3xl sm:text-4xl font-black text-brand-gold">{initials}</span>}
                  className="w-full h-full flex items-center justify-center"
                />

                {/* Upload Spinner Overlay */}
                {isUploadingAvatar && (
                  <div className="absolute inset-0 bg-brand-navy/80 backdrop-blur-xs flex flex-col items-center justify-center gap-1.5 z-20">
                    <svg className="animate-spin h-6 w-6 text-brand-teal" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span className="text-[10px] font-bold text-white uppercase tracking-wider">Uploading</span>
                  </div>
                )}
              </div>

              {/* Fast Camera Action Trigger */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingAvatar}
                className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-brand-teal text-white flex items-center justify-center shadow-md hover:scale-105 active:scale-95 transition-all cursor-pointer border-2 border-bg-surface"
                title="Change Profile Photo"
                aria-label="Change profile photo"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </button>

              {/* Hidden Native File Input */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={handleAvatarFileSelect}
                className="hidden"
                id="avatar-file-input"
              />
            </div>

            {/* User Identity Details */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2.5 flex-wrap justify-center sm:justify-start">
                <h1 className="text-2xl sm:text-3xl font-black text-text-primary tracking-tight">
                  {user.fullName}
                </h1>
                <Badge variant="teal">Student</Badge>
                {user.isActive && <Badge variant="success">Active</Badge>}
              </div>

              <p className="text-xs sm:text-sm text-text-muted">
                {user.email}
              </p>

              {(institution || degree) && (
                <div className="flex items-center gap-2 text-xs text-text-secondary font-medium flex-wrap justify-center sm:justify-start pt-0.5">
                  <svg className="w-4 h-4 text-brand-teal shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" />
                  </svg>
                  <span>{degree ? `${degree}` : ''} {institution ? `• ${institution}` : ''}</span>
                  {currentSemester && (
                    <span className="px-2 py-0.5 rounded-full bg-brand-teal/15 text-brand-teal font-semibold text-[11px]">
                      Semester {currentSemester}
                    </span>
                  )}
                </div>
              )}

              {/* Photo Controls */}
              <div className="flex items-center gap-2 pt-2 justify-center sm:justify-start">
                <Button
                  variant="outline"
                  size="xs"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                >
                  <svg className="w-3.5 h-3.5 mr-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>
                  {avatarUrl ? 'Change Photo' : 'Upload Photo'}
                </Button>

                {avatarUrl && (
                  <Button
                    variant="ghost"
                    size="xs"
                    onClick={handleRemoveAvatar}
                    disabled={isUploadingAvatar}
                    className="text-rose-600 dark:text-rose-400 hover:bg-rose-500/10"
                  >
                    Remove
                  </Button>
                )}
                <span className="text-[11px] text-text-muted hidden md:inline ml-1">
                  JPG, PNG, WEBP, or GIF • Max 5MB
                </span>
              </div>
            </div>
          </div>

          {/* Quick Sign Out Action */}
          <div className="self-center sm:self-auto shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsLogoutModalOpen(true)}
              className="text-text-muted hover:text-rose-500 hover:border-rose-500/40"
            >
              <svg className="w-4 h-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              Sign Out
            </Button>
          </div>
        </div>
      </div>

      {/* Global Alerts */}
      {successMessage && (
        <Alert
          variant="success"
          title="Updated"
          onClose={() => setSuccessMessage('')}
        >
          {successMessage}
        </Alert>
      )}

      {errorMessage && (
        <Alert
          variant="error"
          title="Attention"
          onClose={() => setErrorMessage('')}
        >
          {errorMessage}
        </Alert>
      )}

      {/* -----------------------------------------------------------------------
          NAVIGATION TABS (CONSOLIDATED 3-PILLAR EXPERIENCE)
         ----------------------------------------------------------------------- */}
      <div className="flex border-b border-border-default gap-2 overflow-x-auto pb-px">
        {[
          {
            id: 'profile',
            label: 'My Profile',
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            ),
          },
          {
            id: 'preferences',
            label: 'Preferences & AI',
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              </svg>
            ),
          },
          {
            id: 'security',
            label: 'Account & Security',
            icon: (
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            ),
          },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 text-xs sm:text-sm font-semibold rounded-t-2xl transition-all cursor-pointer whitespace-nowrap ${
                isActive
                  ? 'bg-bg-surface text-brand-teal border-t-2 border-t-brand-teal border-x border-border-default shadow-xs -mb-px font-bold'
                  : 'text-text-muted hover:text-text-primary hover:bg-bg-surface-elevated/40'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* -----------------------------------------------------------------------
          TAB 1: MY PROFILE (PERSONAL, ACADEMIC & SOCIAL DETAILS)
         ----------------------------------------------------------------------- */}
      {activeTab === 'profile' && (
        <form onSubmit={handleSaveProfile} className="space-y-6">
          {/* Card A: Personal Info */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-teal" />
                Personal Information
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Full Name *"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Alan Turing"
                  required
                />
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Account Email Address
                  </label>
                  <input
                    type="email"
                    value={user.email}
                    disabled
                    className="w-full bg-bg-surface-elevated/60 border border-border-default rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-text-muted cursor-not-allowed select-none"
                  />
                  <span className="text-[11px] text-text-muted mt-1 block">
                    Verified system email cannot be modified directly.
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                  About You / Bio
                </label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Share a short bio, research focus, or personal academic journey..."
                  className="w-full bg-bg-surface-elevated border border-border-default rounded-xl p-3 text-xs sm:text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-brand-teal transition-all"
                />
              </div>
            </CardContent>
          </Card>

          {/* Card B: Academic Journey Details */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-gold" />
                Academic Enrollment & Journey
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="College / University / Institution"
                  value={institution}
                  onChange={(e) => setInstitution(e.target.value)}
                  placeholder="e.g. Stanford University"
                />
                <Input
                  label="Degree / Major"
                  value={degree}
                  onChange={(e) => setDegree(e.target.value)}
                  placeholder="e.g. B.Tech Computer Science & Engineering"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Current Semester
                  </label>
                  <select
                    value={currentSemester || ''}
                    onChange={(e) => setCurrentSemester(e.target.value)}
                    className="w-full bg-bg-surface-elevated border border-border-default rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
                  >
                    <option value="">Select Semester</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((sem) => (
                      <option key={sem} value={sem}>
                        Semester {sem}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Academic Year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="e.g. 3rd Year / Junior"
                />

                <Input
                  label="Graduation Year"
                  type="number"
                  min="2000"
                  max="2035"
                  value={graduationYear}
                  onChange={(e) => setGraduationYear(e.target.value)}
                  placeholder="e.g. 2026"
                />
              </div>
            </CardContent>
          </Card>

          {/* Card C: Professional & Social Profiles */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-teal" />
                Professional & Social Profiles
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="GitHub Profile URL"
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="https://github.com/username"
                />
                <Input
                  label="LinkedIn Profile URL"
                  value={linkedinUrl}
                  onChange={(e) => setLinkedinUrl(e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                />
                <Input
                  label="Personal Portfolio / Website"
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://yourportfolio.dev"
                />
              </div>
            </CardContent>
          </Card>

          {/* Bottom Action Bar */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleDiscardProfile}
              disabled={isSavingProfile}
            >
              Discard Changes
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={isSavingProfile}
            >
              {isSavingProfile ? 'Saving Changes...' : 'Save Profile Changes'}
            </Button>
          </div>
        </form>
      )}

      {/* -----------------------------------------------------------------------
          TAB 2: PREFERENCES & AI (THEME, AI INTELLIGENCE, STUDY TARGETS, ALERTS)
         ----------------------------------------------------------------------- */}
      {activeTab === 'preferences' && (
        <form onSubmit={handleSaveAllPreferences} className="space-y-6">
          {/* Card A: Appearance & Theme Toggle */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-teal" />
                Interface Appearance & Theme
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-xs text-text-muted">
                Select your preferred theme. Changes are applied instantly and saved to your account.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {[
                  {
                    id: 'dark',
                    title: 'Dark Mode',
                    desc: 'Deep Navy (#0A1828) with Turquoise and Gold accents',
                    active: theme === 'dark',
                    previewClass: 'bg-[#0A1828] text-white border-brand-teal/40',
                  },
                  {
                    id: 'light',
                    title: 'Light Mode',
                    desc: 'Clean, high-contrast academic daylight workspace',
                    active: theme === 'light',
                    previewClass: 'bg-white text-slate-900 border-slate-200',
                  },
                  {
                    id: 'system',
                    title: 'System Default',
                    desc: 'Follow your operating system day/night schedule',
                    active: theme === 'system',
                    previewClass: 'bg-gradient-to-r from-[#0A1828] to-slate-100 text-text-primary border-border-default',
                  },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleThemeChange(item.id)}
                    className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative shadow-xs ${
                      item.active
                        ? 'border-brand-teal ring-2 ring-brand-teal/30 bg-bg-surface-elevated'
                        : 'border-border-default hover:border-brand-teal/40 bg-bg-surface'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-bold text-xs sm:text-sm text-text-primary">{item.title}</span>
                      {item.active && (
                        <span className="w-2 h-2 rounded-full bg-brand-teal animate-pulse" />
                      )}
                    </div>
                    <p className="text-[11px] text-text-muted">{item.desc}</p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Card B: AI Twin Intelligence Settings */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-gold" />
                AI ScholarTwin Response Preferences
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Response Depth
                  </label>
                  <select
                    value={interactionMode}
                    onChange={(e) => setInteractionMode(e.target.value)}
                    className="w-full bg-bg-surface-elevated border border-border-default rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
                  >
                    <option value="CONCISE">Concise — Direct answers, quick bullet points</option>
                    <option value="BALANCED">Balanced — Clear explanations with code & examples</option>
                    <option value="DETAILED">Detailed — Deep-dive academic theory & derivations</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    RAG Grounding Mode
                  </label>
                  <select
                    value={groundingMode}
                    onChange={(e) => setGroundingMode(e.target.value)}
                    className="w-full bg-bg-surface-elevated border border-border-default rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
                  >
                    <option value="HYBRID">Hybrid — Use uploaded notes with general AI knowledge</option>
                    <option value="STRICT">Strict — Answer exclusively from uploaded course documents</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 border-t border-border-subtle">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={proactiveSuggestions}
                    onChange={(e) => setProactiveSuggestions(e.target.checked)}
                    className="w-4 h-4 rounded border-border-default text-brand-teal focus:ring-brand-teal cursor-pointer"
                  />
                  <div>
                    <span className="text-xs font-bold text-text-primary block">
                      Proactive Study Recommendations
                    </span>
                    <span className="text-[11px] text-text-muted block">
                      Allow your AI Twin to recommend revision topics, DSA drills, and study activities based on recent activity.
                    </span>
                  </div>
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Card C: Academic & Career Study Targets */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-teal" />
                Study Goals & Career Targets
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Target Career Role"
                  value={primaryCareerTarget}
                  onChange={(e) => setPrimaryCareerTarget(e.target.value)}
                  placeholder="e.g. Software Engineer, ML Engineer"
                />

                <div>
                  <label className="block text-xs font-semibold text-text-secondary uppercase tracking-wider mb-1.5">
                    Preferred Study Time
                  </label>
                  <select
                    value={preferredStudyTime}
                    onChange={(e) => setPreferredStudyTime(e.target.value)}
                    className="w-full bg-bg-surface-elevated border border-border-default rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-brand-teal"
                  >
                    <option value="MORNING">Morning (6 AM - 12 PM)</option>
                    <option value="AFTERNOON">Afternoon (12 PM - 6 PM)</option>
                    <option value="EVENING">Evening (6 PM - 10 PM)</option>
                    <option value="NIGHT">Night (10 PM - 2 AM)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Weekly DSA Target (Problems)"
                  type="number"
                  min="1"
                  max="100"
                  value={weeklyDsaTarget}
                  onChange={(e) => setWeeklyDsaTarget(e.target.value)}
                />

                <Input
                  label="Daily Coursework Reading (Minutes)"
                  type="number"
                  min="5"
                  max="360"
                  value={dailyReadingMinutes}
                  onChange={(e) => setDailyReadingMinutes(e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Card D: Notification & Study Alerts */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-gold" />
                Study Alerts & Notifications
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3.5">
              {[
                {
                  id: 'revisionReminders',
                  label: 'Spaced Revision Queue Alerts',
                  desc: 'Notify when queued DSA or coursework concepts are due for review.',
                  checked: revisionReminders,
                  onChange: setRevisionReminders,
                },
                {
                  id: 'dailyStudyReminders',
                  label: 'Daily Study Session Prompts',
                  desc: 'Remind you to maintain your practice streak at your preferred study time.',
                  checked: dailyStudyReminders,
                  onChange: setDailyStudyReminders,
                },
                {
                  id: 'careerActionAlerts',
                  label: 'Career Readiness Action Deadlines',
                  desc: 'Reminders for resume milestones and career preparation steps.',
                  checked: careerActionAlerts,
                  onChange: setCareerActionAlerts,
                },
                {
                  id: 'processingFailureAlerts',
                  label: 'Document Processing Status Alerts',
                  desc: 'In-app notification when OCR or chunking completes or encounters an issue.',
                  checked: processingFailureAlerts,
                  onChange: setProcessingFailureAlerts,
                },
              ].map((item) => (
                <label key={item.id} className="flex items-start gap-3 cursor-pointer py-1">
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={(e) => item.onChange(e.target.checked)}
                    className="w-4 h-4 rounded border-border-default text-brand-teal focus:ring-brand-teal cursor-pointer mt-0.5"
                  />
                  <div>
                    <span className="text-xs font-bold text-text-primary block">
                      {item.label}
                    </span>
                    <span className="text-[11px] text-text-muted block">
                      {item.desc}
                    </span>
                  </div>
                </label>
              ))}
            </CardContent>
          </Card>

          {/* Action Bar */}
          <div className="flex items-center justify-end pt-2">
            <Button
              type="submit"
              variant="primary"
              disabled={isSavingPreferences}
            >
              {isSavingPreferences ? 'Saving Preferences...' : 'Save All Preferences'}
            </Button>
          </div>
        </form>
      )}

      {/* -----------------------------------------------------------------------
          TAB 3: ACCOUNT & SECURITY (PASSWORD, DATA EXPORT, DANGER ZONE)
         ----------------------------------------------------------------------- */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          {/* Card A: Change Password */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-teal" />
                Change Account Password
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4 max-w-xl">
                <Input
                  label="Current Password *"
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Enter your current password"
                  required
                />

                <Input
                  label="New Password * (Min. 8 characters)"
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Create a strong new password"
                  required
                />

                <Input
                  label="Confirm New Password *"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your new password"
                  required
                />

                <div className="pt-2">
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isChangingPassword}
                  >
                    {isChangingPassword ? 'Updating Password...' : 'Update Password'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Card B: Data Portability & Archive */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base font-bold flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-brand-gold" />
                Data Portability & Export
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-text-muted">
                Download a complete, machine-readable JSON archive of all your ScholarTwin materials: course notes, document records, DSA coding logs, career readiness evaluations, and personal preferences.
              </p>
              <div>
                <Button
                  variant="outline"
                  onClick={handleExportData}
                  disabled={isExporting}
                >
                  <svg className="w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                  {isExporting ? 'Generating Archive...' : 'Download Personal Data Archive (.JSON)'}
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Card C: Danger Zone */}
          <Card className="border-rose-500/30 bg-rose-500/5">
            <CardHeader>
              <CardTitle className="text-base font-bold text-rose-600 dark:text-rose-400 flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                Danger Zone
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs text-text-muted">
                Permanently delete your account and all associated data. This action is irreversible and cascades deletion across all documents, uploaded PDF/DOCX files, DSA tracking history, career analyses, and account credentials.
              </p>
              <div>
                <Button
                  variant="destructive"
                  onClick={() => {
                    setDeleteConfirmationText('');
                    setIsDeleteModalOpen(true);
                  }}
                >
                  Delete Account
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* -----------------------------------------------------------------------
          CONFIRMATION MODALS
         ----------------------------------------------------------------------- */}
      {/* Sign Out Modal */}
      <Modal
        isOpen={isLogoutModalOpen}
        onClose={() => setIsLogoutModalOpen(false)}
        title="Sign Out"
        maxWidth="max-w-md"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button variant="outline" size="sm" onClick={() => setIsLogoutModalOpen(false)}>
              Stay Signed In
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={async () => {
                await logout();
                window.location.href = '/login';
              }}
            >
              Confirm Sign Out
            </Button>
          </div>
        }
      >
        <p className="text-xs sm:text-sm text-text-muted">
          Are you sure you want to sign out of AI ScholarTwin? Your current workspace session will be closed on this browser.
        </p>
      </Modal>

      {/* Delete Account Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Permanently Delete Account"
        maxWidth="max-w-lg"
        footer={
          <div className="flex items-center justify-end gap-3 w-full">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={isDeletingAccount}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteAccount}
              disabled={deleteConfirmationText.trim().toUpperCase() !== 'DELETE' || isDeletingAccount}
            >
              {isDeletingAccount ? 'Deleting Account...' : 'Permanently Delete'}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 rounded-xl text-xs text-rose-600 dark:text-rose-400 font-medium">
            This action cannot be undone. All your notes, uploaded files, DSA problem records, and account data will be permanently wiped from both disk storage and database.
          </div>
          <div>
            <label className="block text-xs font-semibold text-text-secondary mb-1.5">
              Type <span className="font-mono text-rose-500 font-bold">DELETE</span> to confirm:
            </label>
            <input
              type="text"
              value={deleteConfirmationText}
              onChange={(e) => setDeleteConfirmationText(e.target.value)}
              placeholder="DELETE"
              className="w-full bg-bg-surface-elevated border border-border-default rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-text-primary focus:outline-none focus:ring-2 focus:ring-rose-500"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
