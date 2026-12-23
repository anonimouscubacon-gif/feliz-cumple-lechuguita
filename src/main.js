import './styles/main.css';
import { App } from './core/App.js';
import { BackgroundHearts } from './components/BackgroundHearts.js';

new BackgroundHearts(document.getElementById('bg-hearts'));
const app = new App();
app.boot();
