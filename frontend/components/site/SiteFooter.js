"use client";

import Link from "next/link";
import { Download, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

import { BrandMark } from "../brand/BrandMark";

const APK_PATH = "/downloads/vaxinfo-mobile-1.0.7.apk";
const PUBLIC_APK_URL =
  "https://expo.dev/artifacts/eas/-og-Jzc3AhLHH5No1331rRKCryLNKdFPzNklIdfrx10.apk";
const CONFIGURED_APK_URL = process.env.NEXT_PUBLIC_APK_URL?.trim();

export function SiteFooter() {
  const [qrCode, setQrCode] = useState("");
  const [apkUrl, setApkUrl] = useState(CONFIGURED_APK_URL || PUBLIC_APK_URL);

  useEffect(() => {
    const isLocalHost = ["localhost", "127.0.0.1", "::1"].includes(
      window.location.hostname,
    );
    const url =
      CONFIGURED_APK_URL ||
      (isLocalHost ? PUBLIC_APK_URL : `${window.location.origin}${APK_PATH}`);
    setApkUrl(url);
    QRCode.toDataURL(url, {
      width: 220,
      margin: 1,
      errorCorrectionLevel: "M",
      color: { dark: "#111111", light: "#ffffff" },
    }).then(setQrCode).catch(() => setQrCode(""));
  }, []);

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
              <Link className="footerLink" href="/help#privacy">
                Privacy and care
              </Link>
            </div>
          </div>
          <div className="footerDownload">
            <div className="footerDownloadHeader">
              <Smartphone size={18} aria-hidden="true" />
              <span>Get the mobile app</span>
            </div>
            <div className="footerQrFrame">
              {qrCode ? <img src={qrCode} alt="QR code to download the VaxInfo Android app" /> : <span className="footerQrLoading">QR</span>}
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
          <p>VaxInfo EAR VU</p>
        </div>
      </div>
    </footer>
  );
}
