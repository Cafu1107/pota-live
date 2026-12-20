import { App as UITApp } from '@wearables-ui-toolkit/mrbd';
import { ReactRouterNavigationProvider, ReactRouterPageTransition } from '@wearables-ui-toolkit/mrbd/react-router';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { DomainProvider } from './DomainContext';
import { HomePager } from './HomePager';
import { BoxScorePage } from './pages/BoxScorePage';
import { GamePage } from './pages/GamePage';
import { PlayerPage } from './pages/PlayerPage';
import { ProfilePage } from './pages/ProfilePage';
import { TablePage } from './pages/TablePage';
import { TeamPage } from './pages/TeamPage';
import { VoiceTools } from './VoiceTools';
import { installHoverFocus } from './hoverFocus';
import { installInputGuard, markPageSettled } from './inputGuard';
import { installScrollEntry } from './scrollEntry';
import './app.css';

// Before React renders, so the guard sees taps ahead of every other handler.
installInputGuard();
installHoverFocus();
installScrollEntry();

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined;

function Root() {
  return (
    <BrowserRouter basename={basename}>
      <ReactRouterNavigationProvider>
        <UITApp>
          <DomainProvider>
            <VoiceTools />
            <ReactRouterPageTransition onTransitionEnd={markPageSettled}>
              {({ location }) => (
                <Routes location={location}>
                  <Route path="/" element={<HomePager />} />
                  <Route path="/game/:leagueId/:id" element={<GamePage />} />
                  <Route path="/game/:leagueId/:id/box" element={<BoxScorePage />} />
                  <Route path="/game/:leagueId/:id/player/:side/:playerId" element={<PlayerPage />} />
                  <Route path="/player/:leagueId/:playerId" element={<ProfilePage />} />
                  <Route path="/table/:leagueId" element={<TablePage />} />
                  <Route path="/table/:leagueId/:teamId" element={<TeamPage />} />
                  <Route path="*" element={<HomePager />} />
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
