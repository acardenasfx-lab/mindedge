# MINDEDGE — Especificación Técnica y de Producto (v1.2.0)

## 1. Visión y Filosofía
Aplicación web de **gestión emocional y calibración cognitiva en tiempo real** para traders e inversores. No es un diario tradicional de P&L ni una app genérica de meditación; es un sistema de fricción mínima y alta señal enfocado estrictamente en el **proceso, no en el resultado monetario**.

### Base Teórica (traducida a mecánicas)
- **Rande Howell (Biología antes que cognición):** Reseteo fisiológico obligatorio antes de cualquier pregunta racional.
- **Mark Douglas (Pensamiento probabilístico):** Aceptación del riesgo y separación entre trade individual y muestra estadística.
- **Brett Steenbarger (Rendimiento y perfil analítico):** Estado energético previo, refuerzo de fortalezas y separación entre **el Analista** (construye narrativas) y **el Ejecutor** (opera señales).
- **Jared Tendler (Mapeo del tilt):** Severidad emocional (1–5) y espectro diario **A-Game / B-Game / C-Game**.
- **Annie Duke / Van Tharp (Proceso vs. Resultado):** Matriz 2×2 para evitar *resulting* (reforzar malos hábitos que dieron ganancia).
- **Kahneman / Housel / Taleb:** Frenos contra aversión a la pérdida, ruido mediático, sesgo de acción y anclaje.

### Reglas Innegociables de Producto
1. **No importar P&L ni conectar brokers.** La métrica reina es el Índice de Adherencia al proceso.
2. **Local-First y privacidad total.** Los datos viven en el navegador (`localStorage`).
3. **Sin funciones sociales ni comunidades** (evitar inyectar *views* ajenos).
4. **La IA propone, el usuario decide.** Nunca sobrescribir puntajes del usuario en silencio.

---

## 2. Arquitectura Dual

| Dimensión | Modo Trader | Modo Inversor |
| :--- | :--- | :--- |
| **Frecuencia** | Diaria / Intradía | Semanal / Mensual / Por evento |
| **Fricción UX** | Ultra baja (30–90 seg) | Reflexiva (5–15 min) |
| **Ritual central** | Radar pre-mercado + Aduana de Views + Daily Pledge + Auditoría | Filtro pre-decisión + Bóveda de Tesis |
| **Freno de emergencia** | Cortacircuitos inmediato (pausa 5–15 min) | Cuarentena de decisión (24–72 h) |

---

## 3. Módulos Funcionales y Lógica Exacta

### A. Radar de Estado (v2)
Escala 1 a 5 por variable. Fórmula normalizada (0 a 100):
`rawScore = (((SUM(valor_i * peso_i)) - 1) / 4) * 100`

Umbrales: **Verde** (70–100), **Amarillo** (45–69), **Rojo** (0–44).

**Modo Trader (5 variables):**
- `emotional_stability` (25%)
- `neutrality` — Hoja en blanco (20%)
- `energy` — Energía física / Sueño (20%)
- `clarity` — Claridad mental / Foco (20%)
- `environment` — Entorno / Fricción (15%)
- *Extras:* Selector de **Régimen Objetivo** (`trend`, `range`, `transition`), toggles de advertencia (`winning_streak`, `expecting_reversal`) y **Aduana de Views** (campo de texto que estaciona y oculta con *blur* el sesgo direccional del día).
- *Kill-Switches:*
  - Cualquier variable con peso >= 20% en `1` -> **Rojo**.
  - *Excepción:* Si **solo** `neutrality` está en `1` y el usuario estacionó un texto en la Aduana de Views -> sube a **Amarillo**.
  - 2 o más variables en `<= 2` -> tope máximo **Amarillo**.

**Modo Inversor (4 variables):**
- `impulse_origin` (30%), `time_horizon` (30%), `perceived_urgency` (20%), `base_emotion` (20%).
- *Kill-Switches:* Peso >= 25% en `1` -> **Rojo**. 2 o más variables en `<= 2` -> tope **Amarillo** (fuerza **Rojo** si incluye `impulse_origin`).

**Elementos de Retención en Radar (Modo Trader):**
- **Banner «Regla de Mañana»:** Muestra arriba del Radar la regla escrita al cerrar la sesión anterior hasta que el usuario pulsa *Entendido* (`dismissedRuleDate`).
- **Compromiso Diario (*Daily Pledge*):** Pérdida máxima diaria, máximo de trades y 1 regla *Si-Entonces*, firmable con timestamp (`dailyPledges`).

### B. El Cortacircuitos (Modal modo túnel)
Flujo de 4 pasos: 1) Captura (detonante + intensidad 1–5) -> 2) Regulación fisiológica (botón bloqueado hasta terminar ciclos) -> 3) Corte cognitivo (ancla + pregunta binaria Sí/No) -> 4) Verificación de salida (intensidad final).

**Protocolos Fisiológicos (Web Audio API):**
- `P1` Suspiro Fisiológico: inhala 3s (220Hz), sorbo extra 1s (261.6Hz), exhala 6s (174.6Hz).
- `P2` Exhalación Extendida (4-8): inhala 4s (220Hz), exhala 8s (164.8Hz).
- `P3` Respiración en Caja (4-4-4-4): inhala 4s (220Hz), sostén 4s (220Hz), exhala 4s (196Hz), vacío 4s (196Hz).
- `P4` Visión Panorámica + Anclaje: punto lejano 4s (220Hz), abrir visión 180° y soltar hombros 6s (174.6Hz).

**Detonantes:**
- *Trader (8):* `revenge` (P1), `fomo` (P2), `euphoria` (P2), `paralysis` (P3), `early_exit` (P2), `contra_view` (P4, muestra view estacionado), `overextended` (P4), `regime_shift` (P4, permite actualizar régimen).
- *Inversor (4):* `panic_drop` (P1, abre Bóveda), `news_noise` (P4), `action_bias` (P2), `sunk_cost` (P4, abre Bóveda).

**Escalado:**
- Ciclos según intensidad inicial: 1–2 -> 3 ciclos | 3 -> 5 ciclos | 4–5 -> 8 ciclos.
- Salida: Si final >= 4 (o no bajó con inicial >= 3) -> bloqueo duro (Trader: 15 min / Inversor: 72 h). Si inicial >= 4 y final <= 2 -> breve (Trader: 5 min / Inversor: 24 h).
- Alerta de fatiga: 3 disparos del mismo detonante en el mismo día sugiere cerrar sesión.

### C. Auditoría 2×2 y A/B/C-Game
3 interruptores binarios de proceso (`signal_strict`, `risk_respected`, `exit_managed`). 3/3 = Buena Decisión.
- `Q1` Buena + Ganancia (**Ejecución Óptima**)
- `Q2` Buena + Pérdida (**Costo del Negocio**)
- `Q3` Mala + Ganancia (**Ganancia Tóxica** — etiqueta obligatoria)
- `Q4` Mala + Pérdida (**Fuga de Proceso** — etiqueta obligatoria)
- *Señal Omitida:* Fuerza `isGoodDecision = false` y clasifica en `Q4`.
- *Etiquetas (máx. 2):* Rigidez cognitiva (`#frenado-por-view`, `#techo-mental`, `#cambio-de-regimen`, `#anclaje-noticia`), Impulsividad (`#fomo`, `#revenge`, `#euforia`, `#cierre-prematuro`, `#paralisis`, `#sobre-operativa`), Fortalezas (`#ejecucion-contra-view`, `#hoja-en-blanco`, `#corte-limpio`, `#paciencia-de-espera`, `#cortacircuitos-efectivo`).
- *Cierre de sesión:* Sugiere A-Game (>=90% adherencia, 0 intervenciones, 0 Q3), B-Game (>=65%, <=2 int) o C-Game. Incluye campo `ruleForTomorrow`.

### D. Bóveda de Tesis (Solo Modo Inversor)
Ficha: Activo, peso %, horizonte (meses), tesis central (máx. 3 puntos), *pre-mortem*, reglas de invalidación objetivas, *drawdown* máximo tolerado, frecuencia de revisión e historial de impulsos.
- Al intentar modificar/vender: abre **Pantalla de Contraste**. Si ninguna regla se rompió -> activa **cuarentena persistente** (`quarantineUntil` ISO timestamp: 24h si Radar Amarillo, 72h si Rojo). Si se rompió -> exige 1 línea de evidencia y pasa a estado `review`.

### E. El Espejo (Analítica)
- 4 KPIs: Índice de Adherencia (`(Q1+Q2)/Total`), Tasa de Ganancias Tóxicas (`Q3/Total`), Decisiones Auditadas, Intervenciones.
- **Gráfico de Radar (Chart.js):** Promedio de las variables del Radar de los últimos 7 registros del modo activo, destacando en rojo el **eslabón más débil**.
- Correlación automática: `%` de días `C-Game` iniciados con Neutralidad o Estabilidad <= 2.
- Top 3 Fugas vs. Top 3 Fortalezas.

### F. Módulo de Voz IA Multimodal (MediaRecorder + Gemini API)
- Graba audio en el navegador (límite 45s) y lo envía en base64 a `https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` (`gemini-2.5-flash` por defecto).
- Analiza **contenido + tono vocal**.
- En **Radar:** Genera una **Tarjeta de Contraste** comparando `Marcaste` vs. `Tu voz`, resaltando contradicciones (>= 1 punto) en ámbar, con botones *Aplicar ajustes sugeridos* o *Mantener mi evaluación*.
- En **Cortacircuitos:** Triaje rápido que preselecciona `detectedTriggerId` y `estimatedIntensity`.
- **Seguridad BYOK:** La clave se guarda aislada en `localStorage` (`mindedge_gemini_api_key`) y **se excluye** al exportar JSON.

---

## 4. Persistencia (`localStorage`)
- `mindedge_state_v1`: Objeto `APP_STATE` (`userProfile`, `stateChecks`, `dailyPledges`, `dismissedRuleDate`, `interventionLogs`, `decisionAudits`, `sessionSummaries`, `investmentTheses`, `cooldownUntil`).
- `mindedge_gemini_api_key`: Clave API de Gemini (aislada).
- `mindedge_gemini_model`: Modelo seleccionado (`gemini-2.5-flash` | `gemini-2.0-flash`).

---

## 5. Guía Visual
- Estética **editorial, minimalista, modo oscuro nativo** para convivir junto a plataformas de gráficos sin fatiga visual.
- Paleta: `--bg: #0b0c0e`, `--surface: #121418`, `--border: #252932`, `--text: #e8eaed`, `--muted: #8b92a5`, `--green: #34d399`, `--amber: #fbbf24`, `--red: #f87171`, `--blue: #60a5fa`.
- Tipografía: Serif (`Georgia`) para títulos y citas ancla; Sans (`system-ui`) para UI; Mono para puntajes, temporizadores y tickers.

---

## 6. Roadmap Pendiente
1. **Reporte semanal en PDF** (jsPDF) desde El Espejo.
2. **PWA instalable** (`manifest.json` + `service-worker.js`) para despliegue en Netlify con HTTPS y uso en móvil.
3. **Historial de voz:** Guardar transcripción y tono vocal dentro de cada `StateCheck` e `InterventionLog`.
4. **Opcional (producción/clientes):** Mover llamadas a Gemini API a una Netlify Function para no exponer la API Key en el cliente, o modularizar el proyecto (JS/CSS separados o React + Vite).