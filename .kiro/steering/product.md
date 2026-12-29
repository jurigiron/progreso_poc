---
inclusion: always
---
# Real Estate Market Intelligence: Producto

## Aviso
Proyecto independiente y **NO oficial**. Caso conceptual: no afirma que Cementos Progreso tenga una unidad inmobiliaria ni describe su organización. Todos los datos son sintéticos. No usa datos, proyectos, precios, clientes, competidores, sistemas, políticas ni desempeño reales de Cementos Progreso ni de ninguna empresa. Nombres de proyectos, competidores y fuentes son ficticios. Las zonas son geografía genérica de Guatemala.

Textos obligatorios:
- Disclaimer visible en todas las pantallas (también en móvil) y en el pie: **"Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso"**.
- Crédito visible: **"por Ricardo Girón"** y la etiqueta **"POC para Coordinador de Inteligencia de Negocio"**.
- Logo: lo coloca el autor en `frontend/public/brand/logo.png` o `logo.svg`. El código lo lee con respaldo si no existe, siempre junto a la leyenda **"Proyecto no oficial · sin afiliación con Cementos Progreso"**. Nunca se crea, descarga, redibuja ni reemplaza el logo. El repositorio incluirá una marca registrada (aviso al autor).

## Propósito
Caso de estudio interactivo para el puesto "Coordinador de Inteligencia de Negocio". Misión: administrar, investigar, monitorear y analizar el mercado inmobiliario (comercio, oficinas, vivienda) con información actualizada, confiable y relevante. La POC demuestra con evidencia ejecutable:
1. Reportes y tableros para Junta Directiva (Resumen Ejecutivo imprimible).
2. Conceptualización, tipologías y estrategia de pricing (escenarios de precio simulados con supuestos visibles).
3. Implementación y mejora de un CRM interno (embudo, calidad de datos, sección ilustrativa de liderazgo).
4. BI y analítica (modelo dimensional, SQL, calidad, KPIs), Excel avanzado y manejo de datos (descarga CSV listo para Excel) e inglés avanzado (Executive brief).

## Contexto de negocio (solo para entender a la empresa)
Cementos Progreso vende cementos de uso general, estructurales y especializados, concreto, cal y soluciones de construcción. La POC **no modela ventas de cemento ni de materiales** y no copia nombres comerciales ni precios del catálogo público. No se raspan sitios web.

## Audiencia
Junta Directiva, gerencias comerciales y de proyectos, analistas y reclutadores.

## Idioma y formato
Interfaz y explicaciones en **español**. Identificadores técnicos en inglés. Moneda GTQ con `Intl.NumberFormat('es-GT')`. Superficies en m². Sección "Executive brief" en inglés.

## Páginas
1. **Resumen Ejecutivo** (Junta Directiva): KPIs clave, tendencias, lectura descriptiva, calidad de datos, vista imprimible.
2. **Mercado y competencia**: oferta, precios por zona y segmento, posición de precio, demanda simulada, frescura de fuentes.
3. **Proyectos y pricing**: portafolio, tipologías, absorción, descuento, escenarios de precio con supuestos visibles.
4. **CRM y comercialización**: embudo, canales, tiempos, motivos de pérdida, calidad de datos del CRM.
5. **Sobre el proyecto**: arquitectura, modelo estrella y linaje interactivos, KPI de punta a punta, calidad y confianza, tecnología, "Kiro e IA: de la idea al prompt", Executive brief (inglés) y sección **ilustrativa** "Cómo lideraría la implementación y mejora del CRM" (sin métricas inventadas).

## Datos (decisiones de la Fase 0)
- Generador Python determinista (`pipeline/synth/`, semilla fija). **36 meses: 2022-01 a 2024-12.**
- **14 CSV** en `data/raw/` con BOM UTF-8 (la propuesta decía 10 a 12; las entidades pedidas son 14): `zones`, `projects`, `typologies`, `price_list`, `units`, `unit_status_snapshots`, `sales`, `competitors`, `market_sources`, `market_listings`, `demand_signals`, `channels`, `leads`, `crm_stage_events`.
- Anomalías controladas con conteo exacto por tipo (5 tipos, 2 % de la tabla, registros disjuntos). Los efectos plausibles (estacionalidad, descuentos, correlación demanda-ventas) son **artefactos del generador, no evidencia real**.
- Segmentos: comercio, oficinas, vivienda.

## Reglas de negocio inamovibles
- **Precio de lista no es precio de cierre.** No se mezclan en una fórmula sin justificación (el descuento implícito es la excepción documentada: compara cierre contra la lista vigente en la fecha de venta).
- **Ingreso proyectado no es ingreso real**: es un escenario simulado con supuestos visibles. **No hay costos ni márgenes: no se calcula rentabilidad.**
- Todo resultado de modelo o escenario (índice de demanda, elasticidad, proyección) es **simulado** y se etiqueta "simulado" en columna, UI y JSON (sufijo `_simulated`).
- Los snapshots de estado de unidad **nunca se suman entre meses**.

## Fuera de alcance
Datos reales, ventas de cemento o materiales, rentabilidad, costos, márgenes, ML real, autenticación, backend, escritura de datos, `.xlsx` (requiere dependencia: se pregunta antes), cualquier funcionalidad no aprobada.

## Marca
Paleta **estimada** (no verificada: el sitio de empleo se renderiza con JavaScript y no se pudo obtener una captura): primario `#00703C`, acento `#019117`, azul marino `#123556`, texto `#223344`, grises `#5F6062` `#828282` `#999999` `#D8D8D8`. `#5B94FF` **no** es color de marca. Todos los colores salen de tokens en `frontend/src/theme/tokens.css` y `index.css`.

Todo hallazgo es una **demostración con datos sintéticos**, no una conclusión sobre desempeño real.
