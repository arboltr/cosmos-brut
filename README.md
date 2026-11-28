# COSMOS//BRUT — Archivo de Maravillas Espaciales

Aplicación web Full Stack de divulgación astronómica con estética **Cyber Neo-Brutalism**. Permite explorar la fotografía astronómica del día de la NASA, buscar registros históricos en el archivo abierto de la NASA, analizarlos en lenguaje claro con un copiloto de IA (**ASTRO-IA** impulsado por Google Gemini) y guardar hallazgos con notas personales en una bitácora persistente con autenticación y seguridad por fila (RLS) en Supabase.

---

## Características principales

- **Maravilla del Día (NASA APOD):** Visualiza automáticamente la imagen o video astronómico destacado del día, con respaldo elegante si la `DEMO_KEY` alcanza su límite horario.
- **Buscador del Archivo Espacial (NASA Image & Video Library):** Búsqueda libre y filtros rápidos por categorías (`Nebulosas`, `James Webb`, `Agujeros Negros`, `Galaxias`, `Supernovas`).
- **Copiloto ASTRO-IA (Google Gemini):** Modal interactivo con comandos rápidos (*Explicar fácil*, *3 datos clave*, *Importancia*) y chat libre conectado a una función serverless (`/api/astro-ai`) para mantener la `GEMINI_API_KEY` protegida en el servidor.
- **Bitácora Personal (CRUD + Auth):** Registro e inicio de sesión con Supabase Auth y operaciones Crear, Leer, Actualizar notas y Eliminar registros en PostgreSQL protegido con Row Level Security (RLS).

---

## Stack tecnológico

- **Frontend:** HTML5, CSS3 (sistema de diseño Neo-Brutalista sin frameworks), JavaScript Vanilla (ES Modules / Fetch API).
- **Backend Serverless:** Vercel Function en Node.js (`api/astro-ai.js`).
- **APIs externas:** NASA APOD API, NASA Image and Video Library API y Google Gemini API (`gemini-2.5-flash`).
- **Base de datos y Auth:** Supabase (PostgreSQL + Supabase Auth + Row Level Security).
- **Despliegue:** Vercel.

---

## Estructura del proyecto

```text
.
├── api/
│   └── astro-ai.js       # Función serverless para consultar Google Gemini
├── public/
│   ├── index.html        # Interfaz principal y modales (Astro-IA y Auth)
│   ├── styles.css        # Estilos Cyber Neo-Brutalism y diseño responsivo
│   └── app.js            # Lógica frontend, NASA APIs, Astro-IA y CRUD Supabase
├── database.sql          # Tabla discoveries_logbook y políticas RLS para Supabase
├── dev-server.js         # Servidor HTTP local sin dependencias para desarrollo
├── package.json          # Configuración del proyecto ("type": "module")
├── vercel.json           # Configuración de salida estática (public/) y rutas limpias
└── .gitignore            # Exclusiones de Git (.env, .vercel, node_modules)
```

---

## Configuración y ejecución local

### 1. Base de datos y autenticación (Supabase)
1. Crea un proyecto gratuito en [Supabase](https://supabase.com/).
2. Abre el **SQL Editor**, pega el contenido de `database.sql` y ejecútalo.
3. Ve a **Project Settings → API** y copia tu `Project URL` y tu clave pública `anon public`.
4. Pégalas en `public/app.js`:
   ```js
   const SUPABASE_URL = 'TU_SUPABASE_URL';
   const SUPABASE_ANON_KEY = 'TU_SUPABASE_ANON_KEY';
   ```

### 2. Llaves de API (NASA y Gemini)
- **NASA (opcional pero recomendado):** Obtén una clave gratuita en [api.nasa.gov](https://api.nasa.gov/) y reemplaza `'DEMO_KEY'` en `public/app.js`.
- **Google Gemini:** Genera una clave gratuita en [Google AI Studio](https://aistudio.google.com/).

### 3. Ejecutar en local
En PowerShell (Windows):
```powershell
$env:GEMINI_API_KEY="TU_GEMINI_API_KEY"
npm start
```
Abre `http://localhost:3000` en tu navegador.

---

## Despliegue en Vercel

1. Sube este proyecto a un repositorio en GitHub (asegurándote de no incluir ningún archivo `.env`).
2. Importa el repositorio en [Vercel](https://vercel.com/).
3. En **Settings → Environment Variables**, agrega:
   - `GEMINI_API_KEY` = tu clave de Google AI Studio.
4. Haz clic en **Deploy**. Vercel servirá automáticamente `public/` en `/` y `api/astro-ai.js` en `/api/astro-ai`.
