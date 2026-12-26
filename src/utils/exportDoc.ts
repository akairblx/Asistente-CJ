import { escapeHtml } from './validation';

function sanitizeFileName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64) || 'escrito_asistentecj';
}

export function downloadTextFile(title: string, content: string): void {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFileName(title)}.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadWordDoc(title: string, content: string, versionLabel: string): void {
  const safeTitle = escapeHtml(title);
  const safeVersion = escapeHtml(versionLabel);
  const safeParagraphs = content
    .split(/\n{2,}/)
    .map((block) => `<p style="margin:0 0 12pt 0; text-align:justify; line-height:1.55;">${escapeHtml(block).replace(/\n/g, '<br/>')}</p>`)
    .join('\n');

  const docHtml = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    body {
      font-family: Georgia, Cambria, "Times New Roman", serif;
      font-size: 11.5pt;
      color: #141921;
      margin: 2.5cm 2.5cm 2.5cm 3cm;
    }
    h1 {
      font-size: 14pt;
      color: #1b3a5c;
      margin-bottom: 4pt;
    }
    .meta {
      font-family: Arial, sans-serif;
      font-size: 9pt;
      color: #525d6d;
      border-bottom: 1px solid #e4e7ec;
      padding-bottom: 8pt;
      margin-bottom: 18pt;
    }
    .footer {
      font-family: Arial, sans-serif;
      font-size: 8.5pt;
      color: #525d6d;
      border-top: 1px solid #e4e7ec;
      padding-top: 8pt;
      margin-top: 24pt;
    }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  <div class="meta">AsistenteCJ — Escritorio Jurídico de Venezuela · ${safeVersion}</div>
  ${safeParagraphs}
  <div class="footer">Borrador orientativo. Requiere revisión, validación y firma de un abogado colegiado (INPREABOGADO).</div>
</body>
</html>`;

  const blob = new Blob(['\ufeff', docHtml], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${sanitizeFileName(title)}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Prints via a hidden iframe (avoids blocked window.open popups inside iframes).
 */
export function printLegalDocument(title: string, content: string, versionLabel: string): void {
  const safeTitle = escapeHtml(title);
  const safeVersion = escapeHtml(versionLabel);
  const safeParagraphs = content
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br/>')}</p>`)
    .join('\n');

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const win = iframe.contentWindow;
  if (!win) {
    document.body.removeChild(iframe);
    return;
  }

  win.document.open();
  win.document.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${safeTitle}</title>
  <style>
    @page { margin: 2.2cm; }
    body {
      font-family: Georgia, Cambria, "Times New Roman", serif;
      font-size: 11.5pt;
      line-height: 1.65;
      color: #141921;
      margin: 0;
    }
    h1 { font-size: 14pt; color: #1b3a5c; margin: 0 0 6pt; }
    .meta {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 8.5pt;
      color: #525d6d;
      border-bottom: 1px solid #d0d5dd;
      padding-bottom: 8pt;
      margin-bottom: 18pt;
    }
    p { margin: 0 0 11pt; text-align: justify; }
    .footer {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
      font-size: 8pt;
      color: #525d6d;
      border-top: 1px solid #d0d5dd;
      padding-top: 8pt;
      margin-top: 24pt;
    }
  </style>
</head>
<body>
  <h1>${safeTitle}</h1>
  <div class="meta">AsistenteCJ — Escritorio Jurídico de Venezuela · ${safeVersion}</div>
  ${safeParagraphs}
  <div class="footer">Borrador orientativo sujeto a revisión y firma de un abogado colegiado (INPREABOGADO).</div>
</body>
</html>`);
  win.document.close();

  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1500);
    }
  }, 150);
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function downloadJsonFile(fileName: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
