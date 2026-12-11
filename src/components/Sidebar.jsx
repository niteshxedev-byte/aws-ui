import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  RiSearchLine,
  RiHome5Line,
  RiRadio2Line,
  RiMusic2Fill,
  RiCloseLine,

  RiGroupLine,
  RiPlayListLine,
} from '@remixicon/react';

const NAV_ITEMS = [
  {
    id: 'Search',
    label: 'Search',
    icon: <RiSearchLine className="w-4 h-4" />,
  },
  {
    id: 'Home',
    label: 'Home',
    icon: <RiHome5Line className="w-4 h-4" />,
  },
  {
    id: 'Radio',
    label: 'Radio',
    icon: <RiRadio2Line className="w-4 h-4" />,
  },
  {
    id: 'Library',
    label: 'Library',
    icon: <RiPlayListLine className="w-4 h-4" />,
  },
  {
    id: 'ListenTogether',
    label: 'Listen Together',
    icon: <RiGroupLine className="w-4 h-4" />,
  },
];

// Apple Music standard sidebar width in pixels
const SIDEBAR_WIDTH = 260;

const APP_NAME = import.meta.env.VITE_APP_TITLE || 'SoundWave';

export default function Sidebar({
  isOpen = true,
  onToggle,
  activeNav,
  onNavClick,
  onResize,
}) {
  const sidebarRef = useRef(null);
  const contentRef = useRef(null);
  const isFirstRender = useRef(true);
  const onResizeRef = useRef(onResize);

  useEffect(() => {
    onResizeRef.current = onResize;
  }, [onResize]);

  // Cleanup tweens on unmount
  useEffect(() => {
    const sidebarEl = sidebarRef.current;
    const contentEl = contentRef.current;
    return () => {
      gsap.killTweensOf([sidebarEl, contentEl]);
    };
  }, []);

  // GSAP Smooth Collapse/Expand Animation — Desktop only (>= 1024px)
  useEffect(() => {
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 1024;
    if (!isDesktop) return;

    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (!isOpen && sidebarRef.current && contentRef.current) {
        gsap.set(sidebarRef.current, {
          width: 0,
          paddingLeft: 0,
          paddingRight: 0,
          borderRightWidth: 0,
        });
        gsap.set(contentRef.current, {
          opacity: 0,
          x: -12,
        });
      }
      return;
    }

    gsap.killTweensOf([sidebarRef.current, contentRef.current]);

    if (!isOpen) {
      // Smooth Collapse on desktop: Fade & slide inner content, then animate sidebar width to 0
      const tl = gsap.timeline({
        onComplete: () => {
          onResizeRef.current?.();
        },
      });

      tl.to(contentRef.current, {
        opacity: 0,
        x: -12,
        duration: 0.15,
        ease: 'power2.in',
      })
        .to(sidebarRef.current, {
          width: 0,
          paddingLeft: 0,
          paddingRight: 0,
          borderRightWidth: 0,
          duration: 0.3,
          ease: 'power3.inOut',
          onUpdate: () => onResizeRef.current?.(),
        }, '-=0.05');
    } else {
      // Smooth Expand on desktop: Animate sidebar width open to SIDEBAR_WIDTH (260px)
      const tl = gsap.timeline({
        onComplete: () => {
          onResizeRef.current?.();
        },
      });

      tl.set(sidebarRef.current, { borderRightWidth: '1px' })
        .to(sidebarRef.current, {
          width: SIDEBAR_WIDTH,
          paddingLeft: 16,
          paddingRight: 16,
          duration: 0.32,
          ease: 'power3.out',
          onUpdate: () => onResizeRef.current?.(),
        })
        .fromTo(contentRef.current,
          { opacity: 0, x: -12 },
          { opacity: 1, x: 0, duration: 0.22, ease: 'power2.out' },
          '-=0.1'
        );
    }
  }, [isOpen]);

  // Clear GSAP inline styles when resizing between mobile/tablet and desktop
  useEffect(() => {
    const handleWindowResize = () => {
      const isDesktop = window.innerWidth >= 1024;
      if (!isDesktop && sidebarRef.current) {
        gsap.set(sidebarRef.current, { clearProps: 'width,paddingLeft,paddingRight,borderRightWidth' });
        if (contentRef.current) gsap.set(contentRef.current, { clearProps: 'opacity,x' });
      }
    };
    window.addEventListener('resize', handleWindowResize);
    return () => window.removeEventListener('resize', handleWindowResize);
  }, []);

  // Keyboard shortcut: Escape to close drawer on mobile/tablet
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && window.innerWidth < 1024) {
        onToggle?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onToggle]);

  const handleNavClick = (id) => {
    onNavClick?.(id);
    // On mobile and tablet (< 1024px), close the drawer upon selection
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      onToggle?.();
    }
  };

  const handleToggleClick = (e) => {
    e.stopPropagation();
    gsap.fromTo(e.currentTarget,
      { scale: 0.85 },
      { scale: 1, duration: 0.25, ease: 'back.out(2)' }
    );
    onToggle?.();
  };

  return (
    <>
      {/* Mobile/Tablet Backdrop Overlay (< lg) */}
      {isOpen && (
        <div
          onClick={onToggle}
          className="lg:hidden z-[57] fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 cursor-pointer"
          aria-hidden="true"
        />
      )}

      <aside
        ref={sidebarRef}
        id="navigation-sidebar"
        className={`z-[58] box-border flex flex-col justify-between bg-[#161616] p-4 pb-28 border-[#242426] border-r select-none shrink-0 overflow-hidden
          fixed inset-y-0 left-0 w-[280px] shadow-2xl transition-transform duration-300 ease-out
          lg:static lg:z-40 lg:w-[260px] lg:shadow-none lg:translate-x-0 lg:transition-none
          ${isOpen ? 'translate-x-0' : '-translate-x-full pointer-events-none lg:pointer-events-auto'}
        `}
        aria-label="Sidebar Navigation"
      >
        <div ref={contentRef} className="flex flex-col justify-between w-full h-full overflow-hidden whitespace-nowrap shrink-0">
          <div className="space-y-6 w-full">
            {/* Brand Logo & Close Button (Cross) */}
            <div className="flex justify-between items-center px-1 pt-1 w-full">
              <div
                onClick={() => handleNavClick('Home')}
                className="flex items-center space-x-2 hover:opacity-90 transition-opacity cursor-pointer shrink-0"
                title={`${APP_NAME} Home`}
              >
                <RiMusic2Fill className="w-5 h-5 text-[#FA2D48]" />
                <span className="font-display font-semibold text-white text-lg tracking-tight">{APP_NAME}</span>
              </div>

              {/* Close / Collapse Button (Cross) */}
              <button
                onClick={handleToggleClick}
                className="flex justify-center items-center hover:bg-[#282828] rounded-md w-7 h-7 text-[#8E8E93] hover:text-white active:scale-95 transition-all cursor-pointer shrink-0"
                title="Close Sidebar (Ctrl+B)"
                aria-label="Close Sidebar"
              >
                <RiCloseLine className="w-5 h-5" />
              </button>
            </div>

            {/* Primary Nav Links */}
            <nav className="space-y-1 w-full">
              {NAV_ITEMS.map((item) => (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-all cursor-pointer ${activeNav === item.id
                      ? 'bg-[#282828] text-white shadow-sm'
                      : 'text-[#A1A1A6] hover:text-white hover:bg-[#1E1E1E]'
                    }`}
                >
                  <span className={activeNav === item.id ? 'text-[#FA2D48]' : 'text-[#A1A1A6]'}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>
          </div>




        </div>


      </aside>
    </>
  );
}
