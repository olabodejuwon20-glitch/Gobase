// Compatibility with the existing Bea Luxe product page and concierge link.
export function prefillProductEnquiry(products) {
  const productPage = new URL(location.href);
  const productId = productPage.searchParams.get("id");
  const product = products.find(({ id }) => id === productId);
  if (!product) return;

  const attach = () => {
    const link = document.querySelector(".btn-cta-wa");
    if (!link) return;
    const whatsapp = new URL(link.href);
    if (
      whatsapp.origin !== "https://wa.me" ||
      !/^\/[1-9][0-9]{6,14}$/.test(whatsapp.pathname) ||
      whatsapp.searchParams.get("text")
    )
      return;

    const shareUrl = new URL(productPage.pathname, productPage.origin);
    shareUrl.searchParams.set("id", productId);
    whatsapp.searchParams.set(
      "text",
      "Hi Bea Luxe! I'd like to ask about " +
        product.title +
        ".\n" +
        shareUrl.href,
    );
    link.href = whatsapp.href;
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", attach, { once: true });
  } else {
    attach();
  }
}
