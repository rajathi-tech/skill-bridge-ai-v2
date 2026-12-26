import { useEffect, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { AppShell } from '../../components/AppShell';
import { useAuth } from '../../context/AuthContext';
import { apiFetch } from '../../lib/firebase';
import type { StudentSkill } from '../../types';

const SUGGESTED_SKILLS = [
  'React',
  'TypeScript',
  'JavaScript',
  'Node.js',
  'SQL',
  'PostgreSQL',
  'Python',
  'Machine Learning',
  'Data Structures',
  'REST APIs',
  'Docker',
  'Git',
  'CI/CD',
  'System Design',
  'Communication',
];

export function StudentProfilePage() {
  const { dbUser, studentProfile, refreshMe } = useAuth();

  const [fullName, setFullName] = useState(dbUser?.fullName ?? '');
  const [college, setCollege] = useState(studentProfile?.college ?? '');
  const [degree, setDegree] = useState(studentProfile?.degree ?? 'B.Tech');
  const [branch, setBranch] = useState(studentProfile?.branch ?? '');
  const [graduationYear, setGraduationYear] = useState(studentProfile?.graduationYear ?? 2027);
  const [cgpa, setCgpa] = useState(studentProfile?.cgpa ?? 0);
  const [targetRole, setTargetRole] = useState(studentProfile?.targetRole ?? '');
  const [bio, setBio] = useState(studentProfile?.bio ?? '');
  const [resumeUrl, setResumeUrl] = useState(studentProfile?.resumeUrl ?? '');
  const [resumeText, setResumeText] = useState(studentProfile?.resumeText ?? '');
  const [interestsText, setInterestsText] = useState(
    (studentProfile?.interests ?? []).join(', '),
  );
  const [skills, setSkills] = useState<StudentSkill[]>(studentProfile?.skills ?? []);
  const [newSkillName, setNewSkillName] = useState('');
  const [newSkillLevel, setNewSkillLevel] = useState(3);

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    setFullName(dbUser?.fullName ?? '');
    if (studentProfile) {
      setCollege(studentProfile.college);
      setDegree(studentProfile.degree || 'B.Tech');
      setBranch(studentProfile.branch);
      setGraduationYear(studentProfile.graduationYear || 2027);
      setCgpa(studentProfile.cgpa || 0);
      setTargetRole(studentProfile.targetRole);
      setBio(studentProfile.bio);
      setResumeUrl(studentProfile.resumeUrl);
      setResumeText(studentProfile.resumeText);
      setInterestsText((studentProfile.interests ?? []).join(', '));
      setSkills(studentProfile.skills ?? []);
    }
  }, [dbUser, studentProfile]);

  const addSkill = (name: string, level: number) => {
    const clean = name.trim();
    if (!clean) return;
    setSkills((prev) => {
      const idx = prev.findIndex((s) => s.name.toLowerCase() === clean.toLowerCase());
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { name: clean, level };
        return copy;
      }
      return [...prev, { name: clean, level }];
    });
    setNewSkillName('');
  };

  const removeSkill = (name: string) => {
    setSkills((prev) => prev.filter((s) => s.name !== name));
  };

  const updateSkillLevel = (name: string, level: number) => {
    setSkills((prev) => prev.map((s) => (s.name === name ? { ...s, level } : s)));
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const interests = interestsText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await apiFetch('/api/student/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName: fullName.trim() || undefined,
          college,
          degree,
          branch,
          graduationYear: Number(graduationYear),
          cgpa: Number(cgpa),
          skills,
          interests,
          resumeUrl,
          resumeText,
          bio,
          targetRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save profile.');
      await refreshMe();
      setMessage({
        type: 'ok',
        text: `Profile saved. Updated readiness score: ${data.profile?.readinessScore ?? 0}%.`,
      });
    } catch (err) {
      setMessage({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to save profile.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell breadcrumb="Student Workspace" title="Profile, Skills & Resume">
      <form onSubmit={handleSave} className="space-y-6 max-w-4xl">
        {message && (
          <div
            className={`px-4 py-3 text-sm rounded-md border ${
              message.type === 'ok'
                ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]'
                : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* Education */}
        <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Education &amp; identity</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Used by recruiters when reviewing shortlisted candidates.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Full name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">College / University</label>
              <input
                type="text"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                placeholder="e.g. Anna University"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Degree</label>
              <input
                type="text"
                value={degree}
                onChange={(e) => setDegree(e.target.value)}
                placeholder="B.Tech / B.E. / MCA"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Department / Branch</label>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="Computer Science & Engineering"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Graduation year</label>
              <input
                type="number"
                min={2020}
                max={2035}
                value={graduationYear}
                onChange={(e) => setGraduationYear(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">CGPA (out of 10)</label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={10}
                value={cgpa}
                onChange={(e) => setCgpa(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Target role</label>
              <input
                type="text"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Full-Stack Software Engineer Intern"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Career interests (comma-separated)
              </label>
              <input
                type="text"
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
                placeholder="Platform Engineering, Applied AI, Data"
                className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Short bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Summarize your technical focus, notable projects, and internship goals..."
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>
        </section>

        {/* Skill Matrix */}
        <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">Technical &amp; soft skills</h2>
            <p className="text-xs text-[#64748B] mt-0.5">
              Rate each skill from 1 (beginner) to 5 (advanced). Your internship match scores update automatically.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={newSkillName}
              onChange={(e) => setNewSkillName(e.target.value)}
              placeholder="Add skill (e.g. React, SQL, Python)"
              className="flex-1 px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSkill(newSkillName, newSkillLevel);
                }
              }}
            />
            <select
              value={newSkillLevel}
              onChange={(e) => setNewSkillLevel(Number(e.target.value))}
              className="px-3 py-2 text-sm border border-[#CBD5E1] rounded-md bg-white"
            >
              <option value={1}>Level 1 · Familiar</option>
              <option value={2}>Level 2 · Basic</option>
              <option value={3}>Level 3 · Intermediate</option>
              <option value={4}>Level 4 · Proficient</option>
              <option value={5}>Level 5 · Advanced</option>
            </select>
            <button
              type="button"
              onClick={() => addSkill(newSkillName, newSkillLevel)}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#1D4ED8] bg-[#EFF6FF] hover:bg-[#DBEAFE] rounded-md transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </div>

          {/* Quick Add Row */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#64748B]">
            <span>Quick add:</span>
            {SUGGESTED_SKILLS.filter(
              (s) => !skills.some((ex) => ex.name.toLowerCase() === s.toLowerCase()),
            )
              .slice(0, 8)
              .map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => addSkill(s, 3)}
                  className="text-[#1D4ED8] hover:underline font-medium"
                >
                  + {s}
                </button>
              ))}
          </div>

          {skills.length === 0 ? (
            <p className="text-sm text-[#64748B] py-4 border-t border-[#E2E8F0]">
              No skills added yet. Add at least 4–6 core skills to calculate strong matches.
            </p>
          ) : (
            <div className="divide-y divide-[#E2E8F0] border-t border-[#E2E8F0]">
              {skills.map((skill) => (
                <div
                  key={skill.name}
                  className="py-3 flex items-center justify-between gap-4"
                >
                  <span className="text-sm font-medium text-[#0F172A]">{skill.name}</span>
                  <div className="flex items-center gap-3">
                    <div className="inline-flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => updateSkillLevel(skill.name, lvl)}
                          className={`w-7 h-7 text-xs font-mono rounded transition-colors ${
                            skill.level >= lvl
                              ? 'bg-[#1D4ED8] text-white'
                              : 'bg-[#F1F5F9] text-[#64748B] hover:bg-[#E2E8F0]'
                          }`}
                          aria-label={`Set ${skill.name} level to ${lvl}`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => removeSkill(skill.name)}
                      className="p-1.5 text-[#64748B] hover:text-[#B91C1C]"
                      aria-label={`Remove ${skill.name}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Resume */}
        <section className="bg-white border border-[#E2E8F0] rounded-lg p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A]">Resume &amp; portfolio</h2>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Resume link (PDF / Google Drive / portfolio URL)
            </label>
            <input
              type="url"
              value={resumeUrl}
              onChange={(e) => setResumeUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Resume summary / highlights
            </label>
            <textarea
              rows={4}
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              placeholder="Paste key projects, internship experience, achievements, or certifications..."
              className="w-full px-3 py-2 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>
        </section>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors"
          >
            {saving ? 'Saving profile...' : 'Save profile & recalculate matches'}
          </button>
        </div>
      </form>
    </AppShell>
  );
}
