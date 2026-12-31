const en = {
  useCode: "Sign in with an email code",
  usePassword: "Sign in with password",
  noFingerprintHint: "No fingerprint sensor on this phone? You can sign in with a code sent to your email.",
  codeIntro: "We will email you a 6-digit sign-in code. No password needed.",
  sendCode: "Email me a sign-in code",
  signInWithCode: "Sign in with code",
  resendCode: "Send a new code",
  resendIn: (seconds) => `Resend code in ${seconds}s`,
  codeLabel: "6-digit code",
  codeHint: "Enter the 6-digit code from your email. It works once and expires in 10 minutes.",
  codeSentNotice: "If an account exists for this email, a sign-in code is on its way. Check your inbox and spam folder.",
  rememberEmail: "Remember my email on this phone",
  invalidCode: "That sign-in code is incorrect or has expired. Check the code or request a new one.",
  tooManyAttempts: "Too many incorrect codes. Request a new sign-in code to try again.",
};

const rw = {
  useCode: "Injira ukoresheje kode y’imeri",
  usePassword: "Injira ukoresheje ijambo ry’ibanga",
  noFingerprintHint: "Telefoni yawe nta gusoma igikumwe? Ushobora kwinjira ukoresheje kode yoherezwa kuri imeri yawe.",
  codeIntro: "Tuzakohereza kuri imeri kode igizwe n’imibare 6 yo kwinjira. Nta jambo ry’ibanga risabwa.",
  sendCode: "Ohereza kode yo kwinjira kuri imeri",
  signInWithCode: "Injira ukoresheje kode",
  resendCode: "Ohereza indi kode",
  resendIn: (seconds) => `Ongera uhereze mu ${seconds}s`,
  codeLabel: "Kode y’imibare 6",
  codeHint: "Andika kode y’imibare 6 wahawe kuri imeri. Ikoreshwa rimwe kandi ihera mu minota 10.",
  codeSentNotice: "Niba konti ihuriweho na iyi imeri, kode yo kwinjira iri ku nyonga. Reba imeri yawe (n’utubwi).",
  rememberEmail: "Ibuka imeri yanjye kuri iyi telefoni",
  invalidCode: "Iyo kode ntiyemewe cyangwa yarahwitswe. Reba kode cyangwa usabe indi.",
  tooManyAttempts: "Wagerageje kode zitari nyayo inshuro nyinshi. Saba indi kode ngo wongere ugerageze.",
};

export const loginCodeCopy = (language) => (language === "rw" ? rw : en);
