import { Component, OnInit, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { DespesasRecorrentesListarRegrasViewModel } from './despesas-recorrentes-listar-regras.view-model';
import { formatEntityReference as formatEntityReferenceUtil } from '../../../../shared/utils/entity-reference.util';

import { IconComponent } from '../../../../shared/components/icon/icon.component';
@Component({
  selector: 'app-despesas-recorrentes-listar-regras',
  standalone: true,
  imports: [CommonModule, RouterModule, IconComponent],
  templateUrl: './despesas-recorrentes-listar-regras.component.html',
  styleUrls: ['./despesas-recorrentes-listar-regras.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [DespesasRecorrentesListarRegrasViewModel]
})
export class DespesasRecorrentesListarRegrasComponent implements OnInit {
  public vm = inject(DespesasRecorrentesListarRegrasViewModel);
  public auth = this.vm.auth;
  public formatEntityReference = formatEntityReferenceUtil;

  ngOnInit(): void {
    // loadData is triggered by selectedBancoId$ subscription in the ViewModel constructor
  }

  deleteRegra(id: string): void {
    this.vm.deleteRegra(id);
  }
}
