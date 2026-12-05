// Publiczna konfiguracja aplikacji. Ten plik jest JAWNY (leży w publicznym repozytorium).
// NIE wpisuj tu haseł, kluczy, tokenów ani danych firmy.
// Obie wartości są z założenia publiczne: adres backendu i identyfikator klienta OAuth (Client ID).
// Bezpieczeństwo nie zależy od ich ukrycia – backend sprawdza logowanie i uprawnienia przy każdym żądaniu.
window.RK_CONFIG = {
  apiUrl: "",          // np. https://script.google.com/macros/s/AKfy...XYZ/exec
  googleClientId: "",  // np. 123456789012-abc123.apps.googleusercontent.com
  orgName: ""          // opcjonalny napis na ekranie logowania, np. "Reklamacje magazynowe"
};
