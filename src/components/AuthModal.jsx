import { useState, useEffect, useRef } from 'react';
import gsap from 'gsap';
import {
  RiCloseLine,
  RiUser3Line,
  RiMailLine,
  RiLockPasswordLine,
  RiEyeLine,
  RiEyeOffLine,
  RiErrorWarningLine,
  RiCheckLine,
  RiLoader4Line,
  RiSparklingLine,
  RiMusic2Fill,
} from '@remixicon/react';
import { loginUser, registerUser, verifyRegisterOtp, forgotPasswordApi, resetPasswordApi } from '../services/api';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const APP_NAME = import.meta.env.VITE_APP_TITLE || 'SoundWave';

export default function AuthModal({
  isOpen = false,
  onClose,
  initialMode = 'signin', // 'signin' | 'signup'
  onAuthSuccess,
}) {
  const [mode, setMode] = useState(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Form states
  const [signInIdentifier, setSignInIdentifier] = useState('');
  const [signInPassword, setSignInPassword] = useState('');

  const [registerUserName, setRegisterUserName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerConfirmPassword, setRegisterConfirmPassword] = useState('');
  const [otpStep, setOtpStep] = useState(null); // null | 'register-otp' | 'forgot-email' | 'reset-otp'
  const [otpInput, setOtpInput] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [newResetPassword, setNewResetPassword] = useState('');

  const modalRef = useRef(null);
  const overlayRef = useRef(null);
  const identifierInputRef = useRef(null);
  const usernameInputRef = useRef(null);

  // Sync mode with prop
  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);

  // Reset form and focus on open
  useEffect(() => {
    if (isOpen) {
      setErrorMsg('');
      setSuccessMsg('');
      setShowPassword(false);
      setIsSubmitting(false);

      // GSAP Entrance
      if (overlayRef.current && modalRef.current) {
        gsap.killTweensOf([overlayRef.current, modalRef.current]);
        gsap.fromTo(
          overlayRef.current,
          { opacity: 0 },
          { opacity: 1, duration: 0.25, ease: 'power2.out' }
        );
        gsap.fromTo(
          modalRef.current,
          { scale: 0.94, opacity: 0, y: 16 },
          { scale: 1, opacity: 1, y: 0, duration: 0.32, ease: 'back.out(1.6)' }
        );
      }

      // Autofocus
      setTimeout(() => {
        if (mode === 'signin') {
          identifierInputRef.current?.focus();
        } else {
          usernameInputRef.current?.focus();
        }
      }, 100);
    }
  }, [isOpen, mode]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose?.();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Password strength calculation for sign up
  const passwordStrength = (() => {
    const p = registerPassword;
    if (!p) return 0;
    let score = 0;
    if (p.length >= 6) score += 1;
    if (p.length >= 9) score += 1;
    if (/[A-Z]/.test(p)) score += 1;
    if (/[0-9]/.test(p)) score += 1;
    if (/[^A-Za-z0-9]/.test(p)) score += 1;
    return Math.min(score, 4);
  })();

  const strengthLabels = ['Too short', 'Weak', 'Good', 'Strong'];
  const strengthColors = ['bg-red-500', 'bg-amber-500', 'bg-yellow-400', 'bg-emerald-500'];

  // Demo auto-fill helpers for testing two different accounts
  const handleFillDemo = (account = 1) => {
    if (account === 1) {
      setSignInIdentifier('testuser_demo');
      setSignInPassword('Password123!');
    } else {
      setSignInIdentifier('listener_two');
      setSignInPassword('Password123!');
    }
    setErrorMsg('');
  };

  const handleSignInSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const identifier = signInIdentifier.trim();
    if (!identifier) {
      setErrorMsg('Please enter your email or username.');
      return;
    }
    if (!signInPassword) {
      setErrorMsg('Please enter your password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await loginUser({
        identifier,
        password: signInPassword,
      });

      setSuccessMsg(`Welcome back, ${data.user.userName}!`);
      setTimeout(() => {
        onAuthSuccess?.(data);
        onClose?.();
      }, 700);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to sign in. Please verify your credentials.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const userName = registerUserName.trim();
    const email = registerEmail.trim();

    if (!userName) {
      setErrorMsg('Please enter a username.');
      return;
    }
    if (userName.length < 3 || userName.length > 30) {
      setErrorMsg('Username must be between 3 and 30 characters.');
      return;
    }
    if (!email) {
      setErrorMsg('Please enter your email address.');
      return;
    }
    if (!EMAIL_REGEX.test(email)) {
      setErrorMsg('Please provide a valid email address.');
      return;
    }
    if (!registerPassword || registerPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    if (registerPassword !== registerConfirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await registerUser({
        userName,
        email,
        password: registerPassword,
      });

      if (data?.requiresOtp) {
        setOtpInput('');
        setOtpStep('register-otp');
        setSuccessMsg(data.message || 'Verification code sent to your email.');
        return;
      }

      setSuccessMsg('Account created successfully! Signing you in...');
      setTimeout(() => {
        onAuthSuccess?.(data);
        onClose?.();
      }, 700);
    } catch (err) {
      setErrorMsg(err.message || 'Registration failed. Please check your details.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyRegisterOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!otpInput.trim()) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }
    setIsSubmitting(true);
    try {
      const data = await verifyRegisterOtp({ email: registerEmail.trim(), otp: otpInput.trim() });
      setSuccessMsg('Email verified! Signing you in...');
      setTimeout(() => {
        setOtpStep(null);
        onAuthSuccess?.(data);
        onClose?.();
      }, 700);
    } catch (err) {
      setErrorMsg(err.message || 'Invalid verification code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSendResetOtp = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!EMAIL_REGEX.test(resetEmail.trim())) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    setIsSubmitting(true);
    try {
      const data = await forgotPasswordApi(resetEmail.trim());
      setOtpInput('');
      setOtpStep('reset-otp');
      setSuccessMsg(data.message || 'Reset code sent to your email.');
    } catch (err) {
      setErrorMsg(err.message || 'Could not send reset code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (!otpInput.trim() || newResetPassword.length < 6) {
      setErrorMsg('Enter the 6-digit OTP and a new password (min 6 characters).');
      return;
    }
    setIsSubmitting(true);
    try {
      const data = await resetPasswordApi({
        email: resetEmail.trim(),
        otp: otpInput.trim(),
        newPassword: newResetPassword,
      });
      setSuccessMsg(data.message || 'Password updated! You can now sign in.');
      setTimeout(() => {
        setOtpStep(null);
        setMode('signin');
        setSignInIdentifier(resetEmail.trim());
        setNewResetPassword('');
        setOtpInput('');
      }, 900);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to reset password.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      ref={overlayRef}
      className="z-50 fixed inset-0 flex justify-center items-center bg-black/75 backdrop-blur-md p-4 sm:p-6 select-none"
      onClick={(e) => {
        if (e.target === overlayRef.current) onClose?.();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        ref={modalRef}
        className="relative bg-[#161619]/95 shadow-[0_24px_70px_rgba(0,0,0,0.85)] backdrop-blur-3xl border border-white/10 rounded-2xl w-full max-w-[440px] overflow-hidden text-white transition-all"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Glow & Apple Badge */}
        <div className="top-0 right-0 left-0 absolute bg-gradient-to-r from-transparent via-[#FA2D48] to-transparent opacity-80 h-1" />

        {/* Close Button */}
        <button
          onClick={onClose}
          className="top-4 right-4 absolute flex justify-center items-center bg-[#242428] hover:bg-[#2F2F35] rounded-full w-8 h-8 text-[#9E9EA4] hover:text-white transition-all cursor-pointer"
          aria-label="Close dialog"
        >
          <RiCloseLine className="w-5 h-5" />
        </button>

        <div className="space-y-5 p-6 sm:p-8">
          {/* Brand Header */}
          <div className="space-y-1.5 pt-1 text-center">
            <div className="inline-flex justify-center items-center bg-gradient-to-br from-[#FA2D48] to-[#9333EA] shadow-[#FA2D48]/20 shadow-lg mb-1 rounded-2xl w-12 h-12">
              <RiMusic2Fill className="w-6 h-6 text-white" />
            </div>
            <h2 id="auth-modal-title" className="font-display font-bold text-white text-xl sm:text-2xl tracking-tight">
              {mode === 'signin' ? `Sign in to ${APP_NAME}` : `Create your ${APP_NAME} Account`}
            </h2>
            <p className="mx-auto max-w-[340px] text-[#9E9EA4] text-xs leading-relaxed">
              {mode === 'signin'
                ? 'Sync your favorites, customized playlists, and join Listen Together parties.'
                : 'One music identity for unlimited streaming, cloud library, and shared sessions.'}
            </p>
          </div>

          {/* Segmented Control / Tab Switcher */}
          {!otpStep && (
          <div className="flex bg-[#202024] p-1 border border-[#2D2D33] rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${mode === 'signin'
                  ? 'bg-[#2E2E34] text-white shadow-sm shadow-black/50'
                  : 'text-[#8E8E93] hover:text-white'
                }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setErrorMsg('');
                setSuccessMsg('');
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer ${mode === 'signup'
                  ? 'bg-[#2E2E34] text-white shadow-sm shadow-black/50'
                  : 'text-[#8E8E93] hover:text-white'
                }`}
            >
              Create Account
            </button>
          </div>
          )}

          {/* Error Banner */}
          {errorMsg && (
            <div className="flex items-start space-x-2.5 bg-red-950/40 p-3 border border-red-500/30 rounded-xl text-red-200 text-xs">
              <RiErrorWarningLine className="mt-0.5 w-4 h-4 text-red-400 shrink-0" />
              <span className="flex-1 leading-snug">{errorMsg}</span>
            </div>
          )}

          {/* Success Banner */}
          {successMsg && (
            <div className="flex items-center space-x-2.5 bg-emerald-950/40 p-3 border border-emerald-500/30 rounded-xl text-emerald-200 text-xs">
              <RiCheckLine className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="flex-1 font-medium">{successMsg}</span>
            </div>
          )}

          {/* OTP VERIFICATION & PASSWORD RESET FLOWS */}
          {otpStep === 'register-otp' && (
            <form onSubmit={handleVerifyRegisterOtp} className="space-y-4">
              <p className="text-[#9E9EA4] text-xs">
                Enter the 6-digit code sent to <span className="font-semibold text-white">{registerEmail}</span>.
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="6-digit verification code"
                className="bg-[#1F1F24] px-4 py-3 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none w-full font-mono text-white text-lg text-center tracking-widest"
                required
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex justify-center items-center space-x-2 bg-[#FA2D48] hover:bg-[#e4263f] disabled:opacity-60 py-3 rounded-xl w-full font-semibold text-white text-sm cursor-pointer"
              >
                {isSubmitting ? <RiLoader4Line className="w-4 h-4 animate-spin" /> : <span>Verify & Create Account</span>}
              </button>
              <button
                type="button"
                onClick={() => { setOtpStep(null); setErrorMsg(''); setSuccessMsg(''); }}
                className="w-full text-[#9E9EA4] hover:text-white text-xs text-center cursor-pointer"
              >
                Back to registration
              </button>
            </form>
          )}

          {otpStep === 'forgot-email' && (
            <form onSubmit={handleSendResetOtp} className="space-y-4">
              <p className="text-[#9E9EA4] text-xs">
                Enter your account email to receive a 6-digit password reset code.
              </p>
              <input
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="you@example.com"
                className="bg-[#1F1F24] px-4 py-2.5 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none w-full text-white text-sm"
                required
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex justify-center items-center space-x-2 bg-[#FA2D48] hover:bg-[#e4263f] disabled:opacity-60 py-3 rounded-xl w-full font-semibold text-white text-sm cursor-pointer"
              >
                {isSubmitting ? <RiLoader4Line className="w-4 h-4 animate-spin" /> : <span>Send Reset Code</span>}
              </button>
              <button
                type="button"
                onClick={() => { setOtpStep(null); setErrorMsg(''); setSuccessMsg(''); }}
                className="w-full text-[#9E9EA4] hover:text-white text-xs text-center cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {otpStep === 'reset-otp' && (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
              <p className="text-[#9E9EA4] text-xs">
                Enter the 6-digit code sent to <span className="font-semibold text-white">{resetEmail}</span> and choose a new password.
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="6-digit OTP"
                className="bg-[#1F1F24] px-4 py-2.5 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none w-full font-mono text-white text-base text-center tracking-widest"
                required
              />
              <input
                type="password"
                value={newResetPassword}
                onChange={(e) => setNewResetPassword(e.target.value)}
                placeholder="New password (min 6 characters)"
                className="bg-[#1F1F24] px-4 py-2.5 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none w-full text-white text-sm"
                required
              />
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex justify-center items-center space-x-2 bg-[#FA2D48] hover:bg-[#e4263f] disabled:opacity-60 py-3 rounded-xl w-full font-semibold text-white text-sm cursor-pointer"
              >
                {isSubmitting ? <RiLoader4Line className="w-4 h-4 animate-spin" /> : <span>Reset Password</span>}
              </button>
            </form>
          )}

          {/* SIGN IN FORM */}
          {!otpStep && mode === 'signin' && (
            <form onSubmit={handleSignInSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block font-medium text-[#9E9EA4] text-[11px] uppercase tracking-wider">
                  Email or Username
                </label>
                <div className="relative flex items-center">
                  <div className="left-3 absolute text-[#7E7E84] pointer-events-none">
                    <RiUser3Line className="w-4 h-4" />
                  </div>
                  <input
                    ref={identifierInputRef}
                    type="text"
                    value={signInIdentifier}
                    onChange={(e) => setSignInIdentifier(e.target.value)}
                    placeholder="name@example.com or username"
                    className="bg-[#1F1F24] py-2.5 pr-4 pl-9 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none focus:ring-[#FA2D48] focus:ring-1 w-full text-white text-sm transition-all placeholder-[#686870]"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label className="block font-medium text-[#9E9EA4] text-[11px] uppercase tracking-wider">
                    Password
                  </label>
                  <div className="flex items-center space-x-2">
                    <span className="text-[#71717A] text-[10px]">Quick fill:</span>
                    <button
                      type="button"
                      onClick={() => handleFillDemo(1)}
                      className="flex items-center space-x-0.5 text-[#FA2D48] text-[10px] hover:text-[#fb4d64] hover:underline cursor-pointer"
                      title="Fill Account 1 (testuser_demo)"
                    >
                      <RiSparklingLine className="w-2.5 h-2.5" />
                      <span>Account 1</span>
                    </button>
                    <span className="text-[#3F3F46] text-[10px]">|</span>
                    <button
                      type="button"
                      onClick={() => handleFillDemo(2)}
                      className="flex items-center space-x-0.5 text-[#FA2D48] text-[10px] hover:text-[#fb4d64] hover:underline cursor-pointer"
                      title="Fill Account 2 (listener_two)"
                    >
                      <RiSparklingLine className="w-2.5 h-2.5" />
                      <span>Account 2</span>
                    </button>
                  </div>
                </div>
                <div className="relative flex items-center">
                  <div className="left-3 absolute text-[#7E7E84] pointer-events-none">
                    <RiLockPasswordLine className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={signInPassword}
                    onChange={(e) => setSignInPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="bg-[#1F1F24] py-2.5 pr-10 pl-9 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none focus:ring-[#FA2D48] focus:ring-1 w-full text-white text-sm transition-all placeholder-[#686870]"
                    autoComplete="current-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="right-3 absolute text-[#7E7E84] hover:text-white transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <RiEyeOffLine className="w-4 h-4" /> : <RiEyeLine className="w-4 h-4" />}
                  </button>
                </div>
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('');
                      setSuccessMsg('');
                      setOtpStep('forgot-email');
                    }}
                    className="text-[#9E9EA4] text-[11px] hover:text-[#FA2D48] transition-colors cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex justify-center items-center space-x-2 bg-[#FA2D48] hover:bg-[#E0263E] disabled:opacity-50 shadow-[#FA2D48]/25 shadow-lg mt-2 px-4 py-2.5 rounded-xl w-full font-semibold text-white text-sm active:scale-[0.99] transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <RiLoader4Line className="w-4 h-4 animate-spin" />
                    <span>Signing in...</span>
                  </>
                ) : (
                  <span>Sign In</span>
                )}
              </button>
            </form>
          )}

          {/* SIGN UP FORM */}
          {!otpStep && mode === 'signup' && (
            <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="block font-medium text-[#9E9EA4] text-[11px] uppercase tracking-wider">
                  Username
                </label>
                <div className="relative flex items-center">
                  <div className="left-3 absolute text-[#7E7E84] pointer-events-none">
                    <RiUser3Line className="w-4 h-4" />
                  </div>
                  <input
                    ref={usernameInputRef}
                    type="text"
                    value={registerUserName}
                    onChange={(e) => setRegisterUserName(e.target.value)}
                    placeholder="e.g. nitesh_music"
                    className="bg-[#1F1F24] py-2.5 pr-4 pl-9 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none focus:ring-[#FA2D48] focus:ring-1 w-full text-white text-sm transition-all placeholder-[#686870]"
                    autoComplete="username"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium text-[#9E9EA4] text-[11px] uppercase tracking-wider">
                  Email Address
                </label>
                <div className="relative flex items-center">
                  <div className="left-3 absolute text-[#7E7E84] pointer-events-none">
                    <RiMailLine className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    value={registerEmail}
                    onChange={(e) => setRegisterEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="bg-[#1F1F24] py-2.5 pr-4 pl-9 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none focus:ring-[#FA2D48] focus:ring-1 w-full text-white text-sm transition-all placeholder-[#686870]"
                    autoComplete="email"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium text-[#9E9EA4] text-[11px] uppercase tracking-wider">
                  Password
                </label>
                <div className="relative flex items-center">
                  <div className="left-3 absolute text-[#7E7E84] pointer-events-none">
                    <RiLockPasswordLine className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    placeholder="Create a strong password"
                    className="bg-[#1F1F24] py-2.5 pr-10 pl-9 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none focus:ring-[#FA2D48] focus:ring-1 w-full text-white text-sm transition-all placeholder-[#686870]"
                    autoComplete="new-password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="right-3 absolute text-[#7E7E84] hover:text-white transition-colors cursor-pointer"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <RiEyeOffLine className="w-4 h-4" /> : <RiEyeLine className="w-4 h-4" />}
                  </button>
                </div>

                {/* Password Strength Indicator */}
                {registerPassword && (
                  <div className="space-y-1 pt-1">
                    <div className="gap-1.5 grid grid-cols-4 h-1">
                      {[0, 1, 2, 3].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-full rounded-full transition-all duration-300 ${passwordStrength > lvl
                              ? strengthColors[passwordStrength - 1]
                              : 'bg-[#2A2A30]'
                            }`}
                        />
                      ))}
                    </div>
                    <div className="flex justify-between text-[#8E8E93] text-[10px]">
                      <span>Strength: {strengthLabels[Math.max(0, passwordStrength - 1)]}</span>
                      <span>Min 6 characters</span>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium text-[#9E9EA4] text-[11px] uppercase tracking-wider">
                  Confirm Password
                </label>
                <div className="relative flex items-center">
                  <div className="left-3 absolute text-[#7E7E84] pointer-events-none">
                    <RiLockPasswordLine className="w-4 h-4" />
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={registerConfirmPassword}
                    onChange={(e) => setRegisterConfirmPassword(e.target.value)}
                    placeholder="Re-type your password"
                    className="bg-[#1F1F24] py-2.5 pr-4 pl-9 border border-[#2F2F36] focus:border-[#FA2D48] rounded-xl outline-none focus:ring-[#FA2D48] focus:ring-1 w-full text-white text-sm transition-all placeholder-[#686870]"
                    autoComplete="new-password"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex justify-center items-center space-x-2 bg-[#FA2D48] hover:bg-[#E0263E] disabled:opacity-50 shadow-[#FA2D48]/25 shadow-lg mt-2 px-4 py-2.5 rounded-xl w-full font-semibold text-white text-sm active:scale-[0.99] transition-all cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <RiLoader4Line className="w-4 h-4 animate-spin" />
                    <span>Creating account...</span>
                  </>
                ) : (
                  <span>Create Account</span>
                )}
              </button>
            </form>
          )}

          {/* Footer note */}
          <div className="pt-2 border-[#24242A] border-t text-center">
            <p className="text-[#71717A] text-[11px]">
              By signing in, you agree to the listening terms &amp; cloud privacy policy.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
