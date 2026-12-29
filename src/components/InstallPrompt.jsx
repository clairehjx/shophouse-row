import { useEffect, useState } from 'react';

// Cozy "Add to Home Screen" chip. Appears when the browser offers installation
// (Chrome/Android/desktop). Self-hides once installed or dismissed.
export default function InstallPrompt() {
  const [evt, setEvt] = useState(null);

  useEffect(() => {
    const onBIP = (e) => { e.preventDefault(); setEvt(e); };
    const onInstalled = () => setEvt(null);
    window.addEventListener('beforeinstallprompt', onBIP);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBIP);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (!evt) return null;

  return (
    <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 flex items-center gap-1">
      <button
        onClick={async () => { evt.prompt(); await evt.userChoice; setEvt(null); }}
        className="btn btn-main"
      >
        Add to Home Screen
      </button>
      <button onClick={() => setEvt(null)} aria-label="Dismiss"
        className="btn">✕</button>
    </div>
  );
}
