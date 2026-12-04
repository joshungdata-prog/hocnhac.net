"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError("");
    const form = new FormData(e.currentTarget);
    const res = await fetch("/api/auth/login", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ login: form.get("login"), password: form.get("password") }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (res.ok && data.ok) router.push("/tai-khoan");
    else setError(data.message ?? "Không đăng nhập được.");
  }

  return (
    <main>
      <form className="card narrow" onSubmit={onSubmit}>
        <h1>Đăng nhập</h1>
        <p className="muted">Dùng số điện thoại và mật khẩu như trên hocnhac.net hiện tại.</p>
        <label htmlFor="login">Số điện thoại hoặc tên đăng nhập</label>
        <input id="login" name="login" autoComplete="username" required />
        <label htmlFor="password">Mật khẩu</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required />
        <button disabled={busy}>{busy ? "Đang kiểm tra…" : "Đăng nhập"}</button>
        {error && <p className="err" role="alert">{error}</p>}
      </form>
    </main>
  );
}
