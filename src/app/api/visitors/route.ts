import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { resend, NOTIFICATION_EMAIL } from "@/lib/resend";
import {
  VisitorBehavior,
  calculateLeadScore,
  generateBehaviorHtml,
} from "@/lib/visitorTracker";

const statsFilePath = path.join(
  process.cwd(),
  "src",
  "data",
  "visitorStats.json"
);

function extractGeoFromHeaders(headers: Headers): string {
  const country = (headers.get("x-vercel-ip-country") || "").trim();
  const region = (headers.get("x-vercel-ip-country-region") || "").trim();
  const city = (headers.get("x-vercel-ip-city") || "").trim();
  const parts = [city, region, country].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "";
}

async function forwardToN8nVisitorWebhook(payload: {
  action: string;
  email: string;
  visitorId?: string;
  behavior?: VisitorBehavior;
}) {
  const webhookUrl = process.env.N8N_VISITOR_WEBHOOK_URL;
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...payload,
        timestamp: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (err) {
    console.error("Failed to forward visitor behavior to n8n:", err);
  }
}

interface VisitorData {
  totalVisits: number;
  uniqueVisitors: number;
  visitorIds: string[];
  capturedEmails: Array<{
    email: string;
    timestamp: string;
    visitorId?: string;
  }>;
  visitorJourneys?: Record<string, VisitorBehavior>;
  lastUpdated: string;
}

async function getStats(): Promise<VisitorData> {
  try {
    const raw = await fs.readFile(statsFilePath, "utf-8");
    const data = JSON.parse(raw);
    if (!data.visitorJourneys) {
      data.visitorJourneys = {};
    }
    return data;
  } catch {
    return {
      totalVisits: 0,
      uniqueVisitors: 0,
      visitorIds: [],
      capturedEmails: [],
      visitorJourneys: {},
      lastUpdated: new Date().toISOString(),
    };
  }
}

async function saveStats(stats: VisitorData) {
  try {
    stats.lastUpdated = new Date().toISOString();
    await fs.writeFile(
      statsFilePath,
      JSON.stringify(stats, null, 2),
      "utf-8"
    );
  } catch (err) {
    console.error("Failed to save visitor stats:", err);
  }
}

export async function GET(req: Request) {
  const stats = await getStats();
  const { searchParams } = new URL(req.url);
  const emailParam = searchParams.get("email")?.trim().toLowerCase();

  if (emailParam) {
    const matchedEntry = stats.capturedEmails.find(
      (entry) => entry.email.toLowerCase() === emailParam
    );
    const matchedJourney =
      (matchedEntry?.visitorId &&
        stats.visitorJourneys?.[matchedEntry.visitorId]) ||
      Object.values(stats.visitorJourneys || {}).find(
        (j) => j.email?.toLowerCase() === emailParam
      );

    return NextResponse.json({
      success: true,
      found: Boolean(matchedEntry || matchedJourney),
      email: emailParam,
      visitorId: matchedEntry?.visitorId || matchedJourney?.visitorId || null,
      behavior: matchedJourney || null,
    });
  }

  return NextResponse.json({
    success: true,
    totalVisits: stats.totalVisits,
    uniqueVisitors: stats.uniqueVisitors,
    emailsCaptured: stats.capturedEmails.length,
    trackedJourneys: Object.keys(stats.visitorJourneys || {}).length,
    lastUpdated: stats.lastUpdated,
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action, visitorId, isFirstVisit, email, behavior, reason } = body;
    const stats = await getStats();

    // 1. Sync Behavior Log (from background beacon or periodic sync)
    if (action === "sync_behavior" && behavior && behavior.visitorId) {
      if (!stats.visitorJourneys) stats.visitorJourneys = {};

      stats.visitorJourneys[behavior.visitorId] = behavior;

      const keys = Object.keys(stats.visitorJourneys);
      if (keys.length > 2000) {
        delete stats.visitorJourneys[keys[0]];
      }

      await saveStats(stats);

      if (behavior.email) {
        await forwardToN8nVisitorWebhook({
          action: "sync_behavior",
          email: String(behavior.email).trim().toLowerCase(),
          visitorId: behavior.visitorId,
          behavior,
        });
      }

      return NextResponse.json({ success: true, message: "Behavior synced" });
    }

    // 2. Capture Email OR Anonymous Auto-Session Dossier (No Login Required)
    if (
      (action === "capture_email" && email) ||
      action === "send_dossier"
    ) {
      const resolvedVisitorId =
        visitorId || behavior?.visitorId || "anonymous";
      const storedBehavior =
        resolvedVisitorId !== "anonymous" && stats.visitorJourneys
          ? stats.visitorJourneys[resolvedVisitorId]
          : undefined;

      const currentBehavior: VisitorBehavior | undefined = behavior
        ? { ...(storedBehavior || {}), ...behavior }
        : storedBehavior;

      const cleanEmail = String(
        email || currentBehavior?.email || ""
      )
        .trim()
        .toLowerCase();

      const geo = extractGeoFromHeaders(req.headers);
      if (currentBehavior) {
        if (cleanEmail) currentBehavior.email = cleanEmail;
        if (geo && !currentBehavior.geo) currentBehavior.geo = geo;
        const scored = calculateLeadScore(currentBehavior);
        currentBehavior.leadScore = currentBehavior.leadScore ?? scored.score;
        currentBehavior.leadTemperature =
          currentBehavior.leadTemperature ?? scored.temperature;

        if (resolvedVisitorId !== "anonymous") {
          if (!stats.visitorJourneys) stats.visitorJourneys = {};
          stats.visitorJourneys[resolvedVisitorId] = currentBehavior;
        }
      }

      let shouldSendEmail = action === "send_dossier";

      if (action === "capture_email" && cleanEmail) {
        const alreadyExists = stats.capturedEmails.some(
          (entry) => entry.email.toLowerCase() === cleanEmail
        );
        if (!alreadyExists) {
          stats.capturedEmails.push({
            email: cleanEmail,
            timestamp: new Date().toISOString(),
            visitorId: resolvedVisitorId,
          });
          shouldSendEmail = true;
        }
      }

      await saveStats(stats);

      if (cleanEmail) {
        await forwardToN8nVisitorWebhook({
          action,
          email: cleanEmail,
          visitorId: resolvedVisitorId,
          behavior: currentBehavior,
        });
      }

      if (shouldSendEmail) {
        const temp = currentBehavior?.leadTemperature || "COLD";
        const tempEmoji =
          temp === "HOT" ? "🔥 HOT" : temp === "WARM" ? "⚡ WARM" : "❄️ COLD";
        const score = Number(currentBehavior?.leadScore || 0);
        const dossierReason =
          reason ||
          (action === "capture_email"
            ? "Visitor Email Capture"
            : "Anonymous Session Activity");
        const identityLabel =
          cleanEmail || resolvedVisitorId || "Anonymous Visitor";
        const behaviorReportHtml = generateBehaviorHtml(currentBehavior);

        try {
          const resendRes = await resend.emails.send({
            from: "onboarding@resend.dev",
            to: NOTIFICATION_EMAIL,
            subject: `[${tempEmoji} ${score}/100] AKVORIX — ${identityLabel} (${dossierReason})`,
            html: `
              <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, sans-serif; max-width: 680px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px; background-color: #ffffff;">
                <div style="margin-bottom: 16px;">
                  <span style="background: linear-gradient(135deg, #6B3F69, #8B5F89); color: white; padding: 6px 12px; border-radius: 20px; font-size: 12px; font-weight: bold; text-transform: uppercase;">Akvorix Lead Radar</span>
                </div>
                <h2 style="color: #111827; margin: 0 0 12px 0; font-size: 20px;">Visitor Behavior Dossier (${dossierReason})</h2>
                <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px; margin-bottom: 20px;">
                  <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                      <td style="padding: 6px 0; color: #6b7280; font-size: 13px; width: 130px;">Email Address:</td>
                      <td style="padding: 6px 0; color: #111827; font-size: 15px; font-weight: 700;">${cleanEmail || "Anonymous (No Login)"}</td>
                    </tr>
                    <tr>
                      <td style="padding: 6px 0; color: #6b7280; font-size: 13px;">Visitor ID:</td>
                      <td style="padding: 6px 0; color: #4b5563; font-size: 13px; font-family: monospace;">${resolvedVisitorId}</td>
                    </tr>
                    <tr>
                      <td style="padding: 6px 0; color: #6b7280; font-size: 13px;">Captured At:</td>
                      <td style="padding: 6px 0; color: #4b5563; font-size: 13px;">${new Date().toLocaleString()}</td>
                    </tr>
                  </table>
                </div>

                ${behaviorReportHtml}

                <div style="border-top: 1px solid #e5e7eb; padding-top: 16px; margin-top: 24px; text-align: center; color: #9ca3af; font-size: 12px;">
                  Akvorix Anonymous Visitor Tracker & Lead Capture Intelligence
                </div>
              </div>
            `,
          });
          console.log("Resend dossier delivery response:", resendRes);
        } catch (emailErr) {
          console.error("Failed to send visitor dossier email:", emailErr);
        }
      }

      return NextResponse.json({
        success: true,
        message:
          action === "capture_email"
            ? "Email captured successfully with behavior report"
            : "Anonymous visitor dossier processed",
        totalCaptured: stats.capturedEmails.length,
      });
    }

    // 3. Default: Visit Counter
    stats.totalVisits += 1;

    if (visitorId && !stats.visitorIds.includes(visitorId)) {
      stats.visitorIds.push(visitorId);
      if (stats.visitorIds.length > 10000) {
        stats.visitorIds = stats.visitorIds.slice(-10000);
      }
      stats.uniqueVisitors += 1;
    } else if (isFirstVisit && !visitorId) {
      stats.uniqueVisitors += 1;
    }

    await saveStats(stats);

    return NextResponse.json({
      success: true,
      totalVisits: stats.totalVisits,
      uniqueVisitors: stats.uniqueVisitors,
    });
  } catch (error: any) {
    console.error("Visitor tracking error:", error);
    return NextResponse.json(
      { error: "Failed to record visitor" },
      { status: 500 }
    );
  }
}
