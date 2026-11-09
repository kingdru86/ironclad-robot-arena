import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { getChatGPTUser } from './chatgpt-auth';
import InactivityWarning from './inactivity-warning';
import SocialDock from './social-dock';
import './globals.css';

export const metadata: Metadata = {
 title:'IRONCLAD — Robot Arena',
 description:'Build a robot character, equip gear, and fight AI enemies across the Ironclad district.',
};

export default async function RootLayout({children}:{children:ReactNode}) {
 const user=await getChatGPTUser();
 return <html lang="en"><head>
  <link rel="stylesheet" href="/ui-theme.css?v=1"/>
  <link rel="stylesheet" href="/ui-refinement.css?v=1"/>
 </head><body className="ui-theme min-h-dvh bg-[#0b1119] text-slate-100 antialiased">
  {children}
  {user ? <SocialDock/> : null}
  <InactivityWarning/>
 </body></html>;
}
