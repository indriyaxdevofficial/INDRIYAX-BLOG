import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import toast from 'react-hot-toast';
import { Send, ArrowLeft, MailCheck } from 'lucide-react';
import { supabase } from '../../api/supabase';
import { getErrorMessage } from '../../utils/apiMessage';

const ACCENT = '#0C6E72';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email) return toast.error('Please enter your email address.');
    
    setIsLoading(true);
    const t = toast.loading('Sending reset link…');
    // 
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      });
      
      if (error) throw error;
      
      toast.success('Reset link sent!', { id: t });
      setIsSubmitted(true);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to send reset link.'), { id: t });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-[calc(100vh-88px)] flex items-center justify-center px-4 bg-indriya-bg dark:bg-indriya-darkBg"
      style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}
    >
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
        className="w-full max-w-[420px]"
      >
        <div className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[28px] p-8 shadow-premium dark:shadow-premium-dark relative overflow-hidden">
          <div
            className="absolute top-0 inset-x-0 h-px"
            style={{ background: 'linear-gradient(90deg, transparent, rgba(12,110,114,0.5), transparent)' }}
          />

          <Link to="/login" className="flex items-center gap-2 mb-8 text-indriya-muted hover:text-indriya-text dark:hover:text-indriya-darkText transition-colors text-sm font-medium w-fit">
            <ArrowLeft size={16} /> Back to Login
          </Link>

          {isSubmitted ? (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              className="text-center py-2"
            >
              <div className="w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ backgroundColor: `${ACCENT}15`, color: ACCENT }}>
                <MailCheck size={32} />
              </div>
              <h1 className="text-[24px] font-black text-indriya-text dark:text-indriya-darkText tracking-[-0.02em] mb-2">
                Check your email
              </h1>
              <p className="text-[14px] text-indriya-muted dark:text-indriya-darkMuted">
                We've sent a password reset link to <strong className="text-indriya-text dark:text-indriya-darkText">{email}</strong>.
              </p>
            </motion.div>
          ) : (
            <>
              <h1 className="text-[26px] font-black text-indriya-text dark:text-indriya-darkText tracking-[-0.02em] mb-1">
                Forgot Password
              </h1>
              <p className="text-[14px] text-indriya-muted dark:text-indriya-darkMuted mb-8">
                Enter your email address and we'll send you a link to reset your password.
              </p>

              <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[12px] font-semibold uppercase tracking-[0.08em] text-indriya-muted dark:text-indriya-darkMuted">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    disabled={isLoading}
                    className="w-full px-4 py-3 bg-indriya-secondary dark:bg-indriya-darkSecondary border border-indriya-border dark:border-indriya-darkBorder rounded-[14px] text-[14px] text-indriya-text dark:text-indriya-darkText placeholder:text-indriya-muted focus:outline-none transition-colors disabled:opacity-60"
                    onFocus={(e) => (e.target.style.borderColor = ACCENT)}
                    onBlur={(e) => (e.target.style.borderColor = '')}
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 text-white font-bold text-[15px] rounded-[14px] transition-all hover:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2 mt-1"
                  style={{ backgroundColor: ACCENT, boxShadow: '0 4px 20px rgba(12,110,114,0.3)' }}
                >
                  {isLoading ? (
                    <div className="w-5 h-5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  ) : (
                    <><Send size={16} /> Send Reset Link</>
                  )}
                </button>
              </form>
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
}