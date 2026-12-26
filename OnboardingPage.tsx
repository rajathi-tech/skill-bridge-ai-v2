import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, GraduationCap } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/firebase';

export function OnboardingPage() {
  const { dbUser, refreshMe, signOut } = useAuth();
  const navigate = useNavigate();

  const [role, setRole] = useState<'student' | 'recruiter'>('student');
  const [fullName, setFullName] = useState(dbUser?.fullName ?? '');
  const [college, setCollege] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiFetch('/api/auth/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          fullName: fullName.trim(),
          role,
          college: role === 'student' ? college.trim() : undefined,
          companyName: role === 'recruiter' ? companyName.trim() : undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Could not complete setup.');
      }
      await refreshMe();
      navigate(role === 'recruiter' ? '/recruiter' : '/app');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center px-6 py-12">
      <div className="w-full max-w-xl bg-white border border-[#E2E8F0] rounded-lg p-8">
        <div className="flex items-center justify-between mb-6">
          <span className="text-lg font-bold text-[#0F172A]">SkillBridge AI</span>
          <button
            type="button"
            onClick={signOut}
            className="text-xs font-medium text-[#64748B] hover:text-[#0F172A]"
          >
            Sign out
          </button>
        </div>

        <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">
          Choose your workspace role
        </h1>
        <p className="mt-1.5 text-sm text-[#475569]">
          Signed in as {dbUser?.email}. Select how you will use SkillBridge AI.
        </p>

        {error && (
          <div className="mt-5 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] text-sm text-[#991B1B] rounded-md">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setRole('student')}
              className={`p-4 text-left border rounded-md transition-colors ${
                role === 'student'
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <GraduationCap
                className={`w-5 h-5 mb-2 ${role === 'student' ? 'text-[#1D4ED8]' : 'text-[#64748B]'}`}
              />
              <p className="text-sm font-semibold text-[#0F172A]">Student</p>
              <p className="text-xs text-[#64748B] mt-1">
                Match skills to internships, close gaps, and practice mock interviews.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setRole('recruiter')}
              className={`p-4 text-left border rounded-md transition-colors ${
                role === 'recruiter'
                  ? 'border-[#1D4ED8] bg-[#EFF6FF]'
                  : 'border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]'
              }`}
            >
              <Briefcase
                className={`w-5 h-5 mb-2 ${role === 'recruiter' ? 'text-[#1D4ED8]' : 'text-[#64748B]'}`}
              />
              <p className="text-sm font-semibold text-[#0F172A]">Recruiter</p>
              <p className="text-xs text-[#64748B] mt-1">
                Post internship listings and review skill-ranked candidates.
              </p>
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1.5">
              Full name
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Ananya Sharma"
              className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>

          {role === 'student' ? (
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                College / University
              </label>
              <input
                type="text"
                value={college}
                onChange={(e) => setCollege(e.target.value)}
                placeholder="National Institute of Technology"
                className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
          ) : (
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                Company / Organization
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Kestrel Cloud Systems"
                className="w-full px-3.5 py-2.5 text-sm border border-[#CBD5E1] rounded-md focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 text-sm font-semibold text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:opacity-60 rounded-md transition-colors"
          >
            {submitting ? 'Setting up workspace...' : 'Continue to dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
}
