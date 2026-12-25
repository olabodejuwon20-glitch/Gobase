export const siteUrl = "https://gobase-silk.vercel.app";
export const demoUrl = "https://fieldwork-garden-demo.vercel.app/";
export function supportEmail() {
  const email = process.env.GOBASE_SUPPORT_EMAIL?.trim();
  return email && /^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(email)
    ? email
    : null;
}
