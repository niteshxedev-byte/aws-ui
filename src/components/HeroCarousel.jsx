import { memo, useEffect, useRef } from 'react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Mousewheel, FreeMode, Autoplay } from 'swiper/modules';
import { RiPlayFill } from '@remixicon/react';

function HeroCarousel({ items = [], onPlayTrack, isLoading = false }) {
  const containerRef = useRef(null);
  const swiperRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateAutoplay = (isVisible) => {
      const swiper = swiperRef.current;
      if (!swiper?.autoplay) return;
      if (isVisible && document.visibilityState === 'visible') {
        swiper.autoplay.start();
      } else {
        swiper.autoplay.stop();
      }
    };

    let inView = true;
    const observer = new IntersectionObserver(
      ([entry]) => {
        inView = entry.isIntersecting;
        updateAutoplay(inView);
      },
      { threshold: 0.1 }
    );
    observer.observe(el);

    const handleVisibility = () => updateAutoplay(inView);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [items.length, isLoading]);
  if (isLoading || !items.length) {
    return (
      <section
        aria-busy="true"
        aria-label="Loading featured releases"
        className="select-none anim-fade-in hero-swiper-container"
      >
        <span className="sr-only">Loading featured releases...</span>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} aria-hidden="true" className="flex flex-col">
              <div className="flex flex-col justify-end space-y-1.5 mb-2 min-h-[46px] w-full">
                <div className="h-2.5 w-20 rounded skeleton-shimmer" />
                <div className="h-4 w-3/4 rounded skeleton-shimmer" />
                <div className="h-3 w-1/2 rounded skeleton-shimmer" />
              </div>
              <div className="w-full aspect-[16/9] rounded-xl border border-[#262629] skeleton-shimmer" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section
      ref={containerRef}
      data-scroll
      data-lenis-prevent
      className="select-none anim-fade-in hero-swiper-container"
    >
      <Swiper
        onSwiper={(swiper) => {
          swiperRef.current = swiper;
        }}
        modules={[Mousewheel, FreeMode, Autoplay]}
        spaceBetween={16}
        slidesPerView={1.2}
        grabCursor={true}
        mousewheel={{
          forceToAxis: true,
          releaseOnEdges: true,
          sensitivity: 1,
        }}
        freeMode={{
          enabled: true,
          momentum: true,
          momentumRatio: 0.75,
          momentumBounce: false,
        }}
        breakpoints={{
          320: { slidesPerView: 1.08, spaceBetween: 14 },
          480: { slidesPerView: 1.22, spaceBetween: 16 },
          640: { slidesPerView: 1.45, spaceBetween: 16 },
          768: { slidesPerView: 1.75, spaceBetween: 18 },
          1024: { slidesPerView: 2.05, spaceBetween: 20 },
          1280: { slidesPerView: 2.35, spaceBetween: 22 },
          1536: { slidesPerView: 2.65, spaceBetween: 24 },
          1920: { slidesPerView: 3.1, spaceBetween: 26 },
          2560: { slidesPerView: 3.6, spaceBetween: 28 },
        }}
        autoplay={{
          delay: 5000,
          disableOnInteraction: false,
          pauseOnMouseEnter: true,
        }}
        speed={600}
        className="w-full"
      >
        {items.map((item, idx) => (
          <SwiperSlide key={item.id} className="w-full">
            <div
              onClick={() => onPlayTrack(item)}
              className="group flex flex-col cursor-pointer"
            >
              {/* Card Header: Category + Title + Subtitle */}
              <div className="flex flex-col justify-end space-y-0.5 mb-2 min-h-[46px] w-full">
                <div className="font-mono font-semibold text-[#8E8E93] text-[10px] uppercase tracking-wider truncate">
                  {item.category}
                </div>
                <div className="flex flex-col min-w-0">
                  <h2 className={`text-base sm:text-lg font-bold tracking-tight line-clamp-1 leading-tight ${item.titleColor || 'text-white'}`}>
                    {item.title}
                  </h2>
                  {item.subtitle && (
                    <span className="text-[#8E8E93] text-xs font-normal truncate">
                      {item.subtitle}
                    </span>
                  )}
                </div>
              </div>

              {/* Banner Card Artwork: Compact 16:9 widescreen ratio */}
              <div className="relative bg-[#18181A] shadow-md border border-[#262629] group-hover:border-[#38383C] rounded-xl w-full aspect-[16/9] overflow-hidden transition-colors">
                <img
                  src={item.bgImage || item.cover}
                  alt={item.title}
                  className="w-full h-full object-center object-cover group-hover:scale-[1.025] transition-transform duration-500 ease-out"
                  loading={idx < 3 ? 'eager' : 'lazy'}
                  decoding="async"
                  onError={(e) => {
                    const vid = item.videoId || item.id;
                    if (vid) {
                      e.currentTarget.src = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
                    }
                  }}
                />

                {/* Gradient overlay with editorial caption & subtle hover play button */}
                <div className="bottom-0 absolute inset-x-0 flex justify-between items-end bg-gradient-to-t from-black/85 via-black/35 to-transparent p-3.5 sm:p-4 pointer-events-none">
                  <span className="drop-shadow-md max-w-[85%] font-medium text-[#F8FAFC] text-xs sm:text-[13px] line-clamp-2 leading-snug">
                    {item.caption}
                  </span>

                  {/* Subtle Play Button (revealed on hover) */}
                  <div
                    className="flex justify-center items-center bg-[#FA2D48] opacity-0 group-hover:opacity-100 shadow-lg ml-2 rounded-full w-10 h-10 text-white scale-90 group-hover:scale-100 transition-[opacity,transform] duration-200 transform shrink-0"
                    title="Play"
                  >
                    <RiPlayFill className="ml-0.5 w-5 h-5 text-white" />
                  </div>
                </div>
              </div>
            </div>
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}

export default memo(HeroCarousel);
