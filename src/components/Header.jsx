import { useState, useRef, useEffect } from 'react';
import gsap from 'gsap';
import {
  RiSideBarLine,
  RiMusic2Fill,
  RiSearchLine,
  RiGroupLine,
  RiUser3Line,
  RiLogoutBoxRLine,
  RiShieldCheckLine,
  RiArrowDownSLine,
} from '@remixicon/react';

const APP_NAME = import.meta.env.VITE_APP_TITLE || 'SoundWave';

export default function Header({
  isSidebarOpen = true,
  onToggleSidebar,
  onNavClick,
  onOpenSearch,
  onOpenParty,
  partyCode,
  user,
  onOpenAuth,
  onLogout,
}) {
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const userMenuRef = useRef(null);

  const handleToggleClick = (e) => {
    e.stopPropagation();
    gsap.fromTo(
      e.currentTarget,
      { scale: 0.88 },
      { scale: 1, duration: 0.25, ease: 'back.out(2)' }
    );
    onToggleSidebar?.();
  };

  // Close user dropdown menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setIsUserMenuOpen(false);
      }
    };
    if (isUserMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isUserMenuOpen]);

  return (
    <header className="top-0 z-30 sticky flex justify-between items-center bg-[#121212]/85 backdrop-blur-md px-4 sm:px-8 lg:px-12 border-[#242426] border-b h-14 select-none">
      {/* LEFT ZONE: Clean macOS Sidebar Reveal & Brand */}
      <div className="flex items-center space-x-3">
        {/* Mobile & Tablet (< lg): Always show Menu button and Brand */}
        <div className="lg:hidden flex items-center space-x-2.5">
          <button
            id="menu-toggle-btn"
            onClick={handleToggleClick}
            className="flex justify-center items-center bg-[#202022] hover:bg-[#2C2C2E] shadow-sm border border-[#2E2E32] rounded-lg w-8 h-8 text-[#D1D1D6] hover:text-white active:scale-95 transition-all cursor-pointer"
            title={isSidebarOpen ? 'Close Menu' : 'Open Menu'}
            aria-label={isSidebarOpen ? 'Close Menu' : 'Open Menu'}
            aria-expanded={isSidebarOpen}
          >
            <RiSideBarLine className="w-4 h-4" />
          </button>
          <div
            onClick={() => onNavClick?.('Home')}
            className="flex items-center space-x-1.5 hover:opacity-90 transition-opacity cursor-pointer"
          >
            <RiMusic2Fill className="w-4.5 h-4.5 text-[#FA2D48]" />
            <span className="font-display font-bold text-white text-base">{APP_NAME}</span>
          </div>
        </div>

        {/* Desktop (>= lg): Show Reveal button when sidebar is collapsed */}
        {!isSidebarOpen && (
          <div className="hidden lg:flex items-center space-x-3 anim-fade-in">
            <button
              id="sidebar-reveal-btn"
              onClick={handleToggleClick}
              className="flex justify-center items-center bg-[#202022] hover:bg-[#2C2C2E] shadow-sm border border-[#2E2E32] hover:border-[#3E3E44] rounded-lg w-8 h-8 text-[#D1D1D6] hover:text-white active:scale-95 transition-all cursor-pointer"
              title="Show Sidebar (Ctrl+B)"
              aria-label="Show Sidebar"
            >
              <RiSideBarLine className="w-4 h-4" />
            </button>

            <div
              onClick={() => onNavClick?.('Home')}
              className="flex items-center space-x-2 hover:opacity-90 pl-0.5 transition-opacity cursor-pointer"
              title={`${APP_NAME} Home`}
            >
              <RiMusic2Fill className="w-5 h-5 text-[#FA2D48]" />
              <span className="font-display font-semibold text-white text-lg tracking-tight">{APP_NAME}</span>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT ZONE: Quick Search Bar, Listen Together & User Auth Action */}
      <div className="flex items-center space-x-2.5">
        <button
          onClick={onOpenSearch}
          className="flex items-center space-x-2 bg-[#202023] hover:bg-[#28282C] px-3 py-1.5 border border-[#2C2C30] hover:border-[#3C3C42] rounded-lg text-[#8E8E93] hover:text-white text-xs transition-all cursor-pointer"
        >
          <RiSearchLine className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Search...</span>
        </button>

        <button
          onClick={onOpenParty}
          className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer ${
            partyCode
              ? 'bg-[#FA2D48] text-white shadow-md'
              : 'bg-[#202023] hover:bg-[#28282C] text-[#D1D1D6] hover:text-white border border-[#2C2C30]'
          }`}
          title="Listen Together"
        >
          <RiGroupLine className="w-3.5 h-3.5" />
          <span>{partyCode ? `Party: ${partyCode}` : 'Listen Together'}</span>
          {partyCode && <span className="bg-white rounded-full w-1.5 h-1.5 animate-pulse ml-0.5" />}
        </button>

        {/* User Profile / Sign In Pill */}
        {user ? (
          <div ref={userMenuRef} className="relative">
            <button
              onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
              className="flex items-center space-x-2 bg-[#202023] hover:bg-[#28282C] pl-1.5 pr-2.5 py-1 border border-[#2C2C30] hover:border-[#3C3C42] rounded-full text-xs transition-all cursor-pointer"
              aria-label="User Account Menu"
              aria-expanded={isUserMenuOpen}
            >
              <div className="flex justify-center items-center bg-gradient-to-br from-[#FA2D48] to-[#9333EA] rounded-full w-6 h-6 font-bold text-[11px] text-white">
                {user.userName ? user.userName.charAt(0).toUpperCase() : 'U'}
              </div>
              <span className="max-w-[90px] font-medium text-white text-xs truncate">
                {user.userName}
              </span>
              <RiArrowDownSLine className={`w-3.5 h-3.5 text-[#8E8E93] transition-transform ${isUserMenuOpen ? 'rotate-180' : ''}`} />
            </button>

            {/* User Dropdown Menu */}
            {isUserMenuOpen && (
              <div className="right-0 z-50 absolute bg-[#1A1A1E]/95 shadow-2xl backdrop-blur-2xl mt-2 p-1.5 border border-white/10 rounded-xl w-56 text-white anim-fade-in">
                <div className="px-3 py-2 border-[#2A2A30] border-b">
                  <div className="flex items-center space-x-1.5">
                    <span className="font-semibold text-white text-xs truncate">
                      {user.userName}
                    </span>
                    <RiShieldCheckLine className="w-3.5 h-3.5 text-[#FA2D48] shrink-0" />
                  </div>
                  <div className="text-[#8E8E93] text-[11px] truncate">
                    {user.email}
                  </div>
                </div>

                <div className="px-3 py-2 text-[#A1A1A6] text-[11px]">
                  <span className="inline-block bg-emerald-500 mr-1.5 rounded-full w-1.5 h-1.5" />
                  Cloud Library Synced
                </div>

                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    onLogout?.();
                  }}
                  className="flex items-center space-x-2 hover:bg-red-500/10 px-3 py-2 rounded-lg w-full text-red-400 hover:text-red-300 text-xs transition-colors cursor-pointer"
                >
                  <RiLogoutBoxRLine className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          <button
            onClick={() => onOpenAuth?.('signin')}
            className="flex items-center space-x-1.5 bg-[#FA2D48] hover:bg-[#E0263E] shadow-sm px-3 py-1.5 rounded-lg font-medium text-white text-xs active:scale-95 transition-all cursor-pointer"
          >
            <RiUser3Line className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
        )}
      </div>
    </header>
  );
}
