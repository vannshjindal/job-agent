import { useEffect, useState } from 'react';
import { BriefcaseBusiness, CircleUserRound, ExternalLink, Plus, Radar, Search, Sparkles, Trash2, Upload, X, Zap } from 'lucide-react';
import { api, apiForm } from './api';
import type { Job, Profile } from './types';

type Page = 'jobs' | 'profile';
const isEmptyProfile = (p?: Profile) => !p?.skills?.length && !p?.employments?.length;
const firstOf = (csv?: string) => csv?.split(',')[0]?.trim() || '';

export default function App() {
  const [page, setPage] = useState<Page>();
  const [selectedJob, setSelectedJob] = useState<number>();
  const [aiError, setAiError] = useState<string | null>(null);
  useEffect(() => {
    api<Profile>('/profile').then(p => setPage(isEmptyProfile(p) ? 'profile' : 'jobs'));
    api<{ aiError: string | null }>('/health').then(h => setAiError(h.aiError));
  }, []);
  const go = (next: Page) => { setPage(next); setSelectedJob(undefined); };
  const tabs: { id: Page; label: string; icon: any }[] = [{ id: 'jobs', label: 'Find Jobs', icon: BriefcaseBusiness }, { id: 'profile', label: 'My Profile', icon: CircleUserRound }];
  return <div className="min-h-screen">
    <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-black/8 bg-white/95 px-5 py-3 backdrop-blur lg:px-8">
      <div className="flex items-center gap-3 text-lg font-bold"><span className="grid size-9 place-items-center rounded-xl bg-brand text-white"><Zap size={18} /></span>Job Agent</div>
      <nav className="flex gap-1">{tabs.map(t => <button key={t.id} onClick={() => go(t.id)} className={`flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium ${page === t.id && !selectedJob ? 'bg-mint text-brand' : 'text-black/60 hover:bg-black/5'}`}><t.icon size={17} />{t.label}</button>)}</nav>
    </header>
    {aiError && <div className="mx-5 mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900 lg:mx-8">AI is off: {aiError}. Resume parsing, job web search and tailoring fall back to basic non-AI versions until this is fixed.</div>}
    <main className="mx-auto max-w-6xl p-5 lg:p-8">
      {!page ? <p>Loading…</p> : selectedJob ? <JobDetail id={selectedJob} back={() => setSelectedJob(undefined)} /> : page === 'profile' ? <ProfilePage done={() => go('jobs')} /> : <Jobs open={setSelectedJob} />}
    </main>
  </div>;
}

function Jobs({ open }: { open: (id: number) => void }) {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [show, setShow] = useState(false);
  const [filter, setFilter] = useState('');
  const [tab, setTab] = useState<'review' | 'all' | 'applied'>('review');
  const [query, setQuery] = useState('');
  const [location, setLocation] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  // Open on "Ready for review" only when there is something to review.
  const load = () => api<Job[]>('/jobs').then(js => { setJobs(js); if (!js.some(j => j.status === 'RESUME_READY')) setTab(t => t === 'review' ? 'all' : t); });
  useEffect(() => {
    void load();
    api<Profile>('/profile').then(p => { setQuery(p.preferences?.roles || p.employments?.[0]?.title || ''); setLocation(p.preferences?.locations || p.location || ''); });
  }, []);
  const discover = async () => {
    setBusy(true); setNotice('');
    try {
      const r: any = await api('/jobs/discover', { method: 'POST', body: JSON.stringify({ query, location }) });
      const failed = r.errors?.map((e: any) => `${e.provider} (${e.error})`).join(', ');
      setNotice(`Found ${r.imported} new job(s) (${r.skippedLocation ?? 0} skipped for location, ${r.duplicates} already in your list). ${r.drafted ? `${r.drafted} tailored resume(s) drafted for your review.` : ''}${failed ? ` Unavailable: ${failed}.` : ''}${r.aiError ? ` AI scoring skipped: ${r.aiError}.` : ''}`);
      await load(); if (r.drafted) setTab('review');
    } catch (e: any) { setNotice(e.message); } finally { setBusy(false); }
  };
  const slug = firstOf(query).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'all';
  const inTab = (j: Job) => tab === 'review' ? j.status === 'RESUME_READY' : tab === 'applied' ? j.status === 'APPLIED' : j.status !== 'SKIPPED';
  const visible = jobs.filter(j => inTab(j) && `${j.title} ${j.company}`.toLowerCase().includes(filter.toLowerCase()));
  const count = (t: typeof tab) => jobs.filter(j => t === 'review' ? j.status === 'RESUME_READY' : t === 'applied' ? j.status === 'APPLIED' : j.status !== 'SKIPPED').length;
  return <>
    <section className="search-hero mb-5 rounded-3xl p-6 text-white">
      <div className="flex items-center gap-2"><Radar /><h2 className="text-xl font-semibold">Find jobs that fit your resume</h2></div>
      <p className="mt-1 text-sm text-white/70">The agent searches LinkedIn, Naukri and company sites (AI web search) plus free remote boards open to India, keeps only your cities or remote jobs, ranks them, and drafts tailored resumes for the best ones. It also runs by itself every 12 hours while the app is open.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <div className="relative min-w-60 flex-[2]"><Search className="absolute left-3 top-3 text-black/35" size={18} /><input className="input border-0 pl-10" value={query} onChange={e => setQuery(e.target.value)} placeholder="Roles, comma separated" /></div>
        <input className="input min-w-40 flex-1 border-0" value={location} onChange={e => setLocation(e.target.value)} placeholder="Cities, e.g. Jaipur, Gurgaon, Remote" />
        <button className="btn bg-white text-ink" onClick={discover} disabled={busy || query.trim().length < 2}>{busy ? 'Searching… (up to a minute)' : 'Search jobs'}</button>
      </div>
      {notice && <p className="mt-3 text-sm text-white">{notice}</p>}
      <p className="mt-3 text-xs text-white/60">Found one yourself? <a className="underline" target="_blank" rel="noreferrer" href={`https://www.linkedin.com/jobs/search/?keywords=${encodeURIComponent(firstOf(query))}&location=${encodeURIComponent(firstOf(location))}`}>LinkedIn</a> · <a className="underline" target="_blank" rel="noreferrer" href={`https://www.naukri.com/${slug}-jobs`}>Naukri</a> — copy the description and use <b>Add job</b>.</p>
    </section>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="relative min-w-64 max-w-lg flex-1"><Search className="absolute left-3 top-2.5 text-black/35" size={18} /><input className="input pl-10" placeholder="Filter your jobs" value={filter} onChange={e => setFilter(e.target.value)} /></div>
      <button className="btn-primary" onClick={() => setShow(true)}><Plus size={17} />Add job</button>
    </div>
    <div className="mt-5 flex gap-1">{([['review', 'Ready for review'], ['all', 'All jobs'], ['applied', 'Applied']] as const).map(([id, label]) => <button key={id} onClick={() => setTab(id)} className={`rounded-xl px-3 py-1.5 text-sm font-medium ${tab === id ? 'bg-mint text-brand' : 'text-black/60 hover:bg-black/5'}`}>{label} ({count(id)})</button>)}</div>
    <p className="mb-2 mt-3 text-sm text-black/50"><b className="text-ink">{visible.length}</b> jobs · best match first{tab === 'review' && ' · each has a tailored resume ready: open it, then apply or skip'}</p>
    <div className="panel overflow-hidden">
      {visible.map(j => <JobRow key={j.id} job={j} open={() => open(j.id)} />)}
      {!visible.length && <div className="p-12 text-center text-sm text-black/45">{tab === 'review' ? 'Nothing to review yet. Run a search; the best matches get a tailored resume and show up here.' : 'No jobs here yet. Search above or add one.'}</div>}
    </div>
    {show && <AddJobModal close={() => setShow(false)} done={() => { setShow(false); void load(); }} />}
  </>;
}

function JobRow({ job, open }: { job: Job; open: () => void }) {
  return <div role="button" tabIndex={0} onClick={open} onKeyDown={e => e.key === 'Enter' && open()} className="flex cursor-pointer items-center gap-4 border-b border-black/6 p-5 last:border-0 hover:bg-black/[.02]">
    <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-mint font-bold text-brand">{job.company?.[0] || 'J'}</div>
    <div className="min-w-0 flex-1">
      <div className="flex items-center gap-2"><h3 className="truncate font-semibold">{job.title}</h3><span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700">{job.source}</span></div>
      <p className="truncate text-sm text-black/50">{job.company} · {job.location || 'Location not provided'}{job.workMode && ` · ${job.workMode}`}</p>
    </div>
    {job.match && <div className="text-right"><p className="font-semibold text-brand">{job.match.matchScore}%</p><p className="hidden text-xs text-black/45 sm:block">{job.match.recommendation}</p></div>}
    {['RESUME_READY', 'APPLIED', 'SKIPPED'].includes(job.status) && <span className="hidden rounded-full bg-black/5 px-2.5 py-1 text-[11px] font-semibold sm:inline">{({ APPLIED: 'Applied', SKIPPED: 'Skipped', RESUME_READY: 'Resume ready' } as any)[job.status]}</span>}
  </div>;
}

function AddJobModal({ close, done }: { close: () => void; done: () => void }) {
  const [f, setF] = useState({ title: '', company: '', location: '', applicationUrl: '', description: '' });
  const [err, setErr] = useState('');
  const submit = async (e: any) => { e.preventDefault(); try { await api('/jobs', { method: 'POST', body: JSON.stringify(f) }); done(); } catch (x: any) { setErr(x.message); } };
  return <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
    <form onSubmit={submit} className="panel max-h-[90vh] w-full max-w-2xl overflow-auto p-6">
      <div className="flex justify-between"><div><h2 className="text-xl font-semibold">Add a job</h2><p className="text-sm text-black/50">Paste a posting from LinkedIn, Naukri or anywhere else.</p></div><button type="button" onClick={close}><X /></button></div>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <Field label="Job title" value={f.title} set={v => setF({ ...f, title: v })} />
        <Field label="Company" value={f.company} set={v => setF({ ...f, company: v })} />
        <Field label="Location" value={f.location} set={v => setF({ ...f, location: v })} />
        <Field label="Posting URL" value={f.applicationUrl} set={v => setF({ ...f, applicationUrl: v })} />
      </div>
      <label className="mt-4 block text-sm font-medium">Full job description<textarea className="input mt-1 min-h-44" value={f.description} onChange={e => setF({ ...f, description: e.target.value })} /></label>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
      <div className="mt-5 flex justify-end gap-2"><button type="button" className="btn-secondary" onClick={close}>Cancel</button><button className="btn-primary">Save job</button></div>
    </form>
  </div>;
}

function JobDetail({ id, back }: { id: number; back: () => void }) {
  const [j, setJ] = useState<Job>();
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState('');
  const load = () => api<Job>(`/jobs/${id}`).then(setJ);
  useEffect(() => { void load(); }, [id]);
  const run = async (key: string, fn: () => Promise<any>) => { setBusy(key); setMsg(''); try { await fn(); await load(); } catch (e: any) { setMsg(e.message); } finally { setBusy(''); } };
  const tailor = () => run('resume', async () => { const r: any = await api(`/jobs/${id}/resume`, { method: 'POST' }); setMsg(r.usedAI ? 'Tailored resume created.' : `Basic resume created without AI (${r.aiError}).`); });
  const analyze = () => run('analyze', async () => { const r: any = await api(`/jobs/${id}/analyze`, { method: 'POST' }); if (r.aiError) setMsg(`Basic keyword match only (${r.aiError}).`); });
  const applied = () => run('applied', () => api(`/jobs/${id}/applied`, { method: 'POST', body: JSON.stringify({ applied: j?.status !== 'APPLIED' }) }));
  const skip = async () => { await api(`/jobs/${id}/applied`, { method: 'POST', body: JSON.stringify(j?.status === 'SKIPPED' ? { applied: false } : { skip: true }) }); if (j?.status === 'SKIPPED') await load(); else back(); };
  const remove = async () => { if (confirm('Delete this job and its resumes?')) { await api(`/jobs/${id}`, { method: 'DELETE' }); back(); } };
  if (!j) return <p>Loading…</p>;
  const resume = j.resumes?.[0];
  return <>
    <button className="mb-5 text-sm font-semibold text-brand" onClick={back}>← Back to jobs</button>
    <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {resume && <ResumePreview key={resume.id} jobId={id} resume={resume} reload={load} />}
        {j.match && <section className="panel p-6"><h3 className="font-semibold">Why it fits</h3><p className="mt-2 text-sm leading-6 text-black/65">{j.match.reasoning}</p><Pills title="Matching skills" value={j.match.matchingSkills} good /><Pills title="Missing skills" value={j.match.missingSkills} /><Pills title="Relevant experience" value={j.match.relevantExperience} good /></section>}
        <section className="panel p-6">
          <div className="flex flex-wrap justify-between gap-4">
            <div><span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700">{j.source}</span><p className="mt-2 text-sm text-brand">{j.company}</p><h2 className="text-2xl font-semibold">{j.title}</h2><p className="mt-1 text-sm text-black/50">{j.location || 'Location not provided'}{j.salary && ` · ${j.salary}`}</p></div>
            {j.match && <div className="grid size-20 place-items-center rounded-full border-8 border-mint text-xl font-bold text-brand">{j.match.matchScore}%</div>}
          </div>
          {j.description.length < 600 && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">This looks like a short summary. For a better tailored resume, open the posting and paste the full description via “Add job”.</p>}
          <div className="mt-6 whitespace-pre-wrap text-sm leading-7 text-black/70">{j.description}</div>
        </section>
      </div>
      <aside className="panel h-fit space-y-2 p-5">
        <h3 className="font-semibold">Next steps</h3>
        <button className="btn-primary w-full" disabled={!!busy} onClick={tailor}><Sparkles size={16} />{busy === 'resume' ? 'Tailoring… (≈30s)' : resume ? 'Regenerate tailored resume' : 'Create tailored resume'}</button>
        <button className="btn-secondary w-full" disabled={!!busy} onClick={analyze}>{busy === 'analyze' ? 'Analyzing…' : j.match ? 'Re-check match' : 'Check match'}</button>
        {j.applicationUrl && <a className="btn-secondary w-full" href={j.applicationUrl} target="_blank" rel="noreferrer"><ExternalLink size={16} />Open posting to apply</a>}
        <label className="flex items-center gap-2 pt-2 text-sm"><input type="checkbox" checked={j.status === 'APPLIED'} disabled={!!busy} onChange={applied} />I applied to this job</label>
        {j.status !== 'APPLIED' && <button className="btn-secondary w-full" disabled={!!busy} onClick={skip}>{j.status === 'SKIPPED' ? 'Un-skip' : 'Skip (not interested)'}</button>}
        <button className="flex items-center gap-1 pt-2 text-xs text-red-600" onClick={remove}><Trash2 size={13} />Delete job</button>
        {msg && <p className="pt-2 text-sm text-brand">{msg}</p>}
      </aside>
    </div>
  </>;
}

function ResumePreview({ jobId, resume, reload }: { jobId: number; resume: any; reload: () => Promise<void> }) {
  const [content, setContent] = useState<any>(() => JSON.parse(resume.content));
  const [editing, setEditing] = useState(false);
  const [msg, setMsg] = useState('');
  const notes: string[] = (() => { try { return JSON.parse(resume.changes).notes ?? []; } catch { return []; } })();
  const save = async () => { try { await api(`/jobs/${jobId}/resumes/${resume.id}`, { method: 'PUT', body: JSON.stringify({ content }) }); setEditing(false); await reload(); } catch (e: any) { setMsg(e.message); } };
  const download = async (format: string) => {
    try {
      const response = await fetch(`/api/jobs/${jobId}/resumes/${resume.id}/download/${format}`);
      if (!response.ok) throw new Error('Download failed');
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a'); link.href = url; link.download = `${(content.name || 'resume').replace(/\s+/g, '_')}-${jobId}-v${resume.version}.${format}`; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e: any) { setMsg(e.message); }
  };
  return <section className="panel p-6">
    <div className="flex flex-wrap justify-between gap-3">
      <div><h3 className="font-semibold">Tailored resume · v{resume.version}</h3>{notes.length > 0 && <ul className="mt-1 list-disc pl-5 text-xs text-black/55">{notes.map(n => <li key={n}>{n}</li>)}</ul>}</div>
      <div className="flex flex-wrap gap-2">
        {['pdf', 'docx'].map(f => <button key={f} className="btn-secondary" onClick={() => void download(f)}>Download {f.toUpperCase()}</button>)}
        <button className="btn-secondary" onClick={() => setEditing(!editing)}>{editing ? 'Cancel' : 'Edit'}</button>
        {editing && <button className="btn-primary" onClick={save}>Save as new version</button>}
      </div>
    </div>
    <div className="mt-4 space-y-4 rounded-xl border border-black/8 p-5 text-sm">
      <div><h2 className="text-xl font-bold">{content.name}</h2><p className="text-xs text-black/45">{content.contact}</p></div>
      <div><h4 className="text-xs font-bold">SUMMARY</h4>{editing ? <textarea className="input mt-2 min-h-28" value={content.summary} onChange={e => setContent({ ...content, summary: e.target.value })} /> : <p className="mt-1 leading-6">{content.summary}</p>}</div>
      <div><h4 className="text-xs font-bold">SKILLS</h4><p className="mt-1">{content.skills.join(' • ')}</p></div>
      <div><h4 className="text-xs font-bold">EXPERIENCE</h4>{content.employments.map((e: any, i: number) => <div key={i} className="mt-2"><p className="font-semibold">{e.title} — {e.company} <span className="font-normal text-black/45">{[e.startDate, e.current ? 'Present' : e.endDate].filter(Boolean).join(' – ')}</span></p>{editing ? <textarea className="input mt-1 min-h-24" value={e.description} onChange={ev => setContent({ ...content, employments: content.employments.map((x: any, n: number) => n === i ? { ...x, description: ev.target.value } : x) })} /> : <p className="whitespace-pre-wrap leading-6 text-black/70">{e.description}</p>}</div>)}</div>
      {content.projects.length > 0 && <div><h4 className="text-xs font-bold">PROJECTS</h4>{content.projects.map((p: any, i: number) => <p key={i} className="mt-1"><b>{p.name}</b> — {p.description} <span className="text-black/45">{p.technologies}</span></p>)}</div>}
    </div>
    {msg && <p className="mt-3 text-sm text-red-600">{msg}</p>}
  </section>;
}

function Pills({ title, value, good = false }: { title: string; value: string; good?: boolean }) {
  const parts = value?.split('|').filter(Boolean) || [];
  return <div className="mt-5"><p className="text-xs font-semibold uppercase text-black/40">{title}</p><div className="mt-2 flex flex-wrap gap-2">{parts.length ? parts.map(x => <span className={`rounded-full px-3 py-1 text-xs ${good ? 'bg-mint text-brand' : 'bg-amber-50 text-amber-800'}`} key={x}>{x}</span>) : <span className="text-sm text-black/40">None identified</span>}</div></div>;
}

function ProfilePage({ done }: { done: () => void }) {
  const [p, setP] = useState<Profile>();
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { api<Profile>('/profile').then(setP); }, []);
  if (!p) return <p>Loading…</p>;
  const set = (k: string, v: any) => setP({ ...p, [k]: v });
  const save = async (next: Profile = p) => { const saved = await api<Profile>('/profile', { method: 'PUT', body: JSON.stringify(next) }); setP(saved); return saved; };
  const uploadResume = async (file?: File) => {
    if (!file) return;
    setBusy(true); setMsg('Reading your resume…');
    const form = new FormData(); form.append('resume', file);
    try {
      const { structured: x, usedAI, aiError } = await apiForm<any>('/profile/resume-extract', form);
      // Only overwrite fields the resume actually provided.
      const filled = Object.fromEntries(['fullName', 'email', 'phone', 'location', 'linkedInUrl', 'professionalSummary', 'careerGoals', 'currentLearning', 'skills', 'employments', 'projects', 'certifications', 'education', 'achievements']
        .filter(k => Array.isArray(x[k]) ? x[k].length : x[k]).map(k => [k, x[k]]));
      const preferences = { ...p.preferences, ...(x.targetRoles && { roles: x.targetRoles }), ...(x.preferredLocations && { locations: x.preferredLocations }) };
      await save({ ...p, ...filled, preferences });
      setMsg(usedAI ? 'Profile filled from your resume and saved. Review it below, then find jobs.' : `Only basic details could be read without AI (${aiError}). Fill in the rest below and save.`);
    } catch (e: any) { setMsg(e.message); } finally { setBusy(false); }
  };
  const saveClick = async () => { try { await save(); setMsg('Profile saved.'); } catch (e: any) { setMsg(e.message); } };
  return <div className="mx-auto max-w-4xl">
    <section className="search-hero rounded-3xl p-6 text-white">
      <h2 className="text-xl font-semibold">{isEmptyProfile(p) ? 'Start by uploading your resume' : 'Your profile'}</h2>
      <p className="mt-1 text-sm text-white/70">The AI reads your resume and fills in who you are, your experience, skills, projects and what you're learning. This profile drives job matching and every tailored resume.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <label className={`btn cursor-pointer bg-white text-ink ${busy ? 'opacity-50' : ''}`}><Upload size={16} />{busy ? 'Reading…' : 'Upload resume (PDF/DOCX)'}<input className="hidden" type="file" disabled={busy} accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onChange={e => { void uploadResume(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {!isEmptyProfile(p) && <button className="btn border border-white/25 bg-white/10 text-white" onClick={done}><Search size={16} />Find matching jobs</button>}
      </div>
      {msg && <p className="mt-3 text-sm">{msg}</p>}
    </section>
    <section className="panel mt-6 p-6"><h3 className="font-semibold">About you</h3><div className="mt-4 grid gap-4 sm:grid-cols-2">
      <Field label="Full name" value={p.fullName} set={v => set('fullName', v)} /><Field label="Email" value={p.email} set={v => set('email', v)} />
      <Field label="Phone" value={p.phone} set={v => set('phone', v)} /><Field label="Location" value={p.location} set={v => set('location', v)} />
      <Field label="LinkedIn / GitHub links" value={p.linkedInUrl} set={v => set('linkedInUrl', v)} /><Field label="Notice period" value={p.noticePeriod} set={v => set('noticePeriod', v)} />
    </div></section>
    <section className="panel mt-5 p-6"><h3 className="font-semibold">What you're looking for</h3><div className="mt-4 grid gap-4 sm:grid-cols-2">
      <Field label="Target roles (comma separated)" value={p.preferences?.roles} set={v => set('preferences', { ...p.preferences, roles: v })} />
      <Field label="Cities (add Remote for remote jobs)" value={p.preferences?.locations} set={v => set('preferences', { ...p.preferences, locations: v })} />
    </div></section>
    <TextSection title="Professional summary" value={p.professionalSummary} set={v => set('professionalSummary', v)} />
    <TextSection title="Currently learning" value={p.currentLearning} set={v => set('currentLearning', v)} />
    <TextSection title="Career goals" value={p.careerGoals} set={v => set('careerGoals', v)} />
    <EditableList title="Skills" rows={p.skills} fields={['name', 'category']} set={v => set('skills', v)} />
    <EditableList title="Experience" rows={p.employments} fields={['title', 'company', 'startDate', 'endDate', 'description']} set={v => set('employments', v)} />
    <EditableList title="Projects" rows={p.projects} fields={['name', 'technologies', 'description']} set={v => set('projects', v)} />
    <EditableList title="Education" rows={p.education} fields={['institution', 'degree', 'field', 'dates']} set={v => set('education', v)} />
    <EditableList title="Certifications" rows={p.certifications} fields={['name', 'issuer', 'date']} set={v => set('certifications', v)} />
    <EditableList title="Achievements" rows={p.achievements} fields={['description']} set={v => set('achievements', v)} />
    <div className="sticky bottom-4 mt-5 flex justify-end"><button className="btn-primary shadow-lg" onClick={saveClick}>Save profile</button></div>
  </div>;
}

function TextSection({ title, value, set }: { title: string; value: string; set: (v: string) => void }) {
  return <section className="panel mt-5 p-6"><h3 className="font-semibold">{title}</h3><textarea className="input mt-4 min-h-24" value={value} onChange={e => set(e.target.value)} /></section>;
}

function EditableList({ title, rows, fields, set }: { title: string; rows: any[]; fields: string[]; set: (v: any[]) => void }) {
  return <section className="panel mt-5 p-6">
    <div className="flex justify-between"><h3 className="font-semibold">{title} <span className="text-sm font-normal text-black/40">({rows.length})</span></h3><button className="text-sm font-semibold text-brand" onClick={() => set([...rows, Object.fromEntries(fields.map(f => [f, '']))])}>+ Add</button></div>
    <div className="mt-4 space-y-3">{rows.map((r, i) => <div className="grid gap-2 rounded-xl border border-black/8 p-3 sm:grid-cols-2" key={r.id ?? i}>
      {fields.map(f => f === 'description'
        ? <label key={f} className="block text-sm font-medium sm:col-span-2">Description<textarea className="input mt-1 min-h-20" value={r[f] || ''} onChange={e => set(rows.map((x, n) => n === i ? { ...x, [f]: e.target.value } : x))} /></label>
        : <Field key={f} label={f.replace(/([A-Z])/g, ' $1')} value={r[f] || ''} set={v => set(rows.map((x, n) => n === i ? { ...x, [f]: v } : x))} />)}
      <button className="text-left text-xs text-red-600" onClick={() => set(rows.filter((_, n) => n !== i))}>Remove</button>
    </div>)}</div>
  </section>;
}

function Field({ label, value, set }: { label: string; value: string; set: (v: string) => void }) {
  return <label className="block text-sm font-medium capitalize">{label}<input className="input mt-1" value={value || ''} onChange={e => set(e.target.value)} /></label>;
}
