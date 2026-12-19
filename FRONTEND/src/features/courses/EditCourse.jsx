import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, Save, Plus, Trash2, Pencil, X, Check, ChevronDown,
  Loader2, PlayCircle, Layers, Clock, Eye, EyeOff, Info,
  GraduationCap,
} from 'lucide-react';
import { coursesService } from './coursesService';
import ImageUploader from '../uploads/ImageUploader';
import BrandLoader from '../../utils/BrandLoader';
import { getErrorMessage, getSuccessMessage } from '../../utils/apiMessage';

const AMBER = '#d97706';
const ACCENT = '#0C6E72';

const toList = (str) => str.split(/[\n,]/).map((s) => s.trim()).filter(Boolean);

/* Accept either an 11-char ID or a full YouTube URL → return the 11-char ID. */
function extractYouTubeId(input) {
  if (!input) return '';
  const trimmed = input.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(trimmed)) return trimmed; // already an ID
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    const [, section, pathId] = url.pathname.split('/');
    const host = url.hostname.toLowerCase();
    let id;
    if (host === 'youtu.be') {
      id = section;
    } else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'www.youtube-nocookie.com'].includes(host)) {
      if (section === 'watch') id = url.searchParams.get('v');
      if (['embed', 'v', 'shorts', 'live'].includes(section)) id = pathId;
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id || '') ? id : '';
  } catch {
    return '';
  }
}

const fmtDuration = (sec) => {
  if (!sec || sec < 0) return '';
  const h = Math.floor(sec / 3600), m = Math.round((sec % 3600) / 60);
  return h > 0 ? `${h}h ${String(m).padStart(2, '0')}m` : `${m}m`;
};

const fieldCls =
  'w-full px-3.5 py-2.5 bg-indriya-secondary dark:bg-indriya-darkSecondary border border-indriya-border dark:border-indriya-darkBorder rounded-[10px] text-[13px] text-indriya-text dark:text-white outline-none transition-colors';

/* ════════════════════════════════════════════
   LECTURE EDITOR ROW — add or edit a lecture
════════════════════════════════════════════ */
function LectureForm({ initial, onSave, onCancel, busy }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [videoInput, setVideoInput] = useState(initial?.youtubeVideoId || '');
  const [previewId, setPreviewId] = useState(null);
  const videoId = extractYouTubeId(videoInput);
  const [minutes, setMinutes] = useState(
    initial?.durationSeconds ? Math.round(initial.durationSeconds / 60) : ''
  );
  const [order, setOrder] = useState(initial?.order ?? '');
  const [resourcesDriveLink, setResources] = useState(initial?.resourcesDriveLink || '');

  const submit = () => {
    if (title.trim().length < 2) return toast.error('Lecture title is required (min 2 chars).');
    if (!videoId) {
      return toast.error('Enter a valid YouTube video ID or URL (11-char ID).');
    }
    const payload = { title: title.trim(), youtubeVideoId: videoId };
    if (minutes !== '' && Number(minutes) >= 0) payload.durationSeconds = Math.round(Number(minutes) * 60);
    if (order !== '') payload.order = Number(order);
    if (resourcesDriveLink.trim()) payload.resourcesDriveLink = resourcesDriveLink.trim();
    onSave(payload);
  };

  const focus = (e) => (e.target.style.borderColor = AMBER);
  const blur = (e) => (e.target.style.borderColor = '');

  return (
    <div className="p-4 rounded-[12px] border border-dashed space-y-3" style={{ borderColor: AMBER, backgroundColor: 'rgba(217,119,6,0.04)' }}>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Lecture title" className={fieldCls} onFocus={focus} onBlur={blur} />
      <input aria-label="YouTube link or video ID" value={videoInput} onChange={(e) => {
        setVideoInput(e.target.value);
        setPreviewId(null);
      }} placeholder="Paste a YouTube link or video ID" className={`${fieldCls} font-mono`} onFocus={focus} onBlur={blur} />
      <button type="button" disabled={!videoId} onClick={() => setPreviewId(previewId ? null : videoId)}
        className="text-[13px] font-bold text-indriya-text dark:text-white disabled:opacity-50">
        {previewId ? 'Hide playback preview' : 'Preview playback'}
      </button>
      {previewId && (
        <iframe
          className="aspect-video w-full rounded-[10px] bg-black"
          src={`https://www.youtube-nocookie.com/embed/${previewId}`}
          title="Lecture playback preview"
          allowFullScreen
        />
      )}
      <div className="grid grid-cols-2 gap-3">
        <input type="number" min={0} value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="Duration (min)" className={fieldCls} onFocus={focus} onBlur={blur} />
        <input type="number" min={0} value={order} onChange={(e) => setOrder(e.target.value)} placeholder="Order (0,1,2…)" className={fieldCls} onFocus={focus} onBlur={blur} />
      </div>
      <input value={resourcesDriveLink} onChange={(e) => setResources(e.target.value)} placeholder="Resources Drive link (optional)" className={fieldCls} onFocus={focus} onBlur={blur} />
      <div className="flex items-center gap-2">
        <button type="button" onClick={submit} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-bold text-white disabled:opacity-60" style={{ backgroundColor: AMBER }}>
          {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />} Save lecture
        </button>
        <button type="button" onClick={onCancel} className="px-3 py-2 rounded-full text-[12px] font-bold text-indriya-muted dark:text-indriya-darkMuted">Cancel</button>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════
   MODULE CARD — manages its lectures
════════════════════════════════════════════ */
function ModuleCard({ courseId, module, index, onChanged, onDeleted }) {
  const [open, setOpen] = useState(true);
  const [editingModule, setEditingModule] = useState(false);
  const [mTitle, setMTitle] = useState(module.title);
  const [mDesc, setMDesc] = useState(module.description || '');
  const [mOrder, setMOrder] = useState(module.order ?? index);
  const [mResources, setMResources] = useState(module.resourcesDriveLink || '');
  const [mQuiz, setMQuiz] = useState(module.quizFormUrl || '');
  const [busy, setBusy] = useState(false);

  const [addingLecture, setAddingLecture] = useState(false);
  const [editingLectureId, setEditingLectureId] = useState(null);
  const [lectureBusy, setLectureBusy] = useState(false);

  const focus = (e) => (e.target.style.borderColor = AMBER);
  const blur = (e) => (e.target.style.borderColor = '');

  const saveModule = async () => {
    if (mTitle.trim().length < 2) return toast.error('Module title is required (min 2 chars).');
    setBusy(true);
    const t = toast.loading('Saving module…');
    try {
      const payload = { title: mTitle.trim() };
      payload.description = mDesc.trim();
      if (mOrder !== '') payload.order = Number(mOrder);
      payload.resourcesDriveLink = mResources.trim();
      payload.quizFormUrl = mQuiz.trim();
      await coursesService.updateModule(courseId, module.id, payload);
      toast.success('Module updated.', { id: t });
      setEditingModule(false);
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update module.'), { id: t });
    } finally {
      setBusy(false);
    }
  };

  const deleteModule = async () => {
    if (!window.confirm(`Delete "${module.title}" and all its lectures? This cannot be undone.`)) return;
    setBusy(true);
    const t = toast.loading('Deleting module…');
    try {
      await coursesService.deleteModule(courseId, module.id);
      toast.success('Module deleted.', { id: t });
      onDeleted();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete module.'), { id: t });
      setBusy(false);
    }
  };

  const saveLecture = async (payload, lectureId) => {
    setLectureBusy(true);
    const t = toast.loading('Saving lecture…');
    try {
      if (lectureId) await coursesService.updateLecture(courseId, module.id, lectureId, payload);
      else await coursesService.createLecture(courseId, module.id, payload);
      toast.success('Lecture saved.', { id: t });
      setAddingLecture(false);
      setEditingLectureId(null);
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save lecture.'), { id: t });
    } finally {
      setLectureBusy(false);
    }
  };

  const deleteLecture = async (lectureId, lectureTitle) => {
    if (!window.confirm(`Delete lecture "${lectureTitle}"?`)) return;
    const t = toast.loading('Deleting lecture…');
    try {
      await coursesService.deleteLecture(courseId, module.id, lectureId);
      toast.success('Lecture deleted.', { id: t });
      onChanged();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not delete lecture.'), { id: t });
    }
  };

  return (
    <div className="rounded-[16px] border border-indriya-border dark:border-indriya-darkBorder overflow-hidden bg-indriya-card dark:bg-indriya-darkCard">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3.5 border-b border-indriya-border dark:border-indriya-darkBorder">
        <button onClick={() => setOpen(!open)} className="flex items-center gap-3 flex-1 min-w-0 text-left">
          <div className="w-8 h-8 rounded-[8px] flex items-center justify-center flex-shrink-0 text-[12px] font-black" style={{ backgroundColor: 'rgba(217,119,6,0.1)', color: AMBER }}>{index + 1}</div>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText truncate">{module.title}</p>
            <p className="text-[11px] text-indriya-muted dark:text-indriya-darkMuted">{module.lectures?.length || 0} lectures</p>
          </div>
          <ChevronDown size={16} className={`flex-shrink-0 text-indriya-muted dark:text-indriya-darkMuted transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
        <button onClick={() => setEditingModule(!editingModule)} disabled={busy} className="p-2 rounded-lg hover:bg-indriya-secondary dark:hover:bg-indriya-darkSecondary transition-colors" title="Edit module">
          <Pencil size={14} style={{ color: AMBER }} />
        </button>
        <button onClick={deleteModule} disabled={busy} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors" title="Delete module">
          <Trash2 size={14} className="text-red-500" />
        </button>
      </div>

      {/* Edit module form */}
      {editingModule && (
        <div className="p-4 border-b border-indriya-border dark:border-indriya-darkBorder space-y-3" style={{ backgroundColor: 'rgba(217,119,6,0.03)' }}>
          <input value={mTitle} onChange={(e) => setMTitle(e.target.value)} placeholder="Module title" className={fieldCls} onFocus={focus} onBlur={blur} />
          <textarea rows={2} value={mDesc} onChange={(e) => setMDesc(e.target.value)} placeholder="Module description (optional)" className={`${fieldCls} resize-y`} onFocus={focus} onBlur={blur} />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" min={0} value={mOrder} onChange={(e) => setMOrder(e.target.value)} placeholder="Order" className={fieldCls} onFocus={focus} onBlur={blur} />
            <input value={mQuiz} onChange={(e) => setMQuiz(e.target.value)} placeholder="Quiz form URL" className={fieldCls} onFocus={focus} onBlur={blur} />
          </div>
          <input value={mResources} onChange={(e) => setMResources(e.target.value)} placeholder="Resources Drive link (optional)" className={fieldCls} onFocus={focus} onBlur={blur} />
          <div className="flex items-center gap-2">
            <button onClick={saveModule} disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[12px] font-bold text-white disabled:opacity-60" style={{ backgroundColor: AMBER }}>
              {busy ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />} Save
            </button>
            <button onClick={() => setEditingModule(false)} className="px-3 py-2 rounded-full text-[12px] font-bold text-indriya-muted dark:text-indriya-darkMuted">Cancel</button>
          </div>
        </div>
      )}

      {/* Lectures */}
      {open && (
        <div className="p-4 space-y-2">
          {(module.lectures || []).map((lec) => (
            editingLectureId === lec.id ? (
              <LectureForm key={lec.id} initial={lec} busy={lectureBusy}
                onSave={(payload) => saveLecture(payload, lec.id)}
                onCancel={() => setEditingLectureId(null)} />
            ) : (
              <div key={lec.id} className="flex items-center gap-3 px-3 py-2.5 rounded-[10px] border border-indriya-border dark:border-indriya-darkBorder">
                <PlayCircle size={16} style={{ color: ACCENT }} className="flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-semibold text-indriya-text dark:text-indriya-darkText truncate">{lec.title}</p>
                  {lec.durationSeconds > 0 && (
                    <p className="text-[11px] text-indriya-muted dark:text-indriya-darkMuted flex items-center gap-1"><Clock size={10} /> {fmtDuration(lec.durationSeconds)}</p>
                  )}
                </div>
                <button onClick={() => { setEditingLectureId(lec.id); setAddingLecture(false); }} className="p-1.5 rounded-lg hover:bg-indriya-secondary dark:hover:bg-indriya-darkSecondary" title="Edit"><Pencil size={13} style={{ color: AMBER }} /></button>
                <button onClick={() => deleteLecture(lec.id, lec.title)} className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/20" title="Delete"><Trash2 size={13} className="text-red-500" /></button>
              </div>
            )
          ))}

          {/* Add lecture */}
          {addingLecture ? (
            <LectureForm busy={lectureBusy} onSave={(payload) => saveLecture(payload)} onCancel={() => setAddingLecture(false)} />
          ) : (
            <button onClick={() => { setAddingLecture(true); setEditingLectureId(null); }} className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-[10px] border border-dashed border-indriya-border dark:border-indriya-darkBorder text-[12px] font-bold text-indriya-muted dark:text-indriya-darkMuted hover:border-[#d97706] transition-colors">
              <Plus size={13} /> Add lecture
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════
   EDIT COURSE — details + curriculum builder
════════════════════════════════════════════ */
export default function EditCourse() {
  const { slug } = useParams();
  const navigate = useNavigate();

  const [course, setCourse] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [addingModule, setAddingModule] = useState(false);
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [moduleBusy, setModuleBusy] = useState(false);

  // Course detail fields (loaded)
  const [form, setForm] = useState(null);

  const load = async () => {
    try {
      const data = await coursesService.getCourseForAdmin(slug);
      setCourse(data);
      setForm({
        title: data.title || '',
        description: data.description || '',
        thumbnail: data.thumbnail || '',
        category: data.category || '',
        teacherName: data.teacherName || '',
        teacherBio: data.teacherBio || '',
        learningOutcomes: (data.learningOutcomes || []).join('\n'),
        trailer: data.trailerYoutubeVideoId || '',
        prerequisites: (data.prerequisites || []).join('\n'),
        resourcesDriveLink: data.resourcesDriveLink || '',
        finalQuizFormUrl: data.finalQuizFormUrl || '',
        isFree: !!data.isFree,
        price: data.price || '',
        isPublished: !!data.isPublished,
        isActive: data.isActive !== false,
      });
    } catch (error) {
      toast.error(getErrorMessage(error, 'Course not found.'));
      navigate('/dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setIsLoading(true);
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const saveCourse = async () => {
    if (form.title.trim().length < 3) return toast.error('Title must be at least 3 characters.');
    if (form.description.trim().length < 10) return toast.error('Description must be at least 10 characters.');
    if (!form.isFree) {
      if (!Number(form.price) || Number(form.price) <= 0) return toast.error('A paid course needs a price greater than 0.');
    }

    const trailerVideoId = extractYouTubeId(form.trailer);
    if (form.trailer.trim() && !trailerVideoId) return toast.error('Enter a valid YouTube trailer link or video ID.');

    const payload = {
      title: form.title.trim(),
      trailerYoutubeVideoId: trailerVideoId || null,
      description: form.description.trim(),
      thumbnail: form.thumbnail || undefined,
      category: form.category.trim() || undefined,
      teacherName: form.teacherName.trim() || undefined,
      teacherBio: form.teacherBio.trim() || undefined,
      learningOutcomes: toList(form.learningOutcomes),
      prerequisites: toList(form.prerequisites),
      resourcesDriveLink: form.resourcesDriveLink.trim() || undefined,
      finalQuizFormUrl: form.finalQuizFormUrl.trim() || undefined,
      isFree: form.isFree,
      isPublished: form.isPublished,
      isActive: form.isActive,
    };
    if (!form.isFree) {
      payload.price = Number(form.price);
    }

    setIsSaving(true);
    const t = toast.loading('Saving course…');
    try {
      await coursesService.updateCourse(course.id, payload);
      toast.success('Course saved.', { id: t });
      load();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save course.'), { id: t });
    } finally {
      setIsSaving(false);
    }
  };

  const addModule = async () => {
    if (newModuleTitle.trim().length < 2) return toast.error('Module title is required (min 2 chars).');
    setModuleBusy(true);
    const t = toast.loading('Adding module…');
    try {
      await coursesService.createModule(course.id, {
        title: newModuleTitle.trim(),
        order: course.modules?.length || 0,
      });
      toast.success('Module added.', { id: t });
      setNewModuleTitle('');
      setAddingModule(false);
      load();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not add module.'), { id: t });
    } finally {
      setModuleBusy(false);
    }
  };

  if (isLoading || !form) return <BrandLoader label="Loading course…" />;

  const label = 'block text-[11px] font-black uppercase tracking-[0.1em] text-indriya-muted dark:text-indriya-darkMuted mb-2';
  const field =
    'w-full px-4 py-3 bg-indriya-secondary dark:bg-indriya-darkSecondary border border-indriya-border dark:border-indriya-darkBorder rounded-[12px] text-[14px] text-indriya-text dark:text-white outline-none transition-colors';
  const focus = (e) => (e.target.style.borderColor = AMBER);
  const blur = (e) => (e.target.style.borderColor = '');

  return (
    <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-8 py-8 animate-in fade-in duration-500" style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}>
      {/* Header */}
      <button onClick={() => navigate('/dashboard')} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-indriya-muted dark:text-indriya-darkMuted hover:text-indriya-text dark:hover:text-indriya-darkText transition-colors mb-5 group">
        <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" /> Back to dashboard
      </button>

      <div className="flex items-center justify-between gap-4 mb-8 flex-wrap">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-[12px] flex items-center justify-center" style={{ backgroundColor: 'rgba(217,119,6,0.1)' }}>
            <GraduationCap size={22} style={{ color: AMBER }} />
          </div>
          <div>
            <h1 className="text-[22px] font-bold text-indriya-text dark:text-indriya-darkText tracking-[-0.02em]" style={{ fontFamily: "'DM Serif Display', serif", fontWeight: 400 }}>Edit course</h1>
            <p className="text-[13px] text-indriya-muted dark:text-indriya-darkMuted">{course.title}</p>
          </div>
        </div>
        {course.slug && (
          <button onClick={() => navigate(`/courses/${course.slug}`)} className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3.5 py-2 rounded-full border border-indriya-border dark:border-indriya-darkBorder hover:border-[#0C6E72] transition-colors" style={{ color: ACCENT }}>
            <Eye size={13} /> Preview
          </button>
        )}
      </div>

      {/* ── DETAILS ── */}
      <section className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] p-6 space-y-5 mb-6">
        <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText">Course details</h2>
        <div>
          <label className={label}>Title *</label>
          <input value={form.title} onChange={(e) => set('title', e.target.value)} className={field} onFocus={focus} onBlur={blur} />
        </div>
        <div>
          <label className={label}>Description *</label>
          <textarea rows={4} value={form.description} onChange={(e) => set('description', e.target.value)} className={`${field} resize-y`} onFocus={focus} onBlur={blur} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={label}>Category</label>
            <input value={form.category} onChange={(e) => set('category', e.target.value)} className={field} onFocus={focus} onBlur={blur} />
          </div>
          <div>
            <label className={label}>Instructor name</label>
            <input value={form.teacherName} onChange={(e) => set('teacherName', e.target.value)} className={field} onFocus={focus} onBlur={blur} />
          </div>
        </div>
        <div>
          <label className={label}>Instructor bio</label>
          <textarea rows={2} value={form.teacherBio} onChange={(e) => set('teacherBio', e.target.value)} className={`${field} resize-y`} onFocus={focus} onBlur={blur} />
        </div>

        {/* Current thumbnail + replace */}
        <div>
          <label className={label}>Thumbnail</label>
          {form.thumbnail && (
            <img src={form.thumbnail} alt="Current thumbnail" className="w-full h-40 object-cover rounded-[12px] mb-3 border border-indriya-border dark:border-indriya-darkBorder" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          )}
          <ImageUploader label={form.thumbnail ? 'Replace thumbnail' : 'Upload thumbnail'} folder="courses" onUploadSuccess={(url) => set('thumbnail', url)} existingImage={form.thumbnail} />
        </div>

        <div>
          <label className={label}>Learning outcomes (one per line)</label>
          <textarea rows={3} value={form.learningOutcomes} onChange={(e) => set('learningOutcomes', e.target.value)} className={`${field} resize-y`} onFocus={focus} onBlur={blur} />
        </div>
        <label className="block space-y-2">
          <span className="block text-sm font-bold text-indriya-text dark:text-white">Public course trailer (optional)</span>
          <input value={form.trailer} onChange={(e) => set('trailer', e.target.value)}
            placeholder="YouTube trailer link or video ID" className={field} />
          <span className="block text-xs text-indriya-muted dark:text-indriya-darkMuted">
            Anyone can watch this on the published course page. Use a separate trailer video, not a paid lecture.
          </span>
        </label>
        <div>
          <label className={label}>Prerequisites (one per line)</label>
          <textarea rows={2} value={form.prerequisites} onChange={(e) => set('prerequisites', e.target.value)} className={`${field} resize-y`} onFocus={focus} onBlur={blur} />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={label}>Resources Drive link</label>
            <input value={form.resourcesDriveLink} onChange={(e) => set('resourcesDriveLink', e.target.value)} className={field} onFocus={focus} onBlur={blur} />
          </div>
          <div>
            <label className={label}>Final quiz form URL</label>
            <input value={form.finalQuizFormUrl} onChange={(e) => set('finalQuizFormUrl', e.target.value)} className={field} onFocus={focus} onBlur={blur} />
          </div>
        </div>
      </section>

      {/* ── PRICING ── */}
      <section className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] p-6 space-y-5 mb-6">
        <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText">Pricing</h2>
        <label className="flex items-center gap-3 cursor-pointer">
          <input type="checkbox" checked={form.isFree} onChange={(e) => set('isFree', e.target.checked)} className="w-4 h-4 accent-[#d97706]" />
          <span className="text-[14px] font-semibold text-indriya-text dark:text-indriya-darkText">This is a free course</span>
        </label>
        {!form.isFree && (
          <div className="space-y-5 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={label}>Price (₹) *</label>
                <input type="number" min={1} value={form.price} onChange={(e) => set('price', e.target.value)} className={field} onFocus={focus} onBlur={blur} />
              </div>
            </div>
          </div>
        )}
      </section>

      {/* ── VISIBILITY ── */}
      <section className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[20px] p-6 space-y-4 mb-6">
        <h2 className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText">Visibility</h2>
        <button type="button" onClick={() => set('isPublished', !form.isPublished)} className="w-full flex items-center justify-between p-3.5 rounded-[12px] border border-indriya-border dark:border-indriya-darkBorder">
          <span className="flex items-center gap-2.5 text-[14px] font-semibold text-indriya-text dark:text-indriya-darkText">
            {form.isPublished ? <Eye size={16} style={{ color: ACCENT }} /> : <EyeOff size={16} className="text-indriya-muted dark:text-indriya-darkMuted" />}
            {form.isPublished ? 'Published — visible in catalog' : 'Draft — hidden from catalog'}
          </span>
          <span className={`w-10 h-6 rounded-full transition-colors flex items-center px-0.5 ${form.isPublished ? 'justify-end' : 'justify-start'}`} style={{ backgroundColor: form.isPublished ? ACCENT : 'rgba(120,120,120,0.3)' }}>
            <span className="w-5 h-5 rounded-full bg-white" />
          </span>
        </button>
        <button type="button" onClick={() => set('isActive', !form.isActive)} className="w-full flex items-center justify-between p-3.5 rounded-[12px] border border-indriya-border dark:border-indriya-darkBorder">
          <span className="text-[14px] font-semibold text-indriya-text dark:text-indriya-darkText">{form.isActive ? 'Active' : 'Inactive (hidden from catalog)'}</span>
          <span className={`w-10 h-6 rounded-full transition-colors flex items-center px-0.5 ${form.isActive ? 'justify-end' : 'justify-start'}`} style={{ backgroundColor: form.isActive ? ACCENT : 'rgba(120,120,120,0.3)' }}>
            <span className="w-5 h-5 rounded-full bg-white" />
          </span>
        </button>
      </section>

      {/* Save course button */}
      <div className="flex items-center gap-3 mb-10">
        <button onClick={saveCourse} disabled={isSaving} className="inline-flex items-center gap-2 px-6 py-3.5 text-white font-bold text-[14px] rounded-[14px] transition-all hover:-translate-y-0.5 disabled:opacity-60" style={{ backgroundColor: AMBER, boxShadow: '0 8px 24px rgba(217,119,6,0.25)' }}>
          {isSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {isSaving ? 'Saving…' : 'Save course details'}
        </button>
      </div>

      {/* ── CURRICULUM BUILDER ── */}
      <section>
        <div className="flex items-center gap-3 mb-5">
          <Layers size={20} style={{ color: AMBER }} />
          <h2 className="text-[18px] font-bold text-indriya-text dark:text-indriya-darkText tracking-[-0.01em]" style={{ fontFamily: "'DM Serif Display', serif", fontWeight: 400 }}>Curriculum</h2>
          <span className="text-[12px] text-indriya-muted dark:text-indriya-darkMuted">{course.modules?.length || 0} modules</span>
        </div>

        {/* Video security reminder */}
        <div className="flex items-start gap-3 p-3.5 rounded-[12px] text-[12px] mb-5" style={{ backgroundColor: 'rgba(12,110,114,0.06)', color: ACCENT }}>
          <Info className="flex-shrink-0 mt-0.5" size={15} />
          <p>For lectures, paste a YouTube <strong>video ID or URL</strong> — we store only the 11-character ID. Videos are gated: only enrolled students can play them, with their identity watermarked over the player.</p>
        </div>

        <div className="space-y-3 mb-4">
          {(course.modules || []).map((mod, i) => (
            <ModuleCard key={mod.id} courseId={course.id} module={mod} index={i} onChanged={load} onDeleted={load} />
          ))}
        </div>

        {/* Add module */}
        {addingModule ? (
          <div className="p-4 rounded-[16px] border border-dashed flex items-center gap-3" style={{ borderColor: AMBER, backgroundColor: 'rgba(217,119,6,0.04)' }}>
            <input autoFocus value={newModuleTitle} onChange={(e) => setNewModuleTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addModule()} placeholder="Module title (e.g. Module 1: Foundations)" className={field} onFocus={focus} onBlur={blur} />
            <button onClick={addModule} disabled={moduleBusy} className="inline-flex items-center gap-1.5 px-4 py-3 rounded-[12px] text-[13px] font-bold text-white disabled:opacity-60 flex-shrink-0" style={{ backgroundColor: AMBER }}>
              {moduleBusy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Add
            </button>
            <button onClick={() => { setAddingModule(false); setNewModuleTitle(''); }} className="p-3 text-indriya-muted dark:text-indriya-darkMuted flex-shrink-0"><X size={16} /></button>
          </div>
        ) : (
          <button onClick={() => setAddingModule(true)} className="w-full inline-flex items-center justify-center gap-2 py-4 rounded-[16px] border border-dashed border-indriya-border dark:border-indriya-darkBorder text-[14px] font-bold text-indriya-muted dark:text-indriya-darkMuted hover:border-[#d97706] transition-colors">
            <Plus size={16} /> Add module
          </button>
        )}
      </section>
    </div>
  );
}
