# Despliegue: GitHub privado y Vercel

> Datos sintéticos — Proyecto conceptual no oficial de Cementos Progreso. por Ricardo Girón. POC para Coordinador de Inteligencia de Negocio.

Estado: **preparado, no ejecutado**. No se hizo push ni despliegue.

## 1. Antes de publicar
```bash
git status
.venv/bin/python -m pytest -q
cd frontend && npm ci && npm run e2e
```
Coloca tu logo en `frontend/public/brand/logo.png` o `logo.svg` (el repositorio incluirá una marca registrada: confirma que tienes derecho a mostrarla).

## 2. GitHub (PRIVADO)
El repositorio local ya tiene `origin` en `https://github.com/jurigiron/progreso_poc.git`. Verifica que sea privado antes del push (sin token, un repositorio privado responde 404):
```bash
curl -s https://api.github.com/repos/jurigiron/progreso_poc | grep private
```
El correo visible en los commits se ve con `git log --format='%an <%ae>' | sort -u`. Si no quieres exponerlo, cámbialo antes de publicar (reescribir historial es tu decisión). Git local es 2.15: para pushes grandes usa `git config http.postBuffer 524288000`. Luego `git push -u origin main`.

## 3. Vercel
Importa el repositorio con **Root Directory `frontend`**, framework Vite, install `npm ci`, build `npm run build`, salida `dist`. `vercel.json` aporta CSP, cabeceras de seguridad y el rewrite SPA que excluye `/data`, `/assets` y `/brand`. Los JSON se versionan en `frontend/public/data` porque Vercel no ve `../data`.
