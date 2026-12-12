import { NextRequest, NextResponse } from "next/server";
import type { DriverLicenseValidationRequest } from "@/app/types";

export async function POST(request: NextRequest) {
  try {
    const body: DriverLicenseValidationRequest = await request.json();

    // Get client IP address
    const forwarded = request.headers.get("x-forwarded-for");
    const ip = forwarded
      ? forwarded.split(",")[0]
      : request.headers.get("x-real-ip") || "127.0.0.1";

    const response = await fetch(
      "https://trafficticketlookup.gov.jm/api/driver-licences/is-valid",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Origin: "https://trafficticketlookup.gov.jm",
          Referer: "https://trafficticketlookup.gov.jm/",
        },
        // Gov API v2 expects full ISO date strings (matches its own frontend)
        body: JSON.stringify({
          ...body,
          origLicIssueDate: toIsoDate(body.origLicIssueDate),
          dateOfBirth: toIsoDate(body.dateOfBirth),
          ipAddress: ip,
        }),
      },
    );

    if (!response.ok) {
      const error = await response.json().catch(() => ({}));
      return NextResponse.json(
        { error: "Failed to validate license", details: error },
        { status: response.status },
      );
    }

    // Gov API v2: invalid licence -> 200 with empty body; valid -> driver object
    const raw = (await response.text()).trim();
    const data: unknown = raw ? JSON.parse(raw) : null;
    if (typeof data === "boolean") {
      return NextResponse.json({ isValid: data });
    }
    if (data && typeof data === "object" && "isValid" in data) {
      return NextResponse.json(data);
    }
    return NextResponse.json({ isValid: data !== null, driver: data });
  } catch (error) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}

function toIsoDate(value: unknown): unknown {
  if (typeof value !== "string" && typeof value !== "number") return value;
  const d = new Date(value);
  return isNaN(d.getTime()) ? value : d.toISOString();
}
