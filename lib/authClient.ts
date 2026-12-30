export async function logout() {
  try {
    await fetch("/api/auth", { method: "DELETE" });
  } catch (e) {
    console.error("Logout error:", e);
  } finally {
    localStorage.removeItem("site_auth");
    localStorage.removeItem("site_role");
    localStorage.removeItem("site_custom_workspace");
    localStorage.removeItem("site_workspace_name");
    window.location.href = "/";
  }
}
