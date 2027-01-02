"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { cn } from "../lib/utils";
import { OfficialInboxLink } from "@/components/inbox/OfficialInboxLink";
import { useInboxUnread } from "@/components/inbox/inboxUnread";
import { useAuth } from "./AuthProvider";
import { authDisplayName } from "../lib/authDisplay";
import { getSupabaseClient } from "../lib/supabase";
import { fetchUnreadMessageCount } from "../lib/messaging";
import PratiqoLogo from "./PratiqoLogo";
import { useLocale } from "../lib/locale-context";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { TeacherTopNav } from "./TeacherTopNav";
import { WorkspaceSwitch } from "./WorkspaceSwitch";
import { useWorkspaceSide } from "./useWorkspaceSide";
import { TeacherSidebarNav } from "@/components/teacher/TeacherSidebarNav";
import { yoLanguageHome } from "@/lib/yo/localize";
import { YoNavButton } from "@/components/yo/YoNavButton";
import { CafeNavLink } from "@/components/cafe/community/CafeNavLink";
import { isStudentPackageDashboardUiEnabled } from "@/lib/offers/studentPackages";
import { isStudentPlannedPackageDashboardUiEnabled } from "@/lib/offers/plannedPackageStudentDashboard";

type Role = "student" | "teacher" | string;

function isStudentShellRoute(pathname: string | null): boolean {
  return pathname?.startsWith("/student/") ?? false;
}

function isStudentNavActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/dashboard") return pathname === "/dashboard";
  if (href === "/profile") return pathname === "/profile" || pathname.startsWith("/profile/");
  if (href === "/teacher/my-profile") return pathname.startsWith("/teacher/my-profile");
  if (href === "/teacher/schedule") {
    return pathname.startsWith("/teacher/schedule") || pathname.startsWith("/teacher/group-sessions");
  }
  if (href === "/teacher/progress") return pathname.startsWith("/teacher/progress");
  return pathname.startsWith(href);
}

function initialsFromDisplay(name: string | undefined, email: string | undefined): string {
  const base = (name || email || "?").trim();
  const parts = base.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase() || "?";
  }
  const one = parts[0] || base;
  return one.slice(0, 2).toUpperCase() || "?";
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { t, locale } = useLocale();
  const { user, profile } = useAuth();
  const role = profile?.role as Role | undefined;
  const side = useWorkspaceSide(pathname);
  const learningAsTeacher = role === "teacher" && side === "learn";
  const isTeacher = role === "teacher" && !learningAsTeacher;
  const isStudent = role === "student" || (!isTeacher && isStudentShellRoute(pathname));
  const learnerShell = isStudent || learningAsTeacher;
  const switcher = <WorkspaceSwitch role={role} side={side} />;
  const lessons = learningAsTeacher ? "/learn" : "/dashboard";

  // Keep peer conversations separate. Only the existing nav badge totals
  // the two inboxes. A different account must never inherit the old count.
  const viewerId = user?.is_anonymous ? undefined : user?.id;
  const teamCount = useInboxUnread(isStudent || isTeacher ? viewerId : undefined);
  const [peer, setPeer] = useState<{ userId: string; count: number } | null>(null);
  const unreadMessages = (peer && peer.userId === viewerId ? peer.count : 0) + teamCount;
  useEffect(() => {
    if (!viewerId) return;
    const supabase = getSupabaseClient();
    let active = true;
    const refresh = () => {
      void fetchUnreadMessageCount(supabase, viewerId).then(count => {
        if (active) setPeer({ userId: viewerId, count });
      });
    };
    void refresh();
    const channel = supabase
      .channel("shell-unread-msg")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "messages", filter: `receiver_id=eq.${viewerId}` },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "messages", filter: `receiver_id=eq.${viewerId}` },
        refresh,
      );
    void channel.subscribe();
    window.addEventListener("pratiqo:messages-read", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      active = false;
      window.removeEventListener("pratiqo:messages-read", refresh);
      window.removeEventListener("focus", refresh);
      void supabase.removeChannel(channel);
    };
  }, [viewerId]);

  const logoHref = !user ? "/" : isTeacher ? "/dashboard" : "/student/search";
  const studentDisplayName = (profile?.name as string | undefined) || (user ? authDisplayName(user) : "");
  const studentInitials = initialsFromDisplay(studentDisplayName, user?.email || undefined);

  const studentPackagesNavEnabled =
    isStudentPackageDashboardUiEnabled() || isStudentPlannedPackageDashboardUiEnabled();

  // Student nav uses a discriminated `label | labelKey` union so we
  // can mix translated labels with the YoPratiqo brand name (which is
  // intentionally untranslated — it is the official product label, in
  // every locale, in every viewport). Adding YoPratiqo here is what
  // gives logged-in students a persistent nav entry into the
  // YoPratiqo language picker from any /student/* page.
  const STUDENT_NAV: Array<
    | {
        href: string;
        labelKey:
          | "studentTabFind"
          | "studentTabLessons"
          | "studentTabProgress"
          | "studentTabLearners"
          | "studentTabPackages"
          | "resolutionCenterTitle"
          | "messages"
          | "studentTabProfile";
      }
    | { href: string; label: string }
  > = [
    { href: "/student/search", labelKey: "studentTabFind" },
    { href: lessons, labelKey: "studentTabLessons" },
    { href: "/student/progress", labelKey: "studentTabProgress" },
    { href: yoLanguageHome(locale), label: "YoPratiqo" },
    { href: "/cafe", label: "Café des langues" },
    { href: "/student/learners", labelKey: "studentTabLearners" },
    ...(studentPackagesNavEnabled
      ? ([{ href: "/student/packages", labelKey: "studentTabPackages" as const }] as const)
      : []),
    { href: "/messages", labelKey: "messages" },
    { href: "/resolution", labelKey: "resolutionCenterTitle" },
    { href: "/profile", labelKey: "studentTabProfile" },
  ];

  const STUDENT_MOBILE_BOTTOM_NAV: Array<{
    href: string;
    icon: string;
    labelKey: "studentTabFind" | "studentTabLessons" | "studentTabProgress" | "messages" | "studentTabProfile";
  }> = [
    { href: "/student/search", icon: "🔍", labelKey: "studentTabFind" },
    { href: "/dashboard", icon: "📅", labelKey: "studentTabLessons" },
    { href: "/messages", icon: "✉", labelKey: "messages" },
    { href: "/profile", icon: "👤", labelKey: "studentTabProfile" },
    { href: "/student/progress", icon: "🌱", labelKey: "studentTabProgress" },
  ];

  const TEACHER_MOBILE_BOTTOM_NAV: Array<{
    href: string;
    icon: string;
    labelKey: "teacherDashboard" | "teacherSchedule" | "teacherMessages" | "teacherStudents" | "teacherNavMyProfile";
  }> = [
    { href: "/dashboard", icon: "🏠", labelKey: "teacherDashboard" },
    { href: "/teacher/schedule", icon: "📅", labelKey: "teacherSchedule" },
    { href: "/messages", icon: "✉", labelKey: "teacherMessages" },
    { href: "/teacher/progress", icon: "👥", labelKey: "teacherStudents" },
    { href: "/teacher/my-profile", icon: "👤", labelKey: "teacherNavMyProfile" },
  ];

  // Teacher shell: sidebar + main column (topbar only over content). Lock viewport height so
  // sticky topbar cannot float mid-page over a document-scrolling sidebar.
  if (isTeacher) {
    return (
      <div
        className="flex h-[100dvh] max-h-[100dvh] min-h-0 overflow-hidden bg-[#F4F4F3] text-[#2C2C2A]"
        data-testid="teacher-app-shell"
      >
        <TeacherSidebarNav unreadMessages={unreadMessages} />
        <div
          className="flex min-h-0 min-w-0 flex-1 flex-col"
          data-testid="teacher-main-shell"
        >
          <TeacherTopNav unreadMessages={unreadMessages} />
          {switcher}
          <main
            className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-clip px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pt-6 md:pb-8"
            data-testid="teacher-main-content"
          >
            <div className="mx-auto w-full min-w-0 max-w-[1280px]">{children}</div>
          </main>
        </div>
        <style>{`
          .teacher-bottom-nav {
            display: flex;
          }
          @media (min-width: 768px) {
            .teacher-bottom-nav {
              display: none !important;
            }
          }
        `}</style>
        <nav
          className="teacher-bottom-nav"
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 50,
            background: "white",
            borderTop: "0.5px solid #D3D1C7",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
        >
          {TEACHER_MOBILE_BOTTOM_NAV.map((tab) => {
            const active = isStudentNavActive(pathname, tab.href);
            const text = t(tab.labelKey);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                style={{
                  flex: 1,
                  position: "relative",
                  textAlign: "center",
                  padding: "8px 4px 10px",
                  textDecoration: "none",
                }}
              >
                <div style={{ fontSize: 20 }}>{tab.icon}</div>
                {tab.href === "/messages" && unreadMessages > 0 ? (
                  <span
                    aria-label={`${unreadMessages > 99 ? "99+" : unreadMessages} ${t("unreadCountLabel")}`}
                    style={{
                      position: "absolute",
                      top: 5,
                      right: "calc(50% - 18px)",
                      minWidth: 16,
                      height: 16,
                      padding: "0 4px",
                      borderRadius: 999,
                      background: "#ef4444",
                      color: "white",
                      border: "2px solid white",
                      fontSize: 9,
                      fontWeight: 800,
                      lineHeight: "12px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {unreadMessages > 99 ? "99+" : unreadMessages}
                  </span>
                ) : null}
                <div
                  style={{
                    fontSize: 10,
                    color: active ? "#00694c" : "#4B5563",
                    fontWeight: active ? 500 : 400,
                    marginTop: 2,
                  }}
                >
                  {text}
                </div>
              </Link>
            );
          })}
        </nav>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "min-h-[100dvh] flex flex-col",
        "bg-[#FAFCFB] text-[var(--p-text)]",
      )}
    >
      {/* Default top bar (non-student, non-teacher: logged-out or unknown role) */}
      {!learnerShell ? (
        <header className="sticky top-0 z-40 min-h-14 shrink-0 border-b border-[var(--p-border-light)] bg-white flex flex-wrap items-center justify-between gap-2 px-4 py-2 sm:px-5">
          <Link href={logoHref} className="flex items-center gap-2 min-w-0" aria-label={t("ariaHome")}>
            <span className="sm:hidden"><PratiqoLogo variant="icon" size="sm" /></span>
            <span className="hidden sm:inline"><PratiqoLogo variant="full" size="md" /></span>
          </Link>
          <div className="flex shrink-0 flex-wrap items-center gap-2 origin-right scale-[0.98]">
            {!pathname?.startsWith("/admin") && pathname !== "/messages" && <OfficialInboxLink from="pratiqo" locale={locale} />}
            <CafeNavLink />
            <YoNavButton className="hidden sm:inline-flex" />
            <YoNavButton variant="mobile" className="sm:hidden" />
            <LocaleSwitcher variant="light" />
          </div>
        </header>
      ) : null}

      {learnerShell ? (
        <>
          {/* Student desktop: sticky header + horizontal tabs */}
          <header
            className="sticky top-0 z-50 hidden md:block shrink-0 bg-white"
            style={{
              borderBottom: "0.5px solid #D3D1C7",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "0 24px",
                height: 52,
              }}
            >
              <Link href="/student/search" className="shrink-0" aria-label={t("ariaHome")}>
                <PratiqoLogo variant="full" size="md" />
              </Link>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <CafeNavLink />
                <YoNavButton />
                <Link
                  href="/messages"
                  className={cn(
                    "relative inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors",
                    pathname?.startsWith("/messages")
                      ? "bg-teal-500/20 text-teal-700"
                      : "text-teal-700 hover:bg-teal-500/15",
                  )}
                  aria-label={t("ariaMessages")}
                >
                  <MessageCircle size={22} />
                  {unreadMessages > 0 ? (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[1.125rem] h-[1.125rem] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold leading-none inline-flex items-center justify-center border-2 border-white">
                      {unreadMessages > 99 ? "99+" : unreadMessages}
                    </span>
                  ) : null}
                </Link>
                <div className="w-[min(200px,42vw)] shrink-0">
                  <LocaleSwitcher variant="light" />
                </div>
                <Link
                  href="/profile"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-teal-800"
                  aria-label={t("studentTabProfile")}
                >
                  {studentInitials}
                </Link>
              </div>
            </div>
            <div
              className="hidden overflow-x-auto md:flex"
              style={{
                padding: "0 24px",
                borderTop: "0.5px solid #F1EFE8",
              }}
            >
              {STUDENT_NAV.map((tab) => {
                const active = isStudentNavActive(pathname, tab.href);
                const text = "labelKey" in tab ? t(tab.labelKey) : tab.label;
                const isYopratiqoEntry = tab.href === yoLanguageHome(locale);
                return (
                  <Link
                    key={tab.href}
                    href={tab.href}
                    data-testid={isYopratiqoEntry ? "student-nav-yopratiqo" : undefined}
                    style={{
                      padding: "10px 16px",
                      fontSize: 13,
                      fontWeight: active || isYopratiqoEntry ? 500 : 400,
                      color: isYopratiqoEntry
                        ? "#F4B400"
                        : active
                          ? "var(--palette-teal-700)"
                          : "#4B5563",
                      borderBottom: active ? "2px solid var(--palette-teal-500)" : "2px solid transparent",
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                      transition: "all 0.15s",
                    }}
                  >
                    {text}
                    {tab.href === "/messages" && unreadMessages > 0 ? (
                      <span className="ml-1 inline-flex h-5 min-w-[1.125rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                        {unreadMessages > 99 ? "99+" : unreadMessages}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </header>

          {/* Student mobile: minimal header */}
          <header
            className="sticky top-0 z-50 md:hidden shrink-0 flex flex-wrap items-center justify-between gap-y-2 bg-white py-2"
            style={{
              borderBottom: "0.5px solid #D3D1C7",
              padding: "0 16px",
              minHeight: 52,
            }}
          >
            <Link href="/student/search" className="shrink-0" aria-label={t("ariaHome")}>
              <PratiqoLogo variant="icon" size="sm" />
            </Link>
            <YoNavButton variant="mobile" />
            <CafeNavLink />
            <div className="flex items-center justify-end gap-1">
              <Link
                href="/messages"
                className={cn(
                  "relative inline-flex h-9 w-9 items-center justify-center rounded-full transition-colors",
                  pathname?.startsWith("/messages")
                    ? "bg-teal-500/20 text-teal-700"
                    : "text-teal-700 hover:bg-teal-500/15",
                )}
                aria-label={t("ariaMessages")}
              >
                <MessageCircle size={20} />
                {unreadMessages > 0 ? (
                  <span className="absolute -top-0.5 -right-0.5 min-w-[1rem] h-4 px-0.5 rounded-full bg-red-500 text-white text-[9px] font-bold leading-none inline-flex items-center justify-center border-2 border-white">
                    {unreadMessages > 99 ? "99+" : unreadMessages}
                  </span>
                ) : null}
              </Link>
              <div className="shrink-0">
                <LocaleSwitcher variant="light" compact />
              </div>
            </div>
          </header>
        </>
      ) : null}

      {switcher}
      <div className="flex min-h-0 flex-1">
        <main
          className={cn(
            "min-w-0 flex-1",
            learnerShell && "w-full overflow-y-auto px-4 sm:px-5 pt-4 sm:pt-6 pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-0",
            !learnerShell && "overflow-y-auto px-4 sm:px-5 py-6 pb-8",
          )}
          style={
            learnerShell
              ? {
                  flex: 1,
                  width: "100%",
                }
              : undefined
          }
        >
          {learnerShell ? (
            <div className="w-full">{children}</div>
          ) : (
            <div className="mx-auto w-full min-w-0 max-w-[960px]">{children}</div>
          )}
        </main>
      </div>

      {/* Student bottom tabs (mobile only) */}
      {learnerShell ? (
        <>
          <style>{`
            .student-bottom-nav {
              display: flex;
            }
            @media (min-width: 768px) {
              .student-bottom-nav {
                display: none !important;
              }
            }
          `}</style>
        <nav
          className="student-bottom-nav"
          style={{
            position: "fixed",
            bottom: 0,
            left: 0,
            right: 0,
            zIndex: 50,
            background: "white",
            borderTop: "0.5px solid #D3D1C7",
            paddingBottom: "env(safe-area-inset-bottom)",
          }}
        >
          {STUDENT_MOBILE_BOTTOM_NAV.map((tab) => {
            const href = tab.href === "/dashboard" ? lessons : tab.href;
            const active = isStudentNavActive(pathname, href);
            const text = t(tab.labelKey);
            return (
              <Link
                key={href}
                href={href}
                style={{
                  flex: 1,
                  position: "relative",
                  textAlign: "center",
                  padding: "8px 4px 10px",
                  textDecoration: "none",
                }}
              >
                <div style={{ fontSize: 20 }}>{tab.icon}</div>
                {tab.href === "/messages" && unreadMessages > 0 ? (
                  <span
                    aria-label={`${unreadMessages > 99 ? "99+" : unreadMessages} ${t("unreadCountLabel")}`}
                    style={{
                      position: "absolute",
                      top: 5,
                      right: "calc(50% - 18px)",
                      minWidth: 16,
                      height: 16,
                      padding: "0 4px",
                      borderRadius: 999,
                      background: "#ef4444",
                      color: "white",
                      border: "2px solid white",
                      fontSize: 9,
                      fontWeight: 800,
                      lineHeight: "12px",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    {unreadMessages > 99 ? "99+" : unreadMessages}
                  </span>
                ) : null}
                <div
                  style={{
                    fontSize: 10,
                    color: active ? "var(--palette-teal-700)" : "#4B5563",
                    fontWeight: active ? 500 : 400,
                    marginTop: 2,
                  }}
                >
                  {text}
                </div>
              </Link>
            );
          })}
        </nav>
        </>
      ) : null}

    </div>
  );
}

