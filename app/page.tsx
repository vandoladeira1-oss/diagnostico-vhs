import ChatCliente from './chat/ChatCliente';
import { VHS } from '@/lib/config';

export default function Home() {
  const whatsapp = (process.env.VHS_WHATSAPP || VHS.whatsapp).replace(/\D/g, '');
  return <ChatCliente whatsapp={whatsapp} />;
}
