import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CheckCircle, XCircle, ExternalLink, IndianRupee, Users, Clock,
  ArrowLeft, Search, Mail, MessageCircle, AlertTriangle,
} from 'lucide-react';
import { dashboardService } from './dashboardService';
import BrandLoader from '../../utils/BrandLoader';
import { getErrorMessage } from '../../utils/apiMessage';

const ACCENT = '#0C6E72';

/* ════════════════════════════════════════════
   NOTIFY TOGGLES — email + WhatsApp "sent" flags
   Optimistic; calls PATCH .../payments/:id/notification
════════════════════════════════════════════ */
function NotifyToggles({ paymentId, emailSent, whatsappSent, onUpdated }) {
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState(!!emailSent);
  const [wa, setWa] = useState(!!whatsappSent);

  const toggle = async (kind) => {
    const next = kind === 'email' ? !email : !wa;
    // optimistic
    if (kind === 'email') setEmail(next); else setWa(next);
    setBusy(true);
    try {
      const flags = kind === 'email' ? { emailSent: next } : { whatsappSent: next };
      const res = await dashboardService.toggleNotification(paymentId, flags);
      // sync from server truth
      if (res) {
        setEmail(!!res.emailSent);
        setWa(!!res.whatsappSent);
        onUpdated?.(res);
      }
    } catch (error) {
      // rollback
      if (kind === 'email') setEmail(!next); else setWa(!next);
      toast.error(getErrorMessage(error, 'Could not update notification status.'));
    } finally {
      setBusy(false);
    }
  };

  const pill = (active) => ({
    backgroundColor: active ? 'rgba(16,185,129,0.12)' : 'transparent',
    color: active ? '#059669' : undefined,
    borderColor: active ? 'rgba(16,185,129,0.3)' : undefined,
  });

  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => toggle('email')}
        disabled={busy}
        title={email ? 'Email marked as sent' : 'Mark email as sent'}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border border-indriya-border dark:border-indriya-darkBorder transition-colors disabled:opacity-50 text-indriya-muted dark:text-indriya-darkMuted"
        style={pill(email)}
      >
        <Mail size={11} /> {email ? 'Emailed' : 'Email'}
      </button>
      <button
        type="button"
        onClick={() => toggle('wa')}
        disabled={busy}
        title={wa ? 'WhatsApp marked as sent' : 'Mark WhatsApp as sent'}
        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border border-indriya-border dark:border-indriya-darkBorder transition-colors disabled:opacity-50 text-indriya-muted dark:text-indriya-darkMuted"
        style={pill(wa)}
      >
        <MessageCircle size={11} /> {wa ? 'Messaged' : 'WhatsApp'}
      </button>
    </div>
  );
}

/* Small contact line (email + whatsapp submitted at payment) */
function ContactLine({ email, whatsapp }) {
  return (
    <div className="flex items-center gap-3 text-[11px] text-indriya-muted dark:text-indriya-darkMuted flex-wrap">
      {email && (
        <a href={`mailto:${email}`} className="inline-flex items-center gap-1 hover:text-[#0C6E72] transition-colors">
          <Mail size={11} /> {email}
        </a>
      )}
      {whatsapp && (
        <a href={`https://wa.me/91${whatsapp}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:text-[#0C6E72] transition-colors">
          <MessageCircle size={11} /> {whatsapp}
        </a>
      )}
    </div>
  );
}

export default function AdminEventDetail() {
  const { eventId } = useParams();
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [search, setSearch] = useState('');

  const fetchDetails = async () => {
    try {
      const responseData = await dashboardService.getEventAdminDetails(eventId);
      setData(responseData);
    } catch (e) {
      toast.error(getErrorMessage(e, 'Failed to load event details.'));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { fetchDetails(); }, [eventId]);

  if (isLoading) return <BrandLoader label="Loading event details…" />;
  if (!data) return null;

  const {
    eventInfo,
    stats,
    pendingRequests = [],
    participants = [],
    rejectedRequests = [],
  } = data;

  const filteredParticipants = participants.filter((p) => {
    const q = search.toLowerCase();
    return p.user.fullName?.toLowerCase().includes(q) || p.user.email?.toLowerCase().includes(q);
  });

  return (
    <div className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-12 py-6 sm:py-8 flex flex-col gap-5 sm:gap-6" style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}>
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <Link to="/dashboard" className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-indriya-muted dark:text-indriya-darkMuted hover:text-[#0C6E72] transition-colors mb-3 group">
            <ArrowLeft size={13} className="group-hover:-translate-x-0.5 transition-transform" /> Back to Dashboard
          </Link>
          <p className="text-[11px] font-black tracking-[0.14em] uppercase text-indriya-muted dark:text-indriya-darkMuted mb-1.5">Event Management</p>
          <h1 className="text-indriya-text dark:text-indriya-darkText tracking-[-0.025em] leading-tight" style={{ fontFamily: "'DM Serif Display', 'Georgia', serif", fontSize: 'clamp(26px, 3vw, 36px)', fontWeight: 400 }}>
            {eventInfo.title}
          </h1>
        </div>
        <span className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-[11px] font-black uppercase tracking-[0.08em]" style={eventInfo.isActive ? { backgroundColor: 'rgba(16,185,129,0.1)', color: '#059669' } : { backgroundColor: 'rgba(120,120,120,0.1)' }}>
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: eventInfo.isActive ? '#10b981' : '#888' }} />
          <span className={eventInfo.isActive ? '' : 'text-indriya-muted dark:text-indriya-darkMuted'}>{eventInfo.isActive ? 'Active' : 'Inactive'}</span>
        </span>
      </div>

      {/* ── Stats ── */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Revenue', value: `₹${new Intl.NumberFormat('en-IN').format(stats.totalRevenue)}`, icon: IndianRupee, color: '#059669', bg: 'rgba(16,185,129,0.1)' },
          { label: 'Approved', value: stats.approvedParticipants, icon: Users, color: ACCENT, bg: 'rgba(12,110,114,0.1)' },
          { label: 'Pending', value: stats.pendingVerifications, icon: Clock, color: '#d97706', bg: 'rgba(217,119,6,0.1)' },
          { label: 'Rejected', value: stats.rejectedRequests, icon: XCircle, color: '#ef4444', bg: 'rgba(239,68,68,0.1)' },
        ].map(({ label, value, icon: Icon, color, bg }) => (
          <div key={label} className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[18px] p-5 flex items-center justify-between transition-all duration-300 hover:-translate-y-0.5" style={{ boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-indriya-muted dark:text-indriya-darkMuted mb-2">{label}</p>
              <p className="tracking-tight leading-none" style={{ fontFamily: "'DM Serif Display', serif", fontSize: '28px', fontWeight: 400, color }}>{value}</p>
            </div>
            <div className="w-11 h-11 rounded-[12px] flex items-center justify-center shrink-0" style={{ backgroundColor: bg }}>
              <Icon size={19} style={{ color }} />
            </div>
          </div>
        ))}
      </div>

      {/* ── Unresolved Manual Payments ── */}
      <div className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] overflow-hidden" style={{ boxShadow: '0 2px 16px rgba(0,0,0,0.05)' }}>
        <div className="px-6 py-4 border-b border-indriya-border dark:border-indriya-darkBorder flex items-center gap-2">
          <div className="w-7 h-7 rounded-[8px] flex items-center justify-center" style={{ backgroundColor: 'rgba(217,119,6,0.1)' }}>
            <Clock size={14} style={{ color: '#d97706' }} />
          </div>
          <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText flex items-center">
            Unresolved Manual Payments
            {pendingRequests.length > 0 && (
              <span className="ml-2 text-[11px] font-black px-2 py-0.5 rounded-full" style={{ backgroundColor: 'rgba(217,119,6,0.12)', color: '#d97706' }}>{pendingRequests.length}</span>
            )}
          </h2>
        </div>

        {pendingRequests.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center" style={{ backgroundColor: 'rgba(16,185,129,0.08)' }}>
              <CheckCircle size={22} style={{ color: '#10b981' }} />
            </div>
            <p className="text-[13px] font-semibold text-indriya-text dark:text-indriya-darkText mb-1">All caught up</p>
            <p className="text-[12px] text-indriya-muted dark:text-indriya-darkMuted">No unresolved manual payments.</p>
          </div>
        ) : (
          <div className="divide-y divide-indriya-border dark:divide-indriya-darkBorder">
            {pendingRequests.map((req) => (
              <div key={req.paymentId} className="p-4 sm:px-6">
                <div className="flex flex-col lg:flex-row lg:items-center gap-3 lg:gap-4">
                  {/* Who */}
                  <div className="min-w-0 lg:w-56">
                    <p className="font-semibold text-indriya-text dark:text-indriya-darkText text-[14px] truncate">{req.user.fullName}</p>
                    <p className="text-indriya-muted dark:text-indriya-darkMuted text-[12px] truncate">{req.user.email}</p>
                    <ContactLine email={req.contactEmail} whatsapp={req.whatsappNumber} />
                  </div>
                  {/* UTR + proof */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <span className="font-mono font-semibold text-indriya-text dark:text-indriya-darkText bg-indriya-secondary dark:bg-indriya-darkSecondary px-2.5 py-1 rounded-md text-[12px] break-all">{req.utr}</span>
                    <a href={req.screenshotUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 hover:underline font-semibold text-[12px] flex-shrink-0" style={{ color: ACCENT }}>
                      Proof <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
                {/* Notify */}
                <div className="mt-3 flex items-center gap-2 text-[11px] text-indriya-muted dark:text-indriya-darkMuted">
                  <span className="uppercase tracking-[0.08em] font-bold">Notified:</span>
                  <NotifyToggles paymentId={req.paymentId} emailSent={req.emailSent} whatsappSent={req.whatsappSent} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Approved Participants ── */}
      <div className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] overflow-hidden" style={{ boxShadow: '0 2px 16px rgba(0,0,0,0.05)' }}>
        <div className="px-6 py-4 border-b border-indriya-border dark:border-indriya-darkBorder flex items-center justify-between gap-4 flex-wrap">
          <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText flex items-center gap-2">
            <div className="w-7 h-7 rounded-[8px] flex items-center justify-center" style={{ backgroundColor: 'rgba(12,110,114,0.1)' }}>
              <Users size={14} style={{ color: ACCENT }} />
            </div>
            Approved Participants
            <span className="text-[11px] font-black px-2 py-0.5 rounded-full" style={{ backgroundColor: 'rgba(12,110,114,0.1)', color: ACCENT }}>{participants.length}</span>
          </h2>
          {participants.length > 0 && (
            <div className="flex items-center gap-2 bg-indriya-secondary dark:bg-indriya-darkSecondary border border-indriya-border dark:border-indriya-darkBorder rounded-full px-3.5 py-2 w-full sm:w-64">
              <Search size={14} className="text-indriya-muted flex-shrink-0" />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search participants…" className="bg-transparent text-[13px] text-indriya-text dark:text-indriya-darkText placeholder:text-indriya-muted outline-none w-full" />
            </div>
          )}
        </div>

        {participants.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <div className="w-12 h-12 rounded-full mx-auto mb-3 flex items-center justify-center" style={{ backgroundColor: 'rgba(12,110,114,0.08)' }}>
              <Users size={22} style={{ color: ACCENT }} />
            </div>
            <p className="text-[13px] font-semibold text-indriya-text dark:text-indriya-darkText mb-1">No participants yet</p>
            <p className="text-[12px] text-indriya-muted dark:text-indriya-darkMuted">Approved registrations will appear here.</p>
          </div>
        ) : filteredParticipants.length === 0 ? (
          <div className="px-6 py-12 text-center text-[13px] text-indriya-muted dark:text-indriya-darkMuted">No participants match "{search}".</div>
        ) : (
          <div className="divide-y divide-indriya-border dark:divide-indriya-darkBorder">
            {filteredParticipants.map((p) => (
              <div key={p.enrollmentId} className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  {p.user.imageUrl ? (
                    <img src={p.user.imageUrl} alt={p.user.fullName} className="w-9 h-9 rounded-full object-cover shrink-0" />
                  ) : (
                    <div className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-[12px] font-bold" style={{ backgroundColor: 'rgba(12,110,114,0.12)', color: ACCENT }}>
                      {p.user.fullName?.split(' ').slice(0, 2).map((n) => n[0]).join('').toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-indriya-text dark:text-indriya-darkText truncate">{p.user.fullName}</p>
                    <ContactLine email={p.contactEmail || p.user.email} whatsapp={p.whatsappNumber} />
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="uppercase tracking-[0.08em] font-bold text-[11px] text-indriya-muted dark:text-indriya-darkMuted">Notified:</span>
                  <NotifyToggles paymentId={p.paymentId} emailSent={p.emailSent} whatsappSent={p.whatsappSent} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Rejected Requests ── */}
      {rejectedRequests.length > 0 && (
        <div className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] overflow-hidden" style={{ boxShadow: '0 2px 16px rgba(0,0,0,0.05)' }}>
          <div className="px-6 py-4 border-b border-indriya-border dark:border-indriya-darkBorder flex items-center gap-2">
            <div className="w-7 h-7 rounded-[8px] flex items-center justify-center" style={{ backgroundColor: 'rgba(239,68,68,0.1)' }}>
              <AlertTriangle size={14} style={{ color: '#ef4444' }} />
            </div>
            <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText flex items-center">
              Rejected Requests
              <span className="ml-2 text-[11px] font-black px-2 py-0.5 rounded-full" style={{ backgroundColor: 'rgba(239,68,68,0.12)', color: '#ef4444' }}>{rejectedRequests.length}</span>
            </h2>
          </div>
          <div className="divide-y divide-indriya-border dark:divide-indriya-darkBorder">
            {rejectedRequests.map((req) => (
              <div key={req.paymentId} className="p-4 sm:px-6">
                <div className="flex flex-col lg:flex-row lg:items-start gap-3 lg:gap-4">
                  <div className="min-w-0 lg:w-56">
                    <p className="font-semibold text-indriya-text dark:text-indriya-darkText text-[14px] truncate">{req.user.fullName}</p>
                    <p className="text-indriya-muted dark:text-indriya-darkMuted text-[12px] truncate">{req.user.email}</p>
                    <ContactLine email={req.contactEmail} whatsapp={req.whatsappNumber} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="font-mono text-[12px] text-indriya-muted dark:text-indriya-darkMuted">{req.utr}</span>
                    </div>
                    <p className="text-[12px] leading-relaxed p-2.5 rounded-[10px]" style={{ backgroundColor: 'rgba(239,68,68,0.06)', color: '#dc2626' }}>
                      <span className="font-bold">Reason:</span> {req.rejectionReason}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2 text-[11px] text-indriya-muted dark:text-indriya-darkMuted">
                  <span className="uppercase tracking-[0.08em] font-bold">Notified:</span>
                  <NotifyToggles paymentId={req.paymentId} emailSent={req.emailSent} whatsappSent={req.whatsappSent} />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}