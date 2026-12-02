import sanitizeHtml from 'sanitize-html';

import { config } from './config';
import { escaparHtml, type TarefaEmail } from './email';
import {
  FONTE_EMAIL,
  LARGURA_EMAIL,
  PALETA_EMAIL,
  estiloCabecalhoTabela,
  estiloCelulaTabela,
  molduraEmail,
} from './emailTema';

export interface ResumoComunicacaoItem {
  etiqueta: string;
  pauta: string;
  quantidade: number;
}

export type StatusComunicacao = 'pendente' | 'enviando' | 'enviada' | 'falhou';

export type DecisaoEnvioComunicacao = 'enviar' | 'ja_enviada' | 'em_andamento';

export const TIMEOUT_ENVIO_COMUNICACAO_MS = 5 * 60 * 1000;

export const MENSAGEM_ERRO_ENVIO_COMUNICACAO =
  'Não foi possível enviar a comunicação ao desembargador. ' +
  'Tente novamente.';

const SEPARADOR_CHAVE = '\u0000';

function normalizarRecurso(tarefa: TarefaEmail): string {
  return (tarefa.autos ?? '').trim().toUpperCase();
}

export function montarResumoComunicacao(
  tarefas: TarefaEmail[]
): ResumoComunicacaoItem[] {
  const mapa = new Map<
    string,
    { etiqueta: string; pauta: string; recursos: Set<string> }
  >();

  for (const tarefa of tarefas) {
    const etiqueta = (tarefa.etiqueta ?? '').trim();
    const pauta = (tarefa.pauta ?? '').trim();
    const chave = `${etiqueta}${SEPARADOR_CHAVE}${pauta}`;
    let item = mapa.get(chave);
    if (!item) {
      item = { etiqueta, pauta, recursos: new Set() };
      mapa.set(chave, item);
    }
    const recurso = normalizarRecurso(tarefa);
    if (recurso) {
      item.recursos.add(recurso);
    }
  }

  return [...mapa.values()]
    .map((item) => ({
      etiqueta: item.etiqueta,
      pauta: item.pauta,
      quantidade: item.recursos.size,
    }))
    .sort(
      (a, b) =>
        a.etiqueta.localeCompare(b.etiqueta, 'pt-BR', {
          numeric: true,
        }) ||
        a.pauta.localeCompare(b.pauta, 'pt-BR', {
          numeric: true,
        })
    );
}

export function coletarTarefasDosEnvios(
  envios: { tarefas: unknown }[]
): TarefaEmail[] {
  const tarefas: TarefaEmail[] = [];
  for (const envio of envios) {
    if (!Array.isArray(envio.tarefas)) {
      continue;
    }
    for (const tarefa of envio.tarefas) {
      if (
        tarefa &&
        typeof tarefa === 'object' &&
        typeof (tarefa as TarefaEmail).autos === 'string' &&
        typeof (tarefa as TarefaEmail).pauta === 'string'
      ) {
        tarefas.push(tarefa as TarefaEmail);
      }
    }
  }
  return tarefas;
}

export function loteCompletamenteConfirmado(
  envios: { confirmado: boolean }[]
): boolean {
  return envios.length > 0 && envios.every((envio) => envio.confirmado);
}

export function detectarTransicaoConfirmacao(
  antes: { confirmado: boolean }[],
  depois: { confirmado: boolean }[]
): boolean {
  return (
    !loteCompletamenteConfirmado(antes) && loteCompletamenteConfirmado(depois)
  );
}

export function podeComunicarLote(lote: {
  status: string;
  envios: { confirmado: boolean }[];
}): boolean {
  return (
    lote.status === 'processado' && loteCompletamenteConfirmado(lote.envios)
  );
}

export function montarAssuntoComunicacao(
  orgao: string,
  dataSessao: string
): string {
  return `[${orgao} - Sessão: ${dataSessao}] Acórdãos para assinatura`;
}

export function montarTabelaResumoComunicacao(
  resumo: ResumoComunicacaoItem[]
): string {
  const celula = estiloCelulaTabela('left');
  const celulaNumero = estiloCelulaTabela('right');
  const cabecalho = estiloCabecalhoTabela('left');
  const cabecalhoNumero = estiloCabecalhoTabela('right');

  const linhas = resumo
    .map((item, indice) => {
      const fundo =
        indice % 2 === 0
          ? PALETA_EMAIL.linhaAlternada
          : PALETA_EMAIL.superficie;
      return `
                <tr style="background-color: ${fundo};">
                    <td style="${celula}">${escaparHtml(
                      item.etiqueta || 'Sem órgão'
                    )}</td>
                    <td style="${celula}">${escaparHtml(item.pauta)}</td>
                    <td style="${celulaNumero}">${item.quantidade}</td>
                </tr>`;
    })
    .join('\n');

  return `
        <table width="100%" style="width: 100%; max-width: ${LARGURA_EMAIL}px; margin: 0 auto; border-collapse: collapse; font-family: ${FONTE_EMAIL};">
            <thead>
                <tr>
                    <th style="${cabecalho}">Órgão</th>
                    <th style="${cabecalho}">Pauta</th>
                    <th style="${cabecalhoNumero}">Acórdãos</th>
                </tr>
            </thead>
            <tbody>
${linhas}
            </tbody>
        </table>
    `;
}

const TITULOS_DESEMBARGADOR = new Set([
  'des',
  'des.',
  'dr',
  'dr.',
  'dra',
  'dra.',
  'exmo',
  'exmo.',
  'exma',
  'exma.',
  'ministro',
  'ministra',
]);

export function primeiroNome(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const semTitulo = partes.filter(
    (parte) => !TITULOS_DESEMBARGADOR.has(parte.toLowerCase())
  );
  const escolhido = (semTitulo[0] ?? partes[0] ?? '').replace(/\.$/, '');
  if (!escolhido) {
    return '';
  }
  return escolhido.charAt(0).toUpperCase() + escolhido.slice(1).toLowerCase();
}

export function saudacaoPorHorario(agora: Date = new Date()): string {
  const hora = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(agora)
  );
  if (hora >= 6 && hora < 12) {
    return 'Bom dia';
  }
  if (hora >= 12 && hora < 18) {
    return 'Boa tarde';
  }
  return 'Boa noite';
}

export function listarEtiquetas(resumo: ResumoComunicacaoItem[]): string {
  const vistas = new Set<string>();
  const etiquetas: string[] = [];
  for (const item of resumo) {
    const etiqueta = item.etiqueta.trim();
    if (!etiqueta || vistas.has(etiqueta)) {
      continue;
    }
    vistas.add(etiqueta);
    etiquetas.push(etiqueta);
  }

  if (etiquetas.length === 0) {
    return '';
  }
  if (etiquetas.length === 1) {
    return etiquetas[0] ?? '';
  }
  return `${etiquetas.slice(0, -1).join(', ')} e ${
    etiquetas[etiquetas.length - 1]
  }`;
}

export function montarHtmlComunicacao(opts: {
  nomeDesembargador: string;
  resumo: ResumoComunicacaoItem[];
  remetenteNome?: string;
  agora?: Date;
}): string {
  const remetente = opts.remetenteNome?.trim() || config.smtpFromName;
  const tabela = montarTabelaResumoComunicacao(opts.resumo);
  const saudacao = saudacaoPorHorario(opts.agora);
  const nome = primeiroNome(opts.nomeDesembargador);
  const lista = listarEtiquetas(opts.resumo);
  const complemento = lista ? ` (${escaparHtml(lista)})` : '';

  const conteudo = `
    <div style="font-family: ${FONTE_EMAIL}; color: ${PALETA_EMAIL.texto}; font-size: 14px; line-height: 1.6;">
        <p style="margin: 0 0 12px; color: ${PALETA_EMAIL.primariaEscura}; font-size: 15px; font-weight: 600;">${saudacao}, Dr. ${escaparHtml(nome)}:</p>
        <p style="margin: 0 0 16px;">Os acórdãos da última sessão${complemento} estão prontos para assinatura:</p>
${tabela}
        <p style="margin: 16px 0 0; color: ${PALETA_EMAIL.textoSuave};">Att,<br/>${escaparHtml(remetente)}</p>
    </div>
    `;

  return molduraEmail(conteudo);
}

export interface CampoComunicacaoValidado {
  valor: string;
  erro: string | null;
}

export const LIMITE_ASSUNTO_COMUNICACAO = 200;

export const LIMITE_CORPO_COMUNICACAO = 200_000;

const ESTILOS_PERMITIDOS: sanitizeHtml.IOptions['allowedStyles'] = {
  '*': {
    'background-color': [/^.*$/],
    border: [/^.*$/],
    'border-collapse': [/^.*$/],
    'border-left': [/^.*$/],
    'border-radius': [/^.*$/],
    'border-top': [/^.*$/],
    color: [/^.*$/],
    'font-family': [/^.*$/],
    'font-size': [/^.*$/],
    'font-style': [/^.*$/],
    'font-weight': [/^.*$/],
    'line-height': [/^.*$/],
    margin: [/^.*$/],
    'max-width': [/^.*$/],
    padding: [/^.*$/],
    'text-align': [/^.*$/],
    'text-decoration': [/^.*$/],
    'vertical-align': [/^.*$/],
    width: [/^.*$/],
  },
};

const OPCOES_SANITIZE_CORPO: sanitizeHtml.IOptions = {
  allowedTags: [
    'a',
    'b',
    'blockquote',
    'br',
    'div',
    'em',
    'h1',
    'h2',
    'h3',
    'h4',
    'i',
    'li',
    'ol',
    'p',
    'span',
    'strong',
    'table',
    'tbody',
    'td',
    'tfoot',
    'th',
    'thead',
    'tr',
    'u',
    'ul',
  ],
  allowedAttributes: {
    '*': ['style', 'colspan', 'rowspan', 'width'],
    a: ['href', 'title', 'target', 'rel'],
  },
  allowedStyles: ESTILOS_PERMITIDOS,
  allowedSchemes: ['http', 'https', 'mailto'],
  transformTags: {
    a: sanitizeHtml.simpleTransform('a', {
      rel: 'noopener noreferrer',
    }),
  },
};

export function validarAssuntoComunicacao(
  assunto: unknown
): CampoComunicacaoValidado {
  const valor =
    typeof assunto === 'string' ? assunto.replace(/[\r\n]+/g, ' ').trim() : '';

  if (!valor) {
    return { valor: '', erro: 'Informe o assunto do e-mail.' };
  }
  if (valor.length > LIMITE_ASSUNTO_COMUNICACAO) {
    return {
      valor,
      erro:
        'O assunto deve ter no máximo ' +
        `${LIMITE_ASSUNTO_COMUNICACAO} caracteres.`,
    };
  }
  return { valor, erro: null };
}

export function sanitizarCorpoComunicacao(
  corpo: unknown
): CampoComunicacaoValidado {
  const bruto = typeof corpo === 'string' ? corpo.trim() : '';
  if (!bruto) {
    return { valor: '', erro: 'Informe o corpo do e-mail.' };
  }

  const valor = sanitizeHtml(bruto, OPCOES_SANITIZE_CORPO);
  const texto = sanitizeHtml(valor, {
    allowedTags: [],
    allowedAttributes: {},
  }).trim();

  if (!texto) {
    return {
      valor: '',
      erro: 'O corpo do e-mail não contém conteúdo válido.',
    };
  }
  if (valor.length > LIMITE_CORPO_COMUNICACAO) {
    return {
      valor,
      erro:
        'O corpo do e-mail excede o tamanho máximo de ' +
        `${LIMITE_CORPO_COMUNICACAO} caracteres.`,
    };
  }
  return { valor, erro: null };
}

export function normalizarBcc(
  responsaveis: { nome: string; email: string }[],
  emailPrincipal: string
): string[] {
  const principal = emailPrincipal.trim().toLowerCase();
  const vistos = new Set<string>();
  const resultado: string[] = [];

  for (const responsavel of responsaveis) {
    const email = responsavel.email.trim();
    const chave = email.toLowerCase();
    if (!email || chave === principal || vistos.has(chave)) {
      continue;
    }
    vistos.add(chave);
    resultado.push(email);
  }

  return resultado;
}

export function decidirEnvioComunicacao(
  status: StatusComunicacao | null,
  atualizadoEm: Date | null,
  agora: Date,
  timeoutMs = TIMEOUT_ENVIO_COMUNICACAO_MS
): DecisaoEnvioComunicacao {
  if (status === 'enviada') {
    return 'ja_enviada';
  }
  if (
    status === 'enviando' &&
    atualizadoEm &&
    agora.getTime() - atualizadoEm.getTime() < timeoutMs
  ) {
    return 'em_andamento';
  }
  return 'enviar';
}
