import React, { useState, useEffect } from 'react';
import { HardDrive, KeyRound, UserCheck, ImagePlus, CheckCircle2 } from 'lucide-react';
import { compressCoverImageToDataUrl } from '../../services/multiStorageUploader';

export default function UserProfileTab({ session }) {
  const { user, authLoading, updateProfile, linkUserGoogleDrive } = session;

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name || '');
    setUsername(user.username || '');
    setBio(user.bio || '');
    setAvatarUrl(user.avatar_url || '');
  }, [user]);

  const handleAvatarFile = async (e) => {
    const img = e.target.files?.[0];
    if (!img) return;
    try {
      const dataUrl = await compressCoverImageToDataUrl(img, 240);
      setAvatarUrl(dataUrl);
    } catch {
      setMsg({ type: 'error', text: 'Could not read selected image.' });
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    try {
      await updateProfile({
        full_name: fullName,
        username,
        bio,
        avatar_url: avatarUrl,
      });
      setMsg({ type: 'success', text: 'Profile details updated successfully!' });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    if (newPassword.length < 6) {
      setMsg({ type: 'error', text: 'New password must be at least 6 characters.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      setMsg({ type: 'error', text: 'New password and confirm password do not match.' });
      return;
    }

    try {
      await updateProfile({
        full_name: user.full_name,
        username: user.username,
        bio: user.bio,
        current_password: currentPassword || undefined,
        new_password: newPassword,
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setMsg({
        type: 'success',
        text: 'Password updated! You can now sign in with your Email & Password anytime.',
      });
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {msg.text && (
        <div
          className={`p-3 rounded-xl text-xs font-medium border flex items-center gap-2 ${
            msg.type === 'error'
              ? 'bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
          }`}
        >
          {msg.type === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
          <span>{msg.text}</span>
        </div>
      )}

      {/* 1. Google Drive Cloud Storage Link Card */}
      <div className="p-5 rounded-3xl bg-white dark:bg-zinc-900 border border-amber-900/15 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold">
            <HardDrive className="w-4 h-4 text-amber-700" />
            <span>Personal Google Drive Storage</span>
          </div>
          <p className="text-xs text-zinc-500">
            {user.linked_drive_folder_id
              ? `Connected Folder ID: ${user.linked_drive_folder_id}`
              : 'Link your Google Drive to host your uploaded books directly in your own storage.'}
          </p>
        </div>

        <button
          type="button"
          onClick={linkUserGoogleDrive}
          disabled={authLoading}
          className="px-4 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold shrink-0 cursor-pointer"
        >
          {user.linked_drive_folder_id ? 'Re-verify Drive' : 'Link Google Drive'}
        </button>
      </div>

      {/* 2. Personal Profile Details Form */}
      <form
        onSubmit={handleSaveProfile}
        className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-amber-900/15 dark:border-zinc-800 space-y-4 shadow-xs"
      >
        <div className="flex items-center gap-2 text-sm font-bold pb-2 border-b border-zinc-200 dark:border-zinc-800">
          <UserCheck className="w-4 h-4 text-amber-700" />
          <span>Edit Public Profile</span>
        </div>

        {/* Avatar Picker */}
        <div className="flex items-center gap-4">
          {avatarUrl ? (
            <img
              src={avatarUrl}
              alt={fullName}
              className="w-16 h-16 rounded-2xl object-cover border border-amber-500/30"
            />
          ) : (
            <div className="w-16 h-16 rounded-2xl bg-amber-700 text-white font-bold text-xl flex items-center justify-center">
              {fullName?.[0]?.toUpperCase() || 'U'}
            </div>
          )}

          <label className="px-3.5 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer">
            <ImagePlus className="w-4 h-4 text-amber-700" /> Change Profile Photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarFile}
              className="hidden"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">Display Name</label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Unique Username</label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium mb-1">Email Address (Read-only)</label>
          <input
            type="email"
            disabled
            value={user.email}
            className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-100 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 opacity-70"
          />
        </div>

        <div>
          <label className="block text-xs font-medium mb-1">Bio / About You</label>
          <textarea
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Write a short bio shown on your published books..."
            className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
          />
        </div>

        <button
          type="submit"
          disabled={authLoading}
          className="px-5 py-2.5 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          Save Profile Details
        </button>
      </form>

      {/* 3. Password & Account Security Form */}
      <form
        onSubmit={handleChangePassword}
        className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-zinc-900 border border-amber-900/15 dark:border-zinc-800 space-y-4 shadow-xs"
      >
        <div className="flex items-center gap-2 text-sm font-bold pb-2 border-b border-zinc-200 dark:border-zinc-800">
          <KeyRound className="w-4 h-4 text-amber-700" />
          <span>{user.has_password ? 'Change Account Password' : 'Set Login Password'}</span>
        </div>

        {user.has_password && (
          <div>
            <label className="block text-xs font-medium mb-1">Current Password *</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="Enter current password"
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium mb-1">New Password (Min 6 chars) *</label>
            <input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="New password"
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Confirm New Password *</label>
            <input
              type="password"
              required
              minLength={6}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Repeat new password"
              className="w-full px-3.5 py-2 rounded-xl text-sm bg-zinc-50 dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-700"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={authLoading}
          className="px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-amber-600 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
        >
          {user.has_password ? 'Update Password' : 'Create Login Password'}
        </button>
      </form>
    </div>
  );
}