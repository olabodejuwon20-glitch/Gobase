// Run manually from a trusted terminal. No secrets are written to disk.
const env = process.env;
const url =
  "https://api.supabase.com/v1/projects/ofhpgmtsndipbqcifekl/config/auth";
const messages = {
  confirmation: [
    "Confirm your GoBase email",
    "Confirm your email address to finish creating your account.",
    "Confirm email",
  ],
  invite: [
    "You’re invited to GoBase",
    "Accept your invitation to create a GoBase account.",
    "Accept invitation",
  ],
  magic_link: [
    "Sign in to GoBase",
    "Use this private link to sign in once.",
    "Sign in",
  ],
  recovery: [
    "Reset your GoBase password",
    "Choose a new password for your account.",
    "Reset password",
  ],
  email_change: [
    "Confirm your GoBase email change",
    "Confirm the change to {{ .NewEmail }}.",
    "Confirm change",
  ],
  reauthentication: [
    "Your GoBase verification code",
    "Enter this code in GoBase to confirm your identity. Never share it.",
    "",
  ],
};
const templates = {};
for (const [id, [title, body, label]] of Object.entries(messages)) {
  const action = label
    ? '<a style="display:inline-block;padding:14px 22px;background:#087f68;color:white;border-radius:10px;text-decoration:none" href="{{ .ConfirmationURL }}">' +
      label +
      "</a>"
    : '<strong style="font-size:28px;letter-spacing:4px">{{ .Token }}</strong>';
  templates["mailer_subjects_" + id] = title;
  templates["mailer_templates_" + id + "_content"] =
    '<div style="background:#f6f9f8;padding:24px;font:16px/1.6 Arial;color:#102638"><div style="max-width:500px;margin:auto;padding:28px;background:white;border-radius:16px"><b style="color:#087f68;font-size:22px">GoBase</b><h2>' +
    title +
    "</h2><p>" +
    body +
    "</p>" +
    action +
    '<p style="font-size:13px;color:#536c67;margin-top:28px">If you weren’t expecting this email, ignore it. Don’t forward it to anyone.</p></div></div>';
}
if (!process.argv.includes("--apply")) {
  console.log("Preview only. No changes made.");
  for (const key in templates)
    if (key.endsWith("_content")) console.log(templates[key]);
  process.exit(0);
}
const sender = env.GOBASE_SENDER,
  key = env.Resend || env.RESEND_API_KEY;
if (
  !env.SUPABASE_ACCESS_TOKEN ||
  !key?.startsWith("re_") ||
  !sender?.match(/^[^@\s]+@[^@\s]+\.[^@\s]+$/) ||
  sender.endsWith("@resend.dev")
)
  throw Error(
    "Provide a verified GOBASE_SENDER, Resend key and SUPABASE_ACCESS_TOKEN.",
  );
async function config(payload) {
  const r = await fetch(url, {
    redirect: "error",
    method: payload ? "PATCH" : "GET",
    headers: {
      Authorization: "Bearer " + env.SUPABASE_ACCESS_TOKEN,
      "Content-Type": "application/json",
    },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  if (!r.ok) throw Error("Supabase Auth HTTP " + r.status);
  return r.json();
}
const old = await config();
if (old.smtp_host && old.smtp_host !== "smtp.resend.com")
  throw Error("Existing SMTP provider requires review.");
const settings = {
  smtp_host: "smtp.resend.com",
  smtp_port: "465",
  smtp_user: "resend",
  smtp_sender_name: "GoBase",
  smtp_admin_email: sender,
};
if (process.argv.includes("--templates")) Object.assign(settings, templates);
await config({ ...settings, smtp_pass: key });
const saved = await config();
for (const k of Object.keys(settings))
  if (String(saved[k]) !== String(settings[k])) throw Error("Check " + k);
console.log(
  "Settings verified. Hourly email limit",
  saved.rate_limit_email_sent,
);
