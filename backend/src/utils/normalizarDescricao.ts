/**
 * Normalizes a transaction description so that small variations of the same name compare equal (F0009):
 * lowercase → NFD decomposition without diacritics → digits removed → every run of characters other than a-z becomes
 * one space → spaces collapsed and trimmed. e.g. "Pagamento 123 - Tarifário" → "pagamento tarifario".
 *
 * The examples in backend/tests/fixtures/exemplos_normalizacao.json pin these rules (backend/tests/normalizarDescricao.spec.ts).
 */
export function normalizarDescricao(descricao: string): string {
    return descricao
        .toLowerCase()
        .normalize('NFD')
        .replace(/\p{M}/gu, '')
        .replace(/[0-9]/g, '')
        .replace(/[^a-z]+/g, ' ')
        .trim();
}
