import { describe, it, expect } from '@jest/globals';
import { OrigemSugestao, ORIGENS_SUGESTAO } from '../ValueObjects/OrigemSugestao.js';
import { Transacao } from '../Entities/Transacao.js';
import { Descricao } from '../ValueObjects/Descricao.js';
import { Status } from '../ValueObjects/Status.js';
import { Data } from '../../Shared/ValueObjects/Data.js';
import { Dinheiro } from '../../Shared/ValueObjects/Dinheiro.js';
import { Tipo } from '../../Shared/ValueObjects/Tipo.js';
import { Nome } from '../../Shared/ValueObjects/Nome.js';
import { Icon } from '../../Shared/ValueObjects/Icon.js';
import { Categoria } from '../../Categoria/Entities/Categoria.js';
import { Conta } from '../../Conta/Entities/Conta.js';
import { UniqueEntityID } from '../../../core/domain/UniqueEntityID.js';

describe('OrigemSugestao', () => {
  it('as origens são historico, semelhante e llm, por esta ordem', () => {
    expect(ORIGENS_SUGESTAO).toEqual(['historico', 'semelhante', 'llm']);
  });

  it.each(['historico', 'semelhante', 'llm'])('aceita "%s"', origem => {
    const result = OrigemSugestao.create(origem);

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().value).toBe(origem);
  });

  it('tira os espaços nas pontas', () => {
    expect(OrigemSugestao.create(' llm ').getValue().value).toBe('llm');
  });

  it.each(['modelo', '', 'LLM'])('rejeita "%s"', origem => {
    expect(OrigemSugestao.create(origem).isFailure).toBe(true);
  });

  it('rejeita null', () => {
    expect(OrigemSugestao.create(null as unknown as string).isFailure).toBe(true);
  });
});

describe('Transacao.create — sugestão (categoriaSugerida + origemSugestao)', () => {
  const categoria = Categoria.create({ nome: Nome.create('Supermercado').getValue(), icon: Icon.create('🛒').getValue() }).getValue();
  const conta = Conta.create({
    userId: new UniqueEntityID('USR00000000001'),
    nome: Nome.create('Conta').getValue(),
    icon: Icon.create('💰').getValue(),
    saldo: Dinheiro.create(100, 'EUR').getValue()
  }).getValue();
  const origem = OrigemSugestao.create('semelhante').getValue();

  function criar(sugestao: { categoriaSugerida?: Categoria; origemSugestao?: OrigemSugestao }) {
    return Transacao.create({
      descricao: Descricao.create('Continente').getValue(),
      data: Data.createFromParts(1, 1, 2026).getValue(),
      valor: Dinheiro.create(20, 'EUR').getValue(),
      tipo: Tipo.create('Saída').getValue(),
      categoria,
      status: Status.create('Concluído').getValue(),
      conta,
      ...sugestao
    });
  }

  it('com as duas, a transação guarda-as', () => {
    const result = criar({ categoriaSugerida: categoria, origemSugestao: origem });

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().categoriaSugerida).toBe(categoria);
    expect(result.getValue().origemSugestao?.value).toBe('semelhante');
  });

  it('sem nenhuma, a transação fica sem sugestão', () => {
    const result = criar({});

    expect(result.isSuccess).toBe(true);
    expect(result.getValue().categoriaSugerida).toBeUndefined();
    expect(result.getValue().origemSugestao).toBeUndefined();
  });

  it('só a categoria sugerida falha', () => {
    expect(criar({ categoriaSugerida: categoria }).isFailure).toBe(true);
  });

  it('só a origem falha', () => {
    expect(criar({ origemSugestao: origem }).isFailure).toBe(true);
  });
});
