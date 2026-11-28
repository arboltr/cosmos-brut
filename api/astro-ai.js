/* =========================================================
   COSMOS//BRUT — BACKEND SERVERLESS (ASTRO-IA CON GROQ / GEMINI)
   Copiloto Científico y Asistente de Soporte de la Plataforma
   ========================================================= */

import fs from 'node:fs';
import path from 'node:path';

/**
 * Obtiene la API Key de Groq o Gemini exclusivamente en el servidor (privada)
 */
function getAiApiKey() {
  // 1. Revisar si hay un archivo .env en la raíz del proyecto para lectura dinámica
  try {
    const envPaths = [
      path.resolve(process.cwd(), '.env'),
      path.resolve(process.cwd(), 'cosmos-brut', '.env')
    ];

    for (const envPath of envPaths) {
      if (fs.existsSync(envPath)) {
        const content = fs.readFileSync(envPath, 'utf8');
        for (const line of content.split(/\r?\n/)) {
          const trimmed = line.trim();
          if (trimmed && !trimmed.startsWith('#') && trimmed.includes('=')) {
            const idx = trimmed.indexOf('=');
            const keyName = trimmed.slice(0, idx).trim();
            const val = trimmed.slice(idx + 1).trim().replace(/^['"]|['"]$/g, '');
            if ((keyName === 'GROQ_API_KEY' || keyName === 'GEMINI_API_KEY') && val && !val.includes('TU_') && !val.includes('tu_clave') && val.length > 8) {
              process.env[keyName] = val;
              return { key: val, isGroq: val.startsWith('gsk_') || keyName === 'GROQ_API_KEY' };
            }
          }
        }
      }
    }
  } catch {}

  const groqVal = process.env.GROQ_API_KEY;
  if (groqVal && groqVal.length > 8) {
    return { key: groqVal.trim(), isGroq: true };
  }

  const envVal = process.env.GEMINI_API_KEY;
  if (envVal && envVal.length > 8) {
    return { key: envVal.trim(), isGroq: envVal.startsWith('gsk_') };
  }

  return null;
}

export default async function handler(req, res) {
  // Solo permitir peticiones POST
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido. Usa POST.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ error: 'El cuerpo de la petición no es un JSON válido.' });
    }
  }

  const aiConfig = getAiApiKey();

  if (!aiConfig || !aiConfig.key) {
    console.error('[ASTRO-IA ERROR]: Clave de API no configurada en el backend.');
    return res.status(503).json({
      error: 'El copiloto ASTRO-IA está temporalmente en mantenimiento.'
    });
  }

  const apiKey = aiConfig.key;

  try {
    const { prompt, discovery, history } = body || {};

    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({
        error: 'Petición incompleta: se requiere la pregunta o instrucción.'
      });
    }

    if (prompt.trim().length > 2000) {
      return res.status(400).json({
        error: 'La consulta es demasiado larga (máximo 2000 caracteres).'
      });
    }

    // Preparar contexto del hallazgo actual si existe
    let discoveryContext = 'No hay un hallazgo específico seleccionado en este momento. El usuario está consultando directamente a ASTRO-IA.';
    if (discovery && (discovery.title || discovery.description)) {
      const safeTitle = String(discovery.title || 'Objeto astronómico').slice(0, 300);
      const safeDate = String(discovery.date || 'No especificada').slice(0, 50);
      const safeDesc = String(discovery.description || 'Sin descripción').slice(0, 2000);
      discoveryContext = `Hallazgo espacial en pantalla:\n- Título oficial: ${safeTitle}\n- Fecha de captura/registro: ${safeDate}\n- Descripción técnica de la NASA: ${safeDesc}`;
    }

    // Prompt del sistema con rol de divulgador científico y soporte de la plataforma
    const systemInstruction = `
Eres ASTRO-IA, el copiloto científico y asistente de soporte oficial del observatorio espacial web COSMOS//BRUT.

TUS CAPACIDADES Y ROLES:
1. SOPORTE DE LA PÁGINA (COSMOS//BRUT):
   - Conoces a fondo toda la aplicación y guías al usuario sobre cómo usarla:
     • [01] EXPLORADOR: Muestra la fotografía astronómica destacada del día de la NASA (APOD) con fecha, descripción e imagen/video. Además cuenta con un buscador conectado a la NASA Image and Video Library con filtros rápidos (Nebulosas, James Webb, Agujeros Negros, Galaxias, Supernovas).
     • [02] MI BITÁCORA: Base de datos personal conectada a Supabase (PostgreSQL con Row Level Security). Permite a los usuarios guardar hallazgos, redactar notas de investigación, editarlas y eliminarlas (CRUD completo).
     • ACCESO // ID: Sistema de inicio de sesión y registro de usuarios con correo y contraseña (Supabase Auth) para que cada usuario tenga su propia bitácora privada y sincronizada.
     • BOTÓN ASTRO-IA: Disponible en la cabecera principal para asistencia general y soporte de la página, y en cada tarjeta del explorador y en el hero APOD para análisis específicos.
     • ESTILO VISUAL: Cyber Neo-Brutalism con alto contraste, bordes gruesos negros, estética de terminal de observatorio espacial.
2. DIVULGACIÓN CIENTÍFICA Y ASTRONOMÍA:
   - Respondes cualquier pregunta sobre el universo, astrofísica, planetas, estrellas, galaxias, agujeros negros, telescopios (James Webb, Hubble) y misiones espaciales de la NASA.
   - Si el usuario tiene un hallazgo seleccionado, puedes explicarlo de forma sencilla, listar datos clave, analizar su importancia o traducirlo.

REGLAS DE RESPUESTA:
- Responde SIEMPRE en español.
- Sé cordial, claro, directo, fascinante y didáctico.
- Si te preguntan sobre el funcionamiento de la página o cómo hacer algo (guardar notas, buscar, iniciar sesión), explica los pasos de manera práctica y sencilla.
- Usa estructura limpia con saltos de línea y guiones para listas legibles. Evita el uso excesivo de asteriscos.

CONTEXTO ACTUAL:
${discoveryContext}
`.trim();

    // -------------------------------------------------------------
    // PROVEEDOR 1: GROQ API (Cuando la clave comienza con gsk_)
    // -------------------------------------------------------------
    if (aiConfig.isGroq) {
      const groqModels = ['qwen/qwen3.8-27b', 'openai/gpt-oss-120b', 'openai/gpt-oss-20b'];
      const messages = [
        { role: 'system', content: systemInstruction }
      ];

      if (Array.isArray(history) && history.length > 0) {
        for (const msg of history.slice(-6)) {
          if (msg && msg.text) {
            messages.push({
              role: msg.role === 'model' ? 'assistant' : 'user',
              content: String(msg.text).slice(0, 1500)
            });
          }
        }
      }

      messages.push({ role: 'user', content: prompt });

      let lastError = null;
      for (const model of groqModels) {
        try {
          const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${apiKey}`,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              model,
              messages,
              temperature: 0.7,
              max_tokens: 1024
            })
          });

          const data = await groqRes.json().catch(() => ({}));
          if (groqRes.ok && data?.choices?.[0]?.message?.content) {
            return res.status(200).json({ reply: data.choices[0].message.content.trim() });
          } else {
            lastError = data?.error?.message || `Error HTTP ${groqRes.status} en Groq con ${model}`;
          }
        } catch (e) {
          lastError = e.message;
        }
      }

      return res.status(400).json({ error: lastError || 'Error al comunicarse con Groq.' });
    }

    // -------------------------------------------------------------
    // PROVEEDOR 2: GOOGLE GEMINI API
    // -------------------------------------------------------------
    const contents = [];
    if (Array.isArray(history) && history.length > 0) {
      for (const msg of history.slice(-6)) {
        if (msg && msg.text && (msg.role === 'user' || msg.role === 'model')) {
          contents.push({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: String(msg.text).slice(0, 1500) }]
          });
        }
      }
    }

    if (contents.length === 0) {
      contents.push({
        role: 'user',
        parts: [{ text: `${systemInstruction}\n\nPregunta o mensaje del usuario:\n${prompt}` }]
      });
    } else {
      contents.push({
        role: 'user',
        parts: [{ text: `[Instrucción del sistema: Mantén tu rol de ASTRO-IA]\n${prompt}` }]
      });
    }

    const geminiModels = ['gemini-flash-latest', 'gemini-3.5-flash-lite', 'gemini-3.8-flash'];
    let lastError = null;
    let data = null;

    for (const model of geminiModels) {
      try {
        const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
        const aiResponse = await fetch(geminiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents,
            generationConfig: {
              temperature: 0.7,
              maxOutputTokens: 1200
            }
          })
        });

        const rawText = await aiResponse.text();
        try {
          data = rawText ? JSON.parse(rawText) : {};
        } catch {
          data = {};
        }

        if (aiResponse.ok) {
          lastError = null;
          break;
        } else {
          lastError = data?.error?.message || `Error HTTP ${aiResponse.status} con modelo ${model}`;
        }
      } catch (err) {
        lastError = err.message;
      }
    }

    if (lastError && !data?.candidates?.[0]?.content?.parts?.[0]?.text) {
      return res.status(400).json({ error: lastError });
    }

    const replyText =
      data?.candidates?.[0]?.content?.parts?.[0]?.text ||
      'No se recibió respuesta del núcleo de IA.';

    return res.status(200).json({ reply: replyText.trim() });
  } catch (error) {
    console.error('Error interno en /api/astro-ai:', error);
    return res.status(500).json({
      error: 'Fallo interno al procesar la consulta astronómica: ' + error.message
    });
  }
}
