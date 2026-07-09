import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, IndianRupee, User, PlayCircle, Layers } from 'lucide-react';
import toast from 'react-hot-toast';
import { coursesService } from './coursesService';
import BrandLoader from '../../utils/BrandLoader';
import { getErrorMessage } from '../../utils/apiMessage';

const ACCENT = '#0C6E72';
const FALLBACK_IMG = 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&q=80&w=900';

function PriceBadge({ isFree, price, light = false }) {
  if (isFree) {
    return (
      <span
        className="text-[10px] font-black tracking-[0.12em] uppercase px-2.5 py-1 rounded-full"
        style={{ color: '#059669', backgroundColor: light ? 'rgba(255,255,255,0.95)' : 'rgba(16,185,129,0.1)' }}
      >
        Free
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-[12px] font-bold text-indriya-text dark:text-indriya-darkText">
      <IndianRupee size={12} />{price}
    </span>
  );
}

export default function CourseList() {
  const [courses, setCourses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');

  useEffect(() => {
    const fetchCourses = async () => {
      try {
        const data = await coursesService.getAllCourses();
        setCourses(Array.isArray(data) ? data : []);
      } catch (error) {
        toast.error(getErrorMessage(error, 'Failed to load courses.'));
      } finally {
        setIsLoading(false);
      }
    };
    fetchCourses();
  }, []);

  // Build category filter list from the data
  const categories = useMemo(() => {
    const set = new Set(courses.map((c) => c.category).filter(Boolean));
    return ['ALL', 'FREE', ...Array.from(set)];
  }, [courses]);

  const filtered = useMemo(() => {
    if (filter === 'ALL') return courses;
    if (filter === 'FREE') return courses.filter((c) => c.isFree);
    return courses.filter((c) => c.category === filter);
  }, [courses, filter]);

  const [featured, ...rest] = filtered;

  if (isLoading) return <BrandLoader label="Loading courses…" />;

  return (
    <div
      className="w-full max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 animate-in fade-in duration-500"
      style={{ fontFamily: "'DM Sans', 'Inter', sans-serif" }}
    >
      {/* Header */}
      <div className="mb-8">
        <p className="text-[11px] font-black tracking-[0.16em] uppercase mb-3" style={{ color: ACCENT }}>
          Courses & Bootcamps
        </p>
        <h1
          className="text-indriya-text dark:text-indriya-darkText tracking-[-0.03em] leading-[1.05] mb-3"
          style={{ fontFamily: "'DM Serif Display', 'Georgia', serif", fontSize: 'clamp(34px, 5vw, 56px)', fontWeight: 400 }}
        >
          Learn at your<br />
          <span className="italic" style={{ color: ACCENT }}>own pace.</span>
        </h1>
        <p className="text-[16px] text-indriya-muted dark:text-indriya-darkMuted leading-[1.7] max-w-[520px]">
          Structured, video-based courses with hands-on modules, quizzes, and certificates — built for serious eye-care professionals.
        </p>
      </div>

      {/* Filter strip */}
      {categories.length > 2 && (
        <div className="flex items-center gap-2 mb-8 overflow-x-auto pb-1 -mx-1 px-1">
          {categories.map((cat) => {
            const active = filter === cat;
            const label = cat === 'ALL' ? 'All Courses' : cat === 'FREE' ? 'Free' : cat;
            return (
              <button
                key={cat}
                onClick={() => setFilter(cat)}
                className={`flex-shrink-0 px-4 py-2 rounded-full text-[13px] font-bold transition-all duration-200 border ${
                  active
                    ? 'border-transparent'
                    : 'border-indriya-border dark:border-indriya-darkBorder text-indriya-muted dark:text-indriya-darkMuted hover:text-indriya-text dark:hover:text-indriya-darkText'
                }`}
                style={active ? { backgroundColor: ACCENT, color: '#fff' } : {}}
              >
                {label}
              </button>
            );
          })}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="bg-indriya-card dark:bg-indriya-darkCard border border-indriya-border dark:border-indriya-darkBorder rounded-[24px] px-6 py-20 text-center">
          <div className="w-14 h-14 rounded-full mx-auto mb-4 flex items-center justify-center" style={{ backgroundColor: 'rgba(12,110,114,0.08)' }}>
            <Layers size={26} style={{ color: ACCENT }} />
          </div>
          <p className="text-[15px] font-bold text-indriya-text dark:text-indriya-darkText mb-1.5">No courses found</p>
          <p className="text-[13px] text-indriya-muted dark:text-indriya-darkMuted">
            {filter === 'ALL' ? 'Check back soon for new courses.' : 'Try a different filter.'}
          </p>
        </div>
      ) : (
        <>
          {/* FEATURED — large horizontal card */}
          {featured && (
            <Link
              to={`/courses/${featured.slug}`}
              className="group block mb-6 rounded-[24px] overflow-hidden border border-indriya-border dark:border-indriya-darkBorder bg-indriya-card dark:bg-indriya-darkCard transition-all duration-500 hover:-translate-y-1"
              style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.06)' }}
            >
              <div className="grid grid-cols-1 lg:grid-cols-[1.3fr_1fr]">
                <div className="relative h-56 lg:h-auto min-h-[280px] overflow-hidden">
                  <img
                    src={featured.thumbnail || FALLBACK_IMG}
                    alt={featured.title}
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 lg:hidden" style={{ background: 'linear-gradient(to top, rgba(5,12,14,0.5), transparent 60%)' }} />
                  <span className="absolute top-4 left-4 inline-flex items-center gap-1.5 text-[10px] font-black tracking-[0.12em] uppercase px-3 py-1.5 rounded-full text-white" style={{ backgroundColor: ACCENT }}>
                    Featured
                  </span>
                  {/* Play affordance */}
                  <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-16 h-16 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30">
                      <PlayCircle size={30} className="text-white" />
                    </div>
                  </div>
                </div>

                <div className="p-6 sm:p-8 flex flex-col justify-center">
                  <div className="flex items-center gap-2 mb-4">
                    {featured.category && (
                      <span className="text-[10px] font-black tracking-[0.12em] uppercase px-2.5 py-1 rounded-full" style={{ color: ACCENT, backgroundColor: 'rgba(12,110,114,0.08)' }}>
                        {featured.category}
                      </span>
                    )}
                    <PriceBadge isFree={featured.isFree} price={featured.price} />
                  </div>

                  <h2
                    className="text-indriya-text dark:text-indriya-darkText tracking-[-0.02em] leading-tight mb-3 group-hover:text-[#0C6E72] dark:group-hover:text-[#3fb3b8] transition-colors"
                    style={{ fontFamily: "'DM Serif Display', serif", fontSize: 'clamp(22px, 2.8vw, 32px)', fontWeight: 400 }}
                  >
                    {featured.title}
                  </h2>

                  <p className="text-[14px] text-indriya-muted dark:text-indriya-darkMuted leading-[1.7] line-clamp-2 mb-5">
                    {featured.description}
                  </p>

                  {featured.teacherName && (
                    <div className="flex items-center gap-2 text-[13px] text-indriya-muted dark:text-indriya-darkMuted mb-6">
                      <User size={14} style={{ color: ACCENT }} />
                      <span>By {featured.teacherName}</span>
                    </div>
                  )}

                  <span className="inline-flex items-center gap-2 text-[14px] font-bold w-fit" style={{ color: ACCENT }}>
                    View course
                    <ArrowRight size={15} className="group-hover:translate-x-1 transition-transform" />
                  </span>
                </div>
              </div>
            </Link>
          )}

          {/* REST — compact grid */}
          {rest.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {rest.map((course) => (
                <Link
                  key={course.id}
                  to={`/courses/${course.slug}`}
                  className="group flex flex-col rounded-[20px] overflow-hidden border border-indriya-border dark:border-indriya-darkBorder bg-indriya-card dark:bg-indriya-darkCard transition-all duration-300 hover:-translate-y-1"
                  style={{ boxShadow: '0 2px 14px rgba(0,0,0,0.05)' }}
                >
                  <div className="relative h-44 overflow-hidden">
                    <img
                      src={course.thumbnail || FALLBACK_IMG}
                      alt={course.title}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0" style={{ background: 'linear-gradient(to top, rgba(5,12,14,0.35), transparent 55%)' }} />
                    <span className="absolute top-3 right-3 px-3 py-1 rounded-full text-[12px] font-bold bg-white/95 dark:bg-indriya-darkCard/95 backdrop-blur-sm">
                      <PriceBadge isFree={course.isFree} price={course.price} />
                    </span>
                    {course.category && (
                      <span className="absolute top-3 left-3 inline-flex items-center gap-1 text-[9px] font-black tracking-[0.1em] uppercase px-2.5 py-1 rounded-full text-white" style={{ backgroundColor: 'rgba(12,110,114,0.9)' }}>
                        {course.category}
                      </span>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30">
                        <PlayCircle size={22} className="text-white" />
                      </div>
                    </div>
                  </div>

                  <div className="p-5 flex flex-col flex-grow">
                    <h3 className="text-[15px] font-bold text-indriya-text dark:text-indriya-darkText leading-snug line-clamp-2 mb-2 group-hover:text-[#0C6E72] dark:group-hover:text-[#3fb3b8] transition-colors">
                      {course.title}
                    </h3>
                    <p className="text-[12px] text-indriya-muted dark:text-indriya-darkMuted leading-[1.6] line-clamp-2 mb-4">
                      {course.description}
                    </p>

                    {course.teacherName && (
                      <div className="flex items-center gap-1.5 text-[12px] text-indriya-muted dark:text-indriya-darkMuted mb-4">
                        <User size={12} style={{ color: ACCENT }} />
                        <span className="line-clamp-1">{course.teacherName}</span>
                      </div>
                    )}

                    <div className="mt-auto pt-4 border-t border-indriya-border dark:border-indriya-darkBorder">
                      <span className="inline-flex items-center justify-between w-full text-[13px] font-bold" style={{ color: ACCENT }}>
                        View Course
                        <ArrowUpRight size={15} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}