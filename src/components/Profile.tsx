import React, { useState, useRef, useEffect } from 'react';
import {
  User as UserIcon,
  Glasses,
  Clock,
  Flame,
  Award,
  Sparkles,
  CheckCircle2,
  Edit3,
  Save,
  Users,
  ShieldCheck,
  Calendar,
  Heart,
  Camera,
  Trash2,
  Upload,
  AlertTriangle
} from 'lucide-react';
import { User, StreakInfo } from '../types';
import { StorageService } from '../services/storage';
import { apiService } from '../services/api';
import { AvatarCropModal } from './common/AvatarCropModal';

interface ProfileProps {
  user: User;
  streakInfo: StreakInfo;
  onUpdateUser: (updated: User) => void;
  onSwitchUser?: (newUser: User) => void;
  onOpenAuth?: () => void;
}

export const Profile: React.FC<ProfileProps> = ({
  user,
  streakInfo,
  onUpdateUser,
  onSwitchUser,
  onOpenAuth,
}) => {
  const [formData, setFormData] = useState<User>({ ...user });
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    setFormData({ ...user });
  }, [user]);

  const [selectedImageSrc, setSelectedImageSrc] = useState<string | null>(null);
  const [isCropModalOpen, setIsCropModalOpen] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    setUploadError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate 5MB limit
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File size exceeds 5 MB limit. Please select a smaller photo.');
      return;
    }

    // Validate MIME type
    const validTypes = ['image/jpeg', 'image/png', 'image/jpg', 'image/webp'];
    if (!validTypes.includes(file.type.toLowerCase())) {
      setUploadError('Invalid file format. Please upload a PNG, JPG, JPEG, or WEBP image.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      if (event.target?.result) {
        setSelectedImageSrc(event.target.result as string);
        setIsCropModalOpen(true);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSaveCroppedAvatar = async (croppedBase64: string) => {
    setUploadError(null);
    const res = await apiService.uploadAvatar(croppedBase64);
    if (res.success && res.user) {
      onUpdateUser(res.user);
    } else {
      setUploadError(res.error || 'Failed to upload profile picture.');
    }
  };

  const handleRemovePhoto = async () => {
    if (!window.confirm('Remove your custom profile picture and restore your initials avatar?')) return;
    setUploadError(null);
    const res = await apiService.deleteAvatar();
    if (res.success && res.user) {
      onUpdateUser(res.user);
    } else {
      setUploadError(res.error || 'Failed to remove photo.');
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateUser(formData);
    setSavedSuccess(true);
    setIsEditing(false);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const badges = [
    {
      id: 'streak-7',
      name: '7-Day Eye Guardian',
      desc: 'Maintained 7 consecutive days of eye care habits',
      earned: streakInfo.longestStreak >= 7,
      icon: Flame,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10 border-amber-500/30',
    },
    {
      id: 'break-master',
      name: '20-20-20 Champion',
      desc: 'Regularly rested eyes every 20 minutes',
      earned: true,
      icon: Award,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10 border-emerald-500/30',
    },
    {
      id: 'distance-pro',
      name: 'Ergonomic Pro',
      desc: 'Kept 50-70cm distance during long focus work',
      earned: true,
      icon: ShieldCheck,
      color: 'text-teal-400',
      bg: 'bg-teal-500/10 border-teal-500/30',
    },
    {
      id: 'water-hero',
      name: 'Hydration Hero',
      desc: 'Kept tear-film moisture optimal with daily water logs',
      earned: true,
      icon: Sparkles,
      color: 'text-cyan-400',
      bg: 'bg-cyan-500/10 border-cyan-500/30',
    },
  ];

  const defaultInitialsAvatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'User')}&background=0D9488&color=fff&bold=true`;

  return (
    <div className="space-y-8 pb-6 animate-in fade-in duration-300">
      {/* Hidden System File Picker */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileSelect}
        accept="image/png, image/jpeg, image/jpg, image/webp"
        className="hidden"
      />

      {/* Upload Error Alert */}
      {uploadError && (
        <div className="p-4 rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center justify-between animate-in fade-in">
          <div className="flex items-center space-x-2">
            <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
            <span>{uploadError}</span>
          </div>
          <button onClick={() => setUploadError(null)} className="text-slate-400 hover:text-white text-xs">Dismiss</button>
        </div>
      )}

      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-slate-850 to-teal-950/60 border border-slate-800 p-6 sm:p-8 shadow-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center space-y-4 sm:space-y-0 sm:space-x-6">
            {/* Interactive Avatar Container with Hover Overlay */}
            <div className="relative group shrink-0 self-start sm:self-auto">
              <div className="relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border-2 border-emerald-500/50 shadow-xl shadow-emerald-500/20 bg-slate-950 flex items-center justify-center">
                <img
                  src={user.avatar || defaultInitialsAvatar}
                  alt={user.name}
                  onError={(e) => {
                    e.currentTarget.src = defaultInitialsAvatar;
                  }}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col items-center justify-center text-white text-[10px] font-bold space-y-1 cursor-pointer"
                  title="Change Profile Photo"
                >
                  <Camera className="w-6 h-6 text-emerald-400 animate-bounce" />
                  <span>Change Photo</span>
                </button>
              </div>

              <button
                onClick={() => fileInputRef.current?.click()}
                className="absolute -bottom-1 -right-1 p-1.5 rounded-xl bg-emerald-500 text-slate-950 hover:bg-emerald-400 shadow-lg border border-slate-900 transition cursor-pointer"
                title="Upload Photo"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">{user.name}</h1>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  {user.role || 'User'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-400">{user.email}</p>
              <div className="flex items-center space-x-3 text-xs text-slate-400 pt-1">
                <span className="flex items-center space-x-1">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  <span>{streakInfo.currentStreak || 0}-day active streak</span>
                </span>
                <span>•</span>
                <span className="flex items-center space-x-1">
                  <Clock className="w-3.5 h-3.5 text-teal-400" />
                  <span>{Math.round((user.targetDailyScreenMinutes || 480) / 60)}h daily target</span>
                </span>
              </div>
            </div>
          </div>

          {/* Action Buttons: Upload Photo & Remove Photo */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-semibold transition"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Photo</span>
            </button>

            {user.avatar && !user.avatar.includes('ui-avatars.com') && (
              <button
                onClick={handleRemovePhoto}
                className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-300 text-xs font-semibold transition"
                title="Remove custom photo and restore default initials avatar"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove Photo</span>
              </button>
            )}

            <button
              onClick={() => setIsEditing(!isEditing)}
              className="flex items-center space-x-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>{isEditing ? 'Cancel Edit' : 'Edit Profile'}</span>
            </button>
          </div>
        </div>
      </div>

      {savedSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-semibold flex items-center space-x-2 animate-in fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
          <span>Profile information updated successfully!</span>
        </div>
      )}

      {/* Main Grid: User Details & Ergonomic Preferences */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Col: Account Info Form */}
        <div className="lg:col-span-2 rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <h2 className="text-base font-bold text-white flex items-center space-x-2">
              <UserIcon className="w-5 h-5 text-emerald-400" />
              <span>Personal & Work Details</span>
            </h2>
            <span className="text-xs text-slate-400">ID #{user.id}</span>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Full Name</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs disabled:opacity-60 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Primary Email</label>
                <input
                  type="email"
                  disabled={!isEditing}
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs disabled:opacity-60 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Role / Occupation</label>
                <input
                  type="text"
                  disabled={!isEditing}
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs disabled:opacity-60 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-300">Daily Screen Target (Hours)</label>
                <input
                  type="number"
                  disabled={!isEditing}
                  min="1"
                  max="16"
                  value={Math.round((formData.targetDailyScreenMinutes || 480) / 60)}
                  onChange={(e) => setFormData({ ...formData, targetDailyScreenMinutes: parseInt(e.target.value || '8', 10) * 60 })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs disabled:opacity-60 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-300">Ocular Health & Eye Notes</label>
              <textarea
                disabled={!isEditing}
                rows={3}
                value={formData.eyeConditionsNotes || ''}
                onChange={(e) => setFormData({ ...formData, eyeConditionsNotes: e.target.value })}
                placeholder="e.g. Mild dry eyes in evening, wears prescription anti-glare lenses..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-white text-xs disabled:opacity-60 focus:outline-none focus:border-emerald-500 transition resize-none"
              />
            </div>

            <div className="flex items-center space-x-3 pt-2">
              <input
                type="checkbox"
                id="wearsGlassesProfile"
                disabled={!isEditing}
                checked={formData.wearsGlasses}
                onChange={(e) => setFormData({ ...formData, wearsGlasses: e.target.checked })}
                className="w-4 h-4 rounded bg-slate-950 border-slate-800 text-emerald-500 focus:ring-0 cursor-pointer"
              />
              <label htmlFor="wearsGlassesProfile" className="text-xs text-slate-300 cursor-pointer">
                I wear prescription glasses or blue-light blocking lenses
              </label>
            </div>

            {isEditing && (
              <div className="pt-3 flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg shadow-emerald-500/20 transition flex items-center space-x-2"
                >
                  <Save className="w-4 h-4" />
                  <span>Save Profile Details</span>
                </button>
              </div>
            )}
          </form>
        </div>

        {/* Right Col: Badges & Achievements Preview */}
        <div className="rounded-3xl bg-slate-900/90 border border-slate-800 p-6 sm:p-8 shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-base font-bold text-white flex items-center space-x-2">
              <Award className="w-5 h-5 text-amber-400" />
              <span>Ocular Achievements</span>
            </h2>
            <span className="text-xs text-slate-400">Streak: {streakInfo.currentStreak}d</span>
          </div>

          <div className="space-y-3">
            {badges.map((b) => {
              const Icon = b.icon;
              return (
                <div key={b.id} className={`p-3 rounded-2xl border ${b.bg} flex items-start space-x-3 transition`}>
                  <div className={`p-2 rounded-xl bg-slate-900 ${b.color}`}>
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="space-y-0.5">
                    <h3 className="text-xs font-bold text-white">{b.name}</h3>
                    <p className="text-[11px] text-slate-400 leading-relaxed">{b.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Avatar Circular Crop & Editor Modal */}
      {selectedImageSrc && (
        <AvatarCropModal
          isOpen={isCropModalOpen}
          imageSrc={selectedImageSrc}
          onClose={() => {
            setIsCropModalOpen(false);
            setSelectedImageSrc(null);
          }}
          onSave={handleSaveCroppedAvatar}
        />
      )}
    </div>
  );
};
