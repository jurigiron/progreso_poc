# Supuestos y limitaciones

> Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso. por Ricardo Girón. POC para Coordinador de Inteligencia de Negocio.

## Naturaleza de los datos
- Todo el dataset lo produce `pipeline/synth/` con semilla fija (`pipeline/plausibility.toml`, `[synth]`). No hay datos, proyectos, precios, clientes, competidores, sistemas, políticas ni desempeño reales de Cementos Progreso ni de otra empresa.
- Es un **caso conceptual**: no afirma que la empresa tenga una unidad inmobiliaria ni describe su organización. La POC no modela ventas de cemento ni de materiales.
- Los nombres de proyectos, competidores y fuentes son ficticios (sufijo "(demo)"). Las zonas son geografía genérica de Guatemala.
- El catálogo público de la empresa se usó solo como contexto de negocio: no se raspó, no se copiaron nombres comerciales ni precios.
- Los precios por m² del generador (vivienda, oficinas y comercio) son parámetros inventados en `plausibility.toml`, no precios reales de mercado.
- Estacionalidad, descuentos, deriva anual de precios y la relación entre índice de demanda y ventas son **artefactos del generador**, no evidencia.

## Decisiones de definición (valores por defecto)
| Tema | Decisión |
|---|---|
| Periodo | 36 meses, 2022-01 a 2024-12. Fecha de corte 2024-12-31 |
| Snapshot de unidad | Estado al cierre del último día del mes; nunca se suma entre meses |
| Venta | Reserva (`sale_date`); la escritura (`deed_date`) es opcional. Una venta por unidad |
| Absorción | Ventas del mes / disponibles del snapshot del mes anterior. Nula en el mes de lanzamiento |
| Meses de inventario | Disponibles del último mes / (ventas de los últimos 6 meses / 6). Ventana declarada en `[scenarios]` |
| Descuento | 1 − Σ cierre / Σ lista vigente en `sale_date`, misma población de ventas |
| Oferta activa | Publicada hasta el cierre del mes y no retirada a esa fecha |
| Días en mercado | Fecha de retiro − fecha de publicación de los listados retirados en el mes |
| Frescura | Días desde la última actualización (al corte) / frecuencia esperada; > 1 = vencida |
| Posición de precio | Precio por m² de lista propio disponible / precio por m² de lista del mercado, misma zona, segmento y mes |
| Embudo CRM | Cohorte por mes de creación del lead; conversión etapa n / etapa n−1 |
| Duplicado CRM | Lead cuyo `contact_token` (token sintético opaco) ya apareció en un lead anterior |
| Escenarios de precio | −10 %, −5 %, base, +5 %, +10 %. Elasticidad supuesta −1,2, horizonte 12 meses, a precio de lista. SIMULADO |
| CSV | 14 archivos (la propuesta decía 10 a 12; las entidades solicitadas son 14) |
| Supresión | Mínimo 10 registros. Los agregados sin personas (índice simulado, fuentes, catálogo de tipologías, escenarios) se publican sin supresión (`exempt`) |

## Limitaciones
- **Precio de lista no es precio de cierre.** Los listados de la competencia son precios publicados; no hay precio de cierre del mercado.
- **El ingreso proyectado no es ingreso real.** Es un escenario simulado a precio de lista, con elasticidad supuesta. No hay costos ni márgenes: no se calcula rentabilidad.
- Índice de demanda, elasticidad y proyecciones son simulados y llevan `_simulated` en columna, JSON y UI.
- El CRM y el registro de ventas **no comparten llave** (por privacidad): sus volúmenes no se concilian. La regla informativa `DQ-REC-crm-sales` muestra la diferencia.
- Los precios por m² del mercado vienen de una muestra observada (listados), no del mercado completo; con menos de 30 listados se marca muestra pequeña.
- Cohortes recientes del CRM pueden seguir abiertas; los tiempos de ciclo de cohortes recientes tienen sesgo hacia ciclos cortos.
- Los proyectos agotados o lentos tienen ritmo base 0 en la ventana: su escenario proyecta 0 unidades (no es un error).
- Las ventas con anomalía inyectada (por ejemplo, `unit_id` huérfano) se excluyen, pero su unidad conserva el estado en los snapshots. Es consecuencia visible de la exclusión, no un error silencioso.
- Las vistas por zona de ventas y de CRM tienen más celdas suprimidas por tamaño; el resto aparece en la fila "Otros".
- Las ventas por proyecto y mes no se publican por tamaño de celda; se publica el resumen del periodo por proyecto (el filtro de mes no aplica).

## Anomalías controladas
5 tipos por tabla en `sales`, `market_listings`, `leads`, `crm_stage_events` y `unit_status_snapshots`. Total por tabla = 2 % de las filas base, repartido en 5 tipos con conteo exacto, en registros disjuntos. El detalle por tipo, con su `rule_id`, está en `data/raw/_synth_manifest.json` y se verifica en `tests/test_dq.py`.
