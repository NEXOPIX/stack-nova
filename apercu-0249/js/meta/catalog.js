/**
 * Catalogue of everything a player can own. Ids are STABLE (saved in inventories) — never
 * rename or reuse. Pattern: <type>.<slug>. The currency id `currency.crystal` is displayed
 * as "diamants" (same currency, never a parallel one).
 */
export const RARITY_LABEL = {
    common: 'Commun', uncommon: 'Peu commun', rare: 'Rare', epic: 'Épique', legendary: 'Légendaire', mythic: 'Mythique',
};
const NEW = '2026-12-31';
const XMAS = { from: '2026-12-01', to: '2026-12-31', label: 'Hiver 2026' };
export const ITEMS = [
    // ---------------------------------------------------------------- avatars
    // Premium collection (Dec. 2026). Rare = coins / progression, épique = diamonds (+ some milestones),
    // légendaire = diamonds only. Illustrations: static/avatars/*.webp (tools/art/avatars.py).
    { id: 'avatar.cap', type: 'avatar', name: 'Casquette Noire', desc: 'La casquette brodée de la couronne Stack Nova.', rarity: 'rare', source: 'Départ', starter: true, art: 'avatars/cap.webp' },
    { id: 'avatar.shades', type: 'avatar', name: 'Lunettes Futur', desc: 'Verres fumés, monture effilée.', rarity: 'rare', source: 'Niveau 3', price: { coins: 1500 }, art: 'avatars/shades.webp', newUntil: NEW },
    { id: 'avatar.headphones', type: 'avatar', name: 'Casque Studio', desc: 'Un casque audio haut de gamme au halo cyan.', rarity: 'rare', source: 'Niveau 8', price: { coins: 1800 }, art: 'avatars/headphones.webp', newUntil: NEW },
    { id: 'avatar.sneaker', type: 'avatar', name: 'Sneaker Exclusive', desc: 'Une montante noir et blanc en série limitée.', rarity: 'rare', source: 'Calendrier, jour 7', price: { coins: 2000 }, art: 'avatars/sneaker.webp', newUntil: NEW },
    { id: 'avatar.cat', type: 'avatar', name: 'Chat Noir', desc: 'Le gardien nocturne des chantiers.', rarity: 'epic', source: 'Niveau 10', price: { diamonds: 70 }, art: 'avatars/cat.webp', newUntil: NEW },
    { id: 'avatar.hoodie', type: 'avatar', name: 'Sweat Premium', desc: 'Coton épais, cordons argentés.', rarity: 'epic', source: 'Succès « Maîtrise »', price: { diamonds: 80 }, art: 'avatars/hoodie.webp', newUntil: NEW },
    { id: 'avatar.royalcrown', type: 'avatar', name: 'Couronne Royale', desc: 'Or massif serti d’améthystes.', rarity: 'epic', source: 'Niveau 18', price: { diamonds: 90 }, art: 'avatars/royalcrown.webp', newUntil: NEW },
    { id: 'avatar.gorilla', type: 'avatar', name: 'Gorille Boss', desc: 'Lunettes noires, aucune émotion.', rarity: 'epic', source: 'Boutique · diamants', price: { diamonds: 110 }, art: 'avatars/gorilla.webp', newUntil: NEW },
    { id: 'avatar.lightcrown', type: 'avatar', name: 'Couronne de Lumière', desc: 'Une couronne d’énergie pure.', rarity: 'legendary', source: 'Boutique · diamants', price: { diamonds: 200 }, art: 'avatars/lightcrown.webp', newUntil: NEW },
    { id: 'avatar.skull', type: 'avatar', name: 'Roi Crâne', desc: 'Il règne encore sur les étages oubliés.', rarity: 'legendary', source: 'Boutique · diamants', price: { diamonds: 250 }, art: 'avatars/skull.webp', newUntil: NEW },
    { id: 'avatar.dragon', type: 'avatar', name: 'Dragon d’Ombre', desc: 'Ses yeux violets veillent sur la plus haute tour.', rarity: 'legendary', source: 'Boutique · diamants', price: { diamonds: 300 }, art: 'avatars/dragon.webp', newUntil: NEW },
    { id: 'avatar.emblem', type: 'avatar', name: 'Emblème d’Or', desc: 'L’emblème des fortunes bâties étage par étage.', rarity: 'legendary', source: 'Boutique · diamants', price: { diamonds: 350 }, art: 'avatars/emblem.webp', newUntil: NEW },
    // original collection — retired, kept by the players who own it (ids are stable)
    { id: 'avatar.orbit', type: 'avatar', name: 'Orbite', desc: 'Insigne de départ.', rarity: 'common', source: 'Collection d’origine', retired: true },
    { id: 'avatar.tower', type: 'avatar', name: 'Tour', desc: 'Insigne de départ.', rarity: 'common', source: 'Collection d’origine', retired: true },
    { id: 'avatar.comet', type: 'avatar', name: 'Comète', desc: 'Insigne de départ.', rarity: 'common', source: 'Collection d’origine', retired: true },
    { id: 'avatar.ring', type: 'avatar', name: 'Anneau', desc: 'Insigne de départ.', rarity: 'common', source: 'Collection d’origine', retired: true },
    { id: 'avatar.helmet', type: 'avatar', name: 'Pilote', desc: 'Le casque des équipes de montage orbital.', rarity: 'rare', source: 'Collection d’origine', retired: true },
    { id: 'avatar.crane', type: 'avatar', name: 'Grue', desc: 'Pour celles et ceux qui ne s’arrêtent jamais de construire.', rarity: 'rare', source: 'Collection d’origine', retired: true },
    { id: 'avatar.crystal', type: 'avatar', name: 'Cristal', desc: 'Taillé dans un cristal d’énergie.', rarity: 'rare', source: 'Collection d’origine', retired: true },
    { id: 'avatar.station', type: 'avatar', name: 'Station', desc: 'Une station en orbite basse.', rarity: 'epic', source: 'Collection d’origine', retired: true },
    { id: 'avatar.nova', type: 'avatar', name: 'Nova', desc: 'L’éclat d’une étoile naissante.', rarity: 'epic', source: 'Collection d’origine', retired: true },
    { id: 'avatar.architect', type: 'avatar', name: 'Architecte', desc: 'Le compas des grands bâtisseurs.', rarity: 'epic', source: 'Collection d’origine', retired: true },
    { id: 'avatar.crown', type: 'avatar', name: 'Couronne', desc: 'Réservé aux légendes.', rarity: 'legendary', source: 'Collection d’origine', retired: true },
    { id: 'avatar.eclipse', type: 'avatar', name: 'Éclipse', desc: 'Atteindre 100 étages.', rarity: 'legendary', source: 'Collection d’origine', retired: true },
    { id: 'avatar.photo', type: 'avatar', name: 'Ma photo', desc: 'Votre propre photo, gardée sur l’appareil.', rarity: 'common', source: 'Importer une photo', starter: true },
    // ---------------------------------------------------------------- frames
    // Premium frame collection (Dec. 2026) — rendered by tools/art/frames.py (masters: art/frames/*.png,
    // runtime: static/frames/*.webp). Every art frame shares the same 300/1024 inner radius: adding a
    // new one only needs an image + a catalogue line.
    { id: 'frame.silverline', type: 'frame', name: 'Argent', desc: 'Argent poli, filet gravé et quatre rivets.', rarity: 'common', source: 'Succès « Premier chantier »', price: { coins: 600 }, art: 'frames/silver.webp', newUntil: NEW },
    { id: 'frame.nature', type: 'frame', name: 'Nature', desc: 'Bois veiné, lianes et feuillage.', rarity: 'uncommon', source: 'Succès « Habitué »', price: { coins: 1200 }, art: 'frames/nature.webp', newUntil: NEW },
    { id: 'frame.azure', type: 'frame', name: 'Azur', desc: 'Métal bleu, rainure lumineuse et saphirs.', rarity: 'rare', source: 'Boutique', price: { diamonds: 60 }, art: 'frames/azure.webp', newUntil: NEW },
    { id: 'frame.hivernal', type: 'frame', name: 'Hivernal', desc: 'Glace vive, cristaux de givre et flocons.', rarity: 'rare', source: 'Succès « Résident »', price: { diamonds: 70 }, art: 'frames/hivernal.webp', newUntil: NEW },
    { id: 'frame.cyber', type: 'frame', name: 'Cyber', desc: 'Néons, circuits et pixels en fuite.', rarity: 'rare', source: 'Succès « Main sûre »', price: { diamonds: 80 }, art: 'frames/cyber.webp', newUntil: NEW },
    { id: 'frame.amethyst', type: 'frame', name: 'Améthyste', desc: 'Couronne de cristaux violets taillés.', rarity: 'epic', source: 'Boutique', price: { diamonds: 120 }, art: 'frames/amethyst.webp', newUntil: NEW },
    { id: 'frame.spatial', type: 'frame', name: 'Spatial', desc: 'Un anneau cosmique et ses planètes en orbite.', rarity: 'epic', source: 'Succès « Au-delà des nuages »', price: { diamonds: 140 }, art: 'frames/spatial.webp', newUntil: NEW },
    { id: 'frame.infernal', type: 'frame', name: 'Infernal', desc: 'Métal incandescent et flammes vives.', rarity: 'epic', source: 'Boutique', price: { diamonds: 150 }, art: 'frames/infernal.webp', newUntil: NEW },
    { id: 'frame.regal', type: 'frame', name: 'Or royal', desc: 'Or perlé, lauriers et couronne.', rarity: 'legendary', source: 'Boutique', price: { diamonds: 260 }, art: 'frames/regal.webp', newUntil: NEW },
    { id: 'frame.starry', type: 'frame', name: 'Étoilé', desc: 'Or constellé d’étoiles scintillantes.', rarity: 'legendary', source: 'Succès « Perfection »', price: { diamonds: 280 }, art: 'frames/starry.webp', newUntil: NEW },
    { id: 'frame.prism', type: 'frame', name: 'Cristal irisé', desc: 'Cristaux transparents aux reflets d’arc-en-ciel.', rarity: 'legendary', source: 'Boutique', price: { diamonds: 300 }, art: 'frames/prism.webp', newUntil: NEW },
    { id: 'frame.royal', type: 'frame', name: 'Royal', desc: 'Couronne, émail rouge, velours et pierres précieuses.', rarity: 'mythic', source: 'Boutique', price: { diamonds: 450 }, art: 'frames/royal.webp', newUntil: NEW },
    { id: 'frame.none', type: 'frame', name: 'Sans cadre', desc: '', rarity: 'common', source: 'Départ', starter: true },
    { id: 'frame.steel', type: 'frame', name: 'Acier', desc: 'Un anneau d’acier brossé.', rarity: 'common', source: 'Niveau 2', price: { coins: 800 } },
    { id: 'frame.neon', type: 'frame', name: 'Néon', desc: 'Un halo violet lumineux.', rarity: 'rare', source: 'Niveau 5', price: { coins: 1800 } },
    { id: 'frame.orbit', type: 'frame', name: 'Orbital', desc: 'Une orbite en rotation lente.', rarity: 'rare', source: 'Courrier hebdomadaire', price: { coins: 2000 } },
    { id: 'frame.crystal', type: 'frame', name: 'Cristal', desc: 'Des facettes de cristal glacé.', rarity: 'epic', source: 'Niveau 12', price: { diamonds: 80 } },
    { id: 'frame.gold', type: 'frame', name: 'Or', desc: 'Or massif poli.', rarity: 'epic', source: 'Niveau 20', price: { diamonds: 90 } },
    { id: 'frame.aurora', type: 'frame', name: 'Aurore', desc: 'Les couleurs d’une aurore en mouvement.', rarity: 'legendary', source: 'Succès « Légendaire »' },
    { id: 'frame.legend', type: 'frame', name: 'Légende', desc: 'Le cadre des architectes légendaires.', rarity: 'legendary', source: 'Niveau 30' },
    { id: 'frame.frost', type: 'frame', name: 'Givre', desc: 'Un cadre givré, disponible cet hiver seulement.', rarity: 'epic', source: 'Boutique d’hiver', price: { diamonds: 70 }, limited: XMAS, newUntil: NEW },
    // ---------------------------------------------------------------- banners
    // Illustrated collection (Dec. 2026) — static/banners/*.webp (tools/art/banners.py)
    { id: 'banner.sunsetcity', type: 'banner', name: 'Ville au coucher', desc: 'Les tours se découpent sur un soleil orangé.', rarity: 'common', source: 'Boutique', price: { coins: 500 }, art: 'banners/sunsetcity.webp', newUntil: NEW },
    { id: 'banner.calmsky', type: 'banner', name: 'Ciel calme', desc: 'Un bleu limpide et des nuages paresseux.', rarity: 'common', source: 'Boutique', price: { coins: 500 }, art: 'banners/calmsky.webp', newUntil: NEW },
    { id: 'banner.meadow', type: 'banner', name: 'Nature douce', desc: 'Collines vertes et grands arbres.', rarity: 'common', source: 'Boutique', price: { coins: 500 }, art: 'banners/meadow.webp', newUntil: NEW },
    { id: 'banner.tropical', type: 'banner', name: 'Plage tropicale', desc: 'Lagon turquoise entre deux palmiers.', rarity: 'uncommon', source: 'Calendrier, 3ᵉ semaine', price: { coins: 1000 }, art: 'banners/tropical.webp', newUntil: NEW },
    { id: 'banner.mountains', type: 'banner', name: 'Montagnes', desc: 'Des sommets violets au crépuscule.', rarity: 'uncommon', source: 'Niveau 22', price: { coins: 1000 }, art: 'banners/mountains.webp', newUntil: NEW },
    { id: 'banner.bamboo', type: 'banner', name: 'Bambou Zen', desc: 'Une forêt de bambous baignée de lumière.', rarity: 'uncommon', source: 'Boutique', price: { coins: 1000 }, art: 'banners/bamboo.webp', newUntil: NEW },
    { id: 'banner.cosmos', type: 'banner', name: 'Espace infini', desc: 'Planètes et nébuleuses à perte de vue.', rarity: 'rare', source: 'Niveau 27', price: { diamonds: 50 }, art: 'banners/cosmos.webp', newUntil: NEW },
    { id: 'banner.wintermagic', type: 'banner', name: 'Hiver magique', desc: 'Flocons géants sur une forêt enneigée.', rarity: 'rare', source: 'Boutique', price: { diamonds: 50 }, art: 'banners/wintermagic.webp', newUntil: NEW },
    { id: 'banner.neoncity', type: 'banner', name: 'Ville néon', desc: 'Gratte-ciel et grande roue sous les néons.', rarity: 'rare', source: 'Boutique', price: { diamonds: 50 }, art: 'banners/neoncity.webp', newUntil: NEW },
    { id: 'banner.sakura', type: 'banner', name: 'Cerisiers en fleurs', desc: 'Une pluie de pétales roses.', rarity: 'epic', source: 'Boutique', price: { diamonds: 150 }, art: 'banners/sakura.webp', newUntil: NEW },
    { id: 'banner.goldendragon', type: 'banner', name: 'Dragon céleste', desc: 'Un dragon d’or traverse les nuages.', rarity: 'legendary', source: 'Boutique', price: { diamonds: 300 }, art: 'banners/goldendragon.webp', newUntil: NEW },
    { id: 'banner.borealis', type: 'banner', name: 'Aurores boréales', desc: 'Des voiles de lumière au-dessus des pins.', rarity: 'mythic', source: 'Boutique', price: { diamonds: 500 }, art: 'banners/borealis.webp', newUntil: NEW },
    { id: 'banner.nebula', type: 'banner', name: 'Nébuleuse', desc: '', rarity: 'common', source: 'Départ', starter: true },
    { id: 'banner.dusk', type: 'banner', name: 'Crépuscule', desc: '', rarity: 'common', source: 'Départ', starter: true },
    { id: 'banner.skyline', type: 'banner', name: 'Skyline', desc: 'Une ville au crépuscule.', rarity: 'uncommon', source: 'Niveau 6', price: { coins: 1500 } },
    { id: 'banner.rings', type: 'banner', name: 'Anneaux', desc: 'Les anneaux d’une géante gazeuse.', rarity: 'uncommon', source: 'Calendrier', price: { coins: 2000 } },
    { id: 'banner.aurora', type: 'banner', name: 'Aurore', desc: 'Une aurore qui ondule doucement.', rarity: 'epic', source: 'Niveau 15', price: { diamonds: 80 } },
    { id: 'banner.gold', type: 'banner', name: 'Âge d’or', desc: 'Lumière dorée.', rarity: 'epic', source: 'Succès « 1 000 étages »', price: { diamonds: 90 } },
    { id: 'banner.void', type: 'banner', name: 'Vide stellaire', desc: 'Le silence entre les étoiles.', rarity: 'legendary', source: 'Niveau 25' },
    { id: 'banner.winter', type: 'banner', name: 'Nuit d’hiver', desc: 'Neige sur la ville, édition limitée.', rarity: 'rare', source: 'Événement Hiver 2026', price: { diamonds: 60 }, limited: XMAS, newUntil: NEW },
    // ---------------------------------------------------------------- titles
    { id: 'title.none', type: 'title', name: 'Aucun titre', desc: '', rarity: 'common', source: 'Départ', starter: true },
    { id: 'title.builder', type: 'title', name: 'Bâtisseur', desc: 'Affiché sous votre pseudo.', rarity: 'common', source: 'Boutique', price: { coins: 600 } },
    { id: 'title.precise', type: 'title', name: 'Œil de lynx', desc: 'Pour les amateurs de précision.', rarity: 'rare', source: 'Boutique', price: { coins: 1500 } },
    { id: 'title.night', type: 'title', name: 'Architecte nocturne', desc: 'Construit quand la ville dort.', rarity: 'rare', source: 'Boutique', price: { coins: 1800 } },
    { id: 'title.skyline', type: 'title', name: 'Roi de la skyline', desc: 'Votre tour domine l’horizon.', rarity: 'epic', source: 'Boutique', price: { diamonds: 60 } },
    { id: 'title.stellar', type: 'title', name: 'Stellaire', desc: 'Au-delà de l’atmosphère.', rarity: 'epic', source: 'Boutique', price: { diamonds: 70 } },
    { id: 'title.legend', type: 'title', name: 'Légende vivante', desc: 'Le titre le plus convoité.', rarity: 'legendary', source: 'Boutique', price: { diamonds: 150 } },
    { id: 'title.winter', type: 'title', name: 'Esprit de l’hiver', desc: 'Édition limitée, hiver 2026.', rarity: 'rare', source: 'Boutique d’hiver', price: { coins: 1200 }, limited: XMAS, newUntil: NEW },
    // v0.11 — universes: unlocked by the universe's achievements, or bought (coins up to uncommon)
    // v0.12 — Construction mode: exclusive (never sold), for a whole city at 3 stars
    { id: 'title.architect.space', type: 'title', name: 'Architecte du Port', desc: 'Exclusif : le Port de Space City reconstruit à 3 étoiles en Carrière.', rarity: 'legendary', source: 'Carrière · Le Port à 3 étoiles' },
    { id: 'title.architect.metropolis', type: 'title', name: 'Architecte de la Métropole', desc: 'Exclusif : La Métropole du Monde Moderne reconstruite à 3 étoiles en Carrière.', rarity: 'legendary', source: 'Carrière · La Métropole à 3 étoiles' },
    { id: 'title.architect.medieval', type: 'title', name: 'Architecte d’Aubefort', desc: 'Exclusif : Aubefort, la ville du Monde Médiéval, reconstruite à 3 étoiles en Carrière.', rarity: 'legendary', source: 'Carrière · Aubefort à 3 étoiles' },
    { id: 'title.firekeeper', type: 'title', name: 'Gardien du feu', desc: 'Univers Préhistoire.', rarity: 'uncommon', source: 'Succès « Âge de pierre »', price: { coins: 900 }, newUntil: NEW },
    { id: 'title.pioneer', type: 'title', name: 'Pionnier du futur', desc: 'Univers Futuriste.', rarity: 'uncommon', source: 'Succès « Ville de demain »', price: { coins: 900 }, newUntil: NEW },
    { id: 'title.knight', type: 'title', name: 'Chevalier bâtisseur', desc: 'Univers Médiéval.', rarity: 'uncommon', source: 'Succès « Premier donjon »', price: { coins: 900 }, newUntil: NEW },
    // ---------------------------------------------------------------- badges
    { id: 'badge.none', type: 'badge', name: 'Aucun badge', desc: '', rarity: 'common', source: 'Départ', starter: true },
    { id: 'badge.star', type: 'badge', name: 'Étoile', desc: 'Un badge à côté de votre nom.', rarity: 'common', source: 'Boutique', price: { coins: 500 } },
    { id: 'badge.bolt', type: 'badge', name: 'Éclair', desc: 'Pour les mains rapides.', rarity: 'common', source: 'Boutique', price: { coins: 700 } },
    { id: 'badge.diamond', type: 'badge', name: 'Diamant', desc: 'Brille à côté de votre nom.', rarity: 'rare', source: 'Boutique', price: { coins: 1500 } },
    { id: 'badge.flame', type: 'badge', name: 'Flamme', desc: 'Une série qui ne s’éteint pas.', rarity: 'rare', source: 'Boutique', price: { coins: 1600 } },
    { id: 'badge.comet', type: 'badge', name: 'Comète', desc: 'Toujours en mouvement.', rarity: 'epic', source: 'Boutique', price: { diamonds: 50 } },
    { id: 'badge.crown', type: 'badge', name: 'Couronne', desc: 'Le badge des souverains.', rarity: 'legendary', source: 'Boutique', price: { diamonds: 120 } },
    { id: 'badge.snow', type: 'badge', name: 'Flocon', desc: 'Édition limitée, hiver 2026.', rarity: 'rare', source: 'Boutique d’hiver', price: { coins: 900 }, limited: XMAS, newUntil: NEW },
    { id: 'badge.flint', type: 'badge', name: 'Silex', desc: 'Univers Préhistoire.', rarity: 'uncommon', source: 'Succès « Maître du feu »', price: { coins: 1000 }, newUntil: NEW },
    { id: 'badge.orbit', type: 'badge', name: 'Orbite', desc: 'Univers Futuriste.', rarity: 'uncommon', source: 'Succès « Anneau orbital »', price: { coins: 1000 }, newUntil: NEW },
    { id: 'badge.shield', type: 'badge', name: 'Écu', desc: 'Univers Médiéval.', rarity: 'uncommon', source: 'Succès « Rempart »', price: { coins: 1000 }, newUntil: NEW },
    // ---------------------------------------------------------------- tower skins (materials, not colours)
    { id: 'skin.classic', type: 'skin', name: 'Classique', desc: 'Les matériaux d’origine de chaque univers.', rarity: 'common', source: 'Départ', starter: true },
    { id: 'skin.chrome', type: 'skin', name: 'Métal chromé', desc: 'Acier poli miroir, reflets verticaux.', rarity: 'rare', source: 'Boutique', price: { coins: 3000 }, newUntil: NEW },
    { id: 'skin.marble', type: 'skin', name: 'Marbre', desc: 'Marbre blanc veiné, arêtes polies.', rarity: 'rare', source: 'Boutique', price: { coins: 3200 }, newUntil: NEW },
    { id: 'skin.wood', type: 'skin', name: 'Bois ancien', desc: 'Lames de bois patiné, veinage naturel.', rarity: 'rare', source: 'Boutique', price: { coins: 3000 }, newUntil: NEW },
    { id: 'skin.ice', type: 'skin', name: 'Glace', desc: 'Glace translucide, givre et fissures.', rarity: 'rare', source: 'Boutique', price: { coins: 4000 }, newUntil: NEW },
    { id: 'skin.neon', type: 'skin', name: 'Néon', desc: 'Façades sombres, arêtes et fenêtres au néon.', rarity: 'epic', source: 'Niveau 14', price: { diamonds: 100 }, newUntil: NEW },
    { id: 'skin.cyber', type: 'skin', name: 'Cyberpunk', desc: 'Panneaux techniques, bandes lumineuses et enseignes.', rarity: 'epic', source: 'Boutique', price: { diamonds: 120 }, newUntil: NEW },
    { id: 'skin.crystal', type: 'skin', name: 'Cristal', desc: 'Cristal facetté, lumière intérieure.', rarity: 'epic', source: 'Boutique', price: { diamonds: 120 }, newUntil: NEW },
    { id: 'skin.volcanic', type: 'skin', name: 'Volcanique', desc: 'Basalte noir parcouru de lave.', rarity: 'epic', source: 'Boutique', price: { diamonds: 130 }, newUntil: NEW },
    { id: 'skin.gold', type: 'skin', name: 'Or', desc: 'Or massif, reflets chauds.', rarity: 'legendary', source: 'Niveau 20', price: { diamonds: 250 }, newUntil: NEW },
    { id: 'skin.galactic', type: 'skin', name: 'Galactique', desc: 'Une matière sombre où brillent des étoiles.', rarity: 'legendary', source: 'Boutique', price: { diamonds: 280 }, newUntil: NEW },
    { id: 'skin.amber', type: 'skin', name: 'Ambre fossile', desc: 'Résine dorée, bulles et fossiles prisonniers. Univers Préhistoire.', rarity: 'epic', source: 'Boutique', price: { diamonds: 120 }, newUntil: NEW },
    { id: 'skin.holo', type: 'skin', name: 'Holo-céramique', desc: 'Céramique blanche, reflets irisés et joints lumineux. Univers Futuriste.', rarity: 'epic', source: 'Boutique', price: { diamonds: 120 }, newUntil: NEW },
    { id: 'skin.illuminated', type: 'skin', name: 'Enluminure', desc: 'Parchemin, feuille d’or et panneaux bleu et vermillon. Univers Médiéval.', rarity: 'epic', source: 'Boutique', price: { diamonds: 120 }, newUntil: NEW },
    // ---------------------------------------------------------------- effects
    { id: 'fxb.classic', type: 'fxBuild', name: 'Impulsion classique', desc: 'Un cercle lumineux s’ouvre autour de la case et des étincelles s’élèvent.', rarity: 'common', source: 'Départ', starter: true },
    { id: 'fxb.gold', type: 'fxBuild', name: 'Boost de construction', desc: 'Des chevrons dorés jaillissent de la case dans un éclat ambré.', rarity: 'common', source: 'Boutique', price: { coins: 2000 } },
    { id: 'fxb.prism', type: 'fxBuild', name: 'Prisme cristallin', desc: 'Des cristaux surgissent autour de la case, une onde prismatique, puis ils éclatent en paillettes.', rarity: 'epic', source: 'Boutique', price: { diamonds: 80 } },
    { id: 'fxb.plasma', type: 'fxBuild', name: 'Fusion stellaire', desc: 'Pilier de lumière, anneaux d’énergie, onde de choc et pluie d’étincelles dorées.', rarity: 'legendary', source: 'Boutique', price: { diamonds: 90 } },
    { id: 'fxb.flint', type: 'fxBuild', name: 'Onde orbitale', desc: 'Des anneaux d’énergie bleu-violet tournent autour de la case, portés par des comètes.', rarity: 'rare', source: 'Succès « Seigneur des volcans »', price: { diamonds: 60 }, newUntil: NEW },
    { id: 'fxb.holo', type: 'fxBuild', name: 'Grille holographique', desc: 'Une trame hexagonale cyan se déploie et un balayage lumineux remonte la tour.', rarity: 'rare', source: 'Succès « Stratosphère »', price: { diamonds: 60 }, newUntil: NEW },
    { id: 'fxb.petals', type: 'fxBuild', name: 'Pluie de pétales', desc: 'Des pétales roses lumineux s’envolent de la case et retombent en tourbillonnant.', rarity: 'rare', source: 'Succès « Citadelle »', price: { diamonds: 60 }, newUntil: NEW },
    // Destruction skins (v0.15): played when a piece falls into the void (cut overhang, missed piece). Ids are the
    // original ones (owners keep them); fxx.embers became legendary (validated). fxx.storm / fxx.cosmic stay out of the
    // daily / weekly rotations so the rotations already scheduled are unchanged.
    { id: 'fxx.classic', type: 'fxBreak', name: 'Explosion de poussière', desc: 'La pièce s’effrite dans un petit nuage de poussière grise et quelques éclats de béton.', rarity: 'common', source: 'Départ', starter: true },
    { id: 'fxx.shatter', type: 'fxBreak', name: 'Éclatement cristallin', desc: 'La pièce se brise en fragments bleus lumineux, avec de fines traînées et une impulsion au centre.', rarity: 'rare', source: 'Boutique', price: { coins: 2200 } },
    { id: 'fxx.embers', type: 'fxBreak', name: 'Explosion volcanique', desc: 'Détonation orange et dorée : fragments incandescents, flammes qui montent et anneau de feu.', rarity: 'legendary', source: 'Boutique', price: { diamonds: 90 } },
    { id: 'fxx.dissolve', type: 'fxBreak', name: 'Énergie végétale', desc: 'Une énergie vert fluorescent enveloppe la pièce, puis feuilles lumineuses et anneau d’énergie jaillissent.', rarity: 'epic', source: 'Boutique', price: { diamonds: 80 } },
    { id: 'fxx.storm', type: 'fxBreak', name: 'Électrique dimensionnelle', desc: 'Décharge violette et bleue, éclairs, fragments cristallins et portail d’énergie qui s’ouvre sous la pièce.', rarity: 'mythic', source: 'Boutique', price: { diamonds: 150 }, newUntil: NEW, noRotation: true },
    { id: 'fxx.cosmic', type: 'fxBreak', name: 'Cosmique dorée', desc: 'Flash central, anneau cosmique doré, grandes étoiles scintillantes et poussière d’étoiles rose et or.', rarity: 'mythic', source: 'Boutique', price: { diamonds: 200 }, newUntil: NEW, noRotation: true },
    { id: 'fxw.classic', type: 'fxWin', name: 'Classique', desc: 'Onde dorée au passage du record.', rarity: 'common', source: 'Départ', starter: true },
    { id: 'fxw.fireworks', type: 'fxWin', name: 'Feu d’artifice', desc: 'Un feu d’artifice quand vous battez votre record.', rarity: 'epic', source: 'Boutique', price: { diamonds: 90 } },
    { id: 'fxw.goldrain', type: 'fxWin', name: 'Pluie d’or', desc: 'Une pluie d’or au passage du record.', rarity: 'epic', source: 'Boutique', price: { diamonds: 90 } },
    { id: 'fxw.snow', type: 'fxWin', name: 'Neige', desc: 'Une averse de flocons, édition limitée.', rarity: 'rare', source: 'Boutique d’hiver', price: { coins: 2500 }, limited: XMAS, newUntil: NEW },
    // ---------------------------------------------------------------- themes (playable worlds)
    { id: 'theme.space', type: 'theme', name: 'Space City', desc: 'Une métropole orbitale sous une géante gazeuse violette.', rarity: 'common', source: 'Départ', starter: true, world: 'world.space' },
    { id: 'theme.metropolis', type: 'theme', name: 'Ville moderne', desc: 'Gratte-ciel de verre, terrasses et coucher de soleil. Au-dessus des nuages, la nuit tombe.', rarity: 'epic', source: 'Niveau 12', price: { coins: 6000 }, world: 'world.metropolis', newUntil: NEW },
    { id: 'theme.dino', type: 'theme', name: 'Préhistoire', desc: 'Pierre, bois et peaux dans une vallée volcanique. Au-dessus des nuages, crépuscule et étoiles filantes.', rarity: 'epic', source: 'Niveau 18', price: { coins: 6000 }, world: 'world.dino', newUntil: NEW },
    { id: 'theme.cyber', type: 'theme', name: 'Futuriste', desc: 'Une ville de demain lumineuse : tours blanches, capsules volantes, maglev. Au-dessus des nuages, un anneau orbital.', rarity: 'epic', source: 'Niveau 24', price: { coins: 6000 }, world: 'world.cyber', newUntil: NEW },
    { id: 'theme.medieval', type: 'theme', name: 'Médiéval', desc: 'Un royaume à l’heure dorée : remparts, colombages, bannières et vitraux. Au-dessus des nuages, un croissant de lune.', rarity: 'epic', source: 'Niveau 30', price: { coins: 6000 }, world: 'world.medieval', newUntil: NEW },
    // ---------------------------------------------------------------- bonuses (consumables)
    { id: 'bonus.revive', type: 'bonus', name: 'Seconde chance', desc: 'Après une erreur fatale, la tour recule de 5 étages et la partie continue. 1 utilisation par partie.', rarity: 'epic', source: 'Courrier, missions', price: { diamonds: 15 } },
    { id: 'bonus.slow', type: 'bonus', name: 'Ralentissement', desc: 'Ralentit le bloc de 35 % pendant les 5 prochains étages.', rarity: 'common', source: 'Missions, calendrier', price: { coins: 150 } },
    { id: 'bonus.shield', type: 'bonus', name: 'Bouclier', desc: 'Activé au départ : annule automatiquement la première erreur fatale.', rarity: 'rare', source: 'Missions, courrier', price: { coins: 350 } },
    { id: 'bonus.undo', type: 'bonus', name: 'Annulation', desc: 'Revient sur le dernier étage posé et rend sa largeur. 1 fois par étage.', rarity: 'common', source: 'Missions, calendrier', price: { coins: 200 } },
    { id: 'bonus.boost', type: 'bonus', name: 'Multiplicateur', desc: 'Activé au départ : pièces gagnées ×1,5 pendant la partie.', rarity: 'rare', source: 'Niveaux, courrier', price: { coins: 250 } },
];
export const ITEM_BY_ID = new Map(ITEMS.map((i) => [i.id, i]));
export const BONUS_IDS = ['bonus.revive', 'bonus.slow', 'bonus.shield', 'bonus.undo', 'bonus.boost'];
/** Level-up rewards. Levels above the table give diamonds + coins. */
export const LEVEL_REWARDS = {
    2: { coins: 150, items: ['frame.steel'], bonuses: { 'bonus.slow': 2 } },
    3: { coins: 150, items: ['avatar.shades'], bonuses: { 'bonus.undo': 2 } },
    4: { crystals: 5, coins: 100, bonuses: { 'bonus.shield': 1 } },
    5: { coins: 250, items: ['frame.neon'], bonuses: { 'bonus.boost': 1 } },
    6: { crystals: 5, items: ['banner.skyline'] },
    7: { coins: 300, bonuses: { 'bonus.revive': 1 } },
    8: { coins: 200, items: ['avatar.headphones'] },
    9: { crystals: 8, bonuses: { 'bonus.slow': 2, 'bonus.undo': 2 } },
    10: { coins: 400, crystals: 10, items: ['avatar.cat'] },
    11: { coins: 300, bonuses: { 'bonus.shield': 2 } },
    12: { crystals: 8, items: ['frame.crystal', 'theme.metropolis'] },
    13: { coins: 350, bonuses: { 'bonus.boost': 2 } },
    14: { crystals: 10, items: ['skin.neon'] },
    15: { coins: 500, crystals: 10, items: ['banner.aurora'] },
    16: { coins: 400, bonuses: { 'bonus.revive': 1 } },
    17: { crystals: 12 },
    18: { coins: 400, items: ['avatar.royalcrown', 'theme.dino'] },
    19: { crystals: 12, bonuses: { 'bonus.shield': 2 } },
    20: { coins: 800, crystals: 20, items: ['frame.gold', 'skin.gold'] },
    21: { coins: 450 }, 22: { crystals: 14, items: ['banner.mountains'] }, 23: { coins: 500 }, 24: { crystals: 15, items: ['theme.cyber'] },
    25: { coins: 800, crystals: 20, items: ['banner.void'] },
    26: { coins: 550 }, 27: { crystals: 16, items: ['banner.cosmos'] }, 28: { coins: 600 }, 29: { crystals: 18 },
    30: { coins: 1500, crystals: 80, items: ['frame.legend', 'theme.medieval'] }, // légendaires: diamonds only
};
export function levelReward(level) {
    return LEVEL_REWARDS[level] ?? { coins: 500, crystals: 10 };
}
/** Compensation when an item is granted twice (e.g. from two sources). */
export const DUPLICATE_COINS = { common: 100, uncommon: 175, rare: 250, epic: 500, legendary: 1000, mythic: 2000 };
export const TYPE_LABEL = {
    avatar: 'Avatar', frame: 'Cadre', banner: 'Bannière', title: 'Titre', badge: 'Badge',
    skin: 'Skin de tour', fxBuild: 'Effet de construction · pose parfaite', fxBreak: 'Effet de destruction', fxWin: 'Effet de victoire',
    theme: 'Thème', bonus: 'Bonus',
};
