"use client";
import { useState } from "react";
import { Copy, Check } from "lucide-react";
import s from "../marketing.module.css";
export function Sample({ language, code }: { language: string; code: string }) {
  const [message, setMessage] = useState("Copy");
  return (
    <div className={s.sample}>
      <div>
        {language}
        <button
          type="button"
          aria-live="polite"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setMessage("Copied");
            } catch {
              setMessage("Select code manually");
            }
          }}
        >
          {message === "Copied" ? <Check /> : <Copy />}
          {message}
        </button>
      </div>
      <pre>
        <code>{code}</code>
      </pre>
    </div>
  );
}
