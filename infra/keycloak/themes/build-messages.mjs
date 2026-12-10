// Generates the Keycloak login message files (AR/FR) as ASCII with \uXXXX escapes.
// Usage: node infra/keycloak/themes/build-messages.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = join(dirname(fileURLToPath(import.meta.url)), 'aube', 'login', 'messages');
const esc = (s) => s.replace(/[^\x20-\x7e]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).replace(/'/g, "''");

const msgs = {
  ar: {
    loginAccountTitle: 'تسجيل الدخول إلى الإدارة',
    aubeSubtitle: 'الولوج مخصص لفريق AUBE DZ المعتمد فقط.',
    aubeInternal: 'داخلي — فريق AUBE DZ فقط',
    aubeFooter: 'بوابة الإدارة الداخلية المحمية',
    usernameOrEmail: 'البريد الإلكتروني أو اسم المستخدم',
    username: 'اسم المستخدم',
    password: 'كلمة المرور',
    doLogIn: 'دخول',
    doForgotPassword: 'نسيت كلمة المرور؟',
    loginTotpTitle: 'التحقق بخطوتين',
    loginOtpOneTime: 'الرمز المؤقت (6 أرقام)',
    loginTotpStep1: 'ثبّت تطبيق مصادقة على هاتفك (Google Authenticator أو Microsoft Authenticator أو FreeOTP).',
    loginTotpStep2: 'افتح التطبيق وامسح رمز QR.',
    loginTotpStep3: 'أدخل الرمز المؤقت الظاهر في التطبيق ثم اضغط إرسال.',
    doSubmit: 'إرسال',
    invalidUserMessage: 'اسم المستخدم أو كلمة المرور غير صحيحة.',
    invalidTotpMessage: 'رمز التحقق غير صالح.',
    accountTemporarilyDisabledMessage: 'الحساب مقفل مؤقتا بسبب محاولات فاشلة. حاول بعد 15 دقيقة.',
    updatePasswordTitle: 'تعيين كلمة مرور جديدة',
    passwordNew: 'كلمة المرور الجديدة',
    passwordConfirm: 'تأكيد كلمة المرور',
    loginTitle: 'الدخول — {0}',
    aubeTrustedHint: 'بعد التحقق، لن يُطلب منك الرمز مجددا على هذا المتصفح لمدة 30 يوما.',
  },
  fr: {
    loginAccountTitle: 'Connexion à l’administration',
    aubeSubtitle: 'Accès réservé à l’équipe AUBE DZ autorisée.',
    aubeInternal: 'Interne — équipe AUBE DZ uniquement',
    aubeFooter: 'portail d’administration interne sécurisé',
    usernameOrEmail: 'E-mail ou identifiant',
    username: 'Identifiant',
    password: 'Mot de passe',
    doLogIn: 'Se connecter',
    doForgotPassword: 'Mot de passe oublié ?',
    loginTotpTitle: 'Validation en deux étapes',
    loginOtpOneTime: 'Code à usage unique (6 chiffres)',
    loginTotpStep1: 'Installez une application d’authentification (Google Authenticator, Microsoft Authenticator ou FreeOTP).',
    loginTotpStep2: 'Ouvrez l’application et scannez le QR code.',
    loginTotpStep3: 'Saisissez le code affiché puis validez.',
    doSubmit: 'Valider',
    invalidUserMessage: 'Identifiant ou mot de passe incorrect.',
    invalidTotpMessage: 'Code de vérification invalide.',
    accountTemporarilyDisabledMessage: 'Compte bloqué temporairement après plusieurs échecs. Réessayez dans 15 minutes.',
    updatePasswordTitle: 'Définir un nouveau mot de passe',
    passwordNew: 'Nouveau mot de passe',
    passwordConfirm: 'Confirmer le mot de passe',
    loginTitle: 'Connexion — {0}',
    aubeTrustedHint: 'Après validation, le code ne sera plus demandé sur ce navigateur pendant 30 jours.',
  },
};

for (const [lang, m] of Object.entries(msgs)) {
  writeFileSync(join(dir, `messages_${lang}.properties`), Object.entries(m).map(([k, v]) => `${k}=${esc(v)}`).join('\n') + '\n');
}
console.log('messages written');
