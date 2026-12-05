export type UserRole = 'user' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL?: string;
  role: UserRole;
  banned?: boolean;
  bannedAt?: string;
  createdAt: string;
  updatedAt: string;
}
