/**
 * Export / import of the whole game (v0.24): a file the player keeps (Files, iCloud Drive, Google Drive…) to find
 * their game again after deleting the app, changing phone or browser. No server, nothing sent anywhere.
 *
 * File: `stack-nova-partie-AAAA-MM-JJ.json`
 *   { app: 'STACK NOVA', kind: 'partie', format: 1, exportedAt, gameVersion, saveVersion, checksum, save, photo }
 * - `save` is exactly the save the game keeps (apercu0249.save), `photo` the avatar photo (or null);
 * - `checksum` = SHA-256 of the save and the photo: a file damaged or edited by hand is refused. It protects
 *   against corruption, not against cheating (anyone can recompute it): the game has nothing to protect there;
 * - import accepts any save the game knows (older versions are upgraded by the same migration as at start-up),
 *   refuses a save from a NEWER game than this one (it could not be read without losing data).
 */
import { migrate, SAVE_VERSION } from './SaveManager.js';
export const EXPORT_FORMAT = 1;
const MAX_FILE = 5 * 1024 * 1024; // a full game is ~25 KB, a photo ~100 KB: 5 MB is far beyond any real file
async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const digestOf = (save, photo) => sha256(JSON.stringify(save) + '\n' + (photo ?? ''));
export async function buildExport(save, photo, gameVersion, now = new Date()) {
    const copy = JSON.parse(JSON.stringify(save));
    const file = {
        app: 'STACK NOVA', kind: 'partie', format: EXPORT_FORMAT, exportedAt: now.toISOString(), gameVersion,
        saveVersion: copy.version, checksum: await digestOf(copy, photo), save: copy, photo,
    };
    const d = now.toISOString().slice(0, 10);
    return { name: `stack-nova-partie-${d}.json`, json: JSON.stringify(file) };
}
export function summaryOf(save, exportedAt, gameVersion, hasPhoto) {
    let stars = 0;
    for (const w of Object.values(save.worlds ?? {})) {
        const levels = w.levels ?? {};
        for (const l of Object.values(levels))
            stars += Math.max(0, Math.min(3, l?.stars ?? 0));
    }
    return {
        exportedAt, gameVersion, level: save.player?.level ?? 1,
        coins: save.currencies?.['currency.coin'] ?? 0, crystals: save.currencies?.['currency.crystal'] ?? 0,
        stars, achievements: Object.keys(save.achievements ?? {}).length, hasPhoto,
    };
}
export async function parseImport(text) {
    if (text.length > MAX_FILE)
        return { ok: false, reason: 'Ce fichier est trop volumineux pour être une partie de STACK NOVA.' };
    let f;
    try {
        f = JSON.parse(text);
    }
    catch {
        return { ok: false, reason: 'Ce fichier n’est pas une partie de STACK NOVA (format illisible).' };
    }
    if (!f || f.app !== 'STACK NOVA' || f.kind !== 'partie' || typeof f.format !== 'number' || !f.save || typeof f.checksum !== 'string') {
        return { ok: false, reason: 'Ce fichier n’est pas une partie exportée depuis STACK NOVA.' };
    }
    if (f.format > EXPORT_FORMAT)
        return { ok: false, reason: 'Cette partie vient d’une version plus récente du jeu : mettez d’abord STACK NOVA à jour.' };
    const photo = typeof f.photo === 'string' && f.photo.startsWith('data:image/') ? f.photo : null;
    if (typeof f.photo === 'string' && !photo)
        return { ok: false, reason: 'La photo de ce fichier est invalide.' };
    if ((await digestOf(f.save, f.photo ?? null)) !== f.checksum) {
        return { ok: false, reason: 'Ce fichier a été modifié ou abîmé : il ne peut pas être importé sans risque.' };
    }
    const raw = f.save;
    if (typeof raw.version !== 'number' || !raw.currencies || !raw.records)
        return { ok: false, reason: 'La partie contenue dans ce fichier est incomplète.' };
    if (raw.version > SAVE_VERSION)
        return { ok: false, reason: 'Cette partie vient d’une version plus récente du jeu : mettez d’abord STACK NOVA à jour.' };
    let save;
    try {
        save = migrate(JSON.parse(JSON.stringify(f.save)));
    }
    catch {
        return { ok: false, reason: 'Cette partie ne peut pas être lue par cette version du jeu.' };
    }
    return { ok: true, save, photo, summary: summaryOf(save, String(f.exportedAt ?? ''), String(f.gameVersion ?? ''), !!photo) };
}
