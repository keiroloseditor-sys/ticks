import {
  collection,
  deleteDoc,
  doc,
  DocumentData,
  getCountFromServer,
  getDocFromServer,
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

export async function computePhotoContentHash(cardImageDataUrl: string): Promise<string> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const encoded = new TextEncoder().encode(cardImageDataUrl);
      const digest = await crypto.subtle.digest('SHA-256', encoded);
      const bytes = Array.from(new Uint8Array(digest));
      return bytes
        .slice(0, 16)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch {
    // Fallback below
  }
  return computeFallbackHash(cardImageDataUrl);
}

function isTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('deadline-exceeded') ||
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('failed to fetch') ||
    msg.includes('internal')
  );
}

function isPermissionDeniedError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return msg.includes('permission-denied') || msg.includes('insufficient permissions');
}

function isHexHash(val: unknown): val is string {
  return typeof val === 'string' && val.length >= 16 && val.length <= 64 && /^[a-fA-F0-9]+$/.test(val);
}

export async function saveDownloadedChristmasPhoto(params: {
  frameId: ChristmasFrameId;
  cardImageDataUrl: string;
}): Promise<string> {
  const { frameId, cardImageDataUrl } = params;

  if (!cardImageDataUrl || !cardImageDataUrl.startsWith('data:image/')) {
    throw new Error('Invalid image snapshot.');
  }
  if (cardImageDataUrl.length > MAX_STORED_DATA_URL_LEN) {
    throw new Error('Compressed card snapshot exceeds storage budget.');
  }

  const contentHash = await computePhotoContentHash(cardImageDataUrl);
  const deterministicId = `p_${contentHash}`;
  const docPath = `${COLLECTION_NAME}/${deterministicId}`;
  const docRef = doc(db, COLLECTION_NAME, deterministicId);

  // Check the SERVER (never stale IndexedDB cache) so a previously deleted card can be re-saved,
  // while an already-stored identical card is never duplicated.
  try {
    const existing = await getDocFromServer(docRef);
    if (existing.exists()) {
      return deterministicId;
    }
  } catch {
    // If offline/transient on pre-check, proceed to setDoc directly (rules prevent overwriting)
  }

  const payload = {
    frameId,
    cardImageDataUrl,
    contentHash,
    createdAt: serverTimestamp(),
    createdAtMs: Date.now(),
  };

  try {
    await setDoc(docRef, payload);
    return deterministicId;
  } catch (firstErr) {
    // If the document already exists on the server, allow update: false raises permission-denied — treat as already saved (no duplicate!)
    if (isPermissionDeniedError(firstErr)) {
      return deterministicId;
    }
    if (isTransientError(firstErr)) {
      await new Promise((resolve) => window.setTimeout(resolve, 650));
      try {
        await setDoc(docRef, payload);
        return deterministicId;
      } catch (retryErr) {
        if (isPermissionDeniedError(retryErr)) {
          return deterministicId;
        }
        handleFirestoreError(retryErr, OperationType.WRITE, docPath);
      }
    }
    handleFirestoreError(firstErr, OperationType.WRITE, docPath);
  }
}

export async function listChristmasPhotosPage(options?: {
  pageSize?: number;
  cursor?: QueryDocumentSnapshot<DocumentData> | null;
  knownDataUrls?: Set<string>;
  knownIds?: Set<string>;
}): Promise<ChristmasPhotosPageResult> {
  const pageSize = Math.max(1, Math.min(60, Math.floor(options?.pageSize ?? CHRISTMAS_PHOTOS_PAGE_SIZE)));
  const cursor = options?.cursor ?? null;

  const baseConstraints = cursor
    ? [orderBy('createdAt', 'desc'), startAfter(cursor), limit(pageSize)]
    : [orderBy('createdAt', 'desc'), limit(pageSize)];

  const q = query(collection(db, COLLECTION_NAME), ...baseConstraints);

  let snap;
  try {
    // Always fetch fresh from server so deleted photos never linger and new photos always appear immediately
    snap = await getDocsFromServer(q);
  } catch (firstError) {
    if (isTransientError(firstError)) {
      await new Promise((resolve) => window.setTimeout(resolve, 550));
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

  const seenIds = new Set<string>(options?.knownIds ?? []);
  const seenExactDataUrls = new Set<string>(options?.knownDataUrls ?? []);
  const photos: SavedChristmasPhoto[] = [];
  const duplicateIds: string[] = [];

  for (const docSnap of snap.docs) {
    const data = docSnap.data() as Record<string, unknown>;
    const imageUrl =
      typeof data.cardImageDataUrl === 'string'
        ? data.cardImageDataUrl
        : typeof data.imageDataUrl === 'string'
        ? data.imageDataUrl
        : '';

    if (!imageUrl || !imageUrl.startsWith('data:image/')) continue;

    // Exact byte-for-byte duplicate check — zero risk of false positives between distinct photos
    if (seenIds.has(docSnap.id) || seenExactDataUrls.has(imageUrl)) {
      duplicateIds.push(docSnap.id);
      continue;
    }

    seenIds.add(docSnap.id);
    seenExactDataUrls.add(imageUrl);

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
    });
  }

  // Deterministic newest-first ordering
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
