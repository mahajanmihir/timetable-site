'use client';
import {useEffect,useState} from 'react';
import {Moon,Sun} from 'lucide-react';

export default function ThemeToggle() {
  const [dark,setDark]=useState(false);
  const [ready,setReady]=useState(false);

  useEffect(()=>{
    const root=document.documentElement;
    // Light is the default unless the visitor chose dark earlier.
    setDark(root.dataset.theme==='dark');
    setReady(true);
  },[]);

  function toggle() {
    const next=!dark;
    setDark(next);
    const value=next?'dark':'light';
    document.documentElement.dataset.theme=value;
    const meta=document.querySelector('meta[name="theme-color"]');
    if(meta) meta.setAttribute('content',next?'#19231f':'#fffdf5');
    try { localStorage.setItem('daybook.theme',value); } catch {}
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark?'Switch to light mode':'Switch to dark mode'}
      title={dark?'Light mode':'Dark mode'}
      className="icon-circle db-tap"
    >
      {ready && dark ? <Sun size={15}/> : <Moon size={15}/>}
    </button>
  );
}
