# Job Agent

> A self-hosted AI agent that reads your resume, hunts live jobs across LinkedIn, Naukri, Wellfound and remote boards, ranks them against your profile, and drafts a tailored ATS resume (PDF + DOCX) for the best matches. You stay in control: nothing is applied without your click.

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Express](https://img.shields.io/badge/Express_5-000000?logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)
![OpenAI](https://img.shields.io/badge/OpenAI_Responses_API-412991?logo=openai&logoColor=white)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

## How it works

1. **Upload your resume.** The AI reads it and fills in your profile: contact details, summary, experience, skills, projects, education, certifications, what you're learning, and the roles you fit.
2. **Find jobs.** One paid OpenAI web search per hunt finds live postings on LinkedIn, Naukri, Instahyre, Cutshort, Wellfound and company career pages. Free boards run once per target role: Himalayas (remote jobs open to India), Remotive and Jobicy. Only onsite/hybrid jobs in your cities (Profile → Cities, e.g. `Jaipur, Gurgaon, Remote`; Gurgaon = Gurugram) and remote jobs open to India are kept. Every result is ranked against your profile.
3. **Review drafts.** After each hunt the agent writes a tailored resume (ATS layout, PDF + DOCX) for the top 3 matches above your minimum score. They appear under **Ready for review**. It uses only facts from your profile.
4. **Decide.** Open the posting, apply with the drafted resume, and tick "I applied", or press **Skip**.

With `ENABLE_SCHEDULED_DISCOVERY=true` the hunt also runs by itself every 12 hours while `npm run dev` is running.

## Tech stack

- **Frontend:** React 19 + Vite + TypeScript (`apps/web`)
- **Backend:** Express 5 + TypeScript, Zod validation (`apps/api`)
- **Data:** Prisma ORM on SQLite, local file storage for generated resumes
- **AI:** OpenAI Responses API with the `web_search` tool, structured JSON output, a monthly budget guard, and deterministic keyword fallbacks when no key is set
- **Documents:** `pdfkit` and `docx` for ATS-friendly resume output
- **Tests:** Vitest (matching, job de-duplication, resume parsing)

```
apps/
  api/   Express API: resume parsing, job discovery, matching, resume tailoring, scheduler
  web/   React UI: profile, job list, review queue
```

## Setup

Requires Node.js 22.12+.

```bash
cp .env.example apps/api/.env      # then put your OPENAI_API_KEY in apps/api/.env
npm run setup
npm run dev
```

Open http://localhost:5173. The app opens on the Profile page; upload your resume there first.

## Configuration (`apps/api/.env`)

| Variable | Purpose |
| --- | --- |
| `OPENAI_API_KEY` | Required for resume parsing, web job search, AI matching and resume tailoring. Without it, the app falls back to basic keyword versions and shows a banner explaining why. |
| `OPENAI_MODEL` | Any model your key can use that supports the Responses API and the `web_search` tool. |
| `DATABASE_URL`, `PORT`, `WEB_ORIGIN` | Local defaults work as is. |
| `OPENAI_INPUT_COST_PER_MILLION`, `OPENAI_OUTPUT_COST_PER_MILLION`, `OPENAI_WEB_SEARCH_COST_PER_CALL` | Set these to your model's prices to enforce the $5/month AI budget guard. Web search is billed per call, on top of tokens. |
| `ENABLE_SCHEDULED_DISCOVERY` | `true` runs the hunt every 12 hours while the app is running. |

Restart `npm run dev` after editing `.env`.

## Notes

- **LinkedIn and Naukri** have no public jobs API and block scraping. The agent finds their public listings through web search. Web search sometimes returns only a short summary of a posting. For the best tailored resume, open the posting, copy the full description, and use **Add job**.
- **Cost:** per hunt there is 1 web search, about 8 short AI match calls (the rest get a free keyword score) and up to 3 resume drafts. You can also tailor resumes by hand.
- **Your data stays local:** your profile and jobs are stored in SQLite (`apps/api/prisma/dev.db`), and generated resumes are saved in `apps/api/storage/`.
- **Tests:** `npm test`

## Contributing

Issues and pull requests are welcome. Run `npm test` before opening a PR.

## License

[MIT](LICENSE)
