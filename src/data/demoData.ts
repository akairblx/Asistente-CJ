import type { Conversation, WorkspaceState } from '../types/legal';

export function createDemoConversations(): Conversation[] {
  return [
    {
      id: 'conv_demo_prescripcion',
      title: 'Revisión de sentencia — Prescripción adquisitiva',
      areaLabel: 'Procesal Civil y Paz',
      updatedAt: '2026-12-22T14:30:00.000Z',
      attachedDocuments: [
        {
          id: 'doc_demo_sentencia',
          name: 'Sentencia_Definitiva_Prescripcion_2026.txt',
          type: 'txt',
          sizeBytes: 4280,
          addedAt: '2026-12-22T14:15:00.000Z',
          content:
            'SENTENCIA DEFINITIVA (EXTRACTOS DEL EXPEDIENTE N° 2024-1187). Juzgado de Primera Instancia en lo Civil. Demanda por prescripción adquisitiva veintenal sobre lote de terreno urbano. El fallo declara con lugar la acción indicando posesión pacífica "desde hace aproximadamente dieciocho a veinte años" sin individualizar linderos actuales ni pronunciarse sobre las oposiciones documentales consignadas por el codemandado en la contestación. Tampoco valora dos inspecciones judiciales promovidas oportunamente por la parte demandada ni acredita la citación mediante cartel de posibles terceros interesados conforme al procedimiento especial. Condena en costas sin motivar el vencimiento total.',
        },
      ],
      messages: [
        {
          id: 'msg_demo_1_u',
          role: 'user',
          content:
            'Revisa esta sentencia definitiva de prescripción adquisitiva adjunta. Necesito identificar vicios procesales, riesgos para una apelación civil y el recurso sugerido.',
          createdAt: '2026-12-22T14:20:00.000Z',
          anonymizedCount: 2,
        },
        {
          id: 'msg_demo_1_a',
          role: 'assistant',
          content:
            'Se completó la revisión preliminar del extracto de sentencia de prescripción adquisitiva. Se identificaron 5 hallazgos potenciales (2 de riesgo alto, 2 de riesgo medio y 1 de riesgo bajo) que comprometen la validez formal y sustantiva del fallo. Todos los hallazgos son potenciales y requieren revisión directa del expediente íntegro por un abogado colegiado.',
          createdAt: '2026-12-22T14:22:00.000Z',
          sources: [
            'CRBV (G.O. N° 5.908 Ext., 19/02/2009) — debido proceso y tutela judicial efectiva.',
            'Código Civil de Venezuela (G.O. N° 2.990 Ext., 26/07/1982) — requisitos de la posesión legítima y prescripción.',
            'CPC (G.O. N° 4.209 Ext., 18/09/1990) — requisitos de la sentencia, congruencia, silencio de pruebas y apelación.',
            'Artículos exactos y doctrina vigente de la Sala de Casación Civil: verificar en Gaceta Oficial / portal del TSJ.',
          ],
          criterion:
            'Análisis estructurado de congruencia procesal, valoración integral del acervo probatorio, determinación del lapso prescriptivo y cumplimiento de formalidades esenciales del juicio de prescripción adquisitiva.',
          review: {
            documentTitle: 'Sentencia_Definitiva_Prescripcion_2026.txt',
            documentType: 'Sentencia definitiva civil (primera instancia)',
            conclusion:
              'El fallo presenta indicios relevantes de nulidad e impugnabilidad por incongruencia negativa, silencio de pruebas y falta de precisión temporal del lapso veintenal. Existen fundamentos serios para evaluar el ejercicio oportuno del recurso ordinario de apelación, previa verificación del cómputo de días de despacho en el expediente original.',
            suggestedRecourse: {
              title: 'Recurso ordinario de apelación civil',
              summary:
                'Interponer diligencia o escrito de apelación contra la sentencia definitiva solicitando revisión en alzada por silencio de pruebas, defecto de motivación y falta de acreditación exacta del término prescriptivo.',
              deadlineNote:
                'Verificar el lapso de apelación desde la publicación o notificación de la sentencia (verificar en Gaceta Oficial / portal del TSJ y libro diario del tribunal).',
              templateId: 'tpl_apelacion_civil',
            },
            findings: [
              {
                id: 'f_1',
                title: 'Silencio de pruebas sobre dos inspecciones judiciales',
                risk: 'alto',
                excerpt: '«Tampoco valora dos inspecciones judiciales promovidas oportunamente por la parte demandada...»',
                explanation:
                  'La omisión absoluta de análisis o valoración de pruebas legalmente promovidas e incorporadas puede configurar el vicio de silencio de pruebas y vulnerar el derecho a la defensa y la tutela judicial efectiva.',
                legalBasis: 'CRBV (G.O. N° 5.908 Ext.) y CPC (G.O. N° 4.209 Ext.) — deber de examen probatorio (verificar artículos exactos en Gaceta Oficial / portal del TSJ).',
                recommendation:
                  'Destacar en el escrito de apelación la fecha de promoción y evacuación de cada inspección y su influencia determinante sobre el resultado del litigio.',
              },
              {
                id: 'f_2',
                title: 'Indeterminación del lapso de posesión veintenal',
                risk: 'alto',
                excerpt: '«...posesión pacífica "desde hace aproximadamente dieciocho a veinte años"...»',
                explanation:
                  'La prescripción adquisitiva extraordinaria exige certeza sobre el cumplimiento íntegro del plazo legal y los caracteres de la posesión legítima; una aproximación entre dieciocho y veinte años resulta insuficiente para declarar extinguido el derecho de propiedad previo.',
                legalBasis: 'Código Civil (G.O. N° 2.990 Ext., 26/07/1982) — normas de posesión y prescripción (verificar numeración exacta en Gaceta Oficial).',
                recommendation:
                  'Contrastar las fechas de cada hecho posesorio alegado con los medios probatorios y alegar falta de cumplimiento probado del supuesto de hecho legal.',
              },
              {
                id: 'f_3',
                title: 'Omisión de pronunciamiento sobre oposiciones documentales',
                risk: 'medio',
                excerpt: '«...sin pronunciarse sobre las oposiciones documentales consignadas por el codemandado en la contestación.»',
                explanation:
                  'El tribunal debe resolver todas las alegaciones y defensas relevantes formuladas en la contestación. La falta de pronunciamiento puede dar lugar a incongruencia negativa.',
                legalBasis: 'CPC (G.O. N° 4.209 Ext., 18/09/1990) — requisitos intrínsecos de la sentencia (verificar en Gaceta Oficial / portal del TSJ).',
                recommendation:
                  'Listar textualmente cada defensa u oposición no resuelta para demostrar el vicio de incongruencia ante la instancia superior.',
              },
              {
                id: 'f_4',
                title: 'Posible omisión de notificación a terceros interesados',
                risk: 'medio',
                excerpt: '«...ni acredita la citación mediante cartel de posibles terceros interesados...»',
                explanation:
                  'En juicios declarativos de prescripción adquisitiva inmobiliaria, el emplazamiento de quienes se consideren con derechos sobre el inmueble es esencial para evitar indefensión y nulidad de actuaciones.',
                legalBasis: 'CPC (G.O. N° 4.209 Ext.) — procedimiento de prescripción (verificar artículos y criterios vigentes en portal del TSJ).',
                recommendation:
                  'Revisar el expediente físico desde el auto de admisión para confirmar si constan los carteles, publicaciones y vencimiento del lapso correspondiente.',
              },
              {
                id: 'f_5',
                title: 'Falta de individualización de linderos y motivación de costas',
                risk: 'bajo',
                excerpt: '«...sin individualizar linderos actuales... Condena en costas sin motivar el vencimiento total.»',
                explanation:
                  'La imprecisión en linderos y medidas dificulta la posterior ejecución o protocolización registral del fallo ante el SAREN. Además, conviene revisar si procede la condena en costas según el resultado integral.',
                legalBasis: 'Ley de Registros y del Notariado (G.O. N° 6.668 Ext., 16/12/2021) y CPC (G.O. N° 4.209 Ext.).',
                recommendation:
                  'Incorporar como punto complementario de revisión la indeterminación del inmueble y verificar si existió vencimiento total efectivo.',
              },
            ],
          },
        },
      ],
    },
    {
      id: 'conv_demo_whatsapp',
      title: 'Solicitud de experticia informática — WhatsApp',
      areaLabel: 'Tecnología y Propiedad Intelectual',
      updatedAt: '2026-12-20T11:05:00.000Z',
      attachedDocuments: [],
      messages: [
        {
          id: 'msg_demo_2_u',
          role: 'user',
          content:
            'Redacta una solicitud de experticia informática de conversaciones de WhatsApp en régimen civil (CPC) para verificar autenticidad, metadatos e integridad mediante hash.',
          createdAt: '2026-12-20T11:00:00.000Z',
        },
        {
          id: 'msg_demo_2_a',
          role: 'assistant',
          content:
            'Se preparó la Versión 1 de la solicitud de experticia informática sobre mensajería WhatsApp bajo régimen civil (CPC). El borrador incluye campos entre corchetes [COMPLETAR] para insertar los datos del expediente, equipo y partes, y debe ser revisado y suscrito por un abogado colegiado antes de su consignación.',
          createdAt: '2026-12-20T11:03:00.000Z',
          sources: [
            'CPC (G.O. N° 4.209 Ext., 18/09/1990) — promoción y evacuación de la prueba de experticia.',
            'Ley sobre Mensajes de Datos y Firmas Electrónicas (G.O. N° 37.148, 28/02/2001) — eficacia probatoria y equivalencia funcional.',
            'Numeración exacta de artículos y criterios sobre prueba digital: verificar en Gaceta Oficial / portal del TSJ.',
          ],
          criterion:
            'Redacción forense venezolana con resguardo de cadena de custodia digital, verificación criptográfica (SHA-256) y preservación de metadatos.',
          generatedDocument: {
            id: 'gen_whatsapp_v1',
            title: 'Solicitud de Experticia Informática de Mensajería WhatsApp',
            documentType: 'Promoción de prueba pericial (Régimen Civil — CPC)',
            regime: 'CPC',
            activeVersion: 1,
            versions: [
              {
                versionNumber: 1,
                label: 'Versión 1',
                changeNote: 'Borrador inicial redactado bajo régimen civil (CPC) con puntos periciales e integridad hash.',
                createdAt: '2026-12-20T11:03:00.000Z',
                content: `Ciudadano(a)
JUEZ(A) [COMPLETAR: DENOMINACIÓN DEL TRIBUNAL DE PRIMERA INSTANCIA EN LO CIVIL / MERCANTIL]
Su Despacho.-

Expediente N°: [COMPLETAR: NÚMERO DE EXPEDIENTE]
Parte actora: [COMPLETAR]
Parte demandada: [COMPLETAR]

Quien suscribe, [COMPLETAR: NOMBRE DEL ABOGADO(A)], abogado(a) en ejercicio, titular de la cédula de identidad N° [COMPLETAR], inscrito(a) en el Instituto de Previsión Social del Abogado bajo el N° [COMPLETAR INPREABOGADO], actuando en mi carácter de apoderado(a) judicial de [COMPLETAR: NOMBRE DE LA PARTE], según consta de poder que cursa en autos, ante usted respetuosamente ocurro en oportunidad legal a fin de promover PRUEBA DE EXPERTICIA INFORMÁTICA, en los términos que se exponen a continuación:

I. FUNDAMENTOS DE DERECHO
La presente solicitud se fundamenta en el derecho constitucional a la defensa y al debido proceso consagrado en la Constitución de la República Bolivariana de Venezuela (G.O. N° 5.908 Ext., 19/02/2009), en las disposiciones sobre eficacia probatoria y equivalencia funcional de los mensajes de datos previstas en la Ley sobre Mensajes de Datos y Firmas Electrónicas (G.O. N° 37.148, 28/02/2001), así como en las reglas sobre promoción y evacuación de la prueba de experticia contenidas en el Código de Procedimiento Civil (G.O. N° 4.209 Ext., 18/09/1990) (verificar artículos específicos en Gaceta Oficial / portal del TSJ).

II. IDENTIFICACIÓN DEL SOPORTE Y OBJETO DE LA PERICIA
Se solicita que la experticia informática sea practicada sobre el dispositivo móvil descrito como: [COMPLETAR: MARCA, MODELO, COLOR, SERIAL / IMEI], asociado al número telefónico [COMPLETAR], contentivo de las conversaciones de la aplicación WhatsApp sostenidas con el contacto identificado como [COMPLETAR], comprendidas entre las fechas [COMPLETAR FECHA INICIAL] y [COMPLETAR FECHA FINAL].

III. PUNTOS CONCRETOS SOBRE LOS CUALES VERSARÁ EL DICTAMEN
A los fines de garantizar la objetividad, integridad y contradicción probatoria, se solicita que el(los) experto(s) designado(s) se pronuncie(n) sobre los siguientes particulares:
1. Verificar la existencia real en la base de datos local del equipo de los mensajes de texto, notas de voz y archivos multimedia vinculados a la conversación objeto de examen.
2. Extraer de manera forense la conversación íntegra con sus respectivos metadatos (fecha, hora, zona horaria, remitente, destinatario e identificadores técnicos disponibles).
3. Calcular y dejar constancia de la huella criptográfica (hash SHA-256) de la copia forense y de los archivos extraídos, a fin de acreditar su preservación e inalterabilidad.
4. Determinar, desde el punto de vista técnico, si existen indicios de manipulación, borrado selectivo, reenvío o edición artificial de los mensajes analizados.
5. Elaborar transcripción ordenada e inteligible de los mensajes y anexar copia digital resguardada en soporte electrónico para el expediente.

IV. DESIGNACIÓN DE EXPERTO Y PETITORIO
Por todo lo expuesto, respetuosamente solicito a este Tribunal:
PRIMERO: Admita la presente prueba de experticia informática por ser legal, pertinente y conducente a la demostración de los hechos controvertidos.
SEGUNDO: Fije la oportunidad procesal para el nombramiento y juramentación del(los) experto(s) en informática forense conforme al procedimiento del Código de Procedimiento Civil.
TERCERO: Ordene dejar constancia en acta del estado físico del equipo y del resguardo de la cadena de custodia durante la práctica pericial.

Es justicia que espero en [COMPLETAR: CIUDAD], a los [COMPLETAR: DÍA] días del mes de [COMPLETAR: MES] del año [COMPLETAR: AÑO].


______________________________________
[COMPLETAR: NOMBRE Y FIRMA DEL ABOGADO(A)]
INPREABOGADO N° [COMPLETAR]`,
              },
            ],
          },
        },
      ],
    },
  ];
}

export function createInitialWorkspaceState(includeDemos: boolean): WorkspaceState {
  return {
    conversations: includeDemos ? createDemoConversations() : [],
    customLegislation: [],
    disabledLegislationIds: [],
    preferences: {
      model: 'gemini-helium',
      anonymizeByDefault: true,
      strictWarningFooter: true,
      autoIncludeLegislation: true,
    },
  };
}
