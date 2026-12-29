# Diccionario de datos fuente

> Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso. por Ricardo Girón. POC para Coordinador de Inteligencia de Negocio.

Los 14 CSV de `data/raw/` los genera `python -m pipeline.synth` (determinista, semilla en `pipeline/plausibility.toml`). Van en UTF-8 con BOM, separador coma y encabezados en `snake_case`. Booleanos como `0`/`1`. Fechas ISO `AAAA-MM-DD`. Zonas, segmentos y canales son genéricos; proyectos, competidores y fuentes son ficticios. El esquema vive en `pipeline/config.py` (`TABLES`) y una prueba verifica que este documento lo refleja.

Periodo del dataset: 2022-01-01 a 2024-12-31 (36 meses). Los CSV contienen anomalías controladas (ver `docs/assumptions_limitations.md` y `data/raw/_synth_manifest.json`).

## zones

Grano: 1 fila por zona (geografía genérica de Guatemala). PK: `zone_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `zone_id` | texto | sí | `ZN01` a `ZN10` |
| `zone_name` | texto | sí | Zona o localidad genérica |
| `municipality` | texto | sí | Municipio |

## channels

Grano: 1 fila por canal de captación del CRM. PK: `channel_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `channel_id` | texto | sí | `CH01` a `CH07` |
| `channel_name` | texto | sí | Sitio web, Redes sociales, Referidos, Corredores, Sala de ventas, Ferias y eventos, Llamada entrante |
| `is_digital` | 0/1 | sí | 1 si el canal es digital |

## competitors

Grano: 1 fila por competidor ficticio. PK: `competitor_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `competitor_id` | texto | sí | `CMP01` a `CMP08` |
| `competitor_name` | texto | sí | Nombre ficticio (demo) |

## market_sources

Grano: 1 fila por fuente de mercado ficticia. PK: `source_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `source_id` | texto | sí | `SRC01` a `SRC06` |
| `source_name` | texto | sí | Nombre ficticio (demo) |
| `update_frequency_days` | entero | sí | Frecuencia esperada de actualización, en días |
| `last_update_date` | fecha | sí | Fecha de la última actualización |
| `reliability_rating` | texto | sí | Calificación de confiabilidad: A, B o C |

## projects

Grano: 1 fila por proyecto propio ficticio. PK: `project_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `project_id` | texto | sí | `PRJ-01`... |
| `project_name` | texto | sí | Nombre ficticio (demo) |
| `segment` | texto | sí | comercio, oficinas o vivienda |
| `zone_id` | texto | sí | `ZN01` a `ZN10` |
| `launch_date` | fecha | sí | Fecha de lanzamiento |
| `delivery_date` | fecha | sí | Fecha de entrega prevista o real |
| `project_status` | texto | sí | preventa, construcción o entrega, al corte del dataset |

## typologies

Grano: 1 fila por tipología de un proyecto. PK: `typology_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `typology_id` | texto | sí | `TYP-001`... |
| `project_id` | texto | sí | `PRJ-01`... |
| `typology_name` | texto | sí | Tipo A, B, C o D |
| `area_m2` | decimal | sí | Superficie en m² |
| `bedrooms` | entero | no | Recámaras (solo vivienda) |

## price_list

Grano: 1 fila por versión de precio de lista de una tipología (vigencia). PK: `price_list_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `price_list_id` | texto | sí | `PLS-0001`... |
| `typology_id` | texto | sí | `TYP-001`... |
| `valid_from` | fecha | sí | Inicio de vigencia |
| `valid_to` | fecha | no | Fin de vigencia; vacío = vigente |
| `list_price_gtq` | decimal (2) | sí | Precio de lista en GTQ (no es precio de cierre) |

## units

Grano: 1 fila por unidad de inventario. PK: `unit_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `unit_id` | texto | sí | `UNI-00001`... |
| `typology_id` | texto | sí | `TYP-001`... |
| `floor_level` | entero | sí | Nivel |

## unit_status_snapshots

Grano: 1 fila por unidad y mes: estado al cierre del mes (SNAPSHOT, no se suma entre meses). PK: `snapshot_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `snapshot_id` | texto | sí | `SNP-0000001`... |
| `unit_id` | texto | sí | `UNI-00001`... |
| `snapshot_month` | fecha | sí | Primer día del mes del snapshot (estado al cierre del mes) |
| `unit_status` | texto | sí | disponible, reservada, vendida o entregada |

## sales

Grano: 1 fila por venta (reserva de una unidad). PK: `sale_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `sale_id` | texto | sí | `SAL-000001`... |
| `unit_id` | texto | sí | `UNI-00001`... |
| `sale_date` | fecha | sí | Fecha de reserva |
| `deed_date` | fecha | no | Fecha de escritura; vacío = solo reserva |
| `closing_price_gtq` | decimal (2) | sí | Precio de cierre en GTQ |

## market_listings

Grano: 1 fila por listado observado de la competencia. PK: `listing_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `listing_id` | texto | sí | `LST-000001`... |
| `competitor_id` | texto | sí | `CMP01` a `CMP08` |
| `source_id` | texto | sí | `SRC01` a `SRC06` |
| `zone_id` | texto | sí | `ZN01` a `ZN10` |
| `segment` | texto | sí | comercio, oficinas o vivienda |
| `area_m2` | decimal | sí | Superficie en m² |
| `list_price_gtq` | decimal (2) | sí | Precio de lista en GTQ (no es precio de cierre) |
| `published_date` | fecha | sí | Fecha de publicación |
| `withdrawn_date` | fecha | no | Fecha de retiro; vacío = activo al corte |

## demand_signals

Grano: 1 fila por mes, zona y segmento (índice SIMULADO). PK: `signal_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `signal_id` | texto | sí | `SIG-00001`... |
| `signal_month` | fecha | sí | Primer día del mes |
| `zone_id` | texto | sí | `ZN01` a `ZN10` |
| `segment` | texto | sí | comercio, oficinas o vivienda |
| `demand_index_simulated` | decimal | sí | Índice de demanda SIMULADO (base 100) |

## leads

Grano: 1 fila por lead, sin datos personales. PK: `lead_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `lead_id` | texto | sí | `LEA-000001`... |
| `created_date` | fecha | sí | Fecha de creación del lead |
| `channel_id` | texto | sí | `CH01` a `CH07` |
| `zone_id` | texto | no | `ZN01` a `ZN10` |
| `segment` | texto | no | comercio, oficinas o vivienda |
| `budget_range` | texto | no | Rango de presupuesto (opcional) |
| `contact_token` | texto | sí | Token sintético opaco para detectar duplicados; no es dato personal |

## crm_stage_events

Grano: 1 fila por cambio de etapa de un lead. PK: `event_id`.

| Columna | Tipo destino | Obligatoria | Descripción |
|---|---|---|---|
| `event_id` | texto | sí | `EVT-0000001`... |
| `lead_id` | texto | sí | `LEA-000001`... |
| `event_date` | fecha | sí | Fecha del cambio de etapa |
| `stage` | texto | sí | nuevo, contactado, visita, propuesta, reserva, escritura o perdido |
| `loss_reason` | texto | no | Motivo de pérdida; solo en `perdido` |
