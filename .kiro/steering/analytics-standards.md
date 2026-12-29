---
inclusion: always
---
# Real Estate Market Intelligence: Estándares analíticos (obligatorios)

Todos los datos son sintéticos. Nada de este proyecto representa a Cementos Progreso ni a ninguna empresa.

## 1. Modelado
- Cada hecho declara su **grano** (`-- GRAIN:` en el SQL y en `docs/`).
- PK únicas y no nulas; FK existentes en el padre. Un registro cuyo padre existe pero es inválido también se invalida (cascada por etapas), de modo que toda llave de los marts se resuelve. Un oráculo independiente en Python recalcula la validez de cada fila y debe coincidir.
- **Prohibido unir hechos con hechos.** Agregar primero a un grano común (mes, zona, segmento) y combinar vía dimensiones conformadas.
- Familias de métricas que no se mezclan sin justificación: mercado (listados), inventario y ventas propias, pricing (escenarios), CRM.

## 2. Métricas
Cada KPI vive en `docs/kpi_dictionary.md` con fórmula, numerador y denominador, grano, dimensión de tiempo, unidad y limitaciones. Ninguno llega al dashboard sin entrada en el diccionario y una vista `sem_`.
- **Precio por m² del mercado = Σ precio de lista / Σ m²**. Nunca promedio de promedios.
- **Precio de lista ≠ precio de cierre.** Descuento promedio = 1 − Σ precio de cierre / Σ precio de lista vigente en la fecha de venta (misma población de ventas).
- **Snapshots**: nunca se suman entre meses. Se usa un mes, la serie por mes, un promedio declarado o el último snapshot. Las columnas snapshot se declaran en el contrato (`snapshot`).
- **Absorción mensual** = unidades vendidas del mes / unidades disponibles al inicio del mes (snapshot de cierre del mes anterior). Nula si el denominador es 0 (p. ej. mes de lanzamiento).
- **Meses de inventario** = disponibles (último snapshot) / promedio mensual de ventas de los últimos 3 meses (promedio declarado).
- **Días en mercado** = fecha de retiro − fecha de publicación, de los listados retirados en el mes (suma y conteo).
- **Oferta activa** de un mes = listados publicados hasta el cierre del mes y no retirados a esa fecha.
- **Frescura** = días desde la última actualización (a la fecha de corte del dataset) / frecuencia esperada en días. > 1 = vencida.
- **Ingreso proyectado** = escenario simulado (disponibles × precio de lista × (1+Δ) × venta esperada con elasticidad supuesta). Supuestos visibles en UI y JSON. No es ingreso real. Sin costos, márgenes ni rentabilidad.
- **CRM**: conversión por etapa = etapa n / etapa n−1 (cohorte por mes de creación del lead); global = reserva / leads. Tiempos como suma / conteo. Pérdida = leads perdidos / leads.
- Tasas con numerador y denominador exportados; **tasa nula si el denominador es 0**; el frontend recalcula sumando componentes y nunca promedia porcentajes ni precios por m².
- Todo resultado simulado: sufijo `_simulated` en columna (incluidos sus conteos), etiqueta "simulado" en la UI.
- Definición ambigua: decidir un valor por defecto, documentarlo en `docs/` y seguir. Preguntar solo si es irreversible o cambia el alcance.

## 3. Calidad de datos
- Staging: todo VARCHAR en la carga, tipado estricto, `is_valid` y `dq_issue`; nada se borra en silencio; excepciones en `dq_exceptions`; resultados PASS/FAIL en `dq_results`.
- Reglas **BLOCKING** (estructurales: encabezados, conteos, checksums, PK en válidos, marts) frente a **WARNING** (anomalías que se marcan y excluyen, umbral 2 %).
- Lectura de CSV tolerante a BOM; validar encabezados, conteos y checksums.
- Anomalías sintéticas: 5 tipos por tabla como máximo, conteo exacto, registros disjuntos, cada tipo con su `rule_id` esperado.
- Pruebas de KPIs con valores esperados calculados de forma independiente desde los CSV, más casos de borde (denominador 0, mes sin datos, celda pequeña). Pruebas estáticas del SQL: sin uniones hecho-hecho, un objeto por archivo, GRAIN declarado, sin lenguaje de ingreso en columnas.

## 4. Privacidad y publicación
- Sin identificadores ni atributos por registro en el JSON público.
- Supresión de celdas con menos de 10 registros con fila "Otros" y supresión complementaria. Un JSON por combinación de hasta 3 dimensiones.
- Auditoría entre archivos (Gauss-Jordan) antes de publicar: toda celda recuperable es fuga y bloquea. Pruebas con canarios, incluida una sobre datos reales.
- No se publica si falla BLOCKING, contrato o auditoría. Publicación atómica con reversión. Reconstruir desde cero da el mismo contenido.

## 5. Dashboard
- Estados de carga, vacío y error con reintento en cada KPI y gráfico. Celdas suprimidas como "Suprimido", nunca 0. Filtros que la vista no admite: "No aplica".
- Cada gráfico: "Ver tabla de datos" y descarga CSV para Excel (UTF-8 con BOM, `;` y coma decimal es-GT).
- Tarjetas KPI con ícono, mini tendencia y variación frente al mes anterior descriptiva (color neutro, sin juicio bueno/malo). No depender solo del color.
- Disclaimer fijo y visible también en móvil. Logo siempre junto a la leyenda de proyecto no oficial, `object-contain`, `self-start`, con respaldo.
- Evitar: texto desbordado en nodos SVG, etiquetas de flechas tapadas, huecos nulos entre nodos, SVG cortado, grids sin `minmax(0,1fr)`/`min-w-0`, etiquetas de barras cortadas, identificadores partidos a media palabra.
- Revisar capturas reales de cada página a 1440 px y 390 px antes de cerrar.

## 6. Desarrollo asistido por IA
Todo SQL, código y cifra se valida. No fabricar insights: toda cifra viene de una consulta ejecutada. Los textos describen lo que muestran los datos, sin causalidad no sustentada. La sección de liderazgo del CRM es **ilustrativa**, sin métricas inventadas.

## 7. Reglas globales
Trabajo autónomo por fases con reporte al final de cada una. Preguntar solo por acciones irreversibles o externas, dependencias fuera del stack, o definiciones ambiguas con consecuencias grandes. Edición dirigida. Verificar que cada ruta exista antes de escribir.
