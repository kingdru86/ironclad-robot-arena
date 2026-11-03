import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import InactivityWarning from './inactivity-warning';
export const metadata: Metadata = { title: 'IRONCLAD — Robot Arena', description: 'Build a robot character, equip gear, and fight AI enemies across the Ironclad district.' };
export default function RootLayout({children}:{children:ReactNode}) {return <html lang="en"><head><link rel="stylesheet" href="/ui-theme.css?v=1" /></head><body className="ui-theme" style={{margin:0,background:'#101216'}}>{children}<InactivityWarning /></body></html>;}
