import { formatearMensajeKiana } from './formatear-mensaje-kiana';

describe('formatearMensajeKiana', () => {
  it('escapa HTML y aplica negrita', () => {
    expect(formatearMensajeKiana('Hola <b>x</b> y **mundo**')).toBe(
      '<p>Hola &lt;b&gt;x&lt;/b&gt; y <strong>mundo</strong></p>',
    );
  });

  it('convierte listas con saltos de línea', () => {
    const html = formatearMensajeKiana('Opciones:\n\n- **Uno** detalle\n- Dos\n\nFin.');
    expect(html).toContain('<p>Opciones:</p>');
    expect(html).toContain('<ul><li><strong>Uno</strong> detalle</li><li>Dos</li></ul>');
    expect(html).toContain('<p>Fin.</p>');
  });

  it('separa listas pegadas en una sola línea como las de tostadores', () => {
    const texto =
      'Aquí tienes los tostadores registrados en la plataforma: - **Café del Cerro Demo** (Heredia, Barva) — Estilo de tueste: Claro. Descripción: Perfiles claros de altura; enfoque en filtro y origen único. - **Grano y Fuego Demo** (San José, Tarrazú) — Estilos de tueste: Medio, Oscuro. Descripción: Tueste medio y oscuro para espresso de cafetería, lotes pequeños de Tarrazú. - **Tueste Volcán Demo** (San José, San José) — Estilos de tueste: Claro, Medio. Descripción: Tueste de perfil claro y medio para cafeterías de especialidad. Si necesitas buscar en una provincia o cantón específico, dime y lo filtramos.';

    const html = formatearMensajeKiana(texto);

    expect(html).toContain('<p>Aquí tienes los tostadores registrados en la plataforma:</p>');
    expect(html).toContain('<li><strong>Café del Cerro Demo</strong>');
    expect(html).toContain('<li><strong>Grano y Fuego Demo</strong>');
    expect(html).toContain('<li><strong>Tueste Volcán Demo</strong>');
    expect(html).toContain(
      '<p>Si necesitas buscar en una provincia o cantón específico, dime y lo filtramos.</p>',
    );
    expect(html).not.toContain('**');
  });
});
