import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './app/App';
import { AppProvider } from './store/AppContext';
import './styles.css';
import './branding.css';
import './auth.css';
import './admin.css';
import './responsive.css';

// Mount the routed application inside its shared state provider and browser router.
createRoot(document.getElementById('root')!).render(
  <StrictMode><BrowserRouter><AppProvider><App /></AppProvider></BrowserRouter></StrictMode>,
);
