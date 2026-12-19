import { Store, Code2, Building2, Check, Copy } from "lucide-react";
import { useState } from "react";
export const modes = ["Business owner", "Developer", "Agency"];
export const roles = ["Viewer", "Content editor", "Client admin"];
export const descriptions = [
  "Read website data and drafts. No customer orders, submissions or editing.",
  "Edit entries and media. Read other website data and drafts.",
  "Manage products, orders, customers, content, records, media and forms. No keys or workspace settings.",
];
export function ModePicker({
  value,
  onSelect,
}: {
  value: string;
  onSelect: (value: string) => void;
}) {
  return (
    <div className="modes">
      {modes.map((m, i) => {
        const Icon = [Store, Code2, Building2][i];
        return (
          <button
            type="button"
            key={m}
            aria-pressed={value === m}
            onClick={() => onSelect(m)}
          >
            <Icon />
            <span>
              {m}
              <small>
                {
                  [
                    "Manage my own website and store",
                    "Connect sites and hand them over to clients",
                    "Organize client workspaces and manage team access",
                  ][i]
                }
              </small>
            </span>
            {m === value && <Check />}
          </button>
        );
      })}
    </div>
  );
}
export function RolePicker({ initial = "Viewer" }: { initial?: string }) {
  const [role, set] = useState(initial);
  return (
    <>
      <label>
        Website role
        <select name="role" value={role} onChange={(e) => set(e.target.value)}>
          {roles.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </label>
      <small>{descriptions[roles.indexOf(role)]}</small>
    </>
  );
}
export function CopyText({ text, label }: { text: string; label: string }) {
  const [status, set] = useState("");
  return (
    <>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            set("Copied");
            setTimeout(() => set(""), 2000);
          } catch {
            set("manual");
          }
        }}
      >
        <Copy />
        {status === "Copied" ? status : label}
      </button>
      {status === "manual" && (
        <textarea
          aria-label={label}
          readOnly
          value={text}
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}
