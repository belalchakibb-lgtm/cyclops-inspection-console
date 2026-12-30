/* CYCLOPS 3D defect lab: educational 3D models of weld and plate discontinuities in a butt-welded test plate.
   - Rotate / zoom, ✂ section (cut through the weld to see the cross-section), 👻 X-ray (see-through metal),
     click the defect to read about it.
   - For each defect: description, typical cause, and how each method may reveal it (UT, RT, MT, PT, VT) with an
     animated overlay in 3D (beam, radiation shadow, magnetic particles, penetrant bleed-out, inspector's eye)
     plus the matching A-scan / film image drawn by the UT and RT simulators.
   - Compare mode: two defects side by side with their detectability.
   The detectability notes are general training guidance: real capability depends on the procedure, technique,
   orientation, size, material and the qualified operator. Models are schematic, not to scale.
   window.CYDEF = { open(key) } */
(function () {
  'use strict';
  const L = (en, fr) => (typeof lang !== 'undefined' && lang === 'fr') ? fr : en;
  const T2 = (p) => (Array.isArray(p) ? L(p[0], p[1]) : p);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PI = Math.PI, BEV = Math.atan(0.3 / 0.6); // bevel half-angle of the schematic V-groove
  const METHODS = ['VT', 'PT', 'MT', 'UT', 'RT'];
  // detectability: 2 = good, 1 = possible / depends, 0 = not expected
  const DEF = {
    crack: { n: ['Toe crack (surface-breaking)', 'Fissure en pied de cordon (débouchante)'], ut: 'crack', rt: 'crack', surf: true,
      d: ['A sharp, planar separation of the metal. Cracks are the most dangerous discontinuity: their sharp tip concentrates stress and can grow under load or fatigue.', 'Une séparation plane et aiguë du métal. Les fissures sont les discontinuités les plus dangereuses : leur pointe concentre les contraintes et peut progresser sous charge ou en fatigue.'],
      c: ['Hydrogen (cold cracking), high restraint, hard heat-affected zone, fatigue in service.', 'Hydrogène (fissuration à froid), bridage élevé, ZAT dure, fatigue en service.'],
      m: { VT: [1, ['Only if open enough and well lit; fine cracks are easily missed by eye.', 'Seulement si assez ouverte et bien éclairée ; les fissures fines échappent facilement à l’œil.']], PT: [2, ['Penetrant enters the opening and bleeds out as a sharp line.', 'Le pénétrant entre dans l’ouverture et ressort en ligne nette.']], MT: [2, ['On ferritic steel, flux leaks at the crack and particles build a sharp line — best when the field crosses it.', 'Sur acier ferritique, le flux fuit à la fissure et les particules forment une ligne nette — au mieux quand le champ la croise.']], UT: [2, ['Planar reflector: strong, jagged echo when the beam hits it square on.', 'Réflecteur plan : écho fort et dentelé quand le faisceau la frappe de face.']], RT: [1, ['Only if the crack plane is roughly parallel to the beam; a tilted crack may be invisible on film.', 'Seulement si le plan de fissure est à peu près parallèle au faisceau ; une fissure inclinée peut être invisible.']] } },
    lof: { n: ['Lack of side-wall fusion', 'Manque de fusion latéral'], ut: 'lof', rt: 'lof', surf: false,
      d: ['The weld metal did not fuse with the bevel face: a thin planar gap along the side wall, inside the weld.', 'Le métal fondu ne s’est pas lié à la face du chanfrein : une fine lame plane le long du bord, dans la soudure.'],
      c: ['Too low heat input, wrong torch angle, too fast travel, poor bevel cleaning.', 'Énergie trop faible, mauvais angle de torche, vitesse trop élevée, chanfrein mal nettoyé.'],
      m: { VT: [0, ['Hidden inside the weld.', 'Cachée dans la soudure.']], PT: [0, ['Not open to the surface.', 'Non débouchante.']], MT: [1, ['Only if very close to the surface.', 'Seulement si très proche de la surface.']], UT: [2, ['The best method: a beam perpendicular to the bevel face (e.g. 60° on a 30° bevel) gives a strong echo.', 'La meilleure méthode : un faisceau perpendiculaire au chanfrein (ex. 60° sur chanfrein 30°) donne un écho fort.']], RT: [1, ['Visible as a thin dark line only if the beam runs along the bevel plane.', 'Visible en fine ligne sombre seulement si le faisceau suit le plan du chanfrein.']] } },
    ip: { n: ['Incomplete root penetration', 'Manque de pénétration à la racine'], ut: 'ip', rt: 'ip', surf: false,
      d: ['The root faces were not melted through: a straight gap at the root, along the centre of the weld.', 'Les talons n’ont pas été fondus : un interstice rectiligne à la racine, au centre de la soudure.'],
      c: ['Root gap too small, root face too thick, current too low, misalignment.', 'Écartement trop faible, talon trop épais, intensité trop faible, désalignement.'],
      m: { VT: [2, ['From the root side, if it can be reached (inside of a pipe: borescope).', 'Côté racine, si on peut y accéder (intérieur de tube : endoscope).']], PT: [1, ['From the root side only.', 'Côté racine seulement.']], MT: [1, ['From the root side only, ferritic steel.', 'Côté racine seulement, acier ferritique.']], UT: [2, ['Corner echo at the root: must be told apart from normal root geometry (position is the key).', 'Écho de coin en racine : à distinguer de la géométrie normale (la position est la clé).']], RT: [2, ['A straight dark line exactly at the weld centre.', 'Une ligne sombre rectiligne exactement au centre de la soudure.']] } },
    pore: { n: ['Porosity (cluster)', 'Porosité (nid de soufflures)'], ut: 'cluster', rt: 'cluster', surf: false,
      d: ['Gas bubbles trapped in the solidifying weld: round cavities, isolated or in clusters.', 'Bulles de gaz piégées pendant la solidification : cavités rondes, isolées ou en nids.'],
      c: ['Moisture, rust or oil, poor gas shielding (draughts), long arc.', 'Humidité, rouille ou huile, mauvaise protection gazeuse (courants d’air), arc trop long.'],
      m: { VT: [1, ['Only surface pores (pinholes).', 'Seulement les piqûres débouchantes.']], PT: [1, ['Only pores open to the surface (round dots).', 'Seulement les pores débouchants (points ronds).']], MT: [0, ['Rounded, subsurface: little flux leakage.', 'Arrondies, sous la surface : peu de fuite de flux.']], UT: [1, ['Weak scattered echoes that change little with angle — small spherical reflectors return little energy.', 'Échos faibles et dispersés qui varient peu avec l’angle — les petits réflecteurs sphériques renvoient peu d’énergie.']], RT: [2, ['The best method: round dark spots with soft edges.', 'La meilleure méthode : points sombres ronds aux bords doux.']] } },
    slag: { n: ['Slag inclusion', 'Inclusion de laitier'], ut: 'slag', rt: 'slag', surf: false,
      d: ['Non-metallic slag trapped between passes or against the side wall: irregular, elongated.', 'Laitier non métallique piégé entre les passes ou contre le bord : irrégulier, allongé.'],
      c: ['Poor cleaning between passes, undercut of the previous pass, wrong electrode angle.', 'Mauvais nettoyage entre passes, caniveau de la passe précédente, mauvais angle d’électrode.'],
      m: { VT: [0, ['Inside the weld.', 'Dans la soudure.']], PT: [0, ['Not open to the surface.', 'Non débouchante.']], MT: [0, ['Not near enough the surface in most cases.', 'Le plus souvent trop profonde.']], UT: [1, ['Irregular, medium echo; less angle-sensitive than a crack.', 'Écho irrégulier, moyen ; moins sensible à l’angle qu’une fissure.']], RT: [2, ['Irregular elongated dark shapes, often along a bevel.', 'Formes sombres irrégulières et allongées, souvent le long d’un chanfrein.']] } },
    undercut: { n: ['Undercut', 'Caniveau'], ut: 'undercut', rt: 'undercut', surf: true,
      d: ['A groove melted into the base metal at the weld toe and not filled: reduces thickness and concentrates stress.', 'Une rainure fondue dans le métal de base au pied du cordon et non remplie : réduit l’épaisseur et concentre les contraintes.'],
      c: ['Current too high, travel too fast, wrong electrode angle.', 'Intensité trop élevée, vitesse trop rapide, mauvais angle d’électrode.'],
      m: { VT: [2, ['The main method: seen and measured with a weld gauge (depth against the code limit).', 'La méthode principale : vu et mesuré à la jauge (profondeur contre la limite du code).']], PT: [1, ['Shows as a broad, diffuse line — not needed if VT sees it.', 'Apparaît en ligne large et diffuse — inutile si le VT le voit.']], MT: [1, ['Broad accumulation at the toe.', 'Accumulation large au pied.']], UT: [1, ['Echo from the toe that moves with the surface; easy to confuse with geometry.', 'Écho du pied qui suit la surface ; facile à confondre avec la géométrie.']], RT: [2, ['Dark irregular line along the edge of the weld image.', 'Ligne sombre irrégulière le long du bord de l’image de la soudure.']] } },
    lamination: { n: ['Lamination (in the plate)', 'Dédoublure (dans la tôle)'], ut: 'lamination', rt: null, surf: false,
      d: ['A flat separation in the rolled plate, parallel to its surface, coming from the steel mill (not from welding).', 'Une séparation plane dans la tôle laminée, parallèle à sa surface, venant de l’aciérie (pas du soudage).'],
      c: ['Inclusions or shrinkage in the ingot flattened by rolling.', 'Inclusions ou retassures du lingot aplaties par le laminage.'],
      m: { VT: [1, ['Only at a cut plate edge.', 'Seulement sur une rive de tôle découpée.']], PT: [1, ['Only at a plate edge or bevel face.', 'Seulement sur une rive ou une face de chanfrein.']], MT: [1, ['Only at a plate edge or bevel face.', 'Seulement sur une rive ou une face de chanfrein.']], UT: [2, ['Ideal for a 0° probe: an echo before the back wall, and the back-wall echo drops.', 'Idéal pour un traducteur 0° : un écho avant le fond, et l’écho de fond chute.']], RT: [0, ['Parallel to the film: almost no change in thickness along the beam, so nothing shows.', 'Parallèle au film : presque aucune variation d’épaisseur traversée, donc rien n’apparaît.']] } }
  };
  const KEYS = Object.keys(DEF);

  // 3D part descriptions (click in the viewer)
  function parts() {
    if (!window.CY3 || !window.CY3.addParts) return;
    const p = { 'cp-plate': ['Base metal plate', 'Tôle (métal de base)', 'Rolled steel plate, 12–20 mm in a real joint (schematic here).', 'Tôle d’acier laminée, 12–20 mm dans un vrai assemblage (schématique ici).'], 'cp-weld': ['Weld metal', 'Métal fondu', 'V-groove butt weld: root at the bottom, cap on top, several passes in between. The darker band beside it on the cut face is the heat-affected zone.', 'Soudure bout à bout en V : racine en bas, chapeau en haut, plusieurs passes entre les deux. La bande plus sombre à côté, sur la face coupée, est la zone affectée thermiquement (ZAT).'] };
    p['cp-plate2'] = p['cp-plate'];
    KEYS.forEach((k) => { p['cp-' + k] = [DEF[k].n[0], DEF[k].n[1], DEF[k].d[0], DEF[k].d[1]]; });
    window.CY3.addParts(p);
  }


  /* ---------- the welded test plate as real shapes (WebGL) ----------
     Single-V butt joint: thickness TH along y, joint along z, weld centre at x = 0. The front face is a macro-section
     (polished and etched cut: base metal, heat-affected zone, weld passes, fusion line) that follows the ✂ cut. */
  const TH = 0.6, LEN = 1.6, OUT = 1.7, CAP = 0.085;
  const toe = (z) => 0.42 + 0.01 * Math.sin(z * 7) + 0.005 * Math.sin(z * 19 + 1);
  const bevX = (y, k) => (k === 'ip' ? (y <= 0.12 ? 0.02 : 0.02 + (y - 0.12) / 0.48 * 0.35) : 0.07 + 0.5 * y);
  const env = (z, l) => Math.sqrt(Math.max(0, 1 - (z / l) * (z / l)));
  const ucDepth = (x, z, k) => (k === 'undercut' ? 0.075 * env(z, 1.1) * (0.8 + 0.12 * Math.sin(z * 9) + 0.08 * Math.sin(z * 23)) * Math.exp(-Math.pow((x - toe(z) - 0.03) / 0.036, 2)) : 0);
  function crown(x, z) { // weld surface: rounded cap with the curved ripples of a moving weld pool
    const u = Math.min(1, Math.abs(x) / toe(z)), r = Math.pow(0.5 + 0.5 * Math.sin((z + 0.15 * u * u) / 0.078 * 2 * PI), 1.6);
    return TH - 0.004 + CAP * (1 - Math.pow(u, 2.2)) + 0.013 * r * (1 - Math.pow(u, 6));
  }
  const topY = (x, z, k) => (Math.abs(x) < toe(z) ? crown(x, z) : TH - ucDepth(x, z, k));
  // toe crack: follows the toe on the surface, then dives into the heat-affected zone
  const crackX = (z) => toe(z) + 0.008 + 0.006 * Math.sin(z * 31) + 0.004 * Math.sin(z * 57 + 2);
  const crackDepth = (z) => 0.27 * env(z, 0.95) * (0.92 + 0.08 * Math.sin(z * 13));
  const crackAt = (z, t) => [crackX(z) + 0.075 * t + (0.012 * Math.sin(t * 19 + z * 11) + 0.007 * Math.sin(t * 47 + z * 29)) * Math.min(1, t * 4), TH - t * crackDepth(z)];
  const PORES = (() => { const rnd = seeded(31), a = []; for (let i = 0; i < 34; i++) { const r = 0.014 + Math.pow(rnd(), 2) * 0.036, z = i < 9 ? (rnd() - 0.5) * r : (rnd() - 0.5) * 1.3; a.push([(rnd() - 0.5) * 0.26, 0.24 + rnd() * 0.26, z, r]); } return a; })();
  const SLAG = (() => { const rnd = seeded(11), a = []; [-0.95, -0.42, 0, 0.5, 0.98].forEach((z) => a.push([-(bevX(0.31, '') - 0.02) + (rnd() - 0.5) * 0.02, 0.31 + (rnd() - 0.5) * 0.03, z, 0.035 + rnd() * 0.015, 0.03 + rnd() * 0.012, 0.13 + rnd() * 0.1])); return a; })();
  const stations = (n, l) => Array.from({ length: n + 1 }, (_, i) => -l + 2 * l * i / n);

  // surface through a grid of points: at(i, j) => [x, y, z]
  function sheet(T3, ni, nj, at) {
    const pos = new Float32Array((ni + 1) * (nj + 1) * 3), uv = new Float32Array((ni + 1) * (nj + 1) * 2), idx = [];
    for (let i = 0; i <= ni; i++) for (let j = 0; j <= nj; j++) { const n = i * (nj + 1) + j, p = at(i, j); pos.set(p.slice(0, 3), n * 3); uv.set(p.length > 3 ? [p[3], p[4]] : [i / ni, j / nj], n * 2); if (i < ni && j < nj) idx.push(n, n + 1, n + nj + 1, n + 1, n + nj + 2, n + nj + 1); }
    const g = new T3.BufferGeometry(); g.setAttribute('position', new T3.BufferAttribute(pos, 3)); g.setAttribute('uv', new T3.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function merge(T3, list) { // same attributes everywhere: position, uv, normal
    const n = list.reduce((a, g) => a + g.attributes.position.count, 0), out = { position: new Float32Array(n * 3), normal: new Float32Array(n * 3), uv: new Float32Array(n * 2) }, idx = []; let o = 0;
    list.forEach((g) => { for (const k of ['position', 'normal', 'uv']) out[k].set(g.attributes[k].array, o * (k === 'uv' ? 2 : 3)); for (const i of g.index.array) idx.push(i + o); o += g.attributes.position.count; g.dispose(); });
    const g = new T3.BufferGeometry(); for (const k of ['position', 'normal', 'uv']) g.setAttribute(k, new T3.BufferAttribute(out[k], k === 'uv' ? 2 : 3)); g.setIndex(idx); return g;
  }
  const TOPX = [0.36, 0.4, 0.42, 0.43, 0.44, 0.45, 0.46, 0.47, 0.485, 0.5, 0.53, 0.58, 0.7, 1, 1.35, OUT];
  const plateTop = (T3, s, k) => { const zs = stations(k === 'undercut' ? 110 : 2, LEN); return sheet(T3, zs.length - 1, TOPX.length - 1, (i, j) => { const x = TOPX[j], z = zs[i]; return [s * x, TH - (s > 0 ? ucDepth(x, z, k) : 0), z, (x - 0.36) / (OUT - 0.36), (z + LEN) / (2 * LEN)]; }); };
  const plateBody = (T3, s, k) => { const flat = (a, b) => sheet(T3, 1, 1, (i, j) => { const p = j ? b : a; return [s * p[0], p[1], i ? LEN : -LEN]; }), pts = k === 'ip' ? [[0.02, 0], [0.02, 0.12], [0.37, TH]] : [[0.07, 0], [0.37, TH]];
    const l = [flat([OUT, TH], [OUT, 0]), flat([OUT, 0], pts[0])]; for (let i = 0; i < pts.length - 1; i++) l.push(flat(pts[i], pts[i + 1])); l.push(sheet(T3, 1, 1, (i, j) => [s * (j ? OUT : 0.36), i ? TH : 0, -LEN])); return merge(T3, l); };
  const weldTop = (T3) => { const zs = stations(300, LEN); return sheet(T3, 300, 26, (i, j) => { const z = zs[i], x = (j / 13 - 1) * toe(z); return [x, crown(x, z), z]; }); };
  const weldBody = (T3, k) => { const zs = stations(160, LEN), lo = k === 'ip' ? 0.12 : 0, side = (s) => sheet(T3, 1, 1, (i, j) => { const y = j ? TH : lo; return [s * (bevX(Math.max(y, lo + 1e-4), k) - 0.003), y, i ? LEN : -LEN]; });
    const root = k === 'ip' ? sheet(T3, 1, 1, (i, j) => [j ? 0.02 : -0.02, 0.12, i ? LEN : -LEN]) : sheet(T3, 160, 12, (i, j) => { const u = j / 6 - 1, z = zs[i]; return [u * 0.135, 0.002 - (0.05 + 0.006 * Math.sin(z / 0.05)) * (1 - u * u), z]; });
    return merge(T3, [side(1), side(-1), root]); };
  // cut faces: outline of each part at one z, with the etched picture laid over it
  function faceShape(T3, part, k, z) {
    const s = new T3.Shape(), line = (pts) => pts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    if (part === 'weld') {
      const pts = [], t = toe(z); for (let i = 0; i <= 40; i++) { const x = t - 2 * t * i / 40; pts.push([x, crown(x, z) + 0.004]); }
      if (k === 'ip') pts.push([-0.37, TH], [-0.02, 0.12], [0.02, 0.12], [0.37, TH]);
      else { pts.push([-0.37, TH - 0.004], [-0.07, 0]); for (let i = 0; i <= 14; i++) { const u = i / 7 - 1; pts.push([u * 0.135, 0.002 - 0.05 * (1 - u * u)]); } pts.push([0.07, 0], [0.37, TH - 0.004]); }
      line(pts);
    } else {
      const d = part === 'right' ? 1 : -1, pts = k === 'ip' ? [[0.02, 0], [0.02, 0.12], [0.37, TH]] : [[0.07, 0], [0.37, TH]];
      for (let i = 0; i <= 60; i++) { const x = 0.38 + 0.25 * i / 60; pts.push([x, TH - (d > 0 ? ucDepth(x, z, k) : 0)]); }
      pts.push([OUT, TH], [OUT, 0]); line(pts.map((p) => [d * p[0], p[1]]));
    }
    const g = new T3.ShapeGeometry(s), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) + OUT) / (2 * OUT), (p.getY(i) + 0.1) / 0.85);
    const ix = g.index.array; // every triangle faces the viewer (+z), so both plates take the light the same way
    for (let i = 0; i < ix.length; i += 3) { const [m, n, o] = [ix[i], ix[i + 1], ix[i + 2]]; if ((p.getX(n) - p.getX(m)) * (p.getY(o) - p.getY(m)) - (p.getX(o) - p.getX(m)) * (p.getY(n) - p.getY(m)) < 0) { ix[i + 1] = o; ix[i + 2] = n; } }
    for (let i = 0; i < p.count; i++) g.attributes.normal.setXYZ(i, 0, 0, 1);
    return g;
  }
  /* the etched picture: x from -1.7 to 1.7, y from -0.1 to 0.75 */
  function etch(k, withDefect) {
    return { key: 'etch-' + (withDefect ? k : k === 'ip' ? 'ip0' : 'plain'), w: 2048, h: 512, draw(c, w, h) {
      const X = (x) => (x + OUT) / (2 * OUT) * w, Y = (y) => (1 - (y + 0.1) / 0.85) * h, U = w / (2 * OUT), rnd = seeded(77);
      c.fillStyle = '#b4b9be'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 900; i++) { const g = rnd() > 0.5 ? 255 : 40; c.fillStyle = 'rgba(' + g + ',' + g + ',' + g + ',' + (0.02 + rnd() * 0.05) + ')'; c.fillRect(rnd() * w - 80, rnd() * h, 60 + rnd() * 320, 0.6 + rnd() * 1.4); } // rolling direction
      const lo = k === 'ip' ? 0.12 : 0, bevel = (s) => { c.beginPath(); c.moveTo(X(s * bevX(lo + 1e-4, k)), Y(lo)); c.lineTo(X(s * 0.37), Y(TH)); c.lineTo(X(s * 0.43), Y(TH + 0.01)); };
      c.lineCap = 'round'; // heat-affected zone, darkest at the fusion line
      for (let n = 14; n > 0; n--) for (const s of [-1, 1]) { bevel(s); c.strokeStyle = 'rgba(70,72,80,.05)'; c.lineWidth = n * 0.018 * U; c.stroke(); }
      const weld = () => { c.beginPath(); c.moveTo(X(-bevX(lo + 1e-4, k)), Y(lo)); c.lineTo(X(-0.37), Y(TH)); c.lineTo(X(-0.45), Y(TH)); c.lineTo(X(-0.45), Y(0.75)); c.lineTo(X(0.45), Y(0.75)); c.lineTo(X(0.45), Y(TH)); c.lineTo(X(0.37), Y(TH)); c.lineTo(X(bevX(lo + 1e-4, k)), Y(lo)); if (k !== 'ip') { c.lineTo(X(0.15), Y(-0.1)); c.lineTo(X(-0.15), Y(-0.1)); } c.closePath(); };
      c.save(); weld(); c.clip(); c.fillStyle = '#878d95'; c.fillRect(0, 0, w, h);
      // passes, first one at the root: each remelts part of the one below
      [[0, 0.02, 0.15, 0.13], [0, 0.2, 0.2, 0.13], [-0.11, 0.35, 0.19, 0.13], [0.11, 0.38, 0.2, 0.13], [-0.22, 0.53, 0.2, 0.13], [0.2, 0.54, 0.22, 0.13], [0, 0.6, 0.24, 0.13]].forEach(([x, y, rx, ry], n) => {
        const g = c.createRadialGradient(X(x), Y(y + ry * 0.7), 4, X(x), Y(y), rx * U * 1.05); g.addColorStop(0, n % 2 ? '#c3c8ce' : '#b6bcc3'); g.addColorStop(1, n % 2 ? '#989ea6' : '#a1a7af');
        c.beginPath(); c.ellipse(X(x), Y(y), rx * U, ry * U, 0, 0, 2 * PI); c.fillStyle = g; c.fill(); c.save(); c.clip();
        for (let i = 0; i < 90; i++) { const a = PI * (0.02 + 0.96 * rnd()), ex = X(x) + Math.cos(a) * rx * U, ey = Y(y) + Math.sin(a) * ry * U; c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex + (X(x) - ex) * 0.75, ey + (Y(y + ry * 0.9) - ey) * 0.75); c.strokeStyle = rnd() > 0.5 ? 'rgba(235,240,245,.10)' : 'rgba(35,40,48,.09)'; c.lineWidth = 1 + rnd() * 1.6; c.stroke(); } // grains grow towards the heat
        c.restore(); c.strokeStyle = 'rgba(38,42,50,.55)'; c.lineWidth = 1.6; c.stroke();
      });
      c.restore(); for (const s of [-1, 1]) { bevel(s); c.strokeStyle = 'rgba(30,33,40,.85)'; c.lineWidth = 2.4; c.stroke(); }
      if (!withDefect) return;
      c.strokeStyle = c.fillStyle = '#08090b'; c.lineJoin = 'round';
      if (k === 'crack') { for (let i = 0; i < 40; i++) { const a = crackAt(0, i / 40), b = crackAt(0, (i + 1) / 40); c.beginPath(); c.moveTo(X(a[0]), Y(a[1])); c.lineTo(X(b[0]), Y(b[1])); c.lineWidth = 1.2 + 9 * Math.pow(1 - i / 40, 1.3); c.stroke(); }
        [[0.45, 0.05, -0.03], [0.68, -0.035, -0.03]].forEach(([t, dx, dy]) => { const a = crackAt(0, t); c.beginPath(); c.moveTo(X(a[0]), Y(a[1])); c.lineTo(X(a[0] + dx * 0.5), Y(a[1] + dy * 0.8)); c.lineTo(X(a[0] + dx), Y(a[1] + dy)); c.lineWidth = 1.3; c.stroke(); }); }
      else if (k === 'lof') { c.beginPath(); for (let i = 0; i <= 30; i++) { const y = 0.17 + 0.3 * i / 30; c.lineTo(X(bevX(y, k) + 0.004 * Math.sin(i * 1.7)), Y(y)); } c.lineWidth = 7; c.stroke(); }
      else if (k === 'pore') { PORES.filter((p) => Math.abs(p[2]) < p[3]).forEach(([x, y, z, r]) => { const q = Math.sqrt(r * r - z * z) * U, g = c.createRadialGradient(X(x) - q * 0.3, Y(y) - q * 0.3, 1, X(x), Y(y), q); g.addColorStop(0, '#000'); g.addColorStop(0.75, '#15171b'); g.addColorStop(1, '#4b5058'); c.beginPath(); c.arc(X(x), Y(y), q, 0, 2 * PI); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(240,244,248,.5)'; c.lineWidth = 1; c.stroke(); }); }
      else if (k === 'slag') { const [x, y, , a, b] = SLAG[2]; c.beginPath(); for (let i = 0; i <= 26; i++) { const t = i / 26 * 2 * PI, q = 1 + 0.22 * Math.sin(t * 3 + 1) + 0.12 * Math.sin(t * 7); c.lineTo(X(x + Math.cos(t) * a * q), Y(y + Math.sin(t) * b * q)); } c.closePath(); c.fillStyle = '#2b2119'; c.fill(); c.strokeStyle = '#0c0a08'; c.lineWidth = 2; c.stroke(); }
      else if (k === 'lamination') { c.beginPath(); for (let i = 0; i <= 60; i++) { const x = -1.45 + 0.9 * i / 60; c.lineTo(X(x), Y(0.3 + 0.006 * Math.sin(i * 0.7) + 0.004 * Math.sin(i * 1.9))); } c.lineWidth = 6; c.stroke(); }
    } };
  }
  // plate surface: rolled steel with the heat colours left beside a weld (straw, brown, purple, blue)
  const TINT = { key: 'heat-tint', w: 1024, h: 512, draw(c, w, h) {
    const rnd = seeded(5), g = c.createLinearGradient(0, 0, w, 0); [[0, '#77706a'], [0.045, '#6d6f78'], [0.075, '#60759a'], [0.1, '#7a6a92'], [0.125, '#9a7258'], [0.16, '#b99a66'], [0.21, '#b9b3a2'], [0.3, '#a9aeb4'], [1, '#a4a9b0']].forEach((s) => g.addColorStop(s[0], s[1]));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { const v = rnd() > 0.5 ? 255 : 30; c.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + rnd() * 0.05 + ')'; c.fillRect(rnd() * w, rnd() * h, 30 + rnd() * 160, 1); }
    for (let i = 0; i < 50; i++) { const x = rnd() * w, y = rnd() * h, r = 12 + rnd() * 50, q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(70,66,64,' + rnd() * 0.12 + ')'); q.addColorStop(1, 'rgba(70,66,64,0)'); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  } };
  const REACH = { crack: 0.95, lof: 0.8, ip: LEN + 1, pore: 0.05, slag: 0.12, undercut: 1.1, lamination: 0.7 }; // half-length of each defect along the weld (at the cut)
  const steel = [168, 173, 180], bead = [176, 172, 162];
  function drawPlate(r, st) {
    const k = st.key, shape = k === 'ip' ? 'ip' : k === 'undercut' ? 'undercut' : 'v', x = st.xray, a = x ? 0.2 : 1;
    [['cp-plate', -1, 'left'], ['cp-plate2', 1, 'right']].forEach(([part, s, name]) => {
      r.part(part); r.M(x ? 'ghost' : 'steel');
      r.mesh('plate-body-' + name + (k === 'ip' ? 'ip' : ''), (T3) => plateBody(T3, s, k), steel, { a });
      r.mesh('plate-top-' + name + (s > 0 ? shape : ''), (T3) => plateTop(T3, s, k), steel, x ? { a } : { tex: TINT, look: { metalness: 0.72, roughness: 0.5, brushed: true } });
    });
    r.part('cp-weld'); r.M(x ? 'ghost' : 'steel');
    r.mesh('weld-top', weldTop, bead, { a }); r.mesh('weld-body' + (k === 'ip' ? 'ip' : ''), (T3) => weldBody(T3, k), bead, { a });
    if (!x) { // polished front face, moving with the cut
      const z = Math.min(LEN, r.cutZ - 0.004), mid = z < 1.2, hit = Math.abs(z) < REACH[k];
      if (z > -LEN) [['cp-plate', 'left'], ['cp-plate2', 'right'], ['cp-weld', 'weld']].forEach(([part, name]) => { r.part(part); r.mesh('face-' + name + '-' + shape + (mid ? 'm' : 'e'), (T3) => faceShape(T3, name, k, mid ? 0.016 : LEN), steel, { p: [0, 0, z], tex: etch(k, hit), look: { metalness: 0.25, roughness: 0.42 }, shadow: false }); });
    }
    r.part(null); r.M('rubber'); for (const s of [-1, 1]) for (const z of [-1.2, 1.2]) r.box([s * 1.45, -0.16, z], [0.24, 0.3, 0.4], [58, 62, 70]); // rests
    r.M(null);
  }
  function lump(T3, [cx, cy, cz, a, b, l], n) { const g = new T3.SphereGeometry(1, 22, 16), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = 1 + 0.2 * Math.sin(x * 5 + n) + 0.16 * Math.sin(y * 7 + z * 9 + n * 2); p.setXYZ(i, cx + x * a * q, cy + y * b * q, cz + z * l * (1 + 0.1 * Math.sin(x * 4))); } g.computeVertexNormals(); return g; }
  // line of indication on the surface (penetrant bleed-out), following the toe
  const trace = (T3, half, l, k) => { const zs = stations(120, l); return sheet(T3, 120, 6, (i, j) => { const z = zs[i], w = half * (0.55 + 0.45 * env(z, l)) * (1 + 0.25 * Math.sin(z * 37) + 0.18 * Math.sin(z * 71)), x = (k === 'undercut' ? toe(z) + 0.03 : crackX(z)) + (j / 3 - 1) * w; return [x, (k === 'undercut' ? Math.max(topY(x, z, k), TH - 0.01) : topY(x, z, k)) + (k === 'undercut' ? 0.02 : 0.009), z]; }); };
  function drawFlaw(r, k, x) {
    const c = x ? [255, 120, 40] : [9, 10, 12], kind = x ? 'glow' : 'ink'; r.M(kind);
    if (k === 'crack') {
      r.mesh('crack-open', (T3) => { const zs = stations(170, 0.95); return sheet(T3, 170, 2, (i, j) => { const z = zs[i], xx = crackX(z) + (j - 1) * 0.0085 * (0.25 + 0.75 * env(z, 0.95)) * (1 + 0.35 * Math.sin(z * 43)); return [xx, topY(xx, z, k) + 0.003, z]; }); }, c);
      if (!x) r.M('rubber'); // the inside of the crack must not show through the surface
      r.mesh('crack-plane', (T3) => { const zs = stations(120, 0.95); return sheet(T3, 120, 14, (i, j) => { const p = crackAt(zs[i], j / 14); return [p[0], p[1], zs[i]]; }); }, c, { a: x ? 0.75 : 1 });
    } else if (k === 'lof') r.mesh('lof-plane', (T3) => { const zs = stations(60, 0.8); return sheet(T3, 60, 12, (i, j) => { const z = zs[i], y = 0.32 + (j / 6 - 1) * 0.15 * (0.7 + 0.3 * env(z, 0.8)) * (1 + 0.12 * Math.sin(z * 15)); return [bevX(y, k) + 0.005 * Math.sin(z * 21 + j), y, z]; }); }, c, { a: x ? 0.8 : 1 });
    else if (k === 'ip') { if (x) r.box([0, 0.06, 0], [0.04, 0.12, 2 * LEN], c, null, 0.8); } // the gap itself is real: nothing fills it
    else if (k === 'pore') PORES.forEach((p) => r.sph([p[0], p[1], p[2]], p[3], c));
    else if (k === 'slag') SLAG.forEach((s, i) => r.mesh('slag-' + i, (T3) => lump(T3, s, i * 1.7), c));
    else if (k === 'undercut') { if (x) r.mesh('undercut-line', (T3) => trace(T3, 0.03, 1.1, k), c, { a: 0.85 }); }
    else if (k === 'lamination') r.mesh('lam-plane', (T3) => sheet(T3, 40, 20, (i, j) => { const t = i / 40 * 2 * PI, q = j / 20 * (1 + 0.07 * Math.sin(t * 5) + 0.05 * Math.sin(t * 9)); return [-1.0 + 0.45 * q * Math.cos(t), 0.3 + 0.006 * Math.sin(q * 9 + t * 3), 0.7 * q * Math.sin(t)]; }), c, { a: x ? 0.75 : 1 });
  }

  /* ---------- 3D scene ---------- */
  function scene(state) {
    return {
      // surface defects: from above, close to the weld toe. Internal ones: facing the cut (camera on the +z side, where ✂ cuts)
      cam: DEF[state.key].surf ? { d: 2.3, y: 0.75, p: 0.72, t: [0.3, 0.5, 0.1] } : { d: state.key === 'lamination' ? 3.3 : 2.5, y: 0.32, p: 0.3, t: [state.key === 'lamination' ? -0.5 : 0, 0.3, 0] },
      ph: [[T2(DEF[state.key].n), T2(DEF[state.key].n), 1000, '']],
      draw(r, T) {
        if (r.gl && r.mesh) {
          drawPlate(r, state);
          r.part('cp-' + state.key); if (state.method !== 'PT' || state.xray || !DEF[state.key].surf) drawFlaw(r, state.key, state.xray); r.part(null); r.M(null);
          if (state.method) drawMethod(r, state, T);
          const cut = r.cutZ < 0.2; r.txt([-1.35, 0.72, cut ? 0 : 1.4], L('base metal', 'métal de base'), [200, 210, 225]); r.txt([0, 0.82, cut ? 0 : 1.4], L('weld', 'soudure'), [255, 225, 150]);
          if (cut && !state.xray) r.txt([-0.52, 0.42, 0.01], L('HAZ', 'ZAT'), [255, 255, 255]);
          if (cut && !state.method) { const a = SPOT[state.key], b = TAG[state.key]; r.M('beam'); const z = r.cutZ + 0.006; r.ln([a[0], a[1], z], [b[0], b[1] + (b[1] < a[1] ? 0.04 : -0.01), z], [255, 214, 80], 1.2); r.M(null); r.txt([b[0], b[1], 0.02], T2(DEF[state.key].n), [255, 225, 77]); }
          return;
        }
        const a = state.xray ? 0.26 : 1, steel = [158, 165, 175], weldC = [182, 176, 160], dark = [18, 18, 22];
        r.M(state.xray && r.gl ? 'ghost' : 'steel');
        // plates (thickness 0.6 along y, length along z, joint along x = 0)
        r.part('cp-plate'); r.box([-0.95, 0.3, 0], [1.5, 0.6, 3.2], steel, null, a); r.box([0.95, 0.3, 0], [1.5, 0.6, 3.2], steel, null, a);
        // weld: stacked layers filling the V (width grows with height), cap reinforcement and root bead
        r.part('cp-weld'); r.M(state.xray && r.gl ? 'ghost' : 'cast');
        for (let k = 0; k < 6; k++) { const y = 0.05 + k * 0.1, w = 0.14 + (y / 0.6) * 0.6; r.box([0, y, 0], [w, 0.1, 3.2], weldC, null, a); }
        r.box([0, 0.64, 0], [0.8, 0.08, 3.2], weldC, null, a); r.cyl([0.4, 0.62, 0], 0.035, 3.2, weldC, [PI / 2, 0, 0], 10, null, a); r.cyl([-0.4, 0.62, 0], 0.035, 3.2, weldC, [PI / 2, 0, 0], 10, null, a);
        if (state.key !== 'ip') r.box([0, -0.02, 0], [0.2, 0.05, 3.2], weldC, null, a);
        for (let z = -1.5; z <= 1.5; z += 0.1) r.box([0, 0.685, z], [0.74, 0.018, 0.035], [196, 190, 172], null, a); // cap ripples
        // defect
        r.part('cp-' + state.key); r.M('ink'); drawDefect(r, state.key, dark, T);
        r.part(null); r.M(null);
        if (state.method) drawMethod(r, state, T);
        r.txt([-0.95, 0.85, 1.4], L('base metal', 'métal de base'), [200, 210, 225]); r.txt([0, 0.92, 1.4], L('weld', 'soudure'), [255, 225, 150]);
      }
    };
  }
  function seeded(n) { let s = n; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
  function drawDefect(r, k, c, T) {
    if (k === 'crack') { const rnd = seeded(7); for (let z = -0.9; z < 0.9; z += 0.12) { const x = 0.385 + (rnd() - 0.5) * 0.03, d = 0.12 + rnd() * 0.1; r.box([x, 0.62 - d / 2, z], [0.018, d, 0.13], c, [0, 0, (rnd() - 0.5) * 0.4]); } }
    else if (k === 'lof') { r.box([0.2, 0.32, 0], [0.035, 0.34, 1.6], c, [0, 0, -BEV]); }
    else if (k === 'ip') { r.box([0, 0.06, 0], [0.05, 0.13, 2.2], c); }
    else if (k === 'pore') { const rnd = seeded(31); for (let i = 0; i < 26; i++) r.sph([(rnd() - 0.5) * 0.24, 0.25 + rnd() * 0.22, (rnd() - 0.5) * 1.4], 0.018 + rnd() * 0.03, [30, 30, 36]); }
    else if (k === 'slag') { const rnd = seeded(11); for (let i = 0; i < 4; i++) r.box([-0.17 + (rnd() - 0.5) * 0.04, 0.3 + (rnd() - 0.5) * 0.08, -0.9 + i * 0.5 + rnd() * 0.1], [0.05 + rnd() * 0.03, 0.035 + rnd() * 0.02, 0.22 + rnd() * 0.2], [70, 60, 52], [rnd() * 0.3, 0, rnd() * 0.5]); }
    else if (k === 'undercut') { r.cyl([0.43, 0.6, 0], 0.045, 2.0, c, [PI / 2, 0, 0], 12); }
    else if (k === 'lamination') { r.box([-1.0, 0.3, 0], [0.9, 0.028, 1.4], c); }
  }
  // where each defect sits (for beams / shadows)
  const TAG = { crack: [0.85, 0.3], lof: [0.75, 0.3], ip: [0.55, 0.12], pore: [0.8, 0.36], slag: [-0.75, 0.2], undercut: [0.85, 0.4], lamination: [-1.0, 0.12] };
  const SPOT = { crack: [0.46, 0.5], lof: [0.23, 0.32], ip: [0, 0.06], pore: [0, 0.36], slag: [-0.205, 0.31], undercut: [0.45, 0.58], lamination: [-1.0, 0.3] };
  function drawMethod(r, st, T) {
    const m = st.method, k = st.key, [sx, sy] = SPOT[k], D = DEF[k], score = D.m[m][0], Y = [255, 225, 77], R = [230, 60, 70], B = [80, 160, 255], front = r.mesh && r.cutZ < 0.2 ? r.cutZ + 0.01 : 0; // front: on the cut face
    if (m === 'UT') {
      if (k === 'lamination') { r.box([-1.0, 0.68, 0], [0.25, 0.14, 0.25], [60, 120, 210]); r.M(r.mesh ? 'beam' : null); r.ln([-1.0, 0.6, front], [-1.0, 0.31, front], Y, 3, 0.95); r.M(null); r.txt([-1.0, 0.95, 0], L('0° probe', 'traducteur 0°'), Y); return; }
      // 60° angle probe on the left plate. Deep reflectors: first leg (straight down to the defect).
      // Reflectors near the top surface: second leg (down to the back wall, bounce, up to the defect).
      // The probe cannot sit on the weld cap: a 70° beam reaches the far bevel and the middle of the weld from beside it.
      const deg = r.mesh && (k === 'lof' || k === 'pore') ? 70 : 60, tn = Math.tan(deg * PI / 180), pz = front, second = sy > 0.45; // drawn on the section plane (z = 0) so it shows when cut
      const px = second ? sx - (0.6 + sy) * tn : sx - (0.6 - sy) * tn;
      const path = second ? [[px, 0.6, pz], [px + 0.6 * tn, 0, pz], [sx, sy, pz]] : [[px, 0.6, pz], [sx, sy, pz]];
      r.box([px - 0.12, 0.68, 0], [0.3, 0.14, 0.24], [60, 120, 210]);
      r.M(r.mesh ? 'beam' : null); r.path(path, Y, 3, 0.95);
      // pulse travelling along the beam
      const seg = path.length - 1, u = ((T * 0.8) % 1) * seg, i = Math.min(seg - 1, Math.floor(u)), t = u - i, A = path[i], Bp = path[i + 1];
      r.sph([A[0] + (Bp[0] - A[0]) * t, A[1] + (Bp[1] - A[1]) * t, pz], 0.03, Y); r.M(null);
      r.txt([px - 0.12, 0.98, pz], L(deg + '° angle probe', 'traducteur d’angle ' + deg + '°') + (second ? L(' · 2nd leg', ' · 2e parcours') : ''), Y);
    } else if (m === 'RT') {
      r.sph([sx, 2.3, 0], 0.06, Y); for (let i = -2; i <= 2; i++) r.ln([sx, 2.3, 0], [sx + i * 0.35, -0.12, i * 0.25], Y, 1, 0.5);
      r.box([0, -0.14, 0], [2.5, 0.02, 3.2], [40, 40, 46]);
      if (score > 0 && D.rt) { const w = k === 'pore' ? 0.3 : k === 'lamination' ? 0 : 0.08; r.box([sx * 1.05, -0.125, 0], [Math.max(0.04, w), 0.012, k === 'pore' ? 1.4 : 1.6], [8, 8, 10]); }
      r.txt([sx, 2.5, 0], L('source', 'source'), Y); r.txt([1.4, -0.05, 1.5], L('film', 'film'), [210, 210, 210]);
    } else if (m === 'MT') {
      for (const s of [-1, 1]) r.box([s * 0.9, 0.95, 0.4], [0.16, 0.6, 0.2], R);
      r.box([0, 1.27, 0.4], [1.96, 0.14, 0.2], R);
      for (let i = 0; i < 5; i++) r.path([[-0.9, 0.62, 0.4 + (i - 2) * 0.08], [0, 0.66 + i * 0.01, 0.4 + (i - 2) * 0.08], [0.9, 0.62, 0.4 + (i - 2) * 0.08]], B, 1, 0.6);
      if (score > 0 && D.surf) for (let z = -0.8; z < 0.8; z += 0.05) r.sph([r.mesh ? (k === 'undercut' ? toe(z) + 0.03 : crackX(z)) + Math.sin(z * 90) * 0.012 : sx + Math.sin(z * 30) * 0.01, r.mesh ? topY(crackX(z), z, k) + 0.012 : 0.635, z], 0.013, [120, 24, 20]);
    } else if (m === 'PT' && r.mesh) {
      // white developer over the whole surface; the penetrant left in an open defect bleeds back and widens
      r.M('satin'); r.mesh('developer-' + (k === 'undercut' ? k : 'v'), (T3) => { const xs = [...TOPX.slice(2).map((x) => -x).reverse(), ...stations(24, 0.415), ...TOPX.slice(2)], zs = stations(200, LEN - 0.01); return sheet(T3, 200, xs.length - 1, (i, j) => [xs[j], topY(xs[j], zs[i], k) + 0.005, zs[i]]); }, [240, 240, 234], { shadow: false });
      if (score > 0 && D.surf) { const n = Math.min(12, Math.floor((T % 9) * 2.2)), wide = k === 'undercut' ? 1.5 : 1; r.M('ink'); r.mesh('bleed-' + k + n, (T3) => trace(T3, (0.008 + 0.0017 * n) * wide, k === 'undercut' ? 1.1 : 0.95, k), k === 'undercut' ? [226, 92, 96] : [205, 22, 36]); }
      else r.txt([0, 0.95, 0], L('no indication: not open to this surface', 'aucune indication : non débouchant sur cette face'), [255, 225, 77]);
      r.M(null);
    } else if (m === 'PT') {
      if (score > 0 && D.surf) { const sp = 0.03 + 0.03 * (0.5 + 0.5 * Math.sin(T)); r.box([sx, 0.665, 0], [sp * (k === 'undercut' ? 2.5 : 1), 0.006, 1.8], [210, 30, 40]); }
      r.box([0, 0.663, 0], [3.2, 0.004, 3.2], [245, 245, 240], null, 0.35);
    } else if (m === 'VT') {
      if (r.mesh) { const eye = [0.2, 1.0, -0.35]; r.sph(eye, 0.05, [235, 235, 240]); r.ln(eye, [sx, sy > 0.5 ? 0.64 : TH + CAP, 0], [255, 240, 190], 1.5, 0.7); r.txt([eye[0], eye[1] + 0.13, eye[2]], L('eye ≤ 600 mm, ≥ 30°', 'œil ≤ 600 mm, ≥ 30°'), [230, 230, 235]); return; }
      r.sph([1.2, 1.8, 1.4], 0.12, [230, 230, 235]); r.ln([1.2, 1.8, 1.4], [sx, 0.66, 0.2], [230, 230, 235], 1.5, 0.6);
      r.txt([1.2, 2.05, 1.4], L('eye ≤ 600 mm, ≥ 30°', 'œil ≤ 600 mm, ≥ 30°'), [230, 230, 235]);
    }
  }

  /* ---------- UI ---------- */
  const css = `
.cydf-layout { display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(280px, 1fr); gap: 16px; }
.cydf-list { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; } .cydf-list button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.cydf-m { display: grid; grid-template-columns: 48px 66px 1fr; gap: 6px; align-items: start; padding: 6px 0; border-top: 1px solid rgba(52,74,131,.5); font-size: 13px; }
.cydf-m button { padding: 4px 6px; } .cydf-m button.on { background: var(--accent); border-color: var(--accent); color: #fff; }
.cydf-dots { letter-spacing: 2px; font-weight: 800; } .cydf-dots.g2 { color: #42c991; } .cydf-dots.g1 { color: #e0a526; } .cydf-dots.g0 { color: #e66b78; }
.cydf-img { width: 100%; height: 150px; display: block; border-radius: 8px; border: 1px solid var(--line); margin: 6px 0; background: #03140d; }
.cydf-cmp { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 860px) { .cydf-layout, .cydf-cmp { grid-template-columns: minmax(0, 1fr); } }
`;
  let ui = null, st = null, cmp = null;
  function open(key) {
    if (!window.CYLAB) return; parts();
    if (!document.getElementById('cydf-css')) { const s = document.createElement('style'); s.id = 'cydf-css'; s.textContent = css; document.head.appendChild(s); }
    st = { key: DEF[key] ? key : 'crack', xray: false, method: null }; cmp = null;
    ui = window.CYLAB.shell({ cls: 'cydf', title: '🔬 ' + L('3D defect lab', 'Labo 3D des défauts'), sub: L('Schematic educational models — rotate, cut, see through, and see how each method reveals them', 'Modèles pédagogiques schématiques — tourner, couper, voir à travers, et voir comment chaque méthode les révèle') });
    ui.body.addEventListener('click', onClick); ui.body.addEventListener('change', onChange);
    draw();
  }
  const dots = (n) => `<span class="cydf-dots g${n}">${'●'.repeat(n + 1)}${'○'.repeat(2 - n)}</span>`;
  function viewerBlock(id) { return `<div class="cydf-v" data-v="${id}">${window.CY3 && window.CY3.viewerMarkup ? window.CY3.viewerMarkup().replace('</div><div class="cy3bar">', '</div><div class="cy3bar"><button type="button" data-df-xray="' + id + '">👻 ' + L('X-ray', 'Rayons X') + '</button>') : ''}</div>`; }
  function draw() {
    const D = DEF[st.key];
    ui.body.innerHTML = `${window.CYDM ? `<p style="margin:0 0 8px"><button type="button" data-df-dm="1" style="background:linear-gradient(90deg,#2b7fd8,#7a4dff);color:#fff;border-color:transparent;font-weight:700">🛢 ${L('In-service damage: all 67 API RP 571 mechanisms in 3D →', 'Dommages en service : les 67 mécanismes de l’API RP 571 en 3D →')}</button></p>` : ''}<div class="cydf-list">${KEYS.map((k) => `<button type="button" data-df="${k}" class="${k === st.key ? 'on' : ''}">${esc(T2(DEF[k].n))}</button>`).join('')}</div>
${cmp ? compareHtml() : `<div class="cydf-layout"><div>${viewerBlock('a')}<p class="cylab-note">${L('Drag to rotate · wheel/pinch to zoom · ✂ Section cuts through the weld · 👻 X-ray makes the metal transparent · click the defect.', 'Glisser pour tourner · molette/pincer pour zoomer · ✂ Coupe traverse la soudure · 👻 Rayons X rend le métal transparent · cliquez le défaut.')}</p></div>
<div><h2 style="margin:0 0 6px">${esc(T2(D.n))}</h2><p>${esc(T2(D.d))}</p><p><b>${L('Typical causes', 'Causes typiques')}:</b> ${esc(T2(D.c))}</p>
<h3>${L('How each method may reveal it', 'Comment chaque méthode peut le révéler')}</h3>
${METHODS.map((m) => `<div class="cydf-m"><button type="button" data-df-m="${m}" class="${st.method === m ? 'on' : ''}" title="${L('Show in 3D', 'Montrer en 3D')}">${m}</button>${dots(D.m[m][0])}<span>${esc(T2(D.m[m][1]))}</span></div>`).join('')}
<p class="cylab-note">●●● ${L('good', 'bonne')} · ●●○ ${L('possible / depends', 'possible / selon le cas')} · ●○○ ${L('not expected', 'peu probable')} — ${L('general training guidance; real capability depends on procedure, orientation, size and operator.', 'repère de formation général ; la capacité réelle dépend de la procédure, de l’orientation, de la taille et de l’opérateur.')}</p>
${D.ut ? `<h3>📟 ${L('On the UT flaw detector', 'Sur le détecteur UT')}</h3><canvas class="cydf-img" data-df-ut></canvas>` : ''}${D.rt ? `<h3>🎞 ${L('On radiographic film', 'Sur film radiographique')}</h3><canvas class="cydf-img" data-df-rt></canvas>` : ''}
<p><button type="button" data-df-cmp="1">⚖ ${L('Compare with another defect', 'Comparer avec un autre défaut')}</button> <button type="button" data-df-ai="1">🧒 ${L('Explain this defect (AI tutor)', 'Expliquer ce défaut (tuteur IA)')}</button></p></div></div>`}`;
    mountViewer('a', st);
    if (cmp) mountViewer('b', cmp);
    requestAnimationFrame(() => {
      const u = ui.body.querySelector('[data-df-ut]'), rt = ui.body.querySelector('[data-df-rt]');
      try { if (u && window.CYUTSIM) window.CYUTSIM.signature(u, D.ut, 'reject'); if (rt && window.CYRTSIM) window.CYRTSIM.drawPatch(rt, D.rt, 'reject'); } catch (e) { console.error(e); }
    });
    window.dispatchEvent(new CustomEvent('cy-learn', { detail: { id: 'defect3d:' + st.key } }));
  }
  function mountViewer(id, state) {
    const v = ui.body.querySelector(`[data-v="${id}"]`); if (!v || !window.CY3 || !window.CY3.viewer) return;
    try { window.CY3.viewer(v, 'OTH', scene(state)); } catch (e) { console.error(e); }
    // an internal defect is only visible inside the metal: open it already cut
    if (!DEF[state.key].surf) { const sec = v.querySelector('[data-a="sec"]'); if (sec && !sec.classList.contains('on')) sec.click(); }
  }
  function compareHtml() {
    const A = DEF[st.key], B = DEF[cmp.key];
    return `<div class="cydf-cmp"><div>${viewerBlock('a')}<h3>${esc(T2(A.n))}</h3></div><div>${viewerBlock('b')}<h3><select data-df-cmpkey style="font:inherit;background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:6px">${KEYS.filter((k) => k !== st.key).map((k) => `<option value="${k}" ${k === cmp.key ? 'selected' : ''}>${esc(T2(DEF[k].n))}</option>`).join('')}</select></h3></div></div>
<table class="cytw-spec" style="width:100%;border-collapse:collapse;font-size:13px;margin-top:10px"><tr><td></td><td><b>${esc(T2(A.n))}</b></td><td><b>${esc(T2(B.n))}</b></td></tr>${METHODS.map((m) => `<tr><td><b>${m}</b></td><td>${dots(A.m[m][0])} ${esc(T2(A.m[m][1]))}</td><td>${dots(B.m[m][0])} ${esc(T2(B.m[m][1]))}</td></tr>`).join('')}
<tr><td><b>${L('Shape', 'Forme')}</b></td><td>${esc(T2(A.d))}</td><td>${esc(T2(B.d))}</td></tr></table>
<p><button type="button" data-df-cmp="0">← ${L('Back to the single view', 'Retour à la vue simple')}</button></p>`;
  }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.dfDm) { ui.close(); window.CYDM.open(); return; }
    if (d.df) { st = { key: d.df, xray: st.xray, method: null }; if (cmp && cmp.key === d.df) cmp.key = KEYS.find((k) => k !== d.df); return draw(); }
    if (d.dfM) {
      st.method = st.method === d.dfM ? null : d.dfM; ui.body.querySelectorAll('[data-df-m]').forEach((x) => x.classList.toggle('on', x.dataset.dfM === st.method));
      // volumetric methods are shown on the cut plane: switch the section on so the beam / shadow is visible
      const sec = ui.body.querySelector('[data-v="a"] [data-a="sec"]'); if (st.method && (st.method === 'UT' || st.method === 'RT') && sec && !sec.classList.contains('on')) sec.click();
      return;
    }
    if (d.dfXray) { const s = d.dfXray === 'a' ? st : cmp; s.xray = !s.xray; b.classList.toggle('on', s.xray); return; }
    if (d.dfCmp) { cmp = d.dfCmp === '1' ? { key: KEYS.find((k) => k !== st.key), xray: st.xray, method: null } : null; return draw(); }
    if (d.dfAi) { ui.close(); if (window.CY3 && window.CY3.beginner) window.CY3.beginner(L('Explain this weld discontinuity for a beginner: what it is, why it forms, why it matters, and which NDT methods find it best and why: ', 'Explique cette discontinuité de soudure pour un débutant : ce que c’est, pourquoi elle se forme, pourquoi c’est important, et quelles méthodes CND la trouvent le mieux et pourquoi : ') + T2(DEF[st.key].n)); }
  }
  function onChange(e) { if (e.target.matches('[data-df-cmpkey]')) { cmp = { key: e.target.value, xray: cmp ? cmp.xray : false, method: null }; draw(); } }
  window.CYDEF = { open, DEF };
  if (window.CYLAB) window.CYLAB.register({ icon: '🔬', available: () => true, open: () => open('crack'), title: () => L('3D defect lab', 'Labo 3D des défauts'), desc: () => L('7 weld and plate discontinuities in 3D: section and X-ray views, how UT, RT, MT, PT and VT reveal each one, A-scan and film images, side-by-side comparison.', '7 discontinuités de soudure et de tôle en 3D : coupe et rayons X, comment UT, RT, MT, PT et VT révèlent chacune, images A-scan et film, comparaison côte à côte.') });
}());
