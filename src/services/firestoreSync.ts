import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { createDemoConversations } from '../data/demoData';
import type {
  Conversation,
  EnginePreferences,
  LegislationItem,
  UserProfile,
  WorkspaceState,
} from '../types/legal';

const DEFAULT_PREFERENCES: EnginePreferences = {
  model: 'gemini-helium',
  anonymizeByDefault: true,
  strictWarningFooter: true,
  autoIncludeLegislation: true,
};

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `id_${Date.now().toString(36)}`;
}

function isoFromFirestore(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') return value;
  return new Date().toISOString();
}

function cleanForFirestore<T>(input: T): T {
  // Recursively remove undefined keys so Firestore accepts maps cleanly
  if (Array.isArray(input)) {
    return input.map((item) => cleanForFirestore(item)) as unknown as T;
  }
  if (input && typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = cleanForFirestore(v);
      }
    }
    return out as T;
  }
  return input;
}

export async function ensureCloudUserProfile(params: {
  uid: string;
  fullName: string;
  email: string;
  inpre?: string;
  primaryArea: string;
}): Promise<{ profile: UserProfile; workspace: WorkspaceState; isNewUser: boolean }> {
  const uid = sanitizeId(params.uid);
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  let isNewUser = false;
  let profile: UserProfile;
  let preferences: EnginePreferences = { ...DEFAULT_PREFERENCES };
  let disabledLegislationIds: string[] = [];

  if (!existingSnap.exists()) {
    isNewUser = true;
    profile = {
      id: uid,
      fullName: params.fullName.trim().slice(0, 120) || 'Abogado(a)',
      email: params.email.trim().slice(0, 160),
      inpre: params.inpre?.trim().slice(0, 40) || undefined,
      primaryArea: params.primaryArea.trim().slice(0, 120) || 'Civil y Procesal Civil',
      createdAt: new Date().toISOString(),
    };

    try {
      await setDoc(userRef, {
        uid,
        fullName: profile.fullName,
        email: profile.email,
        ...(profile.inpre ? { inpre: profile.inpre } : {}),
        primaryArea: profile.primaryArea,
        preferences,
        disabledLegislationIds: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, userPath);
    }

    // Seed the 2 initial demo conversations once on brand-new cloud account creation
    const demos = createDemoConversations();
    for (const conv of demos) {
      await upsertCloudConversation(uid, conv, true);
    }

    return {
      profile,
      workspace: {
        conversations: demos,
        customLegislation: [],
        disabledLegislationIds: [],
        preferences,
      },
      isNewUser,
    };
  }

  const data = existingSnap.data();
  preferences = {
    model: data.preferences?.model === 'gemini-3.5-flash-lite' ? 'gemini-3.5-flash-lite' : 'gemini-helium',
    anonymizeByDefault:
      typeof data.preferences?.anonymizeByDefault === 'boolean'
        ? data.preferences.anonymizeByDefault
        : true,
    strictWarningFooter:
      typeof data.preferences?.strictWarningFooter === 'boolean'
        ? data.preferences.strictWarningFooter
        : true,
    autoIncludeLegislation:
      typeof data.preferences?.autoIncludeLegislation === 'boolean'
        ? data.preferences.autoIncludeLegislation
        : true,
  };
  disabledLegislationIds = Array.isArray(data.disabledLegislationIds)
    ? data.disabledLegislationIds.filter((x: unknown): x is string => typeof x === 'string')
    : [];

  profile = {
    id: uid,
    fullName: typeof data.fullName === 'string' ? data.fullName : params.fullName,
    email: typeof data.email === 'string' ? data.email : params.email,
    inpre: typeof data.inpre === 'string' && data.inpre ? data.inpre : undefined,
    primaryArea: typeof data.primaryArea === 'string' ? data.primaryArea : params.primaryArea,
    createdAt: isoFromFirestore(data.createdAt),
  };

  // Load owner's conversations & custom legislation (one-time bounded reads)
  const convPath = `users/${uid}/conversations`;
  let conversations: Conversation[] = [];
  try {
    const convQuery = query(
      collection(db, 'users', uid, 'conversations'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(convQuery);
    conversations = snap.docs
      .map((d) => {
        const raw = d.data();
        return {
          id: d.id,
          title: typeof raw.title === 'string' ? raw.title : 'Consulta',
          areaLabel: typeof raw.areaLabel === 'string' ? raw.areaLabel : 'Derecho General',
          updatedAt: isoFromFirestore(raw.updatedAt),
          attachedDocuments: Array.isArray(raw.attachedDocuments) ? raw.attachedDocuments : [],
          messages: Array.isArray(raw.messages) ? raw.messages : [],
        } satisfies Conversation;
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, convPath);
  }

  const legPath = `users/${uid}/customLegislation`;
  let customLegislation: LegislationItem[] = [];
  try {
    const legQuery = query(
      collection(db, 'users', uid, 'customLegislation'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(legQuery);
    customLegislation = snap.docs.map((d) => {
      const raw = d.data();
      return {
        id: d.id,
        areaId: raw.areaId,
        areaLabel: raw.areaLabel,
        title: raw.title,
        shortTitle: raw.shortTitle,
        gazette: raw.gazette ?? null,
        gazetteDate: raw.gazetteDate ?? null,
        verified: Boolean(raw.verified),
        needsVerification: Boolean(raw.needsVerification),
        statusNote: raw.statusNote ?? undefined,
        summary: raw.summary ?? '',
        isCustom: true,
        fullText: raw.fullText ?? '',
        includeInRag: Boolean(raw.includeInRag),
      } satisfies LegislationItem;
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, legPath);
  }

  return {
    profile,
    workspace: {
      conversations,
      customLegislation,
      disabledLegislationIds,
      preferences,
    },
    isNewUser,
  };
}

export async function updateCloudUserSettings(
  uidInput: string,
  patch: {
    preferences?: EnginePreferences;
    disabledLegislationIds?: string[];
  }
): Promise<void> {
  const uid = sanitizeId(uidInput);
  const path = `users/${uid}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.preferences) payload.preferences = cleanForFirestore(patch.preferences);
  if (patch.disabledLegislationIds) {
    payload.disabledLegislationIds = patch.disabledLegislationIds.slice(0, 100);
  }

  try {
    await updateDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertCloudConversation(
  uidInput: string,
  conv: Conversation,
  isNew = false
): Promise<void> {
  const uid = sanitizeId(uidInput);
  const cid = sanitizeId(conv.id);
  const path = `users/${uid}/conversations/${cid}`;
  const ref = doc(db, 'users', uid, 'conversations', cid);

  const boundedDocs = cleanForFirestore(conv.attachedDocuments.slice(0, 10));
  const boundedMsgs = cleanForFirestore(conv.messages.slice(-100));

  try {
    if (isNew) {
      await setDoc(ref, {
        ownerId: uid,
        title: conv.title.slice(0, 240) || 'Consulta jurídica',
        areaLabel: conv.areaLabel.slice(0, 120) || 'Derecho General',
        attachedDocuments: boundedDocs,
        messages: boundedMsgs,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ownerId: uid,
          title: conv.title.slice(0, 240) || 'Consulta jurídica',
          areaLabel: conv.areaLabel.slice(0, 120) || 'Derecho General',
          attachedDocuments: boundedDocs,
          messages: boundedMsgs,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          title: conv.title.slice(0, 240) || 'Consulta jurídica',
          areaLabel: conv.areaLabel.slice(0, 120) || 'Derecho General',
          attachedDocuments: boundedDocs,
          messages: boundedMsgs,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteCloudConversation(
  uidInput: string,
  conversationId: string
): Promise<void> {
  const uid = sanitizeId(uidInput);
  const cid = sanitizeId(conversationId);
  const path = `users/${uid}/conversations/${cid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'conversations', cid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertCloudLegislation(
  uidInput: string,
  item: LegislationItem
): Promise<void> {
  const uid = sanitizeId(uidInput);
  const lid = sanitizeId(item.id);
  const path = `users/${uid}/customLegislation/${lid}`;
  try {
    await setDoc(doc(db, 'users', uid, 'customLegislation', lid), {
      ownerId: uid,
      title: item.title.slice(0, 240),
      shortTitle: item.shortTitle.slice(0, 80),
      areaId: item.areaId.slice(0, 40),
      areaLabel: item.areaLabel.slice(0, 120),
      gazette: item.gazette ? item.gazette.slice(0, 160) : null,
      gazetteDate: item.gazetteDate ? item.gazetteDate.slice(0, 60) : null,
      verified: Boolean(item.verified),
      needsVerification: Boolean(item.needsVerification),
      statusNote: item.statusNote ? item.statusNote.slice(0, 400) : null,
      summary: (item.summary ?? '').slice(0, 1000),
      fullText: (item.fullText ?? '').slice(0, 80000),
      includeInRag: Boolean(item.includeInRag),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function deleteCloudLegislation(
  uidInput: string,
  legislationId: string
): Promise<void> {
  const uid = sanitizeId(uidInput);
  const lid = sanitizeId(legislationId);
  const path = `users/${uid}/customLegislation/${lid}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'customLegislation', lid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}
