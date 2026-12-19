/** The log filters an admin can pick, and the recorded actions behind each. */
export const AUDIT_GROUPS = {
  payments: { label: "Payments", actions: ["payment_submit", "payment_approve", "payment_reject", "payment_settings"] },
  requests: { label: "Custom requests", actions: ["custom_request", "custom_request_update", "custom_request_assign"] },
  signin: { label: "Sign-ins", actions: ["login", "login_code", "login_locked", "logout", "session_reuse", "couple_login", "couple_logout"] },
  accounts: { label: "Accounts", actions: ["couple_register", "couple_block", "couple_unblock", "account_profile", "account_delete", "password_reset"] },
  sites: { label: "Sites and guests", actions: ["wedding_start", "wedding_delete", "wedding_suspend", "wedding_reactivate", "couple_link_create", "couple_link_revoke", "guests_export", "guests_import", "guest_revoke", "guest_reactivate", "invitations_send", "reminders_send"] },
  security: { label: "Security", actions: ["password_change", "2fa_enable", "2fa_disable", "sessions_revoke", "login_locked", "session_reuse"] },
} as const;

export type AuditGroup = keyof typeof AUDIT_GROUPS;
