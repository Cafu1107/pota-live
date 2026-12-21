import { App as UITApp } from '@wearables-ui-toolkit/mrbd';
import { ReactRouterNavigationProvider, ReactRouterPageTransition } from '@wearables-ui-toolkit/mrbd/react-router';
import { startTransition } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { DomainProvider } from './DomainContext';
import { HomePager } from './HomePager';
import { PrefetchScreens, Screen } from './routes';
import { VoiceTools } from './VoiceTools';
import { installHoverFocus } from './hoverFocus';
import { installInputGuard, markPageSettled } from './inputGuard';
import { installScrollEntry } from './scrollEntry';
import { installServiceWorker } from './serviceWorker';
import './app.css';

// Before React renders, so the guard sees taps ahead of every other handler.
installInputGuard();
installHoverFocus();
installScrollEntry();
installServiceWorker();

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || undefined;

function Root() {
  return (
    <BrowserRouter basename={basename}>
      <ReactRouterNavigationProvider>
        <UITApp>
          <DomainProvider>
            <VoiceTools />
            <PrefetchScreens />
            <ReactRouterPageTransition onTransitionEnd={markPageSettled}>
              {({ location }) => (
                <Routes location={location}>
                  <Route path="/" element={<HomePager />} />
                  <Route path="/game/:leagueId/:id" element={<Screen of="game" />} />
                  <Route path="/game/:leagueId/:id/box" element={<Screen of="box" />} />
                  <Route path="/game/:leagueId/:id/player/:side/:playerId" element={<Screen of="player" />} />
                  <Route path="/player/:leagueId/:playerId" element={<Screen of="profile" />} />
                  <Route path="/leagues" element={<Screen of="leagues" />} />
                  <Route path="/table/:leagueId" element={<Screen of="table" />} />
                  <Route path="/table/:leagueId/:teamId" element={<Screen of="team" />} />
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

// As a transition, so React renders the first screen in slices that yield to the browser:
// one long task would hold the glasses' slow CPU for the whole first render.
const root = createRoot(document.getElementById('root')!);
startTransition(() => root.render(<Root />));
