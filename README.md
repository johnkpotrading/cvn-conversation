# CVN Conversation : mise en ligne pas à pas

Ce dossier contient **la vraie messagerie CVN Conversation** :

- une **version web installable** (sur PC, Mac, Android et iPhone, depuis le navigateur) ;
- un **APK Android**, fabriqué automatiquement par GitHub ;
- la **base de données** (comptes, amis, messages, Wizz, photos, fichiers) à installer sur Supabase.

Tu n'as rien à installer sur ton ordinateur. Tout se fait dans le navigateur, en trois étapes : **Supabase → GitHub → téléchargement**. Compte environ 30 minutes la première fois.

---

## Ce que fait l'application

| Fonction | Détail |
|---|---|
| Comptes | Inscription par e-mail + mot de passe + pseudo, mot de passe oublié |
| Amis | Ajout par e-mail ou pseudo exact. La personne doit **accepter** avant toute discussion |
| Statuts | En ligne, Occupé, Absent, Apparaître hors ligne (mise à jour en direct) |
| Profil | Photo, **pseudo en couleurs lettre par lettre**, symboles ★ ✿ ♥…, message perso, « ce que j'écoute » |
| Messages | Temps réel, « est en train d'écrire… », police, couleur, gras, italique |
| Smileys | 12 smileys : on tape :) :D ;) :p 8) (L)… et ils deviennent des images |
| GIF, clins d'œil | GIF animés, clins d'œil plein écran (Cœurs, Étoiles, Tonnerre…) |
| **Wizz** | Ouvre la conversation chez l'ami, fait **trembler la fenêtre** et **vibrer le téléphone**. Désactivable. Anti-spam : 1 Wizz toutes les 10 s |
| Fonds | 6 fonds de conversation + import de sa propre image |
| Fichiers | Photos et fichiers jusqu'à 10 Mo, visibles seulement par les deux personnes |
| Appels | Appels **webcam** et audio en direct, micro et caméra coupables |
| Sons | Sons de message, de connexion d'un ami et de Wizz, réglables |
| Sécurité | Bloquer, retirer un ami, **signaler un abus**, télécharger ses données |

---

## Étape 1 : la base de données (Supabase)

1. Crée un compte gratuit sur **https://supabase.com** puis clique **New project**.
   - Nom : `cvn-conversation`
   - Mot de passe de la base : génère-le et garde-le précieusement.
   - Région : **Europe (Paris ou Frankfurt)**, pour le RGPD et la vitesse.
2. Quand le projet est prêt, ouvre **SQL Editor** (menu de gauche) puis **New query**.
3. Ouvre le fichier `supabase/schema.sql` de ce dossier, copie **tout** son contenu, colle-le et clique **Run**. Le message « Success » doit s'afficher.
4. Va dans **Project Settings → API** (ou bouton **Connect**) et copie :
   - la **Project URL** (ex. `https://abcdefgh.supabase.co`) ;
   - la clé **anon public** (ou **publishable key**).
   > Ces deux informations peuvent être publiques : la sécurité est assurée par les règles installées à l'étape 3. **Ne copie jamais la clé `service_role` / `secret`.**
5. Ouvre `public/config.js` et colle-les entre les guillemets :
   ```js
   supabaseUrl: 'https://abcdefgh.supabase.co',
   supabaseAnonKey: 'eyJhbGciOi...',
   ```

Tant que ces deux lignes sont vides, l'application tourne en **mode démo**. Ce mode est pratique pour tester, mais rien ne passe par Internet.

---

## Étape 2 : GitHub (hébergement + fabrication de l'APK)

1. Crée un compte sur **https://github.com** si tu n'en as pas.
2. Clique **New repository**. Nom : `cvn-conversation`. Coche **Public** pour que la version web soit hébergée gratuitement.
3. Sur la page du dépôt vide, clique **uploading an existing file**. Glisse **tout le contenu** du dossier (pas le dossier lui-même), puis **Commit changes**.
   > ⚠️ Le dossier `.github` est caché sur Mac (touches **Cmd + Maj + .** pour l'afficher) : il doit absolument être envoyé, c'est lui qui fabrique l'APK. Vérifie qu'il apparaît bien dans le dépôt.
4. Dans le dépôt : **Settings → Pages → Build and deployment → Source : GitHub Actions**.
5. Ouvre l'onglet **Actions**. Deux tâches tournent : « Version web » (environ 1 min) et « APK Android » (environ 5 à 8 min). Une coche verte s'affiche quand c'est fini.
   Si une tâche a échoué avant l'étape 4, clique dessus puis **Re-run all jobs**.

**Retour sur Supabase (important pour les e-mails) :** dans **Authentication → URL Configuration** :
- **Site URL** : `https://TON-PSEUDO-GITHUB.github.io/cvn-conversation/`
- **Redirect URLs** : ajoute la même adresse.

Sans ça, les liens de confirmation d'inscription et de mot de passe oublié renvoient au mauvais endroit.

---

## Étape 3 : récupérer et installer

### Version web installable
Adresse : **`https://TON-PSEUDO-GITHUB.github.io/cvn-conversation/`**
- **PC / Mac (Chrome ou Edge)** : clique l'icône « Installer » à droite de la barre d'adresse. CVN s'ouvre alors dans sa propre fenêtre, avec son icône.
- **Android (Chrome)** : menu ⋮ → **Installer l'application**.
- **iPhone (Safari)** : bouton Partager → **Sur l'écran d'accueil**.

### APK Android
Dans le dépôt GitHub : **Releases → « CVN Conversation – dernier APK » → CVN-Conversation.apk**.
Ouvre ce lien sur le téléphone, télécharge le fichier, puis autorise l'installation depuis le navigateur quand Android le demande.
À chaque modification envoyée sur GitHub, un nouvel APK est fabriqué automatiquement, à la même adresse.

---

## Modifier l'application plus tard

Modifie un fichier directement sur GitHub (icône crayon), puis **Commit**. La version web et l'APK se mettent à jour tout seuls en quelques minutes.

Pour travailler sur ton ordinateur (facultatif) : installe Node.js 24, puis dans ce dossier lance `npm install` puis `npm run dev`, et ouvre http://localhost:8080.

Fichiers principaux :
- `public/config.js` : connexion à Supabase
- `src/ui/` : les écrans (connexion, contacts, conversation, profil, réglages, appels)
- `src/data.js` : smileys, clins d'œil, GIF, polices, fonds
- `public/app.css` : les couleurs et le style
- `supabase/schema.sql` : la base de données et ses règles de sécurité

---

## Avant d'ouvrir au grand public

Ces points ne bloquent pas les tests entre amis, mais il faut les régler avant d'inviter tes 500 000 nostalgiques :

1. **E-mails** : le service d'envoi intégré à Supabase est très limité (quelques e-mails par heure). Branche un vrai service d'envoi (Brevo, Resend…) dans **Authentication → Emails → SMTP Settings**.
2. **Appels vidéo partout** : sans serveur « TURN », certains réseaux (4G, entreprises) bloquent les appels. Ajoute-en un dans `public/config.js` (Metered, Twilio…).
3. **Notifications app fermée** : pour l'instant, tu es prévenu quand CVN est ouvert (même en arrière-plan). Les notifications quand l'app est complètement fermée demandent Firebase Cloud Messaging : c'est la prochaine étape technique.
4. **Google Play** : l'APK actuel est une version « debug », parfaite pour l'installer directement. Pour le Play Store, il faut un compte développeur Google et un APK signé.
5. **Juridique** : mentions légales, politique de confidentialité (RGPD) et conditions d'utilisation. Les signalements arrivent dans Supabase → **Table Editor → reports**. Pour supprimer un compte à la demande d'un utilisateur : **Authentication → Users**.
6. **Offre gratuite Supabase** : elle suffit pour démarrer. Vérifie les limites sur supabase.com/pricing avant un gros lancement. Les projets gratuits inactifs peuvent être mis en pause.
7. **Nom et logo** : dépose « CVN Conversation » à l'INPI avant de communiquer.

---

## Notifications (messages, Wizz, appels)

Les notifications passent par **Firebase** (Google, gratuit) et par une petite fonction Supabase nommée `notify`. Fichiers concernés :
- `supabase/notifications.sql` : appareils inscrits et envoi automatique à chaque message, Wizz ou appel ;
- `supabase/functions/notify/index.ts` : la fonction qui transmet à Firebase ;
- `android-extra/` et `scripts/patch_android.py` : le code Android (notifications, popup Wizz au milieu de l'écran) ;
- `public/sw.js` : les notifications sur PC, Mac et iPhone (version web installée).

Réglages côté utilisateur : **Réglages → Wizz et alertes** (activer les notifications, popup Wizz ou notification simple « WIZZ », bouton Tester).

Secrets à créer :
- GitHub → Settings → Secrets and variables → Actions : `GOOGLE_SERVICES_JSON` (contenu du fichier google-services.json) ;
- Supabase → Edge Functions → Secrets : `CVN_PUSH_SECRET` (valeur affichée par notifications.sql) et `FIREBASE_SERVICE_ACCOUNT` (contenu du fichier JSON de compte de service Firebase).
La fonction `notify` doit avoir la vérification JWT **désactivée** : elle vérifie elle-même le code secret.
