import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";
import { Resend } from "npm:resend";

type HookPayload = {
  user: {
    id: string;
    email: string;
    user_metadata?: { full_name?: string };
  };
  email_data: {
    token: string;
    email_action_type: string;
    redirect_to?: string;
    site_url?: string;
  };
};

const resend = new Resend(Deno.env.get("RESEND_API_KEY") ?? "");
const hookSecret = (Deno.env.get("SEND_EMAIL_HOOK_SECRET") ?? "").replace("v1,whsec_", "");
const from = Deno.env.get("BIZPOINT_FROM_EMAIL") ?? "";
const adminEmail = Deno.env.get("ADMIN_NOTIFICATION_EMAIL") ?? "";

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!hookSecret || !Deno.env.get("RESEND_API_KEY") || !from) {
    return new Response(JSON.stringify({ error: "Email integration is not configured" }), {
      status: 503,
      headers: { "Content-Type": "application/json", "Retry-After": "30" },
    });
  }

  const payload = await req.text();
  try {
    const webhook = new Webhook(hookSecret);
    const { user, email_data } = webhook.verify(payload, Object.fromEntries(req.headers)) as HookPayload;

    const action = email_data.email_action_type;
    const subjectByAction: Record<string, string> = {
      signup: "Verify your BizPoint account",
      recovery: "Reset your BizPoint password",
      email_change: "Confirm your BizPoint email change",
      invite: "You're invited to BizPoint",
      magiclink: "Your BizPoint sign-in link",
      reauthentication: "Your BizPoint verification code",
    };
    const subject = subjectByAction[action] ?? "Your BizPoint verification code";

    const { error: sendError } = await resend.emails.send({
      from,
      to: [user.email],
      subject,
      text: `Your BizPoint verification code is: ${email_data.token}\n\nIf you did not request this email, you can safely ignore it.`,
    });
    if (sendError) throw new Error(sendError.message);

    // Admin notification is best-effort: it must never prevent the user's auth email.
    if (action === "signup" && adminEmail) {
      const fullName = user.user_metadata?.full_name?.trim() || "Not provided";
      const { error: adminError } = await resend.emails.send({
        from,
        to: [adminEmail],
        subject: "New BizPoint account registration",
        text: [
          "A new user has registered on BizPoint.",
          "",
          `Name: ${fullName}`,
          `Email: ${user.email}`,
          `User ID: ${user.id}`,
          `Registered: ${new Date().toISOString()}`,
          "Email verification: pending or in progress",
        ].join("\n"),
      });
      if (adminError) console.error("Admin registration notification failed:", adminError.message);
    }

    return new Response(JSON.stringify({}), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Supabase send-email hook failed:", error);
    return new Response(JSON.stringify({ error: "Unable to send authentication email" }), {
      status: 500,
      headers: { "Content-Type": "application/json", "Retry-After": "10" },
    });
  }
});
