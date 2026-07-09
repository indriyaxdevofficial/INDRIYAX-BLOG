import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Save, Eye, EyeOff, Info, Loader2, GraduationCap,
} from 'lucide-react';
import { coursesService } from './coursesService';
import ImageUploader from '../uploads/ImageUploader';
import { getErrorMessage, getSuccessMessage } from '../../utils/apiMessage';

const AMBER = '#d97706';
const ACCENT = '#0C6E72';

/* Split a textarea / comma list into a clean string[] */
const toList = (str) =>
  str.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);

export default function CreateCourse() {
  const navigate = useNavigate();
  const [isSaving, setIsSaving] = useState(false);

  // Course fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [category, setCategory] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [teacherBio, setTeacherBio] = useState('');
  const [teacherPhoto, setTeacherPhoto] = useState('');
  const [teacherLinkedin, setTeacherLinkedin] = useState('');
  const [teacherTwitter, setTeacherTwitter] = useState('');
  const [learningOutcomes, setLearningOutcomes] = useState('');
  const [prerequisites, setPrerequisites] = useState('');
  const [resourcesDriveLink, setResourcesDriveLink] = useState('');
  const [finalQuizFormUrl, setFinalQuizFormUrl] = useState('');

  // Pricing
  const [isFree, setIsFree] = useState(true);
  const [price, setPrice] = useState('');
  const [qrCodeUrl, setQrCodeUrl] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiNumber, setUpiNumber] = useState('');

  // Publishing
  const [isPublished, setIsPublished] = useState(false);
  const [isActive, setIsActive] = useState(true);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (title.trim().length < 3) return toast.error('Title must be at least 3 characters.');
    if (description.trim().length < 10) return toast.error('Description must be at least 10 characters.');

    if (!isFree) {
      if (!Number(price) || Number(price) <= 0) return toast.error('A paid course needs a price greater than 0.');
      if (!qrCodeUrl) return toast.error('A paid course needs a UPI QR code image.');
      if (!upiId.trim()) return toast.error('A paid course needs a UPI ID.');
    }

    // Build payload with only meaningful fields (backend rejects unknowns)
    const payload = {
      title: title.trim(),
      description: description.trim(),
      isFree,
      isPublished,
      isActive,
    };
    if (thumbnail) payload.thumbnail = thumbnail;
    if (category.trim()) payload.category = category.trim();
    if (teacherName.trim()) payload.teacherName = teacherName.trim();
    if (teacherBio.trim()) payload.teacherBio = teacherBio.trim();
    if (teacherPhoto) payload.teacherPhoto = teacherPhoto;
    if (teacherLinkedin.trim()) payload.teacherLinkedin = teacherLinkedin.trim();
    if (teacherTwitter.trim()) payload.teacherTwitter = teacherTwitter.trim();
    if (learningOutcomes.trim()) payload.learningOutcomes = toList(learningOutcomes);
    if (prerequisites.trim()) payload.prerequisites = toList(prerequisites);
    if (resourcesDriveLink.trim()) payload.resourcesDriveLink = resourcesDriveLink.trim();
    if (finalQuizFormUrl.trim()) payload.finalQuizFormUrl = finalQuizFormUrl.trim();

    if (!isFree) {
      payload.price = Number(price);
      payload.qrCodeUrl = qrCodeUrl;
      payload.upiId = upiId.trim();
      if (upiNumber.trim()) payload.upiNumber = upiNumber.trim();
    }

    setIsSaving(true);
    const t = toast.loading('Creating course…');
    try {
      const created = await coursesService.createCourse(payload);
      toast.success(getSuccessMessage(created, 'Course created! Now add modules & lectures.'), { id: t });
      // Redirect into the editor (by slug) to build the curriculum
      if (created?.slug) navigate(`/courses/${created.slug}/edit`);
      else navigate('/dashboard');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not create course.'), { id: t });
    } finally {
      setIsSaving(false);
    }
  };

  const label = 'block text-[11px] font-black uppercase tracking-[0.1em] text-indriya-muted dark:text-indriya-darkMuted mb-2';
  const field =
    'w-full px-4 py-3 bg-indriya-secondary dark:bg-indriya-darkSecondary border border-indriya-border dark:border-indriya-darkBorder rounded-[12px] text-[14px] text-indriya-text dark:text-white outline-none transition-colors';
  const focus = (e) => (e.target.style.borderColor = AMBER);
  const blur = (e) => (e.target.style.borderColor = '');

  return (
    <div className="w-full max-w-[860px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-500" style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}>
      {/* Header */}
      <button onClick={() => navigate('/dashboard')} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-indriya-muted dark:text-indriya-darkMuted hover:text-indriya-text dark:hover:text-indriya-darkText transition-colors mb-5 group">
        <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" /> Back to dashboard
      </button>

      <div className="flex items-center gap-3 mb-8">
        <div className="w-11 h-11 rounded-[12px] flex items-center justify-center" style={{ backgroundColor: 'rgba(217,119,6,0.1)' }}>
          <GraduationCap size={22} style={{ color: AMBER }} />
        </div>
        <div>
          <h1 className="text-[24px] font-bold text-indriya-text dark:text-indriya-darkText tracking-[-0.02em]" style={{ fontFamily: "'DM Serif Display', serif", fontWeight: 400 }}>
            Create a course
          </h1>
          <p className="text-[13px] text-indriya-muted dark:text-indriya-darkMuted">Step 1 of 2 — course details. You'll add modules next.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* ── Basics ── */}
        <section className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] p-6 space-y-5">
          <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText">Basics</h2>
          <div>
            <label className={label}>Title *</label>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Clinical Optometry Masterclass" className={field} onFocus={focus} onBlur={blur} />
          </div>
          <div>
            <label className={label}>Description *</label>
            <textarea required rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="What this course covers…" className={`${field} resize-y`} onFocus={focus} onBlur={blur} />
          </div>
          <div>
            <label className={label}>Category</label>
            <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Contact Lenses" className={field} onFocus={focus} onBlur={blur} />
          </div>
          <div>
            <label className={label}>Thumbnail</label>
            <ImageUploader label="" folder="courses" onUploadSuccess={(url) => setThumbnail(url)} />
          </div>
        </section>

        {/* ── Instructor ── */}
        <section className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] p-6 space-y-5">
          <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText">Instructor</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label}>Name</label>
              <input value={teacherName} onChange={(e) => setTeacherName(e.target.value)} placeholder="Dr. Jane Doe" className={field} onFocus={focus} onBlur={blur} />
            </div>
            <div>
              <label className={label}>Photo</label>
              <ImageUploader label="" folder="courses" onUploadSuccess={(url) => setTeacherPhoto(url)} />
            </div>
          </div>
          <div>
            <label className={label}>Bio</label>
            <textarea rows={2} value={teacherBio} onChange={(e) => setTeacherBio(e.target.value)} placeholder="A short instructor bio…" className={`${field} resize-y`} onFocus={focus} onBlur={blur} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label}>LinkedIn URL</label>
              <input value={teacherLinkedin} onChange={(e) => setTeacherLinkedin(e.target.value)} placeholder="https://linkedin.com/in/…" className={field} onFocus={focus} onBlur={blur} />
            </div>
            <div>
              <label className={label}>Twitter URL</label>
              <input value={teacherTwitter} onChange={(e) => setTeacherTwitter(e.target.value)} placeholder="https://twitter.com/…" className={field} onFocus={focus} onBlur={blur} />
            </div>
          </div>
        </section>

        {/* ── Curriculum meta ── */}
        <section className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] p-6 space-y-5">
          <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText">Outcomes & resources</h2>
          <div>
            <label className={label}>Learning outcomes</label>
            <textarea rows={3} value={learningOutcomes} onChange={(e) => setLearningOutcomes(e.target.value)} placeholder="One per line (or comma-separated)" className={`${field} resize-y`} onFocus={focus} onBlur={blur} />
            <p className="text-[11px] text-indriya-muted dark:text-indriya-darkMuted mt-1.5">One per line — e.g. "Master scleral lens fitting".</p>
          </div>
          <div>
            <label className={label}>Prerequisites</label>
            <textarea rows={2} value={prerequisites} onChange={(e) => setPrerequisites(e.target.value)} placeholder="One per line (or comma-separated)" className={`${field} resize-y`} onFocus={focus} onBlur={blur} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={label}>Resources Drive link</label>
              <input value={resourcesDriveLink} onChange={(e) => setResourcesDriveLink(e.target.value)} placeholder="https://drive.google.com/…" className={field} onFocus={focus} onBlur={blur} />
            </div>
            <div>
              <label className={label}>Final quiz form URL</label>
              <input value={finalQuizFormUrl} onChange={(e) => setFinalQuizFormUrl(e.target.value)} placeholder="https://forms.gle/…" className={field} onFocus={focus} onBlur={blur} />
            </div>
          </div>
        </section>

        {/* ── Pricing ── */}
        <section className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] p-6 space-y-5">
          <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText">Pricing</h2>
          <label className="flex items-center gap-3 cursor-pointer">
            <input type="checkbox" checked={isFree} onChange={(e) => setIsFree(e.target.checked)} className="w-4 h-4 accent-[#d97706]" />
            <span className="text-[14px] font-semibold text-indriya-text dark:text-indriya-darkText">This is a free course</span>
          </label>

          {!isFree && (
            <div className="space-y-5 pt-2">
              <div className="flex items-start gap-3 p-3.5 rounded-[12px] text-[12px]" style={{ backgroundColor: 'rgba(217,119,6,0.08)', color: AMBER }}>
                <Info className="flex-shrink-0 mt-0.5" size={15} />
                <p>Paid courses require a price, a UPI QR image, and a UPI ID. Students pay manually and you verify each payment.</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className={label}>Price (₹) *</label>
                  <input type="number" min={1} value={price} onChange={(e) => setPrice(e.target.value)} placeholder="1999" className={field} onFocus={focus} onBlur={blur} />
                </div>
                <div>
                  <label className={label}>UPI ID *</label>
                  <input value={upiId} onChange={(e) => setUpiId(e.target.value)} placeholder="indriyax@ybl" className={field} onFocus={focus} onBlur={blur} />
                </div>
              </div>
              <div>
                <label className={label}>UPI contact number</label>
                <input value={upiNumber} onChange={(e) => setUpiNumber(e.target.value)} placeholder="9876543210 (optional)" className={field} onFocus={focus} onBlur={blur} />
              </div>
              <div>
                <label className={label}>UPI QR code *</label>
                <ImageUploader label="" folder="courses" onUploadSuccess={(url) => setQrCodeUrl(url)} />
              </div>
            </div>
          )}
        </section>

        {/* ── Visibility ── */}
        <section className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] p-6 space-y-4">
          <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText">Visibility</h2>
          <button type="button" onClick={() => setIsPublished(!isPublished)} className="w-full flex items-center justify-between p-3.5 rounded-[12px] border border-indriya-border dark:border-indriya-darkBorder">
            <span className="flex items-center gap-2.5 text-[14px] font-semibold text-indriya-text dark:text-indriya-darkText">
              {isPublished ? <Eye size={16} style={{ color: ACCENT }} /> : <EyeOff size={16} className="text-indriya-muted dark:text-indriya-darkMuted" />}
              {isPublished ? 'Published — visible in catalog' : 'Draft — hidden from catalog'}
            </span>
            <span className={`w-10 h-6 rounded-full transition-colors flex items-center px-0.5 ${isPublished ? 'justify-end' : 'justify-start'}`} style={{ backgroundColor: isPublished ? ACCENT : 'rgba(120,120,120,0.3)' }}>
              <span className="w-5 h-5 rounded-full bg-white" />
            </span>
          </button>
          <p className="text-[11px] text-indriya-muted dark:text-indriya-darkMuted">Tip: keep it a draft until you've added all modules and lectures.</p>
        </section>

        {/* Submit */}
        <div className="flex items-center gap-3">
          <button type="submit" disabled={isSaving} className="inline-flex items-center gap-2 px-6 py-3.5 text-white font-bold text-[14px] rounded-[14px] transition-all hover:-translate-y-0.5 disabled:opacity-60" style={{ backgroundColor: AMBER, boxShadow: '0 8px 24px rgba(217,119,6,0.25)' }}>
            {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {isSaving ? 'Creating…' : 'Create & add curriculum'}
          </button>
          <button type="button" onClick={() => navigate('/dashboard')} className="px-5 py-3.5 text-[14px] font-bold text-indriya-muted dark:text-indriya-darkMuted hover:text-indriya-text dark:hover:text-indriya-darkText transition-colors">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}