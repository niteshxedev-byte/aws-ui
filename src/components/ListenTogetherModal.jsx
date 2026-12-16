import { memo, useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import {
  RiCloseLine,
  RiFileCopyLine,
  RiCheckLine,
  RiGroupLine,
  RiPlayFill,
  RiPauseFill,
  RiLockLine,
  RiLockUnlockLine,
  RiLogoutBoxRLine,
  RiUser3Line,
} from '@remixicon/react';

function ListenTogetherModal({
  isOpen,
  onClose,
  partyState,
  onCreateParty,
  onJoinParty,
  onLeaveParty,
  onToggleHostOnly,
  currentTrack,
  isPlaying,
  user,
  onOpenAuth,
}) {
  const location = useLocation();
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [displayNameInput, setDisplayNameInput] = useState(() => user?.userName || 'Listener');
  const [copied, setCopied] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const copyTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  // Pre-fill party code when opened via /party/:code URL
  useEffect(() => {
    const match = location.pathname.match(/^\/party\/([A-Za-z0-9]+)/i);
    if (match && match[1]) {
      setJoinCodeInput(match[1].toUpperCase());
    }
  }, [location.pathname]);

  // Synchronize display name whenever logged in user changes
  useEffect(() => {
    if (user?.userName) {
      setDisplayNameInput(user.userName);
    }
  }, [user?.userName]);

  if (!isOpen) return null;

  const handleCopyCode = (code) => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopied(false), 2000);
  };

  const handleCreate = async () => {
    try {
      setIsSubmitting(true);
      setErrorMsg('');
      await onCreateParty(displayNameInput || 'Host');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to create party');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!joinCodeInput.trim()) return;
    try {
      setIsSubmitting(true);
      setErrorMsg('');
      await onJoinParty(joinCodeInput.trim(), displayNameInput || 'Listener');
      setJoinCodeInput('');
    } catch (err) {
      setErrorMsg(err.message || 'Failed to join party');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isConnected = !!partyState?.code;
  const you = partyState?.you;
  const party = partyState?.party;
  const isHost = you?.isHost;

  const syncedTrack = (party?.playback?.track?.title && party?.playback?.track?.title !== 'Unknown Track')
    ? {
      title: party.playback.track.title,
      artist: party.playback.track.artist,
      cover: party.playback.track.thumbnailUrl || currentTrack?.cover,
    }
    : currentTrack;

  return (
    <div className="z-[58] fixed inset-0 flex justify-center items-center p-4">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-md animate-fade-in"
      />

      {/* Modal Dialog */}
      <div className="relative bg-[#1A1A1E] shadow-2xl p-6 border border-[#2E2E34] rounded-2xl w-full max-w-md text-white select-none">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center space-x-2.5">
            <div className="flex justify-center items-center bg-gradient-to-br from-[#FA2D48] to-[#9333EA] shadow-md rounded-xl w-9 h-9">
              <RiGroupLine className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="font-display font-bold text-lg tracking-tight">Listen Together</h2>
              <p className="text-[#8E8E93] text-xs">Real-Time Party Sync</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex justify-center items-center hover:bg-white/10 rounded-full w-8 h-8 text-[#8E8E93] hover:text-white transition-colors cursor-pointer"
          >
            <RiCloseLine className="w-5 h-5" />
          </button>
        </div>

        {errorMsg && (
          <div className="bg-[#FA2D48]/15 mb-4 p-3 border border-[#FA2D48]/30 rounded-xl text-[#FA2D48] text-xs">
            {errorMsg}
          </div>
        )}

        {isConnected ? (
          /* ACTIVE PARTY ROOM */
          <div className="space-y-5">
            {/* Room Code Card */}
            <div className="flex justify-between items-center bg-[#242429] p-4 border border-[#323238] rounded-xl">
              <div>
                <span className="text-[#8E8E93] text-[11px] uppercase tracking-wider">Party Code</span>
                <div className="font-mono font-bold text-[#FA2D48] text-2xl tracking-widest">
                  {partyState.code}
                </div>
              </div>
              <button
                onClick={() => handleCopyCode(partyState.code)}
                className="flex items-center space-x-1.5 bg-[#323238] hover:bg-[#3E3E46] px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer"
              >
                {copied ? <RiCheckLine className="w-4 h-4 text-emerald-400" /> : <RiFileCopyLine className="w-4 h-4" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {/* Currently Synced Track */}
            {syncedTrack && (
              <div className="flex items-center space-x-3 bg-[#242429]/60 p-3 border border-[#2E2E34] rounded-xl">
                <img
                  src={syncedTrack.cover}
                  alt={syncedTrack.title}
                  className="rounded-lg w-10 h-10 object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-white text-xs truncate">{syncedTrack.title}</div>
                  <div className="text-[#8E8E93] text-[11px] truncate">{syncedTrack.artist}</div>
                </div>
                <div className="text-[#FA2D48]">
                  {isPlaying ? <RiPlayFill className="w-4 h-4" /> : <RiPauseFill className="w-4 h-4" />}
                </div>
              </div>
            )}

            {/* Members List */}
            <div>
              <div className="flex justify-between items-center mb-2 px-1 text-[#8E8E93] text-xs">
                <span>Connected Members ({party?.members?.length || 1}/5)</span>
                {isHost ? (
                  <button
                    onClick={onToggleHostOnly}
                    className="flex items-center space-x-1 hover:text-white transition-colors cursor-pointer"
                    title={party?.hostOnlyControl ? 'Host-only controls enabled' : 'Anyone can control'}
                  >
                    {party?.hostOnlyControl ? (
                      <>
                        <RiLockLine className="w-3.5 h-3.5 text-[#FA2D48]" />
                        <span className="text-[#FA2D48]">Host Only</span>
                      </>
                    ) : (
                      <>
                        <RiLockUnlockLine className="w-3.5 h-3.5" />
                        <span>Anyone controls</span>
                      </>
                    )}
                  </button>
                ) : (
                  <div className="flex items-center space-x-1 text-xs">
                    {party?.hostOnlyControl ? (
                      <>
                        <RiLockLine className="w-3.5 h-3.5 text-[#FA2D48]" />
                        <span className="text-[#FA2D48]">Host Controls</span>
                      </>
                    ) : (
                      <>
                        <RiLockUnlockLine className="w-3.5 h-3.5 text-[#8E8E93]" />
                        <span className="text-[#8E8E93]">Anyone controls</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 max-h-40 overflow-y-auto">
                {(party?.members || [you]).map((m) => (
                  <div
                    key={m.memberId || m.deviceId}
                    className="flex justify-between items-center bg-[#222227] px-3 py-2 rounded-lg text-xs"
                  >
                    <div className="flex items-center space-x-2 min-w-0">
                      <span
                        className={`rounded-full w-2 h-2 shrink-0 ${
                          m.isConnected === false
                            ? 'bg-amber-400/70'
                            : 'bg-emerald-500 animate-pulse'
                        }`}
                        title={m.isConnected === false ? 'Reconnecting...' : 'Connected'}
                      />
                      <span className={`font-medium truncate ${m.isConnected === false ? 'text-white/60' : 'text-white'}`}>
                        {m.displayName} {m.memberId === you?.memberId ? '(You)' : ''}
                      </span>
                      {m.isConnected === false && (
                        <span className="text-[10px] text-amber-400/80 shrink-0">(offline)</span>
                      )}
                    </div>
                    {m.isHost && (
                      <span className="bg-[#FA2D48]/20 px-2 py-0.5 rounded font-mono text-[#FA2D48] text-[10px]">
                        HOST
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Leave Room Button */}
            <button
              onClick={onLeaveParty}
              className="flex justify-center items-center space-x-2 bg-red-500/15 hover:bg-red-500/25 py-2.5 rounded-xl w-full text-red-400 text-xs transition-colors cursor-pointer"
            >
              <RiLogoutBoxRLine className="w-4 h-4" />
              <span>Leave Party</span>
            </button>
          </div>
        ) : (
          /* CREATE OR JOIN */
          <div className="space-y-4">
            {/* Account Status Badge */}
            {user ? (
              <div className="flex justify-between items-center bg-[#232328] px-3.5 py-2.5 border border-[#2F2F36] rounded-xl">
                <div className="flex items-center space-x-2.5 min-w-0">
                  <div className="flex justify-center items-center bg-gradient-to-br from-[#FA2D48] to-[#9333EA] rounded-full w-6 h-6 font-bold text-white text-xs shrink-0">
                    {user.userName ? user.userName.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <div className="min-w-0 text-xs">
                    <span className="text-[#8E8E93]">Party as </span>
                    <span className="font-medium text-white">@{user.userName}</span>
                  </div>
                </div>
                <span className="bg-emerald-500/10 px-2 py-0.5 rounded-full font-medium text-[10px] text-emerald-400">
                  Account Active
                </span>
              </div>
            ) : (
              <div className="flex justify-between items-center bg-[#232328] px-3.5 py-2 border border-[#2F2F36] rounded-xl">
                <div className="flex items-center space-x-2 text-[#8E8E93] text-xs">
                  <RiUser3Line className="w-3.5 h-3.5" />
                  <span>Guest Session</span>
                </div>
                <button
                  type="button"
                  onClick={() => onOpenAuth?.('signin')}
                  className="font-medium text-[#FA2D48] hover:text-[#fb4d64] text-xs hover:underline cursor-pointer"
                >
                  Sign in
                </button>
              </div>
            )}

            <div>
              <label className="block mb-1.5 text-[#8E8E93] text-xs">Display Name in Room</label>
              <input
                type="text"
                value={displayNameInput}
                onChange={(e) => setDisplayNameInput(e.target.value)}
                placeholder="Enter your name"
                className="bg-[#242429] px-3.5 py-2.5 border border-[#323238] focus:border-[#FA2D48] rounded-xl outline-none w-full text-white text-xs transition-colors"
              />
            </div>

            {/* Start New Party */}
            <div className="space-y-2">
              <button
                onClick={handleCreate}
                disabled={isSubmitting}
                className="flex justify-center items-center bg-[#FA2D48] hover:bg-[#E0263E] disabled:opacity-50 shadow-md py-2.5 rounded-xl w-full font-medium text-white text-xs active:scale-98 transition-all cursor-pointer"
              >
                {isSubmitting ? 'Starting...' : 'Create New Room (Become Host)'}
              </button>
            </div>

            {/* Divider */}
            <div className="flex items-center space-x-3 my-3">
              <div className="flex-1 bg-[#2E2E34] h-px" />
              <span className="text-[#6E6E73] text-[11px] uppercase tracking-wider">OR</span>
              <div className="flex-1 bg-[#2E2E34] h-px" />
            </div>

            {/* Join with 6-character Code */}
            <form onSubmit={handleJoin} className="space-y-3">
              <div>
                <label className="block mb-1.5 text-[#8E8E93] text-xs">Have a 6-character Code?</label>
                <input
                  type="text"
                  maxLength={6}
                  value={joinCodeInput}
                  onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. 36DG9P"
                  className="bg-[#242429] px-3.5 py-2.5 border border-[#323238] focus:border-[#FA2D48] rounded-xl outline-none w-full font-mono text-white text-sm text-center uppercase tracking-widest transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || joinCodeInput.length < 4}
                className="flex justify-center items-center bg-[#2C2C32] hover:bg-[#383840] disabled:opacity-50 py-2.5 rounded-xl w-full font-medium text-white text-xs transition-colors cursor-pointer"
              >
                {isSubmitting ? 'Joining...' : 'Join Existing Party'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

export default memo(ListenTogetherModal);

