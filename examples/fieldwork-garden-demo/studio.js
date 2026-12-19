import { config } from "./gobase.js";

const serviceStatus = document.querySelector("#service-status");
const serviceList = document.querySelector("#service-list");
const enquiryStatus = document.querySelector("#enquiry-status");
const enquiryForm = document.querySelector("#enquiry-form");

async function renderServices(client) {
  const entries = (await client.content()).filter(entry => entry.slug?.startsWith("service-"));
  entries.sort((a, b) => a.slug.localeCompare(b.slug));
  serviceList.replaceChildren(...entries.map(entry => {
    const article = document.createElement("article");
    article.className = "service";
    const title = document.createElement("h3");
    const body = document.createElement("p");
    title.textContent = entry.title;
    body.textContent = entry.body;
    article.append(title, body);
    return article;
  }));
  serviceStatus.textContent = entries.length ? "" : "No services have been published yet.";
}

async function renderEnquiry(client) {
  const schema = await client.form(config.form);
  const form = document.createElement("form");
  form.setAttribute("aria-label", schema.title);
  for (const field of schema.fields) {
    const label = document.createElement("label");
    label.textContent = field.name === "Project" ? "Tell us about your project" : field.name;
    const input = document.createElement(field.name === "Project" ? "textarea" : "input");
    input.name = field.name;
    input.required = field.required;
    input.maxLength = 4000;
    if (input instanceof HTMLInputElement) input.type = field.type;
    else input.rows = 4;
    if (field.name === "Name") input.placeholder = "Alex Example";
    if (field.name === "Email") input.placeholder = "alex@example.com";
    if (field.name === "Project") input.placeholder = "A planting plan for a small courtyard…";
    label.append(input);
    form.append(label);
  }
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.textContent = "Send enquiry";
  form.append(submit);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (submit.disabled) return;
    submit.disabled = true;
    enquiryStatus.textContent = "Sending…";
    try {
      const result = await client.submitForm(config.form, Object.fromEntries(new FormData(form)));
      form.remove();
      enquiryStatus.textContent = result.message || "Thanks. Your enquiry was received.";
      enquiryStatus.focus();
    } catch (error) {
      submit.disabled = false;
      enquiryStatus.textContent = error.status === 429
        ? "This form received too many enquiries. Please wait a minute and try again."
        : "Could not send your enquiry. Check your answers and try again.";
    }
  });
  enquiryForm.replaceChildren(form);
  enquiryStatus.textContent = "";
}

async function start() {
  const { createClient } = await import(config.api + "/gobase.js");
  const client = createClient(config.site);
  await Promise.all([
    renderServices(client).catch(() => { serviceStatus.textContent = "Services are unavailable. Refresh to try again."; }),
    renderEnquiry(client).catch(() => { enquiryStatus.textContent = "The enquiry form is unavailable. Refresh to try again."; }),
  ]);
}

start().catch(() => {
  serviceStatus.textContent = "Services are unavailable. Refresh to try again.";
  enquiryStatus.textContent = "The enquiry form is unavailable. Refresh to try again.";
});
