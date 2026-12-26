import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ClipboardPaste,
  FileAudio,
  FileText,
  LogOut,
  Menu,
  Mic,
  MicOff,
  Paperclip,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AttachedDocument,
  Conversation,
  GeneratedDocument,
  UserProfile,
} from '../types/legal';
import { formatShortDate, formatTime } from '../utils/validation';
import { DocumentReviewCard } from './DocumentReviewCard';
import { GeneratedDocCard } from './GeneratedDocCard';
import { DocumentEditorModal } from './DocumentEditorModal';
import { PasteDocumentModal } from './PasteDocumentModal';

interface ConsultasViewProps {
  user: UserProfile;
  conversations: Conversation[];
  activeConversationId: string | null;
  anonymizeOnSend: boolean;
  isSending: boolean;
  onToggleAnonymize: (value: boolean) => void;
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  onDeleteConversation: (id: string) => void;
  onAttachDocument: (doc: AttachedDocument, triggerReview?: boolean) => void;
  onRemoveDocument: (docId: string) => void;
  onSendMessage: (text: string, mode?: 'chat' | 'review' | 'draft') => void;
  onSelectDocVersion: (messageId: string, versionNumber: number) => void;
  onSaveDocVersion: (messageId: string, docId: string, content: string, changeNote: string) => void;
  onDraftFromRecourse: (templateId?: string, recourseTitle?: string, reviewContext?: string) => void;
  onSwitchAccount: () => void;
  onNotify: (message: string, tone?: 'info' | 'error' | 'success') => void;
}

interface SpeechRecognitionInstance {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export function ConsultasView({
  user,
  conversations,
  activeConversationId,
  anonymizeOnSend,
  isSending,
  onToggleAnonymize,
  onSelectConversation,
  onNewConversation,
  onDeleteConversation,
  onAttachDocument,
  onRemoveDocument,
  onSendMessage,
  onSelectDocVersion,
  onSaveDocVersion,
  onDraftFromRecourse,
  onSwitchAccount,
  onNotify,
}: ConsultasViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [draftInput, setDraftInput] = useState('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [pasteModalOpen, setPasteModalOpen] = useState(false);
  const [expandedSources, setExpandedSources] = useState<Record<string, boolean>>({});
  const [editingTarget, setEditingTarget] = useState<{
    messageId: string;
    doc: GeneratedDocument;
  } | null>(null);
  const [isDictating, setIsDictating] = useState(false);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isTranscribingAudio, setIsTranscribingAudio] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const threadRef = useRef<HTMLDivElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const activeConversation =
    conversations.find((c) => c.id === activeConversationId) ?? conversations[0] ?? null;

  useEffect(() => {
    if (threadRef.current) {
      threadRef.current.scrollTop = 0;
    }
  }, [activeConversation?.id]);

  const filteredConversations = conversations.filter((c) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.title.toLowerCase().includes(q) ||
      c.areaLabel.toLowerCase().includes(q) ||
      c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  });

  function toggleSources(msgId: string) {
    setExpandedSources((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  }

  function handleFormSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = draftInput.trim();
    if (!trimmed || isSending) return;
    setDraftInput('');
    onSendMessage(trimmed, 'chat');
  }

  function handleVoiceDictation() {
    if (isDictating && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsDictating(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!Ctor) {
      onNotify(
        'El dictado directo del navegador no está disponible aquí. Puedes subir un archivo de audio para transcribirlo.',
        'info'
      );
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'es-VE';
      rec.continuous = false;
      rec.interimResults = false;

      rec.onresult = (event) => {
        const transcriptParts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const item = event.results[i];
          if (item && item[0]?.transcript) {
            transcriptParts.push(item[0].transcript);
          }
        }
        const phrase = transcriptParts.join(' ').trim();
        if (phrase) {
          setDraftInput((prev) => (prev ? `${prev.trim()} ${phrase}` : phrase));
          onNotify('Dictado incorporado al cuadro de consulta.', 'success');
        }
      };

      rec.onerror = () => {
        setIsDictating(false);
        onNotify('No se pudo capturar audio. Verifica el permiso de micrófono o sube un audio.', 'error');
      };

      rec.onend = () => {
        setIsDictating(false);
      };

      recognitionRef.current = rec;
      setIsDictating(true);
      rec.start();
    } catch {
      setIsDictating(false);
      onNotify('No se pudo iniciar el dictado de voz (es-VE).', 'error');
    }
  }

  async function handleFileUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    setIsUploadingFile(true);

    try {
      if (ext === 'txt' || ext === 'md') {
        const content = await file.text();
        if (!content.trim()) {
          onNotify('El archivo está vacío.', 'error');
          return;
        }
        onAttachDocument({
          id: `doc_${Date.now().toString(36)}`,
          name: file.name,
          type: ext === 'md' ? 'md' : 'txt',
          content: content.slice(0, 60000),
          sizeBytes: file.size,
          addedAt: new Date().toISOString(),
        });
        onNotify(`Documento "${file.name}" adjuntado.`, 'success');
      } else if (ext === 'pdf') {
        const base64 = await readFileAsBase64(file);
        const res = await fetch('/api/extract-pdf', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ fileName: file.name, data: base64 }),
        });
        const contentType = res.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) {
          onNotify(
            'La extracción automática de PDF requiere servidor backend. En modo estático sube .txt/.md o usa "Pegar sentencia".',
            'info'
          );
          return;
        }
        const data = (await res.json()) as { text?: string; error?: string };
        if (!res.ok || !data.text) {
          onNotify(
            data.error || 'No se pudo extraer texto del PDF. Usa "Pegar sentencia".',
            'error'
          );
          return;
        }
        onAttachDocument({
          id: `doc_${Date.now().toString(36)}`,
          name: file.name,
          type: 'pdf',
          content: data.text.slice(0, 60000),
          sizeBytes: file.size,
          addedAt: new Date().toISOString(),
        });
        onNotify(`Texto extraído de "${file.name}" y adjuntado.`, 'success');
      } else {
        onNotify('Formato no compatible. Sube archivos .txt, .md o .pdf, o usa "Pegar sentencia".', 'error');
      }
    } catch {
      onNotify('Ocurrió un error al leer el archivo.', 'error');
    } finally {
      setIsUploadingFile(false);
    }
  }

  async function handleAudioUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsTranscribingAudio(true);
    try {
      const base64 = await readFileAsBase64(file);
      const res = await fetch('/api/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ data: base64, mimeType: file.type || 'audio/webm' }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        onNotify(
          'La transcripción de audio requiere servidor backend. En modo estático usa el botón "Dictar" del navegador.',
          'info'
        );
        return;
      }
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        onNotify(data.error || 'No se pudo transcribir el audio.', 'error');
        return;
      }
      setDraftInput((prev) => (prev ? `${prev.trim()} ${data.text}` : data.text ?? ''));
      onNotify(`Audio "${file.name}" transcrito al cuadro de consulta.`, 'success');
    } catch {
      onNotify('Error al comunicarse con el servicio de transcripción.', 'error');
    } finally {
      setIsTranscribingAudio(false);
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#f6f7f8]">
      <div className="space-y-2.5 border-b border-[#e4e7ec] p-3.5">
        <div className="flex items-center justify-between gap-2 lg:hidden">
          <span className="font-serif text-[16px] text-[#141921]">Expedientes</span>
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Cerrar panel lateral"
            className="rounded p-1 text-[#525d6d] hover:bg-[#e4e7ec]/60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Buscador */}
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar consultas…"
            aria-label="Buscar consultas"
            className="w-full rounded-md border border-[#e4e7ec] bg-white py-1.5 pr-3 pl-8 text-[13px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
          />
        </div>

        <button
          type="button"
          onClick={() => {
            onNewConversation();
            setMobileSidebarOpen(false);
          }}
          className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#1b3a5c] px-3 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#152e4a]"
        >
          <Plus className="h-4 w-4" />
          Nueva consulta
        </button>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={handleVoiceDictation}
            className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-1.5 text-[12px] font-medium transition-colors ${
              isDictating
                ? 'border-[#fecdca] bg-[#fef3f2] text-[#b42318]'
                : 'border-[#e4e7ec] bg-white text-[#344054] hover:bg-[#eef0f3]'
            }`}
          >
            {isDictating ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            {isDictating ? 'Detener' : 'Dictar'}
          </button>
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            disabled={isTranscribingAudio}
            className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-[#e4e7ec] bg-white px-2 py-1.5 text-[12px] font-medium text-[#344054] transition-colors hover:bg-[#eef0f3] disabled:opacity-60"
          >
            <FileAudio className="h-3.5 w-3.5" />
            {isTranscribingAudio ? 'Transcrib…' : 'Audio'}
          </button>
        </div>
        <input
          ref={audioInputRef}
          type="file"
          accept="audio/*"
          className="hidden"
          onChange={handleAudioUpload}
        />
      </div>

      {/* Lista de expedientes/chats */}
      <div className="min-h-0 flex-1 overflow-y-auto px-2.5 py-2.5">
        <p className="mb-2 px-2 text-[11px] font-semibold tracking-[0.04em] text-[#667085]">
          Expedientes y consultas
        </p>

        {filteredConversations.length === 0 ? (
          <p className="px-2 py-4 text-[12.5px] text-[#667085]">
            {searchQuery
              ? 'Sin resultados para tu búsqueda.'
              : 'Inicia una nueva consulta o pega una sentencia para comenzar.'}
          </p>
        ) : (
          <ul className="space-y-1">
            {filteredConversations.map((conv) => {
              const active = activeConversation?.id === conv.id;
              return (
                <li key={conv.id} className="group relative">
                  <button
                    type="button"
                    onClick={() => {
                      onSelectConversation(conv.id);
                      setMobileSidebarOpen(false);
                    }}
                    className={`w-full rounded-md px-2.5 py-2 pr-8 text-left transition-colors ${
                      active
                        ? 'bg-white text-[#141921] ring-1 ring-[#e4e7ec]'
                        : 'text-[#344054] hover:bg-[#eceff2]'
                    }`}
                  >
                    <span className="block truncate text-[13px] font-medium">{conv.title}</span>
                    <span className="mt-0.5 block truncate text-[11.5px] text-[#667085]">
                      {conv.areaLabel} · {formatShortDate(conv.updatedAt)}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteConversation(conv.id)}
                    aria-label={`Eliminar consulta ${conv.title}`}
                    className="absolute top-2 right-1.5 rounded p-1 text-[#667085] opacity-0 transition-opacity hover:bg-[#fef3f2] hover:text-[#b42318] focus:opacity-100 group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Pie con usuario + Cambiar */}
      <div className="flex items-center justify-between gap-2 border-t border-[#e4e7ec] bg-white px-3.5 py-3">
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-[#141921]">{user.fullName}</p>
          <p className="truncate text-[11.5px] text-[#525d6d]">
            {user.inpre ? `${user.inpre} · ` : ''}
            {user.primaryArea}
          </p>
        </div>
        <button
          type="button"
          onClick={onSwitchAccount}
          className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#e4e7ec] bg-[#f6f7f8] px-2.5 py-1.5 text-[12px] font-medium text-[#344054] hover:bg-[#e4e7ec]/60 hover:text-[#141921]"
        >
          <LogOut className="h-3 w-3" />
          Cambiar
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-[calc(100vh-57px)] min-h-[540px] w-full overflow-hidden bg-white">
      {/* Barra lateral fija en escritorio */}
      <aside className="hidden w-[272px] shrink-0 border-r border-[#e4e7ec] lg:block">
        {sidebarContent}
      </aside>

      {/* Drawer móvil */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#132030]/40"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 h-full w-[280px] max-w-[85vw] border-r border-[#e4e7ec] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Área principal */}
      <div className="flex min-w-0 flex-1 flex-col bg-white">
        {/* Barra superior de Documentos adjuntos */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e4e7ec] bg-[#f6f7f8]/70 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Abrir lista de expedientes"
              className="shrink-0 rounded-md border border-[#e4e7ec] bg-white p-1.5 text-[#344054] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <span className="hidden shrink-0 text-[12px] font-semibold text-[#344054] sm:inline">
              Documentos adjuntos
            </span>

            <div className="hidden min-w-0 items-center gap-2 overflow-x-auto sm:flex">
              {activeConversation && activeConversation.attachedDocuments.length > 0 ? (
                activeConversation.attachedDocuments.map((doc) => (
                  <span
                    key={doc.id}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#e4e7ec] bg-white px-2.5 py-1 text-[12px] text-[#141921]"
                  >
                    <FileText className="h-3.5 w-3.5 text-[#1b3a5c]" />
                    <span className="max-w-[280px] truncate">{doc.name}</span>
                    <button
                      type="button"
                      onClick={() => onRemoveDocument(doc.id)}
                      aria-label={`Quitar ${doc.name}`}
                      className="text-[#667085] hover:text-[#b42318]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              ) : (
                <span className="truncate text-[12px] text-[#667085]">
                  Sin archivos en esta consulta
                </span>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.md,.pdf,application/pdf,text/plain,text/markdown"
              className="hidden"
              onChange={handleFileUpload}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploadingFile}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#e4e7ec] bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#141921] hover:bg-[#f2f4f7] disabled:opacity-60 sm:px-3"
            >
              <Paperclip className="h-3.5 w-3.5" />
              {isUploadingFile ? 'Extrayendo…' : 'Cargar archivo'}
            </button>
            <button
              type="button"
              onClick={() => setPasteModalOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border border-[#1b3a5c]/25 bg-white px-2.5 py-1.5 text-[12px] font-medium text-[#1b3a5c] hover:bg-[#1b3a5c]/5 sm:px-3"
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              Pegar sentencia
            </button>
          </div>

          {activeConversation && activeConversation.attachedDocuments.length > 0 && (
            <div className="flex w-full items-center gap-2 overflow-x-auto pt-0.5 sm:hidden">
              {activeConversation.attachedDocuments.map((doc) => (
                <span
                  key={doc.id}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded border border-[#e4e7ec] bg-white px-2.5 py-1 text-[12px] text-[#141921]"
                >
                  <FileText className="h-3.5 w-3.5 text-[#1b3a5c]" />
                  <span className="max-w-[200px] truncate">{doc.name}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveDocument(doc.id)}
                    aria-label={`Quitar ${doc.name}`}
                    className="text-[#667085] hover:text-[#b42318]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Hilo editorial */}
        <div ref={threadRef} className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-8">
          <div className="mx-auto max-w-[820px]">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <div className="py-12">
                <p className="text-[12px] font-semibold tracking-[0.04em] text-[#1b3a5c]">
                  Nueva consulta jurídica
                </p>
                <h2 className="mt-2 font-serif text-[28px] font-normal leading-tight text-[#141921]">
                  ¿Qué expediente o documento revisamos hoy?
                </h2>
                <p className="mt-3 max-w-xl text-[14.5px] leading-relaxed text-[#525d6d]">
                  Formula una consulta de derecho venezolano, adjunta un PDF o pega el texto de
                  una sentencia para detectar hallazgos potenciales y redactar el recurso
                  correspondiente.
                </p>

                <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPasteModalOpen(true)}
                    className="rounded-md border border-[#e4e7ec] bg-white p-4 text-left transition-colors hover:border-[#1b3a5c]/40 hover:bg-[#f6f7f8]"
                  >
                    <p className="text-[13.5px] font-semibold text-[#141921]">
                      Revisar una sentencia o contrato
                    </p>
                    <p className="mt-1 text-[12.5px] text-[#525d6d]">
                      Pega el texto o carga un archivo para obtener hallazgos por riesgo y recurso sugerido.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftInput(
                        'Analiza los requisitos de procedencia y lapsos para interponer una apelación civil en Venezuela según el CPC.'
                      )
                    }
                    className="rounded-md border border-[#e4e7ec] bg-white p-4 text-left transition-colors hover:border-[#1b3a5c]/40 hover:bg-[#f6f7f8]"
                  >
                    <p className="text-[13.5px] font-semibold text-[#141921]">
                      Consultar procedimiento o lapsos
                    </p>
                    <p className="mt-1 text-[12.5px] text-[#525d6d]">
                      Resuelve dudas con cita de Gaceta Oficial o indicación expresa de verificación.
                    </p>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-8">
                <header className="border-b border-[#e4e7ec] pb-4">
                  <h2 className="font-serif text-[23px] font-normal text-[#141921]">
                    {activeConversation.title}
                  </h2>
                  <p className="mt-1 text-[12.5px] text-[#525d6d]">
                    {activeConversation.areaLabel} · Actualizado{' '}
                    {formatShortDate(activeConversation.updatedAt)}
                  </p>
                </header>

                {activeConversation.messages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const hasMeta =
                    !isUser && ((msg.sources && msg.sources.length > 0) || Boolean(msg.criterion));
                  const sourcesOpen = Boolean(expandedSources[msg.id]);

                  return (
                    <article
                      key={msg.id}
                      className={isUser ? 'flex justify-end' : 'border-b border-[#e4e7ec] pb-7 last:border-b-0'}
                    >
                      {isUser ? (
                        <div className="max-w-[85%] rounded-md border border-[#e4e7ec] bg-[#f6f7f8] px-4 py-3 sm:max-w-[75%]">
                          <p className="whitespace-pre-wrap text-[14px] leading-relaxed text-[#141921]">
                            {msg.content}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center justify-end gap-2 text-[11px] text-[#667085] tabular-nums">
                            {msg.anonymizedCount && msg.anonymizedCount > 0 ? (
                              <span className="text-[#067647]">
                                {msg.anonymizedCount} dato{msg.anonymizedCount === 1 ? '' : 's'} anonimizado
                                {msg.anonymizedCount === 1 ? '' : 's'}
                              </span>
                            ) : null}
                            <span>{formatTime(msg.createdAt)}</span>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="mb-2 flex items-center justify-between gap-2 text-[12px] text-[#525d6d]">
                            <span className="font-semibold text-[#1b3a5c]">AsistenteCJ</span>
                            <span className="tabular-nums text-[#667085]">
                              {formatTime(msg.createdAt)}
                            </span>
                          </div>

                          <p
                            className={`whitespace-pre-wrap text-[14.5px] leading-[1.7] ${
                              msg.isError ? 'text-[#b42318]' : 'text-[#141921]'
                            }`}
                          >
                            {msg.content}
                          </p>

                          {/* Sección colapsable + Fuentes y criterio aplicado */}
                          {hasMeta && (
                            <div className="mt-4">
                              <button
                                type="button"
                                aria-expanded={sourcesOpen}
                                onClick={() => toggleSources(msg.id)}
                                className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#1b3a5c] hover:text-[#152e4a]"
                              >
                                {sourcesOpen ? (
                                  <ChevronDown className="h-3.5 w-3.5" />
                                ) : (
                                  <ChevronRight className="h-3.5 w-3.5" />
                                )}
                                + Fuentes y criterio aplicado
                              </button>

                              {sourcesOpen && (
                                <div className="mt-2.5 rounded-md border border-[#e4e7ec] bg-[#f6f7f8] p-4 text-[13px]">
                                  {msg.criterion && (
                                    <div className="mb-3">
                                      <p className="font-semibold text-[#141921]">Criterio aplicado</p>
                                      <p className="mt-0.5 leading-relaxed text-[#344054]">
                                        {msg.criterion}
                                      </p>
                                    </div>
                                  )}
                                  {msg.sources && msg.sources.length > 0 && (
                                    <div>
                                      <p className="font-semibold text-[#141921]">
                                        Fuentes y referencias normativas
                                      </p>
                                      <ul className="mt-1 list-disc space-y-1 pl-5 text-[#344054]">
                                        {msg.sources.map((src, i) => (
                                          <li key={i}>{src}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Bloque REVISIÓN DE DOCUMENTO */}
                          {msg.review && (
                            <DocumentReviewCard
                              review={msg.review}
                              onDraftRecourse={onDraftFromRecourse}
                            />
                          )}

                          {/* Tarjeta DOCUMENTO GENERADO */}
                          {msg.generatedDocument && (
                            <GeneratedDocCard
                              document={msg.generatedDocument}
                              onSelectVersion={(ver) => onSelectDocVersion(msg.id, ver)}
                              onOpenEditor={() =>
                                setEditingTarget({
                                  messageId: msg.id,
                                  doc: msg.generatedDocument!,
                                })
                              }
                              onNotify={onNotify}
                            />
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}

                {isSending && (
                  <div className="rounded-md border border-[#e4e7ec] bg-[#f6f7f8] px-4 py-3 text-[13.5px] text-[#525d6d]">
                    Analizando consulta y verificando referencias jurídicas…
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Compositor inferior */}
        <form
          onSubmit={handleFormSubmit}
          className="border-t border-[#e4e7ec] bg-white px-4 py-3 sm:px-6"
        >
          <div className="mx-auto max-w-[820px]">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 text-[12.5px] text-[#344054]">
                <input
                  type="checkbox"
                  checked={anonymizeOnSend}
                  onChange={(e) => onToggleAnonymize(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-[#d0d5dd] accent-[#1b3a5c]"
                />
                <ShieldCheck className="h-3.5 w-3.5 text-[#1b3a5c]" />
                Ocultar C.I./RIF al enviar
              </label>

              {activeConversation && activeConversation.attachedDocuments.length > 0 && (
                <button
                  type="button"
                  disabled={isSending}
                  onClick={() =>
                    onSendMessage(
                      'Revisa exhaustivamente los documentos adjuntos e identifica hallazgos potenciales por nivel de riesgo (alto, medio, bajo), conclusión ejecutiva y recurso sugerido.',
                      'review'
                    )
                  }
                  className="text-[12px] font-medium text-[#1b3a5c] underline decoration-[#1b3a5c]/30 underline-offset-4 hover:decoration-[#1b3a5c] disabled:opacity-50"
                >
                  Revisar documento adjunto
                </button>
              )}
            </div>

            <div className="flex items-end gap-2">
              <textarea
                rows={2}
                value={draftInput}
                onChange={(e) => setDraftInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleFormSubmit(e);
                  }
                }}
                placeholder="Escribe tu consulta, solicita revisión de una sentencia o pide redactar un escrito…"
                aria-label="Consulta jurídica"
                className="min-h-[48px] flex-1 resize-none rounded-md border border-[#e4e7ec] bg-white px-3.5 py-2.5 text-[14px] text-[#141921] placeholder:text-[#98a2b3] focus:border-[#1b3a5c] focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSending || !draftInput.trim()}
                className="inline-flex h-[48px] shrink-0 items-center justify-center gap-1.5 rounded-md bg-[#1b3a5c] px-4 text-[13.5px] font-medium text-white transition-colors hover:bg-[#152e4a] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Enviar</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Modales */}
      <PasteDocumentModal
        open={pasteModalOpen}
        onClose={() => setPasteModalOpen(false)}
        onAttach={(name, content, triggerReview) => {
          onAttachDocument(
            {
              id: `doc_${Date.now().toString(36)}`,
              name,
              type: 'paste',
              content,
              sizeBytes: content.length,
              addedAt: new Date().toISOString(),
            },
            triggerReview
          );
        }}
      />

      <DocumentEditorModal
        document={editingTarget?.doc ?? null}
        onClose={() => setEditingTarget(null)}
        onSaveVersion={(docId, content, changeNote) => {
          if (editingTarget) {
            onSaveDocVersion(editingTarget.messageId, docId, content, changeNote);
          }
        }}
      />
    </div>
  );
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}
