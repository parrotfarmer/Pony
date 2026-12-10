import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { 
  User, 
  signInWithPopup,
  signOut, 
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  reauthenticateWithPopup,
  reauthenticateWithCredential,
  EmailAuthProvider
} from 'firebase/auth';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, collection, getDocs, query, where, onSnapshot } from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import { UserProfile, UserRole } from '../types/auth';
import { hasBackendSyncServer } from '../utils/apiEnv';
import { FIELD_LIMITS, sanitizeHttpUrl, sanitizeText } from '../utils/inputValidation';

const PROFILE_CACHE_PREFIX = 'pony_user_profile_cache_v1_';
const PROFILE_CACHE_TTL_MS = 60 * 60 * 1000; // 60 minutes

function sanitizeUserProfile(raw: UserProfile): UserProfile {
  return {
    ...raw,
    email: sanitizeText(raw.email, FIELD_LIMITS.email, { trim: true }),
    displayName: sanitizeText(raw.displayName, FIELD_LIMITS.displayName, { trim: true }) || 'Pony Steward',
    photoURL: raw.photoURL ? (sanitizeHttpUrl(raw.photoURL) || undefined) : undefined,
  };
}

function readCachedProfile(uid: string): { profile: UserProfile; fresh: boolean } | null {
  try {
    const raw = localStorage.getItem(`${PROFILE_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { profile: UserProfile; cachedAt: number };
    if (!parsed?.profile) return null;
    return {
      profile: parsed.profile,
      fresh: Date.now() - (parsed.cachedAt || 0) < PROFILE_CACHE_TTL_MS,
    };
  } catch {
    return null;
  }
}

function writeCachedProfile(profile: UserProfile) {
  try {
    localStorage.setItem(
      `${PROFILE_CACHE_PREFIX}${profile.uid}`,
      JSON.stringify({ profile, cachedAt: Date.now() })
    );
  } catch {}
}

interface AuthContextType {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  bannedNotice: string | null;
  clearBannedNotice: () => void;
  signInWithGoogle: () => Promise<boolean>;
  registerWithEmail: (email: string, pass: string, name: string) => Promise<void>;
  signInWithEmail: (email: string, pass: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  sendVerificationEmail: () => Promise<void>;
  logout: () => Promise<void>;
  setUserRole: (targetUid: string, role: UserRole) => Promise<void>;
  adminBanUser: (targetUid: string, banned: boolean) => Promise<void>;
  adminDeleteUser: (targetUid: string) => Promise<number>;
  deleteAccount: (password?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const BANNED_ACCOUNT_MESSAGE = 'This account has been banned by an administrator.';
const DELETED_ACCOUNT_MESSAGE = 'Your account has been deleted by an administrator.';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [bannedNotice, setBannedNotice] = useState<string | null>(null);
  const hadLoadedUserDocRef = useRef<boolean>(false);
  const isSelfDeletingRef = useRef<boolean>(false);

  const clearBannedNotice = () => setBannedNotice(null);

  const clearLocalAccountCaches = (uid: string) => {
    try {
      localStorage.removeItem(`${PROFILE_CACHE_PREFIX}${uid}`);
      localStorage.removeItem(`pony_friends_processed_${uid}`);
      localStorage.removeItem('pt_sync_token');
      localStorage.removeItem('pony_network_onboarding_completed');
      localStorage.removeItem('unlocked_borders');
      localStorage.removeItem('unlocked_perks');
      localStorage.removeItem('unlocked_badges');
      localStorage.removeItem('pony_free_gifts_map_v1');
      localStorage.removeItem('pony_network_custom_theme_v1');
      localStorage.removeItem('pony_network_saved_themes_v1');
    } catch {}
  };

  const notifyServerPurgeUser = async (targetUid: string, banRefreshOnly = false) => {
    if (!hasBackendSyncServer()) return;
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) return;
      await fetch('/api/pony-friends/purge-user', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ targetUid, banRefreshOnly }),
      });
    } catch {
      // Ignore when running static hosting without Express sync server
    }
  };

  const enforceBannedSignOut = async (uid: string, message = BANNED_ACCOUNT_MESSAGE) => {
    clearLocalAccountCaches(uid);
    await signOut(auth).catch(() => {});
    setUser(null);
    setProfile(null);
    setBannedNotice(message);
  };

  const fetchOrCreateProfile = async (firebaseUser: User, forceRefresh = false): Promise<UserProfile> => {
    const cached = readCachedProfile(firebaseUser.uid);
    if (cached && !forceRefresh) {
      if (cached.profile.banned) {
        await enforceBannedSignOut(firebaseUser.uid);
        throw new Error(BANNED_ACCOUNT_MESSAGE);
      }
      setProfile(cached.profile);
      if (cached.fresh) {
        return cached.profile;
      }
    }

    const userRef = doc(db, 'users', firebaseUser.uid);
    const adminRef = doc(db, 'admins', firebaseUser.uid);

    try {
      const [snap, adminSnap] = await Promise.all([
        getDoc(userRef),
        getDoc(adminRef).catch(() => null),
      ]);
      const isOwnerEmail = (firebaseUser.email || '').toLowerCase() === 'artandtraveltoday@gmail.com';
      const isSeededAdmin = isOwnerEmail || Boolean(adminSnap && adminSnap.exists());

      if (isOwnerEmail && (!adminSnap || !adminSnap.exists())) {
        setDoc(adminRef, { uid: firebaseUser.uid, email: firebaseUser.email, addedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
      }

      if (snap.exists()) {
        const existingData = snap.data() as UserProfile;
        if (existingData.banned) {
          await enforceBannedSignOut(firebaseUser.uid);
          throw new Error(BANNED_ACCOUNT_MESSAGE);
        }
        const effectiveRole: UserRole = isSeededAdmin ? 'admin' : (existingData.role === 'admin' ? 'admin' : 'user');

        const updated = sanitizeUserProfile({ ...existingData, role: effectiveRole });
        writeCachedProfile(updated);
        setProfile(updated);
        return updated;
      } else {
        const initialRole: UserRole = isSeededAdmin ? 'admin' : 'user';

        const newProfile: UserProfile = sanitizeUserProfile({
          uid: firebaseUser.uid,
          email: firebaseUser.email || '',
          displayName: firebaseUser.displayName || 'Pony Steward',
          photoURL: firebaseUser.photoURL || undefined,
          role: initialRole,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });

        try {
          await setDoc(userRef, newProfile);
        } catch (err) {
          console.warn('Initial profile sync to Firestore pending or offline:', err);
        }

        writeCachedProfile(newProfile);
        setProfile(newProfile);
        return newProfile;
      }
    } catch (err: any) {
      if (err?.message === BANNED_ACCOUNT_MESSAGE) {
        throw err;
      }
      if (cached?.profile) {
        if (cached.profile.banned) {
          await enforceBannedSignOut(firebaseUser.uid);
          throw new Error(BANNED_ACCOUNT_MESSAGE);
        }
        const safeCached = sanitizeUserProfile(cached.profile);
        setProfile(safeCached);
        return safeCached;
      }
      
      const fallbackProfile: UserProfile = sanitizeUserProfile({
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        displayName: firebaseUser.displayName || 'Pony Steward',
        photoURL: firebaseUser.photoURL || undefined,
        role: 'user',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });

      writeCachedProfile(fallbackProfile);
      setProfile(fallbackProfile);

      // Attempt background non-blocking write so persistence queues it when connection is restored
      setDoc(userRef, fallbackProfile, { merge: true }).catch(() => {});

      console.warn('Firestore is temporarily offline or establishing connection; using authenticated profile:', err);
      return fallbackProfile;
    }
  };

  const lastAuthUidRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      const nextUid = currentUser?.uid || null;
      if (lastAuthUidRef.current && lastAuthUidRef.current !== nextUid) {
        clearLocalAccountCaches(lastAuthUidRef.current);
      }
      lastAuthUidRef.current = nextUid;
      setUser(currentUser);
      if (currentUser) {
        try {
          await fetchOrCreateProfile(currentUser);
        } catch {
          // Banned or failed profile load handled inside fetchOrCreateProfile
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Real-time listener for ban or admin-deletion enforcement on the active user
  useEffect(() => {
    hadLoadedUserDocRef.current = false;
    if (!user?.uid) return;
    const unsub = onSnapshot(
      doc(db, 'users', user.uid),
      (snap) => {
        if (snap.exists()) {
          hadLoadedUserDocRef.current = true;
          if (snap.data()?.banned === true) {
            void enforceBannedSignOut(user.uid, BANNED_ACCOUNT_MESSAGE);
          }
        } else if (hadLoadedUserDocRef.current && !isSelfDeletingRef.current) {
          hadLoadedUserDocRef.current = false;
          void enforceBannedSignOut(user.uid, DELETED_ACCOUNT_MESSAGE);
        }
      },
      () => {}
    );
    return () => unsub();
  }, [user?.uid]);

const EXPECTED_INPUT_AUTH_CODES = new Set([
  'auth/invalid-credential',
  'auth/wrong-password',
  'auth/user-not-found',
  'auth/invalid-email',
  'auth/email-already-in-use',
  'auth/weak-password',
  'auth/too-many-requests',
  'auth/user-disabled',
]);

function formatAuthError(err: any, fallbackMessage: string): Error {
  const code = typeof err?.code === 'string' ? err.code : '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Incorrect email or password. Please try again or use "Forgot password?".');
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists. Try signing in instead.');
    case 'auth/weak-password':
      return new Error('Password is too weak. Please choose at least 6 characters.');
    case 'auth/too-many-requests':
      return new Error('Too many failed attempts. Please wait a moment and try again.');
    case 'auth/user-disabled':
      return new Error('This account has been disabled.');
    case 'auth/operation-not-allowed':
      return new Error('Email/Password sign-in is not enabled for this project. Try Google Account or contact support.');
    case 'auth/network-request-failed':
      return new Error('Network error while connecting to authentication service. Please check your connection.');
    case 'auth/popup-blocked':
      return new Error('Sign-in popup was blocked by your browser. Please allow popups and try again.');
    default:
      if (err instanceof Error) return err;
      return new Error(fallbackMessage);
  }
}

  const signInWithGoogle = async (): Promise<boolean> => {
    setBannedNotice(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await fetchOrCreateProfile(result.user, true);
        return true;
      }
      return false;
    } catch (err: any) {
      if (
        err?.code === 'auth/popup-closed-by-user' || 
        err?.code === 'auth/cancelled-popup-request' ||
        (typeof err?.message === 'string' && err.message.includes('window.closed'))
      ) {
        return false;
      }
      if (!EXPECTED_INPUT_AUTH_CODES.has(err?.code)) {
        console.warn('Google Sign In Popup Error:', err);
      }
      throw formatAuthError(err, 'Unable to sign in with Google. Please try again.');
    }
  };

  const registerWithEmail = async (email: string, pass: string, displayName: string) => {
    setBannedNotice(null);
    const cleanEmail = sanitizeText(email, FIELD_LIMITS.email, { trim: true });
    const cleanName = sanitizeText(displayName, FIELD_LIMITS.displayName, { trim: true });
    try {
      const res = await createUserWithEmailAndPassword(auth, cleanEmail, pass);
      if (cleanName) {
        await updateProfile(res.user, { displayName: cleanName });
      }
      await fetchOrCreateProfile(res.user, true);
    } catch (err: any) {
      if (!EXPECTED_INPUT_AUTH_CODES.has(err?.code)) {
        console.warn('Registration error:', err);
      }
      throw formatAuthError(err, 'Unable to create account. Please check your details and try again.');
    }
  };

  const signInWithEmail = async (email: string, pass: string) => {
    setBannedNotice(null);
    const cleanEmail = sanitizeText(email, FIELD_LIMITS.email, { trim: true });
    try {
      const res = await signInWithEmailAndPassword(auth, cleanEmail, pass);
      await fetchOrCreateProfile(res.user, true);
    } catch (err: any) {
      if (!EXPECTED_INPUT_AUTH_CODES.has(err?.code)) {
        console.warn('Login error:', err);
      }
      throw formatAuthError(err, 'Incorrect email or password. Please try again.');
    }
  };

  const resetPassword = async (email: string) => {
    const cleanEmail = sanitizeText(email, FIELD_LIMITS.email, { trim: true });
    if (!cleanEmail) {
      throw new Error('Please enter your email address to receive a password reset link.');
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (err: any) {
      if (!EXPECTED_INPUT_AUTH_CODES.has(err?.code)) {
        console.warn('Password reset error:', err);
      }
      throw formatAuthError(err, 'Unable to send password reset link. Please try again.');
    }
  };

  const sendVerificationEmail = async () => {
    if (!auth.currentUser) {
      throw new Error('No user is currently signed in.');
    }
    try {
      await sendEmailVerification(auth.currentUser);
    } catch (err: any) {
      console.warn('Email verification error:', err);
      throw formatAuthError(err, 'Unable to send verification email.');
    }
  };

  const logout = async () => {
    const prevUid = user?.uid || auth.currentUser?.uid;
    if (prevUid) {
      clearLocalAccountCaches(prevUid);
    } else {
      try {
        localStorage.removeItem('pt_sync_token');
        localStorage.removeItem('pony_network_onboarding_completed');
      } catch {}
    }
    await signOut(auth);
    setUser(null);
    setProfile(null);
  };

  const setUserRole = async (targetUid: string, newRole: UserRole) => {
    if (!profile || profile.role !== 'admin') {
      throw new Error('Only admins can modify user account role flags.');
    }
    const userRef = doc(db, 'users', targetUid);
    const adminRef = doc(db, 'admins', targetUid);
    try {
      await updateDoc(userRef, { role: newRole, updatedAt: new Date().toISOString() });
      if (newRole === 'admin') {
        await setDoc(adminRef, { uid: targetUid, addedAt: new Date().toISOString() });
      } else {
        await deleteDoc(adminRef);
      }
      if (targetUid === user?.uid && profile) {
        const updatedProfile = { ...profile, role: newRole, updatedAt: new Date().toISOString() };
        writeCachedProfile(updatedProfile);
        setProfile(updatedProfile);
      } else {
        try {
          localStorage.removeItem(`${PROFILE_CACHE_PREFIX}${targetUid}`);
        } catch {}
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
    }
  };

  const adminBanUser = async (targetUid: string, banned: boolean): Promise<void> => {
    if (!profile || profile.role !== 'admin') {
      throw new Error('Only admins can ban or unban user accounts.');
    }
    if (!targetUid || targetUid === user?.uid) {
      throw new Error('You cannot ban your own administrator account.');
    }
    const nowIso = new Date().toISOString();
    const userRef = doc(db, 'users', targetUid);
    const adminRef = doc(db, 'admins', targetUid);
    try {
      await updateDoc(userRef, {
        banned,
        bannedAt: banned ? nowIso : '',
        ...(banned ? { role: 'user' as UserRole } : {}),
        updatedAt: nowIso,
      });
      if (banned) {
        await deleteDoc(adminRef).catch(() => {});
      }
      await notifyServerPurgeUser(targetUid, true);
      try {
        localStorage.removeItem(`${PROFILE_CACHE_PREFIX}${targetUid}`);
      } catch {}
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
    }
  };

  const adminDeleteUser = async (targetUid: string): Promise<number> => {
    if (!profile || profile.role !== 'admin') {
      throw new Error('Only admins can delete user accounts.');
    }
    if (!targetUid || targetUid === user?.uid) {
      throw new Error('To delete your own account, use the Account Settings section.');
    }

    // 1. Find all ponies owned by targetUid
    const poniesSnap = await getDocs(query(collection(db, 'ponies'), where('ownerId', '==', targetUid)));
    const ponyIds = new Set<string>();
    poniesSnap.docs.forEach((d) => ponyIds.add(d.id));

    // 2. Delete connections referencing those ponies and clean up split targets on remaining ponies
    if (ponyIds.size > 0) {
      const [connSnap, allPoniesSnap] = await Promise.all([
        getDocs(query(collection(db, 'connections'))),
        getDocs(query(collection(db, 'ponies'))),
      ]);

      const connDeletes: Promise<void>[] = [];
      connSnap.docs.forEach((d) => {
        const connData = d.data();
        if (ponyIds.has(connData.source) || ponyIds.has(connData.target)) {
          connDeletes.push(deleteDoc(doc(db, 'connections', d.id)).catch(() => {}));
        }
      });
      if (connDeletes.length > 0) {
        await Promise.all(connDeletes);
      }

      const splitCleanups: Promise<void>[] = [];
      allPoniesSnap.docs.forEach((d) => {
        if (ponyIds.has(d.id)) return;
        const pData = d.data();
        const splits = Array.isArray(pData.loveSplits) ? pData.loveSplits : [];
        const filteredSplits = splits.filter((s: any) => !ponyIds.has(s?.recipientId));
        const hasTargetRef = typeof pData.targetRecipientId === 'string' && ponyIds.has(pData.targetRecipientId);
        if (filteredSplits.length !== splits.length || hasTargetRef) {
          splitCleanups.push(
            updateDoc(doc(db, 'ponies', d.id), {
              loveSplits: filteredSplits,
              ...(hasTargetRef ? { targetRecipientId: null } : {}),
            }).catch(() => {})
          );
        }
      });
      if (splitCleanups.length > 0) {
        await Promise.all(splitCleanups);
      }

      // 3. Delete all owned ponies
      await Promise.all(poniesSnap.docs.map((d) => deleteDoc(doc(db, 'ponies', d.id))));
    }

    // 4. Delete user profile (including email), settings, and admin doc if present
    await Promise.all([
      deleteDoc(doc(db, 'users', targetUid)),
      deleteDoc(doc(db, 'userSettings', targetUid)).catch(() => {}),
      deleteDoc(doc(db, 'admins', targetUid)).catch(() => {}),
    ]);
    await notifyServerPurgeUser(targetUid, false);

    try {
      localStorage.removeItem(`${PROFILE_CACHE_PREFIX}${targetUid}`);
      localStorage.removeItem(`pony_friends_processed_${targetUid}`);
    } catch {}

    return ponyIds.size;
  };

  const deleteAccount = async (password?: string) => {
    const currentUser = auth.currentUser || user;
    if (!currentUser) return;
    const uid = currentUser.uid;

    const providerIds = currentUser.providerData?.map((p) => p.providerId) || [];
    const hasGoogleProvider = providerIds.includes('google.com');
    const hasPasswordProvider = providerIds.includes('password');

    const lastSignInMs = currentUser.metadata?.lastSignInTime
      ? new Date(currentUser.metadata.lastSignInTime).getTime()
      : 0;
    const isRecentLogin = lastSignInMs > 0 && Date.now() - lastSignInMs < 4 * 60 * 1000;

    // Ensure fresh authentication BEFORE deleting any Firestore documents
    if (password && hasPasswordProvider && currentUser.email) {
      try {
        const cred = EmailAuthProvider.credential(currentUser.email, password);
        await reauthenticateWithCredential(currentUser, cred);
      } catch (err: any) {
        if (err?.code === 'auth/wrong-password' || err?.code === 'auth/invalid-credential') {
          throw new Error('Incorrect password. Please try again.');
        }
        throw err;
      }
    } else if (!isRecentLogin) {
      if (hasGoogleProvider) {
        try {
          await reauthenticateWithPopup(currentUser, googleProvider);
        } catch (err: any) {
          if (err?.code === 'auth/popup-closed-by-user' || err?.code === 'auth/cancelled-popup-request') {
            throw new Error('Re-authentication cancelled. Account was not deleted.');
          }
          throw err;
        }
      } else if (hasPasswordProvider) {
        const reauthErr: any = new Error('Please enter your password to confirm account deletion.');
        reauthErr.code = 'auth/requires-recent-login';
        throw reauthErr;
      }
    }

    isSelfDeletingRef.current = true;
    try {
      // 1. Find all ponies owned by this user
      const poniesSnap = await getDocs(query(collection(db, 'ponies'), where('ownerId', '==', uid)));
      const ponyIds = new Set<string>();
      poniesSnap.docs.forEach((d) => ponyIds.add(d.id));

      // 2. Delete connections touching user's ponies FIRST (before ponies are removed)
      if (ponyIds.size > 0) {
        const connSnap = await getDocs(query(collection(db, 'connections')));
        const connDeletes: Promise<void>[] = [];
        connSnap.docs.forEach((d) => {
          const connData = d.data();
          if (ponyIds.has(connData.source) || ponyIds.has(connData.target)) {
            connDeletes.push(deleteDoc(doc(db, 'connections', d.id)).catch(() => {}));
          }
        });
        if (connDeletes.length > 0) {
          await Promise.all(connDeletes);
        }

        // 3. Delete user's ponies
        const ponyDeletes = poniesSnap.docs.map((d) => deleteDoc(doc(db, 'ponies', d.id)));
        await Promise.all(ponyDeletes);
      }

      // 4. Delete user profile & settings documents (contains email/contact info)
      await Promise.all([
        deleteDoc(doc(db, 'users', uid)),
        deleteDoc(doc(db, 'userSettings', uid)),
      ]);

      // 5. Remove admin record if present
      if (profile?.role === 'admin') {
        await deleteDoc(doc(db, 'admins', uid)).catch(() => {});
      }

      // 6. Purge active backend sync queues/caches and clear cached local storage
      await notifyServerPurgeUser(uid, false);
      clearLocalAccountCaches(uid);

      // 7. Delete Firebase Auth account (removes email & auth credentials) and sign out
      try {
        await currentUser.delete();
      } catch (deleteAuthErr: any) {
        if (deleteAuthErr?.code === 'auth/requires-recent-login' && hasGoogleProvider) {
          await reauthenticateWithPopup(currentUser, googleProvider);
          await currentUser.delete();
        } else {
          throw deleteAuthErr;
        }
      }

      await signOut(auth).catch(() => {});
      setProfile(null);
      setUser(null);
    } catch (err: any) {
      if (err?.code === 'auth/requires-recent-login') {
        const reauthErr: any = new Error('For security reasons, please log out and log back in (or enter your password) before deleting your account.');
        reauthErr.code = 'auth/requires-recent-login';
        throw reauthErr;
      }
      throw err;
    } finally {
      isSelfDeletingRef.current = false;
    }
  };

  const isAdmin = profile?.role === 'admin' && !profile?.banned;

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAdmin,
        bannedNotice,
        clearBannedNotice,
        signInWithGoogle,
        registerWithEmail,
        signInWithEmail,
        resetPassword,
        sendVerificationEmail,
        logout,
        setUserRole,
        adminBanUser,
        adminDeleteUser,
        deleteAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
