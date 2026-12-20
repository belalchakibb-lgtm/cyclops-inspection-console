/* CYCLOPS "Build the equipment": a gate valve, a crane hook block and an angle-beam UT probe in 3D. Explore each part
   (what it does, what the inspector looks at), take the equipment apart in a logical order, then build it again.
   The order follows from which part holds or covers which (needs). Every part can also be chosen from the list, so
   the game works with a keyboard and without 3D. Training models, simplified and not to scale: real maintenance
   follows the manufacturer's instructions.   window.CYBUILD = { open(key), EQUIP } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (p) => (Array.isArray(p) ? L(p[0], p[1]) : p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PI = Math.PI;

  // part: n name, f function, c what the inspector checks, needs = parts fitted before it, out = direction it comes out
  const EQUIP = {
    valve: {
      icon: '🚰', n: ['Gate valve', 'Robinet-vanne'], at: 1.42, far: 2, dist: 6.9,
      intro: ['Opens or closes a pipe completely. The body is cut open so you can see inside.', 'Ouvre ou ferme complètement une tuyauterie. Le corps est coupé pour voir l’intérieur.'],
      parts: [
        { id: 'body', n: ['Body', 'Corps'], needs: [], out: [0, 0, 0], f: ['Holds the pressure and connects the valve to the pipe.', 'Contient la pression et relie le robinet à la tuyauterie.'], c: ['Wall thickness, corrosion, cracks, flange faces, marking.', 'Épaisseur, corrosion, fissures, faces de brides, marquage.'],
          make: (B) => { B.ring(0.5, 0.62, 2.2, 'paint', [0, 0, 0], 'x', true); for (const s of [-1, 1]) B.ring(0.5, 0.95, 0.16, 'paint', [s * 1.1, 0, 0], 'x', true); B.ring(0.42, 0.54, 0.62, 'paint', [0, 0.84, 0], 'y', true); B.ring(0.42, 0.78, 0.12, 'paint', [0, 1.19, 0], 'y'); } },
        { id: 'seats', n: ['Seat rings', 'Sièges'], needs: ['body'], out: [0, -0.2, 1.7], f: ['Two smooth rings. The wedge presses on them to stop the flow.', 'Deux bagues lisses. L’opercule appuie dessus pour arrêter le fluide.'], c: ['Scratches, erosion, wire-drawing: they make the valve leak.', 'Rayures, érosion, passages de fluide : ils font fuir le robinet.'],
          make: (B) => { for (const s of [-1, 1]) B.ring(0.37, 0.5, 0.08, 'brass', [s * 0.21, 0, 0], 'x'); } },
        { id: 'wedge', n: ['Wedge (gate)', 'Opercule (coin)'], needs: ['seats'], out: [0, 0, 1.9], f: ['Goes down between the seats to close, and up into the bonnet to open.', 'Descend entre les sièges pour fermer, remonte dans le chapeau pour ouvrir.'], c: ['Wear of the sealing faces, cracks, play on the stem.', 'Usure des portées, fissures, jeu sur la tige.'],
          make: (B) => { B.cyl(0.45, 0.45, 0.3, 'steel', [0, 0, 0], [0, 0, PI / 2]); B.box(0.26, 0.2, 0.3, 'steel', [0, 0.47, 0]); } },
        { id: 'stem', n: ['Stem', 'Tige'], needs: ['wedge'], out: [2.6, 0, -0.5], via: [0, 2.2, 0], f: ['The threaded rod that lifts and lowers the wedge.', 'La tige filetée qui monte et descend l’opercule.'], c: ['Straightness, threads, corrosion where the packing rubs.', 'Rectitude, filetage, corrosion au niveau de la garniture.'],
          make: (B) => { B.cyl(0.055, 0.055, 2.35, 'shiny', [0, 1.7, 0]); for (let i = 0; i < 14; i++) B.torus(0.055, 0.012, 'shiny', [0, 2.2 + i * 0.045, 0], [PI / 2, 0, 0]); } },
        { id: 'gasket', n: ['Body-bonnet gasket', 'Joint corps-chapeau'], needs: ['body', 'stem'], out: [0, 0.7, 0], via: [0, 2.2, 0], f: ['Seals the joint between the body and the bonnet.', 'Assure l’étanchéité entre le corps et le chapeau.'], c: ['Right type and rating, new after each opening, clean faces.', 'Bon type et bonne classe, neuf après chaque ouverture, faces propres.'],
          make: (B) => B.ring(0.44, 0.74, 0.04, 'gasket', [0, 1.27, 0], 'y') },
        { id: 'bonnet', n: ['Bonnet and yoke', 'Chapeau et arcade'], needs: ['gasket', 'stem'], out: [0, 1.5, 0], f: ['The pressure-holding cover. Its yoke guides the stem.', 'Le couvercle sous pression. Son arcade guide la tige.'], c: ['Cracks, corrosion, leaks at the joint.', 'Fissures, corrosion, fuites au joint.'],
          make: (B) => { B.ring(0.09, 0.78, 0.12, 'paint', [0, 1.35, 0], 'y'); B.lathe([[0.5, 1.41], [0.3, 1.58], [0.25, 1.72], [0.25, 1.98], [0.15, 1.98], [0.15, 1.68], [0.08, 1.66], [0.08, 1.5], [0.4, 1.41]], 'paint'); for (const s of [-1, 1]) B.box(0.09, 0.75, 0.16, 'paint', [s * 0.3, 2.22, 0]); B.ring(0.08, 0.36, 0.1, 'paint', [0, 2.58, 0], 'y'); } },
        { id: 'bolts', n: ['Bonnet bolts', 'Boulons du chapeau'], needs: ['bonnet'], out: [-2.4, 0.5, 0], via: [0, 1.6, 0], f: ['Squeeze the bonnet onto the gasket, all with the same force.', 'Serrent le chapeau sur le joint, tous avec la même force.'], c: ['Grade marking, full thread in the nut, corrosion. Tighten in a cross pattern.', 'Marquage de classe, filetage complet dans l’écrou, corrosion. Serrage en croix.'],
          make: (B) => { for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8, x = Math.cos(a) * 0.66, z = Math.sin(a) * 0.66; B.cyl(0.04, 0.04, 0.44, 'shiny', [x, 1.27, z]); B.cyl(0.085, 0.085, 0.08, 'shiny', [x, 1.45, z], null, 6); B.cyl(0.085, 0.085, 0.08, 'shiny', [x, 1.09, z], null, 6); } } },
        { id: 'packing', n: ['Packing rings', 'Garniture (presse-étoupe)'], needs: ['bonnet'], out: [1.3, 1.9, 0.3], via: [0, 1, 0], f: ['Soft rings around the stem. They let it move without leaking.', 'Anneaux souples autour de la tige. Elle bouge sans fuir.'], c: ['Leaks at the stem, rings hardened or missing.', 'Fuites à la tige, anneaux durcis ou manquants.'],
          make: (B) => { for (let i = 0; i < 4; i++) B.torus(0.105, 0.035, 'black', [0, 1.72 + i * 0.062, 0], [PI / 2, 0, 0]); } },
        { id: 'gland', n: ['Gland', 'Fouloir'], needs: ['packing'], out: [-1.3, 1.9, 0.3], via: [0, 0.9, 0], f: ['Presses the packing so that it seals around the stem.', 'Comprime la garniture pour qu’elle étanche la tige.'], c: ['Tightened evenly, some travel left, nuts present.', 'Serrage égal, course restante, écrous présents.'],
          make: (B) => { B.ring(0.07, 0.14, 0.12, 'brass', [0, 1.99, 0], 'y'); B.box(0.5, 0.05, 0.2, 'brass', [0, 2.07, 0]); for (const s of [-1, 1]) { B.cyl(0.025, 0.025, 0.22, 'shiny', [s * 0.2, 2.05, 0]); B.cyl(0.05, 0.05, 0.05, 'shiny', [s * 0.2, 2.12, 0], null, 6); } } },
        { id: 'wheel', n: ['Handwheel', 'Volant'], needs: ['gland'], out: [0, 2, 0], f: ['Turned by hand to move the stem. Usually clockwise to close.', 'Tourné à la main pour déplacer la tige. En général, sens horaire pour fermer.'], c: ['Present, not cracked, nut tight, position indicated.', 'Présent, non fissuré, écrou serré, position indiquée.'],
          make: (B) => { B.torus(0.62, 0.055, 'red', [0, 2.78, 0], [PI / 2, 0, 0]); for (let i = 0; i < 4; i++) B.cyl(0.035, 0.035, 0.6, 'red', [Math.cos(i * PI / 2) * 0.32, 2.78, Math.sin(i * PI / 2) * 0.32], [PI / 2, 0, PI / 2 - i * PI / 2]); B.cyl(0.13, 0.13, 0.14, 'red', [0, 2.78, 0]); B.cyl(0.1, 0.1, 0.08, 'shiny', [0, 2.89, 0], null, 6); } }
      ]
    },
    hook: {
      icon: '🪝', n: ['Crane hook block', 'Moufle de pont roulant'], at: 0.75, far: 1.1, dist: 7.6,
      intro: ['Carries the load. The hook must turn freely but never come loose.', 'Porte la charge. Le crochet doit tourner librement sans jamais se détacher.'],
      parts: [
        { id: 'hook', n: ['Hook', 'Crochet'], needs: [], out: [0, 0, 0], f: ['Forged steel: it bends before it breaks, which gives a warning.', 'Acier forgé : il plie avant de casser, ce qui avertit.'], c: ['Throat opening compared with the new size, wear in the bowl, twist, cracks (MT or PT), marking.', 'Ouverture par rapport à l’état neuf, usure au fond, torsion, fissures (MT ou PT), marquage.'],
          make: (B) => { B.cyl(0.13, 0.13, 0.95, 'steel', [0, 0.46, 0]); for (let i = 0; i < 6; i++) B.torus(0.13, 0.014, 'steel', [0, 0.68 + i * 0.045, 0], [PI / 2, 0, 0]); B.tube([[0, 0.05, 0], [0.04, -0.18, 0], [0.32, -0.42, 0], [0.5, -0.82, 0], [0.34, -1.2, 0], [0, -1.35, 0], [-0.36, -1.22, 0], [-0.56, -0.9, 0], [-0.58, -0.66, 0]], 0.17, 'steel'); B.cyl(0.07, 0.17, 0.26, 'steel', [-0.59, -0.54, 0]); } },
        { id: 'latch', n: ['Safety latch', 'Linguet de sécurité'], needs: ['hook'], out: [-1.5, 0.1, 0.5], f: ['Stops a slack sling from jumping out of the hook.', 'Empêche une élingue détendue de sortir du crochet.'], c: ['Present, spring works, closes fully against the tip.', 'Présent, ressort actif, ferme complètement contre le bec.'],
          make: (B) => { B.box(0.74, 0.06, 0.2, 'yellow', [-0.24, -0.37, 0], [0, 0, 0.42]); B.cyl(0.05, 0.05, 0.36, 'shiny', [0.07, -0.22, 0], [PI / 2, 0, 0]); } },
        { id: 'cross', n: ['Crosshead (trunnion)', 'Traverse (tourillon)'], needs: ['hook'], out: [1.9, 0.2, 0], f: ['The beam that carries the hook and lets it swing.', 'La traverse qui porte le crochet et lui permet de basculer.'], c: ['Wear of the trunnions, cracks at the changes of section.', 'Usure des tourillons, fissures aux changements de section.'],
          make: (B) => { B.ring(0.145, 0.3, 0.26, 'dark', [0, 0.32, 0], 'y'); for (const s of [-1, 1]) B.cyl(0.12, 0.12, 0.34, 'dark', [0, 0.32, s * 0.42], [PI / 2, 0, 0]); } },
        { id: 'bearing', n: ['Thrust bearing', 'Butée à billes'], needs: ['cross'], out: [1.7, 1, 0], via: [0, 1.4, 0], f: ['Lets the hook turn while it carries the load.', 'Permet au crochet de tourner sous charge.'], c: ['Turns smoothly by hand, no noise, greased.', 'Rotation douce à la main, sans bruit, graissée.'],
          make: (B) => { B.ring(0.15, 0.26, 0.035, 'shiny', [0, 0.47, 0], 'y'); B.ring(0.15, 0.26, 0.035, 'shiny', [0, 0.57, 0], 'y'); for (let i = 0; i < 10; i++) B.ball(0.04, 'shiny', [Math.cos(i * PI / 5) * 0.205, 0.52, Math.sin(i * PI / 5) * 0.205]); } },
        { id: 'nut', n: ['Hook nut', 'Écrou de crochet'], needs: ['bearing'], out: [0, 1.5, 0], f: ['The whole load hangs on this nut and its thread.', 'Toute la charge est suspendue à cet écrou et à son filetage.'], c: ['Corrosion and damage of the threads, position marks unchanged.', 'Corrosion et état du filetage, repères de position inchangés.'],
          make: (B) => { B.ring(0.13, 0.25, 0.22, 'steel', [0, 0.7, 0], 'y', false, 6); } },
        { id: 'lock', n: ['Nut lock', 'Frein d’écrou'], needs: ['nut'], out: [-1.5, 1.2, 0.4], f: ['Stops the nut from unscrewing when the hook turns.', 'Empêche l’écrou de se dévisser quand le crochet tourne.'], c: ['Present and fixed. A missing lock means: stop using the crane.', 'Présent et fixé. Un frein manquant signifie : arrêt du pont.'],
          make: (B) => { B.cyl(0.03, 0.03, 0.62, 'red', [0, 0.72, 0], [0, 0, PI / 2]); B.ball(0.05, 'red', [0.31, 0.72, 0]); } },
        { id: 'cheeks', n: ['Side plates', 'Flasques'], needs: ['lock'], out: [0, 0.2, 1.9], f: ['Join the crosshead to the sheave pin.', 'Relient la traverse à l’axe de poulie.'], c: ['Deformation, cracks around the holes, loose bolts.', 'Déformation, fissures autour des trous, boulons desserrés.'],
          make: (B) => { for (const s of [-1, 1]) { B.box(0.5, 1.75, 0.07, 'yellow', [0, 1.06, s * 0.44]); B.cyl(0.25, 0.25, 0.07, 'yellow', [0, 1.93, s * 0.44], [PI / 2, 0, 0]); B.cyl(0.25, 0.25, 0.07, 'yellow', [0, 0.2, s * 0.44], [PI / 2, 0, 0]); } } },
        { id: 'sheave', n: ['Sheave', 'Poulie'], needs: ['cheeks'], out: [0, 1.6, 0], f: ['The grooved wheel that guides the rope.', 'La roue à gorge qui guide le câble.'], c: ['Groove wear and rope marks, cracks, free rotation.', 'Usure de la gorge et empreintes du câble, fissures, rotation libre.'],
          make: (B) => { B.lathe([[0.1, -0.12], [0.46, -0.06], [0.64, -0.13], [0.66, -0.09], [0.56, 0], [0.66, 0.09], [0.64, 0.13], [0.46, 0.06], [0.1, 0.12], [0.1, -0.12]], 'steel', [0, 1.85, 0], [PI / 2, 0, 0], true); } },
        { id: 'pin', n: ['Sheave pin and keeper plate', 'Axe de poulie et plaque d’arrêt'], needs: ['sheave'], out: [0, 0, 1.9], f: ['The axle of the sheave. The keeper plate holds it in place.', 'L’axe de la poulie. La plaque d’arrêt le maintient en place.'], c: ['Pin wear, greasing, keeper plate bolted.', 'Usure de l’axe, graissage, plaque d’arrêt boulonnée.'],
          make: (B) => { B.cyl(0.095, 0.095, 1.08, 'shiny', [0, 1.85, 0], [PI / 2, 0, 0]); B.box(0.34, 0.1, 0.04, 'dark', [0, 1.78, 0.51]); for (const s of [-1, 1]) B.cyl(0.03, 0.03, 0.05, 'shiny', [s * 0.13, 1.78, 0.54], [PI / 2, 0, 0], 6); } },
        { id: 'guard', n: ['Sheave guard and load plate', 'Carter et plaque de charge'], needs: ['pin'], out: [0, 1.2, -0.6], f: ['Protects hands and keeps the rope in the groove. Shows the rated load.', 'Protège les mains et garde le câble dans la gorge. Indique la charge maximale.'], c: ['Present, not touching the rope, rated load readable.', 'Présent, sans contact avec le câble, charge lisible.'],
          make: (B) => { B.arc(0.72, 0.76, 0.8, 'yellow', [0, 1.85, 0], 0.15, PI - 0.15); B.label('5 t', 0.36, 0.22, [0, 1.15, 0.482], '#ffffff', '#101522'); } }
      ]
    },
    probe: {
      icon: '📟', n: ['Angle-beam UT probe', 'Traducteur UT d’angle'], at: 1.1, far: 1.5, dist: 5.8,
      intro: ['Sends sound into a weld at an angle. The case is shown transparent.', 'Envoie le son dans la soudure avec un angle. Le boîtier est montré transparent.'],
      parts: [
        { id: 'wedge', n: ['Plastic wedge', 'Sabot en plastique'], needs: [], out: [0, 0, 0], f: ['Tilts the sound so that it enters the steel at the right angle.', 'Incline le son pour qu’il entre dans l’acier avec le bon angle.'], c: ['Wear of the sole: it changes the real angle and the index point.', 'Usure de la semelle : elle change l’angle réel et le point d’émergence.'],
          make: (B) => B.prism([[-1, 0], [1.1, 0], [1.1, 0.5], [0.3, 1.05], [0, 1.05], [-1, 0.2]], 1, 'amber') },
        { id: 'absorber', n: ['Acoustic absorber', 'Absorbant acoustique'], needs: ['wedge'], out: [1.7, 0.5, 0.4], f: ['Swallows the echoes lost inside the wedge, so they do not disturb the screen.', 'Absorbe les échos perdus dans le sabot, pour qu’ils ne gênent pas l’écran.'], c: ['Unwanted signals near the start of the screen with the probe in the air.', 'Signaux parasites au début de l’écran, traducteur en l’air.'],
          make: (B) => { const a = -Math.atan2(0.55, 0.8); B.box(0.9, 0.13, 0.94, 'black', [0.745, 0.84, 0], [0, 0, a]); for (let i = 0; i < 5; i++) B.box(0.05, 0.06, 0.94, 'black', [0.47 + i * 0.145, 1.12 - i * 0.1, 0], [0, 0, a]); } },
        { id: 'crystal', n: ['Piezoelectric crystal', 'Pastille piézoélectrique'], needs: ['wedge'], out: [-1.3, 1.3, 0.3], f: ['Turns an electric pulse into sound, and the returning sound into an electric signal.', 'Transforme l’impulsion électrique en son, et le son de retour en signal électrique.'], c: ['Loss of sensitivity: compare with the reference block and earlier records.', 'Perte de sensibilité : comparer avec le bloc de référence et les relevés précédents.'],
          make: (B) => { const r = [0, 0, Math.atan2(0.85, 1)]; B.cyl(0.37, 0.37, 0.05, 'ceramic', [-0.52, 0.648, 0], r); B.cyl(0.35, 0.35, 0.062, 'gold', [-0.52, 0.648, 0], r); } },
        { id: 'wires', n: ['Electrode wires', 'Fils des électrodes'], needs: ['crystal'], out: [-0.9, 1.7, 0.9], f: ['Carry the signal between the crystal and the connector.', 'Transportent le signal entre la pastille et le connecteur.'], c: ['A signal that comes and goes when you move the cable.', 'Un signal qui va et vient quand on bouge le câble.'],
          make: (B) => { B.tube([[-0.36, 0.86, 0.3], [-0.5, 1.2, 0.46], [0, 1.55, 0.4], [0.46, 1.62, 0.06], [0.5, 1.84, 0.03]], 0.022, 'red'); B.tube([[-0.36, 0.86, -0.3], [-0.5, 1.2, -0.46], [0, 1.55, -0.4], [0.46, 1.62, -0.06], [0.5, 1.84, -0.03]], 0.022, 'blue'); } },
        { id: 'backing', n: ['Backing (damping) block', 'Amortisseur'], needs: ['wires'], out: [-1.7, 0.6, 0.2], f: ['Stops the crystal from ringing. A short pulse separates two close defects better.', 'Empêche la pastille de résonner. Une impulsion courte sépare mieux deux défauts proches.'], c: ['Pulse longer than before: check it on the reference block.', 'Impulsion plus longue qu’avant : à vérifier sur le bloc de référence.'],
          make: (B) => B.cyl(0.34, 0.34, 0.34, 'dark', [-0.65, 0.8, 0], [0, 0, Math.atan2(0.85, 1)]) },
        { id: 'case', n: ['Housing', 'Boîtier'], needs: ['backing', 'absorber'], out: [0, 2, 0], f: ['Protects the inside and shields it from electrical noise.', 'Protège l’intérieur et le blinde contre les parasites électriques.'], c: ['Cracks, dents, couplant getting inside.', 'Fissures, chocs, infiltration de couplant.'],
          make: (B) => { B.box(2.3, 1.55, 1.14, 'glass', [0.05, 1.08, 0]); B.edges(2.3, 1.55, 1.14, [0.05, 1.08, 0]); } },
        { id: 'plug', n: ['Connector', 'Connecteur'], needs: ['case'], out: [0.6, 1.3, 0], f: ['Links the probe to the cable and the instrument.', 'Relie le traducteur au câble et à l’appareil.'], c: ['Clean contacts, no play.', 'Contacts propres, sans jeu.'],
          make: (B) => { B.cyl(0.19, 0.19, 0.07, 'shiny', [0.5, 1.89, 0], null, 6); B.cyl(0.13, 0.13, 0.3, 'gold', [0.5, 2.05, 0]); B.cyl(0.03, 0.03, 0.36, 'shiny', [0.5, 2.06, 0]); } },
        { id: 'label', n: ['Marking plate', 'Plaque de marquage'], needs: ['case'], out: [0, 0.2, 1.4], f: ['Shows the angle, the frequency and the crystal size. The line marks the index point.', 'Indique l’angle, la fréquence et la taille de la pastille. Le trait marque le point d’émergence.'], c: ['It must match the procedure. Measure the real angle on the calibration block.', 'Doit correspondre à la procédure. Mesurer l’angle réel sur le bloc d’étalonnage.'],
          make: (B) => { B.label('60° 4 MHz Ø10', 1.3, 0.34, [0.05, 1.35, 0.585], '#e9eefb', '#101522'); B.box(0.025, 0.3, 0.012, 'red', [0.2, 0.47, 0.58]); } }
      ]
    }
  };

  /* ---------- 3D ---------- */
  let THREE = null, renderer = null, env = null, failed = false;
  function loadThree() {
    if (renderer || failed) return Promise.resolve();
    return (window.__cyThreeMod ||= import(new URL('./vendor/three.module.min.js', document.baseURI).href)).then((m) => {
      THREE = m; if (renderer) return;
      renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
      renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95; renderer.shadowMap.enabled = true;
      const room = new THREE.Scene(), add = (w, h, p, r, k) => { const x = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(k), side: THREE.DoubleSide })); x.position.set(...p); x.rotation.set(...r); room.add(x); };
      room.add(new THREE.Mesh(new THREE.BoxGeometry(20, 10, 20), new THREE.MeshBasicMaterial({ color: 0x39415a, side: THREE.BackSide }))); add(10, 5, [0, 4.9, 0], [PI / 2, 0, 0], 6); add(4, 6, [-9.9, 1, 2], [0, PI / 2, 0], 3); add(4, 6, [9.9, 0, -3], [0, -PI / 2, 0], 2);
      const pm = new THREE.PMREMGenerator(renderer); env = pm.fromScene(room, 0.03).texture; pm.dispose();
    }).catch((e) => { failed = true; console.warn('CYCLOPS build: 3D unavailable', e); });
  }
  const MATS = { steel: [0x9aa5b5, 0.85, 0.38], shiny: [0xdfe5ee, 1, 0.2], dark: [0x4a5468, 0.7, 0.45], paint: [0x2f78c4, 0.25, 0.45], brass: [0xd6a545, 0.95, 0.28], gold: [0xf2c34f, 1, 0.22], red: [0xd63c3c, 0.2, 0.42], yellow: [0xf2b21b, 0.2, 0.48], black: [0x1b1e26, 0.1, 0.85], gasket: [0xd9622b, 0.1, 0.8], ceramic: [0xeae3d2, 0, 0.5], blue: [0x2d6fe0, 0.1, 0.5], amber: [0xffb84d, 0, 0.15, 0.5], glass: [0xbfd4f5, 0.3, 0.15, 0.16] };
  function builder(group) { // small shape helpers; each part owns its materials so it can be highlighted alone
    const mats = {}, mat = (k) => (mats[k] ||= (() => { const [color, metalness, roughness, opacity] = MATS[k]; return new THREE.MeshStandardMaterial({ color, metalness, roughness, side: THREE.DoubleSide, ...(opacity ? { transparent: true, opacity, depthWrite: false } : {}) }); })());
    const put = (geo, k, pos, rot) => { const m = new THREE.Mesh(geo, typeof k === 'string' ? mat(k) : k); if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); m.castShadow = !m.material.transparent; m.receiveShadow = true; group.add(m); return m; };
    const sector = (ri, ro, h, a0, a1, seg) => { const s = new THREE.Shape(), full = a1 - a0 > 2 * PI - 0.01; if (seg) { for (let i = 0; i < seg; i++) { const a = i * 2 * PI / seg; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * ro, Math.sin(a) * ro); } s.closePath(); } else if (full) s.absarc(0, 0, ro, 0, 2 * PI); else { s.absarc(0, 0, ro, a0, a1, false); s.absarc(0, 0, ri, a1, a0, true); } if (seg || full) { const p = new THREE.Path(); p.absarc(0, 0, ri, 0, 2 * PI, true); s.holes.push(p); } const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 48 }); g.translate(0, 0, -h / 2); return g; };
    return {
      cyl: (r1, r2, h, k, pos, rot, seg) => put(new THREE.CylinderGeometry(r1, r2, h, seg || 40), k, pos, rot), box: (w, h, d, k, pos, rot) => put(new THREE.BoxGeometry(w, h, d), k, pos, rot), ball: (r, k, pos) => put(new THREE.SphereGeometry(r, 20, 14), k, pos),
      torus: (R, r, k, pos, rot) => put(new THREE.TorusGeometry(R, r, 14, 56), k, pos, rot), tube: (pts, r, k) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 90, r, 18, false), k),
      // ring around the x or y axis; cut = front quarter removed
      ring: (ri, ro, h, k, pos, axis, cut, seg) => { const g = axis === 'x' ? sector(ri, ro, h, cut ? -0.75 * PI : 0, cut ? 0.75 * PI : 2 * PI, seg) : sector(ri, ro, h, cut ? -0.25 * PI : 0, cut ? 1.25 * PI : 2 * PI, seg); if (axis === 'x') g.rotateY(PI / 2); else g.rotateX(-PI / 2); return put(g, k, pos); },
      arc: (ri, ro, w, k, pos, a0, a1) => put(sector(ri, ro, w, a0, a1), k, pos),
      lathe: (pts, k, pos, rot, full) => put(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), 64, full ? 0 : PI / 4, full ? 2 * PI : 1.5 * PI), k, pos, rot),
      prism: (pts, w, k) => { const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false }); g.translate(0, 0, -w / 2); return put(g, k); },
      edges: (w, h, d, pos) => { const e = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), new THREE.LineBasicMaterial({ color: 0x9fc3ff })); e.position.set(...pos); group.add(e); },
      label: (text, w, h, pos, bg, fg) => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w); const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = fg; g.lineWidth = 10; g.strokeRect(8, 8, c.width - 16, c.height - 16); g.fillStyle = fg; g.font = `800 ${Math.min(c.height * 0.6, 900 / text.length)}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, c.width / 2, c.height / 2 + 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; put(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide }), pos); }
    };
  }

  const KEY = 'cyclops-build-v1';
  const best = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } };
  const st = { key: 'valve', mode: 'see', sel: null, explode: 0, fitted: new Set(), err: 0, hints: 0, msg: null, done: null, yaw: 0.5, pitch: 0.28, zoom: 1, shake: null, flash: null, t0: 0 };
  let ui = null, scene = null, camera = null, objs = {}, raf = 0, wasDrag = false;
  const E = () => EQUIP[st.key], part = (id) => E().parts.find((p) => p.id === id);

  function buildScene() {
    if (!renderer || !ui) return; disposeScene();
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x0d1630); scene.environment = env;
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 8, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6 }); scene.add(key, new THREE.HemisphereLight(0xdfe9ff, 0x1a2238, 0.5));
    camera = new THREE.PerspectiveCamera(36, 1.6, 0.05, 80); objs = {}; let low = 9;
    for (const p of E().parts) { const g = new THREE.Group(); g.userData.id = p.id; p.make(builder(g)); scene.add(g); const b = new THREE.Box3().setFromObject(g), c = b.getCenter(new THREE.Vector3()); low = Math.min(low, b.min.y); objs[p.id] = { g, c, half: b.getSize(new THREE.Vector3()).multiplyScalar(0.5), path: [] }; }
    const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 72), new THREE.MeshStandardMaterial({ color: 0x1a2748, roughness: 0.95, metalness: 0 })); floor.rotation.x = -PI / 2; floor.position.y = low - 0.06; floor.receiveShadow = true; scene.add(floor);
    // places around the machine where the loose parts lie, in a mixed but repeatable order
    const loose = E().parts.slice(1), n = loose.length, stepBy = n % 3 ? 3 : n % 4 ? 4 : 5;
    loose.forEach((p, i) => { const a = -PI / 2 + PI + ((i * stepBy) % n) / n * 2 * PI + 0.3, o = objs[p.id]; o.table = new THREE.Vector3(Math.cos(a) * 2.7, low + o.half.y, Math.sin(a) * 2.3).sub(o.c); });
    place(true); size();
  }
  function disposeScene() { if (!scene) return; scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); scene = null; objs = {}; }
  const home = (p) => new THREE.Vector3(0, 0, 0), away = (p) => new THREE.Vector3(...p.out), via = (p) => new THREE.Vector3(...(p.via || p.out));
  function target(p) { if (st.mode === 'see') return away(p).multiplyScalar(st.explode); return st.fitted.has(p.id) ? home(p) : objs[p.id].table; }
  function place(now) { for (const p of E().parts) { const o = objs[p.id]; if (!o) continue; o.path = []; if (now) o.g.position.copy(target(p)); else o.path.push(target(p)); } }

  function size() { if (!renderer || !ui) return; const v = ui.body.querySelector('.cybd-v'); if (!v || !camera) return; const w = v.clientWidth, h = v.clientHeight; if (!w || !h) return; renderer.setPixelRatio(Math.min(1.75, devicePixelRatio || 1)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
  function frame(t) {
    raf = requestAnimationFrame(frame); if (!scene) return;
    for (const p of E().parts) {
      const o = objs[p.id]; if (!o) continue;
      if (o.path.length) { o.g.position.lerp(o.path[0], 0.14); if (o.g.position.distanceTo(o.path[0]) < 0.02) { if (o.path.length === 1) o.g.position.copy(o.path[0]); o.path.shift(); } }
      o.g.rotation.z = st.shake && st.shake.id === p.id && t < st.shake.until ? Math.sin(t / 22) * 0.04 : 0;
      const hot = st.flash && st.flash.id === p.id && t < st.flash.until ? 0.35 + 0.35 * Math.sin(t / 120) : st.sel === p.id ? 0.22 : 0, bad = st.shake && st.shake.id === p.id && t < st.shake.until;
      o.g.traverse((m) => { if (m.material && m.material.emissive) { m.material.emissive.setHex(bad ? 0xff2020 : 0x3da9ff); m.material.emissiveIntensity = bad ? 0.6 : hot; } });
    }
    const spread = st.mode === 'see' ? 1 + st.explode * 0.55 : 1.42, r = E().dist * spread * st.zoom * Math.max(1, 1.35 / camera.aspect), y = st.mode === 'see' ? E().at + (E().far - E().at) * st.explode : E().at * 0.55;
    camera.position.set(Math.sin(st.yaw) * Math.cos(st.pitch) * r, y + Math.sin(st.pitch) * r, Math.cos(st.yaw) * Math.cos(st.pitch) * r); camera.lookAt(0, y, 0); renderer.render(scene, camera);
  }
  function pick(e) {
    if (!scene) return null; const r = renderer.domElement.getBoundingClientRect(), ray = new THREE.Raycaster(); ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -((e.clientY - r.top) / r.height * 2 - 1)), camera);
    const hits = ray.intersectObjects(Object.values(objs).map((o) => o.g), true).filter((h) => h.object.isMesh); if (!hits.length) return null;
    const solid = hits.find((h) => !h.object.material.transparent) || hits[0]; let o = solid.object; while (o && !o.userData.id) o = o.parent; return o && o.userData.id;
  }

  /* ---------- game ---------- */
  function start(mode) { Object.assign(st, { mode, sel: null, err: 0, hints: 0, msg: null, done: null, explode: 0, shake: null, flash: null, t0: Date.now(), fitted: new Set(mode === 'build' ? [E().parts[0].id] : E().parts.map((p) => p.id)) }); if (scene) place(false); draw(); }
  // what stops this part from being fitted (build) or removed (apart) now
  const blockers = (id) => (st.mode === 'build' ? part(id).needs.filter((n) => !st.fitted.has(n)) : E().parts.filter((p) => p.needs.includes(id) && st.fitted.has(p.id)).map((p) => p.id));
  const waiting = () => E().parts.slice(1).filter((p) => (st.mode === 'build' ? !st.fitted.has(p.id) : st.fitted.has(p.id)));
  function act(id) {
    if (st.mode === 'see' || st.done) { st.sel = st.sel === id ? null : id; return draw(); }
    const p = part(id), now = performance.now();
    if (id === E().parts[0].id || !waiting().includes(p)) { st.sel = id; st.msg = null; return draw(); }
    const b = blockers(id); st.sel = null; st.flash = null;
    if (b.length) { st.err++; st.shake = { id, until: now + 600 }; const names = b.map((x) => T2(part(x).n)).join(', '); st.msg = ['ko', st.mode === 'build' ? L(`Not yet. First fit: ${names}.`, `Pas encore. D’abord, montez : ${names}.`) : L(`Blocked. First remove: ${names}.`, `Bloqué. D’abord, retirez : ${names}.`)]; return draw(); }
    const o = objs[id];
    if (st.mode === 'build') { st.fitted.add(id); if (o) o.path = [via(p), home(p)]; } else { st.fitted.delete(id); if (o) o.path = [via(p), o.table]; }
    st.msg = ['ok', `${T2(p.n)} : ${T2(p.f)}`];
    if (!waiting().length) finish(); draw();
  }
  function hint() { const p = waiting().find((x) => !blockers(x.id).length); if (!p) return; st.hints++; st.flash = { id: p.id, until: performance.now() + 3500 }; st.msg = ['hint', L('Hint: ', 'Indice : ') + T2(p.n)]; draw(); }
  function finish() {
    const score = Math.max(0, 100 - st.err * 10 - st.hints * 5), stars = score >= 95 ? 3 : score >= 70 ? 2 : 1, secs = Math.round((Date.now() - st.t0) / 1000); st.done = { score, stars, secs };
    const b = best(), k = st.key + ':' + st.mode; if (!(b[k] >= score)) { b[k] = score; try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* storage blocked */ } }
    window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: `build:${st.key}:${st.mode}`, score } }));
  }

  const css = `
.cybd-bar { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; } .cybd-bar button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.cybd-main { display: grid; grid-template-columns: 1fr minmax(260px, 340px); gap: 12px; } .cybd-main > * { min-width: 0; }
.cybd-v { position: relative; height: min(60vh, 560px); min-height: 300px; border: 1px solid var(--line); border-radius: 12px; overflow: hidden; background: #0d1630; } .cybd-v canvas { width: 100%; height: 100%; display: block; touch-action: none; cursor: grab; } .cybd-v p { padding: 20px; color: #aebbe3; }
.cybd-msg { position: absolute; left: 10px; right: 10px; top: 10px; padding: 9px 13px; border-radius: 10px; background: rgba(8, 14, 32, .9); color: #eef3ff; border-left: 5px solid #3da9ff; font-size: 14px; pointer-events: none; } .cybd-msg.ok { border-color: #42d392; } .cybd-msg.ko { border-color: #ff5a5f; } .cybd-msg.hint { border-color: #ffc857; }
.cybd-sl { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 8px; font-size: 13px; } .cybd-sl input { flex: 1; accent-color: var(--accent); }
.cybd-side { display: grid; gap: 8px; align-content: start; } .cybd-list { display: grid; gap: 5px; } .cybd-list button { text-align: left; padding: 9px 11px; min-height: 42px; } .cybd-list button.on { border-color: var(--blue); background: rgba(61, 169, 255, .18); } .cybd-list button.done { opacity: .6; border-color: #42c991; }
.cybd-info, .cybd-win { border: 1px solid var(--line); border-radius: 10px; padding: 10px 13px; background: var(--panel); } .cybd-info h3, .cybd-win h3 { margin: 0 0 4px; font-size: 1.02rem; } .cybd-info p, .cybd-win p { margin: 4px 0; font-size: 14px; } .cybd-win { border-color: #42c991; text-align: center; } .cybd-win b { font-size: 1.7rem; }
.cybd-note { color: var(--muted); font-size: 12px; margin-top: 10px; }
@media (max-width: 820px) { .cybd-main { grid-template-columns: minmax(0, 1fr); } .cybd-v { height: 44vh; } .cybd-list { grid-template-columns: repeat(2, minmax(0, 1fr)); } .cybd-list button { overflow-wrap: anywhere; } }
`;
  function draw() {
    if (!ui) return; const b = best(), e = E(), sel = st.sel && part(st.sel), total = e.parts.length - 1, left = waiting().length;
    ui.body.querySelector('.cybd-eq').innerHTML = Object.entries(EQUIP).map(([k, x]) => `<button type="button" data-bd-eq="${k}" class="${k === st.key ? 'on' : ''}" aria-pressed="${k === st.key}">${x.icon} ${esc(T2(x.n))}${b[k + ':build'] != null ? ' · ' + '★'.repeat(b[k + ':build'] >= 95 ? 3 : b[k + ':build'] >= 70 ? 2 : 1) : ''}</button>`).join('');
    ui.body.querySelector('.cybd-mode').innerHTML = [['see', '🔍', L('1. Explore', '1. Explorer')], ['apart', '🔧', L('2. Take apart', '2. Démonter')], ['build', '🧩', L('3. Build', '3. Remonter')]].map(([k, i, t]) => `<button type="button" data-bd-mode="${k}" class="${k === st.mode ? 'on' : ''}" aria-pressed="${k === st.mode}">${i} ${t}</button>`).join('');
    const msg = ui.body.querySelector('.cybd-msg'), m = st.msg || ['', st.mode === 'see' ? T2(e.intro) : st.mode === 'apart' ? L('Tap the parts in the right order to remove them.', 'Touchez les pièces dans le bon ordre pour les retirer.') : L('Tap the parts in the right order to fit them.', 'Touchez les pièces dans le bon ordre pour les monter.')]; msg.className = 'cybd-msg ' + m[0]; msg.textContent = m[1];
    ui.body.querySelector('.cybd-sl').innerHTML = st.mode === 'see' ? `<label for="cybd-x">${L('Spread the parts', 'Écarter les pièces')}</label><input id="cybd-x" type="range" min="0" max="100" value="${Math.round(st.explode * 100)}" data-bd-x>` : `<span>${L('Parts left', 'Pièces restantes')}: <b>${left}/${total}</b> · ${L('mistakes', 'erreurs')}: <b>${st.err}</b></span>${st.done ? '' : `<button type="button" data-bd="hint">💡 ${L('Hint', 'Indice')}</button>`}`;
    const info = sel ? `<div class="cybd-info"><h3>${esc(T2(sel.n))}</h3><p><b>${L('What it does', 'À quoi ça sert')}:</b> ${esc(T2(sel.f))}</p><p><b>🔎 ${L('What the inspector looks at', 'Ce que regarde l’inspecteur')}:</b> ${esc(T2(sel.c))}</p></div>` : '';
    const win = st.done ? `<div class="cybd-win" role="status"><b>${'★'.repeat(st.done.stars)}${'☆'.repeat(3 - st.done.stars)}</b><h3>${st.mode === 'build' ? L('Built!', 'Remonté !') : L('Taken apart!', 'Démonté !')} ${st.done.score}/100</h3><p>${st.done.secs} s · ${st.err} ${L('mistake(s)', 'erreur(s)')} · ${st.hints} ${L('hint(s)', 'indice(s)')}</p><div class="cybd-bar" style="justify-content:center"><button type="button" data-bd="again">↻ ${L('Again', 'Encore')}</button>${st.mode === 'apart' ? `<button type="button" class="on" data-bd-mode="build">🧩 ${L('Now build it', 'Maintenant, remontez')}</button>` : `<button type="button" class="on" data-bd="next">${L('Next equipment', 'Équipement suivant')} →</button>`}</div></div>` : '';
    const focus = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.bdPart : null, order = st.mode === 'see' ? e.parts : [...e.parts.slice(1)].sort((x, y) => T2(x.n).localeCompare(T2(y.n)));
    ui.body.querySelector('.cybd-side').innerHTML = win + info + `<div class="cybd-list">${order.map((p) => { const ok = st.mode !== 'see' && !waiting().includes(p); return `<button type="button" data-bd-part="${p.id}" class="${st.sel === p.id ? 'on' : ''} ${ok ? 'done' : ''}">${ok ? '✓ ' : ''}${esc(T2(p.n))}</button>`; }).join('')}</div>`;
    if (focus) { const f = ui.body.querySelector(`[data-bd-part="${focus}"]`); if (f) f.focus({ preventScroll: true }); }
  }

  function open(key) {
    if (!window.CYLAB) return;
    if (!document.getElementById('cybd-css')) { const s = document.createElement('style'); s.id = 'cybd-css'; s.textContent = css; document.head.appendChild(s); }
    ui = window.CYLAB.shell({ cls: 'cybd', title: '🧩 ' + L('Build the equipment', 'Monter l’équipement'), sub: L('Explore it, take it apart, build it again', 'Explorez, démontez, remontez') }); const mine = ui;
    if (EQUIP[key]) st.key = key; Object.assign(st, { yaw: 0.5, pitch: 0.28, zoom: 1 });
    ui.body.innerHTML = `<div class="cybd-bar cybd-eq"></div><div class="cybd-bar cybd-mode"></div><div class="cybd-main"><div><div class="cybd-v"><p>${L('Loading the 3D…', 'Chargement de la 3D…')}</p><div class="cybd-msg" role="status"></div></div><div class="cybd-sl"></div></div><div class="cybd-side"></div></div><p class="cybd-note">${L('Simplified training models, not to scale. For real maintenance: isolate, depressurise, lock out, and follow the manufacturer’s instructions.', 'Modèles de formation simplifiés, pas à l’échelle. Pour une vraie maintenance : isoler, dépressuriser, consigner, et suivre la notice du fabricant.')}</p>`;
    ui.body.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.bdEq) { st.key = d.bdEq; start('see'); buildScene(); } else if (d.bdMode) start(d.bdMode); else if (d.bdPart) act(d.bdPart); else if (d.bd === 'hint') hint(); else if (d.bd === 'again') start(st.mode); else if (d.bd === 'next') { const k = Object.keys(EQUIP); st.key = k[(k.indexOf(st.key) + 1) % k.length]; start('see'); buildScene(); } });
    ui.body.addEventListener('input', (e) => { if ('bdX' in e.target.dataset) { st.explode = e.target.value / 100; if (scene) place(false); } });
    window.addEventListener('resize', size);
    ui.dlg.addEventListener('close', () => { window.removeEventListener('resize', size); if (ui === mine) { cancelAnimationFrame(raf); disposeScene(); ui = null; } });
    start('see');
    loadThree().then(() => {
      if (ui !== mine) return; const v = ui.body.querySelector('.cybd-v'), p = v.querySelector('p');
      if (!renderer) { p.textContent = L('3D is not available on this device. You can still play with the list of parts.', 'La 3D n’est pas disponible sur cet appareil. Vous pouvez jouer avec la liste des pièces.'); return; }
      p.remove(); v.prepend(renderer.domElement); bindView(renderer.domElement); buildScene(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
    });
  }
  let bound = false; const fingers = new Map(); let pinch = 0;
  function bindView(c) {
    if (bound) return; bound = true; const gap = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
    c.addEventListener('pointerdown', (e) => { if (!fingers.size) wasDrag = false; c.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); if (fingers.size === 2) { pinch = gap(); wasDrag = true; } });
    c.addEventListener('pointermove', (e) => { const f = fingers.get(e.pointerId); if (!f) return; const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY; if (fingers.size === 2) { const g = gap(); if (pinch && g) st.zoom = clamp(st.zoom * pinch / g, 0.45, 1.8); pinch = g; return; } if (Math.hypot(f.x - f.sx, f.y - f.sy) > 7) wasDrag = true; if (wasDrag) { st.yaw -= dx * 0.008; st.pitch = clamp(st.pitch + dy * 0.006, -0.15, 1.35); } });
    const up = (e) => { const had = fingers.delete(e.pointerId); if (had && e.type === 'pointerup' && !wasDrag) { const id = pick(e); if (id) act(id); } }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', (e) => { e.preventDefault(); st.zoom = clamp(st.zoom * (1 + e.deltaY * 0.001), 0.45, 1.8); }, { passive: false });
  }
  if (window.CYLAB) window.CYLAB.register({ icon: '🧩', available: () => true, open: () => open(), title: () => L('Build the equipment', 'Monter l’équipement'), desc: () => L('Take a valve, a crane hook block and a UT probe apart in 3D, then build them again in the right order.', 'Démontez en 3D un robinet-vanne, un moufle de pont et un traducteur UT, puis remontez-les dans le bon ordre.') });
  window.CYBUILD = { open, EQUIP, act, _state: () => ({ ...st, fitted: [...st.fitted], waiting: waiting().map((p) => p.id), three: Boolean(scene) }), _view: (yaw, pitch, zoom) => Object.assign(st, { yaw, pitch, zoom }) };
}());
