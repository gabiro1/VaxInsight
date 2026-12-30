"""Guest notifications contain only approved static copy, never case data."""
from html import escape

LABELS = {
    "en": ("Expert update", "Next step", "You received this email because you turned on VaxInfo alerts.",
           "For your privacy, the details stay in the app."),
    "fr": ("Avis d’expert", "Étape suivante", "Vous recevez ce message car vous avez activé les alertes VaxInfo.",
           "Pour protéger votre vie privée, les détails restent dans l’application."),
    "rw": ("Amakuru y’impuguke", "Icyo wakora", "Ubonye iyi imeli kuko wafunguye amamenyesha ya VaxInfo.",
           "Mu rwego rwo kubahiriza ibanga ryawe, ibisobanuro biguma muri porogaramu."),
}

UPDATES = {"narrative", "question", "status", "ai"}


def render_update(language: str, kind: str) -> tuple[str, str, str]:
    lang = language if language in LABELS else "en"
    category, step, reason, privacy = LABELS[lang]
    if kind not in UPDATES:
        raise ValueError("Unknown notification type")
    title, intro, instructions = {
        "en": ("An update is ready", "Open VaxInfo to view it privately.", "Use your usual sign-in or tracking method."),
        "fr": ("Une mise à jour est disponible", "Ouvrez VaxInfo pour la consulter en privé.", "Utilisez votre méthode habituelle de connexion ou de suivi."),
        "rw": ("Hari amakuru mashya", "Fungura VaxInfo uyarebe mu ibanga.", "Koresha uburyo usanzwe ukoresha winjira cyangwa ukurikirana."),
    }[lang]
    subject = f"{title} | VaxInfo"
    plain = f"VaxInfo\n\n{title}\n{intro}\n\n{instructions}\n\n{privacy}\n{reason}"
    title, intro, instructions, category, step, reason, privacy = map(
        escape, (title, intro, instructions, category, step, reason, privacy)
    )
    html = f"""<!doctype html>
<html lang="{lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | VaxInfo</title>
<style>@media only screen and (max-width:480px){{
  .outer{{padding:16px 10px!important}} .pad{{padding:24px 20px!important}}
  h1{{font-size:26px!important;line-height:32px!important}}
}}</style></head>
<body style="margin:0;background:#f6f3ed;color:#24221f;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">{intro}</div>
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" bgcolor="#f6f3ed">
<tr><td class="outer" align="center" style="padding:36px 16px">
<!--[if mso]><table role="presentation" width="560"><tr><td><![endif]-->
<table role="presentation" cellpadding="0" cellspacing="0" width="100%" bgcolor="#ffffff"
 style="max-width:560px;border:1px solid #e6e0d7;border-radius:18px;overflow:hidden;text-align:left">
<tr><td class="pad" style="padding:25px 36px;border-bottom:1px solid #ebe6de">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td style="font-size:25px;font-weight:bold;letter-spacing:-1px;color:#1f211f">Vax<span style="color:#c34414">Info</span></td>
<td align="right" style="color:#71695e;font-size:13px">{category}</td>
</tr></table></td></tr>
<tr><td class="pad" style="padding:34px 36px">
<h1 style="margin:0 0 12px;font-size:31px;line-height:38px;letter-spacing:-0.8px;color:#20221f">{title}</h1>
<p style="margin:0 0 26px;font-size:16px;line-height:25px;color:#504c46">{intro}</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td bgcolor="#fbf5ef" style="padding:18px 20px;border-left:3px solid #d9541e;border-radius:0 10px 10px 0">
<div style="color:#a23811;font-size:12px;font-weight:bold;letter-spacing:1.3px;text-transform:uppercase">{step}</div>
<p style="margin:7px 0 0;font-size:15px;line-height:23px;color:#322e29">{instructions}</p>
</td></tr></table>
<p style="margin:24px 0 0;font-size:13px;line-height:20px;color:#69635b">{privacy}</p>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
<p style="margin:18px 12px 0;max-width:500px;color:#69635c;font-size:12px;line-height:19px">{reason}</p>
</td></tr></table></body></html>"""
    return subject, plain, html
