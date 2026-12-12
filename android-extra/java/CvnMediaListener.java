package fr.cvnconversation.app;

import android.service.notification.NotificationListenerService;

/**
 * Service vide : Android exige un « accès aux notifications » pour qu'une appli puisse lire
 * la musique en cours (Spotify, Deezer, YouTube Music…). CVN ne lit ni ne garde aucune notification.
 */
public class CvnMediaListener extends NotificationListenerService {}
