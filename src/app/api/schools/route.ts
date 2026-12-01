import { NextRequest, NextResponse } from "next/server";
import { database } from "@/database";
import { requireAdmin } from "@/lib/adminGuard";

export const dynamic = "force-dynamic";

async function ensureSchoolColumns() {
  await database`
    ALTER TABLE schools
    ADD COLUMN IF NOT EXISTS area TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS classes JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS subjects JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS books JSONB DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW()
  `;
}

// 1. Read schools & syllabus books strictly from Neon
export async function GET() {
  try {
    await ensureSchoolColumns();
    const schools = await database`
      SELECT *
      FROM schools
      ORDER BY id ASC
    `;

    return NextResponse.json({ schools: schools ?? [] });
  } catch (err: any) {
    console.error("GET /api/schools error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// 2. Add a new school (Admin only)
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    await ensureSchoolColumns();
    const body = await req.json();
    const { name, location, area, classes, subjects, books } = body;

    if (!name || typeof name !== "string") {
      return NextResponse.json({ error: "School name is required" }, { status: 400 });
    }

    const initialBooks = Array.isArray(subjects)
      ? subjects
      : Array.isArray(books)
      ? books
      : [];

    const inserted = await database`
      INSERT INTO schools (name, location, area, classes, subjects, books, updated_at)
      VALUES (
        ${name.trim()},
        ${location || area || ""},
        ${area || location || ""},
        ${JSON.stringify(classes ?? [])}::jsonb,
        ${JSON.stringify(initialBooks)}::jsonb,
        ${JSON.stringify(initialBooks)}::jsonb,
        NOW()
      )
      RETURNING *
    `;

    return NextResponse.json({ success: true, school: inserted[0] });
  } catch (err: any) {
    console.error("POST /api/schools error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// 3. Modify existing school, classes, or books (Supports both PATCH and PUT)
async function updateSchoolHandler(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    await ensureSchoolColumns();
    const body = await req.json();
    const { id, name, location, area, classes, subjects, books } = body;

    if (!id) {
      return NextResponse.json({ error: "School ID is required" }, { status: 400 });
    }

    const existing = await database`
      SELECT * FROM schools WHERE id = ${id} LIMIT 1
    `;

    if (existing.length === 0) {
      return NextResponse.json({ error: "School not found" }, { status: 404 });
    }

    const current = existing[0];
    const nextName = name !== undefined ? String(name).trim() : current.name;
    const nextLocation = location !== undefined ? String(location) : current.location;
    const nextArea = area !== undefined ? String(area) : nextLocation;
    const nextClasses = classes !== undefined ? classes : current.classes ?? [];

    // Sync subjects and books so both columns stay identical
    const nextSubjects =
      subjects !== undefined
        ? subjects
        : books !== undefined
        ? books
        : current.subjects ?? current.books ?? [];

    const updated = await database`
      UPDATE schools
      SET
        name = ${nextName},
        location = ${nextLocation},
        area = ${nextArea},
        classes = ${JSON.stringify(nextClasses)}::jsonb,
        subjects = ${JSON.stringify(nextSubjects)}::jsonb,
        books = ${JSON.stringify(nextSubjects)}::jsonb,
        updated_at = NOW()
      WHERE id = ${id}
      RETURNING *
    `;

    return NextResponse.json({ success: true, school: updated[0] });
  } catch (err: any) {
    console.error("PATCH/PUT /api/schools error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  return updateSchoolHandler(req);
}

export async function PUT(req: NextRequest) {
  return updateSchoolHandler(req);
}

// 4. Delete a school entry (Admin only)
export async function DELETE(req: NextRequest) {
  const auth = await requireAdmin(req);
  if (auth.error) return auth.error;

  try {
    const { searchParams } = new URL(req.url);
    let id = searchParams.get("id");

    if (!id) {
      const body = await req.json().catch(() => ({}));
      id = body?.id ? String(body.id) : null;
    }

    if (!id) {
      return NextResponse.json({ error: "School ID is required" }, { status: 400 });
    }

    await database`DELETE FROM schools WHERE id = ${id}`;
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("DELETE /api/schools error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}