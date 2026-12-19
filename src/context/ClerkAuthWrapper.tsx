import React from 'react';
import { ClerkProvider, useUser, useClerk, useAuth } from '@clerk/clerk-react';

const CLERK_PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '';

export const isClerkConfigured = Boolean(CLERK_PUBLISHABLE_KEY && CLERK_PUBLISHABLE_KEY.startsWith('pk_'));

export function ClerkAuthWrapper({ children }: { children: React.ReactNode }) {
  if (!isClerkConfigured) {
    // When Clerk key is not provided in .env, seamlessly render children with standard AuthProvider
    return <>{children}</>;
  }

  return (
    <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY}>
      <ClerkUserSynchronizer>
        {children}
      </ClerkUserSynchronizer>
    </ClerkProvider>
  );
}

function ClerkUserSynchronizer({ children }: { children: React.ReactNode }) {
  const { user: clerkUser, isLoaded, isSignedIn } = useUser();
  const { getToken } = useAuth();
  const clerk = useClerk();

  React.useEffect(() => {
    const signOut = () => { void clerk.signOut(); };
    window.addEventListener('chargesense_logout', signOut);
    return () => window.removeEventListener('chargesense_logout', signOut);
  }, [clerk]);

  React.useEffect(() => {
    if (!isLoaded || !isSignedIn || !clerkUser) return;
    let active = true;
    const synchronize = async () => {
      try {
        const token = await getToken();
        if (!token || !active) return;
        const { syncDriverLoginToDb } = await import('../services/apiService');
        const result = await syncDriverLoginToDb({
          clerkId: clerkUser.id,
          email: clerkUser.primaryEmailAddress?.emailAddress || '',
          name: clerkUser.fullName || clerkUser.firstName || 'EV Driver',
          loginMethod: 'CLERK',
        }, token);
        if (!active || !result?.token || !result?.user) return;
        const driverAccount = { ...result.user, avatar: clerkUser.imageUrl };
        localStorage.setItem('chargesense_auth_token', result.token);
        localStorage.setItem('chargesense_auth_user', JSON.stringify(driverAccount));
        localStorage.setItem('chargesense_clerk_active', 'true');
        window.dispatchEvent(new CustomEvent('chargesense_auth_sync', { detail: driverAccount }));
      } catch (error) {
        console.warn('Clerk account sync failed:', error);
      }
    };
    void synchronize();
    return () => { active = false; };
  }, [clerkUser, getToken, isLoaded, isSignedIn]);

  return <>{children}</>;
}

export function useClerkAuthBridge() {
  if (!isClerkConfigured) {
    return { isClerkEnabled: false, clerkUser: null, openClerkSignIn: () => {} };
  }
  
  try {
    const clerk = useClerk();
    const { user } = useUser();
    return {
      isClerkEnabled: true,
      clerkUser: user,
      openClerkSignIn: () => clerk.openSignIn(),
      openClerkSignUp: () => clerk.openSignUp(),
      clerkSignOut: () => clerk.signOut()
    };
  } catch {
    return { isClerkEnabled: false, clerkUser: null, openClerkSignIn: () => {} };
  }
}
