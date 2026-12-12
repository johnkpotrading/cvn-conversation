// =====================================================================
//  CVN Conversation : réglages de connexion
//  1. Crée un projet gratuit sur https://supabase.com
//  2. Va dans Project Settings > API (ou « Connect »)
//  3. Colle ci-dessous la « Project URL » et la clé « anon public »
//  Tant que ces deux lignes sont vides, l'app tourne en MODE DÉMO
//  (rien n'est envoyé sur Internet).
// =====================================================================
window.CVN_CONFIG = {
  supabaseUrl: '',      // ex. 'https://abcdefgh.supabase.co'
  supabaseAnonKey: '',  // ex. 'eyJhbGciOiJIUzI1NiIsInR5cCI6...'

  // Optionnel : serveur TURN pour que les appels vidéo passent partout
  // (réseaux d'entreprise, 4G…). Sans lui, la plupart des appels marchent quand même.
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' }
  ]
};
