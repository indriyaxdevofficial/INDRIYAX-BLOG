import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import { enrollmentsService } from './enrollmentsService';
import { useAuth } from '../auth/AuthContext';
import { getErrorMessage, getSuccessMessage } from '../../utils/apiMessage';

const ACCENT = '#0C6E72';
const SUCCESS = '#059669';

/**
 * FreeEnrollForm — instant enrollment for a FREE event or course.
 *
 * Calls POST /api/v1/enrollments/free. No payment, no admin review —
 * the enrollment is created APPROVED immediately.
 *
 * Contact email + WhatsApp are MANDATORY (same as the paid flow), so this
 * is a small form rather than a one-click button.
 *
 * Props:
 *   resourceType  'event' | 'course'  → decides eventId vs courseId
 *   resourceId    the CUID to enrol into
 *   isRetry       show the "previous registration declined" notice
 *   onSuccess(res) called after success; parent decides where to go next
 */
export default function FreeEnrollForm({
  resourceType = 'event',
  resourceId,
  isRetry = false,
  onSuccess,
}) {
  const { user } = useAuth();
  const [contactEmail, setContactEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Prefill from the account (still editable — backend requires it explicitly)
  useEffect(() => {
    if (user?.email && !contactEmail) setContactEmail(user.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const noun = resourceType === 'course' ? 'course' : 'event';

  const handleSubmit = async (e) => {
    e.preventDefault();

    const email = contactEmail.trim().toLowerCase();
    // Normalize WhatsApp: strip +91 / spaces / dashes → 10 digits
    const wa = whatsappNumber.replace(/[\s-]/g, '').replace(/^\+?91/, '');

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return toast.error('Please enter a valid contact email.');
    }
    if (!/^[6-9]\d{9}$/.test(wa)) {
      return toast.error('Please enter a valid 10-digit Indian WhatsApp number.');
    }

    // Exactly one of eventId / courseId
    const payload = { contactEmail: email, whatsappNumber: wa };
    if (resourceType === 'course') payload.courseId = resourceId;
    else payload.eventId = resourceId;

    setIsSubmitting(true);
    const t = toast.loading('Securing your spot…');
    try {
      const res = await enrollmentsService.enrollFree(payload);
      toast.success(getSuccessMessage(res, 'Enrolled successfully!'), { id: t });
      onSuccess?.(res);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Enrollment failed.'), { id: t });
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputBase =
    'w-full px-4 py-3 bg-indriya-secondary dark:bg-indriya-darkSecondary border border-indriya-border dark:border-indriya-darkBorder rounded-[12px] text-indriya-text dark:text-white outline-none transition-colors';

  return (
    <div className="space-y-5" style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}>
      {isRetry && (
        <div className="flex items-start gap-3 p-4 rounded-[14px] text-[13px]" style={{ backgroundColor: 'rgba(239,68,68,0.08)', color: '#dc2626' }}>
          <AlertTriangle className="flex-shrink-0 mt-0.5" size={16} />
          <p className="leading-relaxed">Your previous registration was declined. You can register again below.</p>
        </div>
      )}

      <div className="flex items-start gap-3 p-4 rounded-[14px] text-[13px]" style={{ backgroundColor: 'rgba(16,185,129,0.08)', color: '#047857' }}>
        <CheckCircle className="flex-shrink-0 mt-0.5" size={16} />
        <p className="leading-relaxed">
          This {noun} is free. Enter your contact details and your spot is confirmed instantly — no payment needed.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-[11px] font-black uppercase tracking-[0.1em] text-indriya-muted dark:text-indriya-darkMuted mb-2">
            Contact Email
          </label>
          <input
            required
            type="email"
            value={contactEmail}
            onChange={(e) => setContactEmail(e.target.value)}
            placeholder="you@example.com"
            className={`${inputBase} text-[14px]`}
            onFocus={(e) => (e.target.style.borderColor = ACCENT)}
            onBlur={(e) => (e.target.style.borderColor = '')}
          />
        </div>

        <div>
          <label className="block text-[11px] font-black uppercase tracking-[0.1em] text-indriya-muted dark:text-indriya-darkMuted mb-2">
            WhatsApp Number
          </label>
          <div className="flex items-center gap-2">
            <span className="px-3 py-3 rounded-[12px] bg-indriya-secondary dark:bg-indriya-darkSecondary border border-indriya-border dark:border-indriya-darkBorder text-[14px] font-semibold text-indriya-muted dark:text-indriya-darkMuted flex-shrink-0">
              +91
            </span>
            <input
              required
              type="tel"
              inputMode="numeric"
              maxLength={10}
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value.replace(/\D/g, ''))}
              placeholder="98765 43210"
              className={`${inputBase} text-[14px]`}
              onFocus={(e) => (e.target.style.borderColor = ACCENT)}
              onBlur={(e) => (e.target.style.borderColor = '')}
            />
          </div>
          <p className="text-[11px] text-indriya-muted dark:text-indriya-darkMuted mt-1.5">
            We'll send your confirmation here.
          </p>
        </div>

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-4 text-white font-bold text-[15px] rounded-[14px] transition-all hover:-translate-y-0.5 disabled:opacity-70 disabled:cursor-not-allowed"
          style={{ backgroundColor: SUCCESS, boxShadow: '0 8px 24px rgba(16,185,129,0.25)' }}
        >
          {isSubmitting ? 'Securing spot…' : `Register for Free`}
        </button>
      </form>
    </div>
  );
}