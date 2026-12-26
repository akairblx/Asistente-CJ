export type WorkspaceTab = 'consultas' | 'legislacion' | 'escritos' | 'motor';

export type RiskLevel = 'alto' | 'medio' | 'bajo';

export type LegalAreaId =
  | 'constitucional'
  | 'civil'
  | 'procesal_civil_paz'
  | 'mercantil'
  | 'penal'
  | 'laboral'
  | 'familia_lopnna'
  | 'administrativo'
  | 'tributario_energia'
  | 'inmobiliario_agrario'
  | 'tecnologia_pi'
  | 'ambiental_maritimo';

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  inpre?: string;
  primaryArea: string;
  createdAt: string;
  isDemo?: boolean;
  isCloud?: boolean;
  emailVerified?: boolean;
}

export interface StoredAccount extends UserProfile {
  passwordSalt: string;
  passwordHash: string;
}

export interface AttachedDocument {
  id: string;
  name: string;
  type: 'pdf' | 'txt' | 'md' | 'paste';
  content: string;
  sizeBytes: number;
  addedAt: string;
}

export interface ReviewFinding {
  id: string;
  title: string;
  risk: RiskLevel;
  excerpt?: string;
  explanation: string;
  legalBasis: string;
  recommendation: string;
}

export interface SuggestedRecourse {
  title: string;
  summary: string;
  deadlineNote: string;
  templateId?: string;
}

export interface DocumentReview {
  documentTitle: string;
  documentType: string;
  conclusion: string;
  suggestedRecourse: SuggestedRecourse;
  findings: ReviewFinding[];
}

export interface DocumentVersion {
  versionNumber: number;
  label: string;
  content: string;
  changeNote: string;
  createdAt: string;
}

export interface GeneratedDocument {
  id: string;
  title: string;
  documentType: string;
  regime?: string;
  activeVersion: number;
  versions: DocumentVersion[];
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  sources?: string[];
  criterion?: string;
  anonymizedCount?: number;
  review?: DocumentReview;
  generatedDocument?: GeneratedDocument;
  isError?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  areaLabel: string;
  updatedAt: string;
  attachedDocuments: AttachedDocument[];
  messages: ChatMessage[];
}

export interface LegislationItem {
  id: string;
  areaId: LegalAreaId;
  areaLabel: string;
  title: string;
  shortTitle: string;
  gazette: string | null;
  gazetteDate: string | null;
  verified: boolean;
  needsVerification?: boolean;
  statusNote?: string;
  summary: string;
  isCustom?: boolean;
  fullText?: string;
  includeInRag: boolean;
}

export interface TemplateField {
  key: string;
  label: string;
  placeholder: string;
  multiline?: boolean;
  required?: boolean;
  defaultValue?: string;
}

export interface TemplateRegimeOption {
  id: string;
  label: string;
  description: string;
  legalBasis: string;
  instructionHint: string;
}

export interface LegalTemplate {
  id: string;
  title: string;
  category: string;
  summary: string;
  legalBasis: string;
  regimes?: TemplateRegimeOption[];
  fields: TemplateField[];
}

export interface EnginePreferences {
  model: 'gemini-helium' | 'gemini-3.5-flash-lite';
  anonymizeByDefault: boolean;
  strictWarningFooter: boolean;
  autoIncludeLegislation: boolean;
}

export interface WorkspaceState {
  conversations: Conversation[];
  customLegislation: LegislationItem[];
  disabledLegislationIds: string[];
  preferences: EnginePreferences;
}

export interface BackupPayload {
  app: 'AsistenteCJ';
  version: 1;
  exportedAt: string;
  profile: UserProfile;
  workspace: WorkspaceState;
}
