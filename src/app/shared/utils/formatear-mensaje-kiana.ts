function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Inserta saltos cuando el modelo pegó ítems de lista en una sola línea. */
function normalizarListasInline(texto: string): string {
  return texto
    .replace(/:\s+-\s+(?=\*\*)/g, ':\n\n- ')
    .replace(/\.\s+-\s+(?=\*\*)/g, '.\n- ')
    .replace(/(Descripción:[^.]*\.)\s+([A-ZÁÉÍÓÚÑ¿¡][\s\S]*)$/m, '$1\n\n$2');
}

function aplicarNegrita(texto: string): string {
  return texto.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
}

function esItemLista(linea: string): boolean {
  return /^[-*]\s+/.test(linea) || /^\d+\.\s+/.test(linea);
}

function contenidoItemLista(linea: string): string {
  return linea.replace(/^([-*]|\d+\.)\s+/, '');
}

/**
 * Convierte markdown ligero de Kiana a HTML seguro (negrita, listas, párrafos).
 */
export function formatearMensajeKiana(texto: string): string {
  const normalizado = normalizarListasInline(texto.trim());
  const lineas = escaparHtml(normalizado).split(/\n/);
  const bloques: string[] = [];
  let listaAbierta: 'ul' | 'ol' | null = null;
  let parrafo: string[] = [];

  const cerrarParrafo = (): void => {
    if (parrafo.length === 0) {
      return;
    }
    bloques.push(`<p>${aplicarNegrita(parrafo.join('<br>'))}</p>`);
    parrafo = [];
  };

  const cerrarLista = (): void => {
    if (listaAbierta) {
      bloques.push(`</${listaAbierta}>`);
      listaAbierta = null;
    }
  };

  for (const lineaCruda of lineas) {
    const linea = lineaCruda.trim();

    if (!linea) {
      cerrarParrafo();
      cerrarLista();
      continue;
    }

    if (esItemLista(linea)) {
      cerrarParrafo();
      const ordenada = /^\d+\.\s+/.test(linea);
      const tipo = ordenada ? 'ol' : 'ul';
      if (listaAbierta !== tipo) {
        cerrarLista();
        bloques.push(`<${tipo}>`);
        listaAbierta = tipo;
      }
      bloques.push(`<li>${aplicarNegrita(contenidoItemLista(linea))}</li>`);
      continue;
    }

    cerrarLista();
    parrafo.push(aplicarNegrita(linea));
  }

  cerrarParrafo();
  cerrarLista();

  return bloques.join('') || `<p>${aplicarNegrita(escaparHtml(texto.trim()))}</p>`;
}
