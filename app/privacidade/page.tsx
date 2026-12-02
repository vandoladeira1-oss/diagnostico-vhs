import type { Metadata } from 'next';
import Link from 'next/link';
import { VHS } from '@/lib/config';

export const metadata: Metadata = { title: 'Política de Privacidade — Diagnóstico VHS' };

export default function Privacidade() {
  const zap = `https://wa.me/${(process.env.VHS_WHATSAPP || VHS.whatsapp).replace(/\D/g, '')}`;
  return (
    <main style={{ maxWidth: 680, margin: '0 auto', padding: '32px 16px 64px', lineHeight: 1.6 }}>
      <p><Link href="/">← Voltar ao diagnóstico</Link></p>
      <h1 style={{ fontSize: 28, lineHeight: 1.2 }}>Política de Privacidade</h1>
      <p>Esta página explica como a {VHS.nome} usa os dados informados no Diagnóstico Financeiro.</p>

      <h2 style={{ fontSize: 20 }}>Quais dados coletamos</h2>
      <ul>
        <li>Dados de contato: seu nome, WhatsApp e e-mail.</li>
        <li>Dados da empresa: nome, CNPJ (opcional), cidade, segmento, atividade, regime tributário, tempo de operação, funcionários e sócios.</li>
        <li>Os números financeiros que você informa (médias mensais e saldos) e as respostas sobre a rotina de gestão.</li>
        <li>A origem da visita (parâmetros de campanha na URL, como utm_source), quando houver.</li>
      </ul>

      <h2 style={{ fontSize: 20 }}>Para que usamos</h2>
      <ul>
        <li>Gerar o seu diagnóstico (score, indicadores, DRE gerencial e relatório).</li>
        <li>Entrar em contato com você sobre o diagnóstico e oferecer a reunião de devolutiva.</li>
      </ul>
      <p>Se você parar no meio, guardamos os dados de contato e da empresa já informados para poder oferecer ajuda para terminar.</p>

      <h2 style={{ fontSize: 20 }}>Quem acessa</h2>
      <p>Somente a equipe da {VHS.nomeCurto}. Os dados ficam numa planilha de acesso restrito. Para redigir o relatório, os números da empresa (sem nome, CNPJ, e-mail, WhatsApp ou cidade) são processados por um serviço de inteligência artificial contratado pela VHS. Não vendemos nem compartilhamos seus dados com terceiros para outros fins.</p>

      <h2 style={{ fontSize: 20 }}>Seus direitos</h2>
      <p>Você pode pedir a qualquer momento para ver, corrigir ou excluir seus dados. Basta chamar a VHS no WhatsApp <a href={zap}>{VHS.whatsappExibicao}</a>.</p>

      <h2 style={{ fontSize: 20 }}>Sobre o diagnóstico</h2>
      <p>O diagnóstico é uma leitura gerencial feita com dados informados por você, sem conferência de documentos. Não é auditoria, laudo contábil nem parecer tributário.</p>
    </main>
  );
}
