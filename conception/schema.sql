-- Schéma de la base (SQLite). Tests : python3 conception/test_schema.py
--
--   RECAP ── EVENEMENT(S) ── PERSONNES ── LIENS ── EXTRAITS
--     └── CREATIONS (histoire, visuel...), faites à partir des liens
--   SESSION : un passage avec un modèle. Tout ce qui est créé pointe vers la sienne.
--
-- Règles
--   1. Un lien dit ce qu'on voit ou lit, jamais ce qui manque, sans interpréter.
--   2. Un lien est libre : plusieurs modèles peuvent en créer, même contradictoires.
--      La vue lien_retenu tranche, sans rien supprimer.
--   3. Pas de session = fait par le créateur. Ses choix passent toujours devant.
--   4. Une création terminée ne change plus : on en fait une nouvelle version.
--   5. Les colonnes « type » marquées [code] ont leur liste dans le code :
--      en ajouter une valeur ne change pas la base.
--   6. Les modèles ne reçoivent pas les noms : un numéro sur les photos, une variable
--      {p12} (12 = personne.id) dans les textes. Les créations gardent ces variables,
--      remplacées par les prénoms à l'affichage. Les originaux restent dans la base.
--
-- À chaque connexion : PRAGMA foreign_keys = ON;
-- Dates en texte ISO 8601, UTC. Réglages et contenus structurés en JSON.
-- CREATE TABLE IF NOT EXISTS : une table arrivée après coup. L'app l'ajoute aux bases déjà créées.

-- ============ 1. Événements et personnes ============

CREATE TABLE evenement (
  id          INTEGER PRIMARY KEY,
  nom         TEXT NOT NULL,
  debut       TEXT,
  fin         TEXT,
  description TEXT
);

CREATE TABLE personne (
  id     INTEGER PRIMARY KEY,
  prenom TEXT NOT NULL,
  nom    TEXT,
  accord TEXT CHECK (accord IN ('feminin', 'masculin')) -- choisi par le créateur, pour écrire « tu es arrivée » ; vide = tournures neutres
);

-- Surnoms et autres façons d'écrire un nom, à remplacer aussi par la variable.
CREATE TABLE alias (
  personne_id INTEGER NOT NULL REFERENCES personne(id) ON DELETE CASCADE,
  texte       TEXT NOT NULL,
  PRIMARY KEY (personne_id, texte)
);

-- Une même personne peut participer à plusieurs événements.
CREATE TABLE participation (
  evenement_id INTEGER NOT NULL REFERENCES evenement(id) ON DELETE CASCADE,
  personne_id  INTEGER NOT NULL REFERENCES personne(id) ON DELETE CASCADE,
  PRIMARY KEY (evenement_id, personne_id)
);

-- ============ 2. Fichiers, anecdotes et extraits ============

CREATE TABLE fichier (
  id           INTEGER PRIMARY KEY,
  evenement_id INTEGER NOT NULL REFERENCES evenement(id) ON DELETE CASCADE,
  chemin       TEXT NOT NULL,
  mime_type    TEXT NOT NULL,     -- 'image/jpeg', 'video/mp4', 'application/pdf'
  taille       INTEGER NOT NULL CHECK (taille >= 0), -- en octets
  nom_origine  TEXT,
  empreinte    TEXT NOT NULL,     -- SHA-256 du contenu, évite les doublons
  pris_le      TEXT,
  duree_ms     INTEGER,
  ajoute_le    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (evenement_id, empreinte)
);

-- Un souvenir écrit dans l'app. S'il est modifié, refaire son extrait et ses liens.
-- Il a un événement, ou au moins une personne, ou les deux. À la création, c'est le
-- code qui le vérifie (deux tables) ; ensuite, les déclencheurs y veillent.
CREATE TABLE anecdote (
  id           INTEGER PRIMARY KEY,
  evenement_id INTEGER REFERENCES evenement(id) ON DELETE SET NULL,
  texte        TEXT NOT NULL CHECK (TRIM(texte) <> ''),
  auteur_id    INTEGER REFERENCES personne(id) ON DELETE SET NULL, -- qui la raconte ; vide = le créateur
  cree_le      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Les personnes que l'anecdote concerne.
CREATE TABLE anecdote_personne (
  anecdote_id INTEGER NOT NULL REFERENCES anecdote(id) ON DELETE CASCADE,
  personne_id INTEGER NOT NULL REFERENCES personne(id) ON DELETE CASCADE,
  PRIMARY KEY (anecdote_id, personne_id)
);

-- Les photos, vidéos ou documents qu'elle raconte.
CREATE TABLE IF NOT EXISTS anecdote_fichier (
  anecdote_id INTEGER NOT NULL REFERENCES anecdote(id) ON DELETE CASCADE,
  fichier_id  INTEGER NOT NULL REFERENCES fichier(id) ON DELETE CASCADE,
  PRIMARY KEY (anecdote_id, fichier_id)
);

-- Événement supprimé : l'anecdote reste si elle concerne quelqu'un, sinon elle part avec.
CREATE TRIGGER evenement_supprime BEFORE DELETE ON evenement
BEGIN
  DELETE FROM anecdote WHERE evenement_id = OLD.id
    AND NOT EXISTS (SELECT 1 FROM anecdote_personne WHERE anecdote_id = anecdote.id);
END;
-- Personne supprimée : même logique dans l'autre sens.
CREATE TRIGGER personne_supprimee BEFORE DELETE ON personne
BEGIN
  DELETE FROM anecdote WHERE evenement_id IS NULL
    AND EXISTS (SELECT 1 FROM anecdote_personne WHERE anecdote_id = anecdote.id AND personne_id = OLD.id)
    AND NOT EXISTS (SELECT 1 FROM anecdote_personne WHERE anecdote_id = anecdote.id AND personne_id <> OLD.id);
END;
-- On ne détache pas à la main la dernière attache.
CREATE TRIGGER anecdote_garde_personne BEFORE DELETE ON anecdote_personne
WHEN EXISTS (SELECT 1 FROM anecdote WHERE id = OLD.anecdote_id AND evenement_id IS NULL)
 AND NOT EXISTS (SELECT 1 FROM anecdote_personne WHERE anecdote_id = OLD.anecdote_id AND personne_id <> OLD.personne_id)
BEGIN SELECT RAISE(ABORT, 'une anecdote doit garder un événement ou une personne'); END;
CREATE TRIGGER anecdote_garde_evenement BEFORE UPDATE OF evenement_id ON anecdote
WHEN NEW.evenement_id IS NULL
 AND NOT EXISTS (SELECT 1 FROM anecdote_personne WHERE anecdote_id = OLD.id)
BEGIN SELECT RAISE(ABORT, 'une anecdote doit garder un événement ou une personne'); END;

-- Ce qu'on analyse, tiré d'un fichier ou d'une anecdote : une image ou un passage de texte.
-- Pas d'extrait vidéo : une vidéo donne des images, et du texte si on transcrit le son.
-- Pour compter, compter les fichiers et non les extraits : une vidéo donne beaucoup
-- d'images et pèserait sinon plus lourd que les photos.
CREATE TABLE extrait (
  id         INTEGER PRIMARY KEY,
  fichier_id INTEGER REFERENCES fichier(id) ON DELETE CASCADE,
  anecdote_id INTEGER REFERENCES anecdote(id) ON DELETE CASCADE,
  type       TEXT NOT NULL CHECK (type IN ('image', 'texte')),
  ordre      INTEGER NOT NULL DEFAULT 0,
  debut_ms   INTEGER,             -- position dans la vidéo
  chemin     TEXT,                -- image tirée d'une vidéo ; vide = le fichier lui-même
  texte      TEXT,
  UNIQUE (fichier_id, type, ordre),
  UNIQUE (anecdote_id, ordre),
  CHECK ((fichier_id IS NULL) <> (anecdote_id IS NULL)), -- l'un ou l'autre
  CHECK (anecdote_id IS NULL OR type = 'texte'),
  CHECK (type = 'image' OR texte IS NOT NULL)
);

-- ============ 3. Modèles, guides et sessions ============

CREATE TABLE moteur (
  id       INTEGER PRIMARY KEY,
  nom      TEXT NOT NULL,         -- 'MediaPipe visage', 'Claude Code'
  version  TEXT NOT NULL DEFAULT '',
  genre    TEXT NOT NULL,         -- [code] 'local', 'commande', 'mcp', 'api'
  reglages TEXT NOT NULL DEFAULT '{}', -- jamais de clé secrète
  actif    INTEGER NOT NULL DEFAULT 1,
  UNIQUE (nom, version)
);

-- Un moteur qui donne le choix (Claude Code, un service avec une clé) est un fournisseur : il a plusieurs modèles.
-- Ici, ceux que le créateur ajoute. Ceux que l'app connaît d'avance sont dans catalogue.py.
CREATE TABLE IF NOT EXISTS modele (
  moteur_id INTEGER NOT NULL REFERENCES moteur(id) ON DELETE CASCADE,
  nom       TEXT NOT NULL,        -- tel que le fournisseur l'écrit : 'claude-opus-5-6'
  images    INTEGER NOT NULL DEFAULT 1, -- sait regarder des images
  PRIMARY KEY (moteur_id, nom)
);

-- Ce qu'un moteur sait faire, et sa vitesse mesurée sur cet appareil.
CREATE TABLE capacite (
  moteur_id    INTEGER NOT NULL REFERENCES moteur(id) ON DELETE CASCADE,
  travail      TEXT NOT NULL,     -- [code] une famille de liens ou un type de création
  ms_par_unite INTEGER,           -- vide = pas encore mesuré
  mesure_le    TEXT,
  PRIMARY KEY (moteur_id, travail)
);

-- Un accès MCP ouvert à une IA.
CREATE TABLE connexion (
  id          INTEGER PRIMARY KEY,
  moteur_id   INTEGER NOT NULL REFERENCES moteur(id) ON DELETE CASCADE,
  portee      TEXT NOT NULL CHECK (portee IN ('locale', 'en_ligne')),
  adresse     TEXT,
  jeton_hache TEXT,               -- jamais le jeton lui-même
  voir_images INTEGER NOT NULL DEFAULT 0,
  peut_ecrire INTEGER NOT NULL DEFAULT 1,
  expire_le   TEXT,
  active      INTEGER NOT NULL DEFAULT 1,
  CHECK (portee = 'locale' OR jeton_hache IS NOT NULL)
);

-- Indications réutilisables : un ton, ou une marque visuelle (voir marque.md).
CREATE TABLE guide (
  id      INTEGER PRIMARY KEY,
  type    TEXT NOT NULL,          -- [code] 'ton', 'marque'
  nom     TEXT NOT NULL,
  contenu TEXT NOT NULL,          -- texte libre
  reglages TEXT NOT NULL DEFAULT '{}', -- JSON : couleurs, formes, mouvement... et ce qu'il a choisi lui-même
  fourni  INTEGER NOT NULL DEFAULT 0, -- 1 = livré avec l'app
  UNIQUE (type, nom)
);

-- Les scènes sur mesure : écrites par une IA avec les mots du créateur (voir scenes-sur-mesure.md). Une ligne par version.
-- Celle qu'il garde peut servir dans ses récaps, qui en font chacun une copie : la changer ou la supprimer ne les abîme pas.
CREATE TABLE IF NOT EXISTS scene (
  id         INTEGER PRIMARY KEY,
  famille_id INTEGER REFERENCES scene(id) ON DELETE CASCADE, -- sa première version ; vide = c'est elle
  nom        TEXT NOT NULL,
  phrase     TEXT NOT NULL,       -- ce qu'on y voit : c'est d'après elle qu'une mise en scène la choisit
  photos_min INTEGER NOT NULL,
  photos_max INTEGER NOT NULL,
  code       TEXT NOT NULL,       -- le fichier entier, tel que l'IA l'a écrit
  voulue     TEXT NOT NULL,       -- ce que le créateur a demandé : la scène, ou ce qu'il fallait y changer
  remarques  TEXT NOT NULL DEFAULT '[]', -- JSON : ce que l'essai a remarqué, à corriger à la prochaine retouche
  gardee     INTEGER NOT NULL DEFAULT 0, -- une seule version par scène
  cree_le    TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (photos_min BETWEEN 0 AND photos_max)
);

-- Un passage avec un modèle. Changer de modèle en route = ouvrir une autre session
-- et lui confier ce qui reste.
CREATE TABLE session (
  id          INTEGER PRIMARY KEY,
  type        TEXT NOT NULL,      -- [code] 'preparer', 'lier', 'raconter', 'deduire_marque', 'mettre_en_scene', 'decorer', 'dessiner_motifs', 'ecrire_scene', 'decrire_lien', 'essayer_photos', 'essayer_textes'
  moteur_id   INTEGER NOT NULL REFERENCES moteur(id),
  modele      TEXT,               -- celui que le créateur a choisi, ou celui que le moteur annonce
  guide_id    INTEGER REFERENCES guide(id) ON DELETE SET NULL,
  guide_texte TEXT,               -- copie du guide au moment du passage, réglages compris
  indications TEXT,               -- 'plus court', 'moins de couleurs'
  reglages    TEXT NOT NULL DEFAULT '{}',
  etat        TEXT NOT NULL DEFAULT 'en_cours'
              CHECK (etat IN ('en_cours', 'pause', 'terminee', 'arretee', 'echouee')),
  erreur      TEXT,
  ecartee     INTEGER NOT NULL DEFAULT 0, -- 1 = ignorer tous ses liens, sans les effacer
  debut       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  vue_le      TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, -- signe de vie ; trop vieux = session perdue, à mettre en pause
  fin         TEXT
);
CREATE TRIGGER session_moteur_fixe BEFORE UPDATE OF moteur_id ON session
WHEN NEW.moteur_id <> OLD.moteur_id
BEGIN SELECT RAISE(ABORT, 'changer de modèle = ouvrir une autre session'); END;

-- ============ 4. Les types de lien (chargés depuis liens.md, ou ajoutés par le créateur) ============

CREATE TABLE famille (
  id                TEXT PRIMARY KEY, -- 'visages', 'expressions', 'roles'
  nom               TEXT NOT NULL,
  type_extrait      TEXT NOT NULL CHECK (type_extrait IN ('image', 'texte')),
  prerequis_id      TEXT REFERENCES famille(id), -- 'expressions' attend 'visages'
  moteur_prefere_id INTEGER REFERENCES moteur(id) ON DELETE SET NULL,
  -- Un lien ajouté par le créateur a sa propre famille : on sait ainsi où il a déjà été cherché.
  perso             INTEGER NOT NULL DEFAULT 0,
  actif             INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE type_lien (
  id         TEXT PRIMARY KEY,    -- 'sourit', 'visage_neutre', 'a_cote_de'
  famille_id TEXT NOT NULL REFERENCES famille(id),
  libelle    TEXT NOT NULL,       -- 'a le visage neutre' : se comprend seul
  serie      TEXT,                -- types qui s'excluent : 'expression' ; vide = cumulable
  precise    TEXT NOT NULL DEFAULT 'rien' CHECK (precise IN ('rien', 'personne', 'texte')), -- sans effet avec une regle : c'est elle qui le dit
  fiabilite  TEXT NOT NULL DEFAULT 'C' CHECK (fiabilite IN ('A', 'B', 'C')),
  concerne   TEXT NOT NULL DEFAULT 'personne' CHECK (concerne IN ('personne', 'extrait')),
  reciproque INTEGER NOT NULL DEFAULT 0, -- 1 = vaut dans les deux sens ('a_cote_de') : le code crée aussi l'inverse
  actif      INTEGER NOT NULL DEFAULT 1,
  regle      TEXT,                -- ce que le créateur demande de repérer, avec ses mots
  cree_le    TEXT                 -- ajouté par le créateur ; vide = livré avec l'app
);

-- Ce que le créateur a changé à cette liste. À part, car les types livrés sont rechargés à chaque démarrage.
CREATE TABLE IF NOT EXISTS choix_lien (
  type_lien_id TEXT PRIMARY KEY REFERENCES type_lien(id) ON DELETE CASCADE,
  libelle      TEXT,              -- un type livré qu'il a renommé ; les modèles qui regardent les photos gardent le nom livré
  ecarte       INTEGER NOT NULL DEFAULT 0, -- 1 = ne plus le montrer ni le raconter, sans effacer ses liens
  groupe       TEXT REFERENCES famille(id), -- un type du créateur : la famille livrée où il le range
  remplace     TEXT UNIQUE REFERENCES type_lien(id) -- un type du créateur : le type livré dont il prend la place
);

-- Les extraits analysés pendant qu'un type était écarté. S'il revient, ils ne comptent pas dans ses totaux.
CREATE TABLE IF NOT EXISTS lien_non_cherche (
  type_lien_id TEXT NOT NULL REFERENCES type_lien(id) ON DELETE CASCADE,
  extrait_id   INTEGER NOT NULL REFERENCES extrait(id) ON DELETE CASCADE,
  PRIMARY KEY (type_lien_id, extrait_id)
);

-- ============ 5. Le travail en attente ============

-- Un petit morceau d'une session : préparer un fichier, ou chercher une famille de
-- liens dans un extrait. Une tâche terminée ne se refait que dans une autre session.
CREATE TABLE tache (
  id         INTEGER PRIMARY KEY,
  session_id INTEGER NOT NULL REFERENCES session(id) ON DELETE CASCADE,
  fichier_id INTEGER REFERENCES fichier(id) ON DELETE CASCADE,
  extrait_id INTEGER REFERENCES extrait(id) ON DELETE CASCADE,
  famille_id TEXT REFERENCES famille(id),
  etat       TEXT NOT NULL DEFAULT 'attente'
             CHECK (etat IN ('attente', 'en_cours', 'terminee', 'echouee')),
  essais     INTEGER NOT NULL DEFAULT 0,
  erreur     TEXT,
  CHECK ((fichier_id IS NOT NULL AND extrait_id IS NULL AND famille_id IS NULL)
      OR (fichier_id IS NULL AND extrait_id IS NOT NULL AND famille_id IS NOT NULL))
);
CREATE UNIQUE INDEX tache_unique ON tache (
  session_id, IFNULL(fichier_id, 0), IFNULL(extrait_id, 0), IFNULL(famille_id, '')
);

-- ============ 6. Personnes dans les extraits, et liens ============

-- Des visages qui se ressemblent. Nommer la grappe nomme tous ses visages.
CREATE TABLE grappe (
  id          INTEGER PRIMARY KEY,
  personne_id INTEGER REFERENCES personne(id) ON DELETE SET NULL,
  ignoree     INTEGER NOT NULL DEFAULT 0 -- passant, inconnu
);

-- Le lien de base : cette personne apparaît dans cet extrait (vue ou citée).
-- Les autres liens s'appuient dessus. Sans cadre, il peut être ajouté à la main,
-- pour quelqu'un de dos par exemple.
CREATE TABLE apparition (
  id          INTEGER PRIMARY KEY,
  extrait_id  INTEGER NOT NULL REFERENCES extrait(id) ON DELETE CASCADE,
  grappe_id   INTEGER REFERENCES grappe(id) ON DELETE SET NULL,
  personne_id INTEGER REFERENCES personne(id) ON DELETE SET NULL, -- correction ou citation, passe avant la grappe
  x REAL, y REAL, largeur REAL, hauteur REAL, -- de 0 à 1 ; vide pour un texte
  vecteur     BLOB,               -- empreinte du visage, comparable seulement à modèle égal
  session_id  INTEGER REFERENCES session(id),
  UNIQUE (id, extrait_id)
);
CREATE INDEX apparition_extrait ON apparition (extrait_id);

-- L'album d'une personne : chaque photo ou vidéo où on la voit, une seule fois.
CREATE VIEW album AS
SELECT COALESCE(a.personne_id, g.personne_id) AS personne_id,
       f.id AS fichier_id, f.evenement_id, f.chemin, f.mime_type, f.pris_le,
       MIN(e.debut_ms)      AS premier_ms,  -- où la voir d'abord, dans une vidéo
       COUNT(DISTINCT e.id) AS nb_images    -- 1 pour une photo
FROM apparition a
JOIN extrait e ON e.id = a.extrait_id AND e.type = 'image'
JOIN fichier f ON f.id = e.fichier_id
LEFT JOIN grappe g ON g.id = a.grappe_id
LEFT JOIN session s ON s.id = a.session_id
WHERE COALESCE(a.personne_id, g.personne_id) IS NOT NULL AND IFNULL(s.ecartee, 0) = 0
GROUP BY 1, 2;

CREATE TABLE lien (
  id                  INTEGER PRIMARY KEY,
  type_lien_id        TEXT NOT NULL REFERENCES type_lien(id),
  extrait_id          INTEGER NOT NULL REFERENCES extrait(id) ON DELETE CASCADE,
  apparition_id       INTEGER,    -- la personne ; vide = lien sur l'extrait seul
  autre_apparition_id INTEGER,    -- précision : à côté de qui
  texte               TEXT,       -- précision : 'trésorier'
  confiance           REAL,
  session_id          INTEGER REFERENCES session(id), -- vide = créé par le créateur
  retire              INTEGER NOT NULL DEFAULT 0,     -- jugé faux ; vaut aussi pour les liens identiques à venir
  cree_le             TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (apparition_id, extrait_id) REFERENCES apparition(id, extrait_id) ON DELETE CASCADE,
  FOREIGN KEY (autre_apparition_id, extrait_id) REFERENCES apparition(id, extrait_id) ON DELETE CASCADE,
  CHECK (autre_apparition_id IS NULL OR (apparition_id IS NOT NULL AND autre_apparition_id <> apparition_id))
);
CREATE UNIQUE INDEX lien_unique ON lien (
  extrait_id, type_lien_id, IFNULL(apparition_id, 0), IFNULL(autre_apparition_id, 0),
  IFNULL(texte, ''), IFNULL(session_id, 0)
);

-- Tous les liens des sessions non écartées, avec qui ils concernent et ce que le créateur en a dit.
-- cle : deux liens de même clé disent la même chose, quel que soit le modèle.
CREATE VIEW lien_juge AS
WITH base AS (
  SELECT l.*, t.serie, t.fiabilite,
         COALESCE(a.personne_id, g.personne_id) AS personne_id,
         COALESCE(b.personne_id, h.personne_id) AS autre_personne_id,
         COALESCE('p' || COALESCE(a.personne_id, g.personne_id), 'a' || l.apparition_id, '') AS qui,
         l.extrait_id || '|' || l.type_lien_id || '|' ||
         COALESCE('p' || COALESCE(a.personne_id, g.personne_id), 'a' || l.apparition_id, '') || '|' ||
         COALESCE('p' || COALESCE(b.personne_id, h.personne_id), 'a' || l.autre_apparition_id, '') || '|' ||
         IFNULL(l.texte, '') AS cle,
         CASE WHEN l.session_id IS NULL THEN 2 WHEN s.moteur_id = f.moteur_prefere_id THEN 1 ELSE 0 END AS priorite
  FROM lien l
  JOIN type_lien t ON t.id = l.type_lien_id
  JOIN famille f ON f.id = t.famille_id
  LEFT JOIN session s ON s.id = l.session_id
  LEFT JOIN apparition a ON a.id = l.apparition_id
  LEFT JOIN grappe g ON g.id = a.grappe_id
  LEFT JOIN apparition b ON b.id = l.autre_apparition_id
  LEFT JOIN grappe h ON h.id = b.grappe_id
  WHERE IFNULL(s.ecartee, 0) = 0 OR l.retire = 1
)
SELECT *,
       MAX(retire) OVER (PARTITION BY cle) AS faux,
       MAX(session_id IS NULL AND retire = 0) OVER (PARTITION BY cle) AS confirme,
       MAX(session_id IS NULL AND retire = 0) OVER (PARTITION BY extrait_id, qui, IFNULL(serie, cle)) AS tranche
FROM base;

-- Les liens à utiliser : un seul par série, et un seul exemplaire de chaque lien.
-- Priorité : le créateur, puis le modèle préféré de la famille, puis la session la plus récente.
-- Un lien de fiabilité C n'est utilisé qu'une fois confirmé, c'est-à-dire recréé sans session.
CREATE VIEW lien_retenu AS
SELECT id, type_lien_id, serie, extrait_id, personne_id, autre_personne_id, texte,
       apparition_id, autre_apparition_id, session_id, cle
FROM (
  SELECT *, ROW_NUMBER() OVER (
    PARTITION BY extrait_id, qui, IFNULL('s:' || serie, cle)
    ORDER BY priorite DESC, session_id DESC, id DESC
  ) AS rang
  FROM lien_juge
  WHERE faux = 0 AND (session_id IS NULL OR fiabilite <> 'C')
) WHERE rang = 1;

-- Les liens incertains que le créateur n'a pas encore jugés, chacun une fois.
CREATE VIEW lien_a_relire AS
SELECT MAX(id) AS id, type_lien_id, extrait_id, personne_id, autre_personne_id, texte, cle,
       COUNT(DISTINCT session_id) AS nb_sessions -- plusieurs modèles d'accord : à montrer en premier
FROM lien_juge
WHERE fiabilite = 'C' AND session_id IS NOT NULL AND faux = 0 AND confirme = 0 AND tranche = 0
GROUP BY cle;

-- ============ 7. Récaps et créations ============

CREATE TABLE recap (
  id      INTEGER PRIMARY KEY,
  titre   TEXT NOT NULL,
  cree_le TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Un récap couvre un ou plusieurs événements ; un événement peut servir à plusieurs récaps.
CREATE TABLE recap_evenement (
  recap_id     INTEGER NOT NULL REFERENCES recap(id) ON DELETE CASCADE,
  evenement_id INTEGER NOT NULL REFERENCES evenement(id) ON DELETE CASCADE,
  PRIMARY KEY (recap_id, evenement_id)
);

-- Ce qu'un récap ne doit pas dire. Passe avant le guide.
CREATE TABLE IF NOT EXISTS a_taire (
  id       INTEGER PRIMARY KEY,
  recap_id INTEGER NOT NULL REFERENCES recap(id) ON DELETE CASCADE,
  texte    TEXT NOT NULL
);

-- La matière d'un récap : les extraits de ses événements, plus les anecdotes sans
-- événement qui concernent au moins un de leurs participants.
CREATE VIEW recap_extrait AS
SELECT re.recap_id, e.id AS extrait_id
FROM recap_evenement re
JOIN fichier f ON f.evenement_id = re.evenement_id
JOIN extrait e ON e.fichier_id = f.id
UNION
SELECT re.recap_id, e.id
FROM recap_evenement re
JOIN anecdote a ON a.evenement_id = re.evenement_id
JOIN extrait e ON e.anecdote_id = a.id
UNION
SELECT re.recap_id, e.id
FROM recap_evenement re
JOIN participation p ON p.evenement_id = re.evenement_id
JOIN anecdote_personne ap ON ap.personne_id = p.personne_id
JOIN anecdote a ON a.id = ap.anecdote_id AND a.evenement_id IS NULL
JOIN extrait e ON e.anecdote_id = a.id;

-- Ce qu'on fabrique pour un récap, une ligne par version.
CREATE TABLE creation (
  id          INTEGER PRIMARY KEY,
  recap_id    INTEGER NOT NULL REFERENCES recap(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,      -- [code] 'histoire', 'visuel', 'musique'...
  personne_id INTEGER REFERENCES personne(id) ON DELETE CASCADE, -- vide = tout le groupe
  partie      TEXT,               -- 'scene-3' ; vide = en entier
  version     INTEGER NOT NULL,
  session_id  INTEGER REFERENCES session(id), -- vide = faite à la main
  contenu     TEXT,               -- JSON, forme propre au type, vérifiée par le code ; {p12} pour les personnes
  chemin      TEXT,               -- image, vidéo ou page ; contenu et chemin vides = pas encore faite
  choisie     INTEGER NOT NULL DEFAULT 0,
  cree_le     TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (choisie = 0 OR contenu IS NOT NULL OR chemin IS NOT NULL)
);
CREATE UNIQUE INDEX creation_version ON creation (
  recap_id, type, IFNULL(personne_id, 0), IFNULL(partie, ''), version
);
CREATE UNIQUE INDEX creation_choisie ON creation (
  recap_id, type, IFNULL(personne_id, 0), IFNULL(partie, '')
) WHERE choisie = 1;
CREATE TRIGGER creation_figee BEFORE UPDATE OF contenu, chemin, session_id ON creation
WHEN OLD.contenu IS NOT NULL OR OLD.chemin IS NOT NULL
BEGIN SELECT RAISE(ABORT, 'création terminée : faire une nouvelle version'); END;

-- Les liens utilisés : retrouve les photos derrière une histoire.
-- cle est copiée de lien_retenu : ce que le lien disait au moment où on l'a utilisé.
CREATE TABLE creation_lien (
  creation_id INTEGER NOT NULL REFERENCES creation(id) ON DELETE CASCADE,
  lien_id     INTEGER NOT NULL REFERENCES lien(id) ON DELETE CASCADE,
  cle         TEXT NOT NULL,
  PRIMARY KEY (creation_id, lien_id)
);

-- Les créations utilisées : un visuel part d'une histoire.
CREATE TABLE creation_source (
  creation_id INTEGER NOT NULL REFERENCES creation(id) ON DELETE CASCADE,
  source_id   INTEGER NOT NULL REFERENCES creation(id) ON DELETE CASCADE,
  PRIMARY KEY (creation_id, source_id),
  CHECK (creation_id <> source_id)
);

-- Créations choisies dont la matière a changé : ce que disait un lien utilisé n'est plus retenu,
-- ou une création utilisée n'est plus la version choisie. À signaler, pas à refaire d'office.
-- Ne signale pas ce qui est arrivé depuis : voir domaines/recaps/nouveautes.py.
CREATE VIEW creation_a_revoir AS
WITH RECURSIVE touchee(id) AS (
  SELECT creation_id FROM creation_lien WHERE cle NOT IN (SELECT cle FROM lien_retenu)
  UNION
  SELECT cs.creation_id FROM creation_source cs JOIN creation c ON c.id = cs.source_id WHERE c.choisie = 0
  UNION
  SELECT cs.creation_id FROM creation_source cs JOIN touchee t ON t.id = cs.source_id
)
SELECT c.* FROM creation c JOIN touchee USING (id) WHERE c.choisie = 1;

CREATE TABLE partage (
  id          INTEGER PRIMARY KEY,
  creation_id INTEGER NOT NULL REFERENCES creation(id) ON DELETE CASCADE,
  jeton_hache TEXT NOT NULL UNIQUE,
  expire_le   TEXT,
  coupe       INTEGER NOT NULL DEFAULT 0
);
