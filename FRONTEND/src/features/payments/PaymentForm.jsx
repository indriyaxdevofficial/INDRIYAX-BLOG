import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Info, AlertTriangle } from 'lucide-react';
import { paymentsService } from './paymentsService';
import { useAuth } from '../auth/AuthContext';
import ImageUploader from '../uploads/ImageUploader';
import { getErrorMessage, getSuccessMessage } from '../../utils/apiMessage';

const ACCENT = '#0C6E72';

/**
 * PaymentForm — reusable manual-UPI payment form.
 *
 * Shared by EVENTS, COURSES, and any future paid resource. Renders the QR,
 * the UTR / contact / WhatsApp / screenshot inputs, validates against the
 * backend rules, and submits to POST /api/v1/payments with the correct id
 * field (eventId | courseId) based on `resourceType`.
 *
 * Props:
 *   resource      object   the event/course record. Reads: price, qrCodeUrl,
 *                          upiId (and title for copy). Required.
 *   resourceType  string   'event' | 'course'  → decides eventId vs courseId.
 *   resourceId    string   the CUID to submit (e.g. event.id / course.id).
 *   isRetry       boolean  show the "previous payment declined" notice.
 *   onSuccess     fn(res)  called after a successful submission. The parent
 *                          decides what to do (e.g. navigate('/profile')).
 *
 * Notes:
 *   - The backend rejects payments for free resources (400). Only render this
 *     component for PAID resources; free enrollment uses a different path.
 *   - contactEmail + whatsappNumber are REQUIRED on every payment.
 */
export default function PaymentForm({
  resource,
  resourceType = 'event',
  resourceId,
  isRetry = false,
  onSuccess,
}) {
  const { user } = useAuth();

  const [utr, setUtr] = useState('');
  const [screenshotUrl, setScreenshotUrl] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Prefill contact email from the account (user can still edit it)
  useEffect(() => {
    if (user?.email && !contactEmail) setContactEmail(user.email);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const price = Number(resource?.price) || 0;

  const handleSubmit = async (e) => {
    e.preventDefault();

    const cleanUtr = utr.trim().toUpperCase();
    const email = contactEmail.trim().toLowerCase();
    // Normalize WhatsApp: strip +91 / spaces / dashes → 10 digits
    const wa = whatsappNumber.replace(/[\s-]/g, '').replace(/^\+?91/, '');

    // Mirror backend rules for instant, specific feedback
    if (!cleanUtr || !screenshotUrl) {
      return toast.error('Please provide both the UTR number and a payment screenshot.');
    }
    if (!/^[A-Z0-9]{12,22}$/.test(cleanUtr)) {
      return toast.error('UTR must be 12–22 letters or numbers. Please check and try again.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return toast.error('Please enter a valid contact email.');
    }
    if (!/^[6-9]\d{9}$/.test(wa)) {
      return toast.error('Please enter a valid 10-digit Indian WhatsApp number.');
    }

    // Build the payload with exactly one of eventId / courseId
    const payload = {
      amount: price,
      utr: cleanUtr,
      screenshotUrl,
      contactEmail: email,
      whatsappNumber: wa,
    };
    if (resourceType === 'course') payload.courseId = resourceId;
    else payload.eventId = resourceId;

    setIsSubmitting(true);
    const t = toast.loading('Submitting verification request…');
    try {
      const res = await paymentsService.submitPayment(payload);
      toast.success(
        getSuccessMessage(res, 'Payment submitted! Your enrollment is pending verification.'),
        { id: t }
      );
      onSuccess?.(res);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Payment submission failed.'), { id: t });
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputBase =
    'w-full px-4 py-3 bg-indriya-secondary dark:bg-indriya-darkSecondary border border-indriya-border dark:border-indriya-darkBorder rounded-[12px] text-indriya-text dark:text-white outline-none transition-colors';

  return (
    <div className="space-y-5" style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}>
      {/* Retry notice */}
      {isRetry && (
        <div className="flex items-start gap-3 p-4 rounded-[14px] text-[13px]" style={{ backgroundColor: 'rgba(239,68,68,0.08)', color: '#dc2626' }}>
          <AlertTriangle className="flex-shrink-0 mt-0.5" size={16} />
          <p className="leading-relaxed">
            Your previous payment was declined. Please pay again and submit a <strong>new</strong> UTR below.
          </p>
        </div>
      )}

      {/* Pay instruction */}
      <div className="flex items-start gap-3 p-4 rounded-[14px] text-[13px]" style={{ backgroundColor: 'rgba(12,110,114,0.06)', color: ACCENT }}>
        <Info className="flex-shrink-0 mt-0.5" size={16} />
        <p className="leading-relaxed">
          Scan the QR to pay <strong>₹{price}</strong> via UPI, then submit your UTR below.
        </p>
      </div>

      {/* QR — kept on white for reliable scanning */}
      {resource?.qrCodeUrl && (
        <div className="rounded-[18px] p-5 flex flex-col items-center bg-white border border-indriya-border dark:border-indriya-darkBorder">
          <img src={resource.qrCodeUrl} alt="UPI QR Code" className="w-40 h-40 object-contain mb-3 rounded-lg" />
          {resource?.upiId && (
            <p className="font-mono text-[13px] font-bold text-slate-800 bg-slate-100 px-4 py-1.5 rounded-md tracking-wider">
              {resource.upiId}
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 pt-4 border-t border-indriya-border dark:border-indriya-darkBorder">
        {/* UTR */}
        <div>
          <label className="block text-[11px] font-black uppercase tracking-[0.1em] text-indriya-muted dark:text-indriya-darkMuted mb-2">
            UTR / Transaction Reference
          </label>
          <input
            required
            type="text"
            minLength={12}
            maxLength={22}
            value={utr}
            onChange={(e) => setUtr(e.target.value)}
            placeholder="e.g. 312345678901"
            className={`${inputBase} text-[15px] font-mono`}
            onFocus={(e) => (e.target.style.borderColor = ACCENT)}
            onBlur={(e) => (e.target.style.borderColor = '')}
          />
          <p className="text-[11px] text-indriya-muted dark:text-indriya-darkMuted mt-1.5">
            12–22 letters or numbers, found in your UPI app.
          </p>
        </div>

        {/* Contact email */}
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

        {/* WhatsApp */}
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
            We'll send your enrollment confirmation here.
          </p>
        </div>

        {/* Screenshot */}
        <ImageUploader
          label="Payment Screenshot"
          folder="payments"
          onUploadSuccess={(url) => setScreenshotUrl(url)}
        />

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full py-4 text-white font-bold text-[15px] rounded-[14px] transition-all hover:-translate-y-0.5 disabled:opacity-70 disabled:cursor-not-allowed"
          style={{ backgroundColor: ACCENT, boxShadow: '0 8px 24px rgba(12,110,114,0.25)' }}
        >
          {isSubmitting ? 'Submitting…' : 'Submit Payment Info'}
        </button>
      </form>
    </div>
  );
}