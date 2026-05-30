import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import './index.css'
import App from './App.jsx'
import { seedDatabase } from './db/db.js'

function Root() {
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    console.log("App startup: Initializing database...");
    seedDatabase()
      .then(() => {
        console.log("App startup: Database ready.");
        setIsReady(true);
      })
      .catch(err => {
        console.error("App startup: Database seeding failed, continuing anyway...", err);
        setIsReady(true); // Continue even if seeding fails
      });
  }, []);

  if (!isReady) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-slate-900 text-white">
        <div className="mb-4 text-xl font-bold uppercase tracking-widest">Dhanapp</div>
        <div className="text-xs text-slate-400">Loading System Records...</div>
      </div>
    );
  }

  return (
    <StrictMode>
      <HashRouter>
        <App />
      </HashRouter>
    </StrictMode>
  )
}

const mountApp = () => {
  const container = document.getElementById('root');
  if (!container) {
    console.error("Critical Error: Root element 'root' not found in DOM.");
    return;
  }
  
  if (!window._root) {
    window._root = createRoot(container);
  }
  window._root.render(<Root />);
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountApp);
} else {
  mountApp();
}
