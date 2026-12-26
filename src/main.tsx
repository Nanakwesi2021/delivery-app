import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';
import { initNativeApp } from './services/native';
import { restoreAppIcon } from './services/appIcon';
import { reloadOnOldVersion } from './services/newVersion';

initNativeApp();
restoreAppIcon();
reloadOnOldVersion();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
