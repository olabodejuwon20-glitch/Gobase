import { useState } from "react";

type Access = "frontend" | "builder" | "platform" | "url";

const paths: Record<Access, string> = {
  frontend:
    "Add the SDK or call the API from your frontend. Publish the integration through your usual deployment workflow.",
  builder:
    "Use an on-site form snippet or an embed if your builder allows it. To render GoBase data in your own layout, the builder must support JavaScript or external API requests.",
  platform:
    "Authorize a supported connector from the website dashboard. Shopify and WordPress each expose the actions their connected account permits.",
  url: "You can prepare the workspace and share the instructions. Ask someone who can edit the website or authorize its platform to complete the connection.",
};

export function VerificationChecklist({ modules }: { modules?: string[] }) {
  const checks = [
    modules?.includes("store") && [
      "store",
      "Compare catalog counts, prices, variants, and image availability. Submit a test order and find it in Store → Orders.",
    ],
    modules?.includes("entry") && [
      "entry",
      "Compare page titles, URLs, and content. Check that drafts stay off the public site.",
    ],
    modules?.includes("form") && [
      "form",
      "Submit a test enquiry from the website and open it in Forms → Submissions.",
    ],
    modules?.includes("collection") && [
      "collection",
      "Confirm the frontend reads the intended records. Verify the key is scoped to the right site and environment.",
    ],
    modules?.includes("media") && [
      "media",
      "Check embedded images and confirm private media stays restricted.",
    ],
  ].filter((item): item is string[] => Array.isArray(item));
  if (!checks.length)
    return (
      <p>Enable the modules you need in Setup to get a website checklist.</p>
    );
  return (
    <fieldset>
      <legend>Before you switch your website</legend>
      {checks.map(([id, text]) => (
        <label key={id}>
          <input type="checkbox" /> {text}
        </label>
      ))}
      <p>
        Keep the current website active while you check a preview. You control
        the switch in your host or builder.
      </p>
    </fieldset>
  );
}

export default function ConnectionGuide({
  modules,
  platform,
  contentVisible,
  busy,
  toggleContent,
  show,
  navigate,
}: {
  modules?: string[];
  platform: string;
  contentVisible?: boolean;
  busy: boolean;
  toggleContent: () => void;
  show: (section: string) => void;
  navigate: (module: string, migration?: boolean) => void;
}) {
  const [access, setAccess] = useState<Access>("frontend");
  const store = modules?.includes("store");
  const content = modules?.includes("entry");
  const connector = ["WordPress", "Shopify"].includes(platform);
  return (
    <div className="connection-guide">
      <h3>1. Choose how you can connect this website</h3>
      <label>
        Website access
        <select
          value={access}
          onChange={(event) => setAccess(event.target.value as Access)}
        >
          <option value="frontend">I can edit or deploy the frontend</option>
          <option value="builder">
            I can add code or embeds in a website builder
          </option>
          <option value="platform">I can authorize the website platform</option>
          <option value="url">I only have the website URL</option>
        </select>
      </label>
      <p>{paths[access]}</p>
      {access === "frontend" && (
        <button onClick={() => show("SDK & API")}>Get integration code</button>
      )}
      {access === "builder" && (
        <>
          <button onClick={() => show("SDK & API")}>
            Get on-site snippets
          </button>{" "}
          <button onClick={() => show("Embeds")}>View available embeds</button>
        </>
      )}
      {access === "platform" &&
        (connector ? (
          <button onClick={() => navigate("sync")}>
            Open {platform} connector
          </button>
        ) : (
          <p>
            This website has no supported platform connector selected. Ask the
            developer to use the SDK or register the site with its supported
            platform.
          </p>
        ))}
      {access === "url" && (
        <button onClick={() => show("AI prompt")}>
          Open instructions to share
        </button>
      )}
      <h3>2. Bring over your existing data</h3>
      <p>
        Start with an export you can access. Keep your original copy and review
        the preview before importing.
      </p>
      {store && (
        <button onClick={() => navigate("store", true)}>
          Migrate products
        </button>
      )}{" "}
      {content && (
        <button onClick={() => navigate("entry", true)}>Migrate content</button>
      )}
      {modules?.includes("form") && (
        <p>
          Recreate the form fields in GoBase before swapping the existing form.
          Keep past submissions in their current system.
        </p>
      )}
      {modules?.includes("collection") && (
        <p>
          Configure collection fields before adding records through the
          dashboard or Collections REST API.
        </p>
      )}
      <p>
        Ask the current site owner for an export or backup if the original
        records are missing.
      </p>
      <h3>3. Verify the new connection</h3>
      <p>
        Review the imported drafts first. Use a test site for publication and
        enquiry or order checks before switching the live website.
      </p>
      {content && (
        <>
          <p>
            Public content is {contentVisible ? "on" : "off"}. Only published
            Production entries appear in the public feed.
          </p>
          <button disabled={busy} onClick={toggleContent}>
            {contentVisible
              ? "Disable public content"
              : "Enable public content"}
          </button>{" "}
        </>
      )}
      <button onClick={() => show("Test connection")}>
        Open verification checklist
      </button>
      <h3>4. Hand over to the website owner</h3>
      <p>
        Give the owner or manager the private admin link. Invite them to this
        site so they can manage the modules you enabled.
      </p>
      <button onClick={() => show("Client access")}>Open access options</button>
    </div>
  );
}
