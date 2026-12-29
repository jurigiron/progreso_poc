# Revisión de preparación para despliegue

> Datos sintéticos — Proyecto conceptual no oficial de BAC. por Ricardo Girón. POC para Subgerente de Estrategia y Analytics.

**Veredicto: READY** para desplegar como sitio estático. No se desplegó nada. Quedan acciones que solo puede hacer el autor (sección final).

Evidencia obtenida en una pasada limpia: se borró `data/processed/`, se regeneraron los CSV y se reconstruyó todo con `python -m pipeline.build --synth`.

| Área | Resultado | Evidencia |
|---|---|---|
| Reproducibilidad | OK | Los 8 CSV quedan byte a byte idénticos tras regenerar. El `content_sha256` de los 16 JSON es idéntico tras reconstruir desde cero (`test_build.py`). |
| Pipeline | OK | Build con código 0. 46 reglas BLOCKING en PASS y 117 WARNING en PASS, ninguna en FAIL. |
| Pruebas Python | OK | 135 pruebas en verde: generador, ingesta, staging, oráculo independiente de calidad, marts, KPIs con esperados independientes, contratos JSON, privacidad, auditoría con canarios, build y publicación atómica. |
| KPIs vs. JSON | OK | `test_semantic.py` compara cada vista con cálculos en Python desde los CSV. El E2E compara los KPI mostrados (ventas, monto, ticket, % digital, NPS, FCR, conversión y lift NBO) con los JSON publicados, con y sin filtros. |
| Privacidad entre archivos | OK | 16 archivos auditados con 20 identidades entre archivos y totales de metadatos, 625 incógnitas (celdas suprimidas) y 0 fugas. Los canarios (identidad, diferencia, total de metadatos y una debilitación de la supresión sobre datos reales) demuestran que el ataque se detectaría. Sin identificadores ni atributos por cliente en ningún JSON. |
| Funcional | OK | 27 pruebas E2E con Chrome: las 5 páginas, filtros de mes, grupo de canal, canal, segmento y producto, y restablecer. |
| Responsive | OK | Las 5 páginas en 320, 360, 390, 768, 1024, 1280 y 1920 px: sin desbordamiento horizontal, aviso sintético visible al desplazarse y menú móvil operable. |
| Errores y estados | OK | Estados de carga, vacío y error con reintento comprobados en navegador (carga lenta, fallo de red con recuperación, canal sin datos). Las celdas suprimidas no se suman y se informan; ninguna cifra aparece como `NaN` o `undefined`. |
| Seguridad | OK | `vercel.json` con CSP restrictiva (`default-src 'self'`, `connect-src 'self'`, `frame-ancestors 'none'`), HSTS, nosniff y rewrite SPA. La app corre bajo esas cabeceras sin violaciones y sin ninguna solicitud a terceros. `npm audit --omit=dev`: 0 vulnerabilidades. |
| Dependencias | OK | Python: `duckdb` y `pytest`. Frontend: React, Recharts, Lucide y Tailwind como el stack aprobado, más `playwright-core` solo como devDependency de pruebas. `npm ci` desde cero funciona. |
| Higiene del repositorio | OK | Sin referencias al proyecto anterior en archivos versionados, sin secretos, `.env` y artefactos ignorados. |
| Marca | OK | Logotipo aportado por el autor, siempre junto a la leyenda «Proyecto no oficial · sin afiliación con BAC» (verificada en E2E en todas las páginas y anchos). Paleta basada en el rojo del logo. |

## Riesgos y límites conocidos
- **El sitio desplegado es público.** Un repositorio privado no protege la URL de Vercel. Si el enlace no debe ser público, activa Deployment Protection.
- **Hallazgos del generador.** Los valores que muestran efectos (NBO modelo > control, diferencias de NPS por canal) son parámetros del generador sintético. Están documentados como artefactos y la interfaz los etiqueta como simulados.
- **Filtros no cruzados.** Cada gráfico admite las dimensiones de su vista (canal, segmento o producto, no todas a la vez) para no suprimir la mayoría de las celdas. La interfaz lo indica en cada gráfico.
- **Supresión.** 267 celdas con menos de 10 registros se agrupan en «Otros» o se suprimen. Las cifras por segmento pequeño (por ejemplo Pyme) quedan parcialmente agrupadas.
- **Peso del paquete.** Recharts pesa unos 550 kB (157 kB comprimido) en su propio fragmento. Es aceptable para una POC.
- **E2E.** Usa el Chrome instalado en la máquina (no descarga un navegador). En otra máquina hace falta Chrome o ajustar `channel`.
- **Datos.** Anomalías controladas: 21 tipos documentados. No se prueban con datos reales (no existen).

## Acciones del autor antes de publicar
1. Crear el repositorio privado, verificar su visibilidad y hacer `push` (ver `docs/deployment.md`).
2. Importar a Vercel con Root Directory `frontend` y decidir si activa Deployment Protection.
3. Confirmar el rojo exacto si tienes el valor oficial, y los enlaces del crédito.
