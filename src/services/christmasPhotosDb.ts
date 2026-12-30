import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { ChristmasFrameId } from '../types/christmasWall';

export interface SavedChristmasPhoto {
  id: string;
  frameId: ChristmasFrameId;
  cardImageDataUrl: string;
  createdAt: string;
}

const COLLECTION_NAME = 'christmas_photos';
const MAX_STORED_DATA_URL_LEN = 750_000; // safely well below Firestore's 1 MiB doc limit
const DEFAULT_QUERY_LIMIT = 120;

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return new Date().toISOString();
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

  try {
    const docRef = await addDoc(collection(db, COLLECTION_NAME), {
      frameId,
      cardImageDataUrl,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, COLLECTION_NAME);
  }
}

export async function listChristmasPhotos(
  maxCount: number = DEFAULT_QUERY_LIMIT
): Promise<SavedChristmasPhoto[]> {
  try {
    const bounded = Math.max(1, Math.min(200, Math.floor(maxCount)));
    const q = query(
      collection(db, COLLECTION_NAME),
      orderBy('createdAt', 'desc'),
      limit(bounded)
    );
    const snap = await getDocs(q);

    const results: SavedChristmasPhoto[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const imageUrl =
        typeof data.cardImageDataUrl === 'string'
          ? data.cardImageDataUrl
          : typeof data.imageDataUrl === 'string'
          ? data.imageDataUrl
          : '';
      if (!imageUrl) return;
      results.push({
        id: docSnap.id,
        frameId: (typeof data.frameId === 'string'
          ? data.frameId
          : 'snowy_slate_gifts') as ChristmasFrameId,
        cardImageDataUrl: imageUrl,
        createdAt: toIsoString(data.createdAt),
      });
    });
    return results;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, COLLECTION_NAME);
  }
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
