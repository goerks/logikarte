import { render } from 'preact';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/800.css';
import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { App } from './ui/App';

render(<App />, document.getElementById('app')!);

// Offline-Betrieb. Scheitert die Registrierung (z.B. privater Modus), läuft die App trotzdem online weiter.
registerSW({ immediate: true, onRegisterError: (e) => console.warn('Service Worker nicht registriert', e) });
