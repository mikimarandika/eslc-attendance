import { NextRequest, NextResponse } from "next/server";
import { isAdminRequest } from "@/lib/admin-auth";
import { isWhatsAppConfigured } from "@/lib/whatsapp";

export function GET(request: NextRequest) {
  return NextResponse.json({
    authenticated: isAdminRequest(request),
    whatsappConfigured: isWhatsAppConfigured(),
    senderNumber: process.env.WHATSAPP_BUSINESS_NUMBER || "085863517173"
  });
}
