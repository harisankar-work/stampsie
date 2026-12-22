import '@fontsource/mukta/400.css';
import '@fontsource/mukta/500.css';
import '@fontsource/mukta/600.css';
import '@fontsource/mukta/700.css';
import '@fontsource/yatra-one/400.css';
import '@fontsource/rozha-one/400.css';
import '@fontsource/oswald/400.css';
import '@fontsource/special-elite/400.css';
import '@fontsource/caveat/400.css';
import '@fontsource/kalam/400.css';
import '@fontsource/gochi-hand/400.css';
import './style.css';
import { createRoot } from 'react-dom/client';
import { unlockSound } from './motion/sound';
import { App } from './ui/App';

unlockSound();
createRoot(document.getElementById('root')!).render(<App />);
