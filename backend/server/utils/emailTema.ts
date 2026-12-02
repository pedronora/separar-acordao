export const PALETA_EMAIL = {
  fundo: '#f4f7f8',
  superficie: '#ffffff',
  primaria: '#0e5a6b',
  primariaEscura: '#0a4552',
  primariaSuave: '#eaf3f5',
  borda: '#dce4e7',
  texto: '#1f2933',
  textoSuave: '#5a6b7a',
  cabecalhoTabela: '#edf3f4',
  linhaAlternada: '#fafcfc',
} as const;

export const FONTE_EMAIL = "'Segoe UI', Arial, Helvetica, sans-serif";

export const LARGURA_EMAIL = 600;

export function estiloCelulaTabela(
  alinhamento: 'left' | 'center' | 'right' = 'left',
  cor: string = PALETA_EMAIL.texto
): string {
  return (
    'padding: 10px 8px; ' +
    `border: 1px solid ${PALETA_EMAIL.borda}; ` +
    `color: ${cor}; ` +
    `text-align: ${alinhamento};`
  );
}

export function estiloCabecalhoTabela(
  alinhamento: 'left' | 'center' | 'right' = 'left'
): string {
  return (
    'padding: 10px 8px; ' +
    `border: 1px solid ${PALETA_EMAIL.borda}; ` +
    `background-color: ${PALETA_EMAIL.cabecalhoTabela}; ` +
    `color: ${PALETA_EMAIL.texto}; ` +
    'font-size: 12px; font-weight: 600; ' +
    `text-align: ${alinhamento};`
  );
}

export function molduraEmail(conteudo: string): string {
  return `
    <table width="100%" style="width: 100%; border-collapse: collapse; background-color: ${PALETA_EMAIL.fundo};">
        <tbody>
            <tr>
                <td style="padding: 24px 12px;">
                    <table width="${LARGURA_EMAIL}" style="width: ${LARGURA_EMAIL}px; max-width: 100%; margin: 0 auto; border-collapse: collapse; background-color: ${PALETA_EMAIL.superficie}; border: 1px solid ${PALETA_EMAIL.borda}; border-top: 6px solid ${PALETA_EMAIL.primaria}; border-radius: 8px;">
                        <tbody>
                            <tr>
                                <td style="padding: 24px;">
${conteudo}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </td>
            </tr>
        </tbody>
    </table>
    `;
}
