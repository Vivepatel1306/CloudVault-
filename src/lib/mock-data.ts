import type { DriveItem, FileShare, User } from "./types";

export const currentUser: User = {
  id: "u1",
  name: "Olivia Rhye",
  email: "olivia@cloudvault.io",
  initials: "OR",
  color: "#e8d8ff",
};

export const seedItems: DriveItem[] = [
  { id: "folder-design", name: "Design resources", kind: "folder", size: 0, modifiedAt: "2026-11-28", owner: "Olivia Rhye", parentId: null, starred: true, trashed: false, shared: true, color: "#e6e4ff" },
  { id: "folder-product", name: "Product launch", kind: "folder", size: 0, modifiedAt: "2026-11-26", owner: "Olivia Rhye", parentId: null, starred: false, trashed: false, shared: false, color: "#ddf4e8" },
  { id: "folder-finance", name: "Finance & legal", kind: "folder", size: 0, modifiedAt: "2026-11-24", owner: "Olivia Rhye", parentId: null, starred: false, trashed: false, shared: true, color: "#fff0d6" },
  { id: "folder-brand", name: "Brand assets", kind: "folder", size: 0, modifiedAt: "2026-11-21", owner: "Olivia Rhye", parentId: "folder-design", starred: true, trashed: false, shared: true, color: "#ffe0e4" },
  { id: "f1", name: "Q4 product roadmap.pdf", kind: "pdf", size: 2480000, modifiedAt: "2026-11-29", owner: "Olivia Rhye", parentId: null, starred: true, trashed: false, shared: true, description: "A strategic overview of upcoming product initiatives." },
  { id: "f2", name: "Website redesign brief.docx", kind: "doc", size: 1840000, modifiedAt: "2026-11-27", owner: "Olivia Rhye", parentId: null, starred: false, trashed: false, shared: true },
  { id: "f3", name: "November budget.xlsx", kind: "sheet", size: 920000, modifiedAt: "2026-11-25", owner: "Olivia Rhye", parentId: null, starred: false, trashed: false, shared: false },
  { id: "f4", name: "Homepage concept.png", kind: "image", size: 3260000, modifiedAt: "2026-11-23", owner: "Olivia Rhye", parentId: null, starred: true, trashed: false, shared: true },
  { id: "f5", name: "Product walkthrough.mp4", kind: "video", size: 24600000, modifiedAt: "2026-11-20", owner: "Olivia Rhye", parentId: null, starred: false, trashed: false, shared: false },
  { id: "f6", name: "Brand kit final.zip", kind: "zip", size: 12800000, modifiedAt: "2026-11-18", owner: "Olivia Rhye", parentId: null, starred: false, trashed: false, shared: true },
  { id: "f7", name: "Meeting notes — Nov 14.txt", kind: "text", size: 12400, modifiedAt: "2026-11-14", owner: "Olivia Rhye", parentId: null, starred: false, trashed: false, shared: false },
  { id: "f8", name: "User research summary.pdf", kind: "pdf", size: 4120000, modifiedAt: "2026-11-12", owner: "Olivia Rhye", parentId: "folder-product", starred: false, trashed: false, shared: true },
  { id: "f9", name: "Team offsite.jpg", kind: "image", size: 2840000, modifiedAt: "2026-11-10", owner: "Olivia Rhye", parentId: null, starred: false, trashed: false, shared: false },
  { id: "f10", name: "Old campaign assets.zip", kind: "zip", size: 7800000, modifiedAt: "2026-10-28", owner: "Olivia Rhye", parentId: null, starred: false, trashed: true, shared: false },
  { id: "f11", name: "FY 2026 forecast.xlsx", kind: "sheet", size: 1460000, modifiedAt: "2026-10-19", owner: "Olivia Rhye", parentId: "folder-finance", starred: false, trashed: false, shared: true },
  { id: "f12", name: "Launch announcement.docx", kind: "doc", size: 680000, modifiedAt: "2026-10-15", owner: "Olivia Rhye", parentId: "folder-product", starred: true, trashed: false, shared: true },
];

export const seedShares: FileShare[] = [
  { fileId: "f1", email: "sarah.chen@northstar.co", name: "Sarah Chen", permission: "Editor", initials: "SC", color: "#e2d7ff" },
  { fileId: "f1", email: "marcus.jones@northstar.co", name: "Marcus Jones", permission: "Viewer", initials: "MJ", color: "#d5edff" },
  { fileId: "f2", email: "sarah.chen@northstar.co", name: "Sarah Chen", permission: "Editor", initials: "SC", color: "#e2d7ff" },
  { fileId: "f4", email: "jane.cooper@northstar.co", name: "Jane Cooper", permission: "Viewer", initials: "JC", color: "#ffdfd5" },
];
