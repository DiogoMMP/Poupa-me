import { Component, inject, ViewChild, ElementRef, OnInit, OnDestroy, ChangeDetectorRef, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { RouterModule, ActivatedRoute } from '@angular/router';
import { createPicker } from 'picmo';
import { Subscription } from 'rxjs';
import { DespesasRecorrentesEditarRegraViewModel } from './despesas-recorrentes-editar-regra.view-model';
import { TipoDespesaRecorrente, UpdateDespesaRecorrenteDTO } from '../../dto/despesas-recorrentes.dto';

import { IconComponent } from '../../../../shared/components/icon/icon.component';
import { SelectComponent, AppSelectOption } from '../../../../shared/components/select/select.component';
import { ToSelectOptionsPipe } from '../../../../shared/pipes/to-select-options.pipe';
import { MoneyInputComponent } from '../../../../shared/components/money-input/money-input.component';
import { IntegerInputComponent } from '../../../../shared/components/integer-input/integer-input.component';
@Component({
  selector: 'app-despesas-recorrentes-editar-regra',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterModule, IconComponent, SelectComponent, ToSelectOptionsPipe, MoneyInputComponent, IntegerInputComponent],
  templateUrl: './despesas-recorrentes-editar-regra.component.html',
  styleUrls: ['./despesas-recorrentes-editar-regra.component.css'],
  changeDetection: ChangeDetectionStrategy.Eager,
  providers: [DespesasRecorrentesEditarRegraViewModel]
})
export class DespesasRecorrentesEditarRegraComponent implements OnInit, OnDestroy {
  public vm = inject(DespesasRecorrentesEditarRegraViewModel);
  private fb = inject(FormBuilder);
  private cdr = inject(ChangeDetectorRef);
  private route = inject(ActivatedRoute);
  private formSubscriptions = new Subscription();

  @ViewChild('emojiPickerContainer') pickerContainer!: ElementRef<HTMLElement>;

  showEmojiPicker = false;
  private picker: any = null;
  private regraId: string | null = null;

  form: FormGroup = this.fb.group({
    nome:            ['', Validators.required],
    icon:            ['', Validators.required],
    tipo:            ['Despesa Mensal', Validators.required],
    categoriaId:     [null, Validators.required],
    contaOrigemId:   [null, Validators.required],
    contaDestinoId:  [null, Validators.required],
    contaPoupancaId: [null],
    imediata:        [false],
    valor: this.fb.group({
      valor: [null],
      moeda: ['EUR']
    }),
    diaDaSemana: [null],
    diaDoMes: [null, [Validators.min(1), Validators.max(31)]],
    mes: [null, [Validators.min(1), Validators.max(12)]],
  });

  get isImediata(): boolean {
    return !!this.form.get('imediata')?.value;
  }

  get isPoupanca(): boolean {
    return this.form.get('tipo')?.value === 'Poupança';
  }

  get isDespesaSemanal(): boolean {
    return this.form.get('tipo')?.value === 'Despesa Semanal';
  }

  get isDespesaMensal(): boolean {
    return this.form.get('tipo')?.value === 'Despesa Mensal';
  }

  get isDespesaAnual(): boolean {
    return this.form.get('tipo')?.value === 'Despesa Anual';
  }

  readonly tipoOptions: AppSelectOption[] = [
    { value: 'Despesa Semanal', label: 'Despesa Semanal' },
    { value: 'Despesa Mensal', label: 'Despesa Mensal' },
    { value: 'Despesa Anual', label: 'Despesa Anual' },
    { value: 'Poupança', label: 'Poupança' },
  ];

  readonly diaDaSemanaOptions: AppSelectOption[] = [
    { value: 1, label: 'Segunda-feira' },
    { value: 2, label: 'Terça-feira' },
    { value: 3, label: 'Quarta-feira' },
    { value: 4, label: 'Quinta-feira' },
    { value: 5, label: 'Sexta-feira' },
    { value: 6, label: 'Sábado' },
    { value: 7, label: 'Domingo' },
  ];

  ngOnInit(): void {
    this.regraId = this.route.snapshot.paramMap.get('id');
    if (this.regraId) this.vm.load(this.regraId);

    const imediataControl = this.form.get('imediata');
    const tipoControl = this.form.get('tipo');

    if (imediataControl) {
      this.formSubscriptions.add(
        imediataControl.valueChanges.subscribe((value) => this.updateContaDestinoValidator(!!value))
      );
      this.updateContaDestinoValidator(!!imediataControl.value, true);
    }

    if (tipoControl) {
      this.formSubscriptions.add(
        tipoControl.valueChanges.subscribe((value) => this.syncScheduledFields(value as TipoDespesaRecorrente))
      );
      this.syncScheduledFields(tipoControl.value as TipoDespesaRecorrente);
    }

    this.formSubscriptions.add(this.vm.regra$.subscribe(regra => {
      if (!regra) return;
      this.form.patchValue({
        nome:            regra.nome,
        icon:            regra.icon,
        tipo:            regra.tipo,
        categoriaId:     regra.categoriaId,
        contaOrigemId:   regra.contaOrigemId,
        contaDestinoId:  regra.contaDestinoId ?? null,
        contaPoupancaId: regra.contaPoupancaId ?? null,
        imediata:        regra.imediata ?? false,
        valor: {
          valor: regra.valor ?? null,
          moeda: regra.moeda ?? 'EUR'
        },
        diaDaSemana: regra.diaDaSemana ?? null,
        diaDoMes: regra.diaDoMes ?? null,
        mes: regra.mes ?? null,
      });
      this.updateContaDestinoValidator(!!regra.imediata, true);
      this.syncScheduledFields(regra.tipo as TipoDespesaRecorrente);
    }));
  }

  ngOnDestroy(): void {
    this.formSubscriptions.unsubscribe();
    this.destroyPicker();
  }

  private updateContaDestinoValidator(imediata: boolean, preserveValue = false): void {
    const contaDestinoControl = this.form.get('contaDestinoId');
    if (!contaDestinoControl) return;

    if (imediata) {
      contaDestinoControl.clearValidators();
    } else {
      contaDestinoControl.setValidators([Validators.required]);
    }

    if (!preserveValue) {
      contaDestinoControl.setValue(null, { emitEvent: false });
    }

    contaDestinoControl.updateValueAndValidity({ emitEvent: false });
  }

  private syncScheduledFields(tipo: TipoDespesaRecorrente): void {
    const diaDaSemanaControl = this.form.get('diaDaSemana');
    const diaDoMesControl = this.form.get('diaDoMes');
    const mesControl = this.form.get('mes');

    if (tipo === 'Despesa Semanal') {
      diaDoMesControl?.setValue(null, { emitEvent: false });
      mesControl?.setValue(null, { emitEvent: false });
      return;
    }

    if (tipo === 'Despesa Mensal' || tipo === 'Poupança') {
      diaDaSemanaControl?.setValue(null, { emitEvent: false });
      mesControl?.setValue(null, { emitEvent: false });
      return;
    }

    if (tipo === 'Despesa Anual') {
      diaDaSemanaControl?.setValue(null, { emitEvent: false });
    }
  }

  initializePicker(): void {
    if (!this.picker && this.pickerContainer) {
      setTimeout(() => {
        this.picker = createPicker({
          rootElement: this.pickerContainer.nativeElement,
          theme: 'dark',
          showPreview: false,
          showRecents: true,
          emojiSize: '1.5rem',
          emojisPerRow: 9,
          visibleRows: 8,
        });
        this.picker.addEventListener('emoji:select', (event: any) => {
          this.form.patchValue({ icon: event.emoji });
          this.closeEmojiPicker();
        });
      }, 0);
    }
  }

  toggleEmojiPicker(): void {
    this.showEmojiPicker = !this.showEmojiPicker;
    if (this.showEmojiPicker) {
      setTimeout(() => this.initializePicker(), 50);
    } else {
      this.destroyPicker();
    }
  }

  closeEmojiPicker(): void {
    this.showEmojiPicker = false;
    this.destroyPicker();
    this.cdr.detectChanges();
  }

  destroyPicker(): void {
    if (this.picker) {
      this.picker.destroy();
      this.picker = null;
    }
  }

  onSubmit(): void {
    if (this.form.invalid || !this.regraId) return;

    const raw = this.form.value;
    const tipo = raw.tipo as TipoDespesaRecorrente;
    const valorNum = raw.valor?.valor;
    const valorPayload = (valorNum !== null && valorNum !== undefined && valorNum !== '')
      ? { valor: Number(valorNum), moeda: raw.valor.moeda || 'EUR' }
      : undefined;

    const payload: UpdateDespesaRecorrenteDTO = {
      nome:            raw.nome,
      icon:            raw.icon,
      tipo,
      categoriaId:     raw.categoriaId,
      contaOrigemId:   raw.contaOrigemId,
      contaDestinoId:  raw.imediata ? undefined : raw.contaDestinoId || undefined,
      contaPoupancaId: raw.contaPoupancaId || undefined,
      imediata:        raw.imediata,
      valor:           valorPayload,
      diaDaSemana:     tipo === 'Despesa Semanal' ? (raw.diaDaSemana ? Number(raw.diaDaSemana) : undefined) : undefined,
      diaDoMes:        (tipo === 'Despesa Mensal' || tipo === 'Despesa Anual' || tipo === 'Poupança') ? (raw.diaDoMes ? Number(raw.diaDoMes) : undefined) : undefined,
      mes:             tipo === 'Despesa Anual' ? (raw.mes ? Number(raw.mes) : undefined) : undefined,
    };

    this.vm.update(this.regraId, payload);
  }
}
