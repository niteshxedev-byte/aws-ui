import { memo, useCallback, useEffect, useRef } from 'react';
import {
  RiRadio2Fill,
  RiPlayFill,
  RiBroadcastFill,
  RiHeadphoneLine,
} from '@remixicon/react';
import { searchTracks } from '../services/api';

const LIVE_STATIONS = [
  {
    id: 'station-am1',
    title: 'Live Radio 1',
    subtitle: 'The new music that matters',
    description: 'Global daily conversation, exclusive premieres, and live artist interviews.',
    color: 'from-[#D946EF] via-[#8B5CF6] to-[#3B82F6]',
    query: 'Top Hits 2025',
    listeners: 'Live Now',
  },
  {
    id: 'station-hits',
    title: 'Global Hits Radio',
    subtitle: 'The songs you know and love',
    description: 'Iconic chart-toppers from the 80s, 90s, and 2000s celebrating popular music.',
    color: 'from-[#F59E0B] via-[#EF4444] to-[#EC4899]',
    query: 'Iconic Pop Hits',
    listeners: 'Live Now',
  },
  {
    id: 'station-club',
    title: 'Club & Dance Live',
    subtitle: 'High energy dancefloor cuts',
    description: 'Continuous peak-time electronic, tech house, and club anthems from worldwide DJs.',
    color: 'from-[#06B6D4] via-[#3B82F6] to-[#6366F1]',
    query: 'DJ Snake Electronic Dance',
    listeners: 'Live Now',
  },
  {
    id: 'station-chill',
    title: 'Pure Chill Radio',
    subtitle: 'Gentle melodies & lo-fi grooves',
    description: 'Unwind and recharge with ambient soundscapes and warm downtempo rhythms.',
    color: 'from-[#10B981] via-[#059669] to-[#047857]',
    query: 'Lo-Fi Chill Beats',
    listeners: 'Live Now',
  },
];

const GENRES_MOODS = [
  { id: 'genre-hiphop', name: 'Hip-Hop & Rap', query: 'Kendrick Lamar Rap', color: 'from-[#991B1B] to-[#7F1D1D]' },
  { id: 'genre-pop', name: 'Pop', query: 'Sabrina Carpenter Pop', color: 'from-[#DB2777] to-[#9D174D]' },
  { id: 'genre-electronic', name: 'Dance & EDM', query: 'Electronic Dance Club Hits', color: 'from-[#2563EB] to-[#1E40AF]' },
  { id: 'genre-rnb', name: 'R&B / Soul', query: 'R&B Soul Ballad Hits', color: 'from-[#7C3AED] to-[#5B21B6]' },
  { id: 'genre-rock', name: 'Rock & Alt', query: 'Alternative Rock Anthems', color: 'from-[#B45309] to-[#78350F]' },
  { id: 'genre-chill', name: 'Chill & Relax', query: 'Chill Ambient Beats', color: 'from-[#0D9488] to-[#115E59]' },
  { id: 'genre-workout', name: 'Workout & Fitness', query: 'High Energy Workout Music', color: 'from-[#EA580C] to-[#C2410C]' },
  { id: 'genre-focus', name: 'Focus & Study', query: 'Deep Focus Ambient Piano', color: 'from-[#4B5563] to-[#1F2937]' },
];

function RadioView({ onPlaySong }) {
  const abortRef = useRef(null);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const handleStationPlay = useCallback(async (query) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const tracks = await searchTracks(query, { signal: controller.signal });
      if (!controller.signal.aborted && tracks && tracks.length > 0) {
        onPlaySong(tracks[0]);
      }
    } catch (e) {
      if (e?.name !== 'AbortError') {
        console.warn('Could not launch radio station:', e);
      }
    }
  }, [onPlaySong]);

  return (
    <div className="space-y-12 mx-auto px-6 sm:px-10 lg:px-12 2xl:px-16 py-6 w-full max-w-[2200px] select-none anim-fade-in">
      {/* Page Title */}
      <div>
        <h1 className="font-display font-bold text-white text-3xl sm:text-4xl tracking-tight">
          Radio
        </h1>
        <p className="text-xs sm:text-sm text-white/50 mt-1">
          Tune in to live broadcasts, non-stop stations, and genre channels.
        </p>
      </div>

      {/* 1. Featured Live Stations */}
      <section className="space-y-4">
        <div className="flex items-center space-x-2">
          <RiBroadcastFill className="w-5 h-5 text-[#FA2D48] animate-pulse" />
          <h2 className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight">
            Live Global Stations
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {LIVE_STATIONS.map((station) => (
            <div
              key={station.id}
              onClick={() => handleStationPlay(station.query)}
              className="group relative flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-br border border-white/10 shadow-lg hover:shadow-2xl transition-all cursor-pointer overflow-hidden min-h-[190px]"
              style={{
                backgroundImage: `linear-gradient(135deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02))`,
              }}
            >
              {/* Subtle Ambient Color Glow */}
              <div
                className={`absolute inset-0 bg-gradient-to-br ${station.color} opacity-20 group-hover:opacity-35 transition-opacity -z-10`}
              />

              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 text-[10px] font-bold tracking-widest uppercase">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FA2D48]" />
                    {station.listeners}
                  </span>
                  <RiRadio2Fill className="w-5 h-5 text-white/50 group-hover:text-white transition-colors" />
                </div>

                <h3 className="text-lg font-bold text-white tracking-tight pt-2">
                  {station.title}
                </h3>
                <p className="text-xs text-white/70 font-medium">
                  {station.subtitle}
                </p>
                <p className="text-[11px] text-white/40 line-clamp-2 pt-1 leading-relaxed">
                  {station.description}
                </p>
              </div>

              {/* Play Trigger */}
              <div className="pt-4 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-white/60 group-hover:text-white transition-colors">
                  Tune In
                </span>
                <div className="w-9 h-9 rounded-full bg-[#FA2D48] flex items-center justify-center text-white shadow-md group-hover:scale-110 active:scale-95 transition-all">
                  <RiPlayFill className="w-4 h-4 ml-0.5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Moods & Genres Grid */}
      <section className="space-y-4">
        <div className="flex items-center space-x-2">
          <RiHeadphoneLine className="w-5 h-5 text-white/60" />
          <h2 className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight">
            Moods & Genres
          </h2>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4">
          {GENRES_MOODS.map((genre) => (
            <div
              key={genre.id}
              onClick={() => handleStationPlay(genre.query)}
              className={`group relative flex flex-col justify-end p-4 rounded-xl bg-gradient-to-br ${genre.color} border border-white/10 shadow-md hover:shadow-xl transition-all cursor-pointer aspect-square overflow-hidden`}
            >
              <div className="absolute inset-0 bg-black/20 group-hover:bg-black/0 transition-colors" />

              <span className="relative z-10 text-xs sm:text-sm font-bold text-white tracking-tight">
                {genre.name}
              </span>

              <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                <div className="w-7 h-7 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white">
                  <RiPlayFill className="w-3.5 h-3.5 ml-0.5" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default memo(RadioView);
