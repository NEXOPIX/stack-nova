/**
 * Personal avatar photo: centre-cropped, resized to 256 px, stored as a JPEG data URL in
 * IndexedDB (falls back to localStorage). Never leaves the device.
 */
const DB = 'apercu0249';
const STORE = 'blobs';
const KEY = 'avatar.photo';
function open() {
    return new Promise((res, rej) => {
        const r = indexedDB.open(DB, 1);
        r.onupgradeneeded = () => r.result.createObjectStore(STORE);
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
    });
}
export async function savePhoto(dataUrl) {
    try {
        const db = await open();
        await new Promise((res, rej) => {
            const tx = db.transaction(STORE, 'readwrite');
            tx.objectStore(STORE).put(dataUrl, KEY);
            tx.oncomplete = () => res();
            tx.onerror = () => rej(tx.error);
        });
    }
    catch {
        localStorage.setItem(`apercu0249.${KEY}`, dataUrl);
    }
}
export async function loadPhoto() {
    try {
        const db = await open();
        const v = await new Promise((res, rej) => {
            const r = db.transaction(STORE).objectStore(STORE).get(KEY);
            r.onsuccess = () => res(r.result ?? null);
            r.onerror = () => rej(r.error);
        });
        if (v)
            return v;
    }
    catch { /* fall through */ }
    try {
        return localStorage.getItem(`apercu0249.${KEY}`);
    }
    catch {
        return null;
    }
}
/** Decode an image file, centre-crop to a square and encode at 256 px. */
export async function processPhoto(file) {
    if (!file.type.startsWith('image/'))
        throw new Error('not an image');
    if (file.size > 25 * 1024 * 1024)
        throw new Error('image too large');
    const url = URL.createObjectURL(file);
    try {
        const img = new Image();
        img.decoding = 'async';
        img.src = url;
        await img.decode();
        const s = Math.min(img.naturalWidth, img.naturalHeight);
        const c = document.createElement('canvas');
        c.width = c.height = 256;
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 256, 256);
        return c.toDataURL('image/jpeg', 0.86);
    }
    finally {
        URL.revokeObjectURL(url);
    }
}
