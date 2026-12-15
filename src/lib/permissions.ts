import type { Role } from "@/generated/prisma/enums";

// Permissões por função. A checagem real acontece no servidor (requireUser);
// no cliente ela só esconde botões.
export const PERMISSIONS = {
  "patients.read": ["OWNER", "DENTIST", "ASSISTANT", "RECEPTION"],
  "patients.write": ["OWNER", "DENTIST", "ASSISTANT", "RECEPTION"],
  "clinical.read": ["OWNER", "DENTIST", "ASSISTANT"],
  "clinical.write": ["OWNER", "DENTIST"],
  "documents.issue": ["OWNER", "DENTIST"],
  "documents.read": ["OWNER", "DENTIST", "ASSISTANT", "RECEPTION"],
  "schedule.read": ["OWNER", "DENTIST", "ASSISTANT", "RECEPTION"],
  "schedule.write": ["OWNER", "DENTIST", "ASSISTANT", "RECEPTION"],
  "treatment.write": ["OWNER", "DENTIST"],
  "finance.read": ["OWNER", "DENTIST", "RECEPTION"],
  "finance.write": ["OWNER", "DENTIST", "RECEPTION"],
  "inventory.write": ["OWNER", "DENTIST", "ASSISTANT"],
  "files.write": ["OWNER", "DENTIST", "ASSISTANT"],
  "reports.read": ["OWNER", "DENTIST"],
  "settings.write": ["OWNER"],
  "users.manage": ["OWNER"],
  "audit.read": ["OWNER"],
} as const satisfies Record<string, readonly Role[]>;

export type Permission = keyof typeof PERMISSIONS;

export function can(role: Role, permission: Permission) {
  return (PERMISSIONS[permission] as readonly Role[]).includes(role);
}

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Responsável",
  DENTIST: "Cirurgiã(o)-dentista",
  ASSISTANT: "Auxiliar",
  RECEPTION: "Recepção",
};
