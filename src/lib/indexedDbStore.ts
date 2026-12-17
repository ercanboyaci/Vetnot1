import type { CharacterAssetRecord, QCCheckStatus } from '../shared/studioTypes.ts';

const DB_NAME = 'vetshort_lab_assets_v1';
const DB_VERSION = 1;
const STORE_CHARACTERS = 'characters';
const STORE_APPROVALS = 'phase_approvals';

export interface PhaseApprovalRecord {
  phaseId: string;
  approved: boolean;
  visualChecklist: Record<string, QCCheckStatus>;
  reviewerNote: string;
  updatedAt: string;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Tarayıcı IndexedDB desteklemiyor.'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_CHARACTERS)) {
        db.createObjectStore(STORE_CHARACTERS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_APPROVALS)) {
        db.createObjectStore(STORE_APPROVALS, { keyPath: 'phaseId' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB açılamadı.'));
  });
}

export async function saveCharacterAsset(record: CharacterAssetRecord): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CHARACTERS, 'readwrite');
    tx.objectStore(STORE_CHARACTERS).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Karakter IndexedDB içine kaydedilemedi.'));
    };
  });
}

export async function loadCharacterAsset(id: string): Promise<CharacterAssetRecord | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CHARACTERS, 'readonly');
    const req = tx.objectStore(STORE_CHARACTERS).get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as CharacterAssetRecord | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Karakter IndexedDB üzerinden okunamadı.'));
    };
  });
}

export async function listAllCharacterAssets(): Promise<CharacterAssetRecord[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_CHARACTERS, 'readonly');
    const req = tx.objectStore(STORE_CHARACTERS).getAll();
    req.onsuccess = () => {
      db.close();
      resolve((req.result as CharacterAssetRecord[]) ?? []);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Karakter listesi okunamadı.'));
    };
  });
}

export async function savePhaseApproval(record: PhaseApprovalRecord): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_APPROVALS, 'readwrite');
    tx.objectStore(STORE_APPROVALS).put(record);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Onay kaydı kaydedilemedi.'));
    };
  });
}

export async function loadPhaseApproval(phaseId: string): Promise<PhaseApprovalRecord | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_APPROVALS, 'readonly');
    const req = tx.objectStore(STORE_APPROVALS).get(phaseId);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as PhaseApprovalRecord | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Onay kaydı okunamadı.'));
    };
  });
}
