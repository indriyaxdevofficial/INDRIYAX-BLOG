import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { UserRound } from 'lucide-react';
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
  const frame = 'h-20 w-20 shrink-0 rounded-2xl object-cover';
  return url && !failed
    ? <img className={frame} src={url} alt="" loading="lazy" onError={() => setFailed(true)} />
    : <div className={`${frame} grid place-items-center bg-indriya-secondary dark:bg-indriya-darkSecondary`}><UserRound aria-hidden="true" /></div>;
}

function EntryCard({ entry, index, isResearcher, admin, busy, onEdit, onDelete }) {
  return (
    <li className={card}>
      <div className="flex items-start gap-4">
        {isResearcher && <ResearcherPhoto key={entry.photoUrl} url={entry.photoUrl} />}
        <div className="min-w-0 break-words">
          <h3 className="text-2xl" style={serif}>{isResearcher ? `${index + 1}. ${entry.name}` : entry.title}</h3>
          <p className="mt-1 whitespace-pre-wrap text-sm text-indriya-muted dark:text-indriya-darkMuted">{isResearcher ? entry.credentials : entry.description}</p>
        </div>
      </div>
      {isResearcher && (
        <dl className="mt-5 grid gap-2 break-words text-sm">
          {[['Niche', entry.niche], ['Specialty', entry.specialty], ['Experience', entry.experience]].map(([label, value]) => (
            <div key={label}><dt className="inline font-bold">{label}: </dt><dd className="inline whitespace-pre-wrap">{value}</dd></div>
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

export default function ResearchHub({ admin = false }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [editor, setEditor] = useState(null);
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="mx-auto w-full max-w-[1280px] px-4 py-8 text-indriya-text dark:text-indriya-darkText sm:px-6 sm:py-12 lg:px-8" style={{ fontFamily: "'DM Sans', Inter, sans-serif" }}>
      <header className="mb-10">
        {admin && <Link className="text-sm font-bold underline" to="/dashboard">Back to dashboard</Link>}
        <h1 className="mt-2 text-4xl tracking-tight sm:text-6xl" style={serif}>{admin ? 'Manage Research Hub' : 'Research Hub'}</h1>
        {admin && <Link className="mt-3 inline-block text-sm font-bold underline" to="/research-hub">View public Research Hub</Link>}
      </header>
      {error ? (
        <div className={card} role="alert">
          <p className="mb-3">{error}</p>
          <button className={action} onClick={() => { setError(''); setAttempt((current) => current + 1); }}>Try again</button>
        </div>
      ) : !data ? <BrandLoader label="Loading Research Hub…" /> : (
        <div className="space-y-12">
          {sections.map((section) => {
            const entries = data[section.id];
            return (
              <section key={section.id} aria-labelledby={`hub-${section.id}`}>
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 id={`hub-${section.id}`} className="text-3xl tracking-tight" style={serif}>{section.label}</h2>
                  {admin && <button className={action} disabled={busy} onClick={() => setEditor({ section: section.id })}>Add {section.entry}</button>}
                </div>
                {editor?.section === section.id && (
                  <div className="mb-5">
                    <EntryForm key={editor.entry?.id ?? section.id} section={section} entry={editor.entry}
                      nextOrder={Math.min((entries.at(-1)?.displayOrder ?? 0) + 1, 2147483647)}
                      busy={busy} onCancel={() => setEditor(null)}
                      onSave={(id, values) => change(() => researchHubApi.save(section.id, id, values), 'Entry saved.')} />
                  </div>
                )}
                {entries.length === 0 ? (
                  <p className="text-indriya-muted dark:text-indriya-darkMuted">No {section.id} listed yet.</p>
                ) : (
                  <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {entries.map((entry, index) => (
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
  );
}
