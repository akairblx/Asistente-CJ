import { useEffect, useState, type FormEvent } from 'react';
import { ArrowRight } from 'lucide-react';
import { LEGAL_TEMPLATES } from '../data/templates';
import type { LegalTemplate } from '../types/legal';

interface EscritosViewProps {
  preselectedTemplateId?: string | null;
  prefillContext?: string;
  onClearPreselection: () => void;
  onGenerateDraft: (params: {
    template: LegalTemplate;
    regimeLabel?: string;
    prompt: string;
  }) => void;
}

export function EscritosView({
  preselectedTemplateId,
  prefillContext,
  onClearPreselection,
  onGenerateDraft,
}: EscritosViewProps) {
  const [selectedId, setSelectedId] = useState<string>(LEGAL_TEMPLATES[0].id);
  const [selectedRegimeId, setSelectedRegimeId] = useState<string>(
    LEGAL_TEMPLATES[0].regimes?.[0]?.id ?? ''
  );
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});

  const selectedTemplate =
    LEGAL_TEMPLATES.find((t) => t.id === selectedId) ?? LEGAL_TEMPLATES[0];

  const activeRegime = selectedTemplate.regimes?.find((r) => r.id === selectedRegimeId);

  useEffect(() => {
    if (preselectedTemplateId) {
      const target = LEGAL_TEMPLATES.find((t) => t.id === preselectedTemplateId);
      if (target) {
        setSelectedId(target.id);
        setSelectedRegimeId(target.regimes?.[0]?.id ?? '');
        const defaults: Record<string, string> = {};
        for (const f of target.fields) {
          defaults[f.key] = f.defaultValue ?? '';
        }
        if (prefillContext && target.fields.length > 0) {
          const lastField = target.fields[target.fields.length - 1];
          defaults[lastField.key] = defaults[lastField.key]
            ? `${defaults[lastField.key]}\n\n${prefillContext}`
            : prefillContext;
        }
        setFieldValues(defaults);
        onClearPreselection();
      }
    }
  }, [preselectedTemplateId, prefillContext, onClearPreselection]);

  function handleSelectTemplate(tpl: LegalTemplate) {
    setSelectedId(tpl.id);
    setSelectedRegimeId(tpl.regimes?.[0]?.id ?? '');
    const defaults: Record<string, string> = {};
    for (const f of tpl.fields) {
      defaults[f.key] = f.defaultValue ?? '';
    }
    setFieldValues(defaults);
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();

    const details = selectedTemplate.fields
      .map((f) => `- ${f.label}: ${(fieldValues[f.key] ?? '').trim() || '[COMPLETAR]'}`)
      .join('\n');

    const regimePart = activeRegime
      ? `\nRÉGIMEN SELECCIONADO: ${activeRegime.label}\nFUNDAMENTO: ${activeRegime.legalBasis}\nPAUTA: ${activeRegime.instructionHint}`
      : `\nFUNDAMENTO DE REFERENCIA: ${selectedTemplate.legalBasis}`;

    const prompt = `Redacta un escrito jurídico venezolano completo utilizando la plantilla "${selectedTemplate.title}".${regimePart}\n\nDATOS SUMINISTRADOS:\n${details}\n\nDevuelve un borrador formal estructurado con campos [COMPLETAR] para los datos personales faltantes, fundamentos verificables y nota de revisión por abogado colegiado.`;

    onGenerateDraft({
      template: selectedTemplate,
      regimeLabel: activeRegime?.label,
      prompt,
    });
  }

  return (
    <div className="min-h-[calc(100vh-57px)] bg-white">
      <div className="mx-auto max-w-[1220px] px-4 py-8 sm:px-8">
        <div className="border-b border-[#e4e7ec] pb-6">
          <p className="text-[12px] font-semibold tracking-[0.04em] text-[#1b3a5c]">
            10 plantillas guiadas
          </p>
          <h2 className="mt-1 font-serif text-[28px] font-normal text-[#141921]">
            Redacción de escritos forenses
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[#525d6d]">
            Selecciona una plantilla, completa los datos esenciales y envía la solicitud a
            Consultas para obtener un borrador estructurado con control de versiones y exportación.
          </p>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Lista de 10 plantillas */}
          <div className="lg:col-span-5">
            <div className="divide-y divide-[#e4e7ec] rounded-md border border-[#e4e7ec]">
              {LEGAL_TEMPLATES.map((tpl, idx) => {
                const active = tpl.id === selectedTemplate.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => handleSelectTemplate(tpl)}
                    className={`block w-full px-4 py-3.5 text-left transition-colors ${
                      active ? 'bg-[#f6f7f8]' : 'bg-white hover:bg-[#f6f7f8]/60'
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={`text-[14px] font-semibold ${
                          active ? 'text-[#1b3a5c]' : 'text-[#141921]'
                        }`}
                      >
                        {String(idx + 1).padStart(2, '0')}. {tpl.title}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[12px] text-[#525d6d]">{tpl.category}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Formulario guiado */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="rounded-md border border-[#e4e7ec] bg-white p-6"
            >
              <p className="text-[12px] text-[#525d6d]">{selectedTemplate.category}</p>
              <h3 className="mt-1 font-serif text-[23px] font-normal text-[#141921]">
                {selectedTemplate.title}
              </h3>
              <p className="mt-2 text-[14px] leading-relaxed text-[#344054]">
                {selectedTemplate.summary}
              </p>

              {/* Selector de régimen (ej. CPC o COPP en Experticia WhatsApp) */}
              {selectedTemplate.regimes && selectedTemplate.regimes.length > 0 && (
                <div className="mt-5 border-y border-[#e4e7ec] py-4">
                  <p className="mb-2.5 text-[12.5px] font-semibold text-[#141921]">
                    Régimen procesal aplicable
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {selectedTemplate.regimes.map((regime) => {
                      const active = regime.id === selectedRegimeId;
                      return (
                        <button
                          key={regime.id}
                          type="button"
                          onClick={() => setSelectedRegimeId(regime.id)}
                          className={`rounded-md border px-3.5 py-3 text-left transition-colors ${
                            active
                              ? 'border-[#1b3a5c] bg-[#f6f7f8]'
                              : 'border-[#e4e7ec] bg-white hover:bg-[#f6f7f8]/60'
                          }`}
                        >
                          <span className="block text-[13px] font-semibold text-[#141921]">
                            {regime.label}
                          </span>
                          <span className="mt-1 block text-[12px] leading-snug text-[#525d6d]">
                            {regime.description}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <p className="mt-4 text-[12.5px] text-[#525d6d]">
                <span className="font-semibold text-[#141921]">Base normativa: </span>
                {activeRegime ? activeRegime.legalBasis : selectedTemplate.legalBasis}
              </p>

              {/* Campos */}
              <div className="mt-5 space-y-4">
                {selectedTemplate.fields.map((field) => {
                  const id = `tpl-${selectedTemplate.id}-${field.key}`;
                  const value = fieldValues[field.key] ?? '';
                  return (
                    <div key={field.key}>
                      <label
                        htmlFor={id}
                        className="mb-1.5 block text-[13px] font-medium text-[#141921]"
                      >
                        {field.label}
                        {field.required ? (
                          <span className="ml-1 text-[#b42318]">*</span>
                        ) : (
                          <span className="ml-1 font-normal text-[#667085]">(opcional)</span>
                        )}
                      </label>
                      {field.multiline ? (
                        <textarea
                          id={id}
                          rows={3}
                          required={field.required}
                          value={value}
                          onChange={(e) =>
                            setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          placeholder={field.placeholder}
                          className="w-full resize-y rounded-md border border-[#e4e7ec] px-3.5 py-2 text-[14px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
                        />
                      ) : (
                        <input
                          id={id}
                          type="text"
                          required={field.required}
                          value={value}
                          onChange={(e) =>
                            setFieldValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          placeholder={field.placeholder}
                          className="w-full rounded-md border border-[#e4e7ec] px-3.5 py-2 text-[14px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
                        />
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#e4e7ec] pt-5">
                <p className="text-[12px] text-[#667085]">
                  Se creará un borrador editable en Consultas (Versión 1).
                </p>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-md bg-[#1b3a5c] px-4 py-2.5 text-[13.5px] font-medium text-white transition-colors hover:bg-[#152e4a]"
                >
                  Generar borrador en Consultas
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
