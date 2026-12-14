import { atom } from 'nanostores';

export type UserProfile = {
  id: string;
  full_name: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  role: 'customer' | 'admin';
};

// Auth state atoms
export const currentUser = atom<any>(null);
export const userProfile = atom<UserProfile | null>(null);
export const isAuthenticated = atom<boolean>(false);
export const isAdmin = atom<boolean>(false);
export const authLoading = atom<boolean>(true);

export function setAuthState(user: any, profile: UserProfile | null) {
  currentUser.set(user);
  userProfile.set(profile);
  isAuthenticated.set(!!user);
  isAdmin.set(profile?.role === 'admin');
  authLoading.set(false);
}

export function clearAuthState() {
  currentUser.set(null);
  userProfile.set(null);
  isAuthenticated.set(false);
  isAdmin.set(false);
  authLoading.set(false);
}
