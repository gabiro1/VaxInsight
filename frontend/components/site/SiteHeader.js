"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { ArrowRight } from "lucide-react";

import { BrandMark } from "../brand/BrandMark";
import { useAuth } from "../auth/AuthProvider";
import { Icon } from "../icons/Icon";
import { publicLinks } from "../../lib/data";

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { user, loading } = useAuth();
  const accountLabel = user?.full_name || user?.email?.split("@")[0] || "Account";

  return (
    <header className="siteHeader">
      <div className="container siteHeaderInner">
        <Link href="/" aria-label="VaxInfo home" onClick={() => setOpen(false)}>
          <BrandMark />
        </Link>
        <nav className="desktopNav" aria-label="Main navigation">
          {publicLinks.map((link) => {
            const active = link.href === "/"
              ? pathname === "/" || pathname === "/home"
              : pathname === link.href;
            return (
              <Link
                className={`liquidNavLink${active ? " active" : ""}`}
                href={link.href}
                key={link.href}
                aria-current={active ? "page" : undefined}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>
        <div className="headerActions">
          {!loading && user ? <>
            <Link className="quietButton headerAccountLink" href="/account/edit">
              {accountLabel}
            </Link>
            <Link className="primaryButton" href="/workspace">
              Open workspace
              <ArrowRight className="buttonIcon" aria-hidden="true" />
            </Link>
          </> : null}
          {!loading && !user ? <>
            <Link className="quietButton" href="/login">
              Sign in
            </Link>
            <Link className="primaryButton" href="/register">
              Get started
              <ArrowRight className="buttonIcon" aria-hidden="true" />
            </Link>
          </> : null}
          <button
            className="headerMenuButton"
            type="button"
            aria-expanded={open}
            aria-controls="mobile-navigation"
            aria-label={open ? "Close navigation" : "Open navigation"}
            onClick={() => setOpen((current) => !current)}
          >
            <Icon name={open ? "x" : "menu"} size={20} />
          </button>
        </div>
        {open ? (
          <nav
            id="mobile-navigation"
            className="mobileNav"
            aria-label="Mobile navigation"
          >
            {publicLinks.map((link) => (
              <Link
                className="navLink"
                href={link.href}
                key={link.href}
                onClick={() => setOpen(false)}
              >
                {link.label}
              </Link>
            ))}
            {!loading && user ? <>
              <Link className="navLink" href="/account/edit" onClick={() => setOpen(false)}>{accountLabel}</Link>
              <Link className="primaryButton" href="/workspace" onClick={() => setOpen(false)}>Open workspace <ArrowRight className="buttonIcon" aria-hidden="true" /></Link>
            </> : null}
            {!loading && !user ? <>
              <Link className="navLink" href="/login" onClick={() => setOpen(false)}>Sign in</Link>
              <Link className="primaryButton" href="/register" onClick={() => setOpen(false)}>Get started <ArrowRight className="buttonIcon" aria-hidden="true" /></Link>
            </> : null}
          </nav>
        ) : null}
      </div>
    </header>
  );
}
