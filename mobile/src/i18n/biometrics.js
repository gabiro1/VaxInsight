const en = {
  title: "Fingerprint sign-in", enable: "Enable", disable: "Turn off",
  on: "On", off: "Off", lock: "Lock now", unlock: "Sign in with fingerprint",
  setup: "Use a fingerprint or another strong biometric enrolled on this Android device. Anyone enrolled can open your account. Fingerprint sign-in stays available after you sign out on this phone.",
  logout: "This ends your session. Fingerprint sign-in stays available on this phone. To remove it, turn it off in Profile or sign out on all devices.",
  fallback: "Fingerprint sign-in is unavailable. Use your password next time.",
  remove: "The app will reopen this session without a fingerprint. You can enable fingerprint sign-in again here.",
  unavailable: "Set up a fingerprint in Android Settings first. This device needs to support strong biometric security.",
  failed: "Fingerprint sign-in didn’t finish. Try again or use your email and password.",
  expired: "Sign in with your password to set up fingerprint access again.",
  locked: "Use your fingerprint or sign in with your email and password.",
  notLinked: "That fingerprint is not linked to an account yet. Sign in with your password, then turn on fingerprint sign-in in Profile settings.",
  notRecognized: "That fingerprint was not recognized or is not linked to an account. Try the finger linked to your account, or sign in with your password.",
};
const rw = {
  title: "Kwinjira ukoresheje igikumwe", enable: "Fungura", disable: "Hagarika",
  on: "Birakora", off: "Birafunze", lock: "Funga ubu", unlock: "Injira ukoresheje igikumwe",
  setup: "Uwandikishije igikumwe cyangwa ubundi buryo bwizewe kuri iyi telefoni ashobora gufungura konti yawe. Ushobora kongera kwinjira ukoresheje igikumwe nyuma yo gusohoka.",
  logout: "Urasohoka ariko ushobora kongera kwinjira ukoresheje igikumwe. Kugira ngo ubihagarike, funga ubu buryo muri konti yawe cyangwa usohoke ku bikoresho byose.",
  fallback: "Kwinjira ukoresheje igikumwe ntibishoboka. Ubutaha ukoreshe ijambo ry’ibanga.",
  remove: "Porogaramu izongera gufunguka idasabye igikumwe. Ushobora kongera kubifungura hano.",
  unavailable: "Banza wandikishe igikumwe mu igenamiterere rya Android. Telefoni igomba gushyigikira ubu buryo.",
  failed: "Kwinjira ntibyakunze. Ongera ugerageze cyangwa ukoreshe imeli n’ijambo ry’ibanga.",
  expired: "Injira ukoresheje ijambo ry’ibanga wongere ushyireho igikumwe.",
  locked: "Koresha igikumwe cyangwa imeli n’ijambo ry’ibanga.",
  notLinked: "Icyo gikumwe ntigisangiyeho konti. Injira ukoresheje ijambo ry’ibanga, hanyuma ufungure kwinjira ukoresheje igikumwe mu igenamiterere rya konti.",
  notRecognized: "Icyo gikumwe ntihemjwe cyangwa ntibihuriweho n’konti. Koresha igikumwe wabigiriyeho cyangwa uinjire ukoresheje ijambo ry’ibanga.",
};
export const biometricCopy = language => language === "rw" ? rw : en;
