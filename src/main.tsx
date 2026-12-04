import '@fontsource-variable/inter';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'

import { FinanceProvider } from './context/FinanceContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { CandidatesProvider } from './context/CandidatesContext';
import { SecurityProvider } from './context/SecurityContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <ToastProvider>
        <FinanceProvider>
          <CandidatesProvider>
            <SecurityProvider>
              <App />
            </SecurityProvider>
          </CandidatesProvider>
        </FinanceProvider>
      </ToastProvider>
    </ThemeProvider>
  </StrictMode>,
)
