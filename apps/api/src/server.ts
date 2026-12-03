import 'dotenv/config';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { prisma } from './db.js';
import { runHunt } from './lib/pipeline.js';
import { router } from './routes.js';

const app = express();
app.use(helmet()); app.use(cors({ origin: process.env.WEB_ORIGIN || 'http://localhost:5173' })); app.use(express.json({ limit: '1mb' })); app.use('/api', router);
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => { console.error(err); res.status(500).json({ error: 'Unexpected server error' }); });
app.listen(Number(process.env.PORT || 4000), () => console.log(`API listening on http://localhost:${process.env.PORT || 4000}`));

// Automatic hunt every 12h while the app runs. Gated on the last paid web search (not on boot),
// because `tsx watch` restarts the server on every file save.
if (process.env.ENABLE_SCHEDULED_DISCOVERY === 'true') {
  const EVERY_MS = 12 * 60 * 60 * 1000;
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      const last = await prisma.aIUsageLog.findFirst({ where: { operation: 'JOB_WEB_SEARCH' }, orderBy: { createdAt: 'desc' } });
      const lastHunt = await prisma.job.findFirst({ orderBy: { discoveredAt: 'desc' }, select: { discoveredAt: true } });
      const since = Math.max(last?.createdAt.getTime() ?? 0, lastHunt?.discoveredAt.getTime() ?? 0);
      if (Date.now() - since < EVERY_MS) return;
      const r = await runHunt();
      console.log(`Scheduled hunt: ${r.imported} new jobs, ${r.drafted} resumes drafted for review.`);
    } catch (e: any) { console.error('Scheduled hunt failed:', e.message); } finally { running = false; }
  };
  setTimeout(tick, 60_000); setInterval(tick, 60 * 60 * 1000);
}
