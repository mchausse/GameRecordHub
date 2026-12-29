export interface PolicySection {
  title: string;
  text: string[];
}

/** Change this date, and every language, whenever the policy changes. */
export const PRIVACY_UPDATED = new Date(2026, 11, 29);

/** Kept out of the shared dictionaries, so the text is only downloaded with its page. */
export const PRIVACY_POLICY: Record<'en' | 'fr' | 'es' | 'de', PolicySection[]> = {
  en: [
    { title: 'Who runs GameRecordHub', text: [
      'GameRecordHub is an independent project run by Maxime Chaussé, who is responsible for the personal information described here. For any privacy question or request, use the feedback page and leave your email address so you can get a reply.',
    ] },
    { title: 'Using the score sheets without an account', text: [
      'You can calculate scores without signing in. Names and scores you enter are then not sent to us. If you go to sign in from a score sheet, your browser keeps the sheet until you return.',
      'Your browser also keeps the games you started but did not complete, with their player names and scores, so you can continue them. They stay until you complete or discard them, even after you sign out. Games you started while signed in are only shown to your account. The others are shown to anyone using this browser.',
    ] },
    { title: 'What is saved with an account', text: [
      'When you sign in with Google, we save your name, email address, profile picture link and a user ID. We never receive your Google password.',
      'We also save what you add: player names, game results, score details and unfinished games. This lets you see your history, statistics and best scores. Only your account can open them in the app. If you enter other people’s names, please make sure they agree, or use nicknames.',
      'Your browser also keeps a copy of your game results, without the detailed score sheets, so pages load faster. It is removed when you sign out.',
    ] },
    { title: 'Feedback', text: [
      'If you send feedback, your message and optional email address are sent to us by email and used to read and answer it. To prevent abuse, your IP address is used to limit how many messages can be sent.',
    ] },
    { title: 'Usage statistics', text: [
      'If you accept, the live site uses Google Analytics to count visits, languages used, score sheets opened and games saved. Until then, it is not loaded. It uses cookies and collects technical data such as your browser, device type and approximate location. We do not send it player names, scores, your email address or your user ID. It is not used for advertising. You can change your mind at any time with “Cookie settings” at the bottom of the page: declining stops the collection and removes these cookies. We ask again after about six months. Your answer, your language and your sign-in are kept in your browser because the app needs them.',
    ] },
    { title: 'Who processes your data', text: [
      'Google provides sign-in, the database, hosting, statistics and email for GameRecordHub. Your saved data is stored in the United States. Google also keeps technical logs, which can include IP addresses, to run and protect its services. We do not sell your data or show ads.',
    ] },
    { title: 'How long data is kept, and deletion', text: [
      'Your account data is kept until you delete it. You can delete your account at any time from the Account page. This deletes your profile, players, games and sign-in from our systems. Copies may remain for a limited time in Google’s backups and logs.',
      'Feedback emails and usage statistics are not linked to your account, so deleting it does not remove them. Contact us to have a feedback email deleted.',
    ] },
    { title: 'Your rights', text: [
      'Depending on where you live, you may have the right to see, correct, export or delete your data, to object to its use, or to complain to your privacy authority. You can download a copy of your saved data, or delete it, from the Account page. For anything else, contact us through the feedback page.',
    ] },
    { title: 'Children', text: [
      'GameRecordHub accounts are not intended for children under 13, or under the minimum age for a Google account where they live.',
    ] },
    { title: 'Changes', text: [
      'If this policy changes, the new version and its date will appear on this page.',
    ] },
  ],
  fr: [
    { title: 'Qui gère GameRecordHub', text: [
      'GameRecordHub est un projet indépendant géré par Maxime Chaussé, responsable des renseignements personnels décrits ici. Pour toute question ou demande sur la confidentialité, utilisez la page de commentaires et laissez votre adresse courriel afin de recevoir une réponse.',
    ] },
    { title: 'Utiliser les feuilles de score sans compte', text: [
      'Vous pouvez calculer des scores sans vous connecter. Les noms et les scores saisis ne nous sont alors pas envoyés. Si vous allez vous connecter depuis une feuille de score, votre navigateur la conserve jusqu’à votre retour.',
      'Votre navigateur garde aussi les parties commencées mais non terminées, avec les noms des joueurs et les scores, pour que vous puissiez les continuer. Elles restent jusqu’à ce que vous les terminiez ou les abandonniez, même après votre déconnexion. Les parties commencées en étant connecté ne sont affichées que pour votre compte. Les autres sont affichées à toute personne utilisant ce navigateur.',
    ] },
    { title: 'Ce qui est enregistré avec un compte', text: [
      'Lorsque vous vous connectez avec Google, nous enregistrons votre nom, votre adresse courriel, le lien de votre photo de profil et un identifiant d’utilisateur. Nous ne recevons jamais votre mot de passe Google.',
      'Nous enregistrons aussi ce que vous ajoutez : noms des joueurs, résultats, détails des scores et parties inachevées. Cela vous permet de voir votre historique, vos statistiques et vos meilleurs scores. Seul votre compte peut les ouvrir dans l’application. Si vous saisissez le nom d’autres personnes, assurez-vous qu’elles sont d’accord ou utilisez des surnoms.',
      'Votre navigateur garde aussi une copie de vos résultats de parties, sans les feuilles de score détaillées, pour charger les pages plus vite. Elle est supprimée quand vous vous déconnectez.',
    ] },
    { title: 'Commentaires', text: [
      'Si vous envoyez un commentaire, votre message et votre adresse courriel facultative nous sont transmis par courriel et servent à le lire et à y répondre. Pour éviter les abus, votre adresse IP sert à limiter le nombre de messages envoyés.',
    ] },
    { title: 'Statistiques d’utilisation', text: [
      'Si vous acceptez, le site public utilise Google Analytics pour compter les visites, les langues utilisées, les feuilles de score ouvertes et les parties enregistrées. D’ici là, il n’est pas chargé. Ce service utilise des témoins (cookies) et recueille des données techniques comme votre navigateur, votre type d’appareil et votre position approximative. Nous ne lui envoyons ni les noms des joueurs, ni les scores, ni votre adresse courriel, ni votre identifiant d’utilisateur. Il ne sert pas à la publicité. Vous pouvez changer d’avis à tout moment avec « Gérer les témoins » au bas de la page : un refus arrête la collecte et supprime ces témoins. Nous vous reposons la question après environ six mois. Votre réponse, votre langue et votre connexion sont conservées dans votre navigateur, car l’application en a besoin.',
    ] },
    { title: 'Qui traite vos données', text: [
      'Google fournit la connexion, la base de données, l’hébergement, les statistiques et le courriel de GameRecordHub. Vos données enregistrées sont stockées aux États-Unis. Google conserve aussi des journaux techniques, qui peuvent contenir des adresses IP, pour faire fonctionner et protéger ses services. Nous ne vendons pas vos données et n’affichons pas de publicité.',
    ] },
    { title: 'Durée de conservation et suppression', text: [
      'Les données de votre compte sont conservées jusqu’à ce que vous les supprimiez. Vous pouvez supprimer votre compte à tout moment depuis la page Compte. Cela supprime votre profil, vos joueurs, vos parties et votre connexion de nos systèmes. Des copies peuvent subsister pendant une durée limitée dans les sauvegardes et les journaux de Google.',
      'Les courriels de commentaires et les statistiques d’utilisation ne sont pas liés à votre compte : sa suppression ne les efface donc pas. Contactez-nous pour faire supprimer un courriel de commentaire.',
    ] },
    { title: 'Vos droits', text: [
      'Selon votre lieu de résidence, vous pouvez avoir le droit de consulter, corriger, exporter ou supprimer vos données, de vous opposer à leur utilisation ou de porter plainte auprès de votre autorité de protection des données. Vous pouvez télécharger une copie de vos données enregistrées, ou les supprimer, depuis la page Compte. Pour toute autre demande, contactez-nous par la page de commentaires.',
    ] },
    { title: 'Enfants', text: [
      'Les comptes GameRecordHub ne sont pas destinés aux enfants de moins de 13 ans, ni à ceux qui n’ont pas l’âge minimal requis pour un compte Google là où ils vivent.',
    ] },
    { title: 'Modifications', text: [
      'Si cette politique change, la nouvelle version et sa date seront affichées sur cette page.',
    ] },
  ],
  es: [
    { title: 'Quién gestiona GameRecordHub', text: [
      'GameRecordHub es un proyecto independiente gestionado por Maxime Chaussé, responsable de los datos personales que se describen aquí. Para cualquier pregunta o solicitud sobre privacidad, usa la página de comentarios y deja tu correo electrónico para recibir una respuesta.',
    ] },
    { title: 'Usar las hojas de puntuación sin cuenta', text: [
      'Puedes calcular puntuaciones sin iniciar sesión. En ese caso, los nombres y las puntuaciones que escribes no se nos envían. Si vas a iniciar sesión desde una hoja de puntuación, tu navegador la conserva hasta que vuelvas.',
      'Tu navegador también guarda las partidas que empezaste y no terminaste, con los nombres de los jugadores y las puntuaciones, para que puedas continuarlas. Permanecen hasta que las termines o las descartes, incluso después de cerrar sesión. Las partidas que empezaste con la sesión iniciada solo se muestran a tu cuenta. Las demás se muestran a cualquier persona que use este navegador.',
    ] },
    { title: 'Qué se guarda con una cuenta', text: [
      'Cuando inicias sesión con Google, guardamos tu nombre, tu correo electrónico, el enlace de tu foto de perfil y un identificador de usuario. Nunca recibimos tu contraseña de Google.',
      'También guardamos lo que añades: nombres de jugadores, resultados, detalles de las puntuaciones y partidas sin terminar. Así puedes ver tu historial, tus estadísticas y tus mejores puntuaciones. Solo tu cuenta puede abrirlos en la aplicación. Si escribes nombres de otras personas, asegúrate de que estén de acuerdo o usa apodos.',
      'Tu navegador también guarda una copia de los resultados de tus partidas, sin las hojas de puntuación detalladas, para cargar las páginas más rápido. Se elimina al cerrar sesión.',
    ] },
    { title: 'Comentarios', text: [
      'Si envías un comentario, tu mensaje y tu correo electrónico opcional nos llegan por correo y se usan para leerlo y responderte. Para evitar abusos, tu dirección IP se usa para limitar cuántos mensajes se pueden enviar.',
    ] },
    { title: 'Estadísticas de uso', text: [
      'Si aceptas, el sitio público usa Google Analytics para contar las visitas, los idiomas usados, las hojas de puntuación abiertas y las partidas guardadas. Hasta entonces, no se carga. Utiliza cookies y recopila datos técnicos como tu navegador, el tipo de dispositivo y tu ubicación aproximada. No le enviamos nombres de jugadores, puntuaciones, tu correo electrónico ni tu identificador de usuario. No se usa para publicidad. Puedes cambiar de opinión en cualquier momento con «Configurar cookies» al final de la página: si las rechazas, se detiene la recopilación y se eliminan estas cookies. Volvemos a preguntar después de unos seis meses. Tu respuesta, tu idioma y tu sesión se guardan en tu navegador porque la aplicación los necesita.',
    ] },
    { title: 'Quién trata tus datos', text: [
      'Google proporciona el inicio de sesión, la base de datos, el alojamiento, las estadísticas y el correo de GameRecordHub. Tus datos guardados se almacenan en Estados Unidos. Google también conserva registros técnicos, que pueden incluir direcciones IP, para operar y proteger sus servicios. No vendemos tus datos ni mostramos anuncios.',
    ] },
    { title: 'Cuánto tiempo se conservan los datos y cómo eliminarlos', text: [
      'Los datos de tu cuenta se conservan hasta que los elimines. Puedes eliminar tu cuenta en cualquier momento desde la página Cuenta. Esto elimina tu perfil, tus jugadores, tus partidas y tu acceso de nuestros sistemas. Pueden quedar copias durante un tiempo limitado en las copias de seguridad y los registros de Google.',
      'Los correos de comentarios y las estadísticas de uso no están vinculados a tu cuenta, por lo que no se borran al eliminarla. Contáctanos para que eliminemos un correo de comentarios.',
    ] },
    { title: 'Tus derechos', text: [
      'Según dónde vivas, puedes tener derecho a consultar, corregir, exportar o eliminar tus datos, a oponerte a su uso o a reclamar ante tu autoridad de protección de datos. Puedes descargar una copia de tus datos guardados, o eliminarlos, desde la página Cuenta. Para cualquier otra solicitud, contáctanos desde la página de comentarios.',
    ] },
    { title: 'Menores', text: [
      'Las cuentas de GameRecordHub no están destinadas a menores de 13 años ni a quienes no alcancen la edad mínima para tener una cuenta de Google donde viven.',
    ] },
    { title: 'Cambios', text: [
      'Si esta política cambia, la nueva versión y su fecha aparecerán en esta página.',
    ] },
  ],
  de: [
    { title: 'Wer GameRecordHub betreibt', text: [
      'GameRecordHub ist ein unabhängiges Projekt von Maxime Chaussé, der verantwortlichen Person für die hier beschriebenen personenbezogenen Daten. Nutze für Fragen oder Anfragen zum Datenschutz die Feedback-Seite und gib deine E-Mail-Adresse an, damit du eine Antwort erhältst.',
    ] },
    { title: 'Wertungsbögen ohne Konto nutzen', text: [
      'Du kannst Punkte berechnen, ohne dich anzumelden. Eingegebene Namen und Punkte werden dann nicht an uns gesendet. Wenn du von einem Wertungsbogen zur Anmeldung gehst, bewahrt dein Browser ihn bis zu deiner Rückkehr auf.',
      'Dein Browser speichert auch begonnene, aber nicht beendete Partien mit Spielernamen und Punkten, damit du sie fortsetzen kannst. Sie bleiben, bis du sie beendest oder verwirfst, auch nach dem Abmelden. Partien, die du angemeldet begonnen hast, werden nur deinem Konto angezeigt. Die anderen sieht jeder, der diesen Browser verwendet.',
    ] },
    { title: 'Was mit einem Konto gespeichert wird', text: [
      'Wenn du dich mit Google anmeldest, speichern wir deinen Namen, deine E-Mail-Adresse, den Link zu deinem Profilbild und eine Nutzer-ID. Dein Google-Passwort erhalten wir nie.',
      'Wir speichern auch, was du hinzufügst: Spielernamen, Ergebnisse, Wertungsdetails und nicht beendete Partien. So siehst du deinen Verlauf, deine Statistiken und deine Bestwerte. Nur dein Konto kann sie in der App öffnen. Wenn du Namen anderer Personen eingibst, hole bitte ihr Einverständnis ein oder nutze Spitznamen.',
      'Dein Browser speichert außerdem eine Kopie deiner Spielergebnisse, ohne die ausführlichen Wertungsbögen, damit Seiten schneller laden. Sie wird beim Abmelden gelöscht.',
    ] },
    { title: 'Feedback', text: [
      'Wenn du Feedback sendest, erhalten wir deine Nachricht und deine freiwillig angegebene E-Mail-Adresse per E-Mail und nutzen sie, um dein Feedback zu lesen und zu beantworten. Zum Schutz vor Missbrauch wird anhand deiner IP-Adresse begrenzt, wie viele Nachrichten gesendet werden können.',
    ] },
    { title: 'Nutzungsstatistiken', text: [
      'Wenn du zustimmst, nutzt die öffentliche Website Google Analytics, um Besuche, verwendete Sprachen, geöffnete Wertungsbögen und gespeicherte Partien zu zählen. Vorher wird der Dienst nicht geladen. Er verwendet Cookies und erfasst technische Daten wie Browser, Gerätetyp und ungefähren Standort. Wir senden ihm keine Spielernamen, Punkte, E-Mail-Adresse oder Nutzer-ID. Er wird nicht für Werbung genutzt. Du kannst deine Entscheidung jederzeit über „Cookie-Einstellungen“ unten auf der Seite ändern: Lehnst du ab, endet die Erfassung und diese Cookies werden gelöscht. Nach etwa sechs Monaten fragen wir erneut. Deine Antwort, deine Sprache und deine Anmeldung werden in deinem Browser gespeichert, weil die App sie braucht.',
    ] },
    { title: 'Wer deine Daten verarbeitet', text: [
      'Google stellt Anmeldung, Datenbank, Hosting, Statistiken und E-Mail für GameRecordHub bereit. Deine gespeicherten Daten liegen in den USA. Google führt außerdem technische Protokolle, die IP-Adressen enthalten können, um seine Dienste zu betreiben und zu schützen. Wir verkaufen deine Daten nicht und zeigen keine Werbung.',
    ] },
    { title: 'Speicherdauer und Löschung', text: [
      'Deine Kontodaten werden gespeichert, bis du sie löschst. Du kannst dein Konto jederzeit auf der Seite „Konto“ löschen. Dadurch werden dein Profil, deine Spieler, deine Partien und deine Anmeldung aus unseren Systemen gelöscht. Kopien können für begrenzte Zeit in Sicherungen und Protokollen von Google verbleiben.',
      'Feedback-E-Mails und Nutzungsstatistiken sind nicht mit deinem Konto verknüpft und werden daher nicht mitgelöscht. Kontaktiere uns, wenn eine Feedback-E-Mail gelöscht werden soll.',
    ] },
    { title: 'Deine Rechte', text: [
      'Je nach Wohnort hast du möglicherweise das Recht, deine Daten einzusehen, zu berichtigen, zu exportieren oder löschen zu lassen, ihrer Nutzung zu widersprechen oder dich bei deiner Datenschutzbehörde zu beschweren. Auf der Seite „Konto“ kannst du eine Kopie deiner gespeicherten Daten herunterladen oder sie löschen. Für alles andere kontaktiere uns über die Feedback-Seite.',
    ] },
    { title: 'Kinder', text: [
      'GameRecordHub-Konten sind nicht für Kinder unter 13 Jahren oder unter dem an ihrem Wohnort geltenden Mindestalter für ein Google-Konto bestimmt.',
    ] },
    { title: 'Änderungen', text: [
      'Wenn sich diese Erklärung ändert, erscheinen die neue Fassung und ihr Datum auf dieser Seite.',
    ] },
  ],
};
