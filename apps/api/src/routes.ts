import { Router } from 'express';
import path from 'node:path';
import multer from 'multer';
import { z } from 'zod';
import { prisma } from './db.js';
import { aiUnavailableReason } from './lib/ai.js';
import { cleanText, contentHash, normalizedJobKey } from './lib/jobs.js';
import { writeResumeFiles } from './lib/resume.js';
import { extractResume } from './lib/uploads.js';
import { PROFILE_ID, draftResume, loadProfile, matchJob, profileInclude, runHunt, scoreNewJobs } from './lib/pipeline.js';

export const router = Router();
const profileId = PROFILE_ID;
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });
const presentJob = (job: any) => { const { matches, ...rest } = job; return { ...rest, match: matches?.[0] ?? null }; };

router.get('/health', async (_req, res) => res.json({ ok: true, aiError: await aiUnavailableReason() }));

router.get('/profile', async (_req, res) => res.json(await loadProfile()));

const childSchema = z.object({ id: z.number().optional() }).passthrough();
const profileSchema = z.object({
  fullName: z.string().max(120), email: z.string().max(200), phone: z.string().max(50), location: z.string().max(120), linkedInUrl: z.string().max(500),
  professionalSummary: z.string().max(5000), careerGoals: z.string().max(3000), currentLearning: z.string().max(3000), noticePeriod: z.string().max(120),
  employments: z.array(childSchema), skills: z.array(childSchema), projects: z.array(childSchema), certifications: z.array(childSchema), education: z.array(childSchema), achievements: z.array(childSchema), preferences: childSchema.nullable()
});

router.put('/profile', async (req, res) => {
  const parsed = profileSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const p: any = parsed.data;
  await loadProfile(); // make sure the row exists
  const result = await prisma.$transaction(async tx => {
    await Promise.all([tx.employmentHistory.deleteMany({ where: { profileId } }), tx.skill.deleteMany({ where: { profileId } }), tx.project.deleteMany({ where: { profileId } }), tx.certification.deleteMany({ where: { profileId } }), tx.education.deleteMany({ where: { profileId } }), tx.achievement.deleteMany({ where: { profileId } })]);
    const cleanRows = (rows: any[]): any[] => rows.map(({ id, profileId, ...x }) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'string' ? cleanText(v, 5000) : v])) as any);
    // Skill names are unique per profile; keep the first of any case-insensitive duplicates.
    const skills = [...new Map(cleanRows(p.skills).filter((s: any) => s.name).map((s: any) => [s.name.toLowerCase(), s])).values()];
    return tx.userProfile.update({ where: { id: profileId }, data: {
      fullName: cleanText(p.fullName, 120), email: cleanText(p.email, 200), phone: cleanText(p.phone, 50), location: cleanText(p.location, 120), linkedInUrl: cleanText(p.linkedInUrl, 500), professionalSummary: cleanText(p.professionalSummary, 5000), careerGoals: cleanText(p.careerGoals, 3000), currentLearning: cleanText(p.currentLearning, 3000), noticePeriod: cleanText(p.noticePeriod, 120),
      employments: { create: cleanRows(p.employments) }, skills: { create: skills }, projects: { create: cleanRows(p.projects) }, certifications: { create: cleanRows(p.certifications) }, education: { create: cleanRows(p.education) }, achievements: { create: cleanRows(p.achievements) },
      preferences: p.preferences ? { upsert: { create: cleanRows([p.preferences])[0], update: cleanRows([p.preferences])[0] } } : undefined
    }, include: profileInclude });
  });
  // Profile changed, so every stored score is stale: rescore all jobs with the free keyword matcher.
  const all = await prisma.job.findMany({ select: { id: true } });
  await scoreNewJobs(all.map(j => j.id), 0);
  res.json(result);
});

router.post('/profile/resume-extract', upload.single('resume'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Choose a PDF or DOCX resume.' });
  const allowed = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  if (!allowed.includes(req.file.mimetype)) return res.status(400).json({ error: 'Only PDF and DOCX files are supported.' });
  try { res.json(await extractResume(req.file.buffer, req.file.mimetype)); } catch (e: any) { res.status(400).json({ error: e.message }); }
});

router.get('/jobs', async (req, res) => {
  const q = cleanText(req.query.q, 100);
  const jobs = await prisma.job.findMany({ where: q ? { OR: [{ title: { contains: q } }, { company: { contains: q } }] } : {}, omit: { description: true }, include: { matches: { where: { profileId } } } });
  res.json(jobs.map(presentJob).sort((a, b) => (b.match?.matchScore ?? -1) - (a.match?.matchScore ?? -1)).slice(0, 200));
});
router.get('/jobs/:id', async (req, res) => { const job = await prisma.job.findUnique({ where: { id: Number(req.params.id) }, include: { matches: { where: { profileId } }, resumes: { where: { profileId }, orderBy: { version: 'desc' } } } }); job ? res.json(presentJob(job)) : res.status(404).json({ error: 'Job not found' }); });
router.delete('/jobs/:id', async (req, res) => { await prisma.job.deleteMany({ where: { id: Number(req.params.id) } }); res.json({ deleted: true }); });

const jobSchema = z.object({ title: z.string().min(2).max(200), company: z.string().min(2).max(200), description: z.string().min(20).max(30000), requiredSkills: z.string().max(3000).optional(), location: z.string().max(300).optional(), salary: z.string().max(300).optional(), applicationUrl: z.string().max(2000).optional() });
router.post('/jobs', async (req, res) => {
  const parsed = jobSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  const data: any = Object.fromEntries(Object.entries(parsed.data).map(([k, v]) => [k, cleanText(v, k === 'description' ? 30000 : 3000)]));
  const host = (() => { try { return new URL(data.applicationUrl).hostname; } catch { return ''; } })();
  data.source = host.includes('linkedin') ? 'LinkedIn' : host.includes('naukri') ? 'Naukri' : 'Manual';
  try {
    const job = await prisma.job.create({ data: { ...data, normalizedKey: normalizedJobKey(data.company, data.title, data.applicationUrl), contentHash: contentHash(data.description) } });
    res.status(201).json(job);
  } catch (e: any) { if (e.code === 'P2002') return res.status(409).json({ error: 'This job already exists.' }); throw e; }
});

router.post('/jobs/discover', async (req, res) => {
  const parsed = z.object({ query: z.string().max(300).default(''), location: z.string().max(200).default('') }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.flatten() });
  try { res.json(await runHunt(parsed.data.query, parsed.data.location)); } catch (e: any) { res.status(400).json({ error: e.message }); }
});

router.post('/jobs/:id/analyze', async (req, res) => {
  const [job, profile] = await Promise.all([prisma.job.findUnique({ where: { id: Number(req.params.id) } }), loadProfile()]);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  res.json(await matchJob(profile, job, true));
});

router.post('/jobs/:id/resume', async (req, res) => {
  const [job, profile] = await Promise.all([prisma.job.findUnique({ where: { id: Number(req.params.id) } }), loadProfile()]);
  if (!job) return res.status(404).json({ error: 'Job not found' });
  if (!profile.skills.length && !profile.employments.length) return res.status(409).json({ error: 'Upload your resume on the Profile page first.' });
  res.json(await draftResume(profile, job));
});

router.put('/jobs/:id/resumes/:resumeId', async (req, res) => {
  const id = Number(req.params.id);
  const original = await prisma.resumeVersion.findFirst({ where: { id: Number(req.params.resumeId), jobId: id, profileId } });
  if (!original) return res.status(404).json({ error: 'Resume not found' });
  const content = z.record(z.string(), z.any()).parse(req.body.content);
  const latest = await prisma.resumeVersion.aggregate({ where: { jobId: id, profileId }, _max: { version: true } });
  const version = (latest._max.version ?? 0) + 1;
  const files = await writeResumeFiles(content, `job-${id}-resume-v${version}`);
  res.json(await prisma.resumeVersion.create({ data: { jobId: id, profileId, version, content: JSON.stringify(content), changes: JSON.stringify({ notes: [`Edited by you from version ${original.version}`] }), ...files } }));
});

router.get('/jobs/:id/resumes/:resumeId/download/:format', async (req, res) => {
  const resume = await prisma.resumeVersion.findFirst({ where: { id: Number(req.params.resumeId), jobId: Number(req.params.id), profileId } });
  if (!resume) return res.status(404).json({ error: 'Resume not found' });
  res.download(path.resolve(req.params.format === 'pdf' ? resume.pdfPath : resume.docxPath));
});

router.post('/jobs/:id/applied', async (req, res) => {
  const id = Number(req.params.id);
  // skip: true hides the job from review; applied: false undoes either decision.
  const status = req.body.skip ? 'SKIPPED' : req.body.applied !== false ? 'APPLIED' : (await prisma.resumeVersion.count({ where: { jobId: id } })) ? 'RESUME_READY' : 'MATCHED';
  res.json(await prisma.job.update({ where: { id }, data: { status } }));
});
