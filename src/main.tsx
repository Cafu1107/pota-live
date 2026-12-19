import { App as UITApp } from '@wearables-ui-toolkit/mrbd';
import { ReactRouterNavigationProvider, ReactRouterPageTransition } from '@wearables-ui-toolkit/mrbd/react-router';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { DomainProvider } from './DomainContext';
import { CollectionPage } from './pages/CollectionPage';
import { DetailPage } from './pages/DetailPage';
import './app.css';

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined;

function Root() {
  return (
    <BrowserRouter basename={basename}>
      <ReactRouterNavigationProvider>
        <UITApp>
          <DomainProvider>
            <ReactRouterPageTransition>
              {({ location }) => (
                <Routes location={location}>
                  <Route path="/" element={<CollectionPage />} />
                  <Route path="/game/:leagueId/:id" element={<DetailPage />} />
                  <Route path="*" element={<CollectionPage />} />
                </Routes>
              )}
            </ReactRouterPageTransition>
          </DomainProvider>
        </UITApp>
      </ReactRouterNavigationProvider>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')!).render(<Root />);
