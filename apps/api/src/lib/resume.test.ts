import { describe, expect, it } from 'vitest';
import { buildResumeContent, mergeTailored } from './resume.js';
import { profileFacts } from './uploads.js';
import { parseJsonLoose } from './ai.js';

const profile = {
  fullName: 'Asha Rao', email: 'asha@example.com', phone: '', location: 'Pune', linkedInUrl: '', professionalSummary: 'Backend engineer.',
  skills: [{ name: 'Node.js' }, { name: 'PostgreSQL' }], projects: [{ name: 'Tracker', description: 'Stock tracker', technologies: 'Redis' }],
  employments: [{ title: 'Engineer', company: 'Acme', startDate: '2022', endDate: '', current: true, description: 'Built APIs' }], certifications: [], education: []
};
const job = { title: 'Node Engineer', description: 'Node.js APIs' };
const base = buildResumeContent(profile, job, { matchingSkills: 'Node.js', relevantExperience: '' });

describe('mergeTailored', () => {
  it('keeps identity and employers from the profile and drops invented skills', () => {
    const { content } = mergeTailored(profile, base, {
      name: 'Someone Else', contact: 'fake@x.com', summary: 'Backend engineer focused on Node.js APIs for fintech.',
      skills: ['PostgreSQL', 'Kubernetes', 'node.js'], employments: [{ index: 0, description: '- Built Node.js APIs' }, { index: 5, description: 'ghost job' }], projects: [{ index: 0 }]
    });
    expect(content.name).toBe('Asha Rao');
    expect(content.contact).toContain('asha@example.com');
    expect(content.skills.slice(0, 2)).toEqual(['PostgreSQL', 'Node.js']);
    expect(content.skills).not.toContain('Kubernetes');
    expect(content.employments).toHaveLength(1);
    expect(content.employments[0]).toMatchObject({ company: 'Acme', description: '- Built Node.js APIs' });
  });
  it('falls back to the deterministic resume when AI output is unusable', () => {
    expect(mergeTailored(profile, base, null).content).toBe(base);
    expect(mergeTailored(profile, base, { summary: null }).content).toBe(base);
  });
});

describe('resume extraction schema', () => {
  it('accepts nulls from the model instead of rejecting the whole result', () => {
    const r = profileFacts.parse({ fullName: 'Asha', email: null, currentLearning: 'LangChain', skills: [{ name: 'Go', category: null }], employments: [{ company: 'Acme', title: null, current: null }], projects: null });
    expect(r).toMatchObject({ email: '', currentLearning: 'LangChain', skills: [{ name: 'Go', category: '' }], projects: [] });
    expect(r.employments[0]).toMatchObject({ title: '', current: false });
  });
  it('parses JSON wrapped in prose or code fences', () => expect(parseJsonLoose('Here:\n```json\n{"jobs":[1]}\n```')).toEqual({ jobs: [1] }));
});

describe('tolerates common model type slips', () => {
  it('keeps the rest of the profile when one item is malformed', () => {
    const r = profileFacts.parse({ fullName: 'Asha', skills: [{ name: '' }, { name: 'Go' }, 'junk'], projects: [{ name: 'P', technologies: ['Go', 'Redis'], description: ['a', 'b'] }], employments: [{ company: 'Acme', description: ['- one', '- two'], current: 'true' }] });
    expect(r.skills).toEqual([{ name: 'Go', category: '' }]);
    expect(r.projects[0]).toMatchObject({ technologies: 'Go, Redis', description: 'a\nb' });
    expect(r.employments[0]).toMatchObject({ description: '- one\n- two', current: true });
  });
  it('accepts string indexes and array bullets in the tailoring output, ignoring null indexes', () => {
    const { content } = mergeTailored(profile, base, { summary: 'Backend engineer focused on Node.js APIs for fintech.', skills: ['Node.js'], employments: [{ index: '0', description: ['- a', '- b'] }, { index: null, description: 'x' }], projects: [{ index: '0' }] });
    expect(content.employments[0].description).toBe('- a\n- b');
    expect(content.projects).toHaveLength(1);
  });
});
