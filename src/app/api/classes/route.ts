import { NextRequest, NextResponse } from "next/server";
import { database } from "@/database";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const schoolName = (searchParams.get("school") || "").trim();

    if (!schoolName) {
      return NextResponse.json({ classes: [] });
    }

    const rows = await database`
      SELECT classes
      FROM schools
      WHERE LOWER(TRIM(name)) = LOWER(${schoolName})
      LIMIT 1
    `;

    const rawClasses = rows[0]?.classes;
    const classes = Array.isArray(rawClasses)
      ? rawClasses
      : typeof rawClasses === "string"
      ? JSON.parse(rawClasses || "[]")
      : [];

    return NextResponse.json({ classes });
  } catch (err: any) {
    console.error("GET /api/classes error:", err);
    return NextResponse.json({ error: err.message, classes: [] }, { status: 500 });
  }
}