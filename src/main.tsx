import { render } from 'preact';
import '@fontsource/fredoka/500.css';
import '@fontsource/fredoka/600.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/800.css';
import './styles.css';
import { App } from './ui/App';

render(<App />, document.getElementById('app')!);
