'use client';
import {useEffect,useState} from 'react';
import {Moon,Sun} from 'lucide-react';

export default function ThemeToggle() {
  const [dark,setDark]=useState(false);
  const [ready,setReady]=useState(false);

  useEffect(()=>{
    const root=document.documentElement;
    const saved=root.dataset.theme;
    const initial=saved?saved==='dark':window.matchMedia('(prefers-color-scheme: dark)').matches;
    setDark(initial);
    setReady(true);
  },[]);

  function toggle() {
    const next=!dark;
    setDark(next);
    const value=next?'dark':'light';
    document.documentElement.dataset.theme=value;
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
