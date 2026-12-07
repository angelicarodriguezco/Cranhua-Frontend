import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, RouterLink } from '@angular/router';

import { cosechaDePrueba } from '../../../../core/testing/cosechas-de-prueba';
import { TablaCosechasComponent } from './tabla-cosechas.component';

describe('TablaCosechasComponent', () => {
  let fixture: ComponentFixture<TablaCosechasComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TablaCosechasComponent],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(TablaCosechasComponent);
  });

  function celdas(): string[] {
    return [...fixture.nativeElement.querySelectorAll('tbody td')].map((td) =>
      td.textContent.trim().replace(/\s/g, ' '),
    );
  }

  it('muestra variedad, proceso, lote, precio, kg disponibles y estado', () => {
    fixture.componentRef.setInput('cosechas', [
      cosechaDePrueba({ codigoLote: 'CRH-2026-0007', estado: 'PUBLICADA' }),
    ]);
    fixture.detectChanges();

    expect(celdas()).toEqual([
      'Geisha',
      'Lavado',
      'CRH-2026-0007',
      '₡4 500',
      '720 kg',
      'Publicada',
      'Retirar  Eliminar  Editar →',
    ]);
  });

  it('sin pesos muestra "—" en lote y kg disponibles', () => {
    fixture.componentRef.setInput('cosechas', [
      cosechaDePrueba({ estado: 'BORRADOR', kgDisponibles: null, precioKg: 3800 }),
    ]);
    fixture.detectChanges();

    expect(celdas().slice(2, 6)).toEqual(['—', '₡3 800', '—', 'Borrador']);
  });

  it('cada fila abre la edición de su cosecha', () => {
    fixture.componentRef.setInput('cosechas', [cosechaDePrueba()]);
    fixture.detectChanges();

    const enlace = fixture.debugElement.query(By.css('tr.fila-enlace a'));
    expect(enlace.injector.get(RouterLink).href).toBe('/cafetalero/cosechas/c-1/editar');
  });

  it('resalta la cosecha indicada y hace scroll hasta ella', () => {
    const scroll = spyOn(Element.prototype, 'scrollIntoView');
    fixture.componentRef.setInput('cosechas', [
      cosechaDePrueba({ id: 'c-1' }),
      cosechaDePrueba({ id: 'c-2', variedad: 'Caturra' }),
    ]);
    fixture.componentRef.setInput('resaltada', 'c-2');
    fixture.detectChanges();

    const resaltadas = fixture.nativeElement.querySelectorAll('tr.fila-resaltada');
    expect(resaltadas.length).toBe(1);
    expect(resaltadas[0].textContent).toContain('Caturra');
    expect(scroll).toHaveBeenCalled();
    expect(scroll.calls.mostRecent().object).toBe(resaltadas[0]);
  });

  it('avisa cuando la finca no tiene cosechas', () => {
    fixture.componentRef.setInput('cosechas', []);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    expect(fixture.nativeElement.querySelector('.vacio').textContent).toContain(
      'todavía no tiene cosechas',
    );
  });

  it('el CTA vacío pasa ?volver= cuando hay rutaVolver', () => {
    fixture.componentRef.setInput('cosechas', []);
    fixture.componentRef.setInput('rutaVolver', '/cafetalero/fincas/f-1');
    fixture.detectChanges();

    const enlace = fixture.debugElement.query(By.css('.vacio a'));
    expect(enlace.injector.get(RouterLink).href).toBe(
      '/cafetalero/registrar-cosecha?volver=%2Fcafetalero%2Ffincas%2Ff-1',
    );
  });

  function botonesDe(fila = 0): HTMLButtonElement[] {
    const filas = fixture.nativeElement.querySelectorAll('tbody tr');
    return [...filas[fila].querySelectorAll('.accion button')];
  }

  function botonDe(fila = 0, texto?: string): HTMLButtonElement | null {
    const botones = botonesDe(fila);
    if (!texto) {
      return botones[0] ?? null;
    }
    return botones.find((b) => b.textContent?.trim() === texto) ?? null;
  }

  it('borrador con kg disponibles muestra Publicar y lo emite', () => {
    const publicadas: string[] = [];
    fixture.componentInstance.publicar.subscribe((id) => publicadas.push(id));
    fixture.componentRef.setInput('cosechas', [cosechaDePrueba({ estado: 'BORRADOR' })]);
    fixture.detectChanges();

    const boton = botonDe()!;
    expect(boton.textContent?.trim()).toBe('Publicar');
    expect(boton.disabled).toBeFalse();
    boton.click();
    expect(publicadas).toEqual(['c-1']);
  });

  it('sin kg disponibles deshabilita Publicar y avisa que falta el peso', () => {
    fixture.componentRef.setInput('cosechas', [
      cosechaDePrueba({ id: 'c-1', estado: 'BORRADOR', kgDisponibles: null }),
      cosechaDePrueba({ id: 'c-2', estado: 'BORRADOR', kgDisponibles: 0 }),
    ]);
    fixture.detectChanges();

    expect(botonDe(0)!.disabled).toBeTrue();
    expect(botonDe(1)!.disabled).toBeTrue();
    expect(fixture.nativeElement.querySelectorAll('.falta-peso').length).toBe(2);
  });

  it('agotada solo tiene Eliminar', () => {
    fixture.componentRef.setInput('cosechas', [
      cosechaDePrueba({ estado: 'AGOTADA', kgDisponibles: 0 }),
    ]);
    fixture.detectChanges();
    expect(botonesDe().map((b) => b.textContent?.trim())).toEqual(['Eliminar']);
  });

  it('deshabilita el botón de la cosecha que se está procesando', () => {
    fixture.componentRef.setInput('cosechas', [
      cosechaDePrueba({ id: 'c-1', estado: 'BORRADOR' }),
      cosechaDePrueba({ id: 'c-2', estado: 'PUBLICADA' }),
    ]);
    fixture.componentRef.setInput('procesando', 'c-2');
    fixture.detectChanges();

    expect(botonDe(0, 'Publicar')!.disabled).toBeFalse();
    expect(botonDe(0, 'Eliminar')!.disabled).toBeFalse();
    expect(botonDe(1, 'Retirar')!.disabled).toBeTrue();
    expect(botonDe(1, 'Eliminar')!.disabled).toBeTrue();
  });

  it('Retirar abre el modal y solo emite al confirmar', () => {
    const retiradas: string[] = [];
    fixture.componentInstance.retirar.subscribe((id) => retiradas.push(id));
    fixture.componentRef.setInput('cosechas', [cosechaDePrueba({ estado: 'PUBLICADA' })]);
    fixture.detectChanges();

    botonDe(0, 'Retirar')!.click();
    fixture.detectChanges();
    const modal: HTMLElement = fixture.nativeElement.querySelector('app-modal-confirmacion');
    expect(modal.textContent).toContain('Retirar cosecha');
    expect(modal.textContent).toContain('La cosecha deja de aparecer para los tostadores.');
    expect(retiradas).toEqual([]);

    modal.querySelector<HTMLButtonElement>('.modal__btn--secundario')!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-modal-confirmacion')).toBeNull();
    expect(retiradas).toEqual([]);

    botonDe(0, 'Retirar')!.click();
    fixture.detectChanges();
    const confirmar = fixture.nativeElement.querySelector('.modal__btn--peligro');
    expect(confirmar.textContent.trim()).toBe('Sí, retirar');
    confirmar.click();
    fixture.detectChanges();
    expect(retiradas).toEqual(['c-1']);
    expect(fixture.nativeElement.querySelector('app-modal-confirmacion')).toBeNull();
  });

  it('Eliminar abre el modal y solo emite al confirmar', () => {
    const eliminadas: string[] = [];
    fixture.componentInstance.eliminar.subscribe((id) => eliminadas.push(id));
    fixture.componentRef.setInput('cosechas', [cosechaDePrueba({ estado: 'BORRADOR' })]);
    fixture.detectChanges();

    botonDe(0, 'Eliminar')!.click();
    fixture.detectChanges();
    const modal: HTMLElement = fixture.nativeElement.querySelector('app-modal-confirmacion');
    expect(modal.textContent).toContain('¿Eliminar cosecha Geisha?');
    expect(eliminadas).toEqual([]);

    modal.querySelector<HTMLButtonElement>('.modal__btn--secundario')!.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('app-modal-confirmacion')).toBeNull();

    botonDe(0, 'Eliminar')!.click();
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.modal__btn--peligro')!.click();
    fixture.detectChanges();
    expect(eliminadas).toEqual(['c-1']);
    expect(fixture.nativeElement.querySelector('app-modal-confirmacion')).toBeNull();
  });
});
