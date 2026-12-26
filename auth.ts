import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';

const OWNER_ADMIN_EMAIL = 'rajathi0911@gmail.com';

export interface DbUser {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: string;
}

export interface AuthRequest extends Request {
  authUid?: string;
  authEmail?: string;
  authName?: string;
  dbUser?: DbUser;
}

export async function requireAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Missing authentication token.' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const uid = decoded.uid;
    const email = (decoded.email ?? '').toLowerCase();
    const displayName = decoded.name ?? (email ? email.split('@')[0] : 'Member');

    const defaultRole = email === OWNER_ADMIN_EMAIL ? 'admin' : 'pending';

    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    let userRow = existing[0];

    if (!userRow) {
      const inserted = await db
        .insert(users)
        .values({
          uid,
          email,
          fullName: displayName,
          role: defaultRole,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: { email, updatedAt: new Date() },
        })
        .returning();
      userRow = inserted[0];
    } else if (email === OWNER_ADMIN_EMAIL && userRow.role !== 'admin') {
      const promoted = await db
        .update(users)
        .set({ role: 'admin', updatedAt: new Date() })
        .where(eq(users.id, userRow.id))
        .returning();
      userRow = promoted[0];
    }

    req.authUid = uid;
    req.authEmail = email;
    req.authName = displayName;
    req.dbUser = {
      id: userRow.id,
      uid: userRow.uid,
      email: userRow.email,
      fullName: userRow.fullName,
      role: userRow.role,
    };
    next();
  } catch (error) {
    console.error('Auth verification failed:', error);
    res.status(401).json({ error: 'Invalid or expired sign-in session.' });
  }
}

export function requireRole(...allowedRoles: string[]) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.dbUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.dbUser.role)) {
      res.status(403).json({
        error: 'You do not have permission to access this resource.',
      });
      return;
    }
    next();
  };
}
