import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Download, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import type { BackupPayload, EnginePreferences, UserProfile, WorkspaceState } from '../types/legal';
import { downloadJsonFile } from '../utils/exportDoc';
import { isValidBackupPayload } from '../utils/validation';

interface MotorIAViewProps {
  user: UserProfile;
  workspace: WorkspaceState;
  onUpdatePreferences: (patch: Partial<EnginePreferences>) => void;
  onRestoreBackup: (payload: BackupPayload) => void;
  onResetDemos: () => void;
  onNotify: (message: string, tone?: 'info' | 'error' | 'success') => void;
}

export function MotorIAView({
  user,
  workspace,
  onUpdatePreferences,
  onRestoreBackup,
  onResetDemos,
  onNotify,
}: MotorIAViewProps) {
  const [serverStatus, setServerStatus] = useState<'checking' | 'connected' | 'missing-key' | 'static'>('checking');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          if (active) setServerStatus('static');
          return;
        }
        const data = (await res.json()) as { geminiConfigured?: boolean };
        if (active) setServerStatus(data.geminiConfigured ? 'connected' : 'missing-key');
      })
      .catch(() => {
        if (active) setServerStatus('static');
      });
    return () => {
      active = false;
    };
  }, []);

  function handleExportBackup() {
    const payload: BackupPayload = {
      app: 'AsistenteCJ',
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: user,
      workspace,
    };
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`respaldo_asistentecj_${dateStamp}.json`, payload);
    onNotify('Respaldo JSON descargado correctamente.', 'success');
  }

  async function handleImportBackup(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const raw = await file.text();
      const parsed = JSON.parse(raw);
      if (!isValidBackupPayload(parsed)) {
        onNotify('El archivo JSON no corresponde a un respaldo válido de AsistenteCJ.', 'error');
        return;
      }
      onRestoreBackup(parsed);
      onNotify('Respaldo restaurado en tu perfil actual.', 'success');
    } catch {
      onNotify('No se pudo leer el archivo JSON de respaldo.', 'error');
    }
  }

  return (
    <div className="min-h-[calc(100vh-57px)] bg-white">
      <div className="mx-auto max-w-[920px] px-4 py-8 sm:px-8">
        <div className="border-b border-[#e4e7ec] pb-6">
          <p className="text-[12px] font-semibold tracking-[0.04em] text-[#1b3a5c]">
            Configuración y respaldo
          </p>
          <h2 className="mt-1 font-serif text-[28px] font-normal text-[#141921]">
            Motor IA y archivo del perfil
          </h2>
          <p className="mt-1.5 max-w-2xl text-[14px] leading-relaxed text-[#525d6d]">
            El procesamiento jurídico con Gemini se ejecuta de forma segura desde el servidor de la
            aplicación. Aquí puedes ajustar tus preferencias de redacción y respaldar tus datos en
            formato JSON.
          </p>
        </div>

        <div className="mt-7 space-y-6">
          {/* Preferencias del motor */}
          <section className="rounded-md border border-[#e4e7ec] bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#e4e7ec] pb-4">
              <div>
                <h3 className="font-serif text-[19px] font-normal text-[#141921]">
                  Servicio de análisis jurídico
                </h3>
                <p className="mt-1 text-[13.5px] text-[#525d6d]">
                  Integración segura mediante servidor con reglas estrictas de derecho venezolano.
                </p>
              </div>
              <span className="text-[12.5px] font-medium text-[#344054]">
                {serverStatus === 'checking'
                  ? 'Verificando entorno…'
                  : serverStatus === 'connected'
                    ? 'Conectado con Gemini'
                    : serverStatus === 'missing-key'
                      ? 'Pendiente de clave en servidor'
                      : 'Modo estático (sin servidor IA)'}
              </span>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="engine-model"
                  className="mb-1.5 block text-[13px] font-medium text-[#141921]"
                >
                  Perfil de respuesta
                </label>
                <select
                  id="engine-model"
                  value={workspace.preferences.model}
                  onChange={(e) =>
                    onUpdatePreferences({
                      model: e.target.value as EnginePreferences['model'],
                    })
                  }
                  className="w-full max-w-md rounded-md border border-[#e4e7ec] bg-white px-3.5 py-2 text-[14px] text-[#141921] focus:border-[#1b3a5c] focus:outline-none"
                >
                  <option value="gemini-helium">
                    Estándar — Análisis jurídico equilibrado (gemini-helium)
                  </option>
                  <option value="gemini-3.5-flash-lite">
                    Rápido — Consultas breves y verificación ágil (gemini-3.5-flash-lite)
                  </option>
                </select>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 pt-1 text-[13.5px] text-[#344054]">
                <input
                  type="checkbox"
                  checked={workspace.preferences.anonymizeByDefault}
                  onChange={(e) =>
                    onUpdatePreferences({ anonymizeByDefault: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-[#d0d5dd] accent-[#1b3a5c]"
                />
                <span>
                  <span className="block font-medium text-[#141921]">
                    Activar «Ocultar C.I./RIF al enviar» por defecto
                  </span>
                  <span className="block text-[12.5px] text-[#525d6d]">
                    Anonimiza cédulas venezolanas, RIF, teléfonos y correos electrónicos antes de
                    enviar cualquier consulta.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 text-[13.5px] text-[#344054]">
                <input
                  type="checkbox"
                  checked={workspace.preferences.autoIncludeLegislation}
                  onChange={(e) =>
                    onUpdatePreferences({ autoIncludeLegislation: e.target.checked })
                  }
                  className="mt-0.5 h-4 w-4 rounded border-[#d0d5dd] accent-[#1b3a5c]"
                />
                <span>
                  <span className="block font-medium text-[#141921]">
                    Incluir automáticamente biblioteca RAG y Gacetas importadas
                  </span>
                  <span className="block text-[12.5px] text-[#525d6d]">
                    Prioriza tus leyes importadas y referencias verificadas al responder consultas y
                    redactar escritos.
                  </span>
                </span>
              </label>
            </div>
          </section>

          {/* Reglas jurídicas activas */}
          <section className="rounded-md border border-[#e4e7ec] bg-[#f6f7f8] p-6">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#1b3a5c]" />
              <h3 className="font-serif text-[18px] font-normal text-[#141921]">
                Salvaguardas jurídicas activas
              </h3>
            </div>
            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-[13.5px] leading-relaxed text-[#344054]">
              <li>
                Prohibición de inventar artículos, números de Gaceta Oficial o sentencias del TSJ.
              </li>
              <li>
                Cuando falta certeza normativa o jurisprudencial, el sistema indica expresamente
                «verificar en Gaceta Oficial / portal del TSJ».
              </li>
              <li>
                Todos los hallazgos y borradores se entregan como referencia potencial sujeta a
                revisión y firma de un abogado colegiado (INPREABOGADO).
              </li>
            </ul>
          </section>

          {/* Respaldo / Restauración JSON */}
          <section className="rounded-md border border-[#e4e7ec] bg-white p-6">
            <h3 className="font-serif text-[19px] font-normal text-[#141921]">
              Respaldo y restauración del perfil
            </h3>
            <p className="mt-1 text-[13.5px] text-[#525d6d]">
              Perfil actual: <strong className="text-[#141921]">{user.fullName}</strong> ·{' '}
              <span className="tabular-nums">{workspace.conversations.length}</span> consultas ·{' '}
              <span className="tabular-nums">{workspace.customLegislation.length}</span> textos
              legales importados.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex items-center gap-2 rounded-md bg-[#1b3a5c] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#152e4a]"
              >
                <Download className="h-4 w-4" />
                Exportar respaldo JSON
              </button>

              <input
                ref={importInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={handleImportBackup}
              />
              <button
                type="button"
                onClick={() => importInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-md border border-[#e4e7ec] bg-white px-4 py-2 text-[13px] font-medium text-[#141921] hover:bg-[#f6f7f8]"
              >
                <Upload className="h-4 w-4" />
                Restaurar desde JSON
              </button>

              <button
                type="button"
                onClick={onResetDemos}
                className="inline-flex items-center gap-2 rounded-md border border-[#e4e7ec] bg-white px-4 py-2 text-[13px] font-medium text-[#525d6d] hover:bg-[#f6f7f8] hover:text-[#141921]"
              >
                <RotateCcw className="h-4 w-4" />
                Restablecer consultas demo
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
