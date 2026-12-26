import { useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Briefcase,
  BookOpen,
  FileCheck2,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareText,
  ShieldCheck,
  UserCircle2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface NavItem {
  label: string;
  to: string;
  icon: typeof LayoutDashboard;
}

const studentNav: NavItem[] = [
  { label: 'Overview', to: '/app', icon: LayoutDashboard },
  { label: 'Internships', to: '/app/internships', icon: Briefcase },
  { label: 'Training Plan', to: '/app/training', icon: BookOpen },
  { label: 'Mock Interviews', to: '/app/interviews', icon: MessageSquareText },
  { label: 'Applications', to: '/app/applications', icon: FileCheck2 },
  { label: 'Profile & Skills', to: '/app/profile', icon: UserCircle2 },
];

const recruiterNav: NavItem[] = [
  { label: 'Hiring Overview', to: '/recruiter', icon: LayoutDashboard },
  { label: 'Applicants', to: '/recruiter/applicants', icon: Users },
];

const adminNav: NavItem[] = [
  { label: 'Placement Console', to: '/admin', icon: ShieldCheck },
  { label: 'Student View', to: '/app', icon: LayoutDashboard },
  { label: 'Recruiter View', to: '/recruiter', icon: Briefcase },
];

export function AppShell({
  breadcrumb,
  title,
  action,
  children,
}: {
  breadcrumb: string;
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  const { dbUser, activeWorkspace, setActiveWorkspace, signOut } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isAdmin = dbUser?.role === 'admin';
  const navItems =
    location.pathname.startsWith('/admin')
      ? adminNav
      : location.pathname.startsWith('/recruiter')
        ? recruiterNav
        : studentNav;

  const handleWorkspaceSwitch = (ws: 'student' | 'recruiter' | 'admin') => {
    setActiveWorkspace(ws);
    if (ws === 'admin') navigate('/admin');
    else if (ws === 'recruiter') navigate('/recruiter');
    else navigate('/app');
    setMobileOpen(false);
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex">
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/30 z-40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-[248px] bg-white border-r border-[#E2E8F0] flex flex-col transition-transform duration-200 lg:translate-x-0 lg:static lg:z-auto ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-6 flex items-center justify-between border-b border-[#E2E8F0]">
          <Link
            to={isAdmin ? '/admin' : dbUser?.role === 'recruiter' ? '/recruiter' : '/app'}
            className="text-lg font-bold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
          >
            SkillBridge AI
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Admin perspective switcher */}
        {isAdmin && (
          <div className="px-4 pt-4 pb-2 border-b border-[#E2E8F0]">
            <p className="text-xs font-medium text-[#64748B] px-2 mb-2">
              Workspace perspective
            </p>
            <div className="grid grid-cols-3 gap-1 bg-[#F1F5F9] p-1 rounded-md">
              {(['admin', 'student', 'recruiter'] as const).map((ws) => (
                <button
                  key={ws}
                  type="button"
                  onClick={() => handleWorkspaceSwitch(ws)}
                  className={`py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    activeWorkspace === ws
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-[#64748B] hover:text-[#0F172A]'
                  }`}
                >
                  {ws === 'admin' ? 'Admin' : ws === 'student' ? 'Student' : 'Hiring'}
                </button>
              ))}
            </div>
          </div>
        )}

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active =
              item.to === '/app' || item.to === '/recruiter' || item.to === '/admin'
                ? location.pathname === item.to
                : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E2E8F0]">
          <div className="px-2 mb-3">
            <p className="text-sm font-semibold text-[#0F172A] truncate">
              {dbUser?.fullName || 'Member'}
            </p>
            <p className="text-xs text-[#64748B] truncate mt-0.5">
              {dbUser?.role === 'admin'
                ? 'Placement Officer'
                : dbUser?.role === 'recruiter'
                  ? 'Recruiter'
                  : 'Student'}
              {' · '}
              {dbUser?.email}
            </p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#475569] hover:text-[#0F172A] hover:bg-[#F8FAFC] rounded-md transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E2E8F0] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
              aria-label="Open navigation menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#64748B] truncate">{breadcrumb}</p>
              <h1 className="text-base sm:text-lg font-semibold text-[#0F172A] truncate leading-tight">
                {title}
              </h1>
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>

        <main className="flex-1 px-4 sm:px-8 py-6 max-w-[1280px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
