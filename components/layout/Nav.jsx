"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import HeroCountdown from "@/components/landing/HeroCountdown";
import { useAuth } from "@/lib/hooks/useAuth";
import { createClient } from "@/lib/supabase/client";
import { getNavigation, getPrimaryDestination, isWorkScreen, NAV_PATHS, resolveNavRole, signInPath } from "./navigation";
import styles from "./Nav.module.css";

// Visual order from the original navbar. Access and redirects still come from getNavigation.
const shortcuts = [
  [NAV_PATHS.dashboard, "🏠", "var(--text)", "Dashboard"],
  ["/skripte", "📖", "var(--green)"],
  [NAV_PATHS.start, "⭐", "var(--gold)", "Discere"],
  ["/plan-ucenja", "📅", "var(--blue)"],
  ["/prijemni", "🏛", "#fb923c"],
  ["/kalkulator", "🎯", "var(--teal)"],
  ["/termini", "📅", "#a78bfa"],
  ["/formule", "📐", "var(--blue)"],
  ["/checklist", "✅", "var(--green)"],
  [NAV_PATHS.parent, "📊", "#c084fc"],
];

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
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 20);
    const media = window.matchMedia("(max-width: 1023px)");
    const close = () => setMenu(null);
    update();
    window.addEventListener("scroll", update, { passive: true });
    media.addEventListener("change", close);
    return () => {
      window.removeEventListener("scroll", update);
      media.removeEventListener("change", close);
    };
  }, []);
  const navRef = useRef(null);
  const triggerRef = useRef(null);
  const userId = user?.id;
  const openMenu = menu?.pathname === pathname ? menu.id : null;
  const current = !loading && userId && roles?.userId === userId ? roles : null;
  const accountRole = current?.accountRole ?? null;
  const role = resolveNavRole({ user, profileRole: current?.profileRole, accountRole });
  const parentLinking = Boolean(flags.parentLinking);
  const groups = getNavigation({ user, role, accountRole, flags, loading, planResolved, pathname, tier: userTier, isPaid, isPro });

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

  const primary = getPrimaryDestination({ user, role, accountRole, flags });
  const entries = groups.flatMap(group => group.destinations);
  const links = shortcuts.map(([path, icon, color, title]) => {
    const entry = entries.find(item => item.path === path);
    if (!entry || (path === NAV_PATHS.dashboard && !user)) return null;
    const label = title ?? entry.label;
    return (
      <Link key={path} className="nl" href={entry.href}
        style={{ color, fontWeight: path === NAV_PATHS.dashboard ? 700 : 600 }}
        aria-current={!entry.hint && pathname === path ? "page" : undefined}
        aria-label={entry.hint ? `${label} · ${entry.hint === "Prijava" ? "potrebna prijava" : "potreban paket " + entry.hint}` : undefined}
        onClick={() => setMenu(null)}>
        <span aria-hidden="true">{icon}</span> {label}
      </Link>
    );
  });
  const other = entries.filter(entry => !["/prijava", "/pro"].includes(entry.path) &&
    (!shortcuts.some(([path]) => path === entry.path) || (!user && entry.path === NAV_PATHS.dashboard)));
  const login = entries.find(entry => entry.guestOnly);
  const mobile = openMenu === "mobile";
  const name = user?.user_metadata?.full_name?.split(" ")[0] || user?.email?.split("@")[0] || "Račun";
  const brand = <><span className="nav-logo-dot" />maturiraj</>;
  const prices = pathname === "/" ? "#cijene" : "/pro";
  const close = () => setMenu(null);

  function accountAction(size) {
    const className = `btn bs btn-${size}`;
    if (loading) return null;
    if (login) return <Link className={className} href={login.href} onClick={event => followDestination(event, true)}>Prijava</Link>;
    if (onPlan && user) return <button type="button" className={className} onClick={() => { close(); onPlan(); }}>Moj plan →</button>;
    return <Link className={className} href={primary.href} onClick={close}>{primary.label}</Link>;
  }

  function moreLinks() {
    return (
      <>
        {other.map(({ path, href, label, reload, hint }) => {
          const Item = reload ? "a" : Link;
          return <Item key={path} className="nl" href={href} onClick={close}>{label}{hint && ` · ${hint}`}</Item>;
        })}
        {user && <button className="nl" type="button" onClick={logOut}>Odjava</button>}
      </>
    );
  }

  return (
    <>
      {!noCountdown && <HeroCountdown />}
      <div ref={navRef} className={styles.root}>
        <nav className={`nav${scrolled ? " scrolled" : ""}`} aria-label="Glavna navigacija">
          {onHome ? (
            <button type="button" className="nav-logo" onClick={() => { close(); onHome(); }}>{brand}</button>
          ) : pathname === "/" ? (
            <a href={NAV_PATHS.intro} className="nav-logo" aria-label="maturiraj · Pogledaj uvod">{brand}</a>
          ) : (
            <Link href="/" className="nav-logo" onClick={close}>{brand}</Link>
          )}
          <div className="nav-links">
            {links}
            <Link href={prices} className="nl" style={{ color: "var(--gold)", fontWeight: 600 }} onClick={close}>💎 Cijene</Link>
          </div>
          <div className="nav-cta">
            <button type="button" className={user ? styles.profile : "nl"}
              aria-label={user ? `Račun · ${name}` : "Više opcija"} aria-expanded={openMenu === "more"}
              aria-controls={openMenu === "more" ? "nav-more" : undefined}
              onClick={event => toggleMenu(event, "more")}>
              {user ? <><b>{name[0].toUpperCase()}</b><span>{name}</span> ▾</> : "•••"}
            </button>
            {openMenu === "more" && (
              <div id="nav-more" className={styles.panel}>
                {user && accountAction("sm")}
                {moreLinks()}
              </div>
            )}
            {login && <>{accountAction("sm")}<Link className="btn bp btn-sm" href={prices} onClick={close}>Isprobaj →</Link></>}
          </div>
          <button type="button" className={`nav-burger${mobile ? " open" : ""}`}
            onClick={event => toggleMenu(event, "mobile")}
            aria-label={mobile ? "Zatvori izbornik" : "Otvori izbornik"} aria-expanded={mobile}
            aria-controls={mobile ? "nav-mobile" : undefined}>
            <span /><span /><span />
          </button>
        </nav>
        {mobile && (
          <>
            <div className="nav-overlay open" onClick={close} />
            <nav id="nav-mobile" className="nav-drawer open" aria-label="Mobilni izbornik">
              {links}
              <div className="nav-drawer-cta">
                <Link className="btn bp btn-md" href={prices} onClick={close}>💎 Cijene</Link>
                {accountAction("md")}
              </div>
              {moreLinks()}
            </nav>
          </>
        )}
      </div>
    </>
  );
}
