import { useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function needsCode(api: SupabaseClient) {
  const { data, error } = await api.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  return data.nextLevel === "aal2" && data.currentLevel !== "aal2";
}

export function Authenticator({
  api,
  challenge = false,
  done,
}: {
  api: SupabaseClient;
  challenge?: boolean;
  done?: () => void | Promise<void>;
}) {
  const [setup, setSetup] = useState<{
    id: string;
    qr: string;
    secret: string;
  }>();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [remove, setRemove] = useState(false);
  const active = challenge || !!setup;
  async function submit() {
    setBusy(true);
    setMessage("");
    try {
      const mfa = api.auth.mfa;
      const { data, error } = await mfa.listFactors();
      if (error) throw error;
      const factor = data.totp[0];
      if (active) {
        const factorId = setup?.id ?? factor?.id;
        if (!factorId) throw Error("Sign in again to restart verification.");
        const result = await mfa.challengeAndVerify({ factorId, code });
        if (result.error)
          throw Error("Verification failed. Try a fresh six-digit code.");
        setSetup(undefined);
        setCode("");
        setMessage("Two-factor authentication is on.");
        await done?.();
      } else if (factor) {
        if (!remove) {
          setRemove(true);
          return;
        }
        if (await needsCode(api))
          throw Error("Sign in again and verify your account.");
        const result = await mfa.unenroll({ factorId: factor.id });
        if (result.error) throw result.error;
        setRemove(false);
        setMessage("Authenticator removed.");
      } else {
        for (const pending of data.all.filter(
          (f) => f.factor_type === "totp" && f.status === "unverified",
        )) {
          const result = await mfa.unenroll({ factorId: pending.id });
          if (result.error) throw result.error;
        }
        const result = await mfa.enroll({
          factorType: "totp",
          issuer: "GoBase",
        });
        if (result.error) throw result.error;
        const { id, totp } = result.data;
        setSetup({ id, qr: totp.qr_code, secret: totp.secret });
      }
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className={challenge ? "accessCard" : undefined}>
      {challenge && <h1>Verify your sign-in</h1>}
      {setup && (
        <>
          <p>Scan with your authenticator app. Keep the setup key private.</p>
          <img
            src={setup.qr}
            alt="Authenticator setup QR code"
            width="180"
            height="180"
          />
          <details>
            <summary>Enter a setup key manually</summary>
            <code style={{ overflowWrap: "anywhere" }}>{setup.secret}</code>
          </details>
        </>
      )}
      {remove && (
        <p>Two-factor authentication is on. Remove this authenticator?</p>
      )}
      {active && (
        <label>
          Authenticator code
          <input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (!busy && code.length === 6) void submit();
              }
            }}
          />
        </label>
      )}
      {message && <p role="status">{message}</p>}
      <button
        type="button"
        className="primary"
        disabled={busy || (active && code.length !== 6)}
        onClick={submit}
      >
        {busy
          ? "Please wait…"
          : active
            ? "Verify code"
            : remove
              ? "Remove authenticator"
              : "Two-factor authentication"}
      </button>
      {setup && (
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setSetup(undefined);
            setCode("");
            setMessage("");
          }}
        >
          Cancel setup
        </button>
      )}
      {remove && (
        <button disabled={busy} onClick={() => setRemove(false)}>
          Cancel
        </button>
      )}
      {challenge && (
        <button
          disabled={busy}
          onClick={async () => {
            const { error } = await api.auth.signOut({ scope: "local" });
            if (error) setMessage(error.message);
            else location.reload();
          }}
        >
          Sign out
        </button>
      )}
    </section>
  );
}
