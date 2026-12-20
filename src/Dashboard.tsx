import '@fontsource-variable/dm-sans';
import '@fontsource/eb-garamond/latin-400.css';
import '@fontsource/eb-garamond/latin-400-italic.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import { MotionConfig } from 'motion/react';
import App from './App';
import './index.css';
import './global.css';
import './panel.css';
import './workspaces.css';
import './fullscreen.css';

export default function Dashboard() {
  return (
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  );
}
