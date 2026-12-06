/** With at least this many documentos, the words found in more than FRACAO_MAXIMA_FREQUENTE of them are ignored. */
export const MINIMO_DOCUMENTOS_FILTRO_FREQUENTES = 20;
export const FRACAO_MAXIMA_FREQUENTE = 0.1;

/** Distinct words of a normalized descricao, without the 1-letter ones. */
export function palavrasDaDescricao(normalizada: string): string[] {
    return [...new Set(normalizada.split(' ').filter(palavra => palavra.length >= 2))];
}

/**
 * How much of `consulta` each documento covers (F0010): Σ idf(words in both) / Σ idf(words of consulta), in [0, 1].
 * Both sides are already normalized (normalizarDescricao). With at least MINIMO_DOCUMENTOS_FILTRO_FREQUENTES documentos,
 * the words found in more than FRACAO_MAXIMA_FREQUENTE of them are ignored, so generic words ("compra", "pagamento")
 * do not make every descricao similar. Words of `consulta` that no documento has do not count, since they say nothing
 * about any of them. When no word of `consulta` is left, every documento scores 0.
 * @returns One score per documento, in the same order.
 */
export function calcularSemelhancas(consulta: string, documentos: string[]): number[] {
    const n = documentos.length;
    if (n === 0) return [];

    const palavrasPorDocumento = documentos.map(palavrasDaDescricao);
    const df = new Map<string, number>();
    for (const palavras of palavrasPorDocumento) {
        for (const palavra of palavras) df.set(palavra, (df.get(palavra) ?? 0) + 1);
    }

    const frequentes = new Set<string>();
    if (n >= MINIMO_DOCUMENTOS_FILTRO_FREQUENTES) {
        for (const [palavra, contagem] of df) {
            if (contagem / n > FRACAO_MAXIMA_FREQUENTE) frequentes.add(palavra);
        }
    }

    const idf = (palavra: string): number => Math.log((n + 1) / ((df.get(palavra) ?? 0) + 1)) + 1;

    const palavrasConsulta = palavrasDaDescricao(consulta)
        .filter(palavra => (df.get(palavra) ?? 0) > 0 && !frequentes.has(palavra));
    if (palavrasConsulta.length === 0) return documentos.map(() => 0);

    const total = palavrasConsulta.reduce((soma, palavra) => soma + idf(palavra), 0);

    return palavrasPorDocumento.map(palavras => {
        const doDocumento = new Set(palavras);
        const emComum = palavrasConsulta
            .filter(palavra => doDocumento.has(palavra))
            .reduce((soma, palavra) => soma + idf(palavra), 0);
        return emComum / total;
    });
}
