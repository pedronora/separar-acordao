import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

import { config } from './config';
import {
  FONTE_EMAIL,
  LARGURA_EMAIL,
  PALETA_EMAIL,
  estiloCabecalhoTabela,
  estiloCelulaTabela,
  molduraEmail,
} from './emailTema';

export interface TarefaEmail {
  autos: string;
  pauta: string;
  etiqueta?: string;
}

export function escaparHtml(texto: string): string {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function montarLinhas(tarefas: TarefaEmail[]): string {
  return tarefas
    .map((tarefa, indice) => {
      const fundo =
        indice % 2 === 0
          ? PALETA_EMAIL.linhaAlternada
          : PALETA_EMAIL.superficie;
      const celula = estiloCelulaTabela('center');
      const numero = estiloCelulaTabela('center', PALETA_EMAIL.textoSuave);
      return `
            <tr style="background-color: ${fundo};">
                <td style="${numero}">${indice + 1}</td>
                <td style="${celula}">${escaparHtml(tarefa.autos)}</td>
                <td style="${celula}">${escaparHtml(tarefa.pauta)}</td>
            </tr>`;
    })
    .join('\n');
}

export function agruparTarefas(
  tarefas: TarefaEmail[]
): Map<string, TarefaEmail[]> {
  const mapa = new Map<string, TarefaEmail[]>();
  for (const tarefa of tarefas) {
    const chave = tarefa.etiqueta ?? '';
    const lista = mapa.get(chave);
    if (lista) {
      lista.push(tarefa);
    } else {
      mapa.set(chave, [tarefa]);
    }
  }
  return mapa;
}

export function montarTabela(tarefas: TarefaEmail[]): string {
  const cabecalho = estiloCabecalhoTabela('center');
  return `
        <table width="100%" style="width: 100%; max-width: ${LARGURA_EMAIL}px; margin: 0 auto 14px; border-collapse: collapse; font-family: ${FONTE_EMAIL};">
            <thead>
                <tr>
                    <th style="${cabecalho}">n.</th>
                    <th style="${cabecalho}">PROCESSO</th>
                    <th style="${cabecalho}">PAUTA</th>
                </tr>
            </thead>
            <tbody>
${montarLinhas(tarefas)}
            </tbody>
        </table>
    `;
}

export function montarHtml(
  responsavel: string,
  tabelas: Map<string, TarefaEmail[]>
): string {
  const partes: string[] = [];
  const estiloEtiqueta =
    'margin: 0 0 10px; padding: 8px 12px; ' +
    `background-color: ${PALETA_EMAIL.primariaSuave}; ` +
    `border-left: 3px solid ${PALETA_EMAIL.primaria}; ` +
    'border-radius: 4px; ' +
    `color: ${PALETA_EMAIL.primariaEscura}; ` +
    'font-size: 13px; font-weight: 600;';

  for (const [etiqueta, tarefas] of tabelas) {
    if (etiqueta) {
      partes.push(
        `<div style="${estiloEtiqueta}">${escaparHtml(etiqueta)}</div>`
      );
    }
    partes.push(montarTabela(tarefas));
  }

  const conteudo = `
    <div style="font-family: ${FONTE_EMAIL}; color: ${PALETA_EMAIL.texto}; font-size: 14px; line-height: 1.6;">
        <p style="margin: 0 0 16px; color: ${PALETA_EMAIL.textoSuave}; font-size: 13px;">Responsável: <strong style="color: ${PALETA_EMAIL.texto}; font-size: 15px;">${escaparHtml(responsavel)}</strong></p>
${partes.join('\n')}
    </div>
    `;

  return molduraEmail(conteudo);
}

export function montarAssunto(
  orgao: string,
  dataSessao: string,
  responsavel: string
): string {
  const primeiroNome = responsavel
    .split(' ')[0]
    .charAt(0)
    .toUpperCase()
    .concat(responsavel.split(' ')[0].slice(1).toLowerCase());
  return `[${orgao} - Sessão: ${dataSessao}] Formatar acórdãos - ${primeiroNome}`;
}

function criarTransporter(): Transporter {
  return nodemailer.createTransport({
    host: config.smtpHost,
    port: config.smtpPort,
    secure: config.smtpPort === 465,
    auth: config.smtpUser
      ? { user: config.smtpUser, pass: config.smtpPassword }
      : undefined,
    connectionTimeout: 20 * 1000,
    greetingTimeout: 20 * 1000,
    socketTimeout: 60 * 1000,
  });
}

export interface OpcoesEmail {
  to: string;
  subject: string;
  html: string;
  bcc?: string[];
  solicitarLeitura?: boolean;
}

export interface OpcoesEmailNodemailer {
  from: string;
  replyTo: string;
  to: string;
  subject: string;
  html: string;
  bcc?: string[];
  headers: Record<string, string>;
}

export function montarOpcoesEmail(opts: OpcoesEmail): OpcoesEmailNodemailer {
  const headers: Record<string, string> = {};
  if (opts.solicitarLeitura !== false) {
    headers['Disposition-Notification-To'] = config.smtpReplyTo;
  }

  return {
    from: `"${config.smtpFromName}" <${config.smtpFrom}>`,
    replyTo: config.smtpReplyTo,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
    bcc: opts.bcc && opts.bcc.length > 0 ? opts.bcc : undefined,
    headers,
  };
}

export async function enviarEmail(opts: OpcoesEmail): Promise<void> {
  const transporter = criarTransporter();
  await transporter.sendMail(montarOpcoesEmail(opts));
}

export async function pausaEntreEnvios(): Promise<void> {
  const { emailDelayMin, emailDelayMax } = config;
  if (emailDelayMax <= 0) {
    return;
  }
  const minimo = Math.max(0, emailDelayMin);
  const maximo = Math.max(minimo, emailDelayMax);
  const segundos = minimo + Math.floor(Math.random() * (maximo - minimo + 1));
  await new Promise((resolve) => setTimeout(resolve, segundos * 1000));
}
