"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import HeroCountdown from "@/components/landing/HeroCountdown";
import { useAuth } from "@/lib/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import { getNavigation, getPrimaryDestination, isWorkScreen, NAV_PATHS, resolveNavRole, signInPath } from "./navigation";
import styles from "./Nav.module.css";

export default function Nav({ onHome, onPlan, noCountdown = false, sitewide = false, flags = {} }) {
  const pathname = usePathname() ?? NAV_PATHS.home;
  if (isWorkScreen(pathname) || (sitewide && pathname.startsWith("/roditelji/"))) return null;

  // The Skripte layout already mounts Nav for its countdown. The root owns the menu.
  if (!sitewide && (pathname === "/skripte" || pathname.startsWith("/skripte/"))) {
    return noCountdown ? null : <HeroCountdown />;
  }

  return <NavigationBar {...{ pathname, onHome, onPlan, noCountdown, flags }} />;
}

function NavigationBar({ pathname, onHome, onPlan, noCountdown, flags }) {
  const { user, loading, planResolved, userTier, isPaid, isPro } = useAuth();
  const router = useRouter();
  const [roles, setRoles] = useState(null);
  const [menu, setMenu] = useState(null);
  const navRef = useRef(null);
  const triggerRef = useRef(null);
  const userId = user?.id;
  const openMenu = menu?.pathname === pathname ? menu.id : null;
  const current = !loading && userId && roles?.userId === userId ? roles : null;
  const accountRole = current?.accountRole ?? null;
  const role = resolveNavRole({ user, profileRole: current?.profileRole, accountRole });
  const parentLinking = Boolean(flags.parentLinking);
  const groups = getNavigation({ user, role, accountRole, flags, loading, planResolved, pathname, tier: userTier, isPaid, isPro });
  const mobileOpen = openMenu === "mobile";

  useEffect(() => {
    if (!mobileOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [mobileOpen]);

  useEffect(() => {
    if (!openMenu) return;
    const mobile = window.matchMedia("(max-width: 860px)");
    const close = () => setMenu(null);
    mobile.addEventListener("change", close);
    return () => mobile.removeEventListener("change", close);
  }, [openMenu]);

  useEffect(() => {
    if (!userId) return undefined;
    let active = true;

    async function readRoles() {
      try {
        const supabase = createClient();
        const [profile, account] = await Promise.all([
          supabase.from("profiles").select("role").eq("id", userId).maybeSingle(),
          parentLinking
            ? supabase.from("account_roles").select("role").eq("user_id", userId).maybeSingle()
            : null,
        ]);
        if (active) setRoles({
          userId,
          profileRole: profile.error ? null : profile.data?.role,
          accountRole: account && !account.error ? account.data?.role : null,
        });
      } catch {
        if (active) setRoles(null);
      }
    }

    readRoles();
    return () => { active = false; };
  }, [userId, parentLinking]);

  useEffect(() => {
    if (!openMenu) return undefined;
    const dismiss = event => {
      if (!navRef.current?.contains(event.target)) setMenu(null);
    };
    const onKeyDown = event => {
      if (event.key !== "Escape") return;
      setMenu(null);
      triggerRef.current?.focus();
    };
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  function toggleMenu(event, id) {
    triggerRef.current = event.currentTarget;
    setMenu(openMenu === id ? null : { id, pathname });
  }

  function followDestination(event, guestOnly) {
    setMenu(null);
    if (!guestOnly || event.defaultPrevented || event.button !== 0 ||
      event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const { search, hash } = window.location;
    if (!search && !hash) return;
    event.preventDefault();
    router.push(signInPath(pathname + search + hash));
  }

  async function logOut() {
    setMenu(null);
    try {
      await createClient().auth.signOut();
    } finally {
      router.push(NAV_PATHS.home);
      router.refresh();
    }
  }

  function renderGroup(group, menuId, className) {
    if (!group) return null;
    const panelId = `nav-${menuId}`;
    return (
      <div className={className} key={menuId}>
        <button
          type="button"
          className={styles.trigger}
          aria-expanded={openMenu === menuId}
          aria-controls={openMenu === menuId ? panelId : undefined}
          onClick={event => toggleMenu(event, menuId)}
        >
          {group.label}
        </button>
        {openMenu === menuId && (
          <div id={panelId} className={styles.panel}>
            {renderLinks(group)}
          </div>
        )}
      </div>
    );
  }

  function renderLinks(group) {
    return (
      <ul className={styles.list}>
        {group.destinations.map(({ href, path, label, hint, reload, guestOnly }) => (
          <li key={path}>
            {reload ? (
              <a className={styles.link} href={href} onClick={() => setMenu(null)}>{label}</a>
            ) : (
              <Link
                className={styles.link}
                href={href}
                aria-label={hint ? `${label} · ${hint === "Prijava" ? "potrebna prijava" : `potreban paket ${hint}`}` : undefined}
                aria-current={!hint && pathname === path ? "page" : undefined}
                onClick={event => followDestination(event, guestOnly)}
              >
                {label}
                {hint && <span className={styles.hint}>{hint}</span>}
              </Link>
            )}
          </li>
        ))}
        {group.id === "account" && user && (
          <li><button type="button" className={styles.link} onClick={logOut}>Odjava</button></li>
        )}
      </ul>
    );
  }

  const primary = getPrimaryDestination({ user, role, accountRole, flags });
  const primaryAction = !loading && (onPlan && user ? (
    <button type="button" className={styles.primary} onClick={() => { setMenu(null); onPlan(); }}>
      Moj plan
    </button>
  ) : (
    <Link href={primary.href} className={styles.primary} onClick={() => setMenu(null)}>
      {primary.label}
    </Link>
  ));


  return (
    <>
      {!noCountdown && <HeroCountdown />}
      <nav onBlur={event => {
        if (mobileOpen && event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenu(null);
      }} ref={navRef} className={`nav ${styles.bar}`} aria-label="Glavna navigacija">
        {onHome ? (
          <button className={styles.brand} type="button" onClick={onHome}>
            <img className={styles.logo} src="/brand/logo-tamna-podloga.svg" alt="maturiraj.hr" width="136" height="32" />
          </button>
        ) : (
          <Link
            href={NAV_PATHS.home}
            className={styles.brand}
            aria-current={pathname === NAV_PATHS.home ? "page" : undefined}
            onClick={() => setMenu(null)}
          >
            <img className={styles.logo} src="/brand/logo-tamna-podloga.svg" alt="maturiraj.hr" width="136" height="32" /><span className={styles.srOnly}> · Početna</span>
          </Link>
        )}

        <div className={styles.desktop}>
          {groups.map(group => renderGroup(group, `desktop-${group.id}`, styles.group))}
        </div>

        <div className={styles.mobile}>
          <button
            type="button"
            className={styles.trigger}
            aria-label={mobileOpen ? "Zatvori izbornik" : "Otvori izbornik"}
            aria-expanded={mobileOpen}
            aria-controls={mobileOpen ? "nav-mobile" : undefined}
            onClick={event => toggleMenu(event, "mobile")}
          >
            <svg width="26" height="26" viewBox="0 0 26 26" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d={mobileOpen ? "M4 4L22 22M4 22L22 4" : "M2 5H24M2 13H24M2 21H24"} />
            </svg>
          </button>
          {mobileOpen && (
            <div className={styles.drawer} id="nav-mobile">
              {primaryAction}
              {groups.map(group => (
                <details key={group.id} open={group.id === "learn"}>
                  <summary>{group.label}</summary>
                  {renderLinks(group)}
                </details>
              ))}
            </div>
          )}
        </div>
        {primaryAction}
      </nav>
    </>
  );
}
