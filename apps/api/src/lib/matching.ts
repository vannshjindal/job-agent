export type MatchInput = {
  job: { title: string; description: string; requiredSkills?: string; location?: string; workMode?: string };
  profile: { skills: { name: string }[]; projects: { name: string; description: string; technologies: string }[]; professionalSummary: string; preferences?: { roles: string; locations: string; workModes: string; desiredSkills: string } | null };
};

const terms = (s: string) => new Set(s.toLowerCase().split(/[^a-z0-9+#.]+/).filter(x => x.length > 1));

export function deterministicMatch({ job, profile }: MatchInput) {
  const jobText = terms(`${job.title} ${job.description} ${job.requiredSkills ?? ''}`);
  const skills = profile.skills.map(s => s.name);
  const matchingSkills = skills.filter(s => [...terms(s)].every(t => jobText.has(t)));
  const explicitRequired = (job.requiredSkills ?? '').split(',').map(s => s.trim()).filter(Boolean);
  const missingSkills = explicitRequired.filter(s => !skills.some(p => p.toLowerCase() === s.toLowerCase()));
  const skillScore = skills.length ? Math.min(55, Math.round((matchingSkills.length / Math.min(skills.length, 10)) * 55)) : 0;
  const preferredRoles = terms(profile.preferences?.roles ?? '');
  const titleTerms = terms(job.title);
  const roleOverlap = [...titleTerms].filter(t => preferredRoles.has(t)).length;
  const roleScore = Math.min(20, roleOverlap * 7);
  const relevantProjects = profile.projects.filter(p => [...terms(`${p.description} ${p.technologies}`)].some(t => jobText.has(t))).slice(0, 4).map(p => p.name);
  const projectScore = Math.min(15, relevantProjects.length * 4);
  const desired = [...terms(profile.preferences?.desiredSkills ?? '')].filter(t => jobText.has(t));
  const growthScore = Math.min(10, desired.length * 2);
  // Keywords cannot judge seniority, so senior/lead titles never look like strong matches before the AI checks them.
  const seniorCap = /\b(senior|sr\.?|lead|staff|principal|architect|head|director|manager)\b/i.test(job.title) ? 50 : 100;
  const matchScore = Math.max(0, Math.min(seniorCap, skillScore + roleScore + projectScore + growthScore));
  const recommendation = matchScore >= 75 ? 'Strong Match' : matchScore >= 50 ? 'Possible Match' : 'Weak Match';
  return {
    matchScore, recommendation, matchingSkills, missingSkills,
    relevantExperience: relevantProjects,
    concerns: missingSkills.length ? [`Missing ${missingSkills.length} explicitly listed skill(s)`] : [],
    reasoning: `${matchingSkills.length} profile skills align; ${relevantProjects.length} project(s) appear relevant. Deterministic scores are intentionally conservative.`,
    resumeKeywords: [...new Set([...matchingSkills, ...explicitRequired.filter(s => !missingSkills.includes(s))])].slice(0, 15)
  };
}
