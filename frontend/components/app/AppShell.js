"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";

import { useAuth } from "../auth/AuthProvider";
import { BrandMark } from "../brand/BrandMark";
import { Icon } from "../icons/Icon";
import { adminLinks, appLinks, reviewerLinks, roleCopy } from "../../lib/data";
import { getInitials } from "../../lib/format";
import { LoadingState } from "./RemoteState";

const iconNames = {
  home: "home",
  narratives: "file",
  resources: "library",
  analysis: "analysis",
  settings: "settings",
  assignments: "clipboard",
  questions: "message",
  questionReview: "message",
  admin: "admin",
};

function getNavigation(role) {
  if (role === "reviewer") return reviewerLinks;
  if (role === "administrator") return adminLinks;
  if (role === "community_member") {
    return appLinks.filter((item) => item.icon !== "analysis");
  }
  return appLinks;
}

function groupNavigation(items) {
  return items.reduce((groups, item) => {
    const category = item.category || "Workspace";
    const group = groups.find((entry) => entry.label === category);
    if (group) group.items.push(item);
    else groups.push({ label: category, items: [item] });
    return groups;
  }, []);
}

export function AppShell({ children, role = "community" }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const effectiveRole = user?.role || role;
  const copy = roleCopy[effectiveRole] || roleCopy.community;
  const navigation = useMemo(() => getNavigation(effectiveRole), [effectiveRole]);
  const navigationGroups = useMemo(() => groupNavigation(navigation), [navigation]);
  const displayName = user?.full_name || user?.email || copy.name;
  const initials = getInitials(displayName);

  useEffect(() => {
    if (!loading && !user) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [loading, pathname, router, user]);

  if (loading || !user) {
    return <main className="protectedLoading"><LoadingState label="Opening your workspace" /></main>;
  }

  return (
    <div className="appShell">
      <aside className="appSidebar">
        <div className="sidebarBrandRow">
          <Link href="/" aria-label="VaxInfo public home"><BrandMark /></Link>
          <span className="sidebarBrandLabel">Workspace</span>
        </div>
        <div className="sidebarWorkspaceSwitcher">
          <span className="sidebarWorkspaceAvatar">V</span>
          <span><strong>VaxInfo workspace</strong><small>{copy.role}</small></span>
          <Icon name="chevronDown" size={15} />
        </div>
        <Link className="sidebarSearch" href="/resources">
          <Icon name="search" size={16} />
          <span>Quick search</span>
          <kbd>⌘K</kbd>
        </Link>
        <nav className="appNav" aria-label="Workspace navigation">
          {navigationGroups.map((group) => (
            <div className="appNavGroup" key={group.label}>
              <p className="appNavGroupLabel">{group.label}</p>
              {group.items.map((item) => {
                const active =
                  pathname === item.href ||
                  (item.href !== "/home" && pathname.startsWith(`${item.href}/`));
                return (
                  <Link
                    className={`appNavLink${active ? " active" : ""}`}
                    href={item.href}
                    key={item.href}
                  >
                    <Icon name={iconNames[item.icon] || item.icon} size={18} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="appSidebarFooter">
          <Link className="roleSwitcher" href="/profile">
            <span className="avatar">{initials}</span>
            <span className="roleSwitcherText">
              <strong>{displayName}</strong>
              <span>{user.role ? user.role.replace("_", " ") : copy.role}</span>
            </span>
            <Icon name="chevronRight" size={16} />
          </Link>
          <button
            className="quietButton sidebarLogout"
            type="button"
            onClick={async () => {
              await logout();
              router.replace("/login");
            }}
          >
            <Icon name="logout" size={16} /> Sign out
          </button>
        </div>
      </aside>
      <div className="appMain">
        <header className="appTopbar">
          <div className="breadcrumb">
            <strong>VaxInfo</strong> <span aria-hidden="true">/</span> Workspace
          </div>
          <div className="appTopbarActions">
            <Link
              className="iconButton"
              href="/notifications"
              aria-label="Open notifications"
            >
              <Icon name="bell" size={18} />
            </Link>
            <Link
              className="iconButton"
              href="/settings"
              aria-label="Open account settings"
            >
              <Icon name="settings" size={18} />
            </Link>
          </div>
        </header>
        <main className="appContent">{children}</main>
        <nav
          className="mobileBottomNav"
          aria-label="Mobile workspace navigation"
        >
          {navigation.slice(0, 4).map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/home" && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                className={active ? "active" : ""}
                href={item.href}
                key={item.href}
                aria-label={item.label}
              >
                <Icon name={iconNames[item.icon] || item.icon} size={20} />
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
