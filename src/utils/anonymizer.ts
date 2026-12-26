export interface AnonymizationResult {
  text: string;
  replacementsCount: number;
  summary: {
    cedulas: number;
    rifs: number;
    phones: number;
    emails: number;
  };
}

/**
 * Anonimiza datos personales y fiscales venezolanos antes de enviar texto a la IA:
 * - RIF (J-, V-, E-, G-, C-, P-)
 * - Cédula de identidad venezolana (V-, E-, C.I., etc.)
 * - Teléfonos venezolanos (+58, 0414, 0424, 0412, 0416, 0426, 02xx)
 * - Correos electrónicos
 */
export function anonymizeSensitiveData(input: string): AnonymizationResult {
  if (!input) {
    return {
      text: '',
      replacementsCount: 0,
      summary: { cedulas: 0, rifs: 0, phones: 0, emails: 0 },
    };
  }

  let output = input;
  const summary = {
    cedulas: 0,
    rifs: 0,
    phones: 0,
    emails: 0,
  };

  // 1. Emails
  const emailRegex = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
  output = output.replace(emailRegex, () => {
    summary.emails += 1;
    return '[CORREO OCULTO]';
  });

  // 2. Venezuelan RIF (e.g. J-12345678-9, J123456789, G-20000111-0)
  const rifRegex = /\b([JVGECPjvgcep])[-.\s]?(\d{7,9})[-.\s](\d)\b/g;
  output = output.replace(rifRegex, () => {
    summary.rifs += 1;
    return '[RIF OCULTO]';
  });

  // Also RIF prefixed explicitly
  const rifPrefixedRegex = /\b(R\.?I\.?F\.?)\s*[:°#Nro.-]*\s*([JVGECPjvgcep][-.\s]?\d{7,9}[-.\s]?\d?)\b/gi;
  output = output.replace(rifPrefixedRegex, (_m, prefix) => {
    summary.rifs += 1;
    return `${prefix} [RIF OCULTO]`;
  });

  // 3. Venezuelan C.I. (V-12.345.678, E-82.345.678, C.I. 12.345.678, V12345678)
  const ciPrefixedRegex =
    /\b(C\.?\s?I\.?|c[eé]dula(?:\s+de\s+identidad)?)\s*(?:N[°ºo.]*\s*)?[:.-]?\s*([VEve][-.\s]?)?\d{1,2}\.?\d{3}\.?\d{3}\b/gi;
  output = output.replace(ciPrefixedRegex, (_m, label) => {
    summary.cedulas += 1;
    return `${label} [C.I. OCULTA]`;
  });

  const ciStandaloneRegex = /\b[VEve]-?\d{1,2}\.\d{3}\.\d{3}\b|\b[VEve]-\d{6,9}\b/g;
  output = output.replace(ciStandaloneRegex, () => {
    summary.cedulas += 1;
    return '[C.I. OCULTA]';
  });

  // 4. Venezuelan Phone numbers (+58 414-1234567, 0414-123.45.67, 0212-5551234)
  const phoneRegex =
    /(?:\+?58[\s.-]?)?(?:\(?0?(?:412|414|416|424|426|212|241|243|251|261|271|274|276|281|285|286|291|295)\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}|\(?0?(?:412|414|416|424|426|212|241|243|251|261|271|274|276|281|285|286|291|295)\)?[\s.-]?\d{3}[\s.-]?\d{4})/g;
  output = output.replace(phoneRegex, () => {
    summary.phones += 1;
    return '[TELÉFONO OCULTO]';
  });

  const replacementsCount =
    summary.cedulas + summary.rifs + summary.phones + summary.emails;

  return {
    text: output,
    replacementsCount,
    summary,
  };
}
