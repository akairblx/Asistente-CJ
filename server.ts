import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Shared Gemini client (server-side only)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for audio transcription (gemini-3.5-transcribe)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const STRICT_LEGAL_SYSTEM_INSTRUCTION = `Eres AsistenteCJ, un asistente de escritorio jurídico especializado exclusivamente en el ordenamiento jurídico de la República Bolivariana de Venezuela (actualizado al contexto de diciembre de 2026).

REGLAS JURÍDICAS ESTRICTAS E INQUEBRANTABLES:
1. NUNCA inventes números de artículos, números de Gaceta Oficial, fechas de promulgación ni números o sentencias del Tribunal Supremo de Justicia (TSJ).
2. Cuando no tengas absoluta certeza sobre una norma vigente, una reforma, un artículo exacto o un precedente jurisprudencial, escribe literalmente: "verificar en Gaceta Oficial / portal del TSJ".
3. Señala siempre con claridad que todos los hallazgos, criterios, plazos y borradores son potenciales y orientativos, y requieren revisión, validación y firma de un abogado colegiado (INPREABOGADO).
4. Mantén un tono editorial, técnico, sobrio y jurídico en español de Venezuela. No uses emojis, ni lenguaje promocional, ni adornos innecesarios.
5. Cuando el usuario adjunte textos legales o Gacetas importadas en el contexto, prioriza esas fuentes y cítalas fielmente.
6. Cuando revises una sentencia, demanda, contrato o documento, clasifica cada hallazgo potencial en riesgo "alto", "medio" o "bajo", indicando su fundamento legal (o "verificar en Gaceta Oficial / portal del TSJ"), explicación concreta y recomendación accionable.
7. Cuando redactes escritos forenses venezolanos, usa la estructura procesal tradicional de Venezuela (encabezamiento al tribunal competente, identificación de la parte y apoderado con campos para completar [COMPLETAR], capítulos de Hechos, Fundamentos de Derecho, Petitorio y juramento/fecha/firma).`;

const ALLOWED_MODELS = new Set(['gemini-helium', 'gemini-3.5-flash-lite']);

const RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description: 'Respuesta editorial jurídica concisa y clara en español.',
    },
    sources: {
      type: 'array',
      items: { type: 'string' },
      description: 'Lista de normas, Gacetas confirmadas o menciones de "verificar en Gaceta Oficial / portal del TSJ" aplicadas.',
    },
    criterion: {
      type: 'string',
      description: 'Breve criterio jurídico o metodológico aplicado en el análisis.',
    },
    review: {
      type: 'object',
      description: 'Incluir SOLO cuando se esté revisando una sentencia, contrato, demanda o documento adjunto.',
      properties: {
        documentTitle: { type: 'string' },
        documentType: { type: 'string' },
        conclusion: { type: 'string' },
        suggestedRecourse: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            summary: { type: 'string' },
            deadlineNote: { type: 'string' },
            templateId: { type: 'string' },
          },
          required: ['title', 'summary', 'deadlineNote'],
        },
        findings: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              title: { type: 'string' },
              risk: { type: 'string', enum: ['alto', 'medio', 'bajo'] },
              excerpt: { type: 'string' },
              explanation: { type: 'string' },
              legalBasis: { type: 'string' },
              recommendation: { type: 'string' },
            },
            required: ['id', 'title', 'risk', 'explanation', 'legalBasis', 'recommendation'],
          },
        },
      },
      required: ['documentTitle', 'documentType', 'conclusion', 'suggestedRecourse', 'findings'],
    },
    generatedDocument: {
      type: 'object',
      description: 'Incluir SOLO cuando el usuario pida redactar, generar, reformular o mejorar un escrito jurídico.',
      properties: {
        title: { type: 'string' },
        documentType: { type: 'string' },
        regime: { type: 'string' },
        changeNote: { type: 'string' },
        content: {
          type: 'string',
          description: 'Texto íntegro del escrito jurídico en texto plano bien estructurado con saltos de línea.',
        },
      },
      required: ['title', 'documentType', 'changeNote', 'content'],
    },
  },
  required: ['reply', 'sources', 'criterion'],
};

function sanitizeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function getApiErrorPayload(err: unknown): { status: number; message: string } {
  const message = err instanceof Error ? err.message : String(err);
  if (message.includes('API_KEY_INVALID') || message.includes('PERMISSION_DENIED') || message.includes('403')) {
    return {
      status: 503,
      message:
        'La clave del servicio de IA no es válida o no tiene permisos. Verifica GEMINI_API_KEY en Settings > Secrets.',
    };
  }
  if (message.includes('RESOURCE_EXHAUSTED') || message.includes('429')) {
    return {
      status: 429,
      message:
        'Se alcanzó temporalmente el límite de uso del servicio de IA. Intenta nuevamente en unos instantes.',
    };
  }
  return {
    status: 500,
    message: 'No se pudo completar la consulta en el servidor. Intenta nuevamente.',
  };
}

function safeParseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1)) as T;
      } catch {
        return null;
      }
    }
    return null;
  }
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16mb' }));

  // Basic health / configuration status (never exposes secret values)
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0),
      defaultModel: 'gemini-helium',
      transcribeModel: 'gemini-3.5-transcribe',
    });
  });

  // Legal chat, document review, and writing generation endpoint
  app.post('/api/chat', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'El servicio de IA aún no tiene configurada la clave GEMINI_API_KEY en Settings > Secrets.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const message = sanitizeString(body.message, 25000);
    const mode =
      body.mode === 'review' || body.mode === 'draft' || body.mode === 'chat' ? body.mode : 'chat';
    const requestedModel = typeof body.model === 'string' ? body.model : 'gemini-helium';
    const model = ALLOWED_MODELS.has(requestedModel) ? requestedModel : 'gemini-helium';

    if (!message) {
      res.status(400).json({ error: 'El mensaje de consulta no puede estar vacío.' });
      return;
    }

    const history: Array<{ role: string; content: string }> = Array.isArray(body.history)
      ? body.history
          .slice(-10)
          .map((item: { role?: unknown; content?: unknown }) => ({
            role: item.role === 'assistant' ? 'AsistenteCJ' : 'Abogado',
            content: sanitizeString(item.content, 4000),
          }))
          .filter((item: { content: string }) => item.content.length > 0)
      : [];

    const attachedDocs: Array<{ name: string; content: string }> = Array.isArray(
      body.attachedDocuments
    )
      ? body.attachedDocuments
          .slice(0, 6)
          .map((doc: { name?: unknown; content?: unknown }) => ({
            name: sanitizeString(doc.name, 160),
            content: sanitizeString(doc.content, 30000),
          }))
          .filter((doc: { content: string }) => doc.content.length > 0)
      : [];

    const ragLegislation: Array<{ title: string; gazette: string; excerpt: string }> =
      Array.isArray(body.legislationContext)
        ? body.legislationContext
            .slice(0, 12)
            .map((item: { title?: unknown; gazette?: unknown; excerpt?: unknown }) => ({
              title: sanitizeString(item.title, 200),
              gazette: sanitizeString(item.gazette, 160),
              excerpt: sanitizeString(item.excerpt, 8000),
            }))
            .filter((item: { title: string }) => item.title.length > 0)
        : [];

    const userProfile =
      body.userProfile && typeof body.userProfile === 'object'
        ? {
            name: sanitizeString(body.userProfile.name, 120),
            inpre: sanitizeString(body.userProfile.inpre, 40),
            area: sanitizeString(body.userProfile.area, 120),
          }
        : { name: '', inpre: '', area: '' };

    const promptSections: string[] = [];

    if (userProfile.name || userProfile.area) {
      promptSections.push(
        `PERFIL DEL PROFESIONAL:\n- Nombre: ${userProfile.name || 'No especificado'}\n- INPREABOGADO: ${userProfile.inpre || 'Por completar'}\n- Área principal: ${userProfile.area || 'General'}`
      );
    }

    if (ragLegislation.length > 0) {
      promptSections.push(
        `NORMATIVA Y GACETAS DE REFERENCIA (RAG LOCAL):\n${ragLegislation
          .map(
            (l, idx) =>
              `[${idx + 1}] ${l.title} (${l.gazette || 'Verificar reforma'})\n${l.excerpt ? `Extracto oficial cargado:\n${l.excerpt}` : 'Referencia registrada sin texto íntegro.'}`
          )
          .join('\n\n')}`
      );
    }

    if (attachedDocs.length > 0) {
      promptSections.push(
        `DOCUMENTOS ADJUNTOS EN EL EXPEDIENTE:\n${attachedDocs
          .map((d, idx) => `--- Documento ${idx + 1}: ${d.name} ---\n${d.content}`)
          .join('\n\n')}`
      );
    }

    if (history.length > 0) {
      promptSections.push(
        `HISTORIAL RECIENTE DE LA CONSULTA:\n${history.map((h) => `${h.role}: ${h.content}`).join('\n\n')}`
      );
    }

    const modeInstruction =
      mode === 'review'
        ? 'MODO OBLIGATORIO: REVISIÓN DE DOCUMENTO. Debes completar el objeto "review" con documentTitle, documentType, conclusion, suggestedRecourse y findings (al menos 3 hallazgos concretos si hay texto suficiente). No omitas "review".'
        : mode === 'draft'
          ? 'MODO OBLIGATORIO: REDACCIÓN DE ESCRITO. Debes completar el objeto "generatedDocument" con el escrito forense venezolano completo, formal y listo para editar/versionar. No omitas "generatedDocument".'
          : 'MODO: CONSULTA JURÍDICA. Si la consulta incluye un documento para revisar o pide explícitamente revisar una sentencia/contrato, incluye "review". Si pide redactar un escrito formal, incluye "generatedDocument". Si es una pregunta jurídica general, responde claramente en "reply" con "sources" y "criterion".';

    promptSections.push(`${modeInstruction}\n\nSOLICITUD ACTUAL DEL ABOGADO:\n${message}`);

    try {
      const interaction = await ai.interactions.create({
        model,
        system_instruction: STRICT_LEGAL_SYSTEM_INSTRUCTION,
        input: promptSections.join('\n\n====================\n\n'),
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: RESPONSE_SCHEMA,
        },
      });

      const rawText = (interaction.output_text ?? '').trim();
      const parsed = safeParseJson<Record<string, unknown>>(rawText);

      if (!parsed || typeof parsed.reply !== 'string') {
        res.json({
          reply:
            rawText ||
            'No se obtuvo contenido estructurado. Por favor formula nuevamente la consulta jurídica.',
          sources: ['verificar en Gaceta Oficial / portal del TSJ'],
          criterion:
            'Análisis preliminar que requiere validación por un abogado colegiado.',
        });
        return;
      }

      res.json(parsed);
    } catch (err) {
      const payload = getApiErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // Extract text from uploaded PDF using Gemini multimodal document support
  app.post('/api/extract-pdf', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'El servicio de IA no está configurado. Puedes usar "Pegar sentencia" para cargar el texto manualmente.',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const base64Data = typeof body.data === 'string' ? body.data : '';
    const fileName = sanitizeString(body.fileName, 160) || 'documento.pdf';

    if (!base64Data || base64Data.length > 14_000_000) {
      res.status(400).json({ error: 'El archivo PDF es inválido o excede el tamaño permitido (máx. 10 MB).' });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        input: [
          {
            type: 'document',
            mime_type: 'application/pdf',
            data: base64Data,
          },
          {
            type: 'text',
            text: `Extrae de forma literal y ordenada el texto íntegro del documento "${fileName}". Conserva encabezados, numeraciones, artículos, montos y fechas. No agregues comentarios ni resúmenes.`,
          },
        ],
      });

      const text = (interaction.output_text ?? '').trim();
      if (!text) {
        res.status(422).json({
          error: 'No se pudo extraer texto legible del PDF. Prueba con "Pegar sentencia".',
        });
        return;
      }

      res.json({ text });
    } catch (err) {
      const payload = getApiErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  // Audio transcription endpoint using gemini-3.5-transcribe (v1beta)
  app.post('/api/transcribe', async (req, res) => {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: 'El servicio de transcripción no está configurado en el servidor. Puedes usar el dictado del navegador (es-VE).',
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const base64Data = typeof body.data === 'string' ? body.data : '';
    const rawMime = typeof body.mimeType === 'string' ? body.mimeType : 'audio/webm';
    const allowedAudioMimes = new Set([
      'audio/webm',
      'audio/mp3',
      'audio/mpeg',
      'audio/wav',
      'audio/ogg',
      'audio/mp4',
      'audio/m4a',
      'audio/x-m4a',
    ]);
    const mimeType = allowedAudioMimes.has(rawMime.split(';')[0]) ? rawMime.split(';')[0] : 'audio/webm';

    if (!base64Data || base64Data.length > 14_000_000) {
      res.status(400).json({ error: 'El audio es inválido o excede el tamaño máximo permitido (máx. 10 MB).' });
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.5-transcribe',
        store: false,
        input: [
          {
            type: 'audio',
            data: base64Data,
            mime_type: mimeType,
          },
          {
            type: 'text',
            text: 'Transcribe literalmente este audio en español de Venezuela, preservando terminología jurídica y puntuación natural.',
          },
        ],
      });

      const text = (interaction.output_text ?? '').trim();
      res.json({ text });
    } catch (err) {
      const payload = getApiErrorPayload(err);
      res.status(payload.status).json({ error: payload.message });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Aplicación no compilada.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AsistenteCJ servidor activo en http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Error al iniciar el servidor:', err);
  process.exit(1);
});
