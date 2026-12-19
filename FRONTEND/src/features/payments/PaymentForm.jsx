import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { paymentsService } from './paymentsService';
import { useAuth } from '../auth/AuthContext';
import { getErrorMessage } from '../../utils/apiMessage';

let checkoutScript;

function loadCheckout() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  checkoutScript ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    const fail = () => {
      script.remove();
      checkoutScript = undefined;
      reject(new Error('Razorpay Checkout could not load. Please try again.'));
    };
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else fail();
    };
    script.onerror = fail;
    document.head.appendChild(script);
  });
  return checkoutScript;
}

const inputClass = 'w-full px-4 py-3 rounded-xl border border-indriya-border dark:border-indriya-darkBorder bg-indriya-secondary dark:bg-indriya-darkSecondary';

export default function PaymentForm({ resource, resourceType, resourceId, onSuccess }) {
  const { user } = useAuth();
  const [paymentId, setPaymentId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pollRun, setPollRun] = useState(0);
  const [waiting, setWaiting] = useState(false);
  const onConfirmed = useRef(onSuccess);

  useEffect(() => {
    onConfirmed.current = onSuccess;
  }, [onSuccess]);

  
  useEffect(() => {
    if (!paymentId) return;
    let cancelled = false;
    let timer;
    let attempts = 0;

    const check = async () => {
      try {
        const result = await paymentsService.getStatus(paymentId);
        if (cancelled) return;
        if (result.status === 'SUCCESS') {
          toast.success('Payment confirmed. Your enrollment is active.');
          onConfirmed.current?.();
          return;
        }
      } catch {
        // A transient API failure should not ask the user to pay again.
      }
      if (cancelled) return;
      attempts += 1;
      if (attempts < 15) timer = setTimeout(check, 2000);
      else setWaiting(false);
    };
    check();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [paymentId, pollRun]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const whatsappNumber = form.get('whatsappNumber').replace(/[\s-]/g, '').replace(/^\+91/, '');
    if (!/^[6-9]\d{9}$/.test(whatsappNumber)) {
      toast.error('Enter a valid 10-digit Indian WhatsApp number.');
      return;
    }

    const contactEmail = form.get('contactEmail').trim();
    setBusy(true);
    try {
      const order = await paymentsService.startCheckout({
        [`${resourceType}Id`]: resourceId, contactEmail, whatsappNumber,
      });
      const confirm = () => {
        setWaiting(true);
        setPaymentId(order.id);
      };
      if (order.awaitingConfirmation) {
        confirm();
        return;
      }
      const Razorpay = await loadCheckout();
      const checkout = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'IndriyaX',
        description: resource.title,
        prefill: { email: order.contactEmail, contact: `+91${order.whatsappNumber}` },
        theme: { color: '#0C6E72' },
        handler: confirm,
        modal: { ondismiss: () => setBusy(false) },
      });
      checkout.on('payment.failed', () => {
        toast.error('Payment failed. You can retry in Razorpay Checkout.');
      });
      checkout.open();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not start checkout.'));
      setBusy(false);
    }
  };

  if (paymentId) {
    return (
      <div className="space-y-3" role="status">
        <p>{waiting ? 'Waiting for Razorpay to confirm your payment…' : 'Payment is not yet confirmed. If you were charged, do not pay again.'}</p>
        {!waiting && (
          <button type="button" className="font-semibold underline" onClick={() => {
            setWaiting(true);
            setPollRun((run) => run + 1);
          }}>
            Check payment status
          </button>
        )}
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <label className="block space-y-1 text-sm font-medium">
        <span>Contact email</span>
        <input className={inputClass} name="contactEmail" type="email" autoComplete="email" defaultValue={user?.email} required />
      </label>
      <label className="block space-y-1 text-sm font-medium">
        <span>WhatsApp number</span>
        <input className={inputClass} name="whatsappNumber" type="tel" autoComplete="tel" required />
      </label>
      <button type="submit" disabled={busy} className="w-full rounded-xl bg-[#0C6E72] px-4 py-3 font-bold text-white disabled:opacity-60">
        {busy ? 'Opening checkout…' : `Pay ₹${resource.price} with Razorpay`}
      </button>
    </form>
  );
}
