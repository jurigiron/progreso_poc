# Despliegue: GitHub privado y Vercel

> Datos sintéticos — Proyecto conceptual no oficial de BAC. por Ricardo Girón. POC para Subgerente de Estrategia y Analytics.

Estado: **preparado, no ejecutado**. Hay un repositorio git local con el historial inicial. No se hizo `push` ni despliegue: requieren tu cuenta de GitHub y de Vercel. Esta guía deja cada paso verificable.

## 1. Antes de publicar (local)
```bash
git status                                   # árbol limpio
.venv/bin/python -m pytest -q                # pipeline, KPIs, privacidad, auditoría
cd frontend && npm ci && npm run e2e         # build + E2E con navegador
```

## 2. GitHub: repositorio PRIVADO
`gh` no está instalado en esta máquina. Opción A, con la CLI (`brew install gh`, `gh auth login`):
```bash
gh repo create bac-channel-experience-poc --private --source=. --remote=origin   # no hace push
```
Opción B, desde la web: crea un repositorio **Private** vacío (sin README) y ejecuta `git remote add origin git@github.com:<usuario>/bac-channel-experience-poc.git`.

**Verifica la visibilidad antes del push** (debe imprimir `true`/`PRIVATE`):
```bash
gh repo view <usuario>/bac-channel-experience-poc --json visibility,isPrivate
# o: curl -s -H "Authorization: Bearer $GITHUB_TOKEN" https://api.github.com/repos/<usuario>/bac-channel-experience-poc | grep '"private"'
```
Solo entonces: `git push -u origin main`.

Qué se publica: código, SQL, pruebas, documentación, `.kiro/specs` y `.kiro/steering`, los CSV sintéticos (13 MB) y los JSON exportados. No se publican `.venv`, `node_modules`, `data/processed`, `.env` ni el respaldo local del steering anterior en `.kiro/`.

## 3. Vercel
Importa el repositorio y configura:

| Campo | Valor |
|---|---|
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Node.js | 20 o superior |
| Variables de entorno | ninguna |

`frontend/vercel.json` ya define estas opciones, las cabeceras de seguridad (CSP, HSTS, nosniff, frame-ancestors, Referrer-Policy, Permissions-Policy) y el rewrite SPA que excluye `/data/` y `/assets/`.

El build de Vercel no ve `../data/exports` (la raíz es `frontend`): `scripts/sync-data.mjs` usa `frontend/public/data`, que está versionado y verificado por una prueba contra `data/exports`. Tras cada `python -m pipeline.build` ejecuta `npm run build` en `frontend/` y haz commit de `frontend/public/data` junto con `data/exports`.

**Visibilidad del sitio.** Un repositorio privado no vuelve privado el sitio desplegado: la URL de producción es pública salvo que actives Deployment Protection en Vercel (contraseña o SSO). Decide según a quién se lo vas a enviar.

## 4. Verificación posterior
```bash
curl -sI https://<tu-dominio>/ | grep -iE "content-security-policy|strict-transport|x-content-type|x-frame"
curl -s  https://<tu-dominio>/data/manifest.json | grep '"synthetic"'
```
Abre las cinco páginas en móvil y escritorio y confirma que el aviso «Datos sintéticos — Proyecto conceptual no oficial de BAC» y el crédito «por Ricardo Girón» están visibles.

## 5. Pendientes del autor
- Confirmar el rojo exacto de marca si tienes el valor oficial (hoy es un valor estimado del logo).
- Decidir si se agregan enlaces (LinkedIn o GitHub) al crédito.
- Crear el repositorio privado, verificar su visibilidad y hacer el push.
- Importar a Vercel y decidir si se activa Deployment Protection.
