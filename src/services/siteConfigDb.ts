import {
  doc,
  getDoc,
  getDocFromServer,
  onSnapshot,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_SITE_CONFIG } from '../data/defaultSiteConfig';
import { SiteConfig } from '../types/siteConfig';

const CONFIG_COLLECTION = 'site_config';
const MAIN_CONFIG_DOC = 'main';
const CONFIG_PATH = `${CONFIG_COLLECTION}/${MAIN_CONFIG_DOC}`;

function mergeSiteConfig(raw: Partial<SiteConfig> | undefined): SiteConfig {
  if (!raw) return DEFAULT_SITE_CONFIG;

  const updatedAtRaw = (raw as { updatedAt?: unknown }).updatedAt;
  let updatedAt: string | undefined;
  if (updatedAtRaw instanceof Timestamp) {
    updatedAt = updatedAtRaw.toDate().toISOString();
  } else if (typeof updatedAtRaw === 'string') {
    updatedAt = updatedAtRaw;
  }

  return {
    site: { ...DEFAULT_SITE_CONFIG.site, ...(raw.site || {}) },
    form: {
      ...DEFAULT_SITE_CONFIG.form,
      ...(raw.form || {}),
      areas:
        Array.isArray(raw.form?.areas) && raw.form.areas.length > 0
          ? raw.form.areas
          : DEFAULT_SITE_CONFIG.form.areas,
    },
    program: {
      ...DEFAULT_SITE_CONFIG.program,
      ...(raw.program || {}),
      segments:
        Array.isArray(raw.program?.segments) && raw.program.segments.length > 0
          ? raw.program.segments
          : DEFAULT_SITE_CONFIG.program.segments,
    },
    adminControl: { ...DEFAULT_SITE_CONFIG.adminControl, ...(raw.adminControl || {}) },
    scannerControl: { ...DEFAULT_SITE_CONFIG.scannerControl, ...(raw.scannerControl || {}) },
    security: { ...DEFAULT_SITE_CONFIG.security, ...(raw.security || {}) },
    theme: { ...DEFAULT_SITE_CONFIG.theme, ...(raw.theme || {}) },
    festive: { ...DEFAULT_SITE_CONFIG.festive, ...(raw.festive || {}) },
    updatedAt,
  };
}

export async function getSiteConfigOnce(): Promise<SiteConfig> {
  try {
    const snap = await getDoc(doc(db, CONFIG_COLLECTION, MAIN_CONFIG_DOC));
    if (!snap.exists()) return DEFAULT_SITE_CONFIG;
    return mergeSiteConfig(snap.data() as Partial<SiteConfig>);
  } catch (error) {
    console.error('Error loading site config:', error);
    return DEFAULT_SITE_CONFIG;
  }
}

export function subscribeToSiteConfig(
  onData: (config: SiteConfig) => void,
  onError?: (err: Error) => void
): () => void {
  const ref = doc(db, CONFIG_COLLECTION, MAIN_CONFIG_DOC);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_SITE_CONFIG);
      } else {
        onData(mergeSiteConfig(snap.data() as Partial<SiteConfig>));
      }
    },
    (error) => {
      console.error('SiteConfig onSnapshot error:', error);
      if (onError) onError(error);
    }
  );
}

export async function saveSiteConfigInDb(config: SiteConfig): Promise<void> {
  try {
    const { updatedAt: _omit, ...payload } = config;
    await setDoc(doc(db, CONFIG_COLLECTION, MAIN_CONFIG_DOC), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, CONFIG_PATH);
  }
}

export async function resetSiteConfigInDb(): Promise<void> {
  await saveSiteConfigInDb(DEFAULT_SITE_CONFIG);
}

export async function measureFirestorePing(): Promise<{
  ok: boolean;
  latencyMs: number;
  error?: string;
}> {
  const started = performance.now();
  try {
    await getDocFromServer(doc(db, CONFIG_COLLECTION, MAIN_CONFIG_DOC));
    return { ok: true, latencyMs: Math.round(performance.now() - started) };
  } catch (err) {
    return {
      ok: false,
      latencyMs: Math.round(performance.now() - started),
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
