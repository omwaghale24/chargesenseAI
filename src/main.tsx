import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { ClerkAuthWrapper } from './context/ClerkAuthWrapper.tsx';
import './index.css';
import 'leaflet/dist/leaflet.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <BrowserRouter>
    <ClerkAuthWrapper>
      <AuthProvider>
        <App />
      </AuthProvider>
    </ClerkAuthWrapper>
  </BrowserRouter>,
)
