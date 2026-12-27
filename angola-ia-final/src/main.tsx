import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { ProPanel } from './components/ProPanel.tsx';

createRoot(document.getElementById('root')!).render(
  <>
    <App />
    <ProPanel />
  </>
);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  void navigator.serviceWorker.register('/sw.js');
}
