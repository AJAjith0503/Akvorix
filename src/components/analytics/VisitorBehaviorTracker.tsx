"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  initDeviceAndAttribution,
  recordPageView,
  recordPageDuration,
  recordScrollDepth,
  recordButtonClick,
  
  recordCopyEvent,
  recordFormInteraction,
  syncBehaviorWithServer,
  sendAutoSessionDossier,
} from "@/lib/visitorTracker";

export function VisitorBehaviorTracker() {
  const pathname = usePathname();
  const pageEntryTimeRef = useRef<number>(Date.now());
  const currentPathRef = useRef<string>("");
  const touchedInputsRef = useRef<WeakSet<HTMLElement>>(new WeakSet());

  // 1. Initialize device details, UTM attribution & session count on mount
  useEffect(() => {
    initDeviceAndAttribution();
  }, []);

  // 2. Track route changes & dwell time per page
  useEffect(() => {
    const search = typeof window !== "undefined" ? window.location.search : "";
    const fullPath = `${pathname}${search}`;
    const prevPath = currentPathRef.current;
    const now = Date.now();

    if (prevPath && prevPath !== fullPath) {
      const durationSeconds = Math.round(
        (now - pageEntryTimeRef.current) / 1000
      );
      if (durationSeconds > 0) {
        recordPageDuration(prevPath, durationSeconds);
      }
    }

    currentPathRef.current = fullPath;
    pageEntryTimeRef.current = now;

    recordPageView(
      fullPath,
      typeof document !== "undefined" ? document.title : fullPath
    );
    syncBehaviorWithServer();
  }, [pathname]);

  // 3. Track scroll depth, clicks, rage clicks, copy, form focus, idle & exit
  useEffect(() => {
    const IDLE_TIMEOUT_MS = 60000;
    const ACTIVE_CHECKIN_MS = 15000;
    let idleTimerId: number | null = null;
    let activeCheckinTimerId: number | null = null;
    let scrollRafId: number | null = null;

    const flushDurationAndSync = ({
      reason = "Visitor Session Exit",
      useBeacon = false,
      sendEmail = true,
    }: {
      reason?: string;
      useBeacon?: boolean;
      sendEmail?: boolean;
    } = {}) => {
      const now = Date.now();
      const elapsedSeconds = Math.round(
        (now - pageEntryTimeRef.current) / 1000
      );
      if (elapsedSeconds > 0 && currentPathRef.current) {
        recordPageDuration(currentPathRef.current, elapsedSeconds);
        pageEntryTimeRef.current = now;
      }
      syncBehaviorWithServer({ useBeacon });
      if (sendEmail) {
        sendAutoSessionDossier({ reason, useBeacon });
      }
    };

    const resetIdleTimer = () => {
      if (idleTimerId !== null) {
        window.clearTimeout(idleTimerId);
      }
      idleTimerId = window.setTimeout(() => {
        if (document.visibilityState === "visible") {
          flushDurationAndSync({
            reason: "Visitor Idle Session Summary",
            useBeacon: false,
            sendEmail: true,
          });
        }
      }, IDLE_TIMEOUT_MS);
    };

    resetIdleTimer();

    // Send an initial anonymous dossier after 15s of active browsing (no login/email needed)
    activeCheckinTimerId = window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        flushDurationAndSync({
          reason: "Anonymous Visitor Active Session",
          useBeacon: false,
          sendEmail: true,
        });
      }
    }, ACTIVE_CHECKIN_MS);

    const handleVisibilityChange = () => {
      if (document.visibilityState === "hidden") {
        flushDurationAndSync({
          reason: "Visitor Tab Hidden / Exit",
          useBeacon: true,
          sendEmail: true,
        });
      } else if (document.visibilityState === "visible") {
        pageEntryTimeRef.current = Date.now();
        resetIdleTimer();
      }
    };

    const handlePageExit = () => {
      flushDurationAndSync({
        reason: "Visitor Page Unload",
        useBeacon: true,
        sendEmail: true,
      });
    };

    const handleClick = (e: MouseEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;

      const clickable = target.closest(
        "button, a, input[type='submit'], [role='button']"
      );
      if (!clickable || !(clickable instanceof HTMLElement)) return;

      const text = (
        clickable.innerText ||
        clickable.getAttribute("aria-label") ||
        (clickable as HTMLInputElement).value ||
        ""
      )
        .trim()
        .substring(0, 80);

      const targetUrl = clickable.getAttribute("href") || undefined;
      const elementId = clickable.id || undefined;
      const elementClass =
        typeof clickable.className === "string" && clickable.className.trim()
          ? clickable.className.trim().split(/\s+/).slice(0, 2).join(".")
          : undefined;

      if (!text && !targetUrl && !elementId) return;

      recordButtonClick({
        text: text || "Icon/Unnamed Action",
        elementId,
        elementClass,
        targetUrl,
        page: currentPathRef.current || window.location.pathname,
      });
      resetIdleTimer();
    };

    const handleScroll = () => {
      resetIdleTimer();
      if (scrollRafId !== null) return;
      scrollRafId = window.requestAnimationFrame(() => {
        scrollRafId = null;
        const docHeight = document.documentElement.scrollHeight;
        const winHeight = window.innerHeight;
        if (docHeight <= 0) return;

        const maxScrollable = Math.max(1, docHeight - winHeight);
        const depth =
          docHeight <= winHeight
            ? 100
            : (window.scrollY / maxScrollable) * 100;
        recordScrollDepth(currentPathRef.current, depth);
      });
    };

    const handleCopy = () => {
      const selected = window.getSelection()?.toString() || "";
      if (selected.trim()) {
        recordCopyEvent(selected, currentPathRef.current);
      }
      resetIdleTimer();
    };

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target;
      if (!(target instanceof HTMLElement)) return;
      if (target.matches("input, textarea, select")) {
        if (!touchedInputsRef.current.has(target)) {
          touchedInputsRef.current.add(target);
          recordFormInteraction();
        }
      }
      resetIdleTimer();
    };

    window.addEventListener("beforeunload", handlePageExit);
    window.addEventListener("pagehide", handlePageExit);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("click", handleClick, { capture: true });
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("keydown", resetIdleTimer, { passive: true });
    window.addEventListener("touchstart", resetIdleTimer, { passive: true });
    document.addEventListener("copy", handleCopy);
    document.addEventListener("focusin", handleFocusIn);

    return () => {
      window.removeEventListener("beforeunload", handlePageExit);
      window.removeEventListener("pagehide", handlePageExit);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("click", handleClick, { capture: true });
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("keydown", resetIdleTimer);
      window.removeEventListener("touchstart", resetIdleTimer);
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("focusin", handleFocusIn);
      if (idleTimerId !== null) {
        window.clearTimeout(idleTimerId);
      }
      if (activeCheckinTimerId !== null) {
        window.clearTimeout(activeCheckinTimerId);
      }
      if (scrollRafId !== null) {
        window.cancelAnimationFrame(scrollRafId);
      }
    };
  }, []);

  return null;
}
