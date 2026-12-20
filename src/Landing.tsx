import '@fontsource-variable/onest';
import '@fontsource/cinzel-decorative/latin-700.css';
import '@fontsource/chakra-petch/latin-400.css';
import '@fontsource/chakra-petch/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import '@fontsource/oranienbaum/latin-400.css';
import '@/app/globals.css';
import './landing.css';
import { ReducedMotion } from '@/components/common/reduced-motion';
import { ScrollLayout } from '@/layouts/scroll-layout';
import { HomeView } from '@/views/home';
import { LeagueDialogs } from './LeagueDialogs';

import { useState, useEffect } from 'react';

export default function Landing() {
  const [still, setStill] = useState(() => typeof WebGL2RenderingContext === 'undefined');
  useEffect(() => {
    const fallback = () => setStill(true);
    window.addEventListener('rostivo:still', fallback);
    return () => window.removeEventListener('rostivo:still', fallback);
  }, []);
  useEffect(() => {
    if (still) delete document.documentElement.dataset.entrance;
  }, [still]);
  return (
    <>
      <ReducedMotion />
      <ScrollLayout>
        <HomeView key={String(still)} robot={still} />
      </ScrollLayout>
      <LeagueDialogs />
    </>
  );
}
