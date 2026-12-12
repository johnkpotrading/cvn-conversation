// =====================================================================
//  CVN Conversation : réglages de connexion
//  1. Crée un projet gratuit sur https://supabase.com
//  2. Va dans Project Settings > API (ou « Connect »)
//  3. Colle ci-dessous la « Project URL » et la clé « anon public »
//  Tant que ces deux lignes sont vides, l'app tourne en MODE DÉMO
//  (rien n'est envoyé sur Internet).
// =====================================================================
window.CVN_CONFIG = {
  supabaseUrl: 'https://kswexpexnkbnwdjbosjm.supabase.co',      // ex. 'https://abcdefgh.supabase.co'
  supabaseAnonKey: 'sb_publishable_HQVhL0TaNKq-WZAAxiJwug_uReY0qe-',  // ex. 'eyJhbGciOiJIUzI1NiIsInR5cCI6...'
  firebase: {
    apiKey: 'AIzaSyDdpaz5UMld2QmCsJtNoKawBEdB-LxhWWI',
    authDomain: 'cvn-conversation.firebaseapp.com',
    projectId: 'cvn-conversation',
    messagingSenderId: '529399101598',
    appId: '1:529399101598:web:895551d6320bc6c147638f',
    vapidKey: 'BECzB82fpmWfV4OLMZtc6yjnBor_DMqnAIXgwbfEhnd9O9Za_g44vTppwVGVQ2LR6pOXkNjHgzYsjQrvw8CF4Lw'
  },
  // Optionnel : serveur TURN pour que les appels vidéo passent partout
  // (réseaux d'entreprise, 4G…). Sans lui, la plupart des appels marchent quand même.
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' }
  ]
};
