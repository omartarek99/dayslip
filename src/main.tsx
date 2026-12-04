import '@fontsource-variable/changa';
import '@fontsource/michroma';
import '@fontsource/vt323';
import '@fontsource-variable/noto-kufi-arabic';
import './styles/index.css';
import { lazy, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import App from './App';
import BrainDump from './features/braindump/BrainDump';
import Today from './features/today/Today';
import Week from './features/week/Week';
import { applyDocument } from './lib/i18n';
import { useStore } from './store';

// The receipt (motion, image export, barcode) and settings load on first visit, not up front.
const ReceiptPage = lazy(() => import('./features/receipt/ReceiptPage'));
const Archive = lazy(() => import('./features/receipt/Archive'));
const MemoriesPage = lazy(() => import('./features/memories/MemoriesPage'));
const BoardPage = lazy(() => import('./features/board/BoardPage'));
const SettingsPage = lazy(() => import('./features/settings/SettingsPage'));

const { lang, theme } = useStore.getState().settings;
applyDocument(lang, theme);

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: <App />,
      children: [
        { index: true, element: <Today /> },
        { path: 'week', element: <Week /> },
        { path: 'dump', element: <BrainDump /> },
        { path: 'receipt', element: <ReceiptPage /> },
        { path: 'receipt/:date', element: <ReceiptPage /> },
        { path: 'receipts', element: <Archive /> },
        { path: 'memories', element: <MemoriesPage /> },
        { path: 'board', element: <BoardPage /> },
        { path: 'board/:uid', element: <BoardPage /> },
        { path: 'settings', element: <SettingsPage /> },
        { path: '*', element: <Navigate to="/" replace /> },
      ],
    },
  ],
  {
    // /ar/ is the Arabic entry page (its own meta tags for sharing); the app runs under it.
    basename: location.pathname.startsWith('/ar') ? '/ar' : '/',
    future: {
      v7_relativeSplatPath: true,
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_skipActionErrorRevalidation: true,
    },
  },
);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} future={{ v7_startTransition: true }} />
  </StrictMode>,
);
