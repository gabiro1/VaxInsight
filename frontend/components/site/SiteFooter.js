"use client";

import { OPERATOR_NAME } from "../../lib/operator";
import Link from "next/link";
import { Download, Smartphone } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { BrandMark } from "../brand/BrandMark";

const PUBLIC_APK_URL = "https://github.com/gabiro1/VaxInsight/releases/latest/download/VaxInfo.apk";
const CONFIGURED_APK_URL = process.env.NEXT_PUBLIC_APK_URL?.trim();

export function SiteFooter() {
  const [qrCode, setQrCode] = useState("");
  const qrFrame = useRef(null);
  const apkUrl = CONFIGURED_APK_URL || PUBLIC_APK_URL;

  useEffect(() => {
    let active = true;
    async function renderCode() {
      try {
        const { default: QRCode } = await import("qrcode");
        const code = await QRCode.toDataURL(apkUrl, {
          width: 220, margin: 1, errorCorrectionLevel: "M",
          color: { dark: "#111111", light: "#ffffff" },
        });
        if (active) setQrCode(code);
      } catch {
        // Keep the ordinary download link available.
      }
    }
    if (!("IntersectionObserver" in window)) {
      renderCode();
      return () => { active = false; };
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      renderCode();
    }, { rootMargin: "200px" });
    observer.observe(qrFrame.current);
    return () => { active = false; observer.disconnect(); };
  }, [apkUrl]);

  return (
    <footer className="siteFooter">
      <div className="container">
        <div className="footerTop">
          <div className="footerLead">
            <Link href="/" aria-label="VaxInfo home">
              <BrandMark inverse />
            </Link>
            <p className="footerDescription">
              A calm, responsible place for vaccine narrative work, human
              review, and trusted public information.
            </p>
          </div>
          <div className="footerLinks">
            <div className="footerGroup">
              <p className="footerTitle">Explore</p>
              <Link className="footerLink" href="/">
                Home
              </Link>
              <Link className="footerLink" href="/vaccine-info">
                Vaccine updates
              </Link>
              <Link className="footerLink" href="/resources">
                Resources
              </Link>
              <Link className="footerLink" href="/approved-narratives">
                Approved narratives
              </Link>
              <Link className="footerLink" href="/ask">
                Ask a question
              </Link>
              <Link className="footerLink" href="/submit-narrative">
                Submit a narrative
              </Link>
              <Link className="footerLink" href="/narratives/track">
                Track a submission
              </Link>
            </div>
            <div className="footerGroup">
              <p className="footerTitle">Workspace</p>
              <Link className="footerLink" href="/auth">
                Create an account
              </Link>
              <Link className="footerLink" href="/login">
                Sign in
              </Link>
              <Link className="footerLink" href="/narratives">
                My narratives
              </Link>
              <Link className="footerLink" href="/analysis">
                Analysis
              </Link>
            </div>
            <div className="footerGroup">
              <p className="footerTitle">Support</p>
              <Link className="footerLink" href="/help">
                Help and support
              </Link>
              <Link className="footerLink" href="/settings">
                Account settings
              </Link>
              <Link className="footerLink" href="/notifications">
                Notifications
              </Link>
              <Link className="footerLink" href="/legal/delete-account">Delete account</Link>
              <Link className="footerLink" href="/legal/privacy">Privacy policy</Link>
              <Link className="footerLink" href="/legal/terms">Terms and conditions</Link>
              <Link className="footerLink" href="/legal/cookies">Cookies and preferences</Link>
              <Link className="footerLink" href="/legal/business">Business details</Link>
            </div>
          </div>
          <div className="footerDownload">
            <div className="footerDownloadHeader">
              <Smartphone size={18} aria-hidden="true" />
              <span>Get the mobile app</span>
            </div>
            <div className="footerQrFrame" ref={qrFrame}>
              {qrCode ? <img loading="lazy" decoding="async" width="220" height="220" src={qrCode} alt="QR code to download the VaxInfo Android app" /> : <span className="footerQrLoading">QR</span>}
            </div>
            <p>Scan to install the latest Android APK.</p>
            <a className="footerDownloadLink" href={apkUrl} download>
              <Download size={15} aria-hidden="true" /> Download APK
            </a>
          </div>
        </div>
        <div className="footerBottom">
          <p>
            VaxInfo supports research and decision support. It is not a
            diagnostic tool.
          </p>
          <p>{OPERATOR_NAME}</p>
        </div>
      </div>
    </footer>
  );
}
