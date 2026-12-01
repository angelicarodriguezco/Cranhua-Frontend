import {
  Component,
  computed,
  ElementRef,
  inject,
  OnDestroy,
  signal,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { map, of, startWith, switchMap, tap } from 'rxjs';

import { RUTA_REGISTRAR_CAFETERIA } from '../../core/guards/cafeteria.guard';
import {
  CantonReferencia,
  ESTILOS_CAFE,
  EstiloCafe,
  Cafeteria,
} from '../../core/models/cafeteria.model';
import { Coordenada } from '../../core/models/finca.model';
import { HistorialTrazabilidad } from '../../core/models/historial-trazabilidad.model';
import { ItemMenu } from '../../core/models/menu-cafeteria.model';
import { injectCantones } from '../../core/services/canton.service';
import { CafeteriaService } from '../../core/services/cafeteria.service';
import { DashboardCafeteriaService } from '../../core/services/dashboard-cafeteria.service';
import { MenuCafeteriaService } from '../../core/services/menu-cafeteria.service';
import { mensajeDeError } from '../../core/utils/auth-error';
import { ModalConfirmacionComponent } from '../../shared/components/modal-confirmacion/modal-confirmacion.component';
import { ZonaPeligroComponent } from '../../shared/components/zona-peligro/zona-peligro.component';
import { formatearColones, formatearTelefono } from '../../shared/utils/formato';
import { ACCEPT_IMAGEN_PERFIL, validarImagenPerfil } from '../../shared/utils/imagen';
import {
  crearFormularioDatos,
  FormularioDatos,
} from '../onboarding-cafeteria/components/datos-cafeteria/datos-cafeteria.component';
import { MapaCafeteriaComponent } from '../onboarding-cafeteria/components/mapa-cafeteria/mapa-cafeteria.component';
import { MenuLateralComponent } from '../../shared/components/menu-lateral/menu-lateral.component';
import { EstadoCantonesComponent } from '../../shared/components/estado-cantones/estado-cantones.component';

export const RUTA_DASHBOARD_CAFETERIA = '/cafeteria/dashboard';
export const RUTA_MI_CAFETERIA = '/cafeteria/mi-cafeteria';
export const RUTA_PUBLICAR_MENU = '/cafeteria/menu';

export const DESCRIPCION_ELIMINAR_CAFETERIA =
  'Eliminar tu cafetería borra su perfil público y su menú. Tu cuenta de Cránhua sigue activa.';

export function avisoEliminarCafeteria(historial?: HistorialTrazabilidad | null): string | null {
  if (!historial?.tieneHistorial) {
    return null;
  }
  return `Esta cafetería ya vendió bebidas con código de trazabilidad visible para consumidores (por ejemplo ${historial.codigoEjemplo}). Eliminar tu cafetería no borra esos códigos, pero ya no vas a poder editar tu menú ni recibir nuevos pedidos.`;
}

type Campo = keyof FormularioDatos['controls'];
type Modo = 'vista' | 'edicion';

export function inicialesCafeteria(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) {
    return '?';
  }
  if (partes.length === 1) {
    return partes[0].slice(0, 2).toUpperCase();
  }
  return `${partes[0][0]}${partes[1][0]}`.toUpperCase();
}

function clonarCafeteria(cafeteria: Cafeteria): Cafeteria {
  return {
    ...cafeteria,
    ubicacion: { ...cafeteria.ubicacion },
    canton: cafeteria.canton
      ? { ...cafeteria.canton, cabecera: { ...cafeteria.canton.cabecera } }
      : null,
    estilos: [...cafeteria.estilos],
  };
}

@Component({
  selector: 'app-mi-cafeteria',
  imports: [
    EstadoCantonesComponent,
    MenuLateralComponent,
    ReactiveFormsModule,
    MapaCafeteriaComponent,
    ZonaPeligroComponent,
    ModalConfirmacionComponent,
  ],
  templateUrl: './mi-cafeteria.component.html',
  styleUrl: './mi-cafeteria.component.css',
  host: { '[attr.data-theme]': 'tema()' },
})
export class MiCafeteriaComponent implements OnDestroy {
  private readonly dashboard = inject(DashboardCafeteriaService);
  private readonly cafeteriaService = inject(CafeteriaService);
  private readonly cantones = injectCantones();
  private readonly menuService = inject(MenuCafeteriaService);
  private readonly router = inject(Router);

  protected readonly tema = this.dashboard.tema;
  protected readonly estilosDisponibles = ESTILOS_CAFE;
  protected readonly descripcionEliminar = DESCRIPCION_ELIMINAR_CAFETERIA;
  protected readonly colones = formatearColones;
  protected readonly acceptImagen = ACCEPT_IMAGEN_PERFIL;

  protected readonly formulario = crearFormularioDatos();
  protected readonly estilos = new FormControl<EstiloCafe[]>([], {
    nonNullable: true,
    validators: Validators.required,
  });

  protected readonly pin = signal<Coordenada | null>(null);
  protected readonly canton = computed<CantonReferencia | null>(() => {
    const pin = this.pin();
    return pin ? this.cantones.cantonDe(pin) : null;
  });
  protected readonly textoUbicacion = computed(() => {
    const canton = this.canton();
    return canton ? `${canton.nombre}, ${canton.provincia}` : '';
  });

  protected readonly cafeteria = signal<Cafeteria | null>(null);
  protected readonly modo = signal<Modo>('vista');
  protected readonly noEncontrado = signal(false);
  protected readonly intentoGuardar = signal(false);
  protected readonly modalEliminarAbierto = signal(false);
  protected readonly avisoEliminar = signal<string | null>(null);
  protected readonly portadaUrl = signal<string | null>(null);
  protected readonly errorPortada = signal<string | null>(null);
  protected readonly guardando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly itemsMenu = signal<ItemMenu[]>([]);
  protected readonly menuAbierto = signal(false);
  protected readonly cargandoMenu = signal(true);
  protected readonly errorMenu = signal<string | null>(null);

  protected readonly cafesMenu = computed(() =>
    this.itemsMenu().filter((item) => item.categoria === 'Café'),
  );
  protected readonly comidasMenu = computed(() =>
    this.itemsMenu().filter((item) => item.categoria === 'Otra comida'),
  );

  private archivoPortada: File | null = null;
  private portadaObjectUrl: string | null = null;
  private readonly inputPortada = viewChild<ElementRef<HTMLInputElement>>('inputPortada');

  private readonly nombreActual = toSignal(
    this.formulario.controls.nombre.valueChanges.pipe(
      startWith(this.formulario.controls.nombre.value),
      map((nombre) => nombre.trim()),
    ),
    { initialValue: '' },
  );

  protected readonly iniciales = computed(() => {
    if (this.modo() === 'edicion') {
      return inicialesCafeteria(this.nombreActual() || this.cafeteria()?.nombre || '');
    }
    return inicialesCafeteria(this.cafeteria()?.nombre || '');
  });

  constructor() {
    this.cafeteriaService.obtenerActual().subscribe({
      next: (cafeteria) => {
        if (!cafeteria) {
          this.noEncontrado.set(true);
          return;
        }
        this.aplicar(cafeteria);
        this.avisoEliminar.set(avisoEliminarCafeteria(cafeteria.historialTrazabilidad));
        this.modo.set('vista');
      },
      error: (error: unknown) => this.error.set(mensajeDeError(error)),
    });
    this.cargarMenu();
  }

  protected cargarMenu(): void {
    this.cargandoMenu.set(true);
    this.errorMenu.set(null);
    this.menuService.listar().subscribe({
      next: (items) => {
        this.itemsMenu.set(items);
        this.cargandoMenu.set(false);
      },
      error: (error: unknown) => {
        this.itemsMenu.set([]);
        this.errorMenu.set(mensajeDeError(error));
        this.cargandoMenu.set(false);
      },
    });
  }

  ngOnDestroy(): void {
    this.revocarPortadaObjectUrl();
  }

  protected invalido(campo: Campo): boolean {
    const control = this.formulario.controls[campo];
    return control.invalid && control.touched;
  }

  protected tieneError(campo: Campo, error: string): boolean {
    return this.invalido(campo) && this.formulario.controls[campo].hasError(error);
  }

  protected estilosInvalidos(): boolean {
    return this.estilos.invalid && this.estilos.touched;
  }

  protected ubicacionInvalida(): boolean {
    return this.intentoGuardar() && !this.canton();
  }

  protected seleccionado(estilo: EstiloCafe): boolean {
    return this.estilos.value.includes(estilo);
  }

  protected alternarEstilo(estilo: EstiloCafe): void {
    const actuales = this.estilos.value;
    const quitar = actuales.includes(estilo);
    this.estilos.setValue(
      ESTILOS_CAFE.filter((e) => (e === estilo ? !quitar : actuales.includes(e))),
    );
    this.estilos.markAsTouched();
  }

  protected editar(): void {
    const guardado = this.cafeteria();
    if (!guardado) {
      return;
    }
    this.aplicar(guardado);
    this.modo.set('edicion');
  }

  protected alternarMenu(): void {
    this.menuAbierto.update((abierto) => !abierto);
  }

  protected abrirSelectorPortada(): void {
    this.inputPortada()?.nativeElement.click();
  }

  protected alSeleccionarPortada(evento: Event): void {
    const input = evento.target as HTMLInputElement;
    const archivo = input.files?.[0];
    if (!archivo) {
      return;
    }
    const error = validarImagenPerfil(archivo);
    this.errorPortada.set(error);
    if (error) {
      input.value = '';
      return;
    }
    this.revocarPortadaObjectUrl();
    this.archivoPortada = archivo;
    this.portadaObjectUrl = URL.createObjectURL(archivo);
    this.portadaUrl.set(this.portadaObjectUrl);
  }

  protected cancelar(): void {
    const guardado = this.cafeteria();
    if (!guardado) {
      return;
    }
    this.aplicar(guardado);
    this.modo.set('vista');
  }

  protected guardar(): void {
    this.intentoGuardar.set(true);
    this.formulario.markAllAsTouched();
    this.estilos.markAsTouched();
    const actual = this.cafeteria();
    const canton = this.canton();
    const pin = this.pin();
    if (
      !actual ||
      this.formulario.invalid ||
      this.estilos.invalid ||
      !canton ||
      !pin ||
      this.guardando()
    ) {
      return;
    }

    const { nombre, descripcion, horario, contacto, telefono, correo } =
      this.formulario.getRawValue();
    const actualizado: Cafeteria = {
      id: actual.id,
      nombre: nombre.trim(),
      descripcion: descripcion.trim() || null,
      horario: horario.trim() || null,
      contacto: contacto.trim(),
      telefono: formatearTelefono(telefono),
      correo: correo.trim(),
      ubicacion: pin,
      canton,
      volumenMensual: actual.volumenMensual,
      estilos: [...this.estilos.value],
      propietarioId: actual.propietarioId,
      portadaUrl: actual.portadaUrl,
    };
    const portada = this.archivoPortada;

    this.guardando.set(true);
    this.error.set(null);
    this.cafeteriaService
      .actualizar(actualizado)
      .pipe(
        tap((cafeteria) => this.cafeteria.set(cafeteria)),
        switchMap((cafeteria) =>
          portada ? this.cafeteriaService.actualizarPortada(cafeteria.id, portada) : of(cafeteria),
        ),
      )
      .subscribe({
        next: (cafeteria) => {
          this.guardando.set(false);
          this.aplicar(cafeteria);
          this.modo.set('vista');
        },
        error: (error: unknown) => {
          this.guardando.set(false);
          this.error.set(mensajeDeError(error));
        },
      });
  }

  protected irAPublicarMenu(): void {
    void this.router.navigateByUrl(RUTA_PUBLICAR_MENU);
  }

  protected abrirModalEliminar(): void {
    this.modalEliminarAbierto.set(true);
  }

  protected cerrarModalEliminar(): void {
    this.modalEliminarAbierto.set(false);
  }

  protected confirmarEliminar(): void {
    this.modalEliminarAbierto.set(false);
    const actual = this.cafeteria();
    if (!actual) {
      return;
    }
    this.error.set(null);
    this.cafeteriaService.eliminar(actual.id).subscribe({
      next: () => void this.router.navigateByUrl(RUTA_REGISTRAR_CAFETERIA),
      error: (error: unknown) => this.error.set(mensajeDeError(error)),
    });
  }

  protected irAlDashboard(): void {
    void this.router.navigateByUrl(RUTA_DASHBOARD_CAFETERIA);
  }

  private aplicar(cafeteria: Cafeteria): void {
    const copia = clonarCafeteria(cafeteria);
    this.cafeteria.set(copia);
    this.noEncontrado.set(false);
    this.formulario.reset({
      nombre: copia.nombre,
      descripcion: copia.descripcion ?? '',
      horario: copia.horario ?? '',
      contacto: copia.contacto,
      telefono: copia.telefono,
      correo: copia.correo,
    });
    this.estilos.reset([...copia.estilos]);
    this.pin.set({ ...copia.ubicacion });
    this.intentoGuardar.set(false);
    this.error.set(null);
    this.errorPortada.set(null);
    this.archivoPortada = null;
    this.revocarPortadaObjectUrl();
    this.portadaUrl.set(copia.portadaUrl ?? null);
  }

  private revocarPortadaObjectUrl(): void {
    if (this.portadaObjectUrl) {
      URL.revokeObjectURL(this.portadaObjectUrl);
      this.portadaObjectUrl = null;
    }
  }
}
