import { NextRequest, NextResponse } from "next/server";
import { createSessionValue, sessionCookieName, sessionMaxAge } from "@/lib/admin-auth";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const { password } = await request.json();
    const expected = process.env.ADMIN_PASSWORD;
    if (!expected) {
      return NextResponse.json({ error: "ADMIN_PASSWORD belum dikonfigurasi di environment." }, { status: 503 });
    }
    if (typeof password !== "string" || password.length > 200 || password !== expected) {
      return NextResponse.json({ error: "Password admin tidak sesuai." }, { status: 401 });
    }
    const response = NextResponse.json({ ok: true });
    response.cookies.set(sessionCookieName, createSessionValue(), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: sessionMaxAge
    });
    return response;
  } catch {
    return NextResponse.json({ error: "Permintaan login tidak valid." }, { status: 400 });
  }
}
