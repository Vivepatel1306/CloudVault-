import type { FileShare } from "@/lib/types";

export const sharingService = {
  create(fileId: string, email: string, permission: FileShare["permission"]): FileShare {
    const name = email.split("@")[0].replace(/[._-]/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
    const initials = name.split(" ").map((part) => part[0]).join("").slice(0, 2);
    return { fileId, email, name, permission, initials, color: "#e2d7ff" };
  },
};
