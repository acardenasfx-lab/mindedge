# MindEdge — Calibración Cognitiva (v1.2.0)

Aplicación web **Local-First (PWA)** de gestión emocional y calibración cognitiva en tiempo real para traders e inversores, diseñada con estética editorial oscura minimalista y filosofía estricta de **proceso sobre P&L**.

Ver la especificación completa de producto y reglas matemáticas en [MINDEDGE_SPEC.md](./MINDEDGE_SPEC.md).

## Módulos incluidos

- **Radar de Estado (v2):** Arquitectura dual (*Modo Trader* y *Modo Inversor*), pesos exactos, kill-switches, *Aduana de Views* con desenfoque, *Daily Pledge* firmable y banner de *Regla de Mañana*.
- **Cortacircuitos:** Modal modo túnel en 4 pasos con 4 protocolos fisiológicos guiados por **Web Audio API**, taxonomía completa de detonantes, escalado por intensidad, enfriamiento y alerta de fatiga.
- **Auditoría 2×2 y A/B/C-Game:** Evaluación estricta de proceso (Q1–Q4), soporte de señales omitidas, etiquetas (máx. 2) y cierre diario con *Regla de Mañana*.
- **Bóveda de Tesis (Modo Inversor):** Contratos firmados en calma, Pantalla de Contraste y cuarentenas persistentes (24–72 h).
- **El Espejo:** 4 KPIs de adherencia (sin P&L), gráfico de Radar offline (`Chart.js`), eslabón más débil, correlación C-Game, Top 3 Fugas vs. Fortalezas, **Historial de Voz Multimodal** y **Reporte Semanal en PDF (`jsPDF`)**.
- **Voz IA Multimodal (`@google/genai`):** Análisis de contenido + tono vocal (límite 45 s) en Radar (Tarjeta de Contraste) y Cortacircuitos (triaje rápido). Soporta **BYOK** aislado en `localStorage` (nunca incluido en respaldos JSON) y variable opcional `.env` para Vite / Google AI Studio.
- **PWA instalable para Netlify:** Service Worker con precaché offline, `manifest.webmanifest` y `netlify.toml`.

## Desarrollo local

```bash
npm install
npm run dev
```

## Pruebas y compilación

```bash
npm test
npm run build
```

## Despliegue en Netlify

Conecta este repositorio en Netlify; `netlify.toml` configura automáticamente `npm run build`, el directorio `dist`, las cabeceras de seguridad/micrófono y el fallback SPA.
