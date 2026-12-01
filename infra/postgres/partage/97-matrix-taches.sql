-- Partage des données de la suite Atrium, fichier 97 : tâches et approbations de toute la suite (Norma 2.4, contrat
-- commun norma/contrats/taches-v1.md § 4, décision du propriétaire du 27/11/2026, TA-1).
--
-- Chaque outil publie ses tâches et approbations ouvertes (et celles fermées depuis moins de 30 jours) dans
-- <outil>.pub_taches, une ligne par tâche et par personne destinataire, aux colonnes du contrat v1. Matrix les réunit ici :
--   - matrix.pub_taches : réunion (UNION ALL) des <outil>.pub_taches lisibles et conformes, aux 24 colonnes du contrat,
--     dans le même ordre (outil en tête). Chaque branche ne garde que les lignes où outil = l'outil qui publie (un outil
--     ne publie jamais au nom d'un autre). Une vue absente, illisible ou hors contrat est laissée de côté ; si aucune
--     n'est lisible, la vue existe quand même, vide, avec les mêmes colonnes (les outils la lisent sans erreur).
--   - matrix.pub_taches_sources : une ligne par outil — outil, etat (ok | absente | hors_contrat | illisible),
--     verifie_le (moment où ce fichier a été joué), message — pour que chaque outil affiche « <outil> : source
--     indisponible ».
-- Une colonne ajoutée en fin d'une <outil>.pub_taches (contrat § 2) ne la met pas hors contrat : seules les 24 premières
-- sont comparées et lues. Un changement incompatible est un contrat v2 (vues …_v2, autre fichier).
-- La vue ne sait pas qui regarde (session_user = rôle de l'outil) : chaque outil filtre par personne_id (contrat § 4), et
-- le contenu publié reste neutre (titre sans donnée sensible, `sensible`, contrat § 3).
--
-- Liste des outils lus : OUTILS ci-dessous, outils du registre de Norma sauf Matrix (contrôlée par
-- test/taches.test.mjs). Un outil ajouté au registre s'y ajoute ; un outil qui ne publie pas encore est « absente ».
-- Droits : matrix_app lit chaque <outil>.pub_taches par un lien « <outil>.pub_taches → matrix_app » ; chaque outil lit
-- matrix.pub_taches et matrix.pub_taches_sources par un lien (data/publications-depot.json), accordé par 90-droits.sql.
-- Exécution : en tant que matrix_app (propriétaire du schéma matrix), après 90-droits.sql :
--   psql "postgres://matrix_app:…@hôte:5432/atrium" -v ON_ERROR_STOP=1 -1 -f partage/97-matrix-taches.sql
-- Rejouer ce fichier après chaque publication d'une <outil>.pub_taches et 90-droits.sql (aujourd'hui aucune n'est
-- appliquée : la vue est vide et chaque source « absente »). Rejouable.

\set ON_ERROR_STOP on
-- Sans afficheur page par page : dans un terminal web (Coolify), il bloquait le script transaction ouverte.
\pset pager off

DO $taches$
DECLARE
  -- Outils du registre de Norma, sauf Matrix (OUTILS).
  v_outils constant text[] := ARRAY['keystone', 'codex', 'cursus', 'vigie', 'arche', 'crucible', 'clavis', 'modulus', 'vector', 'ingenium'];
  -- Contrat v1 (taches-v1.md § 2), dans l'ordre : nom:type.
  v_contrat constant text[] := ARRAY[
    'outil:text', 'tache_id:text', 'nature:text', 'type:text', 'type_libelle:text', 'type_libelle_en:text',
    'objet_ref:text', 'titre:text', 'personne_id:uuid', 'pour_le_compte_de:uuid', 'etat:text', 'resultat:text',
    'echeance:date', 'priorite:text', 'actions:text[]', 'decision_a_distance:boolean', 'sensible:boolean',
    'projet:text', 'site:text', 'filiale:text', 'lien:text', 'version:text', 'cree_le:timestamp with time zone',
    'maj_le:timestamp with time zone'];
  v_noms text;
  v_vide text;
  v_outil text;
  v_vue text;
  v_colonnes text[];
  v_branches text[] := '{}';
  v_sources text[] := '{}';
  v_etat text;
  v_message text;
BEGIN
  SELECT string_agg(format('%I', split_part(c, ':', 1)), ', ' ORDER BY n),
         string_agg(format('NULL::%s AS %I', split_part(c, ':', 2), split_part(c, ':', 1)), ', ' ORDER BY n)
    INTO v_noms, v_vide
    FROM unnest(v_contrat) WITH ORDINALITY AS t(c, n);

  FOREACH v_outil IN ARRAY v_outils LOOP
    v_vue := format('%I.pub_taches', v_outil);
    v_message := NULL;
    IF to_regclass(v_vue) IS NULL THEN
      v_etat := 'absente';
      v_message := format('%s.pub_taches n''est pas publiée', v_outil);
    ELSIF NOT has_table_privilege(v_vue, 'SELECT') THEN
      v_etat := 'illisible';
      v_message := format('%s.pub_taches n''est pas accordée à %s (lien « %s.pub_taches → %s »)', v_outil, current_user, v_outil, current_user);
    ELSE
      SELECT array_agg(a.attname || ':' || format_type(a.atttypid, a.atttypmod) ORDER BY a.attnum) INTO v_colonnes
        FROM pg_attribute a
       WHERE a.attrelid = v_vue::regclass AND a.attnum > 0 AND NOT a.attisdropped;
      IF coalesce(cardinality(v_colonnes), 0) < cardinality(v_contrat)
         OR v_colonnes[1:cardinality(v_contrat)] <> v_contrat THEN
        v_etat := 'hors_contrat';
        v_message := format('colonnes de %s.pub_taches différentes du contrat taches-v1 : %s', v_outil, array_to_string(v_colonnes, ', '));
      ELSE
        v_etat := 'ok';
        v_branches := v_branches || format('SELECT %s FROM %s WHERE outil = %L', v_noms, v_vue, v_outil);
      END IF;
    END IF;
    v_sources := v_sources || format('(%L::text, %L::text, %L::timestamptz, %L::text)', v_outil, v_etat, now(), v_message);
    IF v_etat <> 'ok' THEN RAISE WARNING 'matrix.pub_taches sans % : %', v_outil, v_message; END IF;
  END LOOP;

  -- Toujours au moins une branche : la vue vide a les colonnes et les types du contrat.
  IF cardinality(v_branches) = 0 THEN v_branches := ARRAY[format('SELECT %s WHERE false', v_vide)]; END IF;
  -- Un outil ajouté ou retiré change le nombre de branches, pas les colonnes : CREATE OR REPLACE suffit.
  EXECUTE 'CREATE OR REPLACE VIEW matrix.pub_taches WITH (security_barrier) AS ' || array_to_string(v_branches, ' UNION ALL ');
  EXECUTE 'CREATE OR REPLACE VIEW matrix.pub_taches_sources WITH (security_barrier) AS SELECT * FROM (VALUES '
          || array_to_string(v_sources, ', ')
          || ') AS s(outil, etat, verifie_le, message)';
  RAISE NOTICE 'matrix.pub_taches : % source(s) lue(s) sur %.', (SELECT count(*) FROM unnest(v_branches) b WHERE b NOT LIKE '%WHERE false'), cardinality(v_outils);
END $taches$;

COMMENT ON VIEW matrix.pub_taches IS 'Contrat taches-v1 (Norma 2.4, contrats/taches-v1.md) : réunion des <outil>.pub_taches lisibles et conformes, une ligne par tâche et par destinataire. Chaque outil filtre par personne_id. Lecteurs : les <outil>_app, par un lien du registre.';
COMMENT ON VIEW matrix.pub_taches_sources IS 'Contrat taches-v1 § 4 : état de chaque <outil>.pub_taches (ok, absente, hors_contrat, illisible) au dernier passage de 97-matrix-taches.sql. Lecteurs : les <outil>_app, par un lien du registre.';
