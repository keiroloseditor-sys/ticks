import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ChristmasFrameId } from '../types/christmasWall';

export interface SavedChristmasPhoto {
  id: string;
  frameId: ChristmasFrameId;
  cardImageDataUrl: string;
  createdAt: string;
  contentHash: string;
}

export interface ChristmasPhotosListResult {
  photos: SavedChristmasPhoto[];
  duplicateIds: string[];
}

const COLLECTION_NAME = 'christmas_photos';
const MAX_STORED_DATA_URL_LEN = 750_000; // safely well below Firestore's 1 MiB doc limit
const DEFAULT_QUERY_LIMIT = 150;

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return new Date(0).toISOString();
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
  return `${part1}${part2}${lenHex}`;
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

function quickContentSignature(dataUrl: string): string {
  const len = dataUrl.length;
  const mid = Math.floor(len / 2);
  const q1 = Math.floor(len / 4);
  const q3 = Math.floor((len * 3) / 4);
  return [
    len,
    dataUrl.slice(0, 80),
    dataUrl.slice(q1, q1 + 64),
    dataUrl.slice(mid, mid + 64),
    dataUrl.slice(q3, q3 + 64),
    dataUrl.slice(Math.max(0, len - 80)),
  ].join('|');
}

function isTransientFirestoreError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('deadline-exceeded') ||
    msg.includes('offline') ||
    msg.includes('network') ||
    msg.includes('failed to fetch')
  );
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

  try {
    const docRef = doc(db, COLLECTION_NAME, deterministicId);
    // Avoid creating duplicate entries or rewriting an identical archived card
    const existing = await getDoc(docRef);
    if (existing.exists()) {
      return deterministicId;
    }

    await setDoc(docRef, {
      frameId,
      cardImageDataUrl,
      createdAt: serverTimestamp(),
    });
    return deterministicId;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function listChristmasPhotosDetailed(
  maxCount: number = DEFAULT_QUERY_LIMIT
): Promise<ChristmasPhotosListResult> {
  const bounded = Math.max(1, Math.min(200, Math.floor(maxCount)));
  const q = query(
    collection(db, COLLECTION_NAME),
    orderBy('createdAt', 'desc'),
    limit(bounded)
  );

  let snap;
  try {
    snap = await getDocs(q);
  } catch (firstError) {
    if (isTransientFirestoreError(firstError)) {
      await new Promise((resolve) => window.setTimeout(resolve, 700));
      try {
        snap = await getDocs(q);
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.LIST, COLLECTION_NAME);
      }
    } else {
      handleFirestoreError(firstError, OperationType.LIST, COLLECTION_NAME);
    }
  }

  const seenSignatures = new Set<string>();
  const seenIds = new Set<string>();
  const photos: SavedChristmasPhoto[] = [];
  const duplicateIds: string[] = [];

  snap.forEach((docSnap) => {
    const data = docSnap.data() as Record<string, unknown>;
    const imageUrl =
      typeof data.cardImageDataUrl === 'string'
        ? data.cardImageDataUrl
        : typeof data.imageDataUrl === 'string'
        ? data.imageDataUrl
        : '';

    if (!imageUrl || !imageUrl.startsWith('data:image/')) return;

    const sig = quickContentSignature(imageUrl);
    if (seenIds.has(docSnap.id) || seenSignatures.has(sig)) {
      duplicateIds.push(docSnap.id);
      return;
    }

    seenIds.add(docSnap.id);
    seenSignatures.add(sig);

    photos.push({
      id: docSnap.id,
      frameId: (typeof data.frameId === 'string'
        ? data.frameId
        : 'snowy_slate_gifts') as ChristmasFrameId,
      cardImageDataUrl: imageUrl,
      createdAt: toIsoString(data.createdAt),
      contentHash: sig,
    });
  });

  return { photos, duplicateIds };
}

export async function listChristmasPhotos(
  maxCount: number = DEFAULT_QUERY_LIMIT
): Promise<SavedChristmasPhoto[]> {
  const { photos } = await listChristmasPhotosDetailed(maxCount);
  return photos;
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
