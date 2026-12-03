"use client";
export default function SignOutButton() {
  return (
    <button className="btn link small" onClick={async () => { await fetch("/api/auth/signout", { method: "POST" }); window.location.assign("/"); }}>
      Sign out
    </button>
  );
}
