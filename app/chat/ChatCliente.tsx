'use client';
import dynamic from 'next/dynamic';
import s from './chat.module.css';

// A conversa lê o rascunho do localStorage logo no início, então só renderiza no navegador.
const Chat = dynamic(() => import('./Chat'), {
  ssr: false,
  loading: () => <div className={s.carregando}>Carregando…</div>,
});

export default function ChatCliente({ whatsapp }: { whatsapp: string }) {
  return <Chat whatsapp={whatsapp} />;
}
