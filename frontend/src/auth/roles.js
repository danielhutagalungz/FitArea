export const DASHBOARD = { admin: "/admin", trainer: "/trainer", member: "/member" }
export const LABEL_ROLE = { admin: "Admin", trainer: "Trainer", member: "Member" }

// Tujuan setelah login sesuai peran
export const landingFor = (user) => DASHBOARD[user.role] || "/"

// ?next= hanya dipercaya bila berupa path internal milik dashboard peran yang sama
export function amanNext(next, user) {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return null
  return next === DASHBOARD[user.role] ? next : null
}
