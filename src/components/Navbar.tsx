import React, { useState } from 'react';
import {
  Home,
  Eye,
  Activity,
  Clock,
  Coffee,
  Flame,
  Utensils,
  BarChart3,
  Settings as SettingsIcon,
  Shield,
  Volume2,
  VolumeX,
  Bell,
  CheckCircle2,
  User as UserIcon,
  Sparkles,
  Menu,
  X,
  LogIn,
  LogOut,
  Sliders
} from 'lucide-react';
import { User, InAppNotification } from '../types';
import { soundService } from '../services/sound';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  user: User;
  currentStreak: number;
  todayScreenMinutes: number;
  notifications: InAppNotification[];
  onOpenProfile: () => void;
  onOpenAuth: () => void;
  onLogout?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  user,
  currentStreak,
  todayScreenMinutes,
  notifications,
  onOpenProfile,
  onOpenAuth,
  onLogout,
}) => {
  const [isMuted, setIsMuted] = useState(soundService.getMuted());
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const toggleSound = () => {
    const nextState = !isMuted;
    soundService.setMuted(nextState);
    setIsMuted(nextState);
  };

  const navItems = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'dashboard', label: 'Dashboard', icon: Activity },
    { id: 'monitor', label: 'Eye Monitor', icon: Eye, badge: 'Live CV' },
    { id: 'rewards', label: 'Coins & Rewards', icon: Sparkles, badge: '🪙' },
    { id: 'screentime', label: 'Screen Time', icon: Clock },
    { id: 'break', label: '20-20-20 Break', icon: Coffee },
    { id: 'exercises', label: 'Exercises', icon: Sparkles },
    { id: 'food', label: 'Food & Health', icon: Utensils },
    { id: 'reports', label: 'Reports', icon: BarChart3 },
    { id: 'reminders', label: 'Reminders', icon: Bell },
    { id: 'profile', label: 'Profile', icon: UserIcon },
    { id: 'settings', label: 'Settings', icon: Sliders },
  ];

  const unreadCount = (Array.isArray(notifications) ? notifications : []).filter(n => !n?.read).length;

  const formatMins = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m`;
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 text-white shadow-lg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Product Title */}
          <div
            className="flex items-center space-x-3 cursor-pointer select-none"
            onClick={() => {
              setActiveTab('home');
              setMobileMenuOpen(false);
            }}
          >
            <div className="relative flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 text-slate-950 font-bold shadow-md shadow-emerald-500/20">
              <Eye className="w-6 h-6 text-slate-950" />
              <span className="absolute -top-1 -right-1 flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
              </span>
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-white via-slate-100 to-emerald-400 bg-clip-text text-transparent">
                EyeGuard AI
              </span>
              <p className="text-[11px] text-slate-400 hidden sm:block">Digital Eye Care & Ergonomics</p>
            </div>
          </div>

          {/* Desktop Navigation Links (Large Screens) */}
          <nav className="hidden 2xl:flex items-center space-x-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex items-center space-x-1.5 px-2.5 py-2 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shadow-sm'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="text-[8px] px-1 py-0.2 rounded-full bg-emerald-500 text-slate-950 font-bold">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Medium Desktop Nav (Condensed) */}
          <nav className="hidden lg:flex 2xl:hidden items-center space-x-1">
            {navItems.slice(0, 7).map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`relative flex items-center space-x-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Action Tools & User Profile */}
          <div className="flex items-center space-x-2 sm:space-x-2.5">
            {/* Live Monitored Time Pill */}
            <div
              onClick={() => setActiveTab('screentime')}
              className="hidden md:flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-slate-800/80 border border-slate-700/60 text-slate-300 text-xs cursor-pointer hover:border-slate-600 transition"
              title="Today's Monitored Screen Time"
            >
              <Clock className="w-3.5 h-3.5 text-teal-400" />
              <span className="font-medium text-slate-200">{formatMins(todayScreenMinutes)}</span>
            </div>

            {/* Persistent Coin Wallet Balance */}
            <div
              onClick={() => setActiveTab('rewards')}
              className="flex items-center space-x-1.5 px-2.5 py-1 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold cursor-pointer hover:bg-amber-500/25 transition shadow-sm"
              title="Spendable Eye Coins Balance"
            >
              <span>🪙</span>
              <span className="font-extrabold tracking-tight">{user?.eyeCoins ?? 100}</span>
            </div>

            {/* Streak Counter */}
            <div
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center space-x-1 px-2 py-1 sm:px-2.5 sm:py-1 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold cursor-pointer hover:bg-amber-500/20 transition"
              title={`${currentStreak}-Day Active Eye Care Streak`}
            >
              <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
              <span>{currentStreak}d</span>
            </div>

            {/* Audio Mute Toggle */}
            <button
              onClick={toggleSound}
              className={`p-2 rounded-xl border text-xs transition cursor-pointer ${
                isMuted
                  ? 'bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200'
                  : 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20'
              }`}
              title={isMuted ? 'Unmute Audio Chimes' : 'Mute Audio Alerts'}
            >
              {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  setShowUserMenu(false);
                }}
                className="relative p-2 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white hover:border-slate-600 transition cursor-pointer"
                title="Notifications & Reminders"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-2 w-84 rounded-3xl bg-slate-900 border border-slate-800 shadow-2xl p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-200 space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <div className="flex items-center space-x-1.5">
                      <Bell className="w-4 h-4 text-emerald-400" />
                      <span className="text-xs font-bold text-white">Notification Center</span>
                    </div>
                    <button
                      onClick={() => {
                        setShowNotifications(false);
                        setActiveTab('reminders');
                      }}
                      className="text-[11px] text-emerald-400 hover:underline font-semibold"
                    >
                      View All →
                    </button>
                  </div>

                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {notifications.length > 0 ? (
                      notifications.slice(0, 5).map((n) => (
                        <div key={n.id} className="p-3 rounded-2xl bg-slate-950/70 border border-slate-800 text-xs space-y-1 hover:border-slate-700 transition">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-emerald-300 text-[11px]">{n.title}</span>
                            <span className="text-[9px] text-slate-500">{n.timestamp}</span>
                          </div>
                          <p className="text-slate-300 text-[11px] leading-relaxed">{n.message}</p>
                        </div>
                      ))
                    ) : (
                      <div className="py-6 text-center text-xs text-slate-500 space-y-1">
                        <CheckCircle2 className="w-6 h-6 text-emerald-400 mx-auto" />
                        <p className="font-semibold text-slate-300">All caught up!</p>
                        <p className="text-[10px] text-slate-500">No unread notifications at this time.</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* User Profile Avatar / Menu */}
            <div className="relative">
              <button
                onClick={() => {
                  setShowUserMenu(!showUserMenu);
                  setShowNotifications(false);
                }}
                className="flex items-center space-x-2 p-1 sm:px-2.5 sm:py-1 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-700 hover:border-slate-600 transition"
              >
                <img
                  src={user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'User')}&background=0D9488&color=fff&bold=true`}
                  alt={user.name}
                  onError={(e) => {
                    e.currentTarget.src = `https://ui-avatars.com/api/?name=${encodeURIComponent(user.name || 'User')}&background=0D9488&color=fff&bold=true`;
                  }}
                  className="w-7 h-7 rounded-lg object-cover border border-emerald-500/40"
                />
                <span className="hidden md:inline text-xs font-semibold text-slate-200 max-w-[100px] truncate">
                  {user.name.split(' ')[0]}
                </span>
              </button>

              {showUserMenu && (
                <div className="absolute right-0 mt-2 w-56 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-2 duration-200 space-y-1">
                  <div className="p-2.5 border-b border-slate-800 mb-1">
                    <p className="text-xs font-bold text-white truncate">{user.name}</p>
                    <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
                  </div>

                  <button
                    onClick={() => {
                      setActiveTab('profile');
                      setShowUserMenu(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs text-slate-200 hover:bg-slate-800 flex items-center space-x-2 transition"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-emerald-400" />
                    <span>My Profile</span>
                  </button>

                  <button
                    onClick={() => {
                      setActiveTab('settings');
                      setShowUserMenu(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs text-slate-200 hover:bg-slate-800 flex items-center space-x-2 transition"
                  >
                    <Sliders className="w-3.5 h-3.5 text-teal-400" />
                    <span>Settings</span>
                  </button>

                  <button
                    onClick={() => {
                      onOpenAuth();
                      setShowUserMenu(false);
                    }}
                    className="w-full px-3 py-2 rounded-xl text-left text-xs text-emerald-300 font-semibold hover:bg-emerald-500/10 flex items-center space-x-2 transition border-t border-slate-800/80 mt-1"
                  >
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Switch / Sign In</span>
                  </button>

                  {onLogout && (
                    <button
                      onClick={() => {
                        setShowUserMenu(false);
                        onLogout();
                      }}
                      className="w-full px-3 py-2 rounded-xl text-left text-xs text-rose-300 font-semibold hover:bg-rose-500/10 flex items-center space-x-2 transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 hover:text-white"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-slate-900 border-b border-slate-800 px-4 py-3 space-y-1 max-h-[80vh] overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition ${
                  isActive
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'text-slate-300 hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center space-x-2.5">
                  <Icon className={`w-4 h-4 ${isActive ? 'text-emerald-400' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </div>
                {item.badge && (
                  <span className="text-[9px] px-2 py-0.5 rounded-full bg-emerald-500 text-slate-950 font-bold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-2 border-t border-slate-800">
            <button
              onClick={() => {
                onOpenAuth();
                setMobileMenuOpen(false);
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-500/20 text-emerald-300 font-bold text-xs flex items-center justify-center space-x-2"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Switch / Sign In</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
