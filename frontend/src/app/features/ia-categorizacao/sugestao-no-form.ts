import { DestroyRef } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormGroup } from '@angular/forms';
import { Subject, catchError, map, of, switchMap } from 'rxjs';
import { IaCategorizacaoService } from './ia-categorizacao.service';
import { SugestaoGuardada } from './dto/ia-categorizacao.dto';

/**
 * Liga um form de criação de transação (com os campos `descricao` e `categoriaId`) à sugestão de categoria.
 *
 * - `pedir()` (no blur da descrição) pede a sugestão para a descrição atual; não volta a pedir para a mesma descrição,
 *   a não ser que o pedido anterior tenha falhado.
 * - A resposta só muda a categoria se a descrição do form ainda for a pedida.
 * - Um pedido novo cancela o anterior (`switchMap`), por isso uma resposta lenta (LLM) nunca se sobrepõe a uma mais recente.
 * - `paraEnviar()` (no submit) só devolve a sugestão se a descrição do form ainda for aquela para que foi pedida; se o
 *   utilizador mudou a descrição e submeteu antes de chegar uma sugestão nova, a transação vai sem sugestão.
 */
export class SugestaoNoForm {
  private readonly pedidos = new Subject<string>();
  /** Descrição (sem espaços nas pontas) do último pedido feito. */
  private descricaoPedida: string | null = null;
  /** Sugestão recebida para `descricaoPedida`; null enquanto o pedido decorre ou quando não há sugestão. */
  private guardada: SugestaoGuardada | null = null;

  constructor(
    private readonly service: IaCategorizacaoService,
    private readonly form: FormGroup,
    private readonly tipo: 'Entrada' | 'Saída',
    destroyRef: DestroyRef
  ) {
    this.pedidos.pipe(
      switchMap(descricao => this.service.sugerir(descricao, this.tipo).pipe(
        map(sugestao => ({ descricao, sugestao, falhou: false })),
        catchError(() => of({ descricao, sugestao: null, falhou: true }))
      )),
      takeUntilDestroyed(destroyRef)
    ).subscribe(({ descricao, sugestao, falhou }) => {
      if (descricao !== this.descricaoPedida) return;
      // Um pedido que falhou pode ser repetido no próximo blur com a mesma descrição
      if (falhou) {
        this.descricaoPedida = null;
        this.guardada = null;
        return;
      }
      // A descrição mudou no form desde o pedido (ainda sem blur): a resposta já não serve
      if (descricao !== this.descricaoAtual()) return;
      if (sugestao?.categoria?.id) {
        this.form.get('categoriaId')?.setValue(sugestao.categoria.id);
        this.guardada = { categoriaSugeridaId: sugestao.categoria.id, origemSugestao: sugestao.origem };
      } else {
        this.guardada = null;
      }
    });
  }

  /** Pede a sugestão para a descrição atual do form, se não estiver vazia nem já tiver sido pedida. */
  pedir(): void {
    const descricao = this.descricaoAtual();
    if (!descricao || descricao === this.descricaoPedida) return;
    this.descricaoPedida = descricao;
    this.guardada = null;
    this.pedidos.next(descricao);
  }

  /** A sugestão a gravar com a transação, ou null se não houver ou já não corresponder à descrição do form. */
  paraEnviar(): SugestaoGuardada | null {
    return this.guardada && this.descricaoAtual() === this.descricaoPedida ? this.guardada : null;
  }

  private descricaoAtual(): string {
    return String(this.form.get('descricao')?.value ?? '').trim();
  }
}
