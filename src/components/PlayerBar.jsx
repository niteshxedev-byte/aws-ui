import { memo, useState, useRef, useEffect, useMemo } from 'react';
import {
  RiHeartLine,
  RiHeartFill,
  RiShuffleLine,
  RiSkipBackFill,
  RiPlayFill,
  RiPauseFill,
  RiSkipForwardFill,
  RiRepeatLine,
  RiFullscreenLine,
  RiPlayListLine,
  RiVolumeMuteLine,
  RiVolumeUpLine,
  RiComputerLine,
  RiSmartphoneLine,
  RiSpeakerLine,
  RiCheckLine,
} from '@remixicon/react';
import { usePlaybackTime } from '../utils/playbackTime';

const MobileTimeBadge = memo(function MobileTimeBadge({ formatTime }) {
  const currentTime = usePlaybackTime();
  return (
    <span className="md:hidden font-mono text-[#6E6E73] text-[10px] shrink-0">
      · {formatTime(currentTime)}
    </span>
  );
});

const MobileScrubber = memo(function MobileScrubber({ duration, onSeek }) {
  const currentTime = usePlaybackTime();
  const ratio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <div className="group md:hidden top-0 z-20 absolute inset-x-0 flex items-center -mt-1.5 h-3 cursor-pointer">
      {/* Track Line */}
      <div className="relative bg-[#262629] w-full h-1 group-hover:h-1.5 overflow-hidden transition-[height] duration-150">
        <div
          className="bg-gradient-to-r from-[#FA2D48] to-[#FF4560] w-full h-full origin-left will-change-transform"
          style={{ transform: `scaleX(${ratio})` }}
        />
      </div>

      {/* Scrubber Knob on Hover / Touch */}
      <div
        className="absolute bg-white opacity-0 group-hover:opacity-100 shadow-md rounded-full w-2.5 h-2.5 transition-opacity -translate-x-1/2 pointer-events-none"
        style={{ left: `${ratio * 100}%` }}
      />

      {/* Hidden Range Input for Live Scrubbing */}
      <input
        type="range"
        min="0"
        max={duration || 100}
        value={currentTime}
        onChange={onSeek}
        aria-label="Seek track timeline"
        className="z-30 absolute inset-0 opacity-0 w-full h-full cursor-pointer"
      />
    </div>
  );
});

const DesktopScrubber = memo(function DesktopScrubber({ duration, onSeek, formatTime }) {
  const currentTime = usePlaybackTime();
  const ratio = duration > 0 ? Math.min(1, Math.max(0, currentTime / duration)) : 0;

  return (
    <div className="flex items-center space-x-3 w-full font-mono text-[#8E8E93] text-[11px]">
      <span className="w-8 tabular-nums text-right shrink-0">{formatTime(currentTime)}</span>

      {/* Progress Track */}
      <div className="group relative flex flex-1 items-center h-3 cursor-pointer">
        {/* Background Track */}
        <div className="absolute inset-x-0 bg-[#333336] rounded-full h-1 group-hover:h-1.5 overflow-hidden transition-[height] duration-150">
          {/* Active Played Fill with Red Gradient */}
          <div
            className="bg-gradient-to-r from-[#FA2D48] to-[#FF4560] rounded-full w-full h-full origin-left"
            style={{ transform: `scaleX(${ratio})` }}
          />
        </div>

        {/* Scrubber thumb circle on hover */}
        <div
          className="absolute bg-white opacity-0 group-hover:opacity-100 shadow-md rounded-full w-2.5 h-2.5 transition-opacity -translate-x-1/2 pointer-events-none"
          style={{ left: `${ratio * 100}%` }}
        />

        {/* Range Input for live scrubbing */}
        <input
          type="range"
          min="0"
          max={duration || 100}
          value={currentTime}
          onChange={onSeek}
          className="absolute inset-0 opacity-0 w-full cursor-pointer"
        />
      </div>

      <span className="w-8 tabular-nums text-[#6E6E73] text-left shrink-0">
        -{formatTime(Math.max(0, duration - currentTime))}
      </span>
    </div>
  );
});

function PlayerBar({
  currentTrack,
  isPlaying,
  isFavorited,
  isShuffle,
  isRepeat,
  showQueue,
  duration,
  volume,
  isMuted,
  onTogglePlay,
  onToggleFavorite,
  onToggleShuffle,
  onToggleRepeat,
  onToggleQueue,
  onPrev,
  onNext,
  onSeek,
  onVolumeChange,
  onToggleMute,
  onMaximize,
  formatTime,
  accountDevices = [],
  activeDeviceId = null,
  myDeviceId = null,
  onTransferPlayback,
}) {
  const [showDevices, setShowDevices] = useState(false);
  const devicesRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (devicesRef.current && !devicesRef.current.contains(e.target)) {
        setShowDevices(false);
      }
    };
    if (showDevices) document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [showDevices]);

  const isRemotePlayback = Boolean(activeDeviceId && myDeviceId && activeDeviceId !== myDeviceId);
  const activeDeviceObj = useMemo(
    () => accountDevices.find((d) => d.deviceId === activeDeviceId),
    [accountDevices, activeDeviceId]
  );
  return (
    <footer
      id="full-music-bar"
      className="bottom-0 z-[55] fixed inset-x-0 flex justify-between items-center bg-[#141416] shadow-[0_-8px_32px_rgba(0,0,0,0.85)] px-3 sm:px-6 md:px-8 border-[#262629] border-t h-[72px] sm:h-[80px] md:h-[88px] select-none"
    >
      {/* Mobile & Compact Interactive Scrubbable Audio Timeline across footer top */}
      <MobileScrubber duration={duration} onSeek={onSeek} />

      {/* LEFT ZONE: Album Art, Title, Artist, Explicit, Heart, Animated Equalizer */}
      <div className="flex md:flex-initial flex-1 items-center space-x-2.5 sm:space-x-3 min-w-0 md:min-w-[180px] lg:min-w-[240px] md:max-w-[30%] lg:max-w-[32%]">
        {!currentTrack ? (
          <div className="flex items-center space-x-3 w-full" aria-busy="true" aria-label="Loading player">
            <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-lg shrink-0 skeleton-shimmer" />
            <div className="flex-1 space-y-1.5 min-w-0 max-w-[160px]">
              <div className="h-3.5 w-3/4 rounded skeleton-shimmer" />
              <div className="h-2.5 w-1/2 rounded skeleton-shimmer" />
            </div>
          </div>
        ) : (
        <>
        {/* Album Thumbnail with interactive playing glow */}
        <div
          onClick={onMaximize}
          className="group relative bg-[#242426] shadow-md rounded-lg w-10 sm:w-12 h-10 sm:h-12 overflow-hidden cursor-pointer shrink-0"
          title="Maximize Player"
        >
          <img
            src={currentTrack.cover}
            alt={currentTrack.title}
            className={`w-full h-full object-cover transition-transform duration-300 ${isPlaying ? 'scale-105' : 'scale-100'}`}
          />
          {isPlaying && (
            <div className="absolute inset-0 bg-[#FA2D48]/15 rounded-lg ring-[#FA2D48]/50 ring-1 ring-inset pointer-events-none" />
          )}
        </div>

        {/* Title, Artist & Compact Time Indicator */}
        <div
          onClick={onMaximize}
          className="flex-1 min-w-0 overflow-hidden cursor-pointer"
          title="Maximize Player"
        >
          <div className="flex items-center space-x-1.5 min-w-0">
            <span className="block min-w-0 font-semibold text-white text-xs sm:text-sm hover:underline truncate whitespace-nowrap cursor-pointer">
              {currentTrack.title}
            </span>
            {currentTrack.explicit && (
              <span className="bg-[#3A3A3C] px-1 py-0.2 rounded font-mono font-bold text-[#D1D1D6] text-[8px] sm:text-[9px] whitespace-nowrap shrink-0">
                E
              </span>
            )}
          </div>
          <div className="block flex items-center space-x-1.5 text-[#8E8E93] text-[11px] hover:text-[#D1D1D6] sm:text-xs truncate whitespace-nowrap cursor-pointer">
            <span className="truncate">{currentTrack.artist}</span>
            <MobileTimeBadge formatTime={formatTime} />
          </div>
        </div>
        </>
        )}

        {/* Animated Heart Button with GSAP Pop */}
        <button
          id="heart-btn"
          onClick={onToggleFavorite}
          className={`p-1 sm:p-1.5 transition-colors shrink-0 cursor-pointer ${isFavorited ? 'text-[#FA2D48]' : 'hover:text-white text-[#8E8E93]'}`}
          title={isFavorited ? 'Favorited' : 'Favorite'}
        >
          {isFavorited ? (
            <RiHeartFill className="w-4 h-4 text-[#FA2D48]" />
          ) : (
            <RiHeartLine className="w-4 h-4" />
          )}
        </button>

        {/* Animated Equalizer Waveform Frequencies (Desktop only) */}
        <div className="hidden xl:flex items-end space-x-0.5 px-1 h-4 shrink-0" title={isPlaying ? 'Playing Audio' : 'Paused'}>
          <span className={`w-1 rounded-full bg-[#FA2D48] eq-bar-1 ${!isPlaying ? 'eq-bar-paused' : ''}`} />
          <span className={`w-1 rounded-full bg-[#FA2D48] eq-bar-2 ${!isPlaying ? 'eq-bar-paused' : ''}`} />
          <span className={`w-1 rounded-full bg-[#FA2D48] eq-bar-3 ${!isPlaying ? 'eq-bar-paused' : ''}`} />
          <span className={`w-1 rounded-full bg-[#FA2D48] eq-bar-4 ${!isPlaying ? 'eq-bar-paused' : ''}`} />
        </div>
      </div>

      {/* MOBILE / COMPACT FULL MUSIC CONTROLS (Visible on screens < md) */}
      <div className="md:hidden flex items-center space-x-1 sm:space-x-1.5 ml-2 shrink-0">
        {/* Shuffle (visible on sm+ compact screens) */}
        <button
          onClick={onToggleShuffle}
          className={`hidden sm:flex p-1.5 transition-colors cursor-pointer ${isShuffle ? 'text-[#FA2D48]' : 'text-[#8E8E93] hover:text-white'
            }`}
          title="Shuffle"
          aria-label="Shuffle"
        >
          <RiShuffleLine className="w-4 h-4" />
        </button>

        {/* Previous Track Button */}
        <button
          onClick={onPrev}
          className="p-1.5 text-[#A1A1A6] hover:text-white active:scale-90 transition-transform cursor-pointer"
          title="Previous Track"
          aria-label="Previous Track"
        >
          <RiSkipBackFill className="w-4.5 h-4.5" />
        </button>

        {/* Big Play/Pause Button */}
        <button
          onClick={onTogglePlay}
          className="flex justify-center items-center bg-white shadow-md mx-0.5 rounded-full w-9 h-9 text-black hover:scale-105 active:scale-90 transition-all cursor-pointer play-btn-circle shrink-0"
          title={isPlaying ? 'Pause' : 'Play'}
          aria-label={isPlaying ? 'Pause' : 'Play'}
        >
          {isPlaying ? (
            <RiPauseFill className="w-4.5 h-4.5 text-black" />
          ) : (
            <RiPlayFill className="ml-0.5 w-4.5 h-4.5 text-black" />
          )}
        </button>

        {/* Next Track Button */}
        <button
          onClick={onNext}
          className="p-1.5 text-[#A1A1A6] hover:text-white active:scale-90 transition-transform cursor-pointer"
          title="Next Track"
          aria-label="Next Track"
        >
          <RiSkipForwardFill className="w-4.5 h-4.5" />
        </button>

        {/* Repeat (visible on sm+ compact screens) */}
        <button
          onClick={onToggleRepeat}
          className={`hidden sm:flex p-1.5 transition-colors cursor-pointer ${isRepeat ? 'text-[#FA2D48]' : 'text-[#8E8E93] hover:text-white'
            }`}
          title="Repeat"
          aria-label="Repeat"
        >
          <RiRepeatLine className="w-4 h-4" />
        </button>

        {/* Volume Mute Toggle Button */}
        <button
          onClick={onToggleMute}
          className="p-1.5 text-[#8E8E93] hover:text-white active:scale-90 transition-colors cursor-pointer"
          title={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
          aria-label={isMuted || volume === 0 ? 'Unmute' : 'Mute'}
        >
          {isMuted || volume === 0 ? (
            <RiVolumeMuteLine className="w-4.5 h-4.5" />
          ) : (
            <RiVolumeUpLine className="w-4.5 h-4.5" />
          )}
        </button>

        {/* Maximize Player */}
        <button
          onClick={onMaximize}
          className="p-1.5 text-[#8E8E93] hover:text-white active:scale-90 transition-transform cursor-pointer"
          title="Maximize Player"
          aria-label="Maximize Player"
        >
          <RiFullscreenLine className="w-4.5 h-4.5" />
        </button>
      </div>

      {/* CENTER ZONE: Transport Controls & Scrubber Timeline (Desktop & Tablets >= md) */}
      <div className="hidden md:flex flex-col flex-1 justify-center items-center px-2 sm:px-4 py-1 min-w-0 max-w-xl lg:max-w-2xl">
        {/* Controls: Shuffle, Prev, Big Play/Pause, Next, Repeat */}
        <div className="flex items-center space-x-5 mb-2">
          {/* Shuffle */}
          <button
            onClick={onToggleShuffle}
            className={`p-1 transition-colors cursor-pointer ${isShuffle ? 'text-[#FA2D48]' : 'hover:text-white text-[#8E8E93]'}`}
            title="Shuffle"
          >
            <RiShuffleLine className="w-4 h-4" />
          </button>

          {/* Prev */}
          <button
            onClick={onPrev}
            className="p-1 text-[#A1A1A6] hover:text-white hover:scale-110 active:scale-95 transition-colors transition-transform cursor-pointer"
            title="Previous"
          >
            <RiSkipBackFill className="w-4 h-4" />
          </button>

          {/* Big Play/Pause Button */}
          <button
            onClick={onTogglePlay}
            className="flex justify-center items-center bg-white shadow-md mx-1 rounded-full w-8 h-8 text-black hover:scale-110 active:scale-95 transition-all cursor-pointer play-btn-circle"
            title={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <RiPauseFill className="w-4 h-4 text-black" />
            ) : (
              <RiPlayFill className="ml-0.5 w-4 h-4 text-black" />
            )}
          </button>

          {/* Next */}
          <button
            onClick={onNext}
            className="p-1 text-[#A1A1A6] hover:text-white hover:scale-110 active:scale-95 transition-colors transition-transform cursor-pointer"
            title="Next"
          >
            <RiSkipForwardFill className="w-4 h-4" />
          </button>

          {/* Repeat */}
          <button
            onClick={onToggleRepeat}
            className={`p-1 transition-colors cursor-pointer ${isRepeat ? 'text-[#FA2D48]' : 'hover:text-white text-[#8E8E93]'}`}
            title="Repeat"
          >
            <RiRepeatLine className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive Scrubbable Audio Timeline */}
        <DesktopScrubber duration={duration} onSeek={onSeek} formatTime={formatTime} />
      </div>

      {/* RIGHT ZONE: Lyrics, Queue, Volume Slider */}
      <div className="hidden md:flex justify-end items-center space-x-2 sm:space-x-3 lg:space-x-4 min-w-[140px] lg:min-w-[200px] shrink-0">
        {/* Maximize Player / Fullscreen Now Playing */}
        <button
          onClick={onMaximize}
          className="p-1.5 text-[#8E8E93] hover:text-white active:scale-95 transition-all cursor-pointer"
          title="Maximize Player"
          aria-label="Maximize Player"
        >
          <RiFullscreenLine className="w-4 h-4" />
        </button>

        {/* Connect to a Device (Same-Account Handoff) */}
        {accountDevices.length > 0 && (
          <div className="relative" ref={devicesRef}>
            <button
              onClick={() => setShowDevices((p) => !p)}
              className={`flex items-center space-x-1.5 p-1.5 rounded-lg transition-colors cursor-pointer ${
                isRemotePlayback
                  ? 'text-emerald-400 bg-emerald-500/10'
                  : showDevices
                  ? 'text-[#FA2D48]'
                  : 'hover:text-white text-[#8E8E93]'
              }`}
              title={isRemotePlayback ? `Playing on ${activeDeviceObj?.deviceName || 'Another Device'}` : 'Connect to a Device'}
              aria-label="Connect to a Device"
            >
              <RiSpeakerLine className="w-4 h-4" />
              {isRemotePlayback && (
                <span className="hidden xl:inline text-[11px] font-medium max-w-[100px] truncate">
                  {activeDeviceObj?.deviceName || 'Remote'}
                </span>
              )}
            </button>

            {showDevices && (
              <div className="right-0 bottom-12 z-50 absolute bg-[#1C1C20]/98 shadow-2xl backdrop-blur-2xl p-3 border border-white/10 rounded-2xl w-72 text-white">
                <div className="flex items-center justify-between px-1 pb-2.5 mb-2 border-b border-white/10">
                  <div>
                    <p className="font-bold text-xs text-white">Connect to a Device</p>
                    <p className="text-[10px] text-[#8E8E93]">
                      {isRemotePlayback
                        ? `Playing on ${activeDeviceObj?.deviceName || 'Another Device'}`
                        : 'Listening on this device'}
                    </p>
                  </div>
                  <span className="bg-emerald-500/15 px-2 py-0.5 rounded-full font-mono text-[10px] text-emerald-400">
                    {accountDevices.length} online
                  </span>
                </div>

                <div className="space-y-1 max-h-52 overflow-y-auto">
                  {accountDevices.map((dev) => {
                    const isActive = dev.deviceId === activeDeviceId;
                    const isSelf = dev.deviceId === myDeviceId;
                    return (
                      <button
                        key={dev.deviceId}
                        onClick={() => {
                          onTransferPlayback?.(dev.deviceId, true);
                          setShowDevices(false);
                        }}
                        className={`flex items-center justify-between w-full px-3 py-2.5 rounded-xl text-left text-xs transition-all cursor-pointer ${
                          isActive
                            ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
                            : 'hover:bg-white/10 border border-transparent text-white/85'
                        }`}
                      >
                        <div className="flex items-center space-x-2.5 min-w-0">
                          {dev.deviceType === 'mobile' ? (
                            <RiSmartphoneLine className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-[#8E8E93]'}`} />
                          ) : (
                            <RiComputerLine className={`w-4 h-4 shrink-0 ${isActive ? 'text-emerald-400' : 'text-[#8E8E93]'}`} />
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold truncate">
                              {isSelf ? 'This Device' : dev.deviceName}
                            </p>
                            <p className="text-[10px] text-white/50 truncate">
                              {isSelf ? dev.deviceName : isActive ? 'Active Speaker' : 'Tap to transfer playback'}
                            </p>
                          </div>
                        </div>
                        {isActive && <RiCheckLine className="w-4 h-4 text-emerald-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Queue */}
        <button
          onClick={onToggleQueue}
          className={`p-1.5 transition-colors cursor-pointer ${showQueue ? 'text-[#FA2D48]' : 'hover:text-white text-[#8E8E93]'}`}
          title="Up Next Queue"
        >
          <RiPlayListLine className="w-4 h-4" />
        </button>

        {/* Volume Icon & Interactive Slider */}
        <div className="flex items-center space-x-2">
          <button
            onClick={onToggleMute}
            className="p-1 text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
            title={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted || volume === 0 ? (
              <RiVolumeMuteLine className="w-4 h-4" />
            ) : (
              <RiVolumeUpLine className="w-4 h-4" />
            )}
          </button>

          <div className="group relative flex items-center w-20 sm:w-24 h-3 cursor-pointer">
            <div className="absolute inset-x-0 bg-[#333336] rounded-full h-1 group-hover:h-1.5 overflow-hidden transition-all duration-150">
              <div
                className="bg-white group-hover:bg-[#FA2D48] h-full transition-colors"
                style={{ width: `${isMuted ? 0 : volume}%` }}
              />
            </div>
            <input
              type="range"
              min="0"
              max="100"
              value={isMuted ? 0 : volume}
              onChange={onVolumeChange}
              className="absolute inset-0 opacity-0 w-full cursor-pointer"
            />
          </div>
        </div>
      </div>
    </footer>
  );
}

export default memo(PlayerBar);
