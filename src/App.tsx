import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, reload, sendEmailVerification, signOut } from 'firebase/auth';
import { LogOut } from 'lucide-react';
import { auth } from './firebase';
import {
  deleteCloudConversation,
  deleteCloudLegislation,
  ensureCloudUserProfile,
  updateCloudUserSettings,
  upsertCloudConversation,
  upsertCloudLegislation,
} from './services/firestoreSync';
import { createDemoConversations, createInitialWorkspaceState } from './data/demoData';
import { INITIAL_LEGISLATION } from './data/legislation';
import type {
  AttachedDocument,
  BackupPayload,
  ChatMessage,
  Conversation,
  DocumentReview,
  EnginePreferences,
  GeneratedDocument,
  LegalTemplate,
  LegislationItem,
  UserProfile,
  WorkspaceState,
  WorkspaceTab,
} from './types/legal';
import { anonymizeSensitiveData } from './utils/anonymizer';
import {
  clearSession,
  loadPersistedSession,
  loadUserWorkspace,
  saveSession,
  saveUserWorkspace,
} from './utils/storage';
import { selectRelevantLegislation } from './utils/validation';
import { AuthScreen } from './components/AuthScreen';
import { ConsultasView } from './components/ConsultasView';
import { EscritosView } from './components/EscritosView';
import { LegislacionView } from './components/LegislacionView';
import { Monogram } from './components/Monogram';
import { MotorIAView } from './components/MotorIAView';
import { Toast, type ToastMessage } from './components/Toast';

const NAV_TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'consultas', label: 'Consultas' },
  { id: 'legislacion', label: 'Legislación' },
  { id: 'escritos', label: 'Escritos' },
  { id: 'motor', label: 'Motor IA' },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(() => loadPersistedSession());
  const [authReady, setAuthReady] = useState(false);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('consultas');
  const [workspace, setWorkspace] = useState<WorkspaceState>(() =>
    createInitialWorkspaceState(true)
  );
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [anonymizeOnSend, setAnonymizeOnSend] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const syncedConvIdsRef = useRef<Set<string>>(new Set());
  const syncedLegIdsRef = useRef<Set<string>>(new Set());
  const cloudHydratedRef = useRef(false);

  // Cross-tab handoff from DocumentReviewCard -> EscritosView
  const [preselectedTemplateId, setPreselectedTemplateId] = useState<string | null>(null);
  const [prefillContext, setPrefillContext] = useState<string>('');

  const notify = useCallback((text: string, tone: 'info' | 'error' | 'success' = 'info') => {
    const id = String(Date.now());
    setToast({ id, text, tone });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3800);
  }, []);

  // Auth readiness gate for Firebase Authentication
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      if (fbUser) {
        const resolvedEmail =
          fbUser.email || fbUser.providerData.find((p) => p?.email)?.email || '';
        const nextProfile: UserProfile = {
          id: fbUser.uid,
          fullName: fbUser.displayName || resolvedEmail.split('@')[0] || 'Abogado(a)',
          email: resolvedEmail,
          primaryArea: 'Civil y Procesal Civil',
          createdAt: new Date().toISOString(),
          isCloud: true,
          emailVerified: fbUser.emailVerified,
        };
        setUser((prev) => {
          if (prev && prev.id === fbUser.uid && prev.isCloud) {
            return {
              ...prev,
              email: resolvedEmail || prev.email,
              emailVerified: fbUser.emailVerified,
            };
          }
          return nextProfile;
        });
      } else {
        // Clear any stale cloud session cached in localStorage if Firebase has no active user
        setUser((prev) => {
          if (prev?.isCloud) {
            clearSession();
            return null;
          }
          return prev;
        });
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  const refreshEmailVerification = useCallback(
    async (manual = false) => {
      const current = auth.currentUser;
      if (!current) return;
      try {
        await reload(current);
        const refreshed = auth.currentUser;
        if (!refreshed) return;
        const resolvedEmail =
          refreshed.email || refreshed.providerData.find((p) => p?.email)?.email || '';
        if (refreshed.emailVerified) {
          await refreshed.getIdToken(true);
          setUser((prev) =>
            prev && prev.id === refreshed.uid
              ? { ...prev, email: resolvedEmail || prev.email, emailVerified: true }
              : prev
          );
          if (manual) {
            notify('Correo verificado. Sincronización en la nube activada.', 'success');
          }
        } else if (manual) {
          notify('Tu correo aún no aparece verificado. Abre el enlace recibido e inténtalo de nuevo.', 'info');
        }
      } catch {
        if (manual) {
          notify('No se pudo verificar el estado del correo en este momento.', 'error');
        }
      }
    },
    [notify]
  );

  // Automatically re-check verification status when returning to the app tab
  useEffect(() => {
    if (!user?.isCloud || user.emailVerified) return;
    void refreshEmailVerification(false);
    const onFocus = () => {
      void refreshEmailVerification(false);
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [user?.isCloud, user?.emailVerified, refreshEmailVerification]);

  // Load isolated workspace (Firestore for verified cloud accounts, localStorage fallback otherwise)
  useEffect(() => {
    if (!user) {
      cloudHydratedRef.current = false;
      syncedConvIdsRef.current.clear();
      syncedLegIdsRef.current.clear();
      return;
    }

    if (user.isCloud && user.emailVerified) {
      let active = true;
      setCloudLoading(true);
      cloudHydratedRef.current = false;
      ensureCloudUserProfile({
        uid: user.id,
        fullName: user.fullName,
        email: user.email,
        inpre: user.inpre,
        primaryArea: user.primaryArea,
      })
        .then(({ profile, workspace: cloudWorkspace }) => {
          if (!active) return;
          setUser((prev) =>
            prev && prev.id === profile.id
              ? { ...prev, ...profile, isCloud: true, emailVerified: true }
              : prev
          );
          setWorkspace(cloudWorkspace);
          setActiveConversationId(cloudWorkspace.conversations[0]?.id ?? null);
          setAnonymizeOnSend(cloudWorkspace.preferences.anonymizeByDefault);
          syncedConvIdsRef.current = new Set(cloudWorkspace.conversations.map((c) => c.id));
          syncedLegIdsRef.current = new Set(cloudWorkspace.customLegislation.map((l) => l.id));
          cloudHydratedRef.current = true;
        })
        .catch(() => {
          if (!active) return;
          const saved = loadUserWorkspace(user.id);
          const nextState = saved ?? createInitialWorkspaceState(true);
          setWorkspace(nextState);
          setActiveConversationId(nextState.conversations[0]?.id ?? null);
          setAnonymizeOnSend(nextState.preferences.anonymizeByDefault);
          notify('No se pudo sincronizar con Firestore; usando copia local temporal.', 'error');
        })
        .finally(() => {
          if (active) setCloudLoading(false);
        });
      return () => {
        active = false;
      };
    }

    const saved = loadUserWorkspace(user.id);
    const nextState = saved ?? createInitialWorkspaceState(true);
    setWorkspace(nextState);
    setActiveConversationId(nextState.conversations[0]?.id ?? null);
    setAnonymizeOnSend(nextState.preferences.anonymizeByDefault);
  }, [user?.id, user?.isCloud, user?.emailVerified, notify]);

  // Persist workspace locally as cache/offline backup for all users
  useEffect(() => {
    if (!user) return;
    saveUserWorkspace(user.id, workspace);
  }, [user, workspace]);

  // Action-triggered cloud sync helpers (bounded, never on keystrokes)
  const syncConversationToCloud = useCallback(
    (conv: Conversation, isNew = false) => {
      if (!user?.isCloud || !user.emailVerified || !cloudHydratedRef.current) return;
      void upsertCloudConversation(user.id, conv, isNew)
        .then(() => {
          syncedConvIdsRef.current.add(conv.id);
        })
        .catch(() => {
          notify('No se pudo guardar el cambio en la nube.', 'error');
        });
    },
    [user, notify]
  );

  const combinedLegislation: LegislationItem[] = useMemo(() => {
    const disabledSet = new Set(workspace.disabledLegislationIds);
    const base = INITIAL_LEGISLATION.map((item) => ({
      ...item,
      includeInRag: !disabledSet.has(item.id),
    }));
    const custom = workspace.customLegislation.map((item) => ({
      ...item,
      includeInRag: !disabledSet.has(item.id),
    }));
    return [...custom, ...base];
  }, [workspace.customLegislation, workspace.disabledLegislationIds]);

  function handleAuthenticated(profile: UserProfile, remember: boolean) {
    saveSession(profile, remember);
    setUser(profile);
    setActiveTab('consultas');
    notify(
      profile.isDemo
        ? 'Sesión de demostración iniciada con 2 expedientes de ejemplo.'
        : profile.isCloud
          ? `Conectado con Firebase como ${profile.fullName}.`
          : `Bienvenido(a), ${profile.fullName}.`,
      'success'
    );
  }

  function handleSwitchAccount() {
    if (user?.isCloud) {
      void signOut(auth);
    }
    clearSession();
    setUser(null);
    setActiveTab('consultas');
  }

  function createEmptyConversation(title = 'Nueva consulta jurídica', areaLabel?: string): Conversation {
    return {
      id: `conv_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      title,
      areaLabel: areaLabel || user?.primaryArea || 'Derecho General',
      updatedAt: new Date().toISOString(),
      attachedDocuments: [],
      messages: [],
    };
  }

  function handleNewConversation() {
    const conv = createEmptyConversation();
    setWorkspace((prev) => ({
      ...prev,
      conversations: [conv, ...prev.conversations],
    }));
    setActiveConversationId(conv.id);
    setActiveTab('consultas');
    syncConversationToCloud(conv, true);
  }

  function handleDeleteConversation(id: string) {
    setWorkspace((prev) => {
      const remaining = prev.conversations.filter((c) => c.id !== id);
      if (activeConversationId === id) {
        setActiveConversationId(remaining[0]?.id ?? null);
      }
      return {
        ...prev,
        conversations: remaining,
      };
    });
    if (user?.isCloud && user.emailVerified && cloudHydratedRef.current) {
      void deleteCloudConversation(user.id, id).catch(() => {
        notify('No se pudo eliminar la consulta en la nube.', 'error');
      });
    }
    notify('Consulta eliminada.', 'info');
  }

  function handleAttachDocument(doc: AttachedDocument, triggerReview = false) {
    let targetId = activeConversationId;
    let baseConv: Conversation | undefined = workspace.conversations.find((c) => c.id === targetId);

    if (!baseConv) {
      baseConv = createEmptyConversation(`Revisión — ${doc.name}`);
      targetId = baseConv.id;
      const created = { ...baseConv, attachedDocuments: [doc] };
      setWorkspace((prev) => ({
        ...prev,
        conversations: [created, ...prev.conversations],
      }));
      setActiveConversationId(created.id);
    } else {
      const cid = baseConv.id;
      setWorkspace((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === cid
            ? {
                ...c,
                attachedDocuments: [...c.attachedDocuments, doc],
                updatedAt: new Date().toISOString(),
              }
            : c
        ),
      }));
    }

    if (triggerReview && targetId) {
      void sendMessageInternal({
        conversationId: targetId,
        rawText: `Revisa exhaustivamente el documento adjunto "${doc.name}" e identifica hallazgos potenciales por nivel de riesgo (alto, medio, bajo), conclusión ejecutiva y recurso sugerido.`,
        mode: 'review',
        extraDocs: [doc],
      });
    } else {
      notify(`"${doc.name}" adjuntado a la consulta.`, 'success');
    }
  }

  function handleRemoveDocument(docId: string) {
    if (!activeConversationId) return;
    setWorkspace((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === activeConversationId
          ? {
              ...c,
              attachedDocuments: c.attachedDocuments.filter((d) => d.id !== docId),
            }
          : c
      ),
    }));
  }

  async function sendMessageInternal(params: {
    conversationId?: string | null;
    rawText: string;
    mode: 'chat' | 'review' | 'draft';
    titleHint?: string;
    extraDocs?: AttachedDocument[];
  }) {
    if (!user || isSending) return;

    const anonResult = anonymizeOnSend
      ? anonymizeSensitiveData(params.rawText)
      : { text: params.rawText, replacementsCount: 0, summary: { cedulas: 0, rifs: 0, phones: 0, emails: 0 } };

    let targetId = params.conversationId ?? activeConversationId;
    let currentConv = workspace.conversations.find((c) => c.id === targetId);

    const userMsg: ChatMessage = {
      id: `msg_u_${Date.now().toString(36)}`,
      role: 'user',
      content: anonResult.text,
      createdAt: new Date().toISOString(),
      anonymizedCount: anonResult.replacementsCount,
    };

    if (!currentConv) {
      const generatedTitle =
        params.titleHint ||
        (params.rawText.length > 52 ? `${params.rawText.slice(0, 52).trim()}…` : params.rawText);
      const newConv: Conversation = {
        id: `conv_${Date.now().toString(36)}`,
        title: generatedTitle,
        areaLabel: user.primaryArea || 'Derecho General',
        updatedAt: new Date().toISOString(),
        attachedDocuments: params.extraDocs ?? [],
        messages: [userMsg],
      };
      targetId = newConv.id;
      currentConv = newConv;
      setWorkspace((prev) => ({
        ...prev,
        conversations: [newConv, ...prev.conversations],
      }));
      setActiveConversationId(newConv.id);
    } else {
      const cid = currentConv.id;
      const shouldRename = currentConv.messages.length === 0;
      const nextTitle =
        shouldRename && params.titleHint
          ? params.titleHint
          : shouldRename
            ? params.rawText.length > 52
              ? `${params.rawText.slice(0, 52).trim()}…`
              : params.rawText
            : currentConv.title;

      setWorkspace((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === cid
            ? {
                ...c,
                title: nextTitle,
                updatedAt: new Date().toISOString(),
                messages: [...c.messages, userMsg],
              }
            : c
        ),
      }));
    }

    if (anonResult.replacementsCount > 0) {
      notify(
        `Se ocultaron ${anonResult.replacementsCount} dato${anonResult.replacementsCount === 1 ? '' : 's'} personal${anonResult.replacementsCount === 1 ? '' : 'es'} antes de enviar.`,
        'info'
      );
    }

    setIsSending(true);

    try {
      const docsToSend = [
        ...(currentConv.attachedDocuments ?? []),
        ...(params.extraDocs ?? []),
      ].filter((doc, index, arr) => arr.findIndex((d) => d.id === doc.id) === index);

      const sanitizedDocs = docsToSend.map((d) => ({
        name: d.name,
        content: anonymizeOnSend ? anonymizeSensitiveData(d.content).text : d.content,
      }));

      const ragItems = workspace.preferences.autoIncludeLegislation
        ? selectRelevantLegislation(
            `${params.rawText} ${docsToSend.map((d) => d.name).join(' ')}`,
            combinedLegislation,
            8
          ).map((item) => ({
            title: item.title,
            gazette: item.gazette ? `${item.gazette}${item.gazetteDate ? `, ${item.gazetteDate}` : ''}` : 'Verificar reforma',
            excerpt: item.fullText ? item.fullText.slice(0, 5000) : item.summary,
          }))
        : [];

      const history = currentConv.messages.slice(-8).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: anonResult.text,
          mode: params.mode,
          model: workspace.preferences.model,
          history,
          attachedDocuments: sanitizedDocs,
          legislationContext: ragItems,
          userProfile: {
            name: user.fullName,
            inpre: user.inpre ?? '',
            area: user.primaryArea,
          },
        }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        const offlineMsg: ChatMessage = {
          id: `msg_e_${Date.now().toString(36)}`,
          role: 'assistant',
          content:
            'El chat de IA en vivo requiere un servidor backend activo (/api/chat), no disponible en alojamiento estático. Puedes seguir usando la biblioteca de legislación, las 10 plantillas guiadas de escritos, el editor versionado, el anonimizador y la sincronización en la nube de asistentecj-ve.',
          createdAt: new Date().toISOString(),
          isError: true,
        };
        setWorkspace((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === targetId
              ? { ...c, updatedAt: new Date().toISOString(), messages: [...c.messages, offlineMsg] }
              : c
          ),
        }));
        return;
      }

      const data = (await response.json()) as {
        reply?: string;
        sources?: string[];
        criterion?: string;
        review?: DocumentReview;
        generatedDocument?: {
          title: string;
          documentType: string;
          regime?: string;
          changeNote: string;
          content: string;
        };
        error?: string;
      };

      if (!response.ok || !data.reply) {
        const errMsg: ChatMessage = {
          id: `msg_e_${Date.now().toString(36)}`,
          role: 'assistant',
          content:
            data.error ||
            'No se pudo obtener respuesta del servidor jurídico. Verifica tu conexión e intenta nuevamente.',
          createdAt: new Date().toISOString(),
          isError: true,
        };
        setWorkspace((prev) => ({
          ...prev,
          conversations: prev.conversations.map((c) =>
            c.id === targetId
              ? { ...c, updatedAt: new Date().toISOString(), messages: [...c.messages, errMsg] }
              : c
          ),
        }));
        return;
      }

      const generatedDocument: GeneratedDocument | undefined = data.generatedDocument
        ? {
            id: `gen_${Date.now().toString(36)}`,
            title: data.generatedDocument.title,
            documentType: data.generatedDocument.documentType,
            regime: data.generatedDocument.regime,
            activeVersion: 1,
            versions: [
              {
                versionNumber: 1,
                label: 'Versión 1',
                changeNote: data.generatedDocument.changeNote || 'Borrador inicial generado.',
                content: data.generatedDocument.content,
                createdAt: new Date().toISOString(),
              },
            ],
          }
        : undefined;

      const assistantMsg: ChatMessage = {
        id: `msg_a_${Date.now().toString(36)}`,
        role: 'assistant',
        content: data.reply,
        createdAt: new Date().toISOString(),
        sources: Array.isArray(data.sources) ? data.sources : [],
        criterion: typeof data.criterion === 'string' ? data.criterion : undefined,
        review: data.review,
        generatedDocument,
      };

      setWorkspace((prev) => {
        const nextConvs = prev.conversations.map((c) =>
          c.id === targetId
            ? { ...c, updatedAt: new Date().toISOString(), messages: [...c.messages, assistantMsg] }
            : c
        );
        const updatedConv = nextConvs.find((c) => c.id === targetId);
        if (updatedConv) {
          syncConversationToCloud(updatedConv, !syncedConvIdsRef.current.has(updatedConv.id));
        }
        return { ...prev, conversations: nextConvs };
      });
    } catch {
      const errMsg: ChatMessage = {
        id: `msg_e_${Date.now().toString(36)}`,
        role: 'assistant',
        content: 'Error de red al conectar con el servidor de consultas.',
        createdAt: new Date().toISOString(),
        isError: true,
      };
      setWorkspace((prev) => ({
        ...prev,
        conversations: prev.conversations.map((c) =>
          c.id === targetId ? { ...c, messages: [...c.messages, errMsg] } : c
        ),
      }));
    } finally {
      setIsSending(false);
    }
  }

  function handleSelectDocVersion(messageId: string, versionNumber: number) {
    if (!activeConversationId) return;
    setWorkspace((prev) => ({
      ...prev,
      conversations: prev.conversations.map((c) =>
        c.id === activeConversationId
          ? {
              ...c,
              messages: c.messages.map((m) =>
                m.id === messageId && m.generatedDocument
                  ? {
                      ...m,
                      generatedDocument: {
                        ...m.generatedDocument,
                        activeVersion: versionNumber,
                      },
                    }
                  : m
              ),
            }
          : c
      ),
    }));
  }

  function handleSaveDocVersion(
    messageId: string,
    docId: string,
    content: string,
    changeNote: string
  ) {
    if (!activeConversationId) return;
    let savedLabel = '';
    setWorkspace((prev) => {
      const nextConvs = prev.conversations.map((c) =>
        c.id === activeConversationId
          ? {
              ...c,
              updatedAt: new Date().toISOString(),
              messages: c.messages.map((m) => {
                if (m.id !== messageId || !m.generatedDocument || m.generatedDocument.id !== docId) {
                  return m;
                }
                const nextNum =
                  Math.max(...m.generatedDocument.versions.map((v) => v.versionNumber)) + 1;
                savedLabel = `Versión ${nextNum}`;
                return {
                  ...m,
                  generatedDocument: {
                    ...m.generatedDocument,
                    activeVersion: nextNum,
                    versions: [
                      ...m.generatedDocument.versions,
                      {
                        versionNumber: nextNum,
                        label: savedLabel,
                        content,
                        changeNote,
                        createdAt: new Date().toISOString(),
                      },
                    ],
                  },
                };
              }),
            }
          : c
      );
      const updatedConv = nextConvs.find((c) => c.id === activeConversationId);
      if (updatedConv) {
        syncConversationToCloud(updatedConv, !syncedConvIdsRef.current.has(updatedConv.id));
      }
      return { ...prev, conversations: nextConvs };
    });
    if (savedLabel) {
      notify(`${savedLabel} guardada en el historial.`, 'success');
    }
  }

  function handleDraftFromRecourse(
    templateId?: string,
    _recourseTitle?: string,
    reviewContext?: string
  ) {
    if (templateId) {
      setPreselectedTemplateId(templateId);
      setPrefillContext(reviewContext ?? '');
      setActiveTab('escritos');
      notify('Plantilla sugerida pre-cargada con los hallazgos de la revisión.', 'info');
      return;
    }
    setActiveTab('consultas');
    void sendMessageInternal({
      conversationId: activeConversationId,
      rawText: `Redacta el escrito correspondiente al recurso sugerido. ${reviewContext ?? ''}`,
      mode: 'draft',
    });
  }

  function handleGenerateFromTemplate(params: {
    template: LegalTemplate;
    regimeLabel?: string;
    prompt: string;
  }) {
    const newConv = createEmptyConversation(
      `${params.template.title}${params.regimeLabel ? ` (${params.regimeLabel.replace('Régimen ', '')})` : ''}`,
      params.template.category
    );
    setWorkspace((prev) => ({
      ...prev,
      conversations: [newConv, ...prev.conversations],
    }));
    setActiveConversationId(newConv.id);
    setActiveTab('consultas');
    void sendMessageInternal({
      conversationId: newConv.id,
      rawText: params.prompt,
      mode: 'draft',
      titleHint: newConv.title,
    });
  }

  function handleToggleLegislationRag(id: string) {
    setWorkspace((prev) => {
      const exists = prev.disabledLegislationIds.includes(id);
      const nextDisabled = exists
        ? prev.disabledLegislationIds.filter((x) => x !== id)
        : [...prev.disabledLegislationIds, id];
      if (user?.isCloud && user.emailVerified && cloudHydratedRef.current) {
        void updateCloudUserSettings(user.id, { disabledLegislationIds: nextDisabled }).catch(() => {
          notify('No se pudo actualizar la preferencia en la nube.', 'error');
        });
      }
      return {
        ...prev,
        disabledLegislationIds: nextDisabled,
      };
    });
  }

  function handleImportLegislation(item: LegislationItem) {
    setWorkspace((prev) => ({
      ...prev,
      customLegislation: [item, ...prev.customLegislation],
    }));
    if (user?.isCloud && user.emailVerified && cloudHydratedRef.current) {
      void upsertCloudLegislation(user.id, item)
        .then(() => syncedLegIdsRef.current.add(item.id))
        .catch(() => {
          notify('No se pudo guardar la norma en Firestore.', 'error');
        });
    }
    notify(`"${item.title}" añadida a tu biblioteca RAG.`, 'success');
  }

  function handleDeleteCustomLegislation(id: string) {
    setWorkspace((prev) => ({
      ...prev,
      customLegislation: prev.customLegislation.filter((i) => i.id !== id),
      disabledLegislationIds: prev.disabledLegislationIds.filter((x) => x !== id),
    }));
    if (user?.isCloud && user.emailVerified && cloudHydratedRef.current) {
      void deleteCloudLegislation(user.id, id).catch(() => {
        notify('No se pudo eliminar la norma en la nube.', 'error');
      });
    }
    notify('Norma importada eliminada.', 'info');
  }

  function handleUpdatePreferences(patch: Partial<EnginePreferences>) {
    setWorkspace((prev) => {
      const nextPrefs = { ...prev.preferences, ...patch };
      if (user?.isCloud && user.emailVerified && cloudHydratedRef.current) {
        void updateCloudUserSettings(user.id, { preferences: nextPrefs }).catch(() => {
          notify('No se pudieron guardar las preferencias en la nube.', 'error');
        });
      }
      return {
        ...prev,
        preferences: nextPrefs,
      };
    });
    if (typeof patch.anonymizeByDefault === 'boolean') {
      setAnonymizeOnSend(patch.anonymizeByDefault);
    }
    notify('Preferencias guardadas.', 'success');
  }

  function handleRestoreBackup(payload: BackupPayload) {
    setWorkspace(payload.workspace);
    setActiveConversationId(payload.workspace.conversations[0]?.id ?? null);
    setAnonymizeOnSend(payload.workspace.preferences.anonymizeByDefault);
  }

  function handleResetDemos() {
    const demos = createDemoConversations();
    setWorkspace((prev) => ({
      ...prev,
      conversations: [
        ...demos,
        ...prev.conversations.filter(
          (c) => c.id !== 'conv_demo_prescripcion' && c.id !== 'conv_demo_whatsapp'
        ),
      ],
    }));
    setActiveConversationId(demos[0].id);
    setActiveTab('consultas');
    notify('Se restablecieron las 2 conversaciones de demostración.', 'success');
  }

  // Wait briefly for Firebase Auth readiness before rendering login screen
  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white text-[14px] text-[#525d6d]">
        Iniciando escritorio jurídico…
      </div>
    );
  }

  // Pantalla inicial de acceso obligatoria
  if (!user) {
    return (
      <>
        <AuthScreen onAuthenticated={handleAuthenticated} />
        <Toast toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-white text-[#141921]">
      {/* Cabecera superior de una fila con 4 pestañas planas subrayadas */}
      <header className="sticky top-0 z-30 flex h-[57px] items-center justify-between gap-2 border-b border-[#e4e7ec] bg-white px-3 sm:gap-4 sm:px-6">
        {/* Marca */}
        <div className="flex shrink-0 items-center gap-2.5" aria-label="AsistenteCJ">
          <Monogram size="sm" />
          <span className="hidden whitespace-nowrap font-serif text-[16px] font-semibold tracking-tight text-[#141921] sm:inline">
            AsistenteCJ
          </span>
        </div>

        {/* 4 pestañas planas subrayadas */}
        <nav
          role="tablist"
          aria-label="Secciones del escritorio"
          className="flex h-full items-center gap-3.5 sm:gap-7"
        >
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex h-full shrink-0 items-center whitespace-nowrap border-b-2 text-[12.5px] font-medium transition-colors sm:text-[13.5px] ${
                  active
                    ? 'border-[#1b3a5c] text-[#1b3a5c]'
                    : 'border-transparent text-[#525d6d] hover:text-[#141921]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Usuario y botón visible para cerrar sesión */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden max-w-[160px] truncate text-[12.5px] text-[#525d6d] lg:inline">
            {user.fullName}
          </span>
          <button
            type="button"
            onClick={handleSwitchAccount}
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md border border-[#e4e7ec] bg-white px-2 py-1.5 text-[12px] font-medium text-[#344054] transition-colors hover:bg-[#f6f7f8] hover:text-[#141921] sm:px-2.5"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Cerrar sesión</span>
          </button>
        </div>
      </header>

      {/* Aviso si el usuario Firebase aún no ha verificado su correo */}
      {user.isCloud && !user.emailVerified && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#c7d7fe] bg-[#eff4ff] px-4 py-2 text-[12.5px] text-[#1d4ed8] sm:px-6">
          <span>
            {user.email
              ? `Verifica tu correo electrónico (${user.email}) para habilitar la sincronización en la nube con Firebase Firestore.`
              : 'Tu cuenta aún no tiene un correo verificado para sincronizar con Firebase Firestore. Inicia sesión con Google o un correo válido.'}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void refreshEmailVerification(true)}
              className="font-semibold underline underline-offset-2"
            >
              Ya verifiqué
            </button>
            {user.email && (
              <button
                type="button"
                onClick={() => {
                  const current = auth.currentUser;
                  if (!current) {
                    notify('Tu sesión de Firebase expiró. Cierra sesión e inicia de nuevo.', 'error');
                    return;
                  }
                  void sendEmailVerification(current)
                    .then(() =>
                      notify(`Correo de verificación enviado a ${user.email}. Revisa bandeja y spam.`, 'success')
                    )
                    .catch((err: unknown) => {
                      const code =
                        err && typeof err === 'object' && 'code' in err
                          ? String((err as { code: unknown }).code)
                          : '';
                      if (code === 'auth/too-many-requests') {
                        notify('Espera unos minutos antes de volver a reenviar el correo.', 'error');
                      } else if (code === 'auth/missing-email') {
                        notify('Esta cuenta no tiene correo registrado en Firebase.', 'error');
                      } else if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
                        notify('Este dominio no está autorizado en Firebase Authentication.', 'error');
                      } else {
                        notify(`No se pudo enviar el correo (${code || 'error desconocido'}).`, 'error');
                      }
                    });
                }}
                className="font-semibold underline underline-offset-2"
              >
                Reenviar correo
              </button>
            )}
          </div>
        </div>
      )}

      {cloudLoading && (
        <div className="border-b border-[#e4e7ec] bg-[#f6f7f8] px-4 py-1.5 text-center text-[12px] text-[#525d6d]">
          Sincronizando expedientes con Firebase Firestore…
        </div>
      )}

      {/* Vistas */}
      <main>
        {activeTab === 'consultas' && (
          <ConsultasView
            user={user}
            conversations={workspace.conversations}
            activeConversationId={activeConversationId}
            anonymizeOnSend={anonymizeOnSend}
            isSending={isSending}
            onToggleAnonymize={setAnonymizeOnSend}
            onSelectConversation={setActiveConversationId}
            onNewConversation={handleNewConversation}
            onDeleteConversation={handleDeleteConversation}
            onAttachDocument={handleAttachDocument}
            onRemoveDocument={handleRemoveDocument}
            onSendMessage={(text, mode = 'chat') =>
              void sendMessageInternal({ rawText: text, mode })
            }
            onSelectDocVersion={handleSelectDocVersion}
            onSaveDocVersion={handleSaveDocVersion}
            onDraftFromRecourse={handleDraftFromRecourse}
            onSwitchAccount={handleSwitchAccount}
            onNotify={notify}
          />
        )}

        {activeTab === 'legislacion' && (
          <LegislacionView
            items={combinedLegislation}
            onToggleRag={handleToggleLegislationRag}
            onImportLegislation={handleImportLegislation}
            onDeleteCustomLegislation={handleDeleteCustomLegislation}
          />
        )}

        {activeTab === 'escritos' && (
          <EscritosView
            preselectedTemplateId={preselectedTemplateId}
            prefillContext={prefillContext}
            onClearPreselection={() => {
              setPreselectedTemplateId(null);
              setPrefillContext('');
            }}
            onGenerateDraft={handleGenerateFromTemplate}
          />
        )}

        {activeTab === 'motor' && (
          <MotorIAView
            user={user}
            workspace={workspace}
            onUpdatePreferences={handleUpdatePreferences}
            onRestoreBackup={handleRestoreBackup}
            onResetDemos={handleResetDemos}
            onNotify={notify}
          />
        )}
      </main>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
