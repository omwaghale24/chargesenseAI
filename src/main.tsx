import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import './index.css';

const ClerkAuthWrapper = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY?.startsWith('pk_')
  ? React.lazy(() => import('./context/ClerkAuthWrapper').then(m => ({ default: m.ClerkAuthWrapper })))
  : React.Fragment;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <React.Suspense fallback={<div role="status">Loading…</div>}>
      <ClerkAuthWrapper>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ClerkAuthWrapper>
    </React.Suspense>
  </BrowserRouter>,
)
