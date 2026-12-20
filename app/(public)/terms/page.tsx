import styles from "../../public.module.css";
export const metadata = { title: "Terms of service | GoBase" };
export default function Terms() {
  return (
    <>
      <p className={styles.draft}>Draft for review</p>
      <h1>Terms of service</h1>
      <p>
        These proposed terms cover people who use GoBase to connect websites,
        publish content, manage business records or administer client accounts.
      </p>
      <h2>Authority and access</h2>
      <p>
        Connect only websites and services you have permission to manage. Use
        your own account, protect credentials and grant each teammate the access
        they need. Remove access when their work ends.
      </p>
      <h2>Content and customer information</h2>
      <p>
        You retain your rights to your content. You authorize GoBase to store,
        process and display it as needed to provide the features you use. Obtain
        the rights and permissions needed to upload data, publish content and
        contact customers.
      </p>
      <h2>Orders and integrations</h2>
      <p>
        The business running a website handles pricing, availability, payments,
        delivery, returns and customer disputes. An order request records
        interest. It does not collect payment. External platforms apply their
        own terms and may change their services.
      </p>
      <h2>Acceptable use</h2>
      <p>
        Do not send spam, upload harmful material, interfere with other websites
        or attempt to access another customer’s data. Report suspected misuse
        through <a href="/support#contact">Support</a>.
      </p>
      <h2>Leaving GoBase</h2>
      <p>
        Before requesting account deletion, plan how any shared websites will be
        transferred or closed. Save the business records you need separately.
        Your personal account export covers only the information listed in the{" "}
        <a href="/privacy">privacy policy</a>.
      </p>
    </>
  );
}
