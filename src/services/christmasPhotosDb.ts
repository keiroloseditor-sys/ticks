import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getCountFromServer,
  getDocs,
  getDocsFromServer,
  limit,
  orderBy,
  query,
  QueryDocumentSnapshot,
  serverTimestamp,
  setDoc,
  startAfter,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ChristmasFrameId } from '../types/christmasWall';

export interface SavedChristmasPhoto {
  id: string;
  frameId: ChristmasFrameId;
  cardImageDataUrl: string;
  createdAt: string;
  createdAtMs: number;
  contentHash: string;
  sourcePhotoHash?: string;
}

export interface ChristmasPhotosPageResult {
  photos: SavedChristmasPhoto[];
  duplicateIds: string[];
  lastDoc: QueryDocumentSnapshot<DocumentData> | null;
  hasMore: boolean;
}

const COLLECTION_NAME = 'christmas_photos';
const MAX_STORED_DATA_URL_LEN = 750_000; // safely well below Firestore's 1 MiB doc limit
export const CHRISTMAS_PHOTOS_PAGE_SIZE = 24;

function extractCreatedAt(data: Record<string, unknown>): { iso: string; ms: number } {
  const msVal = data.createdAtMs;
  const tsVal = data.createdAt;
  if (typeof msVal === 'number' && Number.isFinite(msVal) && msVal > 0) {
    return { iso: new Date(msVal).toISOString(), ms: msVal };
  }
  if (tsVal instanceof Timestamp) {
    const ms = tsVal.toMillis();
    return { iso: tsVal.toDate().toISOString(), ms };
  }
  if (typeof tsVal === 'string' && tsVal.trim()) {
    const parsed = Date.parse(tsVal);
    if (!Number.isNaN(parsed)) {
      return { iso: new Date(parsed).toISOString(), ms: parsed };
    }
  }
  return { iso: new Date(0).toISOString(), ms: 0 };
}

function computeFallbackHash(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const part1 = (h2 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h1 >>> 0).toString(16).padStart(8, '0');
  const lenHex = (input.length >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}${lenHex}`.slice(0, 32).padEnd(24, '0');
}

export async function computeHexHash(input: string | ArrayBuffer): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buffer =
        typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
      const digest = await crypto.subtle.digest('SHA-256', buffer);
      const bytes = Array.from(new Uint8Array(digest));
      return bytes
        .slice(0, 16)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below
  }
  const str =
    typeof input === 'string'
      ? input
      : Array.from(new Uint8Array(input).slice(0, 4096)).join(',') + `:${input.byteLength}`;
  return computeFallbackHash(str);
}

export async function computePhotoContentHash(cardImageDataUrl: string): Promise<string> {
  return computeHexHash(cardImageDataUrl);
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('deadline-exceeded') ||
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('internal') ||
    msg.includes('aborted')
  );
}

function isHexHash(val: unknown): val is string {
  return typeof val === 'string' && val.length >= 16 && val.length <= 64 && /^[a-fA-F0-9]+$/.test(val);
}

export async function saveDownloadedChristmasPhoto(params: {
  frameId: ChristmasFrameId;
  cardImageDataUrl: string;
  sourcePhotoHash?: string;
}): Promise<string> {
  const { frameId, cardImageDataUrl, sourcePhotoHash } = params;

  if (!cardImageDataUrl || !cardImageDataUrl.startsWith('data:image/')) {
    throw new Error('Invalid image snapshot.');
  }
  if (cardImageDataUrl.length > MAX_STORED_DATA_URL_LEN) {
    throw new Error('Compressed card snapshot exceeds storage budget.');
  }

  const contentHash = await computePhotoContentHash(cardImageDataUrl);
  const validSourceHash = isHexHash(sourcePhotoHash) ? sourcePhotoHash : undefined;

  // Key by the visitor's ORIGINAL uploaded photo hash so switching frames, nudging zoom,
  // or tapping Download 20 times ALWAYS updates ONE clean record instead of creating duplicates!
  const deterministicId = validSourceHash ? `u_${validSourceHash}` : `p_${contentHash}`;
  const docPath = `${COLLECTION_NAME}/${deterministicId}`;
  const docRef = doc(db, COLLECTION_NAME, deterministicId);

  const payload: Record<string, unknown> = {
    frameId,
    cardImageDataUrl,
    contentHash,
    createdAt: serverTimestamp(),
    createdAtMs: Date.now(),
  };
  if (validSourceHash) {
    payload.sourcePhotoHash = validSourceHash;
  }

  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await setDoc(docRef, payload);
      return deterministicId;
    } catch (err) {
      lastErr = err;
      if (attempt < 2 && isTransientError(err)) {
        await new Promise((resolve) => window.setTimeout(resolve, 450 * (attempt + 1)));
        continue;
      }
      break;
    }
  }
  handleFirestoreError(lastErr, OperationType.WRITE, docPath);
}

export async function listChristmasPhotosPage(options?: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  knownDataUrls?: Set<string>;
  knownIds?: Set<string>;
  knownSourceHashes?: Set<string>;
}): Promise<ChristmasPhotosPageResult> {
  const pageSize = Math.max(1, Math.min(60, Math.floor(options?.pageSize ?? CHRISTMAS_PHOTOS_PAGE_SIZE)));
  const cursor = options?.cursor ?? null;

  const baseConstraints = cursor
    ? [orderBy('createdAt', 'desc'), startAfter(cursor), limit(pageSize)]
    : [orderBy('createdAt', 'desc'), limit(pageSize)];

  const q = query(collection(db, COLLECTION_NAME), ...baseConstraints);

  let snap;
  try {
    snap = await getDocsFromServer(q);
  } catch (firstError) {
    if (isTransientError(firstError)) {
      await new Promise((resolve) => window.setTimeout(resolve, 500));
      try {
        snap = await getDocsFromServer(q);
      } catch {
        try {
          snap = await getDocs(q);
        } catch (fallbackErr) {
          handleFirestoreError(fallbackErr, OperationType.LIST, COLLECTION_NAME);
        }
      }
    } else {
      handleFirestoreError(firstError, OperationType.LIST, COLLECTION_NAME);
    }
  }

  // Safety net: if ordered query returned 0 on the first page (e.g. legacy docs lacking createdAt field),
  // perform one unordered read so NO photo is ever silently invisible.
  if (!cursor && snap.docs.length === 0) {
    try {
      const unordered = await getDocsFromServer(query(collection(db, COLLECTION_NAME), limit(pageSize)));
      if (unordered.docs.length > 0) {
        snap = unordered;
      }
    } catch {
      // Keep original empty snapshot
    }
  }

  // First sort newest-first so deduplication ALWAYS keeps the freshest copy of each photo
  const rawDocs = [...snap.docs].sort((a, b) => {
    const aMs = extractCreatedAt(a.data() as Record<string, unknown>).ms;
    const bMs = extractCreatedAt(b.data() as Record<string, unknown>).ms;
    return bMs - aMs;
  });

  const seenIds = new Set<string>(options?.knownIds ?? []);
  const seenExactDataUrls = new Set<string>(options?.knownDataUrls ?? []);
  const seenSourceHashes = new Set<string>(options?.knownSourceHashes ?? []);
  const photos: SavedChristmasPhoto[] = [];
  const duplicateIds: string[] = [];

  for (const docSnap of rawDocs) {
    const data = docSnap.data() as Record<string, unknown>;
    const imageUrl =
      typeof data.cardImageDataUrl === 'string'
        ? data.cardImageDataUrl
        : typeof data.imageDataUrl === 'string'
        ? data.imageDataUrl
        : '';

    if (!imageUrl || !imageUrl.startsWith('data:image/')) continue;

    const srcHash = isHexHash(data.sourcePhotoHash) ? data.sourcePhotoHash : undefined;

    if (
      seenIds.has(docSnap.id) ||
      seenExactDataUrls.has(imageUrl) ||
      (srcHash && seenSourceHashes.has(srcHash))
    ) {
      duplicateIds.push(docSnap.id);
      continue;
    }

    seenIds.add(docSnap.id);
    seenExactDataUrls.add(imageUrl);
    if (srcHash) seenSourceHashes.add(srcHash);

    const { iso, ms } = extractCreatedAt(data);
    const contentHash = isHexHash(data.contentHash)
      ? data.contentHash
      : await computePhotoContentHash(imageUrl);

    photos.push({
      id: docSnap.id,
      frameId: (typeof data.frameId === 'string'
        ? data.frameId
        : 'snowy_slate_gifts') as ChristmasFrameId,
      cardImageDataUrl: imageUrl,
      createdAt: iso,
      createdAtMs: ms,
      contentHash,
      sourcePhotoHash: srcHash,
    });
  }

  photos.sort((a, b) => b.createdAtMs - a.createdAtMs);

  const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
  const hasMore = snap.docs.length === pageSize;

  return { photos, duplicateIds, lastDoc, hasMore };
}

export async function getChristmasPhotosCount(): Promise<number> {
  try {
    const snap = await getCountFromServer(collection(db, COLLECTION_NAME));
    return snap.data().count;
  } catch (error) {
    console.error('Could not fetch Christmas photos count:', error);
    return 0;
  }
}

export async function deleteChristmasPhoto(photoId: string): Promise<void> {
  if (!photoId || !/^[a-zA-Z0-9_-]{1,128}$/.test(photoId)) {
    throw new Error('Invalid photo ID.');
  }
  const path = `${COLLECTION_NAME}/${photoId}`;
  try {
    await deleteDoc(doc(db, COLLECTION_NAME, photoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteDuplicateChristmasPhotos(duplicateIds: string[]): Promise<number> {
  let deleted = 0;
  for (const id of duplicateIds) {
    try {
      await deleteChristmasPhoto(id);
      deleted += 1;
    } catch (err) {
      console.error('Failed deleting duplicate photo:', id, err);
    }
  }
  return deleted;
}
