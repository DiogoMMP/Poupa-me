import { Component, DestroyRef, inject, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { TransacoesCriarReembolsoViewModel } from './transacoes-criar-reembolso.view-model';
import { IaCategorizacaoService } from '../../../ia-categorizacao/ia-categorizacao.service';
import { SugestaoNoForm } from '../../../ia-categorizacao/sugestao-no-form';

import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { SelectComponent } from '../../../../shared/components/select/select.component';
import { ToSelectOptionsPipe } from '../../../../shared/pipes/to-select-options.pipe';
import { DatePickerComponent } from '../../../../shared/components/date-picker/date-picker.component';
import { MoneyInputComponent } from '../../../../shared/components/money-input/money-input.component';
import { getTodayIso } from '../../../../shared/utils/date-formatter.util';
@Component({
  selector: 'app-transacoes-criar-reembolso',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, IconComponent, SelectComponent, ToSelectOptionsPipe, DatePickerComponent, MoneyInputComponent],
  templateUrl: './transacoes-criar-reembolso.component.html',
  styleUrls: ['./transacoes-criar-reembolso.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [TransacoesCriarReembolsoViewModel]
})
export class TransacoesCriarReembolsoComponent {
  public vm = inject(TransacoesCriarReembolsoViewModel);
  private fb = inject(FormBuilder);
  private iaCategorizacaoService = inject(IaCategorizacaoService);

  form: FormGroup;
  /** Sugestão de categoria do form, enviada no submit para registar a categoria sugerida e a sua origem. */
  private sugestao: SugestaoNoForm;
  readonly todayIso = getTodayIso();

  constructor() {
    this.form = this.fb.group({
      data: ['', Validators.required],
      descricao: ['', Validators.required],
      valor: this.fb.group({
        valor: [0, [Validators.required, Validators.min(0.01)]],
        moeda: ['EUR', Validators.required]
      }),
      categoriaId: ['', Validators.required],
      cartaoCreditoId: ['', Validators.required],
    });
    this.sugestao = new SugestaoNoForm(this.iaCategorizacaoService, this.form, 'Entrada', inject(DestroyRef));
  }

  onDescricaoBlur() {
    this.sugestao.pedir();
  }

  onSubmit() {
    if (this.form.valid) {
      this.vm.submit(this.form.value, this.sugestao.paraEnviar());
    }
  }
}
