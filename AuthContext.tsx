import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { apiFetch, auth, logOut, signInWithGoogle } from '../lib/firebase';
import type { CompanyRecord, StudentProfile, UserRole, UserSummary } from '../types';

interface AuthContextValue {
  firebaseUser: FirebaseUser | null;
  dbUser: UserSummary | null;
  studentProfile: StudentProfile | null;
  company: CompanyRecord | null;
  activeWorkspace: 'student' | 'recruiter' | 'admin';
  setActiveWorkspace: (ws: 'student' | 'recruiter' | 'admin') => void;
  loading: boolean;
  authError: string | null;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [dbUser, setDbUser] = useState<UserSummary | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentProfile | null>(null);
  const [company, setCompany] = useState<CompanyRecord | null>(null);
  const [activeWorkspace, setActiveWorkspace] = useState<'student' | 'recruiter' | 'admin'>('student');
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadMe = useCallback(async () => {
    try {
      setAuthError(null);
      const res = await apiFetch('/api/auth/me');
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'Could not verify your account session.');
      }
      const data = (await res.json()) as {
        user: UserSummary;
        studentProfile: StudentProfile | null;
        company: CompanyRecord | null;
      };
      setDbUser(data.user);
      setStudentProfile(data.studentProfile);
      setCompany(data.company);
      if (data.user.role === 'recruiter') {
        setActiveWorkspace('recruiter');
      } else if (data.user.role === 'admin') {
        setActiveWorkspace((prev) => (prev === 'student' || prev === 'recruiter' ? prev : 'admin'));
      } else {
        setActiveWorkspace('student');
      }
    } catch (err) {
      console.error('loadMe error:', err);
      setAuthError(err instanceof Error ? err.message : 'Session error.');
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser) {
        await loadMe();
      } else {
        setDbUser(null);
        setStudentProfile(null);
        setCompany(null);
        setActiveWorkspace('student');
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [loadMe]);

  const signIn = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Google sign-in was cancelled or blocked.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
      }
    }
  }, []);

  const signOut = useCallback(async () => {
    await logOut();
    setDbUser(null);
    setStudentProfile(null);
    setCompany(null);
    setAuthError(null);
  }, []);

  const effectiveRole: UserRole = dbUser?.role ?? 'pending';
  const safeWorkspace =
    effectiveRole === 'admin'
      ? activeWorkspace
      : effectiveRole === 'recruiter'
        ? 'recruiter'
        : 'student';

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        dbUser,
        studentProfile,
        company,
        activeWorkspace: safeWorkspace,
        setActiveWorkspace,
        loading,
        authError,
        signIn,
        signOut,
        refreshMe: loadMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider.');
  }
  return ctx;
}
