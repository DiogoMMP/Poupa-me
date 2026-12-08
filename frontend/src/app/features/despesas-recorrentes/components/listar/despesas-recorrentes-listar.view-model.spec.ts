import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { BehaviorSubject, Subject, of } from 'rxjs';
import type { Mock, MockedObject } from 'vitest';
import { DespesasRecorrentesListViewModel } from './despesas-recorrentes-listar.view-model';
import { TransacoesService } from '../../../transacoes/services/transacoes.service';
import { TransacoesMapper } from '../../../transacoes/mappers/transacoes.mapper';
import { TransacaoModel } from '../../../transacoes/models/transacoes.model';
import { DespesasRecorrentesService } from '../../services/despesas-recorrentes.service';
import { CategoriasService } from '../../../categorias/services/categorias.service';
import { NotificationService } from '../../../../services/notification.service';
import { SelectedBancoService } from '../../../../services/selected-banco.service';

describe('DespesasRecorrentesListViewModel (estado ao voltar à lista)', () => {
  let transacoes: MockedObject<TransacoesService>;
  let bancoId$: BehaviorSubject<string | null>;
  let categoriasGetAll: Mock;

  /** `count` fake transactions with the given status (the mapper is stubbed to pass them through) */
  const items = (count: number, status: string) => of(Array.from({ length: count }, () => ({ status })));

  const newViewModel = () => TestBed.runInInjectionContext(() => new DespesasRecorrentesListViewModel());

  beforeEach(() => {
    vi.spyOn(TransacoesMapper, 'toModelArray').mockImplementation(dtos => dtos as unknown as TransacaoModel[]);
    transacoes = {
      getDespesaRecorrenteByStatus: vi.fn().mockName('TransacoesService.getDespesaRecorrenteByStatus'),
      getDespesaRecorrenteByCategoria: vi.fn().mockName('TransacoesService.getDespesaRecorrenteByCategoria'),
      getDespesaRecorrenteByPeriod: vi.fn().mockName('TransacoesService.getDespesaRecorrenteByPeriod')
    } as MockedObject<TransacoesService>;
    transacoes.getDespesaRecorrenteByStatus.mockImplementation(status => items(35, status) as never);
    transacoes.getDespesaRecorrenteByCategoria.mockReturnValue(items(35, 'Pendente') as never);
    transacoes.getDespesaRecorrenteByPeriod.mockReturnValue(items(35, 'Concluído') as never);
    bancoId$ = new BehaviorSubject<string | null>('BNC1');
    categoriasGetAll = vi.fn().mockName('getAll').mockReturnValue(of([]));

    TestBed.configureTestingModule({
      providers: [
        { provide: Router, useValue: { events: new Subject<unknown>() } },
        { provide: TransacoesService, useValue: transacoes },
        { provide: DespesasRecorrentesService, useValue: { getSemValorPorTipo: () => of([]) } },
        { provide: CategoriasService, useValue: { getAll: categoriasGetAll } },
        {
          provide: NotificationService,
          useValue: {
            success: vi.fn().mockName('NotificationService.success'),
            error: vi.fn().mockName('NotificationService.error')
          }
        },
        {
          provide: SelectedBancoService,
          useValue: { selectedBancoId$: bancoId$.asObservable(), get currentBancoId() { return bancoId$.value; } }
        }
      ]
    });
  });

  afterEach(() => vi.restoreAllMocks());

  it('a new list (back from a form) starts with the filters and pages the previous one had', () => {
    const before = newViewModel();
    before.applyPendenteFilters({ categoriaId: 'CAT1', period: '' });
    before.pendentePage = 3;
    before.applyConcluidaFilters({ categoriaId: '', period: 'Último Ano' });
    before.concluidaPage = 2;

    transacoes.getDespesaRecorrenteByCategoria.mockClear();
    transacoes.getDespesaRecorrenteByPeriod.mockClear();
    const after = newViewModel();

    expect(after.pendenteFilters).toEqual({ categoriaId: 'CAT1', period: '' });
    expect(after.concluidaFilters).toEqual({ categoriaId: '', period: 'Último Ano' });
    expect(after.pendentePage).toBe(3);
    expect(after.concluidaPage).toBe(2);
    expect(transacoes.getDespesaRecorrenteByCategoria).toHaveBeenCalledWith('CAT1', 'BNC1');
    expect(transacoes.getDespesaRecorrenteByPeriod).toHaveBeenCalledWith('Último Ano', 'BNC1');
  });

  it('a saved page that no longer exists falls back to the last page', () => {
    const vm = newViewModel();
    vm.pendentePage = 4; // 35 items → 4 pages of 10

    vm.pendentes$.next(Array.from({ length: 12 }, () => ({ status: 'Pendente' }) as TransacaoModel));

    expect(vm.pendentePage).toBe(2);
    expect(newViewModel().pendentePage).toBe(2);
  });

  it('a late answer for the previous banco does not clamp the pages after a banco switch', () => {
    const oldPendentes = new Subject<unknown[]>();
    const oldConcluidas = new Subject<unknown[]>();
    // Default filters: Pendente has none (loaded by status), Concluído filters by period 'Este Mês'
    transacoes.getDespesaRecorrenteByStatus.mockImplementation((status, bancoId) =>
      (bancoId === 'BNC1' ? oldPendentes : items(35, status)) as never);
    transacoes.getDespesaRecorrenteByPeriod.mockImplementation((_period, bancoId) =>
      (bancoId === 'BNC1' ? oldConcluidas : items(35, 'Concluído')) as never);
    const vm = newViewModel();
    vm.pendentePage = 3;
    vm.concluidaPage = 3;

    const newCategorias = new Subject<never[]>();
    categoriasGetAll.mockReturnValue(newCategorias);
    bancoId$.next('BNC2');
    // The previous banco answers while the new one is still loading its categories
    oldPendentes.next(Array.from({ length: 12 }, () => ({ status: 'Pendente' })));
    oldConcluidas.next(Array.from({ length: 12 }, () => ({ status: 'Concluído' })));

    expect(vm.pendentePage).toBe(3);
    expect(vm.concluidaPage).toBe(3);

    newCategorias.next([]);
    expect(vm.pendentePage).toBe(3); // 35 items in the new banco: page 3 exists
    expect(vm.concluidaPage).toBe(3);
  });
});
