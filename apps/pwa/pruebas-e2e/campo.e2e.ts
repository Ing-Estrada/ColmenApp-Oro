import { type BrowserContext, type Page, expect, test } from '@playwright/test';

/**
 * Trabajo de campo de punta a punta (especificación de interfaz, entregable 6;
 * resultados en docs/14-verificacion-ux.md).
 *
 * Todo ocurre en un solo contexto, en serie: un ingreso, y el teléfono
 * «se cierra y se vuelve a abrir» abriendo otra página del mismo contexto, que
 * conserva el almacenamiento local, como un celular real.
 */

const USUARIO = process.env['E2E_USUARIO'] ?? 'registrador';
const CONTRASENA = process.env['E2E_CONTRASENA'] ?? '';
const API_LOTE = '**/api/v1/sincronizacion/lote';

test.describe.configure({ mode: 'serial' });
test.skip(!CONTRASENA, 'Defina E2E_CONTRASENA con la contraseña del registrador de prueba.');

let contexto: BrowserContext;
let pagina: Page;
let codigo = '';

const paso = (n: number) => pagina.locator('.pasos__texto', { hasText: `Paso ${String(n)} de 6` });

/** La identidad de la colmena se ve en todo momento mientras se captura. */
async function identidadVisible(): Promise<void> {
  const codigoVisible = pagina.locator('.identidad__codigo');
  await expect(codigoVisible).toHaveText(codigo);
  await expect(codigoVisible).toBeInViewport();
}

/**
 * Borradores que quedan en el teléfono. Se espera más que la pausa del
 * guardado diferido (400 ms): un guardado en espera no debe revivir un
 * borrador ya completado o descartado.
 */
async function borradoresEnElTelefono(): Promise<number> {
  await pagina.waitForTimeout(1_000);
  return pagina.evaluate(
    () =>
      new Promise<number>((resolver, rechazar) => {
        const p = indexedDB.open('colmenapp-oro');
        p.onerror = () => rechazar(p.error);
        p.onsuccess = () => {
          const contar = p.result.transaction('borradores').objectStore('borradores').count();
          contar.onsuccess = () => {
            resolver(contar.result);
            p.result.close();
          };
          contar.onerror = () => rechazar(contar.error);
        };
      }),
  );
}

// Dentro de los ganchos, `browser.newContext()` ya aplica las opciones `use`
// de la configuración (teléfono, origen, idioma, ubicación).
test.beforeAll(async ({ browser }) => {
  contexto = await browser.newContext();
  pagina = await contexto.newPage();
});

test.afterAll(async () => {
  await contexto.close();
});

test('ingreso con señal y preparación para trabajar sin ella', async () => {
  await pagina.goto('/ingreso');
  await pagina.getByLabel('Usuario').fill(USUARIO);
  await pagina.getByLabel('Contraseña', { exact: true }).fill(CONTRASENA);
  await pagina.getByRole('button', { name: 'Ingresar' }).click();
  // RNF-12: la primera vez (o si cambió el texto) se acepta la autorización de datos.
  const autorizacion = pagina.getByRole('checkbox', { name: /acepto el tratamiento/ });
  const inicio = pagina.getByText('¿Qué apiario visita hoy?');
  await expect(autorizacion.or(inicio)).toBeVisible();
  if (await autorizacion.isVisible()) {
    await autorizacion.check();
    await pagina.getByRole('button', { name: 'Aceptar y continuar' }).click();
  }
  await expect(inicio).toBeVisible();
  // El service worker precarga las pantallas de campo: sin él no hay modo avión.
  await pagina.evaluate(() => navigator.serviceWorker.ready);
  await expect(pagina.getByRole('navigation', { name: 'Secciones' })).toBeVisible();
});

test('inspección completa en modo avión: retroceso, salida y reanudación del borrador', async () => {
  await contexto.setOffline(true);
  await expect(
    pagina.getByText('Sin conexión · los datos se guardan en el dispositivo'),
  ).toBeVisible();

  await pagina.getByRole('link', { name: /^Apiario Dos/ }).tap();
  await expect(pagina.getByRole('heading', { name: 'Colmenas' })).toBeVisible();
  const tarjeta = pagina.locator('.colmena-boton').first();
  codigo = (await tarjeta.locator('.colmena-boton__codigo').textContent())?.trim() ?? '';
  await tarjeta.tap();
  await expect(pagina.getByRole('heading', { name: 'Qué se le ha hecho' })).toBeVisible();
  await identidadVisible();

  await pagina.getByRole('link', { name: /^Inspeccionar/ }).tap();
  await expect(paso(1)).toBeVisible();
  await identidadVisible();
  // Migas colapsadas: el nivel actual y su padre, siempre a la vista.
  await expect(
    pagina.getByRole('navigation', { name: 'Ubicación' }).getByText('Inspección'),
  ).toBeVisible();
  await expect(
    pagina.getByRole('navigation', { name: 'Ubicación' }).getByRole('link', { name: codigo }),
  ).toBeVisible();

  // Las escalas avanzan solas al elegir, y cada paso se guarda en el teléfono.
  await pagina.getByRole('radio', { name: 'Bueno' }).tap();
  await expect(paso(2)).toBeVisible();
  await expect(pagina.getByText(/Guardado localmente · \d/)).toBeVisible();
  await pagina.getByRole('button', { name: 'Sumar 1', exact: true }).tap();
  await pagina.getByRole('button', { name: 'Siguiente' }).tap();
  await expect(paso(3)).toBeVisible();
  await identidadVisible();

  // Retroceso predecible: el gesto del sistema y el botón «Atrás» recorren los pasos.
  await pagina.goBack();
  await expect(paso(2)).toBeVisible();
  await pagina.getByRole('button', { name: 'Atrás' }).tap();
  await expect(paso(1)).toBeVisible();
  await expect(pagina.getByRole('radio', { name: 'Bueno' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await pagina.getByRole('button', { name: 'Siguiente' }).tap();
  await expect(paso(3)).toBeVisible();

  // Salir a mitad: la miga pide confirmar; lo capturado queda como borrador.
  await pagina.getByRole('link', { name: `Volver a ${codigo}` }).tap();
  await expect(pagina.getByRole('heading', { name: '¿Salir de este registro?' })).toBeVisible();
  await pagina.getByRole('button', { name: 'Salir y continuar después' }).tap();
  await expect(pagina.getByRole('heading', { name: 'Qué se le ha hecho' })).toBeVisible();
  await expect(pagina.getByText(`Inspección de ${codigo} guardada como borrador`)).toBeVisible();

  // Se cierra la aplicación y se vuelve a abrir, todavía sin señal.
  const nueva = await contexto.newPage();
  await pagina.close();
  pagina = nueva;
  await pagina.goto('/');
  const continuar = pagina
    .locator('main')
    .getByRole('link', { name: `Continuar inspección de ${codigo}` });
  await expect(continuar).toBeVisible();
  // Es lo primero que se ofrece, antes que cualquier otra acción.
  await expect(pagina.locator('main a').first()).toHaveText(
    new RegExp(`Continuar inspección de ${codigo}`),
  );
  await continuar.tap();
  await expect(paso(3)).toBeVisible();
  await identidadVisible();

  await pagina.getByRole('radio', { name: 'Buena postura' }).tap();
  await expect(paso(4)).toBeVisible();
  await pagina.getByRole('radio', { name: 'Suficiente' }).tap();
  await expect(paso(5)).toBeVisible();
  await pagina.getByRole('radio', { name: 'Noble', exact: true }).tap();
  await expect(paso(6)).toBeVisible();

  // Desde el resumen se corrige un dato sin rehacer la inspección.
  await expect(pagina.getByRole('button', { name: /Cuadros\s*11 cuadros/ })).toBeVisible();
  await pagina.getByRole('button', { name: /Cuadros\s*11 cuadros/ }).tap();
  await expect(paso(2)).toBeVisible();
  await pagina.getByRole('button', { name: 'Sumar 1', exact: true }).tap();
  await pagina.getByRole('button', { name: 'Siguiente' }).tap();
  await expect(paso(6)).toBeVisible();
  await expect(pagina.getByRole('button', { name: /Cuadros\s*12 cuadros/ })).toBeVisible();

  await pagina.getByRole('button', { name: 'Tapa' }).tap();
  await pagina.getByRole('textbox', { name: 'Notas' }).fill('Revisar el piso en la próxima visita');
  await pagina.getByRole('button', { name: `Guardar en ${codigo}` }).tap();
  await expect(pagina.getByRole('heading', { name: 'Guardado en el dispositivo' })).toBeVisible();
  await expect(
    pagina.getByRole('button', { name: /1 registro pendiente de enviar/ }),
  ).toBeVisible();
  // Regresión: la nota escrita justo antes de guardar revivía el borrador, y
  // Apiarios ofrecía «Continuar» una inspección ya guardada.
  expect(await borradoresEnElTelefono(), 'borradores tras guardar la inspección').toBe(0);
});

test('recuperación de un error de envío y sincronización posterior', async () => {
  // El servidor falla al recibir: nada se pierde y el error se explica.
  await contexto.route(API_LOTE, (ruta) => ruta.fulfill({ status: 503, body: '' }));
  await contexto.setOffline(false);
  await pagina.getByRole('button', { name: /pendiente de enviar/ }).tap();
  await expect(pagina.getByRole('heading', { name: 'Estado de envío' })).toBeVisible();
  await pagina.getByRole('button', { name: 'Enviar ahora' }).tap();
  await expect(
    pagina.getByText('No se pudo conectar con el servidor. Todo sigue guardado en el teléfono.'),
  ).toBeVisible();
  await expect(
    pagina.getByRole('button', { name: /1 registro pendiente de enviar/ }),
  ).toBeAttached();

  // El servidor se recupera: el mismo botón lo envía.
  await contexto.unroute(API_LOTE);
  await pagina.getByRole('button', { name: 'Enviar ahora' }).tap();
  await expect(pagina.getByText('1 registro enviado.')).toBeVisible();
  await pagina.getByRole('button', { name: 'Cerrar', exact: true }).last().tap();
  await expect(pagina.getByRole('button', { name: /Todo está enviado/ })).toBeVisible();

  await pagina.getByRole('link', { name: `Otro registro en ${codigo}` }).tap();
  await expect(
    pagina.locator('.linea-tiempo__elemento').first().getByText('Sincronizado'),
  ).toBeVisible();
  await expect(
    pagina.locator('.linea-tiempo__elemento').first().getByText('12 cuadros'),
  ).toBeVisible();
});

test('descartar un borrador pide confirmación y se puede deshacer durante 5 s', async () => {
  await pagina.getByRole('button', { name: 'Otro' }).tap();
  await pagina.getByRole('link', { name: /Cosecha/ }).tap();
  await expect(pagina.getByRole('heading', { name: 'Producto cosechado' })).toBeVisible();
  await identidadVisible();
  await pagina.getByRole('radio', { name: 'Miel' }).tap();
  await expect(pagina.getByRole('button', { name: 'Descartar borrador' })).toBeVisible();

  await pagina.getByRole('button', { name: 'Descartar borrador' }).tap();
  await expect(
    pagina.getByRole('heading', { name: '¿Descartar el borrador de cosecha?' }),
  ).toBeVisible();
  await pagina.getByRole('button', { name: 'Sí, descartar' }).tap();
  await expect(pagina.getByText(`Borrador de cosecha de ${codigo} descartado`)).toBeVisible();
  await pagina.getByRole('button', { name: 'Deshacer' }).tap();
  await expect(pagina.getByRole('radio', { name: 'Miel' })).toHaveAttribute('aria-checked', 'true');

  // Descartar enseguida tras «Deshacer»: con un guardado aún en espera.
  await pagina.getByRole('button', { name: 'Descartar borrador' }).tap();
  await pagina.getByRole('button', { name: 'Sí, descartar' }).tap();
  await expect(pagina.getByRole('heading', { name: 'Qué se le ha hecho' })).toBeVisible();

  // Regresión: el guardado diferido revivía el borrador recién descartado.
  expect(await borradoresEnElTelefono(), 'borradores que quedan en el teléfono').toBe(0);
  await pagina.getByRole('link', { name: 'Apiarios', exact: true }).tap();
  await expect(pagina.getByText('¿Qué apiario visita hoy?')).toBeVisible();
  await expect(pagina.locator('.reanudar')).toHaveCount(0);
});

test('registro rechazado: revisión con la causa y decisión del usuario, sin descartar nada', async () => {
  // Un registro de una colmena que el servidor no conoce: se rechazará.
  await pagina.evaluate(async () => {
    const ahora = new Date().toISOString();
    const id = crypto.randomUUID();
    const bd = await new Promise<IDBDatabase>((resolver, rechazar) => {
      const p = indexedDB.open('colmenapp-oro');
      p.onsuccess = () => resolver(p.result);
      p.onerror = () => rechazar(p.error);
    });
    await new Promise<void>((resolver, rechazar) => {
      const tx = bd.transaction('registros', 'readwrite');
      tx.objectStore('registros').put({
        idCliente: id,
        datos: {
          tipo: 'COSECHA',
          idCliente: id,
          colmenaId: crypto.randomUUID(),
          fechaEvento: ahora,
          capturadoEn: ahora,
          producto: 'POLEN',
          cantidadKg: 1,
        },
        estado: 'PENDIENTE',
        intentos: 0,
        reintentarEn: Date.now(),
        mensajeError: null,
        registroIdServidor: null,
        creadoEn: Date.now(),
        sincronizadoEn: null,
      });
      tx.oncomplete = () => resolver();
      tx.onerror = () => rechazar(tx.error);
    });
    bd.close();
  });
  await pagina.getByRole('link', { name: /Envíos/ }).tap();
  await pagina.getByRole('button', { name: 'Enviar ahora' }).tap();
  await expect(pagina.getByRole('heading', { name: 'Requieren revisión' })).toBeVisible();
  await expect(pagina.getByText(/Por qué: La colmena de este registro ya no existe/)).toBeVisible();
  await expect(pagina.getByRole('button', { name: 'Reintentar el envío' })).toBeVisible();
  await expect(pagina.getByRole('button', { name: /1 registro requiere revisión/ })).toBeVisible();
});

/** Elementos tocables visibles con menos de 56 × 56 px. */
async function objetivosPequenos(): Promise<string[]> {
  return pagina.evaluate(() => {
    const visibles = [
      ...document.querySelectorAll<HTMLElement>(
        'a, button, [role="radio"], input, select, textarea',
      ),
    ]
      .filter(
        (el) => !el.closest('dialog:not([open])') && !el.classList.contains('saltar-contenido'),
      )
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== 'hidden';
      });
    return visibles
      .filter((el) => {
        const r = el.getBoundingClientRect();
        // Casillas nativas: el objetivo es su etiqueta completa (.casilla).
        if (el instanceof HTMLInputElement && el.type === 'checkbox') return false;
        return r.width < 55.5 || r.height < 55.5;
      })
      .map(
        (el) =>
          `${el.tagName.toLowerCase()} «${(el.textContent ?? el.getAttribute('aria-label') ?? '').trim().slice(0, 40)}» ${Math.round(el.getBoundingClientRect().width)}×${Math.round(el.getBoundingClientRect().height)}`,
      );
  });
}

/** La acción principal del pie está en el tercio inferior de la pantalla. */
async function accionEnTercioInferior(): Promise<void> {
  const caja = await pagina.locator('.marco__pie .boton--primario').first().boundingBox();
  const alto = pagina.viewportSize()?.height ?? 0;
  expect(caja, 'hay acción principal en el pie').not.toBeNull();
  expect((caja?.y ?? 0) + (caja?.height ?? 0) / 2).toBeGreaterThan((alto * 2) / 3);
}

test('objetivos táctiles de 56 px y acción principal en la zona del pulgar', async () => {
  const pantallas: { nombre: string; ir: () => Promise<void>; conAccion: boolean }[] = [
    { nombre: 'Apiarios', ir: () => pagina.goto('/').then(() => undefined), conAccion: false },
    {
      nombre: 'Apiario',
      ir: async () => {
        await pagina.getByRole('link', { name: /^Apiario Dos/ }).tap();
        await expect(pagina.getByRole('heading', { name: 'Colmenas' })).toBeVisible();
      },
      conAccion: false,
    },
    {
      nombre: 'Colmena',
      ir: async () => {
        await pagina.locator('.colmena-boton').nth(1).tap();
        await expect(pagina.getByRole('heading', { name: 'Qué se le ha hecho' })).toBeVisible();
      },
      conAccion: true,
    },
    {
      nombre: 'Inspección, paso 1',
      ir: async () => {
        await pagina.getByRole('link', { name: /^Inspeccionar|^Continuar inspección/ }).tap();
        await expect(pagina.locator('.pasos__texto')).toBeVisible();
      },
      conAccion: true,
    },
    {
      nombre: 'Envíos',
      ir: () => pagina.goto('/sincronizacion').then(() => undefined),
      conAccion: true,
    },
    { nombre: 'Cuenta', ir: () => pagina.goto('/cuenta').then(() => undefined), conAccion: false },
  ];
  for (const p of pantallas) {
    await p.ir();
    await pagina.waitForTimeout(400);
    expect(await objetivosPequenos(), `${p.nombre}: objetivos de menos de 56 px`).toEqual([]);
    if (p.conAccion) await accionEnTercioInferior();
  }
  const separacion = await pagina.goto('/cuenta').then(() =>
    pagina
      .locator('.opciones')
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).columnGap)),
  );
  expect(separacion).toBeGreaterThanOrEqual(12);
});

test('la navegación inferior no se mueve mientras la pantalla nueva entra', async () => {
  // Regresión: la transición desplazaba el contenido y, sin recorte, el
  // teléfono alejaba la página y el pie fijo bajaba y subía bajo el dedo.
  await pagina.goto('/');
  await expect(pagina.getByRole('navigation', { name: 'Secciones' })).toBeVisible();
  await pagina.evaluate(() => {
    const w = window as unknown as { posiciones: number[] };
    w.posiciones = [];
    const inicio = performance.now();
    const medir = () => {
      const nav = document.querySelector('.nav-inferior');
      if (nav) w.posiciones.push(Math.round(nav.getBoundingClientRect().top));
      if (performance.now() - inicio < 2_000) requestAnimationFrame(medir);
    };
    requestAnimationFrame(medir);
  });
  await pagina.getByRole('link', { name: /^Apiario Dos/ }).tap();
  await pagina.locator('.colmena-boton').first().tap();
  await expect(pagina.getByRole('heading', { name: 'Qué se le ha hecho' })).toBeVisible();
  await pagina.waitForTimeout(2_100);
  const posiciones = await pagina.evaluate(
    () => (window as unknown as { posiciones: number[] }).posiciones,
  );
  const distintas = [...new Set(posiciones)];
  expect(distintas, `posiciones de la navegación: ${distintas.join(', ')} px`).toHaveLength(1);
});

test('texto al 200 %: nada se desborda ni queda fuera de alcance', async () => {
  for (const ruta of ['/', '/sincronizacion', '/cuenta']) {
    await pagina.goto(ruta);
    await pagina.addStyleTag({ content: 'html { font-size: 200% !important; }' });
    await pagina.waitForTimeout(300);
    const desborde = await pagina.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(desborde, `${ruta}: desborde horizontal en px`).toBeLessThanOrEqual(1);
  }
  await pagina.goto('/');
  await pagina.getByRole('link', { name: /^Apiario Dos/ }).tap();
  await pagina.locator('.colmena-boton').nth(2).tap();
  await pagina.getByRole('link', { name: /^Inspeccionar|^Continuar inspección/ }).tap();
  await pagina.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await pagina.waitForTimeout(300);
  expect(
    await pagina.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
  ).toBeLessThanOrEqual(1);
  await expect(pagina.getByRole('button', { name: 'Siguiente' })).toBeInViewport();
});

test('movimiento reducido: la aplicación sigue plenamente usable y sin animaciones', async () => {
  await pagina.emulateMedia({ reducedMotion: 'reduce' });
  await pagina.goto('/');
  await expect(pagina.locator('html')).toHaveAttribute('data-movimiento', 'reducido');
  await pagina.getByRole('link', { name: /^Apiario Dos/ }).tap();
  await pagina.locator('.colmena-boton').nth(3).tap();
  await pagina.getByRole('link', { name: /^Inspeccionar|^Continuar inspección/ }).tap();
  await expect(pagina.locator('.pasos__texto')).toBeVisible();
  const contenido = pagina.locator('main');
  await expect(contenido).not.toHaveClass(/entra-/);
  await pagina.getByRole('radio', { name: 'Regular' }).tap();
  await expect(pagina.locator('.pasos__texto', { hasText: 'Paso 2 de 6' })).toBeVisible();
  await pagina.emulateMedia({ reducedMotion: null });
});

test('recargar con el refresco de la sesión en vuelo no la cierra', async () => {
  // Regresión: la recarga abortaba la respuesta de un refresco que el servidor
  // ya había rotado; la cookie nueva se perdía, la carga siguiente presentaba
  // el token viejo (401) y el apicultor quedaba fuera de su sesión.
  for (let vuelta = 0; vuelta < 5; vuelta++) {
    const sale = pagina
      .waitForRequest((r) => r.url().includes('/auth/refresco'), { timeout: 10_000 })
      .catch(() => null);
    await pagina.goto('/', { waitUntil: 'commit' });
    await sale;
    await pagina.reload();
    await expect(pagina.getByText('¿Qué apiario visita hoy?')).toBeVisible();
  }
  // Más que la pausa del reintento (1 s): si la sesión se fuera a cerrar, ya
  // se habría cerrado.
  await pagina.waitForTimeout(1_500);
  await expect(pagina).toHaveURL(/\/$/);
  await expect(pagina.getByText(/Su sesión terminó/)).toHaveCount(0);
});

test('rendimiento: el cambio de paso con la CPU 4 veces más lenta', async () => {
  await pagina.goto('/');
  await pagina.evaluate(() => {
    localStorage.removeItem('colmenapp:equipo-lento');
  });
  await pagina.reload();
  await pagina.getByRole('link', { name: /^Apiario Dos/ }).tap();
  await pagina.locator('.colmena-boton').nth(4).tap();
  await pagina.getByRole('link', { name: /^Inspeccionar|^Continuar inspección/ }).tap();
  await expect(pagina.locator('.pasos__texto', { hasText: 'Paso 1 de 6' })).toBeVisible();

  const cdp = await contexto.newCDPSession(pagina);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await pagina.evaluate(() => {
    const w = window as unknown as { cuadros: number[] };
    w.cuadros = [];
    let anterior = performance.now();
    const medir = (t: number) => {
      w.cuadros.push(t - anterior);
      anterior = t;
      if (w.cuadros.length < 90) requestAnimationFrame(medir);
    };
    requestAnimationFrame(medir);
  });
  await pagina.getByRole('radio', { name: 'Bueno' }).tap();
  await expect(pagina.locator('.pasos__texto', { hasText: 'Paso 2 de 6' })).toBeVisible();
  await pagina.waitForTimeout(1_200);
  const cuadros = await pagina.evaluate(() =>
    (window as unknown as { cuadros: number[] }).cuadros.slice(1),
  );
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });

  const ordenados = [...cuadros].sort((a, b) => a - b);
  const p95 = ordenados[Math.floor(ordenados.length * 0.95)] ?? 0;
  const lentos = cuadros.filter((c) => c > 1000 / 30).length;
  test.info().annotations.push({
    type: 'rendimiento',
    description: `${String(cuadros.length)} cuadros con CPU ×4: mediana ${(ordenados[Math.floor(ordenados.length / 2)] ?? 0).toFixed(1)} ms, p95 ${p95.toFixed(1)} ms, ${String(lentos)} por debajo de 30 cps`,
  });
  // Meta: 60 cps (16,7 ms). Con la CPU cuatro veces más lenta, el p95 debe
  // seguir por debajo de dos cuadros a 60 cps.
  expect(p95).toBeLessThan(34);
});
