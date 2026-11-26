import { NextResponse } from "next/server";
import { leadSchema } from "@/lib/lead-schema";

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json(
      { error: "Requête non autorisée." },
      { status: 403 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Données invalides." }, { status: 400 });
  }

  const parsedLead = leadSchema.safeParse(body);
  if (!parsedLead.success) {
    return NextResponse.json(
      { error: "Vérifiez les champs du formulaire." },
      { status: 400 },
    );
  }

  const crmUrl = process.env.CRM_INTAKE_URL;
  const crmSecret = process.env.CRM_INTAKE_SECRET;
  if (!crmUrl || !crmSecret) {
    return NextResponse.json(
      { error: "Le CRM n’est pas configuré." },
      { status: 503 },
    );
  }

  const lead = parsedLead.data;

  try {
    const crmResponse = await fetch(crmUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Intake-Secret": crmSecret,
      },
      body: JSON.stringify({
        name: lead.name,
        phone: lead.whatsapp,
        email: lead.email || undefined,
        service: lead.intent,
        profession: lead.profession,
        city: lead.city,
        organization: lead.organization,
        landing_page: request.headers.get("referer") ?? undefined,
      }),
      cache: "no-store",
    });

    if (!crmResponse.ok) throw new Error(`CRM responded ${crmResponse.status}`);

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    console.error("CRM submission failed:", error);
    return NextResponse.json(
      { error: "Impossible d’enregistrer votre demande." },
      { status: 502 },
    );
  }
}
