# Café : courriel « quelque chose t'attend »

Date : 2026-12-29. Branche : `claude/cafe-unread-email`, à partir de `origin/main` (`d356b652`).

**État : copie locale, éteint. Aucun courriel réel n'a été envoyé et aucune base hébergée n'a été modifiée.**

## Qui reçoit un courriel

Une personne membre du Café, si **toutes** ces conditions sont vraies :

- un message privé non lu, ou une demande de contact, attend depuis au moins 30 minutes et au plus 7 jours ;
- elle n'est pas au Café en ce moment ;
- elle n'a pas reçu ce courriel depuis 24 heures ;
- quelque chose de nouveau est arrivé depuis le dernier courriel (un message n'est jamais annoncé deux fois) ;
- elle n'a pas désactivé ces courriels, et aucune des deux personnes n'a bloqué l'autre ;
- il est entre 8 h et 21 h à Montréal ;
- son compte est actif et son adresse est confirmée.

Les tables (salons) n'envoient rien.

## Ce que contient le courriel

Le prénom des contacts déjà acceptés et le nombre de messages. **Jamais** le texte d'un message, ni le nom d'une personne pas encore acceptée. Un nom qui ressemble à un lien est remplacé par « Un de tes contacts ». Français, anglais ou espagnol selon le compte.

## Comment l'arrêter

- la case dans « Mon profil », au Café ;
- le lien au bas du courriel, sans se connecter (une page demande de confirmer : les robots de messagerie ouvrent aussi les liens) ;
- le bouton « Se désabonner » de Gmail ou d'Apple Mail.

La case est cochée au départ.

## Mise en marche, dans cet ordre

Chaque étape demande un accord distinct.

1. Sauvegarde de la base.
2. `20261229150000_cafe_conversation_state.sql` (non lus et « Vu »), puis `20261229180000_cafe_unread_email.sql`.
3. Mise en ligne du code. Rien ne part encore : la case reste cachée.
4. Vercel, production : `CAFE_UNREAD_EMAIL_ENABLED=true`, puis redéployer. La case apparaît.
5. GitHub, variable du dépôt : `CAFE_UNREAD_EMAIL_ENABLED=true`. Le secret `CRON_SECRET` est celui des rappels de cours. Le premier envoi part à l'heure suivante, entre 8 h et 21 h.

Pour tout arrêter : enlever l'une des deux variables. Celle de GitHub agit sans redéployer.

## Si quelque chose échoue

La réservation est notée avant l'envoi. Une panne peut donc faire perdre un courriel, mais jamais l'envoyer deux fois ; le prochain message en déclenche un nouveau. Le journal ne contient que des totaux : `sent`, `skipped`, `failed`.

## À vérifier avant la mise en marche

- La politique de confidentialité prévoit des messages de service liés au compte et aux cours, sans consentement marketing séparé. Elle ne nomme pas le Café : ajouter une phrase et la faire valider.
- Le bas des courriels Pratiqo n'affiche pas d'adresse postale : à faire valider avec les règles canadiennes sur les courriels.
- Le forfait Resend et sa limite quotidienne, partagée avec les reçus et les rappels de cours. Un passage envoie 50 courriels au maximum.
- Un vrai courriel vers une adresse de test : Gmail, Apple Mail et bouton « Se désabonner ».

## Vérifications

```bash
npm run test:cafe-people
npm run test:cafe-community
```
