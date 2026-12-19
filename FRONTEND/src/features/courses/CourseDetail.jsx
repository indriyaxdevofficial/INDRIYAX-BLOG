import { useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ArrowLeft, IndianRupee, Lock, PlayCircle, CheckCircle, Circle,
  Clock, Award, FileText, ExternalLink, ListChecks, ShieldCheck, Layers,
  ChevronDown, Loader2,
} from 'lucide-react';
import { coursesService } from './coursesService';
import PaymentForm from '../payments/PaymentForm';
import FreeEnrollForm from '../enrollments/FreeEnrollForm';
import LecturePlayer from './LecturePlayer';
import { useAuth } from '../auth/AuthContext';
import BrandLoader from '../../utils/BrandLoader';
import { getErrorMessage } from '../../utils/apiMessage';

const ACCENT = '#0C6E72';
const FALLBACK_IMG = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&q=80&w=1200';

function readCompletedLessons(key) {
  if (!key) return [];
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

/* Format seconds → "12m" / "1h 05m" */
function fmtDuration(sec) {
  if (!sec || sec < 0) return '';
  const h = Math.floor(sec / 3600);
  const m = Math.round((sec % 3600) / 60);
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}m`;
}

export default function CourseDetail() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [course, setCourse] = useState(null);
  const [progress, setProgress] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeLectureId, setActiveLectureId] = useState(null);
  const [openTrailerId, setOpenTrailerId] = useState(null);
  const [openModules, setOpenModules] = useState({}); // moduleId -> bool
  const [busyModule, setBusyModule] = useState(null);

  const loadCourse = async () => {
    setIsLoading(true);
    try {
      const data = await coursesService.getCourseBySlug(slug);
      setCourse(data);
      // Open the first module by default
      if (data?.modules?.length) {
        setOpenModules({ [data.modules[0].id]: true });
      }
      // If enrolled, pull progress
      if (data?.isEnrolled) {
        try {
          const p = await coursesService.getProgress(data.id);
          setProgress(p);
        } catch {
          setProgress(null);
        }
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Course not found.'));
      navigate('/courses');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadCourse();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, user]);

  const toggleModule = (id) =>
    setOpenModules((prev) => ({ ...prev, [id]: !prev[id] }));

  const completedSet = new Set(
    (progress?.modules || []).filter((m) => m.completed).map((m) => m.moduleId)
  );

  const handleToggleComplete = async (moduleId, currentlyComplete) => {
    setBusyModule(moduleId);
    try {
      const fresh = currentlyComplete
        ? await coursesService.unmarkModuleComplete(course.id, moduleId)
        : await coursesService.markModuleComplete(course.id, moduleId);
      setProgress(fresh);
      if (!currentlyComplete && fresh?.certificateUnlocked) {
        toast.success('🎉 Course complete! Your certificate will appear once issued.');
        // Re-fetch course so certificateUrl / certificateAvailable refresh
        loadCourse();
      }
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not update progress.'));
    } finally {
      setBusyModule(null);
    }
  };

  const resumeKey = user?.id && course?.id ? `course-resume:${user.id}:${course.id}` : null;
  const checklistKey = resumeKey ? `${resumeKey}:completed-lessons` : null;
  const savedLessons = useMemo(() => readCompletedLessons(checklistKey), [checklistKey]);
  const [checklist, setChecklist] = useState(null);
  const completedLessons = new Set(checklist?.key === checklistKey ? checklist.ids : savedLessons);

  const toggleLessonComplete = (lectureId) => {
    if (!course?.isEnrolled || !checklistKey) return;
    const nextCompleted = new Set(completedLessons);
    if (nextCompleted.has(lectureId)) nextCompleted.delete(lectureId);
    else nextCompleted.add(lectureId);
    const ids = [...nextCompleted];
    setChecklist({ key: checklistKey, ids });
    try {
      localStorage.setItem(checklistKey, JSON.stringify(ids));
    } catch {
      toast.error('Lesson checklist could not be saved on this device.');
    }
  };

  const handleLectureClick = (lectureId) => {
    if (!course?.isEnrolled) {
      if (!user) return navigate('/login');
      return; // not enrolled → lectures aren't playable
    }
    setActiveLectureId(lectureId);
    const lectureModule = course.modules?.find((module) => module.lectures?.some((lecture) => lecture.id === lectureId));
    if (lectureModule) setOpenModules((prev) => ({ ...prev, [lectureModule.id]: true }));
    try {
      if (resumeKey) localStorage.setItem(resumeKey, lectureId);
    } catch {
      // Playback still works when browser storage is unavailable.
    }
    // Scroll player into view on mobile
    setTimeout(() => {
      document.getElementById('course-player')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  if (isLoading) return <BrandLoader label="Loading course…" />;
  if (!course) return null;

  const enrolled = !!course.isEnrolled;
  const availableForEnrollment = course.isPublished && course.isActive;
  const lectures = (course.modules || []).flatMap((module) => module.lectures || []);
  const totalLectures = lectures.length;
  const activeIndex = lectures.findIndex((lecture) => lecture.id === activeLectureId);
  const nextLecture = activeIndex >= 0 ? lectures[activeIndex + 1] : null;
  const resumeLearning = () => {
    let savedId;
    try {
      if (resumeKey) savedId = localStorage.getItem(resumeKey);
    } catch {
      // Fall back to the syllabus when browser storage is unavailable.
    }
    const firstIncomplete = course.modules?.find((module) =>
      !completedSet.has(module.id) && module.lectures?.length
    );
    const lecture = lectures.find(({ id }) => id === savedId && !completedLessons.has(id))
      || firstIncomplete?.lectures.find(({ id }) => !completedLessons.has(id))
      || lectures.find(({ id }) => !completedLessons.has(id))
      || lectures[0];
    if (lecture) handleLectureClick(lecture.id);
  };

  return (
    <div className="w-full animate-in fade-in duration-500" style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}>
      {/* ════════ HERO ════════ */}
      <div className="relative w-full h-[40vh] min-h-[300px] max-h-[460px] overflow-hidden">
        <img src={course.thumbnail || FALLBACK_IMG} alt={course.title} className="w-full h-full object-cover" />
        <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(5,12,14,0.94) 0%, rgba(5,12,14,0.5) 45%, rgba(5,12,14,0.3) 100%)' }} />

        <div className="absolute top-5 left-0 right-0">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
            <button
              onClick={() => navigate('/courses')}
              className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/80 hover:text-white transition-colors bg-black/20 backdrop-blur-sm px-3.5 py-2 rounded-full group"
            >
              <ArrowLeft size={14} className="group-hover:-translate-x-0.5 transition-transform" /> All Courses
            </button>
          </div>
        </div>

        <div className="absolute bottom-0 left-0 right-0 pb-8">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-2 mb-4 flex-wrap">
              {course.category && (
                <span className="text-[10px] font-black tracking-[0.12em] uppercase px-3 py-1.5 rounded-full text-white" style={{ backgroundColor: ACCENT }}>
                  {course.category}
                </span>
              )}
              {course.isFree ? (
                <span className="text-[10px] font-black tracking-[0.12em] uppercase px-3 py-1.5 rounded-full" style={{ backgroundColor: 'rgba(16,185,129,0.9)', color: '#fff' }}>
                  Free Course
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-[12px] font-bold px-3 py-1.5 rounded-full bg-white/15 backdrop-blur-sm text-white">
                  <IndianRupee size={13} />{course.price}
                </span>
              )}
              {enrolled && (
                <span className="inline-flex items-center gap-1 text-[10px] font-black tracking-[0.12em] uppercase px-3 py-1.5 rounded-full" style={{ backgroundColor: 'rgba(16,185,129,0.9)', color: '#fff' }}>
                  <CheckCircle size={12} /> Enrolled
                </span>
              )}
              {course.enrollmentStatus === 'PENDING' && (
                <span className="text-[10px] font-black tracking-[0.12em] uppercase px-3 py-1.5 rounded-full bg-amber-500 text-white">Enrollment pending</span>
              )}
              {!availableForEnrollment && (
                <span className="text-[10px] font-black tracking-[0.12em] uppercase px-3 py-1.5 rounded-full bg-amber-500 text-white">
                  {!course.isPublished ? 'Draft' : 'Inactive'}
                </span>
              )}
            </div>
            <h1
              className="text-white tracking-[-0.02em] leading-[1.08] max-w-[820px]"
              style={{ fontFamily: "'DM Serif Display', 'Georgia', serif", fontSize: 'clamp(28px, 4.5vw, 52px)', fontWeight: 400 }}
            >
              {course.title}
            </h1>
          </div>
        </div>
      </div>

      {/* ════════ BODY ════════ */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 lg:gap-12">

          {/* ── Left column ── */}
          <div className="lg:col-span-2 space-y-10">

            {/* Active player (enrolled only) */}
            {enrolled && activeLectureId && (
              <div id="course-player">
                <LecturePlayer key={activeLectureId} lectureId={activeLectureId} onClose={() => setActiveLectureId(null)} />
                {checklistKey && activeIndex >= 0 && (
                  <button type="button" onClick={() => toggleLessonComplete(activeLectureId)}
                    aria-pressed={completedLessons.has(activeLectureId)}
                    className="mr-2 mt-3 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold dark:text-white">
                    <CheckCircle size={16} />
                    {completedLessons.has(activeLectureId) ? 'Undo lesson completion' : 'Mark lesson complete'}
                  </button>
                )}
                {nextLecture && (
                  <button type="button" onClick={() => handleLectureClick(nextLecture.id)}
                    className="mt-3 inline-flex items-center gap-2 rounded-full border px-4 py-2 text-left text-sm font-semibold dark:text-white">
                    <PlayCircle size={16} className="shrink-0" /> Next lesson: {nextLecture.title}
                  </button>
                )}
              </div>
            )}

            {/* Description */}
            <div>
              <h2 className="text-indriya-text dark:text-indriya-darkText tracking-[-0.02em] mb-4" style={{ fontFamily: "'DM Serif Display', serif", fontSize: 'clamp(22px, 2.5vw, 28px)', fontWeight: 400 }}>
                About this course
              </h2>
              <div className="text-[15px] text-indriya-muted dark:text-indriya-darkMuted leading-[1.85] whitespace-pre-wrap">
                {course.description}
              </div>
            </div>

            {course.trailerYoutubeVideoId && (
              <section aria-label="Course trailer">
                <button type="button"
                  aria-expanded={openTrailerId === course.id}
                  onClick={() => setOpenTrailerId(openTrailerId === course.id ? null : course.id)}
                  className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold text-indriya-text dark:text-white">
                  <PlayCircle size={18} />
                  {openTrailerId === course.id ? 'Hide course trailer' : 'Watch course trailer'}
                </button>
                {openTrailerId === course.id && (
                  <iframe
                    src={`https://www.youtube-nocookie.com/embed/${course.trailerYoutubeVideoId}`}
                    title={`${course.title} trailer`}
                    className="mt-3 aspect-video w-full rounded-[18px] bg-black"
                    allowFullScreen
                  />
                )}
              </section>
            )}

            {/* Learning outcomes */}
            {course.learningOutcomes?.length > 0 && (
              <div>
                <h3 className="text-[16px] font-bold text-indriya-text dark:text-indriya-darkText mb-4 flex items-center gap-2">
                  <ListChecks size={18} style={{ color: ACCENT }} /> What you'll learn
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {course.learningOutcomes.map((o, i) => (
                    <div key={i} className="flex items-start gap-2.5 text-[14px] text-indriya-text dark:text-indriya-darkText">
                      <CheckCircle size={16} className="flex-shrink-0 mt-0.5" style={{ color: '#059669' }} />
                      <span className="leading-snug">{o}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Prerequisites */}
            {course.prerequisites?.length > 0 && (
              <div>
                <h3 className="text-[16px] font-bold text-indriya-text dark:text-indriya-darkText mb-4">Prerequisites</h3>
                <ul className="space-y-2">
                  {course.prerequisites.map((p, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-[14px] text-indriya-muted dark:text-indriya-darkMuted">
                      <Circle size={7} className="flex-shrink-0 mt-1.5 fill-current" style={{ color: ACCENT }} />
                      <span className="leading-snug">{p}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* ── SYLLABUS ── */}
            <div>
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <h3 className="text-[16px] font-bold text-indriya-text dark:text-indriya-darkText flex items-center gap-2">
                  <Layers size={18} style={{ color: ACCENT }} /> Course content
                </h3>
                <p className="text-[12px] text-indriya-muted dark:text-indriya-darkMuted">
                  {course.modules?.length || 0} modules · {totalLectures} lectures
                </p>
              </div>

              <div className="space-y-3">
                {(course.modules || []).map((mod, mi) => {
                  const isOpen = !!openModules[mod.id];
                  const isComplete = completedSet.has(mod.id);
                  return (
                    <div key={mod.id} className="rounded-[16px] border border-indriya-border dark:border-indriya-darkBorder overflow-hidden bg-indriya-card dark:bg-indriya-darkCard">
                      {/* Module header */}
                      <button
                        onClick={() => toggleModule(mod.id)}
                        className="w-full flex items-center gap-3 px-4 py-4 text-left hover:bg-[rgba(12,110,114,0.02)] dark:hover:bg-[rgba(12,110,114,0.04)] transition-colors"
                      >
                        <div className="w-8 h-8 rounded-[8px] flex items-center justify-center flex-shrink-0 text-[12px] font-black" style={{ backgroundColor: 'rgba(12,110,114,0.08)', color: ACCENT }}>
                          {mi + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-[14px] font-bold text-indriya-text dark:text-indriya-darkText leading-snug">{mod.title}</p>
                          <p className="text-[11px] text-indriya-muted dark:text-indriya-darkMuted">{mod.lectures?.length || 0} lectures</p>
                        </div>
                        {enrolled && isComplete && (
                          <CheckCircle size={18} className="flex-shrink-0" style={{ color: '#059669' }} />
                        )}
                        <ChevronDown size={16} className={`flex-shrink-0 text-indriya-muted dark:text-indriya-darkMuted transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                      </button>

                      {/* Module body */}
                      {isOpen && (
                        <div className="border-t border-indriya-border dark:border-indriya-darkBorder">
                          {/* Lectures */}
                          {(mod.lectures || []).map((lec) => {
                            const isActive = activeLectureId === lec.id;
                            return (
                              <button
                                key={lec.id}
                                onClick={() => handleLectureClick(lec.id)}
                                className="w-full flex items-center gap-3 px-4 py-3 text-left border-b border-indriya-border dark:border-indriya-darkBorder last:border-b-0 transition-colors hover:bg-[rgba(12,110,114,0.03)]"
                                style={isActive ? { backgroundColor: 'rgba(12,110,114,0.06)' } : {}}
                              >
                                {enrolled && completedLessons.has(lec.id) ? (
                                  <CheckCircle size={16} aria-label="Lesson complete" className="flex-shrink-0 text-emerald-600" />
                                ) : enrolled ? (
                                  <PlayCircle size={16} className="flex-shrink-0" style={{ color: isActive ? ACCENT : undefined }} />
                                ) : (
                                  <Lock size={14} className="flex-shrink-0 text-indriya-muted dark:text-indriya-darkMuted" />
                                )}
                                <span className={`flex-1 text-[13px] leading-snug ${isActive ? 'font-bold' : 'font-medium'} text-indriya-text dark:text-indriya-darkText`}>
                                  {lec.title}
                                </span>
                                {lec.durationSeconds > 0 && (
                                  <span className="text-[11px] text-indriya-muted dark:text-indriya-darkMuted flex items-center gap-1 flex-shrink-0">
                                    <Clock size={11} /> {fmtDuration(lec.durationSeconds)}
                                  </span>
                                )}
                              </button>
                            );
                          })}

                          {/* Module footer: resources, quiz, mark-complete (enrolled) */}
                          {enrolled && (
                            <div className="flex items-center flex-wrap gap-2 px-4 py-3 bg-indriya-secondary/40 dark:bg-indriya-darkSecondary/40 border-t border-indriya-border dark:border-indriya-darkBorder">
                              {mod.resourcesDriveLink && (
                                <a href={mod.resourcesDriveLink} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 rounded-full border border-indriya-border dark:border-indriya-darkBorder hover:border-[#0C6E72] transition-colors" style={{ color: ACCENT }}>
                                  <FileText size={12} /> Resources
                                </a>
                              )}
                              {mod.quizFormUrl && (
                                <a href={mod.quizFormUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 rounded-full border border-indriya-border dark:border-indriya-darkBorder hover:border-[#0C6E72] transition-colors" style={{ color: ACCENT }}>
                                  <ExternalLink size={12} /> Module Quiz
                                </a>
                              )}
                              <button
                                onClick={() => handleToggleComplete(mod.id, isComplete)}
                                disabled={busyModule === mod.id}
                                className="inline-flex items-center gap-1.5 text-[12px] font-bold px-3 py-1.5 rounded-full transition-all disabled:opacity-60 ml-auto"
                                style={isComplete
                                  ? { backgroundColor: 'rgba(16,185,129,0.12)', color: '#059669' }
                                  : { backgroundColor: ACCENT, color: '#fff' }}
                              >
                                {busyModule === mod.id ? <Loader2 size={12} className="animate-spin" />
                                  : isComplete ? <CheckCircle size={12} /> : <Circle size={12} />}
                                {isComplete ? 'Completed' : 'Mark complete'}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Teacher */}
            {course.teacherName && (
              <div className="rounded-[20px] border border-indriya-border dark:border-indriya-darkBorder p-6 bg-indriya-card dark:bg-indriya-darkCard">
                <p className="text-[10px] font-black tracking-[0.16em] uppercase text-indriya-muted dark:text-indriya-darkMuted mb-4">Your instructor</p>
                <div className="flex items-start gap-4">
                  {course.teacherPhoto ? (
                    <img src={course.teacherPhoto} alt={course.teacherName} className="w-16 h-16 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <div className="w-16 h-16 rounded-full flex items-center justify-center flex-shrink-0 text-white text-[20px] font-bold" style={{ backgroundColor: ACCENT }}>
                      {course.teacherName.charAt(0)}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-[16px] font-bold text-indriya-text dark:text-indriya-darkText">{course.teacherName}</p>
                    {course.teacherBio && (
                      <p className="text-[13px] text-indriya-muted dark:text-indriya-darkMuted leading-[1.7] mt-1.5">{course.teacherBio}</p>
                    )}
                    {/* Social links — lucide v1 has no brand icons, so ExternalLink is used */}
                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      {[
                        ['LinkedIn', course.teacherLinkedin],
                        ['Twitter', course.teacherTwitter],
                        ['Instagram', course.teacherInstagram],
                        ['Facebook', course.teacherFacebook],
                      ].filter(([, url]) => url).map(([label, url]) => (
                        <a key={label} href={url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-[12px] font-semibold text-indriya-muted dark:text-indriya-darkMuted hover:text-[#0C6E72] transition-colors">
                          <ExternalLink size={11} /> {label}
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ── Right column: enroll / progress panel ── */}
          <div className="lg:col-span-1">
            <div className="sticky top-28 bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[24px] overflow-hidden" style={{ boxShadow: '0 8px 32px rgba(0,0,0,0.08)' }}>
              {/* Header */}
              <div className="px-6 py-5 border-b border-indriya-border dark:border-indriya-darkBorder" style={{ backgroundColor: 'rgba(12,110,114,0.04)' }}>
                <div className="flex items-center justify-between">
                  <h3 className="text-[17px] font-bold text-indriya-text dark:text-indriya-darkText">
                    {enrolled ? 'Your progress' : course.enrollmentStatus === 'PENDING' ? 'Enrollment pending' : course.isFree ? 'Enroll free' : 'Enroll now'}
                  </h3>
                  {course.isFree ? (
                    <span className="text-[13px] font-black" style={{ color: '#059669', fontFamily: "'DM Serif Display', serif" }}>FREE</span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-[20px]" style={{ color: ACCENT, fontFamily: "'DM Serif Display', serif" }}>
                      <IndianRupee size={17} />{course.price}
                    </span>
                  )}
                </div>
              </div>

              <div className="p-6">
                {/* ENROLLED → progress + certificate */}
                {enrolled ? (
                  <div className="space-y-5">
                    {totalLectures > 0 && (
                      <button type="button" onClick={resumeLearning}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-bold text-white"
                        style={{ backgroundColor: ACCENT }}>
                        <PlayCircle size={18} /> Continue Learning
                      </button>
                    )}
                    {checklistKey && totalLectures > 0 && (
                      <p className="text-sm text-indriya-muted dark:text-indriya-darkMuted">
                        {lectures.filter(({ id }) => completedLessons.has(id)).length}/{totalLectures} lessons checked off on this device
                      </p>
                    )}
                    {progress && (
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[13px] font-bold text-indriya-text dark:text-indriya-darkText">
                            {progress.completedModules}/{progress.totalModules} modules
                          </span>
                          <span className="text-[13px] font-black" style={{ color: ACCENT }}>{progress.percentComplete}%</span>
                        </div>
                        <div className="w-full h-2.5 rounded-full bg-indriya-secondary dark:bg-indriya-darkSecondary overflow-hidden">
                          <div className="h-full rounded-full transition-all duration-500" style={{ width: `${progress.percentComplete}%`, backgroundColor: ACCENT }} />
                        </div>
                      </div>
                    )}

                    {/* Certificate — dual gate:
                        (1) student completed all modules  AND
                        (2) admin has set their individual certificate link */}
                    {course.certificateAvailable && course.certificateUrl ? (
                      <a href={course.certificateUrl} target="_blank" rel="noreferrer" className="flex items-center gap-3 p-4 rounded-[14px] transition-all hover:-translate-y-0.5" style={{ backgroundColor: 'rgba(16,185,129,0.1)' }}>
                        <Award size={22} style={{ color: '#059669' }} className="flex-shrink-0" />
                        <div className="flex-1">
                          <p className="text-[13px] font-bold" style={{ color: '#047857' }}>Certificate ready</p>
                          <p className="text-[11px]" style={{ color: '#059669' }}>Tap to view & download</p>
                        </div>
                        <ExternalLink size={14} style={{ color: '#059669' }} />
                      </a>
                    ) : course.certificateUnlocked ? (
                      <div className="flex items-center gap-3 p-4 rounded-[14px]" style={{ backgroundColor: 'rgba(217,119,6,0.08)' }}>
                        <Award size={18} style={{ color: '#d97706' }} className="flex-shrink-0" />
                        <p className="text-[12px] leading-snug" style={{ color: '#d97706' }}>
                          All modules complete! Your certificate is being prepared — it'll appear here shortly.
                        </p>
                      </div>
                    ) : (
                      <div className="flex items-center gap-3 p-4 rounded-[14px] bg-indriya-secondary/50 dark:bg-indriya-darkSecondary/50">
                        <Lock size={18} className="text-indriya-muted dark:text-indriya-darkMuted flex-shrink-0" />
                        <p className="text-[12px] text-indriya-muted dark:text-indriya-darkMuted leading-snug">
                          Complete all modules to unlock your certificate.
                        </p>
                      </div>
                    )}

                    {/* Final quiz */}
                    {course.finalQuizFormUrl && (
                      <a href={course.finalQuizFormUrl} target="_blank" rel="noreferrer" className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-[14px] text-[13px] font-bold border border-indriya-border dark:border-indriya-darkBorder hover:border-[#0C6E72] transition-colors" style={{ color: ACCENT }}>
                        <ExternalLink size={14} /> Take the final quiz
                      </a>
                    )}

                    {/* Course resources */}
                    {course.resourcesDriveLink && (
                      <a href={course.resourcesDriveLink} target="_blank" rel="noreferrer" className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-[14px] text-[13px] font-bold border border-indriya-border dark:border-indriya-darkBorder hover:border-[#0C6E72] transition-colors" style={{ color: ACCENT }}>
                        <FileText size={14} /> Course resources
                      </a>
                    )}
                  </div>
                ) : course.enrollmentStatus === 'PENDING' ? (
                  <div className="space-y-3 text-[13px] leading-relaxed text-indriya-muted dark:text-indriya-darkMuted">
                    <p>Your enrollment is pending. You do not need to enroll or pay again.</p>
                    <button type="button" onClick={loadCourse} className="font-bold text-[#0C6E72] hover:underline">Refresh enrollment status</button>
                  </div>
                ) : !availableForEnrollment ? (
                  <div className="space-y-4 text-[13px] leading-relaxed text-indriya-muted dark:text-indriya-darkMuted">
                    <p>This course is {!course.isPublished ? 'still a draft' : 'currently inactive'} and cannot accept enrollments or payments yet.</p>
                    {user?.role === 'ADMIN' && (
                      <button type="button" onClick={() => navigate(`/courses/${course.slug}/edit`)} className="w-full rounded-xl bg-[#0C6E72] px-4 py-3 font-bold text-white">
                        Edit course visibility
                      </button>
                    )}
                  </div>
                ) : !user ? (
                  /* NOT LOGGED IN */
                  <div className="flex flex-col items-center text-center py-4">
                    <div className="w-12 h-12 rounded-full flex items-center justify-center mb-4" style={{ backgroundColor: 'rgba(12,110,114,0.08)' }}>
                      <Lock size={20} style={{ color: ACCENT }} />
                    </div>
                    <p className="text-[14px] text-indriya-text dark:text-indriya-darkText font-medium mb-1">Login required</p>
                    <p className="text-[13px] text-indriya-muted dark:text-indriya-darkMuted mb-5 leading-relaxed">
                      Sign in to enroll and start learning.
                    </p>
                    <button onClick={() => navigate('/login')} className="w-full py-3.5 text-white font-bold text-[14px] rounded-[14px] transition-all hover:scale-[0.98]" style={{ backgroundColor: ACCENT, boxShadow: '0 4px 16px rgba(12,110,114,0.25)' }}>
                      Log in to Enroll
                    </button>
                  </div>
                ) : course.isFree ? (
                  /* FREE COURSE — instant enrollment, no payment */
                  <FreeEnrollForm
                    resourceType="course"
                    resourceId={course.id}
                    onSuccess={() => loadCourse()}
                  />
                ) : (
                  /* PAID COURSE — reusable PaymentForm with courseId */
                  <PaymentForm
                    resource={course}
                    resourceType="course"
                    resourceId={course.id}
                    onSuccess={() => navigate('/profile')}
                  />
                )}

                {/* Trust footer */}
                <div className="flex items-center justify-center gap-1.5 mt-5 pt-5 border-t border-indriya-border dark:border-indriya-darkBorder">
                  <ShieldCheck size={13} className="text-indriya-muted dark:text-indriya-darkMuted" />
                  <p className="text-[11px] text-indriya-muted dark:text-indriya-darkMuted">Secure enrollment · Verified by IndriyaX</p>
                </div>
              </div>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
