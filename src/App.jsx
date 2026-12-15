import { useEffect, useRef } from 'react';
import shell from './shell.html?raw';
import { setupCloud } from './cloud.js';

export default function App() {
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const script = document.createElement('script');
    script.src = import.meta.env.BASE_URL + 'pink-app.js';
    script.onload = () => setupCloud();
    document.body.appendChild(script);
  }, []);
  return <><div dangerouslySetInnerHTML={{ __html: shell }} /><div id="cloud-panel" /></>;
}
