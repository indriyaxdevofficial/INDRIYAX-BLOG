import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDownRight, ArrowUpRight, ChevronDown, Microscope, Search, UserRound, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import BrandLoader from '../../utils/BrandLoader';
import { getErrorMessage } from '../../utils/apiMessage';
import ImageUploader from '../uploads/ImageUploader';
import { researchHubApi } from './researchHubApi';

const sections = [
  { id: 'services', label: 'Services', entry: 'service', fields: [
    ['title', 'Service name', 150], ['description', 'Description', 3000, 'textarea'],
  ] },
  { id: 'researchers', label: 'Specialty Researcher Directory', entry: 'researcher', fields: [
    ['name', 'Name', 150], ['credentials', 'Credentials', 300], ['niche', 'Niche', 300],
    ['specialty', 'Specialty', 300], ['experience', 'Experience', 1000, 'textarea'],
  ] },
];
const serif = { fontFamily: "'DM Serif Display', Georgia, serif" };
const card = 'rounded-[20px] border border-indriya-border dark:border-indriya-darkBorder bg-indriya-card dark:bg-indriya-darkCard p-5 sm:p-6';
const action = 'inline-flex rounded-full bg-[#0C6E72] px-4 py-2 text-sm font-bold text-white hover:bg-[#09575a] disabled:opacity-50';
const field = 'mt-1 block w-full rounded-xl border border-indriya-border dark:border-indriya-darkBorder bg-transparent px-3 py-2 font-normal';

function EntryForm({ section, entry, nextOrder, busy, onSave, onCancel }) {
  const [photoUrl, setPhotoUrl] = useState(entry?.photoUrl ?? '');
  const [uploading, setUploading] = useState(false);
  const isResearcher = section.id === 'researchers';

  function submit(event) {
    event.preventDefault();
    if (uploading) return;
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(section.fields.map(([key]) => [key, form.get(key).trim()]));
    if (isResearcher) data.photoUrl = photoUrl || null;
    data.displayOrder = Number(form.get('displayOrder'));
    onSave(entry?.id, data);
  }

  return (
    <form className={card} onSubmit={submit}>
      <h3 className="mb-4 text-xl" style={serif}>{entry ? 'Edit' : 'Add'} {section.entry}</h3>
      <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
        {section.fields.map(([key, label, maxLength, type = 'text']) => {
          const props = { name: key, defaultValue: entry?.[key] ?? '', maxLength, required: true, className: field };
          return (
            <label key={key} className={`text-sm font-semibold ${type === 'textarea' ? 'sm:col-span-2' : ''}`}>
              {label}
              {type === 'textarea' ? <textarea {...props} rows={3} /> : <input {...props} type={type} />}
            </label>
          );
        })}
        {isResearcher && (
          <div className="sm:col-span-2">
            <ImageUploader label="Researcher photo (optional)" currentImageUrl={photoUrl}
              onUploadSuccess={setPhotoUrl} onUploadingChange={setUploading} />
          </div>
        )}
        <label className="text-sm font-semibold">
          Display order (lowest first)
          <input className={field} name="displayOrder" type="number" min="1" max="2147483647" step="1" defaultValue={entry?.displayOrder ?? nextOrder} required />
        </label>
        <div className="flex items-end gap-3 sm:col-span-2">
          <button className={action} type="submit" disabled={uploading}>{busy ? 'Saving…' : 'Save'}</button>
          <button className="px-3 py-2 text-sm font-bold" type="button" onClick={onCancel}>Cancel</button>
        </div>
      </fieldset>
    </form>
  );
}

function ResearcherPhoto({ url }) {
  const [failed, setFailed] = useState(false);
  const frame = 'h-16 w-16 shrink-0 rounded-[16px] object-cover sm:h-20 sm:w-20';
  return url && !failed
    ? <img className={frame} src={url} alt="" loading="lazy" onError={() => setFailed(true)} />
    : <div className={`${frame} grid place-items-center bg-indriya-secondary dark:bg-indriya-darkSecondary`}><UserRound aria-hidden="true" /></div>;
}

function EntryCard({ entry, index, isResearcher, admin, busy, onEdit, onDelete }) {
  const [expanded, setExpanded] = useState(false);
  if (!isResearcher && !admin) {
    return (
      <li className="overflow-hidden rounded-[20px] border border-indriya-border bg-indriya-card transition-colors hover:border-[#0C6E72]/40 dark:border-indriya-darkBorder dark:bg-indriya-darkCard">
        <h3>
          <button type="button" aria-expanded={expanded} aria-controls={`service-description-${entry.id}`}
            onClick={() => setExpanded((current) => !current)}
            className="flex w-full items-center gap-4 px-5 py-5 text-left sm:px-7 sm:py-6">
            <span className="shrink-0 text-[11px] font-black tracking-[0.14em] text-[#0C6E72]">{String(index + 1).padStart(2, '0')}</span>
            <span className="flex-1 text-[clamp(21px,2.5vw,30px)] leading-tight tracking-tight text-indriya-text dark:text-indriya-darkText" style={serif}>{entry.title}</span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#0C6E72]/10 text-[#0C6E72]">
              <ChevronDown size={18} className={`transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} aria-hidden="true" />
            </span>
          </button>
        </h3>
        <div id={`service-description-${entry.id}`} hidden={!expanded} className="border-t border-indriya-border px-5 pb-6 pt-5 dark:border-indriya-darkBorder sm:px-7">
          <p className="max-w-[780px] whitespace-pre-wrap text-[15px] leading-[1.8] text-indriya-muted dark:text-indriya-darkMuted">{entry.description}</p>
        </div>
      </li>
    );
  }
  return (
    <li className={`${card} group flex flex-col transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_16px_40px_rgba(12,110,114,0.08)]`}>
      <div className="mb-5 flex items-center justify-between border-b border-indriya-border pb-4 dark:border-indriya-darkBorder">
        <span className="text-[10px] font-black uppercase tracking-[0.16em] text-[#0C6E72]">{isResearcher ? `Researcher ${String(index + 1).padStart(2, '0')}` : `Service ${String(index + 1).padStart(2, '0')}`}</span>
        <ArrowUpRight size={17} className="text-[#0C6E72] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
      </div>
      <div className="flex items-start gap-4">
        {isResearcher && <ResearcherPhoto key={entry.photoUrl} url={entry.photoUrl} />}
        <div className="min-w-0 break-words">
          <h3 className="text-[23px] leading-tight tracking-tight sm:text-[26px]" style={serif}>{isResearcher ? entry.name : entry.title}</h3>
          <p className="mt-2 whitespace-pre-wrap text-[14px] leading-[1.7] text-indriya-muted dark:text-indriya-darkMuted">{isResearcher ? entry.credentials : entry.description}</p>
        </div>
      </div>
      {isResearcher && (
        <dl className="mt-5 grid gap-3 break-words border-t border-indriya-border pt-5 text-[13px] dark:border-indriya-darkBorder">
          {[['Niche', entry.niche], ['Specialty', entry.specialty], ['Experience', entry.experience]].map(([label, value]) => (
            <div key={label}><dt className="mb-1 text-[10px] font-black uppercase tracking-[0.12em] text-[#0C6E72]">{label}</dt><dd className="whitespace-pre-wrap leading-[1.6]">{value}</dd></div>
          ))}
        </dl>
      )}
      {admin && (
        <div className="mt-4 flex flex-wrap items-center gap-4 text-sm">
          <span className="text-indriya-muted dark:text-indriya-darkMuted">Display order: {entry.displayOrder}</span>
          <button className="font-bold underline disabled:opacity-50" disabled={busy} onClick={onEdit}>Edit</button>
          <button className="font-bold text-red-700 underline disabled:opacity-50 dark:text-red-300" disabled={busy} onClick={onDelete}>Delete</button>
        </div>
      )}
    </li>
  );
}

export default function ResearchHub({ admin = false, compact = false, sectionId = 'services' }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    researchHubApi.list(controller.signal).then(setData).catch((failure) => {
      if (!controller.signal.aborted) setError(getErrorMessage(failure, 'Could not load Research Hub.'));
    });
    return () => controller.abort();
  }, [attempt]);

  async function change(operation, message) {
    setBusy(true);
    try {
      await operation();
      setEditor(null);
      setData(null);
      setAttempt((current) => current + 1);
      toast.success(message);
    } catch (failure) {
      toast.error(getErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  const isDirectory = sectionId === 'researchers';
  const visibleSections = admin ? sections : sections.filter((section) => section.id === sectionId);

  return (
    <div className="w-full bg-indriya-bg text-indriya-text dark:bg-indriya-darkBg dark:text-indriya-darkText" style={{ fontFamily: "'DM Sans', Inter, sans-serif" }}>
      {!compact && <header className="relative overflow-hidden border-b border-indriya-border dark:border-indriya-darkBorder">
        <div className="pointer-events-none absolute -right-28 -top-36 h-[500px] w-[500px] rounded-full border border-[#0C6E72]/10 sm:right-0" aria-hidden="true">
          {[70, 140, 210].map((inset) => <div key={inset} className="absolute rounded-full border border-[#0C6E72]/10" style={{ inset }} />)}
          <div className="absolute left-1/2 top-1/2 h-2 w-2 rounded-full bg-[#0C6E72]/30" />
        </div>
        <div className="relative mx-auto w-full max-w-[1280px] px-4 pb-16 pt-14 sm:px-6 sm:pb-20 sm:pt-20 lg:px-8">
          {admin && <Link className="mb-5 inline-block text-sm font-bold text-[#0C6E72] hover:underline" to="/dashboard">← Back to dashboard</Link>}
          <p className="mb-4 flex items-center gap-2 text-[11px] font-black uppercase tracking-[0.18em] text-[#0C6E72]">{isDirectory && !admin ? <Users size={16} /> : <Microscope size={16} />} {admin ? 'Research & collaboration' : isDirectory ? 'People & expertise' : 'Research services'}</p>
          <h1 className="max-w-[800px] text-[clamp(42px,6vw,78px)] leading-[1.04] tracking-[-0.04em]" style={serif}>{admin ? 'Manage the research hub.' : isDirectory ? <>Find your next<br /><span className="italic text-[#0C6E72]">research collaborator.</span></> : <>Research that<br /><span className="italic text-[#0C6E72]">moves vision forward.</span></>}</h1>
          <p className="mt-6 max-w-[590px] text-[16px] leading-[1.8] text-indriya-muted dark:text-indriya-darkMuted">{admin ? 'Manage research services and specialists across vision care.' : isDirectory ? 'Explore the specialty researcher directory and connect with expertise across vision care.' : 'Explore the research services IndriyaX offers to support discovery and collaboration in vision science.'}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {admin ? (
              <>
                <Link to="/research-hub/services" className="inline-flex items-center gap-2 rounded-full bg-[#0C6E72] px-5 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#09575a]">View services <ArrowUpRight size={16} /></Link>
                <Link to="/research-hub/researchers" className="inline-flex items-center gap-2 rounded-full border border-indriya-border px-5 py-3 text-[13px] font-bold transition-colors hover:border-[#0C6E72] dark:border-indriya-darkBorder">View directory <Users size={16} /></Link>
              </>
            ) : (
              <>
                <a href={`#${sectionId}`} className="inline-flex items-center gap-2 rounded-full bg-[#0C6E72] px-5 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#09575a]">{isDirectory ? 'Explore directory' : 'Explore services'} <ArrowDownRight size={16} /></a>
                <Link to={isDirectory ? '/research-hub/services' : '/research-hub/researchers'} className="inline-flex items-center gap-2 rounded-full border border-indriya-border px-5 py-3 text-[13px] font-bold transition-colors hover:border-[#0C6E72] dark:border-indriya-darkBorder">{isDirectory ? 'View services' : 'Find a researcher'} <ArrowUpRight size={16} /></Link>
              </>
            )}
          </div>
        </div>
      </header>}
      <div className={compact ? 'w-full py-2' : 'mx-auto w-full max-w-[1280px] px-4 py-12 sm:px-6 sm:py-16 lg:px-8'}>
      {compact && <div className="mb-8"><p className="mb-2 text-[11px] font-black uppercase tracking-[0.16em] text-[#0C6E72]">Research Hub</p><h2 className="text-[clamp(28px,3vw,40px)] tracking-tight" style={serif}>Manage research services and directory</h2></div>}
      {error ? (
        <div className={card} role="alert">
          <p className="mb-3">{error}</p>
          <button className={action} onClick={() => { setError(''); setAttempt((current) => current + 1); }}>Try again</button>
        </div>
      ) : !data ? <BrandLoader label="Loading Research Hub…" /> : (
        <div className="space-y-20">
          {visibleSections.map((section) => {
            const entries = data[section.id] ?? [];
            const visibleEntries = section.id === 'researchers' && !admin
              ? entries.filter((entry) => [entry.name, entry.credentials, entry.niche, entry.specialty, entry.experience].some((value) => value?.toLowerCase().includes(query.toLowerCase())))
              : entries;
            return (
              <section key={section.id} id={section.id} className="scroll-mt-28" aria-labelledby={`hub-${section.id}`}>
                <div className="mb-8 flex flex-wrap items-end justify-between gap-5 border-b border-indriya-border pb-6 dark:border-indriya-darkBorder">
                  <div>
                    <p className="mb-3 text-[10px] font-black uppercase tracking-[0.18em] text-[#0C6E72]">{section.id === 'services' ? '01 / What we offer' : '02 / People & expertise'}</p>
                    <h2 id={`hub-${section.id}`} className="text-[clamp(32px,4vw,48px)] leading-[1.1] tracking-tight" style={serif}>{section.label}</h2>
                    <p className="mt-3 max-w-[580px] text-[14px] leading-[1.7] text-indriya-muted dark:text-indriya-darkMuted">{section.id === 'services' ? 'Explore the ways IndriyaX supports research and collaboration in vision science.' : 'Meet specialists and discover the expertise they bring to the field.'}</p>
                  </div>
                  {admin && <button className={action} disabled={busy} onClick={() => setEditor({ section: section.id })}>Add {section.entry}</button>}
                </div>
                {section.id === 'researchers' && !admin && entries.length > 0 && (
                  <label className="mb-6 flex max-w-[420px] items-center gap-3 rounded-full border border-indriya-border bg-indriya-card px-4 py-3 dark:border-indriya-darkBorder dark:bg-indriya-darkCard">
                    <Search size={17} className="shrink-0 text-[#0C6E72]" aria-hidden="true" />
                    <span className="sr-only">Search researchers</span>
                    <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search researchers or specialties" className="w-full bg-transparent text-[13px] outline-none placeholder:text-indriya-muted" />
                  </label>
                )}
                {editor?.section === section.id && (
                  <div className="mb-5">
                    <EntryForm key={editor.entry?.id ?? section.id} section={section} entry={editor.entry}
                      nextOrder={Math.min((entries.at(-1)?.displayOrder ?? 0) + 1, 2147483647)}
                      busy={busy} onCancel={() => setEditor(null)}
                      onSave={(id, values) => change(() => researchHubApi.save(section.id, id, values), 'Entry saved.')} />
                  </div>
                )}
                {visibleEntries.length === 0 ? (
                  <div className={`${card} py-14 text-center text-[14px] text-indriya-muted dark:text-indriya-darkMuted`}>{entries.length ? 'No researchers match your search.' : `No ${section.id} listed yet.`}</div>
                ) : (
                  <ol className={section.id === 'services' && !admin ? 'grid gap-3' : 'grid gap-5 sm:grid-cols-2 lg:grid-cols-3'}>
                    {visibleEntries.map((entry, index) => (
                      <EntryCard key={entry.id} entry={entry} index={index} isResearcher={section.id === 'researchers'}
                        admin={admin} busy={busy} onEdit={() => setEditor({ section: section.id, entry })}
                        onDelete={() => {
                          if (window.confirm(`Delete "${entry.name ?? entry.title}" from the Research Hub?`)) {
                            change(() => researchHubApi.remove(section.id, entry.id), 'Entry deleted.');
                          }
                        }} />
                    ))}
                  </ol>
                )}
              </section>
            );
          })}
        </div>
      )}
      </div>
    </div>
  );
}
